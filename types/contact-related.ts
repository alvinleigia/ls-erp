import type { ListResponse } from "./api"

export const contactRelatedKinds = ["enquiries", "opportunities", "quotations", "orders", "receivables", "payments", "documents", "receipts"] as const
export type ContactRelatedKind = typeof contactRelatedKinds[number]
export type ContactRelatedRow = {
  id: string; title: string; href: string; reference: string; status: string
  relationship: string; responsible: string; context: string; createdAt: string
}
export type ContactRelatedResult = ListResponse<ContactRelatedRow> & {
  groups: ContactRelatedKind[]; kind: ContactRelatedKind | null
  mode: "records" | "sources"; sourceTitle?: string
}
