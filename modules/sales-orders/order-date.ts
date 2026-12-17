import { createHash } from "node:crypto"
import type { Prisma, SalesOrder } from "@prisma/client"
import { z } from "zod"
import { recordDomainAuditEvent } from "@/lib/domain-audit"
import { salesOrderRecordScope } from "@/platform/access/record-scope"
import { moduleEnabled } from "@/platform/modules"
import { permits } from "@/platform/access/policy"
import { BusinessError, type BusinessActor } from "@/platform/policy"

type Tx = Prisma.TransactionClient
const day = (value: Date) => value.toISOString().slice(0, 10)
const conflict = (message: string) => new BusinessError(409, message)
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex")

const fields = {
  requestKey: z.uuid(), version: z.number().int().positive(), impactHash: z.string().regex(/^[a-f0-9]{64}$/),
  reason: z.string().trim().min(1).max(1000), newDate: z.iso.date().min(10).refine(v => !v.startsWith("0000")),
}
export const correctionSchema = z.discriminatedUnion("action", [
  z.object({ ...fields, action: z.literal("SUBMIT") }).strict(),
  z.object({ ...fields, action: z.enum(["APPROVE", "REJECT", "WITHDRAW"]), proposalId: z.uuid() }).strict(),
])
type Input = z.infer<typeof correctionSchema>

