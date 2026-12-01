import { Prisma } from "@prisma/client"
import type { BusinessActor } from "@/platform/policy"
import { BusinessError } from "@/platform/policy"
import { readDataset } from "@/platform/reporting/record-dataset-server"
import { documentDashboardSets } from "./dashboard-sets"

export async function listQuotationDataset(tx: Prisma.TransactionClient, actor: BusinessActor, q: { dataset?: string; q: string; page: number; pageSize: number }, opportunityId?: string) {
  const context = await readDataset(tx, actor, q.dataset, "quotations")
  if (!context) return null
  const { selection, period } = context
  const flags = await tx.tenantModule.findMany({ where: { tenantId: actor.tenantId } })
  const sets = documentDashboardSets(actor, flags, period, selection)
  const source = sets[selection.kind as keyof typeof sets]
  if (!source) throw new BusinessError(403, "This document selection is not available with your current access.")
  const instalments = selection.kind.endsWith("Instalments")
  const filtered = Prisma.sql`SELECT * FROM (${source}) s WHERE position(lower(${q.q}) in lower(title))>0 ${opportunityId ? Prisma.sql`AND "opportunityId"=${opportunityId}` : Prisma.empty}`
  const [{ total }] = await tx.$queryRaw<{ total: number }[]>(Prisma.sql`SELECT count(*)::int AS total FROM (${filtered}) s`)
  const items = instalments
    ? await tx.$queryRaw<{ id: string; documentId: string; title: string; currency: string; instalmentLabel: string; plannedOn: string | null; plannedAmount: string }[]>(Prisma.sql`SELECT id,"documentId",title,currency,label AS "instalmentLabel","dueDate" AS "plannedOn",amount AS "plannedAmount" FROM (${filtered}) s ORDER BY "dueDate" ASC NULLS LAST,id LIMIT ${q.pageSize} OFFSET ${(q.page-1)*q.pageSize}`)
    : await tx.$queryRaw<{ id: string; title: string; version: number; currency: string; consideration: string }[]>(Prisma.sql`SELECT id,title,version,currency,consideration::text AS consideration FROM (${filtered}) s ORDER BY "createdAt" DESC,id LIMIT ${q.pageSize} OFFSET ${(q.page-1)*q.pageSize}`)
  return { items, total, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(total/q.pageSize)) }
}
