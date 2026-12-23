import type { AttributionFilter } from "@/platform/collaborators/report-validation"
import type { Prisma } from "@prisma/client"
import type { BusinessActor } from "@/platform/policy"
export type PendingReceivableCharge = { sourceKey: string; label: string; conditions: string
  provisional?: { quoted: string; category: import("@/types/receivables").ReceivableCategory; reason: string }
}
export type ReceivablePlan = { total: string; blocked: string | null; lines: { category: "CONSIDERATION" | "ADDITIONAL"; sourceKey?: string; conditions?: string; label: string; amount: string; dueOn: string | null }[]; pending?: PendingReceivableCharge[] }
export type ReceivableSource = {
  isProperty: (snapshot: Prisma.JsonValue) => boolean
  scope: (actor: BusinessActor) => Prisma.SalesOrderWhereInput
  visibleOrderIds: (actor: BusinessActor, filters?: AttributionFilter) => Prisma.Sql
  attributionSources: (actor: BusinessActor, orderIds: Prisma.Sql) => Prisma.Sql
  pendingOrderIds?: (actor: BusinessActor) => Prisma.Sql
  plan: (snapshot: Prisma.JsonValue) => ReceivablePlan
}