export async function correctionHistory(tx: Tx, actor: BusinessActor, orderId: string) {
  const events = await tx.salesOrderDateCorrection.findMany({
    where: { tenantId: actor.tenantId, orderId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  })
  const decisions = new Map(events.filter(e => e.proposalId).map(e => [e.proposalId, e.kind]))
  return events.map(e => ({
    id: e.id, kind: e.kind, decision: decisions.get(e.id), own: e.actorId === actor.userId,
    actorName: e.actorName, createdAt: e.createdAt, reason: e.reason, version: e.orderVersion,
    oldDate: day(e.oldDate), newDate: day(e.newDate), impactHash: e.impactHash,
  }))
}

export async function reviewOrderDate(tx: Tx, actor: BusinessActor, order: SalesOrder, today: string) {
  if (order.status === "CANCELLED" || !order.orderedOn || !order.reference) throw conflict("This order date cannot be changed.")
  const where = { tenantId: actor.tenantId, orderId: order.id }
  const [account, paymentSummary, invoices, units, documents, receipts] = await Promise.all([
    tx.orderReceivable.findFirst({ where, select: { version: true } }),
    tx.orderReceipt.aggregate({ where, _count: true, _min: { receivedOn: true } }),
    tx.customerInvoice.findMany({ where: { ...where, status: { not: "CANCELLED" } },
      select: { id: true, version: true, status: true, invoiceDate: true }, orderBy: [{ invoiceDate: "asc" }, { id: "asc" }] }),
    tx.unitReservation.findMany({ where: { ...where, status: { in: ["HELD", "ALLOCATED"] } },
      select: { id: true, version: true }, orderBy: { id: "asc" } }),
    tx.salesOrderDocument.count({ where }),
    tx.orderReceiptDocument.count({ where }),
  ])
  const posted = invoices.some(i => i.status === "POSTED" || i.status === "CREDITED")
  const payments = paymentSummary._count
  const flags = invoices.length || payments ? await tx.tenantModule.findMany({ where: { tenantId: actor.tenantId },
    select: { key: true, allowed: true, enabled: true } }) : []
  async function financialAccess(resource: "orderPayments" | "customerInvoices") {
    if (!moduleEnabled(flags, resource === "orderPayments" ? "receivables" : "invoicing") ||
        !permits(actor, "receivables.read") || !permits(actor, `${resource}.read`)) return false
    return !!await tx.salesOrder.findFirst({
      where: { AND: [{ id: order.id }, salesOrderRecordScope({ ...actor, operation: { resource, action: "read" } }, resource)] },
      select: { id: true },
    })
  }
  const canReviewInvoices = !invoices.length || await financialAccess("customerInvoices")
  const canReviewPayments = !payments || await financialAccess("orderPayments")
  const snapshot = order.snapshot as { content?: { bookingDate?: string } }
  return {
    oldDate: day(order.orderedOn), today, version: order.version, bookingDate: snapshot.content?.bookingDate || null,
    schedule: !!account, payments: canReviewPayments ? payments : null, invoices: canReviewInvoices ? invoices.length : null,
    firstPayment: canReviewPayments && paymentSummary._min.receivedOn ? day(paymentSummary._min.receivedOn) : null,
    canApproveImpact: canReviewPayments && (!posted || canReviewInvoices), units: units.length,
    documents, receipts, requiresApproval: payments > 0 || posted,
    latestAllowed: invoices.length && day(invoices[0].invoiceDate) < today ? day(invoices[0].invoiceDate) : today,
    impactHash: hash([where, order.version, order.orderedOn, account, payments, invoices, units, documents, receipts]),
  }
}

export async function correctOrderDate(tx: Tx, actor: BusinessActor, order: SalesOrder, today: string, input: Input) {
  const tenantId = actor.tenantId, orderId = order.id
  const { version, newDate, requestKey, reason, impactHash } = input
  const proposalId = input.action === "SUBMIT" ? null : input.proposalId
  const prior = await tx.salesOrderDateCorrection.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey } } })
  if (prior) {
    if (prior.actorId !== actor.userId || prior.orderId !== orderId || prior.orderVersion !== version ||
        day(prior.newDate) !== newDate || prior.reason !== reason || prior.impactHash !== impactHash ||
        prior.proposalId !== proposalId || (proposalId && prior.kind !== input.action))
      throw conflict("This request has already been used for another correction.")
    return { id: prior.id, kind: prior.kind }
  }
  const review = await reviewOrderDate(tx, actor, order, today)
  if (review.version !== version || impactHash !== review.impactHash)
    throw conflict("Related records have changed. Refresh and review the impact again.")
  if (newDate === review.oldDate || newDate > today) throw new BusinessError(400, "Choose a different date on or before today.")
  if (newDate > review.latestAllowed) throw conflict("The order date cannot be later than an existing invoice date.")
  const history = await correctionHistory(tx, actor, orderId)
  const pending = history.find(e => e.kind === "REQUEST" && !e.decision && e.impactHash === impactHash)
  const kind = input.action === "SUBMIT" ? (review.requiresApproval ? "REQUEST" : "APPLY") : input.action
  if (proposalId) {
    if (!pending || pending.id !== proposalId || pending.newDate !== newDate) throw conflict("This request is no longer pending.")
    if (pending.own !== (kind === "WITHDRAW")) throw new BusinessError(403, "Only the requester can withdraw. Another authorised user must review.")
    if (kind === "APPROVE" && !review.canApproveImpact) throw new BusinessError(403, "Review access to linked payments and posted invoices is required.")
  } else if (pending) throw conflict("Review the existing request before submitting another one.")
  const user = await tx.user.findFirstOrThrow({ where: { tenantId, id: actor.userId }, select: { name: true } })
  const row = await tx.salesOrderDateCorrection.create({ data: {
    tenantId, orderId, kind, proposalId, orderVersion: version, requestKey, reason, impactHash,
    oldDate: order.orderedOn!, newDate: new Date(newDate + "T00:00:00Z"), actorId: actor.userId, actorName: user.name || "Staff",
  }, select: { id: true, kind: true } })
  const changed = kind === "APPLY" || kind === "APPROVE"
  await recordDomainAuditEvent(tx, {
    tenantId, actorUserId: actor.userId, actorRole: actor.role, requestId: actor.requestId, entityType: "SalesOrder",
    entityId: orderId, event: "salesOrder.date." + kind.toLowerCase(), before: { orderedOn: review.oldDate, version },
    after: { orderedOn: changed ? newDate : review.oldDate, proposedDate: newDate, version: changed ? version + 1 : version,
      correctionId: row.id, proposalId, reason, impactHash },
  })
  return row
}
