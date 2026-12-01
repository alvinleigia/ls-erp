import { z } from "zod"
import { attributionFilterShape, validateAttributionFilters } from "@/platform/collaborators/report-validation"
import { dashboardKinds, type DashboardKind } from "@/types/dashboard"

export const datasetSchema = z.object({
  kind: z.enum(dashboardKinds), from: z.iso.date(), through: z.iso.date(), ...attributionFilterShape,
}).strict().superRefine((value, ctx) => {
  validateAttributionFilters(value, ctx)
  if (value.through < value.from || Date.parse(value.through) - Date.parse(value.from) > 365 * 86400000) ctx.addIssue({ code: "custom", path: ["through"], message: "Choose a period of 1–366 days." })
})
export type RecordDataset = z.infer<typeof datasetSchema>
export const datasetField = z.string().max(2000).optional()
export const datasetKinds = {
  enquiries: ["enquiries", "converted"], opportunities: ["pipeline", "won", "lost"],
  activities: ["openActivities", "overdueActivities", "completedActivities", "completedCalls"],
  quotations: ["quotations", "planDocuments", "upcomingInstalments", "undatedInstalments"],
} satisfies Record<string, DashboardKind[]>
export type DatasetResource = keyof typeof datasetKinds
export const datasetLabels: Record<DashboardKind, string> = {
  enquiries: "New enquiries", converted: "Converted enquiries", pipeline: "Open opportunities", won: "Won opportunities", lost: "Lost opportunities",
  openActivities: "Open activities", overdueActivities: "Overdue activities", completedActivities: "Completed activities", completedCalls: "Completed calls",
  quotations: "Quotations created", planDocuments: "Quotations with plans", upcomingInstalments: "Upcoming instalments", undatedInstalments: "Instalments without dates",
}
export function parseDataset(raw: string, resource: DatasetResource): RecordDataset {
  let input: unknown
  try { input = JSON.parse(raw) } catch { input = null }
  const value = datasetSchema.parse(input)
  if (!(datasetKinds[resource] as readonly DashboardKind[]).includes(value.kind)) throw new Error("This selection belongs to another record list.")
  return value
}
export function datasetHref(input: z.input<typeof datasetSchema>) {
  const value = datasetSchema.parse(input)
  const resource = (Object.keys(datasetKinds) as DatasetResource[]).find(key => (datasetKinds[key] as readonly string[]).includes(value.kind))!
  return `/crm/${resource}?${new URLSearchParams({ dataset: JSON.stringify(value) })}`
}
export function datasetPeriodLabel(value: RecordDataset) {
  if (["pipeline", "openActivities", "overdueActivities", "planDocuments"].includes(value.kind)) return "Current position"
  if (value.kind === "upcomingInstalments") return "Planned in the next 30 days"
  if (value.kind === "undatedInstalments") return "No planned due date"
  const basis = value.kind.startsWith("completed") ? "Completed" : value.kind === "won" || value.kind === "lost" ? "Closed" : "Created"
  return `${basis}: ${value.from} through ${value.through}`
}
