"use client"
import * as React from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { ChevronDown, UserRoundPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Checkbox } from "./controls"
import { FormField } from "@/components/form-field"
import { RecordSelect } from "./record-select"
import { InfoHelp } from "./info-help"
import { ASSIGNMENT_BATCH_SIZE, ASSIGNMENT_SELECTION_LIMIT, type AssignmentRecord, type AssignmentResponse, type AssignmentResult } from "@/platform/assignments/contracts"

export function useAssignmentSelection(scopeKey: string, pagination: { pageIndex: number; pageSize: number }) {
  const key = JSON.stringify([scopeKey, pagination.pageIndex, pagination.pageSize])
  const [state, setState] = React.useState<{ key: string; enabled: boolean; records: Record<string, AssignmentRecord> }>({ key, enabled: false, records: {} })
  // Selection belongs to one page, page size and set of filters only.
  if (state.key !== key) setState({ key, enabled: false, records: {} })
  const enabled = state.key === key && state.enabled
  const records = enabled ? state.records : {}
  return {
    enabled, records, selected: Object.values(records),
    start: () => setState({ key, enabled: true, records: {} }),
    cancel: () => setState({ key, enabled: false, records: {} }),
    toggle: (items: AssignmentRecord[], checked: boolean) => setState(previous => {
      if (previous.key !== key || !previous.enabled) return previous
      const next = { ...(previous.key === key ? previous.records : {}) }
      for (const item of items) {
        if (!checked) delete next[item.id]
        else if (next[item.id] || Object.keys(next).length < ASSIGNMENT_SELECTION_LIMIT) next[item.id] = item
      }
      return { key, enabled: true, records: next }
    }),
  }
}
type Selection = ReturnType<typeof useAssignmentSelection>
export function AssignmentActions({ selection, disabled = false }: { selection: Selection; disabled?: boolean }) {
  if (selection.enabled) return null
  return <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="outline" disabled={disabled} data-assignment-actions>Actions<ChevronDown className="size-4" aria-hidden="true" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem onSelect={selection.start}><UserRoundPlus className="mr-2 size-4" aria-hidden="true" />Assign records</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
}
export function assignmentSelectionColumn<T>(selection: Selection, record: (row: T) => AssignmentRecord | null, disabled = false): ColumnDef<T> {
  return {
    id: "assignment-selection", enableSorting: false, enableHiding: false,
    header: ({ table }) => {
      const page = table.getRowModel().rows.flatMap(row => { const value = record(row.original); return value ? [value] : [] })
      const checked = !!page.length && page.every(row => selection.records[row.id])
      const some = page.some(row => selection.records[row.id])
      return <Checkbox aria-label="Select all records on this page" ref={node => { if (node) node.indeterminate = some && !checked }} checked={checked} disabled={disabled || !page.length} onChange={event => selection.toggle(page, event.target.checked)} />
    },
    cell: ({ row }) => {
      const value = record(row.original)
      return <Checkbox aria-label={`Select ${value?.label || "record"}`} checked={!!value && !!selection.records[value.id]} disabled={disabled || !value || (!selection.records[value.id] && selection.selected.length >= ASSIGNMENT_SELECTION_LIMIT)} onChange={event => { if (value) selection.toggle([value], event.target.checked) }} />
    },
  }
}

