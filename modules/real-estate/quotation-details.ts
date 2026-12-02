import type { Prisma } from "@prisma/client"
import { propertyDocumentEvidenceSchema } from "./document-evidence"
import { BusinessError } from "@/platform/policy"

// Presentation of accepted unit evidence only. A quantity of one plot must
// never be relabelled as a sqm rate; the saved commercial line price is separate.
function savedProperty(evidence: Prisma.InputJsonValue, identity: { tenantId: string; itemId: string }) {
  const unit = propertyDocumentEvidenceSchema.parse(evidence)
  if(unit.tenantId!==identity.tenantId||unit.itemId!==identity.itemId)throw new BusinessError(409,"The saved item specifications do not match this quotation item.")
  return unit
}
export function propertyQuotationMeasure(evidence: Prisma.InputJsonValue, identity: { tenantId: string; itemId: string }) {
  const unit=savedProperty(evidence,identity)
  return unit.area?{quantity:unit.area,unit:unit.areaUnit==="SQ_M"?"sq m":"sq ft"}:undefined
}
export function propertyQuotationDetails(evidence: Prisma.InputJsonValue, identity: { tenantId: string; itemId: string }) {
  const unit = savedProperty(evidence,identity)
  return [
    ...(unit.unitNumber ? [{ label: "Plot / apartment number", value: unit.unitNumber }] : []),
    ...(unit.companyCode ? [{ label: "Unit code", value: unit.companyCode }] : []),
    { label: "Property type", value: unit.category },
    { label: "Area", value: unit.area ? `${unit.area} ${unit.areaUnit === "SQ_M" ? "sq m" : "sq ft"}` : "Not supplied" },
    ...(unit.floor ? [{ label: "Floor", value: unit.floor }] : []),
  ]
}
