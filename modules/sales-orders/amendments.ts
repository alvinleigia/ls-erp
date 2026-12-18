import { createHash } from "node:crypto"
import { isDeepStrictEqual } from "node:util"
import type { Prisma, SalesOrder, SalesOrderAmendment } from "@prisma/client"
import { z } from "zod"
import { recordDomainAuditEvent } from "@/lib/domain-audit"
import { BusinessError, type BusinessActor } from "@/platform/policy"
import { participantSnapshotSchema } from "@/platform/participants/validation"
import { calculateQuotation } from "@/modules/sales-documents/quotation-calculation"
import type { QuotationSnapshot } from "@/modules/sales-documents/quotation-service"
import type { SalesOrderSource } from "./contracts"

type Tx = Prisma.TransactionClient
const conflict = (message: string) => new BusinessError(409, message)
const digest = (data: unknown) => createHash("sha256").update(JSON.stringify(data)).digest("hex")
const amendments = z.object({
  applicants: z.array(z.string().min(1).max(120)).max(99),
  charges: z.array(z.object({
    index: z.number().int().min(0).max(29),
    amount: z.string().regex(/^\d{1,12}(\.\d{1,4})?$/).refine(v => Number(v) > 0),
  }).strict()).max(30),
  evidence: z.string().trim().min(1).max(300),
}).strict()
const common = {
  version: z.number().int().positive(), requestKey: z.uuid(), reason: z.string().trim().min(1).max(1000),
  impactHash: z.string().regex(/^[a-f0-9]{64}$/),
}
export const amendmentSchema = z.discriminatedUnion("action", [
  z.object({ ...common, action: z.literal("REQUEST"), edits: amendments }).strict(),
  z.object({ ...common, action: z.enum(["APPROVE","REJECT","WITHDRAW"]), proposalId: z.uuid() }).strict(),
])
type Input = z.infer<typeof amendmentSchema>
type Edits = z.infer<typeof amendments>
type Summary = {
  applicants: string[]
  charges: { label: string; from: string; to: string }[]
  currency: string; previousExtras: string; extras: string; consideration: string
}
type Saved = { edits: Edits; summary: Summary }

const key = (p: { kind: string; id: string }) => p.kind + ":" + p.id
const where = (o: SalesOrder) => ({ tenantId: o.tenantId, orderId: o.id })
function display(row: SalesOrderAmendment, actor: BusinessActor) {
  const { edits, summary } = row.changes as unknown as Saved
  return { id: row.id, kind: row.kind, own: actor.userId === row.actorId, version: row.orderVersion,
    actorName: row.actorName, reason: row.reason, createdAt: row.createdAt, proposalId: row.proposalId,
    evidence: edits.evidence, summary }
}
export async function amendmentHistory(tx: Tx, actor: BusinessActor, order: SalesOrder) {
  const events = await tx.salesOrderAmendment.findMany({ where: where(order), orderBy: [{createdAt:"desc"},{id:"desc"}] })
  const decisions = new Map(events.map(e => [e.proposalId, e.kind]))
  const pending = events.find(e => e.kind === "REQUEST" && !decisions.has(e.id) && e.orderVersion === order.version && order.status === "CONFIRMED")
  return { pending, history: events.map(e => ({ ...display(e, actor), decision: e.kind === "REQUEST"
    ? decisions.get(e.id) ?? (pending?.id === e.id ? "PENDING" : "STALE") : null })) }
}

export async function amendmentOptions(tx: Tx, actor: BusinessActor, order: SalesOrder, source: SalesOrderSource) {
  if (order.status !== "CONFIRMED" || !source.amendmentSource) throw conflict("Only confirmed orders support amendments.")
  const w = where(order)
  const [account, invoice, tax, units, documents] = await Promise.all([
    tx.orderReceivable.findFirst({where:w,select:{orderId:true}}),
    tx.customerInvoice.findFirst({where:w,select:{id:true}}),
    tx.salesOrderTaxAcceptance.findFirst({where:w,select:{orderId:true}}),
    tx.unitReservation.findMany({where:w,select:{id:true,status:true,version:true},orderBy:{id:"asc"}}),
    tx.salesOrderDocument.count({where:w}),
  ])
  if (account || invoice || tax) throw conflict("Applicant and charge amendments are locked because this order has receivables, invoices or accepted tax pricing.")
  const snapshot = order.snapshot as unknown as QuotationSnapshot
  const original = participantSnapshotSchema.safeParse(snapshot.participants)
  if (!original.success) throw conflict("This order has no verified applicant list.")
  const current = await source.amendmentSource(tx, actor, order.quotationId)
  const rows = original.data.participants
  const main = rows.find(p => p.role === "CUSTOMER")!
  if (!current.participants.participants.some(p => p.role === "CUSTOMER" && key(p.party) === key(main.party)))
    throw conflict("The primary customer differs from the saved order. A change of ownership requires separate review.")
  const candidates = current.participants.participants.filter(p => p.role === "ADDITIONAL_CUSTOMER" &&
    !rows.some(old => key(old.party) === key(p.party)))
  const review = await source.reviewConfirmation?.(tx, actor, order.snapshot)
  const impactHash = digest([w, order.version, order.snapshot, current, review, units, documents])
  const charges = snapshot.content.charges.flatMap((c,index) => c.included || c.kind === "TBD" ? [] :
    [{ index, label:c.label, amount:snapshot.calculation.charges[index].amount!, kind:c.kind, due:c.due }])
  return { candidates, snapshot, view: { impactHash, version:order.version, currency:order.currency, documents,
    existing: rows.map(p => p.party.name), extras:snapshot.calculation.extras, charges,
    applicants: candidates.map(p => ({ key:key(p.party), name:p.party.name, email:p.information?.email || p.party.email })) } }
}

