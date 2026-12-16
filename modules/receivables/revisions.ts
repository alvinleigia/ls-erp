import { createHash, randomUUID } from "node:crypto"
import { Prisma } from "@prisma/client"
import type { z } from "zod"
import { BusinessError, type BusinessActor } from "@/platform/policy"
import { scheduleRevisionSchema, type receivableOpenSchema } from "@/lib/validation"
import type { ReceivablePlan } from "./contracts"
import { readReceivableBalances } from "./document-evidence"

type Tx = Prisma.TransactionClient
type Historical = NonNullable<z.infer<typeof receivableOpenSchema>["historical"]>
type Proposal = Extract<z.infer<typeof scheduleRevisionSchema>, {action: "PROPOSE"}>
const hash = (input: unknown) => createHash("sha256").update(JSON.stringify(input)).digest("hex")
const conflict = (message: string) => new BusinessError(409, message)
const D = Prisma.Decimal
const iso = (d: Date | null) => d?.toISOString().slice(0,10) ?? null

async function constraints(tx: Tx, tenantId: string, orderId: string) {
  const where = {tenantId, orderId}
  const invoice = await tx.customerInvoice.findFirst({where:{...where,status:{in:["POSTED","DRAFT"]}},select:{id:true}})
  const demand = await tx.salesOrderDocument.findFirst({where:{...where,providerKey:"payment-demand"},orderBy:{version:"desc"},select:{version:true}})
  return {invoiceBlocked: !!invoice, demandVersion: demand?.version ?? 0}
}

export async function revisionContext(tx: Tx, actor: BusinessActor, orderId: string, version: number) {
  const where = {tenantId:actor.tenantId,orderId}
  const events = await tx.orderScheduleRevision.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}]})
  const state = await constraints(tx,actor.tenantId,orderId)
  return {...state, events: events.map(({id,kind,proposalId,accountVersion,actorName,createdBy,createdAt,reason,details}) => {
    const plan = details as Prisma.JsonObject
    const resolved = events.find(e => e.proposalId===id)
    return {id,kind,proposalId,accountVersion,actorName,createdAt,reason,details,own:createdBy===actor.userId,
      status: kind!=="PROPOSE" ? kind : resolved?.kind ?? (version!==accountVersion || plan.demandVersion!==state.demandVersion ? "STALE" : "PENDING")}
  })}
}

async function details(tx: Tx, tenantId: string, orderId: string, data: Historical | Proposal, currency: string, today: string, plan: ReceivablePlan) {
  const state = await constraints(tx,tenantId,orderId)
  if (state.invoiceBlocked) throw conflict("Reconcile existing draft or posted invoices before changing instalments.")
  if (data.effectiveOn>today) throw new BusinessError(400,"Future revisions cannot be activated in advance.")
  const all = await readReceivableBalances(tx,tenantId,orderId)
  const eligible = all.filter(l => l.category==="CONSIDERATION" && l.outstanding.gt(0))
  const selected = "sources" in data ? eligible.filter(l => data.sources.includes(l.id)) : eligible
  if (!selected.length || ("sources" in data && selected.length!==data.sources.length))
    throw conflict("Choose each outstanding sale instalment once. Refresh to see current balances.")
  if (eligible.length-selected.length+data.rows.length>30 || all.filter(l=>l.outstanding.gt(0)).length-selected.length+data.rows.length>60)
    throw new BusinessError(400,"Keep at most 30 outstanding sale instalments and 60 open lines.")
  const digits = new Intl.NumberFormat("en",{style:"currency",currency}).resolvedOptions().maximumFractionDigits ?? 2
  const outgoing = selected.map(line=>({
    side:"OUT", id:line.id, label:line.label, amount:line.outstanding.toString(), paid:line.paid.toString(),
    scheduled:line.amount.toString(), dueOn:iso(line.dueOn), expectedOn:iso(line.expectedOn),
    condition:line.condition ?? plan.lines[line.position]?.conditions ?? "",
  }))
  const incoming = data.rows.map(row=>{
    const amount = new D(row.amount)
    if (!amount.gt(0) || amount.decimalPlaces()>digits) throw new BusinessError(400,`Use positive amounts with at most ${digits} decimal places.`)
    return {...row, amount:amount.toString(), side:"IN", id:randomUUID()}
  })
  const sum = (entries: {amount:string}[])=>entries.reduce((value,row)=>value.plus(row.amount),new D(0))
  if (!sum(outgoing).eq(sum(incoming))) throw new BusinessError(400,`New instalments must total ${currency} ${sum(outgoing).toFixed(digits)}.`)
  const overdue = (entries: {amount:string; dueOn:string|null}[])=>sum(entries.filter(e=>e.dueOn && e.dueOn<today))
  const separateApproval = "sources" in data && (data.separateApproval || state.demandVersion>0 || overdue(outgoing).gt(0))
  return {effectiveOn:data.effectiveOn,evidence:data.evidence,demandVersion:state.demandVersion,separateApproval,
    beforeOverdue:overdue(outgoing).toString(),afterOverdue:overdue(incoming).toString(),reviewedOn:today,
    entries:[...outgoing,...incoming]}
}

