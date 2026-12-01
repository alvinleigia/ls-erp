import type { Prisma } from "@prisma/client"
import { bulkAssign } from "@/platform/assignments/bulk"
import type { PermissionRun } from "@/platform/access/server"
import { CrmError, enquiryScope, opportunityScope, type CrmActor } from "./policy"
import { resolveSalesTeam } from "./team-service"
import { prepareEnquiryHandoff } from "./reassignment"

type Tx = Prisma.TransactionClient
type Context = {
  run: PermissionRun
  checkAssignee: (tx: Tx, actor: CrmActor, id: string, existing?: string) => Promise<void>
  audit: (tx: Tx, actor: CrmActor, event: string, id: string, before?: Prisma.InputJsonValue, after?: Prisma.InputJsonValue) => Promise<void>
}
const snapshot = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value))

export function createAssignmentService({ run, checkAssignee, audit }: Context) {
  function assign(resource: "enquiries" | "opportunities", input: unknown) {
    const requirement = [`${resource}.edit`, `${resource}.assign`] as const
    return bulkAssign(input, () => run(requirement, async () => true), (record, assignedUserId) => run(requirement, async (tx, actor) => {
      const enquiryWhere = { id: record.id, AND: [enquiryScope(actor, "read"), enquiryScope(actor, "edit"), enquiryScope(actor, "assign")] }
      const opportunityWhere = { id: record.id, AND: [opportunityScope(actor, "read"), opportunityScope(actor, "edit"), opportunityScope(actor, "assign")] }
      const before = resource === "enquiries" ? await tx.crmEnquiry.findFirst({ where: enquiryWhere }) : await tx.crmOpportunity.findFirst({ where: opportunityWhere })
      if (!before) throw new CrmError(404, "Record not found or outside your assignment access.")
      // A retry after a lost response must not create another handoff/audit entry.
      if (before.assignedUserId === assignedUserId) return { status: "unchanged" as const, version: before.version }
      if (before.version !== record.version) throw new CrmError(409, "This record changed. Refresh before assigning it.")
      await checkAssignee(tx, actor, assignedUserId, before.assignedUserId)
      // Keep the existing team, source, office, custom fields and commercial facts.
      await resolveSalesTeam(tx, actor, undefined, assignedUserId, before)
      const inherited = resource === "enquiries" ? await prepareEnquiryHandoff(tx, actor, before.id, before.assignedUserId, assignedUserId) : []
      const data = { assignedUserId, version: { increment: 1 } }
      const changed = resource === "enquiries" ? await tx.crmEnquiry.updateMany({ where: { ...enquiryWhere, version: record.version }, data }) : await tx.crmOpportunity.updateMany({ where: { ...opportunityWhere, version: record.version }, data })
      if (!changed.count) throw new CrmError(409, "This record changed. Refresh before assigning it.")
      const people = await tx.user.findMany({ where: { tenantId: actor.tenantId, id: { in: [before.assignedUserId, assignedUserId] } }, select: { id: true, name: true } })
      const name = (id: string) => people.find(person => person.id === id)?.name || "unnamed user"
      const message = `Salesperson changed from ${name(before.assignedUserId)} to ${name(assignedUserId)}.`, version = before.version + 1
      if (resource === "enquiries") {
        await tx.crmActivity.create({ data: { tenantId: actor.tenantId, enquiryId: before.id, actorUserId: actor.userId, event: "assigned", message } })
        if (inherited.length) await tx.crmTaskEvent.createMany({ data: inherited.map(task => ({ tenantId: actor.tenantId, taskId: task.id, actorUserId: actor.userId, event: "crm.work.assignment.inherited", message: "Activity reassigned with its enquiry." })) })
      } else await tx.crmOpportunityActivity.create({ data: { tenantId: actor.tenantId, opportunityId: before.id, actorUserId: actor.userId, event: "crm.opportunity.assigned", message } })
      await audit(tx, actor, resource === "enquiries" ? "crm.enquiry.assigned" : "crm.opportunity.assigned", before.id,
        snapshot({ assignedUserId: before.assignedUserId, salesTeamId: before.salesTeamId, version: before.version }), snapshot({ assignedUserId, salesTeamId: before.salesTeamId, version, inheritedActivityIds: inherited.map(task => task.id), bulk: true }))
      return { status: "assigned" as const, version }
    }))
  }
  return { assignEnquiries: (input: unknown) => assign("enquiries", input), assignOpportunities: (input: unknown) => assign("opportunities", input) }
}
