"use client"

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

export function PaymentSchedule({ endpoint, lines, version, canChange, history, money, cancelled, onSaved }: {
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
  const editable = canChange && !cancelled && lines.some(line => line.outstanding !== "0")
  return <div className="space-y-3">
    <div className="overflow-x-auto"><table className="erp-table">
      <caption className="pb-3 text-left font-medium">Payment schedule</caption>
      <thead><tr>{["Description", "Due date", "Amount", "Received", "Balance", ...(editable ? ["Actions"] : [])].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{lines.map(line => <tr key={line.id} className="border-t">
        <td className="min-w-32">{line.label}{line.condition && <div className="text-xs">{line.condition}</div>}{line.reviewReversal && <div className="text-xs font-medium">Reversal · review due date</div>}{line.originalAmount && line.originalAmount!==line.amount && <div className="text-xs">Before revision {money(line.originalAmount)}</div>}{line.category && <div className="text-xs text-muted-foreground">{categoryLabels[line.category]}</div>}</td>
        <td className="whitespace-nowrap">
          {line.dueOn ? display(line.dueOn) : "Unscheduled"}
          {line.originalDueOn !== line.dueOn && <div className="text-xs text-muted-foreground">Original · {display(line.originalDueOn)}</div>}
          {line.expectedOn && !cancelled && line.outstanding !== "0" && <div className="text-xs text-muted-foreground">Expected · {display(line.expectedOn)}</div>}
        </td>
        <td className="whitespace-nowrap">{money(line.amount)}</td>
        <td className="whitespace-nowrap">{money(line.paid)}</td>
        <td className="whitespace-nowrap">{cancelled ? "Cancelled" : money(line.outstanding)}</td>
        {editable && <td>{line.outstanding !== "0" && <Button variant="outline" size="sm" aria-label={`Manage dates for ${line.label}`} onClick={() => {
          setSelection({ line, version, requestKey: crypto.randomUUID() })
          changeKind(line, "DUE")
        }}>Manage dates</Button>}</td>}
      </tr>)}</tbody>
    </table></div>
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
