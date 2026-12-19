/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test")
const assert = require("node:assert/strict")
const ExcelJS = require("exceljs")
const { unzipSync, zipSync } = require("fflate")
const nodemailer = require("nodemailer")
const sharp = require("sharp")
const { parseImportFile } = require("../platform/imports/file.ts")

test("the ERP imports the same worksheet whether its data precedes or follows the workbook metadata", async () => {
  const book = new ExcelJS.Workbook()
  book.addWorksheet("Items").addRows([["Code", "Price"], ["A123", 123.45]])
  const entries = unzipSync(await book.xlsx.writeBuffer())
  const metadata = "xl/workbook.xml"
  const data = "xl/worksheets/sheet1.xml"
  const other = Object.keys(entries).filter(name => name !== metadata && name !== data)
  for (const order of [[metadata, data], [data, metadata]]) {
    const bytes = zipSync(Object.fromEntries([...other, ...order].map(name => [name, entries[name]])))
    const sheet = await parseImportFile("products.xlsx", bytes)
    assert.deepEqual(sheet.headers, ["Code", "Price"])
    assert.deepEqual(sheet.rows, [{ rowNumber: 2, values: ["A123", "123.45"], errors: [] }])
  }
})

test("email renders a UTF-8 subject and PDF attachment without contacting an SMTP server", async () => {
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true })
  try {
    const message = await transport.sendMail({
      from: "sender@example.test", to: "buyer@example.test", subject: "Receipt for \u20b9100",
      text: "Payment received", attachments: [{ filename: "receipt.pdf", content: Buffer.from("%PDF-1.4\n") }],
    })
    const mime = message.message.toString()
    assert.deepEqual(message.envelope.to, ["buyer@example.test"])
    assert.match(mime, /Subject: =\?UTF-8\?/i)
    assert.match(mime, /application\/pdf/i)
    assert.match(mime, /receipt\.pdf/i)
  } finally { transport.close() }
})

test("the native image library decodes and resizes a generated logo", async () => {
  const input = await sharp({ create: { width: 64, height: 32, channels: 4, background: "#ed7e28" } }).png().toBuffer()
  const { info } = await sharp(input).resize(32).webp().toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height, info.format], [32, 16, "webp"])
})
