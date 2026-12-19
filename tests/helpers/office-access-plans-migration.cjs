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
  const name = "20261218000300_reuse_office_access_plans"
  const sql = readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8")
  const db = new Client({ connectionString: url.href })
  await db.connect()
  try {
    const definitions = async () => (await db.query(`
      SELECT p.proname, l.lanname, p.prosrc,
        to_jsonb(p) - 'prolang' - 'prosrc' AS metadata
      FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang
      WHERE p.oid IN ('app.office_membership_exists(text,text,text)'::regprocedure,
                      'app.business_office_access(text,text,text)'::regprocedure)
      ORDER BY p.proname`)).rows
    const before = await definitions()
    assert.equal(before.length, 2)
    const check = async () => {
      const after = await definitions()
      for (const [i, row] of after.entries()) {
        // Includes OID, owner, ACL, volatility, definer and search path settings.
        assert.deepEqual(row.metadata, before[i].metadata)
        assert.equal(row.lanname, "plpgsql")
        const predicate = before[i].prosrc.trim().replace(/^SELECT /, "")
        assert.equal(row.prosrc.trim().replaceAll("\r\n", "\n"),
          `BEGIN\n RETURN ${predicate.replaceAll("\r\n", "\n")};\nEND;`)
      }
      assert.equal(after.length, before.length)
    }
    assert.match(sql, /COMMIT;\s*$/)
    await db.query(sql.replace(/COMMIT;\s*$/, ""))
    await check()
    await db.query("ROLLBACK")
    assert.deepEqual(await definitions(), before)
    await db.query(sql)
    await check()
    await db.query('INSERT INTO "_prisma_migrations" (id,checksum,migration_name,finished_at) VALUES ($1,$2,$3,now())',
      [randomUUID(), createHash("sha256").update(sql).digest("hex"), name])
    console.log("Office access plan migration preserved both predicates, identities and privileges. Rollback verified.")
  } finally { await db.end() }
}

main().catch(error => { console.error(error.message); process.exitCode = 1 })
