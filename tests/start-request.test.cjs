/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { startRequest } = require("../lib/start-request.ts")

test("effect replay cancels the first read before it reaches the network", async () => {
  const started = []
  const start = signal => { started.push(signal) }
  startRequest(start)()
  const cancel = startRequest(start)
  await Promise.resolve()
  assert.equal(started.length, 1)
  assert.equal(started[0].aborted, false)
  cancel()
  assert.equal(started[0].aborted, true)
})

test("changing records aborts an active read and cleans up a delayed search", async () => {
  const events = []
  const cancel = startRequest(signal => {
    signal.addEventListener("abort", () => events.push("abort"))
    const timer = setTimeout(() => assert.fail("stale search fired"), 0)
    return () => { clearTimeout(timer); events.push("cleared") }
  })
  await Promise.resolve()
  cancel()
  assert.deepEqual(events, ["abort", "cleared"])
})

test("a response parsed after switching records cannot replace the current record", async () => {
  const commits = []
  let release
  const pending = new Promise(resolve => { release = resolve })
  const load = response => startRequest(signal => {
    response.then(row => { if (!signal.aborted) commits.push(row) })
  })
  const cancelFirst = load(pending)
  await Promise.resolve()
  cancelFirst()
  const cancelNext = load(Promise.resolve("current"))
  await Promise.resolve()
  release("previous")
  await pending
  assert.deepEqual(commits, ["current"])
  cancelNext()
})