export async function matchOpening(tx: Tx, actor: BusinessActor, orderId: string, data?: Historical) {
  const existing = await tx.orderScheduleRevision.findFirst({where:{tenantId:actor.tenantId,orderId,kind:"HISTORICAL"}})
  if (existing ? !data || existing.requestHash!==hash(data) || existing.createdBy!==actor.userId : !!data)
    throw conflict("Receivables already opened with a different schedule.")
}

export async function openingRevision(tx: Tx, actor: BusinessActor, orderId: string, data: Historical, currency: string, today: string, actorName: string, plan: ReceivablePlan) {
  const tenantId = actor.tenantId
  const snapshot = await details(tx,tenantId,orderId,data,currency,today,plan)
  await tx.orderScheduleRevision.create({data:{tenantId,orderId,actorName,createdBy:actor.userId,kind:"HISTORICAL",
    requestKey:data.requestKey,requestHash:hash(data),accountVersion:2,reason:data.reason,details:snapshot}})
}

export async function writeRevision(tx: Tx, actor: BusinessActor, orderId: string, input: unknown, currency: string, today: string, actorName: string, plan: ReceivablePlan) {
  const data = scheduleRevisionSchema.parse(input)
  const tenantId = actor.tenantId, requestKey = data.requestKey, requestHash = hash(data)
  const prior = await tx.orderScheduleRevision.findUnique({where:{tenantId_requestKey:{tenantId,requestKey}}})
  if (prior) {
    if (prior.createdBy!==actor.userId || prior.orderId!==orderId || prior.requestHash!==requestHash) throw conflict("Request already used for another revision.")
    return {row:prior,replay:true}
  }
  const account = await tx.orderReceivable.findUnique({where:{tenantId_orderId:{tenantId,orderId}}})
  if (!account) throw conflict("Open receivables first.")
  const base = {tenantId,orderId,requestKey,requestHash,actorName,createdBy:actor.userId,kind:data.action,reason:data.reason}
  if (data.action==="PROPOSE") {
    if (account.version!==data.version) throw conflict("Balance changed. Refresh the schedule.")
    const snapshot = await details(tx,tenantId,orderId,data,currency,today,plan)
    const last = await tx.orderScheduleRevision.findFirst({where:{tenantId,orderId,kind:{in:["APPROVE","HISTORICAL"]}},orderBy:{accountVersion:"desc"}})
    if (last && data.effectiveOn<String((last.details as Prisma.JsonObject).effectiveOn)) throw conflict("This date predates the current schedule.")
    return {row:await tx.orderScheduleRevision.create({data:{...base,accountVersion:account.version,details:snapshot}}),replay:false}
  }
  const proposalId = data.proposalId
  const proposal = await tx.orderScheduleRevision.findFirst({where:{tenantId,orderId,id:proposalId,kind:"PROPOSE"}})
  if (!proposal || await tx.orderScheduleRevision.count({where:{tenantId,orderId,proposalId}})) throw conflict("Proposal is unavailable or already resolved.")
  const snapshot = proposal.details as Prisma.JsonObject
  if (data.action==="WITHDRAW" && actor.userId!==proposal.createdBy) throw new BusinessError(403,"Only the author may withdraw this proposal.")
  if (data.action==="APPROVE") {
    const state = await constraints(tx,tenantId,orderId)
    if (state.invoiceBlocked || state.demandVersion!==snapshot.demandVersion || proposal.accountVersion!==account.version)
      throw conflict("Financial details changed. Review the latest schedule and submit a new proposal.")
    const overdue = (snapshot.entries as Prisma.JsonObject[]).some(e=>e.side==="OUT" && e.dueOn && String(e.dueOn)<today)
    if ((overdue || snapshot.separateApproval) && actor.userId===proposal.createdBy)
      throw new BusinessError(403,"Another authorised manager must approve this revision.")
  }
  const approved = data.action==="APPROVE"
  return {row:await tx.orderScheduleRevision.create({data:{...base,proposalId,accountVersion:account.version+(approved?1:0),details:approved?snapshot:{}}}),replay:false}
}
