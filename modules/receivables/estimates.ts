import type { Prisma } from "@prisma/client"
import type { ReceivableCategory } from "@/types/receivables"
import type { ReceivablePlan } from "./contracts"

export type HeldCharges = Record<string, { category: ReceivableCategory; reason: string }>
export function pendingExtras(plan: ReceivablePlan, held: Prisma.JsonValue | undefined) {
  const entries = (held ?? {}) as HeldCharges
  return [...(plan.pending ?? []), ...plan.lines.flatMap(line => line.sourceKey && entries[line.sourceKey] ? [{
    label: line.label, sourceKey: line.sourceKey, conditions: line.conditions ?? "",
    provisional: { ...entries[line.sourceKey], quoted: line.amount },
  }] : [])]
}
