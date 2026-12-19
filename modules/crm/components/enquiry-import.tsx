"use client"
import { StatusBadge } from "@/components/erp/status-badge"
import { MetricCard } from "@/components/erp/metric-card"
import { useListState } from "@/components/erp/list-navigation"
import * as React from "react"
import { useCreationOfficeSnapshot } from "@/platform/companies/creation-snapshot"
import { useTerminology } from "@/platform/terminology/provider"
import { importFieldLabel } from "../import-labels"
import { type ColumnDef, getCoreRowModel } from "@tanstack/react-table"
import { useDataTable } from "@/hooks/use-data-table"
import { startRequest } from "@/lib/start-request"
import { Upload, Download, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DataTable } from "@/components/data-table"
import { SearchableSelect } from "@/components/searchable-select"
import { FormField } from "@/components/form-field"
import { AccessPageHeader } from "@/platform/access/record-page"
import { pageClass } from "@/components/erp/page"
import { Section } from "@/components/erp/section"
import { Pagination } from "@/components/erp/pagination"
import { Select } from "@/components/erp/controls"
import { changeImportDefault, importChoices, importReportColumns, IMPORT_MAX_BYTES, type ImportConfig, type ImportField, type ImportIssue, type ImportProgress } from "../import-types"

type Row = { rowNumber: number; values: string[]; status: string; errors: ImportIssue[] }
type Batch = { id: string; fileName: string; headers: string[]; status: string; fields: ImportField[]; config: ImportConfig; counts: Record<string, number>; items: Row[]; total: number; page: number; pageSize: number; totalPages: number }
type History = { items: { id: string; fileName: string; status: string; createdAt: string; _count: { rows: number } }[]; total: number; page: number }
const endpoint = "/api/crm/enquiry-imports"
const labels: Record<string, string> = { MAPPING: "Map columns", VALIDATING: "Validating", REVIEW: "Ready for review", IMPORTING: "Importing", COMPLETE: "Complete", PENDING: "Pending", READY: "Ready", INVALID: "Error", DUPLICATE: "Duplicate", IMPORTED: "Imported" }
function ImportStatus({ value }: { value: string }) { return <StatusBadge status={value}>{labels[value]}</StatusBadge> }
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error || "Unable to complete this request. Try again.")
  return body
}
const body = (method: string, data: unknown) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })

