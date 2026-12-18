"use client"

import { StatusBadge } from "@/components/erp/status-badge"
import { PaymentTable } from "./payment-table"
import { useState } from "react"
import { categoryLabels, type ReceivableCategory } from "@/types/receivables"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { FormField } from "@/components/form-field"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { useDateFormatter } from "@/hooks/use-date-formatter"

export type ScheduleLine = {
  condition?: string | null
  reviewReversal?: boolean
  originalAmount?: string
  category: ReceivableCategory | null
  id: string
  label: string
  amount: string
  originalDueOn: string | null
  dueOn: string | null
  expectedOn: string | null
  paid: string
  outstanding: string
}
export type DateChange = {
  lineId: string
  kind: "DUE" | "EXPECTED"
  previousOn: string | null
  newOn: string | null
  reason: string
  actorName: string
  createdAt: string
  accountVersion: number
}

function ScheduleStatus({ line, today, cancelled }: { line: ScheduleLine; today: string; cancelled: boolean }) {
  if (cancelled) return <StatusBadge status="CANCELLED">Cancelled</StatusBadge>
  if (line.outstanding === "0") return <StatusBadge status="PAID">Paid</StatusBadge>
  const due = line.dueOn?.slice(0, 10)
  return <div className="flex flex-wrap gap-1">
    {line.paid !== "0" && <StatusBadge tone="info">Part paid</StatusBadge>}
    {!due ? <StatusBadge>Unscheduled</StatusBadge>
      : due < today ? <StatusBadge status="OVERDUE">Overdue</StatusBadge>
      : due === today ? <StatusBadge tone="warning">Due today</StatusBadge>
      : <StatusBadge tone="secondary">Upcoming</StatusBadge>}
  </div>
}

