/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { formatDateOnly, formatInstant } = require("../lib/date-display.ts")
const { wallTimeToInstant } = require("../lib/business-time.ts")
const settings = { timeZone: "Asia/Kolkata", locale: "en-US", dateFormat: "dd/MM/yyyy", timeFormat: "H24" }

test("date-only database values retain their calendar date in a western timezone", () => {
  const previous = process.env.TZ
  process.env.TZ = "America/Los_Angeles"
  try {
    for (const value of ["2030-10-08", "2030-10-08T00:00:00.000Z", new Date("2030-10-08T00:00:00Z")]) {
      assert.equal(formatDateOnly(value, settings.dateFormat), "08/10/2030")
    }
    assert.equal(formatInstant("2030-10-07T20:00:00Z", settings), "08/10/2030 01:30 (Asia/Kolkata)")
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test("tenant wall times round trip and reject invalid or ambiguous dates", () => {
  const instant = wallTimeToInstant("2030-10-09T10:00", settings.timeZone)
  assert.equal(instant, "2030-10-09T04:30:00.000Z")
  assert.equal(formatInstant(instant, settings), "09/10/2030 10:00 (Asia/Kolkata)")
  assert.throws(() => wallTimeToInstant("2030-02-30T10:00", settings.timeZone), /valid date/)
  assert.throws(() => wallTimeToInstant("2030-03-10T02:30", "America/New_York"), /does not exist/)
  assert.throws(() => wallTimeToInstant("2030-11-03T01:30", "America/New_York"), /occurs twice/)
})

const { displayInputDate, inputDateFormat, parseInputDate } = require("../lib/date-input.ts")
test("date fields preserve calendar days in each configured format", () => {
  for (const [format, shown] of Object.entries({
    "dd-MM-yyyy": "10-02-2026", "dd/MM/yyyy": "10/02/2026",
    "MM/dd/yyyy": "02/10/2026", "yyyy-MM-dd": "2026-02-10",
  })) {
    assert.equal(inputDateFormat(format), format)
    assert.equal(displayInputDate("2026-02-10", format), shown)
    assert.equal(parseInputDate(shown, format), "2026-02-10")
    assert.equal(parseInputDate("2026-02-10", format), "2026-02-10")
    assert.equal(parseInputDate("", format), "")
    assert.equal(parseInputDate(displayInputDate("0001-01-01", format), format), "0001-01-01")
  }
  assert.equal(inputDateFormat(undefined), "yyyy-MM-dd")
  assert.equal(parseInputDate("29-02-2028", "dd-MM-yyyy"), "2028-02-29")
  for (const invalid of ["31-04-2026", "29-02-2026", "10/02/2026", "10-02-", "2026-13-02", "01-01-0000"]) {
    assert.equal(parseInputDate(invalid, "dd-MM-yyyy"), null)
  }
})
