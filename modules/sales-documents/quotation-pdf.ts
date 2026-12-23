import type { DocumentVariant } from "@/platform/documents/letterhead"
import { quotationDocumentLabels } from "./quotation-labels"
import { downloadDocumentLogo } from "@/platform/branding/storage"
import { PDFDocument, rgb } from "pdf-lib"
import fontkit from "@pdf-lib/fontkit"
import { readFile } from "node:fs/promises"
import path from "node:path"
import QRCode from "qrcode"
import { formatDateForDisplay } from "@/lib/date"
import { formatDecimalCurrency } from "@/lib/formatting"
import type { QuotationSnapshot } from "./quotation-service"
import { BusinessError } from "@/platform/policy"
import { participantDocumentBlocks, participantAddressBlocks } from "@/platform/participants/document-blocks"

export async function buildQuotationPdf(record: { id: string; revision: number; revisionCreatedAt: Date | string; snapshot: QuotationSnapshot }, preview = false, variant: DocumentVariant = "digital") {
  if(record.snapshot.content.layout){const [{quotationLayoutDocument},{renderBusinessDocument}]=await Promise.all([import("./quotation-layout"),import("@/platform/documents/pdf")]);return renderBusinessDocument(quotationLayoutDocument(record),preview,variant)}
  if(variant!=="digital")throw new BusinessError(409,"Letterhead printing is unavailable for this saved quotation version.")
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit)
  const font = await pdf.embedFont(await readFile(path.join(process.cwd(), "public/assets/fonts/NotoSans-Regular.ttf")), { subset: true })
  // Standard quotations without an editable layout also freeze the company profile.
  const sizes = record.snapshot.standardTypography
  const bold = sizes ? await pdf.embedFont(await readFile(path.join(process.cwd(), "public/assets/fonts/NotoSans-Bold.ttf")), { subset: true }) : font
  const supportedCharacters = new Set(font.getCharacterSet())
  const { content: c, calculation: calc } = record.snapshot
  const customers = record.snapshot.participants ? [...participantDocumentBlocks(record.snapshot.participants), ...participantAddressBlocks(record.snapshot.participants)] : null
  const labels = record.snapshot.labels ?? quotationDocumentLabels()
  const money = (value: string) => formatDecimalCurrency(value, c.currency, record.snapshot)
  const date = (value: string) => formatDateForDisplay(value, record.snapshot.dateFormat)
  const ink = rgb(.10, .15, .20), muted = rgb(.36, .40, .44), accent = rgb(.06, .29, .32), pale = rgb(.94, .97, .97)
  const margin = 42, width = 511
  let page = pdf.addPage([595, 842]), y = 800
  const pages = [page]
  const clean = (value: string) => value.replace(/\r/g, "").replace(/\t/g, " ").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
  function wrapped(value: string, maxWidth: number, size = 10, face = font) {
    const rows: string[] = []
    for (const paragraph of clean(value).split("\n")) {
      if ([...paragraph].some(char => !supportedCharacters.has(char.codePointAt(0)!))) throw new BusinessError(400, "The PDF could not render some characters. Contact your administrator for language support.")
      let row = ""
      for (const word of paragraph.split(/\s+/)) {
        const candidate = row ? `${row} ${word}` : word
        if (face.widthOfTextAtSize(candidate, size) <= maxWidth) { row = candidate; continue }
        if (row) rows.push(row)
        row = ""
        // Split only tokens too long to fit, such as URLs and account numbers.
        for (const char of word) { if (face.widthOfTextAtSize(row + char, size) > maxWidth && row) { rows.push(row); row = "" }; row += char }
      }
      rows.push(row)
    }
    return rows
  }
  function ensure(height: number) { if (y - height < 48) { page = pdf.addPage([595, 842]); pages.push(page); y = 800; page.drawText(`${c.supplierName.slice(0, 70)} · Continued`, { x: margin, y, size: 9, font, color: muted }); y -= 26 } }
  function paragraph(value: string, size = sizes?.body ?? 10, color = ink, face = font) { for (const row of wrapped(value, width, size, face)) { ensure(size + 6); page.drawText(row, { x: margin, y, size, font: face, color }); y -= size + 6 }; y -= 4 }
  function section(title: string) {
    const size = sizes?.heading ?? 11, leading = size + 5
    const lines = wrapped(title, width - 18, size, bold), extra = (lines.length - 1) * leading
    ensure(65 + extra); y -= 8
    page.drawRectangle({ x: margin, y: y - 10 - extra, width, height: 27 + extra, color: pale })
    lines.forEach((line, index) => page.drawText(line, { x: margin + 9, y: y - index * leading, size, font: bold, color: accent }))
    y -= 30 + extra
  }
  function table(headers: string[], rows: string[][], widths: number[]) {
    const bodySize = sizes?.tableBody ?? 10, headerSize = sizes?.tableHeader ?? 9
    const draw = (cells: string[], header = false) => {
      const size = header ? headerSize : bodySize, face = header ? bold : font
      const leading = sizes ? size + 4 : 14
      const lines = cells.map((cell, index) => wrapped(cell, widths[index] - 14, size, face))
      const height = Math.max(...lines.map(item => item.length)) * leading + 14
      ensure(height)
      if (header) page.drawRectangle({ x: margin, y: y - height + 6, width, height, color: pale })
      let x = margin
      for (const [index, linesOfCell] of lines.entries()) { linesOfCell.forEach((line, i) => page.drawText(line, { x: x + 7, y: y - 8 - i * leading, size, font: face, color: header ? accent : ink })); x += widths[index] }
      y -= height
      page.drawLine({ start: { x: margin, y: y + 6 }, end: { x: margin + width, y: y + 6 }, color: rgb(.85, .88, .90), thickness: .4 })
    }
    draw(headers, true)
    for (const row of rows) {
      const h = Math.max(...row.map((cell, i) => wrapped(cell, widths[i] - 14, bodySize).length)) * (bodySize + 4) + 14
      if (y - h < 48) { ensure(h + 28); draw(headers, true) }
      draw(row)
    }
    y -= 9
  }
  const logoBytes = c.logoDataUrl || (record.snapshot.branding?.logo ? await downloadDocumentLogo(record.snapshot.branding.logo.path) : null)
  if (logoBytes) {
    const logo = await pdf.embedPng(logoBytes), scaled = logo.scale(Math.min(130 / logo.width, 50 / logo.height))
    page.drawImage(logo, { x: margin, y: y - scaled.height, width: scaled.width, height: scaled.height }); y -= 65
  }
  paragraph(c.supplierName, 17, accent); paragraph(c.title, sizes?.title ?? 21, ink, bold)
  paragraph(`Reference ${record.id}  |  Version ${record.revision}  |  ${date(new Date(record.revisionCreatedAt).toISOString().slice(0, 10))}`, 8, muted)
  if (!customers) {
    paragraph(`Prepared for ${record.snapshot.customer.name}`, 11)
    const contact = [record.snapshot.customer.email, record.snapshot.customer.phone].filter(Boolean).join(" · ")
    if (contact) paragraph(contact, 9, muted)
  }
  paragraph(`${labels.opportunity}: ${record.snapshot.opportunity}`, 9, muted)
  if (c.bookingDate) paragraph(`Booking date: ${date(c.bookingDate)}`, 9)
  if (c.validUntil) paragraph(`Valid until: ${date(c.validUntil)}`, 9)
  for (const customer of customers || []) {
    section(customer.title)
    for (const value of customer.paragraphs || []) paragraph(value, sizes?.body ?? 9)
  }
  if (record.snapshot.context.length || c.details.length) {
    section("Reference details")
    table(["Detail", "Value"], [...record.snapshot.context, ...c.details].map(item => [item.label, item.value]), [160, 351])
  }
  section("Price")
  table(["Description", "Quantity / unit", "Rate", "Amount"], calc.lines.map(line => [line.description, `${line.quantity} ${line.unit}`, money(line.rate), money(line.amount)]), [195, 96, 105, 115])
  table(["Summary", "Amount"], [["Base price", money(calc.base)], ["Included charges", money(calc.included)], ["Discount", money(calc.discount)], ["Total consideration", money(calc.consideration)]], [350, 161])
  if (calc.charges.length) {
    section("Charges and payment conditions")
    table(["Charge", "Amount / calculation", "Due / conditions"], calc.charges.map(charge => [
      `${charge.label}\n${charge.included ? "Included in consideration" : "Extra charge"}`,
      `${charge.amount === null ? "To be confirmed" : money(charge.amount)}${charge.kind === "PERCENT" ? `\n${charge.value}% of ${charge.basis === "LINE" ? "this item line price" : charge.basis === "BASE" ? "base price" : "consideration"}` : ""}`, charge.due || "Not specified",
    ]), [165, 150, 196])
    for (const group of calc.groups) paragraph(`${group.label} subtotal (${group.included ? "included" : "extra"}${group.hasPending ? ", known amounts" : ""}): ${money(group.amount)}`, 10)
    paragraph(`Extra charges (known): ${money(calc.extras)}`)
    paragraph(`Total known amount: ${money(calc.totalKnown)}`, sizes?.total ?? 12, accent, bold)
    if (calc.hasPending) paragraph("Pending charges are additional and are not included in the total known amount.", 9, muted)
  }
  if (calc.instalments.length) {
  section(labels.paymentSchedule)
  paragraph("Instalments cover total consideration. Extra charges follow their separate payment conditions.", 9, muted)
  table(["Milestone", "%", "Amount", "Due / conditions"], calc.instalments.map(item => [item.label, item.percent || "–", money(item.amount), [item.days ? `${item.days} days from booking` : "On booking", item.dueDate ? date(item.dueDate) : "", item.note].filter(Boolean).join("\n")]), [144, 44, 123, 200])
  paragraph(`Total instalments: ${money(calc.consideration)} (100%)`, sizes?.total ?? 11, accent, bold)
  }
  if (Object.values(c.bank).some(Boolean)) {
    section("Bank details")
    table(["Detail", "Value"], Object.entries({ accountName: "Account name", accountNumber: "Account number", accountType: "Account type", bankName: "Bank", branch: "Branch", routingCode: "IFSC / routing code" }).filter(([key]) => c.bank[key as keyof typeof c.bank]).map(([key, label]) => [label, c.bank[key as keyof typeof c.bank]]), [160, 351])
  }
  if (c.terms) { section("Terms and remarks"); paragraph(c.terms, sizes?.terms ?? 9) }
  if (c.registration || c.registrationUrl) {
    section("Registration")
    if (c.registration) paragraph(c.registration)
    if (c.registrationUrl) { paragraph(c.registrationUrl, 8, muted); ensure(90); const qr = await pdf.embedPng(await QRCode.toBuffer(c.registrationUrl, { width: 240, margin: 2, errorCorrectionLevel: "M" })); page.drawImage(qr, { x: margin, y: y - 80, width: 80, height: 80 }); y -= 90 }
  }
  if (c.website) paragraph(c.website, 9, accent)
  paragraph(labels.notice, 8, muted)
  pages.forEach((p, index) => p.drawText(`Version ${record.revision} · Page ${index + 1} of ${pages.length}`, { x: margin, y: 24, size: sizes?.footer ?? 8, font, color: muted }))
  if (preview) pages.forEach(p => p.drawText("DRAFT PREVIEW - NOT ISSUED", { x: margin, y: 12, size: 8, font, color: muted }))
  pdf.setTitle(c.title); pdf.setAuthor(c.supplierName)
  return pdf.save()
}
