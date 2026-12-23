/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict")
const { createHash, randomUUID } = require("node:crypto")
const { readFileSync } = require("node:fs")
const { Client } = require("pg")

async function main() {
  assert.equal(process.env.R5_HISTORICAL_CONTAINER, "1")
  const url = new URL(process.env.CRM_TEST_DATABASE_URL)
  assert.equal(url.hostname, "127.0.0.1")
  assert.equal(url.pathname, "/ls_salon_crm_test")
  const name = "20261223000100_payment_detail_corrections"
  const sql = readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8")
  const db = new Client({ connectionString: url.href })
  await db.connect()
  try {
    await db.query(sql.replace(/COMMIT;\s*$/, "ROLLBACK;"))
    assert.equal((await db.query(`SELECT to_regclass('"OrderPaymentCorrection"') AS t`)).rows[0].t,null)
    await db.query(sql)
    const row = (await db.query(`SELECT relrowsecurity AND relforcerowsecurity AS protected FROM pg_class WHERE oid='"OrderPaymentCorrection"'::regclass`)).rows[0]
    assert.equal(row.protected,true)
    await db.query('INSERT INTO "_prisma_migrations" (id,checksum,migration_name,finished_at) VALUES ($1,$2,$3,now())',
      [randomUUID(), createHash("sha256").update(sql).digest("hex"), name])
    console.log("Payment correction rollback and forced RLS verified.")
  } finally { await db.end() }
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
