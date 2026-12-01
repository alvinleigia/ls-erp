import { Prisma } from "@prisma/client"
import type { CrmActor } from "./policy"
import { CrmError } from "./policy"
import { scopeAllowsOthers } from "@/platform/access/rules"
import { businessDate, addDaysToDateKey, startOfBusinessDate } from "@/lib/business-time"
import { requireSalesTeamFilter } from "./team-filter"
import { crmDashboardSets } from "./dashboard-sets"
import { workScopeSql } from "./work-scope"
import { attributionQuery } from "@/platform/collaborators/report-validation"
import type { CallReportInput } from "./report-validation"
import { callOutcomes, callOutcomeLabels, answeredCallOutcomes } from "./call-outcomes"

export async function readCallReport(tx: Prisma.TransactionClient, actor: CrmActor, q: CallReportInput) {
  const canManage = scopeAllowsOthers(actor, "reports")
  if (!canManage && (q.scope === "team" || (q.assignedUserId && q.assignedUserId !== actor.userId))) throw new CrmError(403, "Your record limits do not include team reporting.")
  if (q.scope === "mine" && q.assignedUserId && q.assignedUserId !== actor.userId) throw new CrmError(400, "Choose team scope to report on another staff member.")
  if (q.salesTeamId && q.scope !== "team") throw new CrmError(400, "Choose all accessible calls before filtering a team.")
  await requireSalesTeamFilter(tx, actor, q.salesTeamId)
  const [settings, flags] = await Promise.all([tx.appSetting.findUnique({ where: { tenantId: actor.tenantId }, select: { timeZone: true } }), tx.tenantModule.findMany({ where: { tenantId: actor.tenantId } })])
  const timeZone = settings?.timeZone || "UTC", now = new Date(), today = businessDate(now, timeZone), date = q.date || today
  const period = { start: startOfBusinessDate(date, timeZone), end: startOfBusinessDate(addDaysToDateKey(date, 1), timeZone), now, today }
  const source = crmDashboardSets(actor, flags, period, q).completedCalls
  if (!source) throw new CrmError(403, "Call reporting is not available with your current access.")
  const owner = q.scope === "mine" ? actor.userId : q.assignedUserId
  const calls = Prisma.sql`SELECT s.*,EXISTS(SELECT 1 FROM "CrmTask" n WHERE n."tenantId"=s."tenantId" AND n."followUpOfId"=s.id AND n.status<>'CANCELLED' AND ${workScopeSql(actor,"n")}) AS "hasNext"
    FROM (${source}) s WHERE TRUE
    ${owner ? Prisma.sql`AND s."assignedUserId"=${owner}` : Prisma.empty}
    ${q.callDirection ? Prisma.sql`AND s."callDirection"::text=${q.callDirection}` : Prisma.empty}
    ${q.salesTeamId ? Prisma.sql`AND (EXISTS(SELECT 1 FROM "CrmEnquiry" e WHERE e."tenantId"=s."tenantId" AND e.id=s."enquiryId" AND e."salesTeamId"=${q.salesTeamId}) OR EXISTS(SELECT 1 FROM "CrmOpportunity" o WHERE o."tenantId"=s."tenantId" AND o.id=s."opportunityId" AND o."salesTeamId"=${q.salesTeamId}))` : Prisma.empty}`
  const [result] = await tx.$queryRaw<{ total: number; contacts: number; followUps: number; outcomes: { outcome: string; count: number }[] }[]>(Prisma.sql`WITH calls AS (${calls}), outcomes AS (
    SELECT CASE WHEN outcome IN (${Prisma.join([...callOutcomes])}) THEN outcome ELSE 'UNKNOWN' END AS outcome,count(*)::int AS count FROM calls GROUP BY 1
  ) SELECT count(*)::int AS total,count(DISTINCT "contactId")::int AS contacts,count(*) FILTER(WHERE "hasNext")::int AS "followUps",COALESCE((SELECT jsonb_agg(outcomes) FROM outcomes),'[]'::jsonb) AS outcomes FROM calls`)
  const count = (key: string) => result.outcomes.find(row => row.outcome === key)?.count || 0
  const answered = answeredCallOutcomes.reduce((sum, outcome) => sum + count(outcome), 0), noAnswer = count("NO_ANSWER")
  const params = new URLSearchParams({ ...attributionQuery(q), scope: q.scope === "team" ? "visible" : "mine", state: "completed", type: "CALL", completedFrom: date, completedThrough: date, ...(owner ? { assignedUserId: owner } : {}), ...(q.salesTeamId ? { salesTeamId: q.salesTeamId } : {}), ...(q.callDirection ? { callDirection: q.callDirection } : {}) })
  const href = (outcome?: string) => { const value = new URLSearchParams(params); if (outcome) value.set("outcome", outcome); return `/crm/activities?${value}` }
  return { date, today, timeZone, scope: q.scope, canManage, generatedAt: now.toISOString(), totals: { calls: result.total, answered, noAnswer, other: result.total - answered - noAnswer, contacts: result.contacts, followUps: result.followUps },
    links: { calls: href(), answered: href("ANSWERED"), noAnswer: href("NO_ANSWER"), other: href("OTHER") },
    outcomes: [...callOutcomes, "UNKNOWN" as const].map(outcome => ({ outcome, label: callOutcomeLabels[outcome], count: count(outcome), href: href(outcome) })),
  }
}
export type CallReport = Awaited<ReturnType<typeof readCallReport>>
