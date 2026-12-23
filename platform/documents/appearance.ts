import { z } from "zod"
import { letterheadProfileSchema } from "./letterhead"
import { documentTypographySchema } from "./typography"

const hexColour = z.string().regex(/^#[0-9a-fA-F]{6}$/)
export const documentPaletteSchema = z.object({ header: hexColour, accent: hexColour }).strict()
export type DocumentPalette = z.infer<typeof documentPaletteSchema>
export const defaultDocumentPalette: DocumentPalette = { header: "#353c3e", accent: "#d98b50" }

export function colourChannels(hex: string): [number, number, number] {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16) / 255
  return [channel(1), channel(3), channel(5)]
}

// Pick the higher contrast of black and white, including for light brand colours.
export function headerTextColour(header: string) {
  const [r, g, b] = colourChannels(header).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff"
}

// Bounded presentation data only. No CSS, URLs, remote fonts or executable templates.
export const documentAppearanceSchema = z.object({
  typography: documentTypographySchema.optional(),
  fontSize: z.number().int().min(9).max(12),
  titleSize: z.number().int().min(12).max(24),
  lineHeight: z.number().min(1).max(3).optional(),
  spaceAfter: z.number().min(0).max(48).optional(),
  headingSpacing: z.number().min(0).max(24).optional(),
  spacing: z.enum(["comfortable", "compact"]),
  margins: z.enum(["standard", "narrow", "wide"]),
  colour: z.enum(["navy", "black", "teal", "charcoal-orange"]),
  palette: documentPaletteSchema.optional(),
  // Legacy snapshots use the presence of this key for bold section titles only.
  headingRules: z.boolean().optional(),
  draftBanner: z.boolean().optional(),
  issuerLayout: z.enum(["stacked", "split"]).optional(),
  softEmphasis: z.boolean().optional(),
  boldSignatory: z.boolean().optional(),
  signatoryBlankLines: z.number().int().min(0).max(6).optional(),
  tableStyle: z.enum(["shaded", "grid", "minimal", "banded"]),
  tablePadding: z.number().int().min(4).max(16).optional(),
  titleAlign: z.enum(["left", "center"]),
  headerLayout: z.enum(["stacked", "beside-logo"]).optional(),
  referenceLayout: z.enum(["line", "split", "header"]),
  logoAlign: z.enum(["left", "center", "right"]),
  logoSize: z.enum(["small", "medium", "large"]),
  companyHeading: z.boolean(),
  repeatLogo: z.boolean(),
  repeatHeading: z.boolean().optional(),
  watermark: z.boolean(),
  footer: z.string().trim().max(300).refine(text => text.split("\n").length <= 3, "Keep the footer to three text lines."),
  letterhead: letterheadProfileSchema.optional(),
}).strict()
export type DocumentAppearance = z.infer<typeof documentAppearanceSchema>
export const defaultDocumentAppearance: DocumentAppearance = {
  fontSize: 10, titleSize: 20, spacing: "comfortable", margins: "standard",
  colour: "navy", tableStyle: "shaded", titleAlign: "left", referenceLayout: "line", logoAlign: "left",
  logoSize: "medium", companyHeading: true, repeatLogo: false, watermark: false, footer: "",
}
