"use client"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { parseDataset, datasetLabels, datasetPeriodLabel, type DatasetResource } from "@/platform/reporting/record-dataset"
import { InfoHelp } from "./info-help"
import { Button } from "@/components/ui/button"

export function useRecordDataset(resource: DatasetResource) {
  const raw = useSearchParams().get("dataset") || ""
  try { return raw ? { raw, value: parseDataset(raw, resource), error: "" } : { raw: "", value: null, error: "" } }
  catch { return { raw, value: null, error: "Invalid dashboard selection. Open the list again from the dashboard." } }
}
export function RecordDatasetFilter({ resource }: { resource: DatasetResource }) {
  const { value, error } = useRecordDataset(resource)
  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>
  if (!value) return null
  const origin = [value.responsibleType !== "all" && `${value.responsibleType === "internal" ? "Internal" : "External"} staff`, value.introduction === "partner" && "Partner introductions", value.introduction === "unattributed" && "No recorded partner", value.introducedByCollaboratorId && "Selected introducing partner", value.introductionSupervisorId && "Selected partner supervisor"].filter(Boolean).join(" · ")
  return <div role="region" aria-label="Dashboard selection" className="flex flex-col items-stretch gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm sm:flex-row sm:items-center sm:gap-3">
    <div className="min-w-0 flex-1"><p className="font-medium">{datasetLabels[value.kind]}</p><p className="text-muted-foreground">{datasetPeriodLabel(value)}{origin && ` · ${origin}`}</p></div>
    <div className="flex shrink-0 items-center justify-end gap-2">
      <InfoHelp title="Dashboard selection">These conditions match the widget you opened. The list filters can narrow these records. Clear this selection to return to the normal list.</InfoHelp>
      <Button variant="outline" size="sm" asChild><Link href={`/crm/${resource}`}>Clear dashboard selection</Link></Button>
    </div>
  </div>
}
