import { z } from "zod"

// Point sizes are captured when a document is prepared. Legacy snapshots have
// no profile and retain their original sizing in the PDF renderer.
export const typographyRoles = {
  title: ["Document title", 12, 24, 17],
  heading: ["Section headings", 10, 16, 12],
  body: ["Body text", 9, 12, 10],
  tableHeader: ["Table headers", 8, 12, 9],
  tableBody: ["Table content", 8, 12, 9],
  total: ["Highlighted totals", 9, 14, 11],
  terms: ["Terms and conditions", 8, 12, 9],
  footer: ["Footer", 8, 10, 8],
} as const
export type TypographyRole = keyof typeof typographyRoles
export const typographyKeys = Object.keys(typographyRoles) as TypographyRole[]
export const documentTypographySchema = z.object(Object.fromEntries(typographyKeys.map(key => {
  const [, min, max] = typographyRoles[key]
  return [key, z.number().int().min(min).max(max)]
})) as Record<TypographyRole, z.ZodNumber>).strict()
export type DocumentTypography = z.infer<typeof documentTypographySchema>
export const defaultTypography = documentTypographySchema.parse(Object.fromEntries(typographyKeys.map(key => [key, typographyRoles[key][3]])))

export const headingLevels = [1, 2, 3, 4, 5, 6] as const
export const headingLevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)])
export const textFontSizeSchema = z.number().int().min(8).max(36)
export const paragraphSpacingSchema = z.union([z.enum(["compact", "normal", "relaxed"]), z.number().min(0).max(48)]).nullable().optional()
export const lineSpacingSchema = z.union([z.enum(["single", "one-and-half", "double"]), z.number().min(1).max(3)]).nullable().optional()
export type ParagraphSpacing = z.infer<typeof paragraphSpacingSchema>
export type LineSpacing = z.infer<typeof lineSpacingSchema>

// Keep the original H1–H3 sizes; smaller headings use the same body-size scale.
export const headingFontSize = (body: number, level: number) => Math.max(8, body + ({ 1: 7, 2: 3, 3: 1, 4: 0, 5: -1, 6: -2 }[level] ?? 3))
export const paragraphSpaceAfter = (value: ParagraphSpacing) => typeof value === "number" ? value : value ? { compact: 3, normal: 9, relaxed: 15 }[value] : undefined
export const lineHeight = (value: LineSpacing) => typeof value === "number" ? value : value ? { single: 1.2, "one-and-half": 1.5, double: 2 }[value] : undefined