export function BulkAssignment({ selection, endpoint, assigneeEndpoint, label, help, onChanged, toolbar }: {
  selection: Selection; endpoint: string; assigneeEndpoint: string; label: string; help?: React.ReactNode; onChanged: () => void; toolbar?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false), [busy, setBusy] = React.useState(false)
  const [records, setRecords] = React.useState<AssignmentRecord[]>([]), [target, setTarget] = React.useState("")
  const [targetName, setTargetName] = React.useState(""), [results, setResults] = React.useState<AssignmentResult[]>([]), [error, setError] = React.useState("")
  const toolbarRef = React.useRef<HTMLDivElement>(null)
  const previousSelection = React.useRef(selection.enabled)
  React.useEffect(() => {
    if (previousSelection.current === selection.enabled) return
    previousSelection.current = selection.enabled
    if (!open) toolbarRef.current?.querySelector<HTMLButtonElement>(selection.enabled ? "[data-assignment-cancel]" : "[data-assignment-actions]")?.focus()
  }, [selection.enabled, open])
  const alive = React.useRef(true)
  React.useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const controlId = React.useId()
  function begin() { setRecords(selection.selected); setTarget(""); setTargetName(""); setResults([]); setError(""); setOpen(true) }
  async function assign() {
    if (!target || busy || results.length) return
    setBusy(true); setError("")
    const done: AssignmentResult[] = []
    try {
      for (let index = 0; index < records.length && alive.current; index += ASSIGNMENT_BATCH_SIZE) {
        const batch = records.slice(index, index + ASSIGNMENT_BATCH_SIZE)
        const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assignedUserId: target, records: batch.map(({ id, version }) => ({ id, version })) }) })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || "Unable to assign records.")
        const result = data as AssignmentResponse
        done.push(...result.results); setResults([...done])
        if (result.interrupted) throw new Error("Assignment stopped unexpectedly. Refresh before retrying the remaining records.")
      }
    } catch (caught) {
      setError(`${(caught as Error).message} Some assignments may already have completed. Review the results and refresh before retrying.`)
      const processed = new Set(done.map(item => item.id))
      done.push(...records.filter(item => !processed.has(item.id)).map(item => ({ id: item.id, status: "notProcessed" as const, message: "Not confirmed. Refresh before retrying." })))
      setResults([...done])
    } finally {
      if (alive.current) { setBusy(false); selection.cancel(); onChanged() }
    }
  }
  const assigned = results.filter(row => row.status === "assigned").length, unchanged = results.filter(row => row.status === "unchanged").length
  return <>
    <div ref={toolbarRef} className="space-y-4">
    {selection.enabled ? <div className="flex min-h-11 flex-wrap items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2" role="region" aria-label="Selected records">
      <span className="text-sm font-medium" role="status">{selection.selected.length ? `${selection.selected.length} selected on this page` : "Select records on this page"}</span>
      <InfoHelp title="Record selection">Only records on this page can be selected, up to {ASSIGNMENT_SELECTION_LIMIT}. Changing pages, page size, filters or refreshing clears the selection.</InfoHelp>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={!selection.selected.length} onClick={begin} data-assignment-review><UserRoundPlus className="size-4" />Assign selected</Button>
        <Button size="sm" variant="ghost" onClick={selection.cancel} data-assignment-cancel>Cancel</Button>
      </div>
    </div> : toolbar}
    </div>
    <Dialog open={open} onOpenChange={next => { if (!busy) setOpen(next) }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl" onCloseAutoFocus={event => { event.preventDefault(); toolbarRef.current?.querySelector<HTMLButtonElement>(selection.enabled ? "[data-assignment-review]" : "[data-assignment-actions]")?.focus() }}>
      <DialogHeader><DialogTitle>Assign {label}</DialogTitle><DialogDescription>{records.length} selected on this page. Existing sales teams are kept. Records that changed or fail access checks are skipped.</DialogDescription></DialogHeader>
      {!results.length && <>
        <FormField id={controlId} label="Assign to" help={help}><RecordSelect id={controlId} endpoint={assigneeEndpoint} value={target} disabled={busy} onChange={(value, option) => { setTarget(value); setTargetName(option?.label || "selected staff member") }} /></FormField>
        <div className="space-y-2"><p className="text-sm font-medium">Review selected records ({records.length})</p><ul className="max-h-32 overflow-y-auto rounded-lg border px-3 py-2 text-sm" aria-label="Selected records for assignment">{records.map(record => <li key={record.id} className="break-words py-1">{record.label}</li>)}</ul></div>
        {!!target && <p className="text-sm" role="status">Assign {records.length} {label.toLowerCase()} to <strong>{targetName}</strong>?</p>}
      </>}
      {busy && <div role="status" className="space-y-2"><p className="text-sm">Processed {results.length} of {records.length}</p><progress className="h-2 w-full" value={results.length} max={records.length} aria-label="Assignment progress" /></div>}
      {!!results.length && !busy && <div className="space-y-3">
        <p role="status" className="text-sm font-medium">{assigned} assigned · {unchanged} already assigned · {results.length - assigned - unchanged} skipped or not processed</p>
        <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border" aria-label="Assignment results">{results.map(result => <li key={result.id} className="px-3 py-2 text-sm"><span className="font-medium">{records.find(record => record.id === result.id)?.label || "Selected record"}</span><p className={result.status === "skipped" || result.status === "notProcessed" ? "text-destructive" : "text-muted-foreground"}>{result.message}</p></li>)}</ul>
      </div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>{results.length ? "Close" : "Cancel"}</Button>{!results.length && <Button disabled={!target || busy} loading={busy} onClick={() => void assign()}>Confirm assignment</Button>}</DialogFooter>
    </DialogContent></Dialog>
  </>
}
