import { requireOpenDates } from "@/platform/finance/periods"
import { checkCash, currentControls, requireUnmatched } from "@/platform/finance/payment-controls"
import { randomUUID } from "node:crypto"
import { isDeepStrictEqual } from "node:util"
import { z } from "zod"
import type { OrderPaymentCorrection, Prisma } from "@prisma/client"
import { orderPaymentSchema } from "@/lib/validation"
import { BusinessError } from "@/platform/policy"
import { needsPaymentReview } from "./payment-details"

type Tx = Prisma.TransactionClient
const fields = orderPaymentSchema.shape
const details = z.strictObject({
  receivedOn: fields.receivedOn, method: fields.method, bankName: fields.bankName,
  transferType: fields.transferType, reference: fields.reference, closedPeriod: z.boolean(),
})
const common = { version: fields.version, requestKey: fields.requestKey }
const reason = z.string().trim().min(1).max(2000)
export const correctionSchema = z.discriminatedUnion("action", [
  z.strictObject({ ...common, action: z.literal("SUBMIT"), details, reason }),
  z.strictObject({ ...common, action: z.enum(["APPROVE", "WITHDRAW"]), proposalId: z.uuid() }),
  z.strictObject({ ...common, action: z.literal("REJECT"), proposalId: z.uuid(), reason }),
])
type Input = z.infer<typeof correctionSchema>

export function pendingCorrection(events: OrderPaymentCorrection[]) {
  return events.find(e => e.kind === "REQUEST" && !events.some(d => d.proposalId === e.id))
}

export function correctionSummary(events: OrderPaymentCorrection[], actorId: string, reviewer: boolean) {
  const proposal = pendingCorrection(events)
  return {
    pending: proposal ? {
      id: proposal.id, details: details.parse(proposal.details), actorName: proposal.actorName, reason: proposal.reason,
      own: proposal.actorId === actorId, canReview: reviewer && proposal.actorId !== actorId,
    } : null,
    history: events.map(({kind, actorName, createdAt, reason, replacementId}) => ({kind, actorName, createdAt, reason, replacementId})),
  }
}

export async function correctPayment(tx: Tx, where: { tenantId: string; orderId: string; paymentId: string },
  actor: { actorId: string; actorName: string; reviewer: boolean; canReverse: boolean }, today: string, input: Input, currency: string, property: boolean,
  checkVersion: () => Promise<void>) {
  const { tenantId, orderId, paymentId } = where
  const { requestKey, version } = input
  const previous = await tx.orderPaymentCorrection.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey } } })
  if (previous) {
    const same = input.action === "SUBMIT"
      ? ["REQUEST", "APPLY"].includes(previous.kind) && isDeepStrictEqual(previous.details, input.details)
      : previous.kind === input.action && previous.proposalId === input.proposalId
    if (!same || previous.actorId !== actor.actorId || previous.paymentId !== paymentId || previous.orderId !== orderId ||
      previous.accountVersion !== version + 1 || ("reason" in input && input.reason !== previous.reason))
      throw new BusinessError(409, "This request was already used for another correction.")
    return { event: previous, replay: true }
  }
  await checkVersion()
  const payment = await tx.orderReceipt.findFirst({
    where: { tenantId, orderId, id: paymentId },
    include: { controls: {orderBy:{accountVersion:'desc'}}, allocations: true, _count: { select: { documents: true } } },
  })
  if (!payment) throw new BusinessError(404, "Payment not found.")
  if (payment.status !== "POSTED") throw new BusinessError(409, "This payment has already been reversed.")
  const proposal = pendingCorrection(await tx.orderPaymentCorrection.findMany({ where }))
  const documentCount = payment._count.documents
  const originalDate = payment.receivedOn.toISOString().slice(0, 10)
  let kind: string
  let correction: z.infer<typeof details>
  let explanation: string
  if (input.action === "SUBMIT") {
    if (proposal) throw new BusinessError(409, "A correction is already awaiting review.")
    correction = input.details
    explanation = input.reason
    kind = !actor.canReverse || needsPaymentReview(originalDate, correction.receivedOn, today, documentCount, correction.closedPeriod, payment.method, correction.method) ? "REQUEST" : "APPLY"
  } else {
    if (!proposal || proposal.id !== input.proposalId) throw new BusinessError(409, "This correction is no longer pending.")
    if (input.action === "WITHDRAW" ? proposal.actorId !== actor.actorId : !actor.reviewer || proposal.actorId === actor.actorId)
      throw new BusinessError(403, "Only the requester can withdraw. A different authorised manager must review.")
    if (input.action === "APPROVE" && proposal.documentCount !== documentCount)
      throw new BusinessError(409, "Receipt documents changed. Reject this request and submit a fresh correction.")
    correction = details.parse(proposal.details)
    explanation = input.action === "REJECT" ? input.reason : proposal.reason
    kind = input.action
  }
  let replacementId: string | null = null
  const identity = { createdBy: actor.actorId, actorName: actor.actorName }
  if (kind !== "WITHDRAW" && kind !== "REJECT") {
    const { receivedOn, method, bankName, transferType, reference } = correction
    const controls = currentControls(payment.controls, payment.note)
    requireUnmatched(controls.reconciled)
    await requireOpenDates(tx, tenantId, originalDate, receivedOn)
    await checkCash(tx, {tenantId, id:orderId, currency}, property, method, payment.amount, paymentId)
    // Reuse payment validation, including transfer/method compatibility and non-cash references.
    orderPaymentSchema.parse({ requestKey, version, amount: payment.amount.toFixed(), receivedOn, method, bankName, transferType, reference })
    if (receivedOn > today) throw new BusinessError(400, "Payment date cannot be in the future.")
    if (receivedOn === originalDate && method === payment.method && bankName === payment.bankName &&
      transferType === payment.transferType && reference === payment.reference)
      throw new BusinessError(400, "Change at least one payment detail.")
    if (await tx.invoicePaymentApplication.findFirst({ where: { ...where, release: null }, select: { id: true } }))
      throw new BusinessError(409, "Release the invoice application before correcting this payment.")
    const referenceKey = reference.toLowerCase()
    if (referenceKey && await tx.orderReceipt.count({ where: { tenantId, method, referenceKey, status: "POSTED", id: { not: paymentId } } }))
      throw new BusinessError(409, "This payment reference has already been recorded.")
    if (kind !== "REQUEST") {
      // Both legs share the order lock, transaction and account version. Never re-run FIFO allocation.
      await tx.orderReceiptReversal.create({ data: {
        ...where, ...identity, requestKey: randomUUID(), kind: "CORRECTION", reason: explanation, effectiveOn: new Date(today),
      } })
      await tx.orderReceipt.update({ where: { tenantId_id: { tenantId, id: paymentId } }, data: { status: "REVERSED" } })
      const replacement = await tx.orderReceipt.create({ data: {
        tenantId, orderId, ...identity, requestKey: randomUUID(), amount: payment.amount,
        allocationCategory: payment.allocationCategory, note: controls.note, receivedOn: new Date(receivedOn),
        method, bankName, transferType, reference, referenceKey,
      } })
      replacementId = replacement.id
      await tx.orderReceiptAllocation.createMany({ data: payment.allocations.map(({lineId, amount}) => ({
        tenantId, orderId, paymentId: replacement.id, lineId, amount,
      })) })
    }
  }
  const event = await tx.orderPaymentCorrection.create({ data: {
    ...where, requestKey, kind, details: correction, documentCount, reason: explanation, replacementId,
    proposalId: proposal?.id, accountVersion: version + 1, actorId: actor.actorId, actorName: actor.actorName,
  } })
  return { event, replay: false }
}
