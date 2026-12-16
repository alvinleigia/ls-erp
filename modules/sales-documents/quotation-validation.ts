import { documentAppearanceSchema } from "@/platform/documents/appearance"
import { documentTemplateScopeSchema } from "@/platform/documents/validation"
import { z } from "zod"
import { datasetField } from "@/platform/reporting/record-dataset"
import { documentLayoutSchema,validateDocumentLayout } from "@/platform/documents/layout"
import { quotationLayoutCatalog } from "./quotation-layout-catalog"
import { itemChargesSchema } from "@/platform/pricing/item-charges"

const text = (max: number) => z.string().trim().max(max)
const decimal = z.string().regex(/^\d{1,12}(\.\d{1,4})?$/, "Enter a positive number with up to four decimal places.")
const date = z.union([z.literal(""), z.iso.date()])
const logo = z.string().max(400000).refine(value => {
  if (!value) return true
  if (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value)) return false
  try { const bytes = Uint8Array.from(atob(value.split(",")[1]), c => c.charCodeAt(0)), view = new DataView(bytes.buffer); return view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && view.getUint32(12) === 0x49484452 && view.getUint32(16) > 0 && view.getUint32(20) > 0 && view.getUint32(16) <= 2000 && view.getUint32(20) <= 2000 } catch { return false }
}, "Use a PNG logo up to 290 KB and 2000 by 2000 pixels.")
export const quotationContentSchema = z.object({
  logoDataUrl: logo.default(""),
  title: text(150).min(1), currency: z.string().regex(/^[A-Z]{3}$/).refine(value => { try { return Intl.supportedValuesOf("currency").includes(value) } catch { return false } }, "Choose a currency."),
  supplierName: text(200).min(1), website: z.union([z.literal(""), z.url().refine(value => /^https?:\/\//.test(value))]),
  bookingDate: date, validUntil: date, registration: text(300), registrationUrl: z.union([z.literal(""), z.url().max(1000).refine(value => /^https?:\/\//.test(value))]),
  details: z.array(z.object({ label: text(100).min(1), value: text(500) }).strict()).max(15),
  lines: z.array(z.object({ description: text(300).min(1), quantity: decimal.refine(value => Number(value) > 0), unit: text(40), rate: decimal, charges: itemChargesSchema.optional(), catalogItemId: text(100).min(1).optional(), catalogItemVersion: z.number().int().positive().optional(), refreshCatalogItem: z.boolean().optional() }).strict().refine(line => !!line.catalogItemId === !!line.catalogItemVersion && (!line.refreshCatalogItem || !!line.catalogItemId), "Choose the catalog item again.")).min(1).max(30),
  discount: decimal,
  charges: z.array(z.object({ label: text(150).min(1), group: text(100).default(""), kind: z.enum(["FIXED", "PERCENT", "TBD"]), value: decimal, basis: z.enum(["BASE", "CONSIDERATION"]), included: z.boolean(), due: text(500) }).strict()).max(30),
  instalments: z.array(z.object({ label: text(150).min(1), percent: z.union([z.literal(""), decimal.refine(value => Number(value) > 0 && Number(value) <= 100)]), fixedAmount: decimal.refine(value => Number(value) > 0).optional(), days: z.number().int().min(0).max(36500), note: text(300) }).strict()).max(30),
  bank: z.object({ accountName: text(200), accountNumber: text(100), accountType: text(100), bankName: text(200), branch: text(200), routingCode: text(100) }).strict(),
  terms: text(10000),
  layout: documentLayoutSchema.optional(),
  appearance: documentAppearanceSchema.optional(),
}).strict().superRefine((data, ctx) => {
  if(data.appearance&&!data.layout)ctx.addIssue({code:"custom",path:["appearance"],message:"Choose a custom PDF layout before styling it."})
  if(data.layout)try{validateDocumentLayout(data.layout,quotationLayoutCatalog)}catch(error){ctx.addIssue({code:"custom",path:["layout"],message:(error as Error).message})}
  const exact = data.instalments.some(item => item.fixedAmount !== undefined)
  data.instalments.forEach((item, index) => {
    if (exact ? !item.fixedAmount || item.percent !== "" : !item.percent)
      ctx.addIssue({ code: "custom", path: ["instalments", index, "percent"], message: "Use either exact amounts or percentages for every instalment." })
  })
  if (!exact && data.instalments.some(item => !/^\d{1,12}(\.\d{1,4})?$/.test(item.percent))) return
  const total = exact ? BigInt(0) : data.instalments.reduce((sum, item) => { const [whole, decimal = ""] = item.percent.split("."); return sum + BigInt(whole) * BigInt(10000) + BigInt(decimal.padEnd(4, "0")) }, BigInt(0))
  if (!exact && data.instalments.length && total !== BigInt(1000000)) ctx.addIssue({ code: "custom", path: ["instalments"], message: "Instalment percentages must total exactly 100%." })
  data.charges.forEach((charge, index) => {
    if (charge.included && (charge.basis === "CONSIDERATION" || charge.kind === "TBD")) ctx.addIssue({ code: "custom", path: ["charges", index], message: "Included charges must be fixed or based on base price. Pending charges must remain extra." })
  })
})
export type QuotationContent = z.infer<typeof quotationContentSchema>
export const quotationSaveSchema = z.object({ content: quotationContentSchema, version: z.number().int().positive().optional(), templateId: z.string().max(100).optional(), companyDesignScope:documentTemplateScopeSchema.optional(), companyDesignVersion: z.number().int().positive().nullable().optional() }).strict().refine(value=>!value.companyDesignScope||!!value.companyDesignVersion,"A scoped design requires its published version.")
export const quotationTemplateSchema = z.object({ name: text(150).min(1), content: quotationContentSchema, archived: z.boolean().default(false), version: z.number().int().positive().optional() }).strict()
export const emptyQuotationContent: QuotationContent = {
  logoDataUrl: "",
  title: "Quotation", currency: "USD", supplierName: "", website: "", bookingDate: "", validUntil: "", registration: "", registrationUrl: "", details: [],
  lines: [{ description: "", quantity: "1", unit: "", rate: "0" }], discount: "0", charges: [],
  instalments: [],
  bank: { accountName: "", accountNumber: "", accountType: "", bankName: "", branch: "", routingCode: "" }, terms: "",
}

// Documents support bounded paging/search and template archive selection only.
export const quotationListSchema = z.object({
  dataset: datasetField,
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).default(""),
  archived: z.enum(["true", "false"]).default("false"),
})
