/* eslint-disable @typescript-eslint/no-require-imports */
// Run against a restricted, independently restored backup. Never loads application credentials.
const { Client } = require("pg")
const { readFileSync, writeFileSync } = require("node:fs")
const { createHash } = require("node:crypto")
const digest = text => createHash("sha256").update(text).digest("hex")

// Posted status can legitimately change. Reversal rows are checked separately.
const sources = {
  OrderReceipt: ["id"], OrderReceiptAllocation: ["paymentId","lineId"],
  OrderReceiptReversal: ["paymentId"], OrderReceiptDocument: ["id"],
  OrderPaymentCorrection: ["id"], PaymentControlEvent: ["requestKey"],
  FinancialPeriodLock: ["version"], AuditLog: ["id"],
}
async function verify(db, tenantId, prior) {
  if (!tenantId || !tenantId.trim()) throw Error("Specify a tenant for the history check.")
  const tenant = digest(tenantId)
  if (prior && (prior.format !== 1 || prior.tenant !== tenant || !prior.records))
    throw Error("Baseline format or tenant mismatch.")
  const records = {}, counts = {}
  let changed = 0
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")
  try {
    await db.query("SET LOCAL row_security = off")
    await db.query("SET LOCAL timezone = 'UTC'")
    if (!(await db.query('SELECT 1 FROM "Tenant" WHERE id=$1',[tenantId])).rowCount) throw Error("Unknown tenant.")
    for (const [name,keys] of Object.entries(sources)) {
      const immutable = name === "OrderReceipt" ? "to_jsonb(t)-'status'" : "to_jsonb(t)"
      const fields = keys.map(k=>'t."'+k+'"').join(",")
      const filter = name === "AuditLog" ? `AND (event LIKE 'receivable.payment.%' OR event LIKE 'payment.document.%' OR event='finance.period.locked')` : ""
      counts[name] = 0
      // A server-side cursor bounds the amount of receipt content in memory.
      await db.query(`DECLARE evidence NO SCROLL CURSOR FOR
        SELECT jsonb_build_array(${fields})::text AS key, (${immutable})::text AS payload
        FROM public."${name}" t WHERE "tenantId"=$1 ${filter}`,[tenantId])
      for (;;) {
        const batch=await db.query("FETCH FORWARD 100 FROM evidence")
        if (!batch.rowCount) break
        for (const row of batch.rows) {
          const key = digest(tenant + name + row.key)
          if (records[key]) throw Error("Non-unique history key for " + name)
          records[key] = digest(key + row.payload)
          counts[name]++
        }
      }
      await db.query("CLOSE evidence")
    }
    for (const [key,hash] of Object.entries(prior?.records ?? {})) if (records[key] !== hash) changed++
    const {rows:[{gaps}]} = await db.query(`
      WITH changes AS (
        SELECT "tenantId","orderId", "actorId", 'receivable.payment.details.'||lower(kind) AS event,
               'correctionId' AS field, id AS ref FROM "OrderPaymentCorrection"
        UNION ALL SELECT "tenantId","orderId","actorId",'receivable.payment.'||lower(kind),'requestKey',"requestKey" FROM "PaymentControlEvent"
        UNION ALL SELECT "tenantId",version::text,"actorId",'finance.period.locked','version',version::text FROM "FinancialPeriodLock"
      )
      SELECT (
        (SELECT count(*) FROM changes c WHERE c."tenantId"=$1 AND NOT EXISTS (
          SELECT 1 FROM "AuditLog" a WHERE a."tenantId"=c."tenantId" AND a.event=c.event AND a."entityId"=c."orderId"
            AND a."actorUserId"=c."actorId" AND a.after->>c.field=c.ref))
        + (SELECT count(*) FROM "OrderReceipt" p WHERE p."tenantId"=$1 AND (
          (p.status='REVERSED') <> EXISTS (SELECT 1 FROM "OrderReceiptReversal" r WHERE r."tenantId"=p."tenantId" AND r."paymentId"=p.id)
          OR p.amount IS DISTINCT FROM (SELECT sum(a.amount) FROM "OrderReceiptAllocation" a WHERE a."tenantId"=p."tenantId" AND a."paymentId"=p.id)))
      )::int AS gaps`,[tenantId])
    if(changed || gaps) throw Error("Financial history check failed. Changed or missing rows " + changed + ", integrity gaps " + gaps + ".")
    return {format:1,tenant,counts,records}
  } finally { await db.query("ROLLBACK") }
}
module.exports={verify}
if (require.main===module) (async()=>{
  const url = process.env.FINANCE_RESTORE_URL
  if (!url) throw Error("Set FINANCE_RESTORE_URL explicitly for the restored database.")
  const [mode,file] = process.argv.slice(2)
  if (!["baseline","compare"].includes(mode)||!file) throw Error("Choose baseline or compare and a file path.")
  const prior = mode==="compare" ? JSON.parse(readFileSync(file,"utf8")) : undefined
  if(mode==="compare" && !prior) throw Error("Missing baseline.")
  const db = new Client({connectionString:url})
  await db.connect()
  try {
    const result=await verify(db,process.env.FINANCE_TENANT_ID,prior)
    if(mode==="baseline") writeFileSync(file,JSON.stringify(result),{flag:"wx",mode:0o600})
    console.log("Financial history checks passed",result.counts)
  } finally { await db.end() }
})().catch(e=>{console.error(e.message);process.exitCode=1})
