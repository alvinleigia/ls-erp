import type { Prisma } from "@prisma/client"
import { requirePermission } from "@/platform/access/policy"
import { CrmError, type CrmActor } from "./policy"
import { workScope } from "./work-scope"

export async function prepareEnquiryHandoff(tx: Prisma.TransactionClient, actor: CrmActor, id: string, oldOwner: string, newOwner: string) {
  if (oldOwner === newOwner) return []
  const [handoff] = await tx.$queryRaw<{ allowed: boolean }[]>`SELECT app.record_sharing_handoff_allowed(${actor.tenantId}, ${id}, ${actor.userId}) AS allowed`
  if (!handoff?.allowed) throw new CrmError(403, "A restricted inherited activity prevents this reassignment.")
  const inherited = { tenantId: actor.tenantId, enquiryId: id, followParentAssignment: true, status: { in: ["OPEN", "IN_PROGRESS"] as ("OPEN" | "IN_PROGRESS")[] } }
  const ids = await tx.crmTask.findMany({ where: inherited, select: { id: true } })
  if (ids.length) {
    requirePermission(actor, ["activities.edit", "activities.assign"])
    if (await tx.crmTask.count({ where: { AND: [inherited, { OR: [{ NOT: workScope(actor, "edit") }, { NOT: workScope(actor, "assign") }] }] } })) throw new CrmError(403, "The inherited activities are outside your assignment access.")
  }
  return ids
}
