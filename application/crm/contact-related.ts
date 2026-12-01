import { Prisma, type PrismaClient } from "@prisma/client"
import { z } from "zod"
import { BusinessError, type BusinessActor } from "@/platform/policy"
import { authorizeBusinessOperation } from "@/platform/access/operation"
import { authorizeOperation, satisfies } from "@/platform/access/policy"
import { quotationRecordScope, salesOrderRecordScope } from "@/platform/access/record-scope"
import { moduleEnabled, type BusinessModuleKey } from "@/platform/modules"
import type { Requirement } from "@/platform/access/catalog"
import { contactScope, enquiryScope, opportunityScope } from "@/modules/crm/policy"
import { participantRoleLabels, type ParticipantRole } from "@/platform/participants/validation"
import { recordOfficeLabel } from "@/platform/companies/record-office-label"
import { listStateKey } from "@/lib/list-navigation"
import { contactRelatedKinds, type ContactRelatedKind, type ContactRelatedRow, type ContactRelatedResult } from "@/types/contact-related"

const querySchema = z.object({
  kind: z.enum(contactRelatedKinds).optional(), sourceId: z.string().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
})
const groups: Record<ContactRelatedKind, { requirement: Requirement; modules: BusinessModuleKey[] }> = {
  enquiries: { requirement: "enquiries.read", modules: ["crm"] },
  opportunities: { requirement: "opportunities.read", modules: ["crm"] },
  quotations: { requirement: "quotations.read", modules: ["salesDocuments"] },
  orders: { requirement: "salesOrders.read", modules: ["salesOrders"] },
  receivables: { requirement: ["receivables.read", "salesOrders.read"], modules: ["salesOrders", "receivables"] },
  payments: { requirement: ["orderPayments.read", "receivables.read", "salesOrders.read"], modules: ["salesOrders", "receivables"] },
  documents: { requirement: ["orderDocuments.read", "salesOrders.read"], modules: ["salesOrders"] },
  receipts: { requirement: ["paymentDocuments.read", "orderPayments.read", "receivables.read", "salesOrders.read"], modules: ["salesOrders", "receivables"] },
}
const roleLabel = (role: string) => participantRoleLabels[role as ParticipantRole] || role
const personMatch = (id: string) => ({ path: ["participants", "participants"], array_contains: [{ party: { kind: "PERSON", id } }] })
function savedRole(snapshot: Prisma.JsonValue, id: string) {
  const people = (snapshot as { participants?: { participants?: { role: string; party: { kind: string; id: string } }[] } })?.participants?.participants ?? []
  return people.filter(row => row.party.kind === "PERSON" && row.party.id === id).map(row => roleLabel(row.role)).join(", ")
}
// A saved commercial participant is identified by its immutable party reference,
// never a name/email or the opportunity's later customer selection.
function acceptedCustomer(contactId: string): Prisma.SalesOrderWhereInput {
  return { snapshot: personMatch(contactId) }
}
const orderHref = (id: string, tab?: string) => `/sales-orders/${id}${tab ? `?${listStateKey("record-view", "tab")}=${encodeURIComponent(JSON.stringify(tab))}` : ""}`

