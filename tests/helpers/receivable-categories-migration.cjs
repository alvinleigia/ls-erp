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
    const name='20261215000100_receivable_categories',sql=fs.readFileSync('prisma/migrations/'+name+'/migration.sql','utf8')
    const snapshot=async()=>{
      const records={}
      for(const table of ['SalesOrder','OrderReceivable','OrderReceivableLine','OrderReceipt','OrderReceiptAllocation','OrderReceiptReversal','OrderReceivableCharge','OrderReceiptDocument','SalesOrderDocument']){
        const removed=table==='OrderReceivableLine'?"-'category'":table==='OrderReceipt'?"-'allocationCategory'":''
        records[table]=(await db.query(`SELECT count(*),md5(string_agg(v,'' ORDER BY v COLLATE "C")) FROM (SELECT (to_jsonb(t)${removed})::text v FROM "${table}" t) rows`)).rows
      }
      records.policies=(await db.query('SELECT * FROM pg_policies ORDER BY schemaname,tablename,policyname')).rows
      return records
    }
    const before=await snapshot()
    await assert.rejects(db.query(sql.replace(/COMMIT;\s*$/,'SELECT 1/0; COMMIT;')),/division by zero/)
    await db.query('ROLLBACK')
    assert.deepEqual(await snapshot(),before)
    await db.query(sql)
    assert.deepEqual(await snapshot(),before)
    assert.equal((await db.query('SELECT 1 FROM "OrderReceivableLine" WHERE category IS NOT NULL UNION ALL SELECT 1 FROM "OrderReceipt" WHERE "allocationCategory" IS NOT NULL')).rowCount,0)
    await db.query('INSERT INTO "_prisma_migrations"(id,checksum,migration_name,finished_at) VALUES($1,$2,$3,now())',[randomUUID(),createHash('sha256').update(sql).digest('hex'),name])
    console.log('Receivable categories migration: rollback, unchanged records and policies, no backfill.')
  } finally { await db.end() }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
