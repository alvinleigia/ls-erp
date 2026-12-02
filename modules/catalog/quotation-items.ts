import type { QuotationDependencies, QuotationItemReference } from "@/modules/sales-documents/quotation-contracts"
import { BusinessError } from "@/platform/policy"
import { requirePermission } from "@/platform/access/policy"
import { catalogScope } from "./service"
import type { CatalogExtension } from "./contracts"
import { activeReservation, reservationClock } from "./reservation-availability"
import { catalogPresentation } from "./presentation"
import { z } from "zod"
import { quotationItemMeasureSchema } from "@/modules/sales-documents/quotation-item-measure"

const documentDetailsSchema = z.array(z.object({ label: z.string().min(1).max(100), value: z.string().min(1).max(2000) }).strict()).max(20)

// References are generated on the server and stored in each immutable revision.
// Retained references remain usable when an optional module is switched off.
export function catalogQuotationItems(extensions: readonly CatalogExtension[]): NonNullable<QuotationDependencies["resolveItems"]> {
  return async (tx, actor, content, previous) => {
    const linked = content.lines.filter(line => line.catalogItemId)
    const retained=(line:typeof linked[number])=>previous.some(item=>item.itemId===line.catalogItemId&&item.version===line.catalogItemVersion)
    const existing=(line:typeof linked[number])=>previous.some(item=>item.itemId===line.catalogItemId)
    const missing = linked.filter(line => !retained(line)||line.refreshCatalogItem)
    let fresh: QuotationItemReference[] = []
    if (missing.length) {
      requirePermission(actor, "catalogItems.read")
      if (!await tx.tenantModule.count({ where: { tenantId: actor.tenantId, key: "catalog", allowed: true, enabled: true } })) throw new BusinessError(403, "Enable Sales Catalog before selecting items.")
      const scope=await catalogScope(tx,actor,extensions),now=await reservationClock(tx)
      const [newRows,retainedRows]=await Promise.all([
        tx.catalogItem.findMany({where:{AND:[scope,{id:{in:missing.filter(line=>!existing(line)).map(line=>line.catalogItemId!)},archived:false,availability:"AVAILABLE",reservations:{none:activeReservation(now)}}]}}),
        tx.catalogItem.findMany({where:{AND:[scope,{id:{in:missing.filter(existing).map(line=>line.catalogItemId!)},archived:false}]}}),
      ])
      const rows=[...newRows,...retainedRows]
      const display = await catalogPresentation(tx, actor, extensions, rows)
      fresh = await Promise.all(missing.map(async line => {
        const row = rows.find(row => row.id === line.catalogItemId && row.version === line.catalogItemVersion)
        if (!row) throw new BusinessError(409, "A selected item changed or is no longer available. Select it again or remove its link.")
        const extension=extensions.find(extension=>extension.key===row.extensionKey)
        const documentEvidence=extension?.documentEvidence?{key:extension.key,value:await extension.documentEvidence(tx,actor,row.id)}:undefined
        return { itemId: row.id, version: row.version, code: row.code, name: row.name, kind: row.kind, currency: row.currency, ...(row.extensionKey && display.has(row.id) ? { displayCode: display.get(row.id)!.displayCode, displayName: display.get(row.id)!.displayName } : {}), ...(documentEvidence?{documentEvidence}:{}) }
      }))
    }
    const units = new Set<string>(), result: QuotationItemReference[] = []
    for (const line of linked) {
      const item = [...fresh, ...previous].find(item => item.itemId === line.catalogItemId && item.version === line.catalogItemVersion)!
      if (item.currency !== content.currency) throw new BusinessError(400, "Catalog items must use the quotation currency. No currency conversion is applied.")
      if (item.kind === "UNIT") {
        if (Number(line.quantity) !== 1 || units.has(item.itemId)) throw new BusinessError(400, "A unique unit can appear only once, with quantity 1.")
        units.add(item.itemId)
      }
      if (!result.some(ref => ref.itemId === item.itemId && ref.version === item.version)) {
        // Retained facts never require a catalogue refresh or a live property lookup.
        const extension = item.documentEvidence && extensions.find(extension => extension.key === item.documentEvidence!.key)
        const identity = { tenantId: actor.tenantId, itemId: item.itemId }
        const details = item.documentDetails ?? extension?.documentDetails?.(item.documentEvidence!.value, identity)
        const measure = item.documentMeasure ?? extension?.documentMeasure?.(item.documentEvidence!.value, identity)
        result.push({ ...item, ...(details?{documentDetails:documentDetailsSchema.parse(details)}:{}), ...(measure?{documentMeasure:quotationItemMeasureSchema.parse(measure)}:{}) })
      }
    }
    return result
  }
}
