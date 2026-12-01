import type { Prisma } from "@prisma/client"
import type { CrmActor } from "./policy"
import { opportunityScope } from "./policy"
import { requirePermission } from "@/platform/access/policy"
import { introductionWhere, responsibleUserWhere } from "@/platform/collaborators/report-scope"
import { readDataset } from "@/platform/reporting/record-dataset-server"
import { workAttributionWhere } from "./attribution-scope"

export async function enquiryDatasetWhere(tx: Prisma.TransactionClient, actor: CrmActor, raw?: string): Promise<Prisma.CrmEnquiryWhereInput> {
  const context = await readDataset(tx, actor, raw, "enquiries")
  if (!context) return {}
  const { selection: q, period } = context
  if (q.kind === "converted") requirePermission(actor, "opportunities.read")
  return { AND: [{ createdAt: { gte: period.start, lt: period.end }, assignee: responsibleUserWhere(q) }, introductionWhere(q),
    ...(q.kind === "converted" ? [{ opportunities: { some: opportunityScope(actor, "read") } }] : []),
  ] }
}
export async function opportunityDatasetWhere(tx: Prisma.TransactionClient, actor: CrmActor, raw?: string): Promise<Prisma.CrmOpportunityWhereInput> {
  const context = await readDataset(tx, actor, raw, "opportunities")
  if (!context) return {}
  const { selection: q, period } = context
  return { AND: [{ assignee: responsibleUserWhere(q) }, introductionWhere(q), q.kind === "pipeline"
    ? { stage: { kind: "OPEN", archived: false }, pipeline: { archived: false }, contact: { archived: false } }
    : { stage: { kind: q.kind === "won" ? "WON" : "LOST" }, closedAt: { gte: period.start, lt: period.end } },
  ] }
}
export async function activityDatasetWhere(tx: Prisma.TransactionClient, actor: CrmActor, raw?: string): Promise<Prisma.CrmTaskWhereInput> {
  const context = await readDataset(tx, actor, raw, "activities")
  if (!context) return {}
  const { selection: q, period } = context, completed = q.kind.startsWith("completed")
  return { AND: [workAttributionWhere(actor, q), completed
    ? { status: "COMPLETED", completedAt: { gte: period.start, lt: period.end }, ...(q.kind === "completedCalls" ? { type: "CALL" } : {}) }
    : { status: { in: ["OPEN", "IN_PROGRESS"] }, ...(q.kind === "overdueActivities" ? { OR: [{ startsAt: { lt: period.now } }, { startsAt: null, dueOn: { lt: new Date(`${period.today}T00:00:00Z`) } }] } : {}) },
  ] }
}