export function PaymentSchedule({ today, endpoint, lines, version, canChange, history, money, cancelled, onSaved }: {
  today: string
  endpoint: string
  lines: ScheduleLine[]
  version: number
  canChange: boolean
  history: DateChange[]
  money: (amount: string) => string
  cancelled: boolean
  onSaved: () => Promise<void>
}) {
  const { formatDateOnly, formatDateTime } = useDateFormatter()
  const display = (date: string | null) => date ? formatDateOnly(date.slice(0, 10)) : "Not set"
  const [selection, setSelection] = useState<{ line: ScheduleLine; version: number; requestKey: string }>()
  const [kind, setKind] = useState<DateChange["kind"]>("DUE")
  const [date, setDate] = useState(""), [reason, setReason] = useState("")
  const [error, setError] = useState(""), [busy, setBusy] = useState(false)
  const expected = kind === "EXPECTED"
  const previous = (expected ? selection?.line.expectedOn : selection?.line.dueOn)?.slice(0, 10) || ""
  const changeKind = (line: ScheduleLine, next: DateChange["kind"]) => {
    setKind(next)
    setDate((next === "EXPECTED" ? line.expectedOn : line.dueOn)?.slice(0, 10) || "")
    setReason("")
    setError("")
  }
  async function save() {
    if (!selection || busy) return
    setBusy(true)
    setError("")
    try {
      const response = await fetch(endpoint + "/dates", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lineId: selection.line.id, requestKey: selection.requestKey, version: selection.version,
          kind, newOn: date || null, reason: reason.trim() }),
      })
      if (!response.ok) throw Error((await response.json()).error || "Unable to save date.")
      await onSaved()
      setSelection(undefined)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <div className="space-y-3">
    <PaymentTable rows={lines} rowId={line => line.id} emptyMessage="No scheduled payments."
      responsive={{
        label: "Payment schedule",
        rowLabel: line => `${line.label} · ${display(line.dueOn)} · ${money(line.amount)}`,
        widths: { compact: 760, full: 960 },
        columns: {
          description: { placement: "title" }, due: { placement: "subtitle" }, status: { placement: "badge" },
          amount: { numeric: true }, paid: { numeric: true }, balance: { numeric: true },
        },
        actions: line => canChange && !cancelled && line.outstanding !== "0" ? [{
          label: "Manage dates", onSelect: () => {
            setSelection({ line, version, requestKey: crypto.randomUUID() })
            changeKind(line, "DUE")
          },
        }] : [],
      }}
      columns={[
        { id: "description", header: "Instalment / charge", cell: ({ row: { original: line } }) => <>
          <div className="font-medium">{line.label}</div>
          <div className="space-y-0.5 text-xs font-normal text-muted-foreground">
            {line.category && <div>{categoryLabels[line.category]}</div>}
            {line.condition && <div>{line.condition}</div>}
            {line.reviewReversal && <div className="font-medium text-amber-900 dark:text-amber-300">Reversal · review due date</div>}
            {line.originalAmount && line.originalAmount !== line.amount && <div>Before revision {money(line.originalAmount)}</div>}
          </div>
        </> },
        { id: "due", header: "Due date", cell: ({ row: { original: line } }) => <>
          <span>{line.dueOn ? display(line.dueOn) : "—"}</span>
          {line.originalDueOn !== line.dueOn && <div className="text-xs text-muted-foreground">Original · {display(line.originalDueOn)}</div>}
          {line.expectedOn && !cancelled && line.outstanding !== "0" && <div className="text-xs text-muted-foreground">Expected · {display(line.expectedOn)}</div>}
        </> },
        { id: "amount", header: "Scheduled", cell: ({ row }) => money(row.original.amount) },
        { id: "paid", header: "Received", cell: ({ row }) => money(row.original.paid) },
        { id: "balance", header: "Balance", cell: ({ row }) => cancelled ? "—" : <strong>{money(row.original.outstanding)}</strong> },
        { id: "status", header: "Status", cell: ({ row }) => <ScheduleStatus line={row.original} today={today} cancelled={cancelled} /> },
      ]}
    />
    {!!history.length && <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Date history ({history.length})</summary>
      {history.map(row => <div key={row.accountVersion} className="mt-3 space-y-1 break-words border-t pt-3">
        <p className="font-medium">{lines.find(line => line.id === row.lineId)?.label} · {row.kind === "DUE" ? "Due date" : "Expected payment"}</p>
        <p>{display(row.previousOn)} → {display(row.newOn)}</p>
        <p>{row.reason}</p>
        <p className="text-muted-foreground">{row.actorName} · {formatDateTime(row.createdAt)}</p>
      </div>)}
    </details>}
    <Dialog open={!!selection} onOpenChange={open => { if (!open && !busy) setSelection(undefined) }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Manage dates</DialogTitle>
          <DialogDescription>{selection?.line.label} · Outstanding {selection && money(selection.line.outstanding)}</DialogDescription>
        </DialogHeader>
        {selection && <>
          <div className="flex flex-wrap gap-2">
            {(["DUE", "EXPECTED"] as const).map(k => <Button key={k} disabled={busy} aria-pressed={kind === k} variant={kind === k ? "default" : "outline"}
              onClick={() => { if (kind !== k) changeKind(selection.line, k) }}>{k === "DUE" ? "Reschedule due date" : "Expected payment"}</Button>)}
          </div>
          <p className="text-sm text-muted-foreground">{expected
            ? "Record a customer promise for collection follow-ups. The due date and overdue balance stay unchanged."
            : "Use an approved date for the outstanding balance. This affects ageing, new demands and future automatic allocations. Existing payments and issued documents stay unchanged."}</p>
          <p className="text-sm">Current {expected ? "expected payment date" : "due date"} · {display(previous)}</p>
          <FormField id="receivable-date" label={expected ? "Expected payment date" : "New due date"}>
            <Input id="receivable-date" type="date" value={date} disabled={busy} onChange={e => setDate(e.target.value)} />
          </FormField>
          {expected && previous && <Button variant="outline" disabled={busy} onClick={() => setDate("")}>Clear expected date</Button>}
          <FormField id="receivable-date-reason" label="Reason or agreement reference">
            <Textarea id="receivable-date-reason" value={reason} maxLength={1000} disabled={busy} onChange={e => setReason(e.target.value)} />
          </FormField>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setSelection(undefined)}>Cancel</Button>
            <Button loading={busy} disabled={busy || date === previous || (!expected && !date) || !reason.trim()} onClick={save}>
              {expected ? date ? "Save expected date" : "Confirm removal" : "Confirm reschedule"}
            </Button>
          </DialogFooter>
        </>}
      </DialogContent>
    </Dialog>
  </div>
}
