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
    const name='20261215000200_receivable_dates',sql=fs.readFileSync('prisma/migrations/'+name+'/migration.sql','utf8')
    const snapshot=async()=> (await db.query('SELECT * FROM pg_policies WHERE tablename<>\'OrderReceivableDateChange\' ORDER BY schemaname,tablename,policyname')).rows
    const before=await snapshot()
    await assert.rejects(db.query(sql.replace(/COMMIT;\s*$/,'SELECT 1/0; COMMIT;')),/division by zero/)
    await db.query('ROLLBACK')
    assert.equal((await db.query(`SELECT to_regclass('public."OrderReceivableDateChange"') t`)).rows[0].t,null)
    await db.query(sql)
    assert.deepEqual(await snapshot(),before)
    assert.equal((await db.query('SELECT 1 FROM "OrderReceivableDateChange"')).rowCount,0)
    await db.query('INSERT INTO "_prisma_migrations"(id,checksum,migration_name,finished_at) VALUES($1,$2,$3,now())',[randomUUID(),createHash('sha256').update(sql).digest('hex'),name])
    console.log('Date history migration and forced rollback passed.')
  } finally { await db.end() }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