export function EnquiryImport() {
  const creationHeaders = useCreationOfficeSnapshot()
  const term = useTerminology()
  const [batch, setBatch] = React.useState<Batch | null>(null)
  const [config, setConfig] = React.useState<ImportConfig>({ mapping: {}, defaults: {} })
  const [history, setHistory] = React.useState<History>({ items: [], total: 0, page: 1 })
  const [historyPage, setHistoryPage] = useListState("enquiry-import", "historyPage", 1)
  const [historyLoading, setHistoryLoading] = React.useState(true)
  const [file, setFile] = React.useState<File | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState("")
  const [result, setResult] = React.useState("all")
  const stopped = React.useRef(false)
  const fileInput = React.useRef<HTMLInputElement>(null)
  const handleError = (e: unknown) => setError(e instanceof Error ? e.message : "Unable to complete this request.")
  const refreshHistory = React.useCallback(async (page = historyPage) => { setHistory(await request<History>(`${endpoint}?page=${page}&pageSize=10`)) }, [historyPage])
  React.useEffect(() => startRequest(signal => {
    setHistoryLoading(true)
    request<History>(`${endpoint}?page=${historyPage}&pageSize=10`, { signal }).then(data => { if (!signal.aborted) setHistory(data) }).catch(error => { if (!signal.aborted) setError(error.message) }).finally(() => { if (!signal.aborted) setHistoryLoading(false) })
  }), [historyPage])
  async function open(id: string, page = 1, filter = "all", size = 20, signal?: AbortSignal) {
    const data = await request<Batch>(`${endpoint}/${id}?page=${page}&pageSize=${size}&result=${filter}`, { signal })
    if (signal?.aborted) return data
    setBatch(data); setConfig(data.config); setResult(filter)
    const url = new URL(window.location.href); url.searchParams.set("batch", id)
    window.history.replaceState(null, "", url)
    return data
  }
  React.useEffect(() => {
    stopped.current = false
    const id = new URLSearchParams(window.location.search).get("batch")
    const stop = startRequest(signal => {
      if (id) open(id, 1, "all", 20, signal).catch(error => { if (!signal.aborted) handleError(error) })
    })
    return () => { stop(); stopped.current = true }
  }, [])
  async function act(work: () => Promise<void>) {
    setBusy(true); setError("")
    try { await work() } catch (e) { if (!stopped.current) handleError(e) }
    finally { if (!stopped.current) setBusy(false) }
  }
  async function upload() {
    if (!file) return
    await act(async () => {
      if (file.size > IMPORT_MAX_BYTES) throw new Error("Choose a file up to 3 MB.")
      const form = new FormData(); form.set("file", file)
      const data = await request<Batch>(endpoint, { method: "POST", headers: await creationHeaders(), body: form })
      setBatch(data); setConfig(data.config); setResult("all")
      const url = new URL(window.location.href); url.searchParams.set("batch", data.id)
      window.history.replaceState(null, "", url)
      await refreshHistory()
    })
  }
  async function process(action: "validate" | "import") {
    if (!batch) return
    await act(async () => {
      let next = batch
      if (next.status === "MAPPING") next = await request<Batch>(`${endpoint}/${next.id}`, body("PUT", config))
      setBatch(next); setResult("all")
      let progress: ImportProgress = next
      try {
        do {
          const update = await request<ImportProgress>(`${endpoint}/${next.id}`, body("POST", { action }))
          progress = update
          if (stopped.current) return
          setBatch(current => current?.id === update.id ? { ...current, ...update } : current)
        } while (progress.status === "VALIDATING" || progress.status === "IMPORTING")
      } catch (error) {
        // Refresh committed rows after an interruption without hiding its cause.
        if (!stopped.current) { try { await open(next.id) } catch { /* Preserve the processing error. */ } }
        throw error
      }
      await open(next.id)
      await refreshHistory()
    })
  }
  const headers = batch?.headers
  const columns = React.useMemo<ColumnDef<Row>[]>(() => [
    { id: "row", header: "Row", accessorKey: "rowNumber" },
    { id: "status", header: "Result", cell: ({ row }) => <ImportStatus value={row.original.status} /> },
    { id: "errors", header: "What to correct", cell: ({ row }) => <div className="min-w-52 max-w-md whitespace-normal text-sm">{row.original.errors.map((e, i) => <p key={i}><span className="font-medium">{e.field}:</span> {e.message}</p>)}</div> },
    ...(headers || []).flatMap((h, index) => importReportColumns.includes(h) ? [] : [{ id: `column-${h}`, header: h, cell: ({ row }: { row: { original: Row } }) => <span className="block max-w-64 truncate" title={row.original.values[index]}>{row.original.values[index]}</span> }]),
  ], [headers])
  const table = useDataTable({ data: batch?.items || [], columns, getCoreRowModel: getCoreRowModel(), manualPagination: true })
  const ready = batch?.counts.READY || 0, failed = (batch?.counts.INVALID || 0) + (batch?.counts.DUPLICATE || 0)
  const totalRows = Object.values(batch?.counts || {}).reduce((sum, n) => sum + n, 0)
  const defaults = (batch?.fields || []).filter(f => f.allowDefault)
  function newUpload() { setBatch(null); setFile(null); setError(""); const url = new URL(window.location.href); url.searchParams.delete("batch"); window.history.replaceState(null, "", url) }
  function defaultChanged(key: string, value: string) {
    setConfig(old => ({ ...old, defaults: changeImportDefault(batch?.fields || [], old.defaults, key, value) }))
  }
  return <section className={pageClass}>
    <AccessPageHeader title={term("crm.enquiry.plural", "Import enquiries", "Import {label}")} description={`Upload a sheet, check its rows, then import new ${term("crm.enquiry.plural", "enquiries")}. Existing ${term("crm.contact.plural", "contacts")} are never updated.`} backHref="/crm/enquiries" backLabel={term("crm.enquiry.plural", "Back to enquiries", "Back to {label}")} actions={batch && <Button variant="outline" disabled={busy} onClick={newUpload}>Upload another sheet</Button>} />
    <ol className="grid grid-cols-3 gap-2 text-sm" aria-label="Import steps">{["1. Upload", "2. Map and review", "3. Import"].map((step, i) => <li key={step} className={`rounded-lg border p-3 ${(!batch ? i === 0 : batch.status === "COMPLETE" || batch.status === "IMPORTING" ? i === 2 : i === 1) ? "border-primary bg-muted font-medium" : "text-muted-foreground"}`}>{step}</li>)}</ol>
    {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>}
    {!batch ? <>
      <Section title="Upload your sheet" description="CSV or XLSX, up to 1,000 rows and 3 MB. For Excel, use the first sheet." actions={<Button variant="outline" asChild><a href={`${endpoint}/template`} download><Download className="size-4" />Download CSV template</a></Button>} descriptionDisplay="inline" help={<>Download the template, fill in your {term("crm.enquiry.plural", "enquiries")} in Excel or Google Sheets, then save as CSV UTF-8 and upload it here. Keep the headings; leave optional columns blank. Format phone cells as Text to keep the + country code.</>}>

        <p className="text-sm text-muted-foreground">Include {term("crm.contact.singular", "Contact name", "{label} name")} and Email or Phone. Phone numbers need a country code, such as +919876543210. Dates use YYYY-MM-DD. {term("crm.enquiry.singular", "An enquiry title", "The {label} title")} is generated if it is blank.</p>
        <FormField label={term("crm.enquiry.singular", "Enquiry file", "{label} file")} id="enquiry-file"><Input ref={fileInput} id="enquiry-file" type="file" accept=".csv,.xlsx" disabled={busy} onChange={event => setFile(event.target.files?.[0] || null)} /></FormField>
        <div className="flex justify-end"><Button onClick={upload} disabled={!file || busy} loading={busy}><Upload className="size-4" /> Upload and map fields</Button></div>
      </Section>
      <Section title="Your imports" description="Open an import to resume processing or download its correction sheet.">
        {!history.items.length ? <p className="text-sm text-muted-foreground">No imports yet.</p> : <ul className="divide-y">{history.items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{item.fileName}</p><p className="text-sm text-muted-foreground">{item._count.rows} rows · {labels[item.status]}</p></div><Button variant="outline" disabled={busy} onClick={() => act(async () => { await open(item.id) })}>Open import</Button></li>)}</ul>}
        <Pagination page={history.page} pageSize={10} total={history.total} loading={busy || historyLoading} onPageChange={setHistoryPage} />
      </Section>
    </> : <>
      <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-medium">{batch.fileName} · {totalRows} rows</span><ImportStatus value={batch.status} /></div>
      {batch.status === "MAPPING" ? <>
        <Section title="Match your columns" description="Check suggested matches. Leave unused columns set to Skip column.">
          <div className="hidden grid-cols-[1fr_1fr] gap-4 border-b pb-2 text-sm font-medium sm:grid"><span>Column in your sheet</span><span>{term("crm.enquiry.singular", "Enquiry field", "{label} field")}</span></div>
          {batch.headers.map((header, index) => {
            const selected = Object.keys(config.mapping).find(k => config.mapping[k] === index) || ""
            const options = batch.fields.filter(f => config.mapping[f.key] === undefined || f.key === selected).map(f => ({ value: f.key, label: importFieldLabel(f, term) }))
            return <div key={index} className="grid items-center gap-2 sm:grid-cols-2 sm:gap-4"><div className="min-w-0"><label htmlFor={`map-${index}`} className="text-sm font-medium">{header}</label><p className="truncate text-xs text-muted-foreground" title={batch.items[0]?.values[index]}>Example: {batch.items[0]?.values[index] || "(empty)"}</p></div><SearchableSelect id={`map-${index}`} value={selected || "skip"} options={[{ value: "skip", label: "Skip column" }, ...options]} placeholder="Select a field" disabled={busy} onChange={key => setConfig(old => { const mapping = { ...old.mapping }; if (selected) delete mapping[selected]; if (key !== "skip") mapping[key] = index; return { ...old, mapping } })} /></div>
          })}
        </Section>
        <Section title="Defaults for this import" description={`Used when a column is unmapped or its cell is blank. All ${term("crm.enquiry.plural", "enquiries")} start as New.`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{defaults.map(field => <FormField key={field.key} id={`default-${field.key}`} label={importFieldLabel(field, term)}><SearchableSelect id={`default-${field.key}`} value={config.defaults[field.key] || field.defaultValue || "none"} options={[{ value: "none", label: field.required ? `Choose ${importFieldLabel(field, term)}` : "Not specified" }, ...importChoices(field, config.defaults).map(c => ({ value: c.id, label: c.name }))]} placeholder="Choose a value" disabled={busy} onChange={value => defaultChanged(field.key, value === "none" ? "" : value)} /></FormField>)}</div>
          <div className="flex justify-end"><Button disabled={busy} loading={busy} onClick={() => process("validate")}>Validate rows</Button></div>
        </Section>
      </> : <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{([
          ["Ready", ready, "blue"], ["Errors", batch.counts.INVALID || 0, "rose"],
          ["Duplicates", batch.counts.DUPLICATE || 0, "amber"], ["Imported", batch.counts.IMPORTED || 0, "teal"],
        ] as const).map(([label, n, accent]) => <MetricCard key={label} label={label} value={n} accent={accent} />)}</div>
        <Section title={batch.status === "COMPLETE" ? "Import results" : "Review your rows"} description="Duplicate emails or phone numbers are skipped, including duplicates already in this business. No existing records are updated.">
          {batch.status === "COMPLETE" && <p role="status" className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4" />{batch.counts.IMPORTED || 0} {batch.counts.IMPORTED === 1 ? term("crm.enquiry.singular", "enquiry") : term("crm.enquiry.plural", "enquiries")} imported. {failed} {failed === 1 ? "row" : "rows"} skipped.</p>}
          {(busy || batch.status === "VALIDATING" || batch.status === "IMPORTING") && <p role="status" className="text-sm text-muted-foreground">{busy ? "Processing" : "Processing paused"} · {batch.status === "VALIDATING" ? totalRows - (batch.counts.PENDING || 0) : batch.counts.IMPORTED || 0} rows processed. You can reopen this import to resume.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Select aria-label="Show import rows" value={result} disabled={busy} onValueChange={v => act(async () => { await open(batch.id, 1, v, batch.pageSize) })}><option value="all">All rows</option><option value="errors">Errors and duplicates</option></Select>
            <div className="flex flex-wrap gap-2">{failed > 0 && ["REVIEW", "COMPLETE"].includes(batch.status) && <Button variant="outline" asChild><a href={`${endpoint}/${batch.id}/errors`} download><Download className="size-4" />Download correction sheet</a></Button>}
              {batch.status === "REVIEW" && <Button disabled={busy} loading={busy} onClick={() => process("import")}>{ready ? `Import ${ready} ready ${ready === 1 ? "row" : "rows"}` : "Finish import"}</Button>}
              {["VALIDATING", "IMPORTING"].includes(batch.status) && <Button disabled={busy} loading={busy} onClick={() => process(batch.status === "VALIDATING" ? "validate" : "import")}>Resume {batch.status === "VALIDATING" ? "validation" : "import"}</Button>}
            </div>
          </div>
          {!busy && <><DataTable table={table} emptyMessage="No rows in this view." />
          <Pagination page={batch.page} pageSize={batch.pageSize} total={batch.total} totalPages={batch.totalPages} loading={busy} onPageChange={p => act(async () => { await open(batch.id, p, result, batch.pageSize) })} onPageSizeChange={size => act(async () => { await open(batch.id, 1, result, size) })} /></>}
          {failed > 0 && <p className="text-sm text-muted-foreground">Correct invalid rows, remove genuine duplicates, then choose Upload another sheet. Unchanged duplicates will be skipped again.</p>}
        </Section>
      </>}
    </>}
  </section>
}
