import { z } from "zod"
import type { Prisma } from "@prisma/client"
import { BusinessError } from "../policy"
import type { DocumentContent } from "../documents/validation"
import { defaultDocumentAppearance, documentPaletteSchema } from "../documents/appearance"
import { letterheadProfileSchema } from "../documents/letterhead"
import { defaultTypography, documentTypographySchema, type DocumentTypography } from "../documents/typography"
import { withoutFontOverrides } from "../documents/layout"

const text = (max: number) => z.string().trim().max(max).default("")
export const paymentInstructionsSchema = z.object({ accountName: text(200), accountNumber: text(100), accountType: text(100), bankName: text(200), branch: text(200), routingCode: text(100) }).strict()
export const companyDocumentSettingsSchema = z.object({
  typography: documentTypographySchema.optional(),
  palette: documentPaletteSchema.optional(),
  address: text(1500), contact: text(800), website: z.union([z.literal(""), z.url().max(1000).refine(value => /^https?:\/\//.test(value))]).default(""),
  signatory: z.string().trim().min(1).max(200).default("Authorised signatory"),
  footer: text(300).refine(value => value.split("\n").length <= 3, "Keep the footer to three lines."),
  bank: paymentInstructionsSchema.default(() => paymentInstructionsSchema.parse({})),
  letterhead: letterheadProfileSchema.extend({ enabled: z.boolean() }).default({ enabled: false, topMm: 65, bottomMm: 25 }),
}).strict()
export type CompanyDocumentSettings = z.infer<typeof companyDocumentSettingsSchema>
export const emptyCompanyDocumentSettings = companyDocumentSettingsSchema.parse({})

type StyledContent = Pick<DocumentContent, "appearance" | "layout">

// Older templates require these two compatibility fields, but neither is
// authoritative. Discard any client-supplied profile before saving a template.
export function cleanTemplateFonts<T extends StyledContent>(content: T): T {
  const copy = { ...content }
  if (content.layout) copy.layout = withoutFontOverrides(content.layout)
  if (content.appearance) {
    copy.appearance = { ...content.appearance, fontSize: defaultTypography.body, titleSize: defaultTypography.title }
    delete copy.appearance.typography
  }
  return copy
}

export function applyCompanyTypography<T extends StyledContent>(content: T, typography: DocumentTypography = defaultTypography): T {
  const copy = cleanTemplateFonts(content)
  copy.appearance = { ...defaultDocumentAppearance, ...copy.appearance, typography: { ...typography }, fontSize: typography.body, titleSize: typography.title }
  return copy
}

// Resolved only while preparing a new document. Issued files never read live settings.
export function resolveCompanyDocumentContent(content: DocumentContent, settings: unknown): DocumentContent {
  const company = companyDocumentSettingsSchema.parse(settings)
  const appearance = { ...content.appearance }
  delete appearance.letterhead
  delete appearance.palette
  // Resolve the branded preset per issuer. Other presets keep their own colours.
  const palette = content.appearance?.colour === "charcoal-orange" ? company.palette : undefined
  const profile = content.letterhead ?? company.letterhead
  const letterhead = profile.enabled ? { topMm: profile.topMm, bottomMm: profile.bottomMm } : undefined
  const useCompanyFooter = content.useCompanyFooter ?? !!content.useCompanyDetails
  return applyCompanyTypography({ ...content, ...(content.useCompanyDetails ? { address: company.address, contact: company.contact, signatory: company.signatory } : {}),
    appearance: { ...defaultDocumentAppearance, ...appearance, ...(palette ? { palette } : {}), ...(useCompanyFooter ? { footer: company.footer } : {}), ...(letterhead ? { letterhead } : {}) } }, company.typography)
}

// The application has already authorized the opportunity; the native reader also
// checks tenant, active identity and access to its saved issuing office.
export async function officeDocumentDefaults(tx: Prisma.TransactionClient, tenantId: string, officeId: string) {
  const [company] = await tx.$queryRaw<{ id: string; name: string; settings: unknown }[]>`SELECT * FROM app.office_document_defaults(${tenantId},${officeId})`
  if (!company) throw new BusinessError(404, "The issuing company's document settings are unavailable.")
  return { ...company, settings: companyDocumentSettingsSchema.parse(company.settings) }
}
