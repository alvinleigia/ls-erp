/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { createCrmService } = require("../modules/crm/service.ts")

function service(transaction) {
  return createCrmService({ $transaction: transaction }, { tenantId: "test", userId: "writer", requestId: "test-write" })
}

test("enquiry creation can recover from repeated confirmed database rollbacks", async () => {
  let attempts = 0
  const crm = service(async (_, settings) => {
    assert.equal(settings.isolationLevel, "Serializable")
    attempts++
    if (attempts === 1) throw { code: "P2034" }
    if (attempts === 2) throw { code: "P2010", meta: { code: "40001" } }
    if (attempts === 3) throw { name: "DriverAdapterError", cause: { kind: "TransactionWriteConflict" } }
    return { id: "saved" }
  })
  assert.deepEqual(await crm.createEnquiry({}), { id: "saved" })
  assert.equal(attempts, 4)
})

test("enquiry creation does not replay conflicts from the user, validation failures or uncertain commits", async () => {
  for (const error of [{ status: 409 }, { status: 400 }, { code: "P2028" }, { code: "ECONNRESET" }]) {
    let attempts = 0
    const crm = service(async () => { attempts++; throw error })
    await assert.rejects(crm.createEnquiry({}), value => value === error)
    assert.equal(attempts, 1)
  }
})

test("persistent contention returns 409 and other CRM actions keep their original retry limit", async t => {
  const delays = []
  t.mock.method(globalThis, "setTimeout", (callback, ms) => { delays.push(ms); callback() })
  let attempts = 0
  const crm = service(async () => { attempts++; throw { code: "P2034" } })
  await assert.rejects(crm.createContact({ name: "Test buyer" }), { status: 409 })
  assert.equal(attempts, 3)
  attempts = 0
  await assert.rejects(crm.createEnquiry({}), { status: 409 })
  assert.equal(attempts, 13)
  assert.equal(delays.length, 12)
  assert.ok(delays.every(ms => ms >= 40 && ms <= 1_600))
})

test("a slow enquiry transaction cannot start a retry after the retry window", async t => {
  let attempts = 0, now = 0
  t.mock.method(Date, "now", () => now)
  const crm = service(async () => {
    attempts++
    now += 12_000
    throw { code: "P2034" }
  })
  await assert.rejects(crm.createEnquiry({}), { status: 409 })
  assert.equal(attempts, 1)
})
