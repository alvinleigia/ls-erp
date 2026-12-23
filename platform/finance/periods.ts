import { z } from "zod"
import type { Prisma } from "@prisma/client"
import { BusinessError, type BusinessActor } from "@/platform/policy"
import { recordDomainAuditEvent } from "@/lib/domain-audit"

type Tx = Prisma.TransactionClient
export const closeSchema = z.strictObject({
  version: z.number().int().nonnegative(), through: z.iso.date(), requestKey: z.uuid(),
  reason: z.string().trim().min(1).max(1000), confirmed: z.literal(true),
})

export async function lockedThrough(tx: Tx, tenantId: string) {
  const latest = await tx.financialPeriodLock.findFirst({ where: { tenantId }, orderBy: { through: "desc" }, select: { through: true } })
  return latest?.through.toISOString().slice(0,10) ?? null
}

export async function requireOpenDates(tx: Tx, tenantId: string, ...dates: (string | Date)[]) {
  const through = await lockedThrough(tx, tenantId)
  if (through && dates.some(value => (typeof value === "string" ? value : value.toISOString().slice(0,10)) <= through))
    throw new BusinessError(409, "Accounts are locked through " + through + ". Ask accounts to review the adjustment in an open period.")
}

export async function periodHistory(tx: Tx, actor: BusinessActor, today: string) {
  if (actor.role !== "ADMIN") throw new BusinessError(403, "Only administrators can manage financial periods.")
  const history = await tx.financialPeriodLock.findMany({
    where: { tenantId: actor.tenantId }, orderBy: { version: "desc" }, take: 12,
    select: { through: true, version: true, reason: true, actorName: true, createdAt: true },
  })
  return { today, history, version: history[0]?.version ?? 0 }
}

export async function closePeriod(tx: Tx, actor: BusinessActor, today: string, input: z.infer<typeof closeSchema>) {
  const tenantId = actor.tenantId
  const current = await periodHistory(tx, actor, today)
  const existing = await tx.financialPeriodLock.findUnique({ where: { tenantId_requestKey: { tenantId, requestKey: input.requestKey } } })
  if (existing) {
    if (existing.actorId !== actor.userId || existing.version !== input.version + 1 || existing.through.toISOString().slice(0,10) !== input.through || existing.reason !== input.reason)
      throw new BusinessError(409, "This confirmation has already been used.")
    return current
  }
  const previous = current.history[0]?.through.toISOString().slice(0,10)
  if (current.version !== input.version) throw new BusinessError(409, "The lock changed. Reload before continuing.")
  if (input.through >= today || (previous && input.through <= previous))
    throw new BusinessError(400, "Choose a past day later than the current lock date.")
  const actorName = (await tx.user.findFirstOrThrow({ where: { tenantId, id: actor.userId }, select: { name: true } })).name || "Administrator"
  const version = current.version + 1
  await tx.financialPeriodLock.create({ data: {
    tenantId, version, actorId: actor.userId, actorName, through: new Date(input.through), reason: input.reason, requestKey: input.requestKey,
  } })
  await recordDomainAuditEvent(tx, { tenantId, entityType: "FinancialPeriodLock", entityId: String(version),
    actorRole: actor.role, actorUserId: actor.userId, requestId: actor.requestId, event: "finance.period.locked",
    before: { through: previous ?? null }, after: { through: input.through, reason: input.reason, version } })
  return periodHistory(tx, actor, today)
}
