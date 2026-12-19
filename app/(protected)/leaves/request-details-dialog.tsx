"use client"
import { startRequest } from "@/lib/start-request"
import { StatusBadge } from "@/components/erp/status-badge"
import { SectionTabs } from "@/components/erp/section-tabs"

import { RecordPanel, ReadOnlyFields } from "@/components/erp/record-detail"
import { Section } from "@/components/erp/section"
import { Timeline } from "@/components/erp/timeline"
import { Clock } from "lucide-react"
import { useDateFormatter } from "@/hooks/use-date-formatter"

import * as React from "react"
import { toast } from "sonner"

import type { LeaveRequestDetail } from "@/types/leaves"

type LeaveRequestDetailsDialogProps = {
  requestId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LeaveRequestDetailsDialog({
  requestId,
  open,
  onOpenChange,
}: LeaveRequestDetailsDialogProps) {
  const { formatDateOnly, formatDateTime } = useDateFormatter()
  const [loading, setLoading] = React.useState(false)
  const [detail, setDetail] = React.useState<LeaveRequestDetail | null>(null)

  React.useEffect(() => startRequest(signal => {
    if (!open || !requestId) return
    setLoading(true)
    void fetch(`/api/leaves/requests/${requestId}?includeRuleChecks=true`, { cache: "no-store", signal })
      .then(async (response) => {
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string }
          throw new Error(data.error ?? "Unable to load leave request details.")
        }
        return response.json() as Promise<LeaveRequestDetail>
      })
      .then((data) => {
        if (signal.aborted) return
        setDetail(data)
      })
      .catch((error: unknown) => {
        if (signal.aborted) return
        toast.error(error instanceof Error ? error.message : "Unable to load leave request details.")
        setDetail(null)
      })
      .finally(() => {
        if (signal.aborted) return
        setLoading(false)
      })
  }), [open, requestId])

  const item = detail?.item

  if (!open) return null
  return <RecordPanel title="Leave request details" description={item ? `${item.leaveDefinition.code} - ${item.leaveDefinition.name}` : "Request history and rule checks."} onClose={() => onOpenChange(false)}>
    {loading ? <p>Loading...</p> : item && detail ? <>
<SectionTabs scope="leave-request-view" tabs={[
{ value: "overview", label: "Request", content: <><Section title="Request details"><ReadOnlyFields fields={[
        { label: "Staff", value: item.staff.name || item.staff.email }, { label: "Status", value: <StatusBadge status={item.status}>{item.status}</StatusBadge> },
        { label: "Start date", value: formatDateOnly(item.startDate) }, { label: "End date", value: formatDateOnly(item.endDate) },
        { label: "Days", value: item.daysCount }, { label: "Reason", value: item.reason },
      ]} /></Section></> },
{ value: "timeline", label: "Timeline", content: <><Section title="Timeline"><Timeline entries={detail.timeline.map(event => ({ id: event.key, icon: Clock, actor: event.byName || event.byEmail || "System", action: event.title, dateTime: event.at, timeLabel: formatDateTime(event.at), detail: event.comment || event.title }))} /></Section></> },
{ value: "rules", label: "Rule checks", content: <><Section title="Rule checks">{detail.ruleChecks.map(check => <div key={check.key} className="space-y-1 border-b pb-3 last:border-0"><p className="font-medium">{check.label}</p><p className={check.passed ? "text-sm text-teal-800 dark:text-teal-300" : "text-sm text-destructive"}>{check.detail}</p></div>)}</Section></> }
]} />
</> : <p role="alert">Unable to load leave request details.</p>}
  </RecordPanel>
}
