"use client"
import { useListState } from "@/components/erp/list-navigation"
import * as React from "react"
import Link from "@/platform/access/link"
import { getCoreRowModel, type ColumnDef } from "@tanstack/react-table"
import { useDataTable } from "@/hooks/use-data-table"
import { StatusBadge } from "@/components/erp/status-badge"
import { DataTable } from "@/components/data-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/erp/controls"
import { AccessPageHeader } from "@/platform/access/record-page"
import { Surface, pageClass } from "@/components/erp/page"
import { TablePagination } from "@/components/erp/pagination"
import { formatDecimalCurrency } from "@/lib/formatting"
import type { AppSettingsPayload } from "@/types/scheduling"
import { catalogKindLabels, catalogAvailabilityLabels } from "../labels"
export type CatalogRow = { id: string; displayName?: string; displayCode?: string | null; code: string; name: string; kind: string; price: string | null; currency: string; availability: string; reservationState?: string | null; reservationBlockedReason?: string | null; archived: boolean; version: number }
export function CatalogList({ extensionKey, contextId, newHref = "/catalog/new", embedded = false }: { extensionKey?: string; contextId?: string; newHref?: string; embedded?: boolean }) {
  const [query, setQuery] = useListState("catalog-list", "query", { q: "", archived: "false", availability: "", page: 1, pageSize: 20 })
  const [data, setData] = React.useState<{ items: CatalogRow[]; total: number; canCreate: boolean }>({ items: [], total: 0, canCreate: false })
  const [loading, setLoading] = React.useState(true), [error, setError] = React.useState(""), [revision, setRevision] = React.useState(0)
  const [display, setDisplay] = React.useState<AppSettingsPayload>()
  React.useEffect(() => {
    const controller = new AbortController()
    fetch("/api/settings/display", { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (response.ok) { const data = await response.json(); if (!controller.signal.aborted) setDisplay(data.settings) }
    }).catch(() => {})
    return () => controller.abort()
  }, [])
  const columns = React.useMemo<ColumnDef<CatalogRow>[]>(() => [
    { accessorKey: "code", header: "Code", cell: ({ row }) => <Link className="underline" href={`/catalog/${row.original.id}`}>{row.original.displayCode === undefined ? row.original.code : row.original.displayCode || "—"}</Link> },
    { accessorKey: "name", header: "Name", cell: ({ row }) => <Link className="underline" href={`/catalog/${row.original.id}`}>{row.original.displayName || row.original.name}</Link> }, { accessorKey: "kind", header: "Kind", cell: ({ row }) => catalogKindLabels[row.original.kind] || row.original.kind },
    { accessorKey: "price", header: "Price", cell: ({ row }) => row.original.price === null ? "Price not set" : formatDecimalCurrency(row.original.price, row.original.currency, display) },
    { accessorKey: "availability", header: "Availability", cell: ({ row: { original: item } }) => {
      const state = item.reservationState || item.availability
      const blocked = !item.reservationState && item.reservationBlockedReason
      return <div className="space-y-1">
        <StatusBadge status={state} tone={blocked ? "neutral" : undefined}>{catalogAvailabilityLabels[state] || item.availability}</StatusBadge>
        {blocked && <p className="text-xs text-muted-foreground">Launch not open</p>}
      </div>
    } },
  ], [display])
  const table = useDataTable({ getRowId: row => row.id, data: data.items, columns, getCoreRowModel: getCoreRowModel(), manualPagination: true, rowCount: data.total,
    state: { pagination: { pageIndex: query.page - 1, pageSize: query.pageSize } },
    onPaginationChange: updater => setQuery(previous => { const next = typeof updater === "function" ? updater({ pageIndex: previous.page - 1, pageSize: previous.pageSize }) : updater; return { ...previous, page: next.pageSize !== previous.pageSize ? 1 : next.pageIndex + 1, pageSize: next.pageSize } }),
  })
  React.useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true); setError("")
      try {
        const response = await fetch(`/api/catalog/items?${new URLSearchParams({ ...query, page: String(query.page), pageSize: String(query.pageSize), ...(extensionKey ? { extensionKey } : {}), ...(contextId ? { contextId } : {}) })}`, { signal: controller.signal, cache: "no-store" })
        const result = await response.json(); if (!response.ok) throw Error(result.error || "Unable to load catalog.")
        if (!controller.signal.aborted) setData(result)
      } catch (e) { if (!controller.signal.aborted) { setError((e as Error).message); setData({ items: [], total: 0, canCreate: false }) } }
      finally { if (!controller.signal.aborted) setLoading(false) }
    }, 150)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, revision, extensionKey, contextId])
  const title = embedded ? "Units" : "Sales catalog"
  return <div className={embedded ? "space-y-5" : pageClass}><AccessPageHeader title={title} description="Products and uniquely identified units. Availability is managed explicitly." actions={data.canCreate && <><Button asChild variant="outline"><Link href="/catalog/import">Import items</Link></Button><Button asChild><Link href={newHref}>New item</Link></Button></>} />
    <Surface><div className="flex flex-wrap gap-3"><Input className="min-w-0 flex-1 basis-full placeholder-shown:text-ellipsis sm:basis-48" aria-label="Search catalog" placeholder="Search number, unit code, project or name..." value={query.q} onChange={e => setQuery({ ...query, q: e.target.value, page: 1 })} /><Select aria-label="Catalog status" value={query.archived} onValueChange={archived => setQuery({ ...query, archived, page: 1 })}><option value="false">Active</option><option value="true">Archived</option></Select><Select aria-label="Availability" value={query.availability} onValueChange={availability => setQuery({ ...query, availability, page: 1 })}><option value="">All availability</option><option value="AVAILABLE">Available</option><option value="UNAVAILABLE">Unavailable</option><option value="SOLD">Sold</option><option value="RESERVED">Reserved</option><option value="ALLOCATED">Allocated</option></Select><Button variant="outline" onClick={() => setRevision(v => v + 1)}>Refresh</Button></div>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <DataTable table={table} loading={loading} emptyMessage="No catalog items found."
        responsive={{
          label: title, rowLabel: row => row.displayName || row.name, stackedFields: "rows",
          columns: {
            name: { placement: "title" }, code: { placement: "subtitle" },
            price: { numeric: true }, availability: { placement: "badge" },
          },
        }} />
      <TablePagination table={table} totalRows={data.total} loading={loading} />
    </Surface></div>
}
