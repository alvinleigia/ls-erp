"use client"
import { StatusBadge } from "@/components/erp/status-badge"
import { useListState } from "@/components/erp/list-navigation"
import { useEffect, useMemo, useState } from "react"
import { getCoreRowModel, type ColumnDef } from "@tanstack/react-table"
import { useDataTable } from "@/hooks/use-data-table"
import { startRequest } from "@/lib/start-request"
import { DataTable } from "@/components/data-table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/erp/controls"
import { Surface, pageClass } from "@/components/erp/page"
import { TablePagination } from "@/components/erp/pagination"
import { AccessPageHeader } from "@/platform/access/record-page"
import Link from "@/platform/access/link"
import { useTerminology } from "@/platform/terminology/provider"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { formatDecimalCurrency } from "@/lib/formatting"
import { orderRequest } from "./request"
export type OrderRow = { id: string; reference: string | null; orderedOn: string | null; title: string; customerName: string; currency: string; consideration: string; quotationId: string; revision: number; status: string; version: number; createdAt: string }
export const orderStatus = (status: string) => ({ DRAFT: "Draft", CONFIRMED: "Confirmed", CANCELLED: "Cancelled" })[status] || status
export function SalesOrderList() {
  const term = useTerminology(), { formatDateTime, formatDateOnly } = useDateFormatter()
  const [pagination, setPagination] = useListState("sales-order-list", "pagination", { pageIndex: 0, pageSize: 20 }), [q, setQ] = useListState("sales-order-list", "q", "", { resetPages: true }), [status, setStatus] = useListState("sales-order-list", "status", "", { resetPages: true })
  const [data, setData] = useState<{ items: OrderRow[]; total: number }>({ items: [], total: 0 }), [error, setError] = useState(""), [loading, setLoading] = useState(true), [refresh, setRefresh] = useState(0)
  useEffect(() => startRequest(signal => {
    setLoading(true); setError("")
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ page: String(pagination.pageIndex + 1), pageSize: String(pagination.pageSize), q, ...(status ? { status } : {}) })
      orderRequest<typeof data>(`/api/sales-orders?${query}`, { signal }).then(data => { if (!signal.aborted) setData(data) }).catch(e => { if (!signal.aborted) { setError(e.message); setData({ items: [], total: 0 }) } }).finally(() => { if (!signal.aborted) setLoading(false) })
    }, 150)
    return () => clearTimeout(timer)
  }), [pagination, q, status, refresh])
  const columns = useMemo<ColumnDef<OrderRow>[]>(() => [
    { id: "reference", header: "Reference", cell: ({ row }) => row.original.reference
      ? <span className="whitespace-nowrap">{row.original.reference}</span> : "Not recorded" },
    { id: "title", header: term("salesOrders.order.singular", "Sales order"), cell: ({ row }) => <Link className="font-medium underline" href={`/sales-orders/${row.original.id}`}>{row.original.title}</Link> },
    { accessorKey: "customerName", header: "Customer" },
    { id: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status}>{orderStatus(row.original.status)}</StatusBadge> },
    { id: "amount", header: "Consideration", cell: ({ row }) => formatDecimalCurrency(row.original.consideration, row.original.currency) },
    { accessorKey: "revision", header: "Source revision" },
    { id: "orderedOn", header: term("salesOrders.order.singular", "Order date", "{label} date"), cell: ({ row }) => <span className="whitespace-nowrap">{formatDateOnly(row.original.orderedOn)}</span> },
    { id: "createdAt", header: "Created", cell: ({ row }) => formatDateTime(row.original.createdAt) },
  ], [term, formatDateTime, formatDateOnly])
  const table = useDataTable({ getRowId: row => row.id, data: data.items, columns, state: { pagination }, onPaginationChange: setPagination, manualPagination: true, pageCount: Math.max(1, Math.ceil(data.total / pagination.pageSize)), getCoreRowModel: getCoreRowModel() })
  const title = term("salesOrders.order.plural", "Sales Orders")
  return <div className={pageClass}><AccessPageHeader title={title} description="Create a draft from a saved quotation, review its terms, then confirm the agreement." actions={<Button asChild variant="outline"><Link href="/crm/quotations">Open quotations</Link></Button>} /><Surface>
    <div className="flex flex-wrap gap-3"><Input aria-label="Search orders" placeholder="Search orders or customers..." className="max-w-sm" value={q} onChange={e => { setQ(e.target.value); setPagination(p => ({ ...p, pageIndex: 0 })) }} /><Select aria-label="Order status" value={status} onValueChange={value => { setStatus(value); setPagination(p => ({ ...p, pageIndex: 0 })) }}><option value="">All statuses</option>{["DRAFT", "CONFIRMED", "CANCELLED"].map(s => <option key={s} value={s}>{orderStatus(s)}</option>)}</Select><Button variant="outline" onClick={() => setRefresh(n => n + 1)}>Refresh</Button></div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <DataTable table={table} loading={loading} emptyMessage="No orders found. Open a saved quotation to create one."
      responsive={{
        label: title, rowLabel: row => [row.reference, row.title].filter(Boolean).join(" · "),
        widths: { compact: 700, full: 1040 }, stackedFields: "rows",
        columns: {
          title: { placement: "title" }, customerName: { placement: "subtitle" }, status: { placement: "badge" },
          amount: { numeric: true }, revision: { placement: "detail", numeric: true }, createdAt: { placement: "detail" },
        },
      }} />
    <TablePagination table={table} totalRows={data.total} loading={loading} />
  </Surface></div>
}
