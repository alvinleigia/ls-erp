import { closePeriod, closeSchema, lockedThrough, periodHistory, requireOpenDates } from "@/platform/finance/periods"
import { checkCash, currentControls, paymentControlSchema, requireUnmatched } from "@/platform/finance/payment-controls"
import { writeRevision, revisionContext, openingRevision, matchOpening } from "./revisions"
import { categoryBalances } from "./categories"
import { correctPayment, correctionSchema, correctionSummary, pendingCorrection } from "./payment-correction"
import { attributionChoiceSchema } from "@/platform/collaborators/report-validation"
import { readReceivableBalances } from "./document-evidence"
import { readAttributionChoices } from "@/platform/collaborators/report-choices"
import { authorizeBusinessOperation } from "@/platform/access/operation"
import { recordActionAccess } from "@/platform/access/record-actions"

import { Prisma, type PrismaClient } from "@prisma/client"

import { requirePermission, permits } from "@/platform/access/policy"
import type { Requirement } from "@/platform/access/catalog"
import { BusinessError, type BusinessActor } from "@/platform/policy"

import { serializationConflict } from "@/platform/database-errors"
import { recordDomainAuditEvent } from "@/lib/domain-audit"
import { isDeepStrictEqual } from "node:util"
import { pendingExtras, type HeldCharges } from "./estimates"
import { receivableEstimateSchema, receivableDateChangeSchema, receivableOpenSchema, receivableListSchema, receivableChargeConfirmSchema, orderPaymentSchema, orderPaymentReversalSchema } from "@/lib/validation"
import type { ReceivableSource } from "./contracts"
import { readReceivableOverview, receivableOverviewSet } from "./overview"
type Tx = Prisma.TransactionClient
const D = Prisma.Decimal
const financialManager = (actor: BusinessActor) => actor.role === "ADMIN" || actor.role === "MANAGER"
const iso = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null
const date = (value: string) => new Date(`${value}T00:00:00.000Z`)
export function createReceivableService(db: PrismaClient, identity: Pick<BusinessActor, "tenantId" | "userId" | "requestId">, source: ReceivableSource) {
  async function run<T>(requirement: Requirement, write: boolean, fn: (tx: Tx, actor: BusinessActor) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await db.$transaction(async tx => {
          const actor = await authorizeBusinessOperation(tx, identity, requirement, ["receivables"])
          requirePermission(actor, ["salesOrders.read", "receivables.read"])
          return fn(tx, actor)
        }, { isolationLevel: "Serializable", maxWait: 20000, timeout: 20000 })
      } catch (e) {
        if ((serializationConflict(e) || (e as { code?: string }).code === "P2002") && attempt < 3) continue
        if (serializationConflict(e) || (e as { code?: string }).code === "P2002") throw new BusinessError(409, "The balance or payment reference changed. Refresh and try again.")
        throw e
      }
    }
  }
  async function find(tx: Tx, actor: BusinessActor, id: string, lock = false) {
    const where = { AND: [{ tenantId: actor.tenantId, id }, source.scope(actor)] }
    if (!await tx.salesOrder.findFirst({ where, select: { id: true } })) throw new BusinessError(404, "Sales order not found.")
    if (lock) await tx.$queryRaw`SELECT id FROM "SalesOrder" WHERE "tenantId"=${actor.tenantId} AND id=${id} FOR UPDATE`
    return tx.salesOrder.findFirstOrThrow({ where })
  }
  function orderAccess(tx: Tx, actor: BusinessActor, id: string, resource: "receivables" | "orderPayments") {
    return recordActionAccess(actor, resource, id, tx, async action => tx.salesOrder.findFirst({
      where: { AND: [{ tenantId: actor.tenantId, id }, source.scope({ ...actor, operation: { resource, action } })] },
      select: { id: true },
    }))
  }
  async function requireReceivablesApproval(tx: Tx, actor: BusinessActor, id: string) {
    requirePermission(actor, "receivables.approve")
    await find(tx, {...actor,operation:{resource:"receivables",action:"approve"}}, id)
  }
  async function today(tx: Tx, tenantId: string) {
    const settings = await tx.appSetting.findFirst({ where: { tenantId }, select: { timeZone: true } })
    const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT CURRENT_TIMESTAMP AS now`
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: settings?.timeZone || "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now)
    const value = (key: string) => parts.find(p => p.type === key)!.value
    return `${value("year")}-${value("month")}-${value("day")}`
  }
  async function audit(tx: Tx, actor: BusinessActor, orderId: string, event: string, after: Prisma.InputJsonObject) {
    await recordDomainAuditEvent(tx, { tenantId: actor.tenantId, actorUserId: actor.userId, actorRole: actor.role, requestId: actor.requestId, entityType: "OrderReceivable", entityId: orderId, event: `receivable.${event}`, after })
  }
  async function actorName(tx: Tx, actor: BusinessActor) {
    return (await tx.user.findFirstOrThrow({ where: { tenantId: actor.tenantId, id: actor.userId }, select: { name: true } })).name || "Staff"
  }
  async function balances(tx: Tx, tenantId: string, orderId: string) {
    return readReceivableBalances(tx,tenantId,orderId)
  }
  async function accountForWrite(tx: Tx, tenantId: string, orderId: string, status: string, version: number) {
    if (status !== "CONFIRMED") throw new BusinessError(409, "Payments require a confirmed order.")
    const account = await tx.orderReceivable.findUnique({ where: { tenantId_orderId: { tenantId, orderId } } })
    if (!account) throw new BusinessError(409, "Open receivables before recording payments.")
    if (account.version !== version) throw new BusinessError(409, "This balance changed. Refresh before continuing.")
    return account
  }
  async function bump(tx: Tx, tenantId: string, orderId: string) {
    await tx.orderReceivable.update({ where: { tenantId_orderId: { tenantId, orderId } }, data: { version: { increment: 1 } } })
  }
  return {
    periods() {
      return run("businessSettings.read", false, async (tx, actor) =>
        periodHistory(tx, actor, await today(tx, actor.tenantId)))
    },
    closePeriod(input: unknown) {
      const data = closeSchema.parse(input)
      return run("businessSettings.edit", true, async (tx, actor) =>
        closePeriod(tx, actor, await today(tx, actor.tenantId), data))
    },
    paymentControl(id: string, paymentId: string, input: unknown) {
      const data = paymentControlSchema.parse(input)
      return run(["orderPayments.read","orderPayments.create"], true, async (tx, actor) => {
        const {tenantId, userId} = actor
        const order = await find(tx, actor, id, true)
        for (const action of ["read","create"] as const)
          await find(tx, {...actor, operation:{resource:"orderPayments",action}}, id)
        if (data.kind !== "NOTE") {
          if (!financialManager(actor)) throw new BusinessError(403, "Only a manager or administrator can reconcile payments.")
          await requireReceivablesApproval(tx, actor, id)
        }
        const where = {tenantId, orderId:id, paymentId}
        const existing = await tx.paymentControlEvent.findUnique({where:{tenantId_requestKey:{tenantId,requestKey:data.requestKey}}})
        if (existing) {
          if (existing.orderId !== id || existing.paymentId !== paymentId || existing.actorId !== userId ||
              existing.accountVersion !== data.version+1 || existing.value !== data.value || existing.reason !== data.reason || existing.kind !== data.kind)
            throw new BusinessError(409,"This request was already used for another change.")
          return existing
        }
        await accountForWrite(tx, tenantId, id, order.status, data.version)
        const payment = await tx.orderReceipt.findFirst({where:{tenantId,orderId:id,id:paymentId},
          include:{controls:{orderBy:{accountVersion:"desc"}}, corrections:true}})
        if (!payment || payment.status !== "POSTED") throw new BusinessError(409,"Select an active payment.")
        const current = currentControls(payment.controls,payment.note)
        if (data.kind === "NOTE") {
          if (data.value === current.note) throw new BusinessError(400,"Change the note before saving.")
        } else {
          await requireOpenDates(tx,tenantId,payment.receivedOn)
          if (payment.method === "CASH") throw new BusinessError(400,"A cash payment has no bank match.")
          if (pendingCorrection(payment.corrections)) throw new BusinessError(409,"Resolve the pending correction first.")
          if ((data.kind === "RECONCILE") === !!current.reconciled) throw new BusinessError(409,"The bank match has changed. Refresh the payment.")
        }
        const event = await tx.paymentControlEvent.create({data:{...where,
          actorId:userId,actorName:await actorName(tx,actor),kind:data.kind,value:data.value,reason:data.reason,
          requestKey:data.requestKey,accountVersion:data.version+1}})
        await bump(tx,tenantId,id)
        await audit(tx,actor,id,"payment."+data.kind.toLowerCase(),{paymentId,requestKey:data.requestKey,accountVersion:event.accountVersion,reason:data.reason})
        return event
      })
    },
    list(input: unknown) {
      const query = receivableListSchema.parse(input)
      return run("receivables.read", false, async (tx, actor) => ({ ...await readReceivableOverview(tx, actor.tenantId, source.visibleOrderIds(actor, query), await today(tx, actor.tenantId), query, source.pendingOrderIds?.(actor)), canFilterOrigin: permits(actor,"opportunities.read") }))
    },
    attributionChoices(input: unknown) {
      const { choice, q: search, selectedId, recordQuery, ...filters } = (input && typeof input === "object" && !Array.isArray(input) ? input : {}) as Record<string, unknown>
      const selection = attributionChoiceSchema.parse({ choice, q: search, selectedId }), query = receivableListSchema.parse({ ...filters, q: recordQuery })
      return run(["receivables.read", "opportunities.read"], false, async (tx, actor) => {
        const cte = receivableOverviewSet(actor.tenantId, source.visibleOrderIds(actor,query), await today(tx,actor.tenantId), query, source.pendingOrderIds?.(actor))
        const orderIds = Prisma.sql`${cte} SELECT "orderId" FROM filtered`
        return readAttributionChoices(tx,actor.tenantId,source.attributionSources(actor,orderIds),selection,query.page,query.pageSize)
      })
    },
    get(id: string, requestedPage = 1, paymentView: "active" | "all" = "all") {
      return run("receivables.read", false, async (tx, actor) => {
        const order = await find(tx, actor, id), tenantId = actor.tenantId, plan = source.plan(order.snapshot), currentDay = await today(tx, tenantId)
        const account = await tx.orderReceivable.findUnique({ where: { tenantId_orderId: { tenantId, orderId: id } } })
        const lines = account ? (await balances(tx, tenantId, id)).map(line=>({...line,condition:line.condition ?? (line.category==="CONSIDERATION" ? plan.lines[line.position]?.conditions : null)})) : []
        const [receivableAccess, paymentAccess] = await Promise.all([orderAccess(tx, actor, id, "receivables"), orderAccess(tx, actor, id, "orderPayments")])
        const recordAccess = { resource: "receivables" as const, id, permissions: { ...receivableAccess.permissions, ...paymentAccess.permissions } }
        const canReadPayments = !!paymentAccess.permissions["orderPayments.read"], active = order.status === "CONFIRMED"
        const requested = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 1000000) : 1, pageSize = 10
        const where = { tenantId, orderId: id }
        const canReverse = active && !!account && canReadPayments && !!paymentAccess.permissions["orderPayments.cancel"]
        const canCorrect = active && !!account && canReadPayments && !!paymentAccess.permissions["orderPayments.create"] &&
          (canReverse || !!paymentAccess.permissions["orderPayments.request"])
        // Count and page the same view. Balance calculations always use the full ledger.
        const counts = account && canReadPayments ? await tx.orderReceipt.groupBy({
          by: ["status"], where, _count: true,
        }) : []
        const posted = counts.find(row => row.status === "POSTED")?._count ?? 0
        const historicalCount = counts.reduce((sum, row) => sum + row._count, 0) - posted
        const total = paymentView === "active" ? posted : posted + historicalCount
        const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)))
        const paymentWhere = paymentView === "active" ? { ...where, status: "POSTED" as const } : where
        const payments = total ? await tx.orderReceipt.findMany({ where: paymentWhere, include: {
          reversal: true, _count: { select: { documents: true } },
          controls: { orderBy: { accountVersion: "desc" } },
          corrections: { orderBy: { accountVersion: "desc" } },
          replaces: { select: { paymentId: true, reason: true, original: { select: { receivedOn: true, method: true, bankName: true, transferType: true, reference: true } } } },
        }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }) : []
        const items = payments.map(({ controls, corrections, replaces, _count, ...payment }) => ({
          ...payment, ...currentControls(controls,payment.note), originalNote:payment.note,
          controls:controls.map(({kind,value,reason,actorName,createdAt,accountVersion})=>({kind,value,reason,actorName,createdAt,accountVersion})),
          documentCount: _count.documents, replaces: replaces[0] ?? null,
          ...correctionSummary(corrections, actor.userId, canCorrect && canReverse && financialManager(actor) && !!receivableAccess.permissions["receivables.approve"]),
        }))
        const paid = lines.reduce((n, l) => n.plus(l.paid), new D(0)), outstanding = active && account ? account.total.minus(paid) : new D(0)
        const overdue = active ? lines.filter(l => l.dueOn && iso(l.dueOn)! < currentDay).reduce((n, l) => n.plus(l.outstanding), new D(0)) : new D(0)
        plan.pending = pendingExtras(plan, account?.provisional)
        const estimates = account?.provisional ? await tx.orderReceivableEstimate.findMany({
          where, orderBy: { accountVersion: "desc" },
          select: { sourceKey: true, accountVersion: true, amount: true, createdAt: true, actorName: true, reason: true },
        }) : []
        const chargeConfirmations = account && plan.pending?.length ? await tx.orderReceivableCharge.findMany({ where, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }) : []
        const mayManageDates = financialManager(actor) && !!receivableAccess.permissions["receivables.create"]
        const dateHistory = account && mayManageDates ? await tx.orderReceivableDateChange.findMany({
          where, orderBy: { accountVersion: "desc" },
          select: { lineId: true, kind: true, previousOn: true, newOn: true, actorName: true, createdAt: true, reason: true, accountVersion: true },
        }) : []
        const revisions = mayManageDates && account ? await revisionContext(tx, actor, id, account.version) : null
        return { account, revisions, canApproveSchedule: active && mayManageDates && !!receivableAccess.permissions["receivables.approve"], estimates, canManageEstimates: active && mayManageDates, dateHistory, canChangeDates: active && !!account && mayManageDates, categoryBalances: active ? categoryBalances(lines) : [], currency: order.currency, status: order.status, today: currentDay, plan, chargeConfirmations, lines, paid, outstanding, overdue, items, total, historicalCount, paymentView, page, pageSize, canReadPayments, recordAccess,
          canConfirmCharge: active && !!account && !!receivableAccess.permissions["receivables.create"],
          canOpen: active && !account && !plan.blocked && !!receivableAccess.permissions["receivables.create"],
          canRecord: active && !!account && outstanding.gt(0) && canReadPayments && !!paymentAccess.permissions["orderPayments.create"],
          lockedThrough: await lockedThrough(tx,tenantId), property:source.isProperty(order.snapshot),
          canAnnotate: active && !!account && canReadPayments && !!paymentAccess.permissions["orderPayments.create"],
          canReconcile: active && !!account && canReadPayments && financialManager(actor) && !!paymentAccess.permissions["orderPayments.create"] && !!receivableAccess.permissions["receivables.approve"],
          canCorrect, canReverse }
      })
    },
    open(id: string, input: unknown) {
      const data = receivableOpenSchema.parse(input)
      return run("receivables.create", true, async (tx, actor) => {
        const order = await find(tx, actor, id, true), tenantId = actor.tenantId, plan = source.plan(order.snapshot)
        if (order.status !== "CONFIRMED" || plan.blocked) throw new BusinessError(409, plan.blocked || "Confirm the order before opening receivables.")
        if (data.dueDates.length !== plan.lines.length) throw new BusinessError(400, "Supply a due date or leave it blank for every schedule line.")
        const categories = data.categories ?? plan.lines.map(line => line.category)
        if (categories.length !== plan.lines.length || plan.lines.some((line, i) =>
          (line.category === "CONSIDERATION") !== (categories[i] === "CONSIDERATION")
        )) throw new BusinessError(400, "Instalments must stay in consideration and extra charges must remain separate.")
        const held: HeldCharges = {}
        if (data.provisional) {
          if (!financialManager(actor)) throw new BusinessError(403, "Manager or administrator access is required.")
          for (const key of data.provisional.keys) {
            const index = plan.lines.findIndex(line => line.category === "ADDITIONAL" && line.sourceKey === key)
            if (index < 0 || held[key] || data.dueDates[index]) throw new BusinessError(400, "Choose a separate extra once and leave its due date blank until confirmed.")
            held[key] = { category: categories[index], reason: data.provisional.reason }
          }
        }
        const confirmed = plan.lines.map((line, index) => ({ line, index })).filter(({ line }) => !line.sourceKey || !held[line.sourceKey])
        const total = confirmed.reduce((sum, { line }) => sum.plus(line.amount), new D(0))
        if (!total.gt(0)) throw new BusinessError(400, "At least one positive confirmed amount is required.")
        const existing = await tx.orderReceivable.findUnique({ where: { tenantId_orderId: { tenantId, orderId: id } }, include: { lines: { orderBy: { position: "asc" } } } })
        if (existing) {
          await matchOpening(tx, actor, id, data.historical)
          if (!isDeepStrictEqual(existing.provisional ?? {}, held) || confirmed.some(({ index }, i) =>
            iso(existing.lines[i]?.dueOn ?? null) !== data.dueDates[index] ||
            (data.categories && existing.lines[i]?.category !== categories[index]))) throw new BusinessError(409, "Receivables have already been opened with different dates or categories.")
          return existing
        }
        const row = await tx.orderReceivable.create({ data: { tenantId, orderId: id, currency: order.currency, total, ...(data.provisional ? { provisional: held } : {}), createdBy: actor.userId, actorName: await actorName(tx, actor) } })
        for (const [position, { line, index }] of confirmed.entries()) await tx.orderReceivableLine.create({ data: { tenantId, orderId: id, position, category: categories[index], label: line.label, amount: line.amount, dueOn: data.dueDates[index] ? date(data.dueDates[index]!) : null } })
        await audit(tx, actor, id, "opened", { total: total.toString(), ...(data.provisional ? { provisional: held, quotedTotal: plan.total } : {}), currency: order.currency, dueDates: data.dueDates, categories })
        if (data.historical) {
          if (!financialManager(actor)) throw new BusinessError(403, "Only managers or administrators may verify historical schedules.")
          await requireReceivablesApproval(tx, actor, id)
          await openingRevision(tx, actor, id, data.historical, order.currency, await today(tx, tenantId), await actorName(tx,actor), plan)
          await bump(tx,tenantId,id)
          await audit(tx,actor,id,"schedule.historical",{requestKey:data.historical.requestKey,reason:data.historical.reason})
          return { ...row, version: 2 }
        }
        return row
      })
    },
    reviseSchedule(id: string, input: unknown) {
      return run("receivables.create", true, async (tx, actor) => {
        if (!financialManager(actor)) throw new BusinessError(403, "Only managers or administrators may revise instalments.")
        const order = await find(tx, actor, id, true)
        if (order.status !== "CONFIRMED") throw new BusinessError(409,"Only confirmed orders can be revised.")
        const action = (input as {action?:string} | null)?.action
        if (action==="APPROVE" || action==="REJECT") await requireReceivablesApproval(tx,actor,id)
        const result = await writeRevision(tx,actor,id,input,order.currency,await today(tx,actor.tenantId),await actorName(tx,actor),source.plan(order.snapshot))
        if (!result.replay) {
          if (result.row.kind === "APPROVE") await bump(tx, actor.tenantId, id)
          await audit(tx,actor,id,"schedule." + result.row.kind.toLowerCase(),{revision:result.row.id,reason:result.row.reason,version:result.row.accountVersion})
        }
        return result.row
      })
    },
    changeDate(id: string, input: unknown) {
      const data = receivableDateChangeSchema.parse(input)
      return run("receivables.create", true, async (tx, actor) => {
        if (!financialManager(actor)) throw new BusinessError(403, "Only authorised managers and administrators can change dates.")
        const order = await find(tx, actor, id, true), tenantId = actor.tenantId
        const existing = await tx.orderReceivableDateChange.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey: data.requestKey } } })
        if (existing) {
          if (existing.orderId !== id || existing.lineId !== data.lineId || existing.createdBy !== actor.userId ||
              existing.kind !== data.kind || existing.accountVersion !== data.version + 1 ||
              iso(existing.newOn) !== data.newOn || existing.reason !== data.reason)
            throw new BusinessError(409, "This request was already used for another date change.")
          return existing
        }
        const account = await accountForWrite(tx, tenantId, id, order.status, data.version)
        const line = (await balances(tx, tenantId, id)).find(row => row.id === data.lineId)
        if (!line) throw new BusinessError(404, "Schedule line not found.")
        if (!line.outstanding.gt(0)) throw new BusinessError(409, "Fully paid lines cannot be rescheduled.")
        const previousOn = data.kind === "DUE" ? line.dueOn : line.expectedOn
        if (iso(previousOn) === data.newOn) throw new BusinessError(400, "Choose a different date.")
        const row = await tx.orderReceivableDateChange.create({ data: {
          tenantId, orderId: id, lineId: line.id, kind: data.kind, previousOn, newOn: data.newOn ? date(data.newOn) : null,
          reason: data.reason, requestKey: data.requestKey, accountVersion: account.version + 1,
          createdBy: actor.userId, actorName: await actorName(tx, actor),
        } })
        await bump(tx, tenantId, id)
        await audit(tx, actor, id, "date.changed", { changeId: row.id, lineId: line.id, kind: data.kind,
          previousOn: iso(previousOn), newOn: data.newOn, reason: data.reason, outstanding: line.outstanding.toString(), accountVersion: row.accountVersion })
        return row
      })
    },
    reviseEstimate(id: string, input: unknown) {
      const data = receivableEstimateSchema.parse(input)
      return run("receivables.create", true, async (tx, actor) => {
        if (!financialManager(actor)) throw new BusinessError(403, "Manager or administrator access is required.")
        const order = await find(tx, actor, id, true), tenantId = actor.tenantId, amount = new D(data.amount)
        const existing = await tx.orderReceivableEstimate.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey: data.requestKey } } })
        if (existing) {
          if (existing.orderId !== id || existing.createdBy !== actor.userId || existing.sourceKey !== data.sourceKey ||
              existing.accountVersion !== data.version + 1 || !existing.amount.eq(amount) || existing.reason !== data.reason)
            throw new BusinessError(409, "This request already saved a different estimate.")
          return existing
        }
        const account = await accountForWrite(tx, tenantId, id, order.status, data.version)
        const charge = pendingExtras(source.plan(order.snapshot), account.provisional).find(c => c.sourceKey === data.sourceKey)
        if (!charge?.provisional) throw new BusinessError(400, "Choose a provisional extra.")
        const where = { tenantId, orderId: id, sourceKey: data.sourceKey }
        if (await tx.orderReceivableCharge.count({ where })) throw new BusinessError(409, "The charge is already final.")
        const digits = new Intl.NumberFormat("en", { style: "currency", currency: account.currency }).resolvedOptions().maximumFractionDigits ?? 2
        if (!amount.gt(0) || amount.decimalPlaces() > digits) throw new BusinessError(400, `Enter a positive amount with at most ${digits} decimal places.`)
        const previous = await tx.orderReceivableEstimate.findFirst({ where, orderBy: { accountVersion: "desc" } })
        const prior = previous?.amount.toString() ?? charge.provisional.quoted
        if (amount.eq(prior)) throw new BusinessError(400, "Enter a different estimate.")
        const row = await tx.orderReceivableEstimate.create({ data: {
          ...where, amount, reason: data.reason, requestKey: data.requestKey, accountVersion: account.version + 1,
          createdBy: actor.userId, actorName: await actorName(tx, actor),
        } })
        await bump(tx, tenantId, id)
        await audit(tx, actor, id, "estimate.revised", { sourceKey: data.sourceKey, previousAmount: prior,
          amount: amount.toString(), reason: data.reason, accountVersion: row.accountVersion })
        return row
      })
    },
    confirmCharge(id: string, input: unknown) {
      const data = receivableChargeConfirmSchema.parse(input)
      return run("receivables.create", true, async (tx, actor) => {
        const order = await find(tx, actor, id, true), tenantId = actor.tenantId, amount = new D(data.amount)
        const opening = await tx.orderReceivable.findUnique({ where: { tenantId_orderId: { tenantId, orderId: id } }, select: { provisional: true } })
        const charge = pendingExtras(source.plan(order.snapshot), opening?.provisional).find(row => row.sourceKey === data.sourceKey)
        if (charge?.provisional) {
          if (!financialManager(actor)) throw new BusinessError(403, "Manager or administrator access is required.")
          if (charge.provisional.category !== data.category) throw new BusinessError(400, "Use the saved category for this charge.")
        }
        const existing = await tx.orderReceivableCharge.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey: data.requestKey } } })
        if (existing) {
          if (existing.orderId !== id || existing.sourceKey !== data.sourceKey || !existing.amount.eq(amount) || iso(existing.dueOn) !== data.dueOn || existing.reason !== data.reason) throw new BusinessError(409, "This request was already used for a different charge confirmation.")
          if (existing.lineId) {
            const saved = await tx.orderReceivableLine.findUniqueOrThrow({ where: { tenantId_id: { tenantId, id: existing.lineId } } })
            if ((saved.category ?? "ADDITIONAL") !== data.category) throw new BusinessError(409, "This charge was confirmed under a different category.")
          }
          return existing
        }
        const account = await accountForWrite(tx, tenantId, id, order.status, data.version)
        if (!charge) throw new BusinessError(400, "Choose an unconfirmed extra from the accepted order.")
        if (await tx.orderReceivableCharge.count({ where: { tenantId, orderId: id, sourceKey: data.sourceKey } })) throw new BusinessError(409, "This charge has already been confirmed. Refresh to see its saved amount.")
        const digits = new Intl.NumberFormat("en", { style: "currency", currency: account.currency }).resolvedOptions().maximumFractionDigits ?? 2
        if (amount.lt(0) || amount.decimalPlaces() > digits) throw new BusinessError(400, `Enter a non-negative amount with at most ${digits} decimal places. Use zero only when no charge is due.`)
        let lineId: string | null = null
        if (amount.gt(0)) {
          const last = await tx.orderReceivableLine.aggregate({ where: { tenantId, orderId: id, position: { lt: 60 } }, _max: { position: true } })
          const position = (last._max.position ?? -1) + 1
          if (position >= 60) throw new BusinessError(409, "The payment schedule has reached its line limit.")
          const line = await tx.orderReceivableLine.create({ data: { tenantId, orderId: id, position, category: data.category, label: charge.label, amount, dueOn: data.dueOn ? date(data.dueOn) : null } })
          lineId = line.id
        }
        const row = await tx.orderReceivableCharge.create({ data: { tenantId, orderId: id, sourceKey: charge.sourceKey, label: charge.label, amount, dueOn: data.dueOn ? date(data.dueOn) : null, lineId, reason: data.reason, requestKey: data.requestKey, accountVersion: account.version + 1, createdBy: actor.userId, actorName: await actorName(tx, actor) } })
        await tx.orderReceivable.update({ where: { tenantId_orderId: { tenantId, orderId: id } }, data: { total: account.total.plus(amount), version: { increment: 1 } } })
        await audit(tx, actor, id, "charge.confirmed", { confirmationId: row.id, category: lineId ? data.category : null, sourceKey: charge.sourceKey, label: charge.label, amount: amount.toString(), dueOn: data.dueOn, reason: data.reason, previousTotal: account.total.toString(), total: account.total.plus(amount).toString() })
        return row
      })
    },
    record(id: string, input: unknown) {
      const data = orderPaymentSchema.parse(input)
      return run(["orderPayments.read", "orderPayments.create"], true, async (tx, actor) => {
        const order = await find(tx, actor, id, true), tenantId = actor.tenantId, amount = new D(data.amount)
        if(data.allocations && new Set(data.allocations.map(row=>row.lineId)).size!==data.allocations.length)throw new BusinessError(400,"Choose each instalment or charge only once.")
        const existing = await tx.orderReceipt.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey: data.requestKey } } })
        if (existing) {
          if (existing.allocationCategory !== (data.allocationCategory ?? null) || existing.orderId !== id || !existing.amount.eq(amount) || iso(existing.receivedOn) !== data.receivedOn || existing.method !== data.method || existing.reference !== data.reference || existing.note !== data.note || existing.bankName!==data.bankName || existing.transferType!==data.transferType) throw new BusinessError(409, "This request was already used for a different payment.")
          if(data.allocations){const saved=await tx.orderReceiptAllocation.findMany({where:{tenantId,paymentId:existing.id}});if(saved.length!==data.allocations.length||data.allocations.some(row=>!saved.some(s=>s.lineId===row.lineId&&s.amount.eq(row.amount))))throw new BusinessError(409,"This request was already used for different payment allocations.")}
          return existing
        }
        const account = await accountForWrite(tx, tenantId, id, order.status, data.version)
        const digits = new Intl.NumberFormat("en", { style: "currency", currency: account.currency }).resolvedOptions().maximumFractionDigits ?? 2
        if (!amount.gt(0) || amount.decimalPlaces() > digits) throw new BusinessError(400, `Enter a positive amount with at most ${digits} decimal places.`)
        if (data.receivedOn > await today(tx, tenantId)) throw new BusinessError(400, "Payment date cannot be in the future.")
        await requireOpenDates(tx,tenantId,data.receivedOn)
        await checkCash(tx,order,source.isProperty(order.snapshot),data.method,amount)
        const referenceKey = data.reference.toLowerCase()
        if (referenceKey && await tx.orderReceipt.count({ where: { tenantId, method: data.method, referenceKey, status: "POSTED" } })) throw new BusinessError(409, "This payment reference has already been recorded.")
        const lines = (await balances(tx, tenantId, id))
          .filter(line => !data.allocationCategory || line.category === data.allocationCategory)
          .sort((a, b) => (iso(a.dueOn) || "9999").localeCompare(iso(b.dueOn) || "9999") || a.position - b.position)
        if (amount.gt(lines.reduce((n, l) => n.plus(l.outstanding), new D(0)))) throw new BusinessError(409, data.allocationCategory
          ? "Payment exceeds the selected category balance. Use specific allocations to split this payment."
          : "Payment exceeds the outstanding balance.")
        if(data.allocations){
          let allocated=new D(0)
          for(const entry of data.allocations){const line=lines.find(row=>row.id===entry.lineId),value=new D(entry.amount);if(!line)throw new BusinessError(400,"Choose an outstanding line from this order.");if(!value.gt(0)||value.decimalPlaces()>digits||value.gt(line.outstanding))throw new BusinessError(400,"Each allocation must be positive and within its outstanding balance and currency precision.");allocated=allocated.plus(value)}
          if(!allocated.eq(amount))throw new BusinessError(400,"Allocated amounts must equal the payment received.")
        }
        const row = await tx.orderReceipt.create({ data: { allocationCategory: data.allocationCategory, tenantId, orderId: id, requestKey: data.requestKey, amount, receivedOn: date(data.receivedOn), method: data.method, reference: data.reference, referenceKey, bankName:data.bankName,transferType:data.transferType,note: data.note, createdBy: actor.userId, actorName: await actorName(tx, actor) } })
        let remaining = amount
        for (const line of lines) {
          const allocated = data.allocations ? new D(data.allocations.find(entry=>entry.lineId===line.id)?.amount||0) : D.min(remaining, line.outstanding)
          if (allocated.gt(0)) { await tx.orderReceiptAllocation.create({ data: { tenantId, orderId: id, paymentId: row.id, lineId: line.id, amount: allocated } }); remaining = remaining.minus(allocated) }
        }
        await bump(tx, tenantId, id)
        await audit(tx, actor, id, "payment.recorded", { paymentId: row.id, amount: amount.toString(), method: data.method, reference: data.reference, receivedOn: data.receivedOn,bankName:data.bankName,transferType:data.transferType,allocationMode:data.allocations?'SPECIFIC':data.allocationCategory?'CATEGORY':'AUTOMATIC',...(data.allocationCategory?{allocationCategory:data.allocationCategory}:{}),...(data.allocations?{allocations:data.allocations}:{}) })
        return row
      })
    },
    correct(id: string, paymentId: string, input: unknown) {
      const data = correctionSchema.parse(input)
      const reviewing = data.action === "APPROVE" || data.action === "REJECT"
      return run(["orderPayments.read", "orderPayments.create", reviewing ? "orderPayments.cancel" :
        { any: ["orderPayments.request", "orderPayments.cancel"] }], true, async (tx, actor) => {
        const tenantId = actor.tenantId
        const order = await find(tx, actor, id, true)
        const { permissions } = await orderAccess(tx, actor, id, "orderPayments")
        const canReverse = !!permissions["orderPayments.cancel"]
        if (!permissions["orderPayments.read"] || !permissions["orderPayments.create"] ||
          (!canReverse && (reviewing || !permissions["orderPayments.request"])))
          throw new BusinessError(404, "Sales order not found.")
        if (reviewing) await requireReceivablesApproval(tx, actor, id)
        const { event, replay } = await correctPayment(tx, { tenantId, orderId: id, paymentId }, {
          actorId: actor.userId, actorName: await actorName(tx, actor), reviewer: canReverse && financialManager(actor), canReverse,
        }, await today(tx, tenantId), data, order.currency, source.isProperty(order.snapshot), async () => {
          await accountForWrite(tx, tenantId, id, order.status, data.version)
        })
        if (!replay) {
          await bump(tx, tenantId, id)
          await audit(tx, actor, id, "payment.details." + event.kind.toLowerCase(), {
            paymentId, correctionId: event.id, proposalId: event.proposalId, replacementId: event.replacementId,
            reason: event.reason, accountVersion: event.accountVersion,
          })
        }
        return { id: event.id, kind: event.kind, replacementId: event.replacementId }
      })
    },
    reverse(id: string, paymentId: string, input: unknown) {
      const data = orderPaymentReversalSchema.parse(input)
      return run(["orderPayments.read", "orderPayments.cancel"], true, async (tx, actor) => {
        const order = await find(tx, actor, id, true), tenantId = actor.tenantId
        const existing = await tx.orderReceiptReversal.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey: data.requestKey } } })
        if (existing) {
          if (existing.orderId !== id || existing.paymentId !== paymentId || existing.kind !== data.kind || existing.reason !== data.reason || existing.reference !== data.reference || iso(existing.effectiveOn) !== data.effectiveOn) throw new BusinessError(409, "This request was already used for a different reversal.")
          return existing
        }
        await accountForWrite(tx, tenantId, id, order.status, data.version)
        const receipt = await tx.orderReceipt.findFirst({ where: { tenantId, orderId: id, id: paymentId } })
        if (!receipt) throw new BusinessError(404, "Payment not found.")
        if (receipt.status !== "POSTED") throw new BusinessError(409, "This payment has already been reversed.")
        if (pendingCorrection(await tx.orderPaymentCorrection.findMany({ where: { tenantId, orderId: id, paymentId } })))
          throw new BusinessError(409, "Resolve the pending payment correction first.")
        if (await tx.invoicePaymentApplication.findFirst({where:{tenantId,orderId:id,paymentId,release:null},select:{id:true}}))
          throw new BusinessError(409,"Ask accounts to release active invoice applications before reversing this payment.")
        await requireOpenDates(tx,tenantId,receipt.receivedOn,data.effectiveOn)
        const controls = await tx.paymentControlEvent.findMany({where:{tenantId,orderId:id,paymentId},orderBy:{accountVersion:"desc"}})
        requireUnmatched(currentControls(controls,receipt.note).reconciled)
        if (data.effectiveOn < iso(receipt.receivedOn)! || data.effectiveOn > await today(tx, tenantId)) throw new BusinessError(400, "Reversal date must be between the payment date and today.")
        const row = await tx.orderReceiptReversal.create({ data: { tenantId, orderId: id, paymentId, requestKey: data.requestKey, kind: data.kind, reason: data.reason, effectiveOn: date(data.effectiveOn), reference: data.reference, createdBy: actor.userId, actorName: await actorName(tx, actor) } })
        await tx.orderReceipt.update({ where: { tenantId_id: { tenantId, id: paymentId } }, data: { status: "REVERSED" } })
        await bump(tx, tenantId, id)
        await audit(tx, actor, id, data.kind === "REFUND" ? "payment.refunded" : "payment.corrected", { paymentId, amount: receipt.amount.toString(), reason: data.reason, reference: data.reference, effectiveOn: data.effectiveOn })
        return row
      })
    },
  }
}
