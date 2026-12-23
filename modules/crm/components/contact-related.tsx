"use client"

import { StatusBadge } from "@/components/erp/status-badge"
import * as React from "react"
import Link from "@/platform/access/link"
import { ArrowLeft, ArrowUpRight, Files, RefreshCw } from "lucide-react"
import { type ColumnDef, getCoreRowModel } from "@tanstack/react-table"
import { useDataTable } from "@/hooks/use-data-table"
import { startRequest } from "@/lib/start-request"
import { Button } from "@/components/ui/button"
import { DropdownSelect } from "@/components/ui/dropdown-select"
import { DataTable } from "@/components/data-table"
import { Section } from "@/components/erp/section"
import { Pagination, TablePagination } from "@/components/erp/pagination"
import { useListState } from "@/components/erp/list-navigation"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { useTerminology } from "@/platform/terminology/provider"
import { contactRelatedKinds, type ContactRelatedKind, type ContactRelatedRow, type ContactRelatedResult } from "@/types/contact-related"

const statusLabel = (value: string) => /^[A-Z_]+$/.test(value) ? value.toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase()) : value
const validKind = (value: unknown) => typeof value === "string" && (contactRelatedKinds as readonly string[]).includes(value)

export function ContactRelated({ contactId }: { contactId: string }) {
  const term = useTerminology(), { formatDateTime } = useDateFormatter()
  const [kind, setKind] = useListState<ContactRelatedKind>("contact-related", "kind", "enquiries", { validate: validKind })
  const [sourceId, setSourceId] = useListState("contact-related", "source", "")
  const [pagination, setPagination] = useListState("contact-related", "pagination", { pageIndex: 0, pageSize: 10 })
  const [data, setData] = React.useState<ContactRelatedResult | null>(null)
  const [loading, setLoading] = React.useState(true), [error, setError] = React.useState("")
  const [revision, setRevision] = React.useState(0)
  const labels: Record<ContactRelatedKind, string> = {
    enquiries: term("crm.enquiry.plural", "Enquiries"), opportunities: term("crm.opportunity.plural", "Opportunities"),
    quotations: term("salesDocuments.quotation.plural", "Quotations"), orders: term("salesOrders.order.plural", "Sales orders"),
    receivables: "Receivables", payments: "Payments", documents: "Issued documents", receipts: "Payment receipts",
  }
  React.useEffect(() => startRequest(signal => {
    setLoading(true); setError(""); setData(null)
    const query = new URLSearchParams({ kind, page: String(pagination.pageIndex + 1), pageSize: String(pagination.pageSize), ...(sourceId ? { sourceId } : {}) })
    void fetch(`/api/crm/contacts/${contactId}/related?${query}`, { signal, cache: "no-store" }).then(async response => {
      const result = await response.json()
      if (!response.ok) {
        // A revoked/disabled group must not leave stale records on screen. Read
        // only the manifest/default group after a section becomes unavailable.
        if (response.status === 403) {
          const fallback = await fetch(`/api/crm/contacts/${contactId}/related`, { signal, cache: "no-store" })
          const current = await fallback.json()
          if (fallback.ok && !signal.aborted) { setData(current); if (current.kind && current.kind !== kind) { setKind(current.kind); setSourceId(""); setPagination({ pageIndex: 0, pageSize: 10 }) }; return }
        }
        throw new Error(result.error || "Unable to load related records.")
      }
      if (!signal.aborted) setData(result)
    }).catch(e => { if (!signal.aborted) setError(e.message) }).finally(() => { if (!signal.aborted) setLoading(false) })
  }), [contactId, kind, sourceId, pagination, revision, setKind, setSourceId, setPagination])
  function choose(next: ContactRelatedKind) { setKind(next); setSourceId(""); setPagination({ pageIndex: 0, pageSize: 10 }) }
  // A revision or issued document needs its own date to distinguish versions.
  const versionDate = kind === "quotations" ? "Revision date" :
    data?.mode === "records" && (kind === "documents" || kind === "receipts") ? "Issued" : null
  const columns: ColumnDef<ContactRelatedRow>[] = [
    { accessorKey: "title", header: "Record", cell: ({ row: { original: row } }) => <div><Link className="font-medium underline underline-offset-4" href={row.href}>{row.title}</Link>{row.reference && <p className="mt-1 text-sm text-muted-foreground">{row.reference}</p>}</div> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status}>{statusLabel(row.original.status) || "—"}</StatusBadge> },
    { accessorKey: "relationship", header: "Contact role", cell: ({ row }) => row.original.relationship || "—" },
    { accessorKey: "responsible", header: "Responsible", cell: ({ row }) => row.original.responsible || "—" },
    { accessorKey: "context", header: "Context", cell: ({ row }) => row.original.context || "—" },
    ...(versionDate ? [{ id: "createdAt", header: versionDate, accessorFn: (row: ContactRelatedRow) => formatDateTime(row.createdAt) }] : []),
    ...(data?.mode === "sources" ? [{ id: "documents", header: "Documents", cell: ({ row }: { row: { original: ContactRelatedRow } }) => <Button type="button" variant="outline" size="sm" onClick={() => { setSourceId(row.original.id); setPagination({ pageIndex: 0, pageSize: 10 }) }}>View documents<ArrowUpRight className="size-4" aria-hidden="true" /></Button> }] : []),
  ]
  const table = useDataTable({ getRowId: row => row.id, data: data?.items ?? [], columns, getCoreRowModel: getCoreRowModel(), manualPagination: true, rowCount: data?.total ?? 0,
    state: { pagination, columnVisibility: {
      responsible: kind === "enquiries" || kind === "opportunities",
      relationship: data?.mode === "sources" || (kind !== "documents" && kind !== "receipts"),
    } }, onPaginationChange: updater => setPagination(previous => { const next = typeof updater === "function" ? updater(previous) : updater; return previous.pageSize !== next.pageSize ? { ...next, pageIndex: 0 } : next }),
  })
  return <Section title="Related records" icon={Files} description="Only records you can access are shown. Saved commercial documents use their saved customer identities. Viewing a contact does not grant access to its sales or financial records." actions={<Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => setRevision(value => value + 1)}><RefreshCw className="size-4" aria-hidden="true" />Refresh</Button>}>
    <div className="flex flex-wrap items-center gap-3">
      <DropdownSelect label="Related record type" value={kind} options={(data?.groups ?? [kind]).map(value => ({ value, label: labels[value] }))} onValueChange={value => choose(value as ContactRelatedKind)} disabled={loading || !data?.groups.length} />
      {sourceId && <Button type="button" variant="ghost" onClick={() => { setSourceId(""); setPagination({ pageIndex: 0, pageSize: 10 }) }}><ArrowLeft className="size-4" aria-hidden="true" />Back to sources</Button>}
      {(data?.sourceTitle || data?.mode === "sources") && <span className="min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">
        {data.sourceTitle || (kind === "receipts" ? "Choose a payment to view its issued receipts." : "Choose an order to view its issued documents.")}
      </span>}
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {!loading && data?.groups.length === 0 ? <p className="text-sm text-muted-foreground">No related record sections are available with your current access.</p> : <>
      <DataTable key={`${kind}:${sourceId}`} table={table} loading={loading} emptyMessage="No accessible related records found."
        responsive={{
          label: labels[kind], rowLabel: row => row.title, stackedFields: "rows",
          widths: { compact: 680, full: 1024 },
          columns: {
            title: { placement: "title" }, status: { placement: "badge" },
            context: { placement: "detail" }, createdAt: { placement: "detail" },
          },
        }} />
      {sourceId ? <Pagination resolved={!error && !!data} page={pagination.pageIndex + 1} pageSize={10} total={data?.total ?? 0} totalPages={data?.totalPages} loading={loading} onPageChange={page => setPagination({ pageIndex: page - 1, pageSize: 10 })} /> : <TablePagination resolved={!error && !!data} table={table} totalRows={data?.total ?? 0} loading={loading} />}
    </>}
  </Section>
}
