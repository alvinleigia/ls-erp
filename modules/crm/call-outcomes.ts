import type { Prisma } from "@prisma/client"

export const callOutcomes = ["CONNECTED", "NO_ANSWER", "BUSY", "VOICEMAIL", "WRONG_NUMBER", "NOT_INTERESTED"] as const
export const answeredCallOutcomes = ["CONNECTED", "NOT_INTERESTED"] as const
export const callOutcomeFilters = ["ANSWERED", "OTHER", ...callOutcomes, "UNKNOWN"] as const
export const callOutcomeLabels: Record<typeof callOutcomeFilters[number], string> = {
  ANSWERED: "Answered", OTHER: "Other outcomes", CONNECTED: "Connected", NO_ANSWER: "No answer", BUSY: "Busy", VOICEMAIL: "Voicemail", WRONG_NUMBER: "Wrong number", NOT_INTERESTED: "Not interested", UNKNOWN: "Unclassified",
}
export function callOutcomeWhere(outcome?: typeof callOutcomeFilters[number]): Prisma.CrmTaskWhereInput {
  if (!outcome) return {}
  if (outcome === "ANSWERED") return { outcome: { in: [...answeredCallOutcomes] } }
  if (outcome === "UNKNOWN") return { OR: [{ outcome: null }, { outcome: { notIn: [...callOutcomes] } }] }
  if (outcome === "OTHER") return { OR: [{ outcome: null }, { outcome: { notIn: [...answeredCallOutcomes, "NO_ANSWER"] } }] }
  return { outcome }
}