export function createContactRelatedService(db: PrismaClient, identity: Pick<BusinessActor, "tenantId" | "userId" | "requestId">) {
  return {
    async list(contactId: string, input: unknown): Promise<ContactRelatedResult> {
      const q = querySchema.parse(input)
      const data = await db.$transaction(async tx => {
        const contactActor = await authorizeBusinessOperation(tx, identity, "contacts.read", ["crm"])
        if (!await tx.crmContact.findFirst({ where: { AND: [contactScope(contactActor, "read"), { id: contactId }] }, select: { id: true } })) throw new BusinessError(404, "Contact not found.")
        const flags = await tx.tenantModule.findMany({ where: { tenantId: identity.tenantId } })
        const available = contactRelatedKinds.filter(key => satisfies(contactActor, groups[key].requirement) && groups[key].modules.every(module => moduleEnabled(flags, module)))
        const kind = q.kind ?? available[0] ?? null
        if (kind && !available.includes(kind)) throw new BusinessError(403, "This related record section is not available.")
        const base = { groups: available, kind, mode: "records" as "records" | "sources", items: [] as ContactRelatedRow[], total: 0, page: q.page, pageSize: q.pageSize, totalPages: 1 }
        if (!kind) return { result: base }
        const actor = authorizeOperation(contactActor, groups[kind].requirement)
        const paging = { skip: (q.page - 1) * q.pageSize, take: q.pageSize }
        const orderBy = [{ createdAt: "desc" as const }, { id: "asc" as const }]
        const officeNames = new Map<string, Promise<string>>()
        async function office(id: string) {
          if (!officeNames.has(id)) {
            officeNames.set(id, recordOfficeLabel(tx, actor.tenantId, id).then(label => label ? `${label.companyName} / ${label.name}` : ""))
          }
          return officeNames.get(id)!
        }
        async function finish(items: ContactRelatedRow[], total: number, mode: "records" | "sources" = "records") {
          return { result: { ...base, items, total, totalPages: Math.max(1, Math.ceil(total / q.pageSize)), mode } }
        }
        if (kind === "enquiries") {
          const where: Prisma.CrmEnquiryWhereInput = { AND: [enquiryScope(actor, "read"), { contactId }] }
          const [rows, total] = await Promise.all([tx.crmEnquiry.findMany({ where, ...paging, orderBy, select: { id: true, title: true, status: true, accountId: true, createdAt: true, officeId: true, assignee: { select: { name: true } } } }), tx.crmEnquiry.count({ where })])
          return finish(await Promise.all(rows.map(async row => ({ id: row.id, title: row.title, reference: "", status: row.status, relationship: row.accountId ? "Representative" : "Main customer", responsible: row.assignee.name ?? "", context: await office(row.officeId), createdAt: row.createdAt.toISOString(), href: `/crm/enquiries/${row.id}` }))), total)
        }
        if (kind === "opportunities") {
          const where: Prisma.CrmOpportunityWhereInput = { AND: [opportunityScope(actor, "read"), { OR: [{ contactId }, { participants: { some: { tenantId: actor.tenantId, contactId } } }] }] }
          const [rows, total] = await Promise.all([tx.crmOpportunity.findMany({ where, ...paging, orderBy, select: { id: true, title: true, contactId: true, accountId: true, stage: { select: { name: true } }, createdAt: true, officeId: true, assignee: { select: { name: true } }, participants: { where: { contactId }, select: { role: true } } } }), tx.crmOpportunity.count({ where })])
          return finish(await Promise.all(rows.map(async row => ({ id: row.id, title: row.title, reference: "", status: row.stage.name, relationship: row.contactId === contactId ? row.accountId ? "Representative" : "Main customer" : row.participants.map(p => roleLabel(p.role)).join(", "), responsible: row.assignee.name ?? "", context: await office(row.officeId), createdAt: row.createdAt.toISOString(), href: `/crm/opportunities/${row.id}` }))), total)
        }
        if (kind === "quotations") {
          const where: Prisma.CrmQuotationRevisionWhereInput = { tenantId: actor.tenantId, quotation: quotationRecordScope(actor, "read"), snapshot: personMatch(contactId) }
          const [rows, total] = await Promise.all([tx.crmQuotationRevision.findMany({ where, ...paging, orderBy: [{ createdAt: "desc" }, { quotationId: "asc" }, { number: "desc" }], select: { quotationId: true, number: true, createdAt: true, archivedPdf: true, snapshot: true } }), tx.crmQuotationRevision.count({ where })])
          return finish(rows.map(row => {
            const snapshot = row.snapshot as { content?: { title?: string; supplierName?: string } }
            return { id: `${row.quotationId}:${row.number}`, title: snapshot.content?.title || "Quotation", reference: `Version ${row.number}`, status: row.archivedPdf ? "Issued" : "Saved draft", relationship: savedRole(row.snapshot, contactId), responsible: "", context: snapshot.content?.supplierName || "", createdAt: row.createdAt.toISOString(), href: `/crm/quotations/${row.quotationId}?revision=${row.number}` }
          }), total)
        }
        const resource = kind === "receivables" ? "receivables" : kind === "payments" ? "orderPayments" : kind === "documents" ? "orderDocuments" : kind === "receipts" ? "paymentDocuments" : "salesOrders"
        const where: Prisma.SalesOrderWhereInput = { AND: [salesOrderRecordScope(actor, resource), acceptedCustomer(contactId)] }
        if (q.sourceId && (kind === "documents" || kind === "receipts")) {
          // Revalidate contact membership before delegating listing to the owning
          // service, including its provider-specific authorization. No archive URL
          // or PDF bytes are returned by this navigation API.
          const order = kind === "documents"
            ? await tx.salesOrder.findFirst({ where: { AND: [where, { id: q.sourceId }] }, select: { id: true, reference: true, title: true } })
            : (await tx.orderReceipt.findFirst({ where: { tenantId: actor.tenantId, id: q.sourceId, account: { order: where } }, select: { account: { select: { order: { select: { id: true, reference: true, title: true } } } } } }))?.account.order
          if (!order) throw new BusinessError(404, "Related document source not found.")
          return { result: base, documentSource: { kind, id: q.sourceId, orderId: order.id, title: order.reference || order.title } }
        }
        if (kind === "payments" || kind === "receipts") {
          const paymentWhere: Prisma.OrderReceiptWhereInput = { tenantId: actor.tenantId, account: { order: where } }
          const [rows, total] = await Promise.all([tx.orderReceipt.findMany({ where: paymentWhere, ...paging, orderBy, select: { id: true, reference: true, method: true, status: true, createdAt: true, account: { select: { order: { select: { id: true, reference: true, title: true, snapshot: true } } } } } }), tx.orderReceipt.count({ where: paymentWhere })])
          return finish(rows.map(row => ({ id: row.id, title: row.account.order.reference || row.account.order.title, reference: row.reference, status: row.status, relationship: savedRole(row.account.order.snapshot, contactId), responsible: "", context: row.method, createdAt: row.createdAt.toISOString(), href: orderHref(row.account.order.id, "payments") })), total, kind === "receipts" ? "sources" : "records")
        }
        const selectedWhere: Prisma.SalesOrderWhereInput = kind === "receivables" ? { AND: [where, { receivable: { isNot: null } }] } : where
        const [rows, total] = await Promise.all([tx.salesOrder.findMany({ where: selectedWhere, ...paging, orderBy, select: { id: true, reference: true, title: true, status: true, createdAt: true, snapshot: true } }), tx.salesOrder.count({ where: selectedWhere })])
        return finish(rows.map(row => ({ id: row.id, title: row.title, reference: row.reference || "Draft order", status: row.status, relationship: savedRole(row.snapshot, contactId), responsible: "", context: (row.snapshot as { content?: { supplierName?: string } }).content?.supplierName || "", createdAt: row.createdAt.toISOString(), href: orderHref(row.id, kind === "receivables" ? "payments" : kind === "documents" ? "documents" : undefined) })), total, kind === "documents" ? "sources" : "records")
      }, { isolationLevel: "RepeatableRead", maxWait: 20000, timeout: 20000 })
      if (!data.documentSource) return data.result
      const source = data.documentSource
      // Document owners retain their existing pagination size and download flow.
      const documents = source.kind === "documents"
        ? await (await import("@/application/order-documents/service")).applicationOrderDocuments(db, identity).list(source.id, q.page)
        : await (await import("@/application/payment-documents/service")).applicationPaymentDocuments(db, identity).list(source.id, q.page)
      return { ...data.result, mode: "records", sourceTitle: source.title, total: documents.total, page: documents.page, pageSize: documents.pageSize, totalPages: documents.totalPages, items: documents.items.map(row => ({ id: row.id, title: row.reference, reference: `Version ${row.version}`, status: row.isLatest ? "Current issued version" : "Historical version", relationship: "", responsible: "", context: documents.providers.find(provider => provider.key === row.providerKey)?.name || row.providerKey, createdAt: row.createdAt.toISOString(), href: orderHref(source.orderId, source.kind === "documents" ? "documents" : "payments") })) }
    },
  }
}
