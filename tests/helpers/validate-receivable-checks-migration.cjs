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
  const name = "20261218000200_validate_receivable_checks"
  const sql = readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8")
  const db = new Client({ connectionString: url.href })
  await db.connect()
  try {
    const flags = async () => (await db.query(`SELECT convalidated FROM pg_constraint WHERE
      (conrelid='public."OrderReceipt"'::regclass AND conname='receipt_allocation_category') OR
      (conrelid='public."OrderReceivableLine"'::regclass AND conname IN ('receivable_line_category','receivable_position'))`))
      .rows.map(row => row.convalidated)
    const snapshot = async () => (await db.query(`
      SELECT count(*), md5(string_agg(to_jsonb(r)::text,'' ORDER BY "tenantId",id)) FROM "OrderReceipt" r
      UNION ALL
      SELECT count(*), md5(string_agg(to_jsonb(r)::text,'' ORDER BY "tenantId",id)) FROM "OrderReceivableLine" r`)).rows
    const before = await snapshot()
    assert.deepEqual(await flags(), [false, false, false])
    assert.match(sql, /COMMIT;\s*$/)
    await db.query(sql.replace(/COMMIT;\s*$/, ""))
    assert.deepEqual(await flags(), [true, true, true])
    await db.query("ROLLBACK")
    assert.deepEqual(await flags(), [false, false, false])
    await db.query(sql)
    assert.deepEqual(await flags(), [true, true, true])
    assert.deepEqual(await snapshot(), before)
    await db.query('INSERT INTO "_prisma_migrations" (id,checksum,migration_name,finished_at) VALUES ($1,$2,$3,now())',
      [randomUUID(), createHash("sha256").update(sql).digest("hex"), name])
    console.log("Receivable checks validated, rollback verified and original rows preserved.")
  } finally { await db.end() }
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
