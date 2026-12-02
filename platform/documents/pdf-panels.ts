import { PDFArray, PDFDocument, PDFName, type PDFPage, pushGraphicsState, popGraphicsState, setFillingRgbColor, moveTo, lineTo, appendBezierCurve, closePath, fill } from "pdf-lib"

export type PdfPanel = { page: PDFPage; x: number; y: number; width: number; height: number; colour?: [number, number, number] }

// Background streams precede body text. This keeps text selectable and avoids
// a second layout pass or a dependency on private PDFPage drawing internals.
export function addPdfPanels(pdf: PDFDocument, panels: PdfPanel[]) {
  for (const page of new Set(panels.map(panel => panel.page))) {
    const operators = panels.filter(panel => panel.page === page).flatMap(({ x, y, width: w, height: h, colour = [.957, .961, .961] }) => {
      const r = Math.min(5, w / 4, h / 4), k = r * .55228475
      return [pushGraphicsState(), setFillingRgbColor(...colour),
        moveTo(x + r, y), lineTo(x + w - r, y), appendBezierCurve(x + w - r + k, y, x + w, y + r - k, x + w, y + r),
        lineTo(x + w, y + h - r), appendBezierCurve(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h),
        lineTo(x + r, y + h), appendBezierCurve(x + r - k, y + h, x, y + h - r + k, x, y + h - r),
        lineTo(x, y + r), appendBezierCurve(x, y + r - k, x + r - k, y, x + r, y), closePath(), fill(), popGraphicsState()]
    })
    const ref = pdf.context.register(pdf.context.contentStream(operators)), contents = page.node.Contents()
    if (contents instanceof PDFArray) contents.insert(0, ref)
    else page.node.set(PDFName.of("Contents"), pdf.context.obj([ref, ...(contents ? [contents] : [])]))
  }
}