export function buildAmendment(options: Awaited<ReturnType<typeof amendmentOptions>>, edits: Edits) {
  const { snapshot, candidates, view } = options
  const before = { participants:snapshot.participants!, charges:snapshot.content.charges, calculation:snapshot.calculation }
  const added = candidates.filter(p => edits.applicants.includes(key(p.party)))
  if (added.length !== edits.applicants.length || (!added.length && !edits.charges.length))
    throw conflict("Choose a new applicant or correct an extra charge.")
  const participants = { ...before.participants, participants:[...before.participants.participants, ...added] }
  participantSnapshotSchema.parse(participants)
  const charges = structuredClone(before.charges)
  const digits = new Intl.NumberFormat("en",{style:"currency",currency:view.currency}).resolvedOptions().maximumFractionDigits ?? 2
  for (const {index,amount} of edits.charges) {
    if (!view.charges.some(c => c.index === index) || edits.charges.filter(c => c.index === index).length !== 1)
      throw conflict("Choose each known extra charge only once.")
    if ((amount.split(".")[1]?.length ?? 0) > digits) throw conflict("Use the order currency precision.")
    charges[index] = { ...charges[index], kind:"FIXED", value:amount }
  }
  let calculation = before.calculation
  if (edits.charges.length) {
    if (!isDeepStrictEqual(calculateQuotation(snapshot.content),before.calculation))
      throw conflict("The original calculation cannot be reproduced. Review the source quotation.")
    try { calculation = calculateQuotation({ ...snapshot.content, charges }) }
    catch { throw conflict("Check the corrected amounts. The new quotation total must be within the supported range.") }
  }
  const changed = edits.charges.map(({index}) => ({ label:charges[index].label, from:before.calculation.charges[index].amount!, to:calculation.charges[index].amount! }))
  if (changed.some(c => c.from === c.to)) throw conflict("Enter a different amount for every selected charge.")
  const summary: Summary = { applicants:added.map(p => p.party.name), charges:changed, currency:view.currency,
    previousExtras:before.calculation.extras, extras:calculation.extras, consideration:calculation.consideration }
  return { before, after:{participants,charges,calculation}, edits, summary }
}

export async function amendOrder(tx: Tx, actor: BusinessActor, order: SalesOrder, source: SalesOrderSource, input: Input) {
  const { action, requestKey, version, reason, impactHash } = input
  const proposalId = action === "REQUEST" ? null : input.proposalId
  const prior = await tx.salesOrderAmendment.findUnique({ where:{tenantId_requestKey:{tenantId:order.tenantId,requestKey}} })
  if (prior) {
    if (prior.actorId !== actor.userId || prior.orderId !== order.id || prior.kind !== action || prior.orderVersion !== version ||
        prior.reason !== reason || prior.proposalId !== proposalId || prior.impactHash !== impactHash ||
        (input.action === "REQUEST" && !isDeepStrictEqual((prior.changes as unknown as Saved).edits,input.edits)))
      throw conflict("This request key has already been used.")
    return {id:prior.id,kind:prior.kind}
  }
  if (version !== order.version || order.status !== "CONFIRMED") throw conflict("Refresh this order before continuing.")
  const { pending } = await amendmentHistory(tx,actor,order)
  if (action === "REQUEST") {
    if (pending) throw conflict("An amendment is already pending.")
  } else {
    if (!pending || pending.id !== proposalId || pending.impactHash !== impactHash) throw conflict("This proposal is no longer current.")
    if ((action === "WITHDRAW") !== (actor.userId === pending.actorId))
      throw new BusinessError(403,"Only the requester can withdraw. A different authorised user must review.")
  }
  let changes = pending?.changes
  if (action === "REQUEST" || action === "APPROVE") {
    const options = await amendmentOptions(tx,actor,order,source)
    if (impactHash !== options.view.impactHash) throw conflict("Source data changed. Withdraw or decline the request and review again.")
    const edits = input.action === "REQUEST" ? input.edits : (pending!.changes as unknown as Saved).edits
    const patch = buildAmendment(options, edits)
    const proof = await source.onConfirm(tx,actor,{ ...options.snapshot, participants:patch.after.participants } as unknown as Prisma.JsonValue)
    const checked = JSON.parse(JSON.stringify({...patch,proof}))
    if (pending && !isDeepStrictEqual(checked,pending.changes)) throw conflict("The proposed changes are stale.")
    changes = checked
  }
  const user = await tx.user.findFirstOrThrow({where:{tenantId:order.tenantId,id:actor.userId},select:{name:true}})
  const row = await tx.salesOrderAmendment.create({data:{...where(order),orderVersion:version,kind:action,requestKey,
    proposalId,reason,impactHash,changes:changes as Prisma.InputJsonValue,actorId:actor.userId,actorName:user.name || "Staff"},
    select:{id:true,kind:true}})
  await recordDomainAuditEvent(tx,{tenantId:order.tenantId,actorUserId:actor.userId,actorRole:actor.role,requestId:actor.requestId,
    entityType:"SalesOrder",entityId:order.id,event:"salesOrder.amendment."+action.toLowerCase(),before:{version},
    after:{amendmentId:row.id,proposalId,reason,impactHash,version:action==="APPROVE"?version+1:version}})
  return row
}
