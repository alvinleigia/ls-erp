import type { Prisma } from "@prisma/client"
import { BusinessError, type BusinessActor } from "@/platform/policy"
import { requirePermission } from "@/platform/access/policy"
import { addDaysToDateKey, businessDate, startOfBusinessDate } from "@/lib/business-time"
import { parseDataset, type DatasetResource } from "./record-dataset"

export async function readDataset(tx: Prisma.TransactionClient, actor: BusinessActor, raw: string | undefined, resource: DatasetResource) {
  if (!raw) return null
  let selection
  try { selection = parseDataset(raw, resource) } catch { throw new BusinessError(400, "Invalid dashboard record selection.") }
  requirePermission(actor, resource === "quotations" ? "dashboard.read" : ["dashboard.read", "reports.read"])
  const settings = await tx.appSetting.findUnique({ where: { tenantId: actor.tenantId }, select: { timeZone: true } })
  const timeZone = settings?.timeZone || "America/New_York", now = new Date()
  return { selection, period: { start: startOfBusinessDate(selection.from, timeZone), end: startOfBusinessDate(addDaysToDateKey(selection.through, 1), timeZone), now, today: businessDate(now, timeZone) } }
}
