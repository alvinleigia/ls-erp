/* eslint-disable @typescript-eslint/no-require-imports */
const {Client}=require('pg'), assert=require('node:assert/strict'), fs=require('node:fs'), {createHash,randomUUID}=require('node:crypto')
async function main(){
  assert.equal(process.env.R5_HISTORICAL_CONTAINER,'1')
  const url=new URL(process.env.CRM_TEST_DATABASE_URL)
  assert.equal(url.hostname,'127.0.0.1')
  assert.equal(url.pathname,'/ls_salon_crm_test')
  const db=new Client({connectionString:url.toString()})
  await db.connect()
  try {
    const name='20261216000300_sales_order_date_corrections',sql=fs.readFileSync('prisma/migrations/'+name+'/migration.sql','utf8')
    const snapshot=async()=> (await db.query('SELECT * FROM pg_policies WHERE tablename<>\'SalesOrderDateCorrection\' ORDER BY schemaname,tablename,policyname')).rows
    const original=async()=> (await db.query(`SELECT count(*),md5(string_agg((to_jsonb(r))::text,'' ORDER BY "tenantId",id)) FROM "SalesOrder" r`)).rows
    const before=await snapshot(), records=await original()
    // Rehearse permissive hosted defaults inside the rollback transaction only.
    const rehearsal=sql.replace(/^BEGIN;/,`BEGIN;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO crm_test_runtime, PUBLIC;`)
    await db.query(rehearsal.replace(/COMMIT;\s*$/,''))
    const grants=await db.query(`SELECT privilege_type FROM information_schema.table_privileges
      WHERE table_schema='public' AND table_name='SalesOrderDateCorrection'
        AND grantee IN ('crm_test_runtime','PUBLIC') ORDER BY privilege_type`)
    assert.deepEqual(grants.rows.map(row=>row.privilege_type),['INSERT','SELECT'])
    await assert.rejects(db.query('SELECT 1/0'),/division by zero/)
    await db.query('ROLLBACK')
    assert.equal((await db.query(`SELECT to_regclass('public."SalesOrderDateCorrection"') t`)).rows[0].t,null)
    await db.query(sql)
    assert.deepEqual(await original(),records)
    assert.deepEqual(await snapshot(),before)
    assert.equal((await db.query('SELECT 1 FROM "SalesOrderDateCorrection"')).rowCount,0)
    await db.query('INSERT INTO "_prisma_migrations"(id,checksum,migration_name,finished_at) VALUES($1,$2,$3,now())',[randomUUID(),createHash('sha256').update(sql).digest('hex'),name])
    console.log('Sales order date correction migration and forced rollback passed.')
  } finally { await db.end() }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
