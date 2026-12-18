"use client"
import { useListState } from "@/components/erp/list-navigation"
import { RefreshCw, Search, Wallet } from "lucide-react"
import { FormField } from "@/components/form-field"
import { StatusBadge } from "@/components/erp/status-badge"
import { BalanceTotals } from "./balance-totals"
import { AttributionFilters, emptyAttributionFilters } from "@/platform/collaborators/report-controls"
import { attributionQuery, type AttributionFilter } from "@/platform/collaborators/report-validation"
import { useEffect, useMemo, useState } from "react"
import { getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table"
import { DataTable } from "@/components/data-table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/erp/controls"
import { Section } from "@/components/erp/section"
import { Surface, Filters, pageClass } from "@/components/erp/page"
import { TablePagination } from "@/components/erp/pagination"
import { AccessPageHeader } from "@/platform/access/record-page"
import Link from "@/platform/access/link"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { formatDecimalCurrency } from "@/lib/formatting"
import type { ReceivableOverview, ReceivableOverviewRow, ReceivableCurrencySummary } from "@/types/receivables"
import { categoryLabels, receivableCategories } from "@/types/receivables"
const empty: ReceivableOverview = { items: [], summaries: [], currencies: [], today: "", total: 0, page: 1, pageSize: 20, totalPages: 1 }

function CurrencyBalances({ summary }: { summary: ReceivableCurrencySummary }) {
  const { currency, orders } = summary
  return <Section icon={Wallet} title={`${currency} balances`}
    actions={<span className="text-sm text-muted-foreground">{orders} matching {orders === 1 ? "order" : "orders"}</span>}>
    <div className="@container space-y-3">
      <BalanceTotals balances={summary} />
      <details className="border-t pt-3 text-sm">
        <summary className="cursor-pointer font-medium">Outstanding by age</summary>
        <dl className="mt-3 grid grid-cols-1 gap-3 @[18rem]:grid-cols-2 @[32rem]:grid-cols-3 @[60rem]:grid-cols-6">
          {[
            ["Not yet overdue", summary.current], ["1–30 days overdue", summary.days1to30],
            ["31–60 days overdue", summary.days31to60], ["61–90 days overdue", summary.days61to90],
            ["91+ days overdue", summary.days91plus], ["Unscheduled", summary.unscheduled],
          ].map(([label, value]) => <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-medium tabular-nums [overflow-wrap:anywhere]">{formatDecimalCurrency(value, currency)}</dd>
          </div>)}
        </dl>
      </details>
    </div>
  </Section>
}

function DueStatus({ order, today }: { order: ReceivableOverviewRow; today: string }) {
  const { nextDue, pendingCharges, outstanding, overdue } = order
  return <div className="flex flex-wrap gap-1">
    {overdue !== "0" ? <StatusBadge status="OVERDUE">Overdue</StatusBadge>
      : outstanding === "0" ? !pendingCharges && <StatusBadge tone="success">Settled</StatusBadge>
      : !nextDue ? <StatusBadge>Unscheduled</StatusBadge>
      : nextDue === today ? <StatusBadge tone="warning">Due today</StatusBadge>
      : <StatusBadge tone="secondary">Upcoming</StatusBadge>}
    {pendingCharges && <StatusBadge tone="warning">Unconfirmed charges</StatusBadge>}
  </div>
}

export function ReceivableOverviewPage() {
  const [attribution, setAttribution] = useListState<AttributionFilter>("receivable-overview", "attribution", emptyAttributionFilters, { resetPages: true })
  const { formatDateOnly } = useDateFormatter()
  const [pagination, setPagination] = useListState("receivable-overview", "pagination", { pageIndex: 0, pageSize: 20 }), [q, setQ] = useListState("receivable-overview", "q", "", { resetPages: true }), [status, setStatus] = useListState("receivable-overview", "status", "OPEN", { resetPages: true }), [currency, setCurrency] = useListState("receivable-overview", "currency", "", { resetPages: true }), [sort, setSort] = useListState("receivable-overview", "sort", "overdue:desc", { resetPages: true })
  const [category, setCategory] = useListState<keyof typeof categoryLabels | "">("receivable-overview", "category", "", { resetPages: true })
  const [data, setData] = useState(empty), [error, setError] = useState(""), [loading, setLoading] = useState(true), [refresh, setRefresh] = useState(0)
  const attributionParams = new URLSearchParams(attributionQuery(attribution)).toString()
  const choiceParams = new URLSearchParams({ ...attributionQuery(attribution), recordQuery: q, status, ...(category ? { category } : {}), ...(currency ? { currency } : {}) }).toString()
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(""); setData(empty)
    const timer = setTimeout(async () => {
      try {
        const [field, order] = sort.split(":"), query = new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(attributionParams)), q, status, sort: field, order, page: String(pagination.pageIndex + 1), pageSize: String(pagination.pageSize), ...(category ? { category } : {}), ...(currency ? { currency } : {}) })
        const response = await fetch(`/api/receivables?${query}`, { cache: "no-store", signal: controller.signal }), body = await response.json()
        if (!response.ok) throw Error(body.error || "Unable to load receivables.")
        if (!controller.signal.aborted) setData(body)
      } catch (e) { if (!controller.signal.aborted) setError((e as Error).message) } finally { if (!controller.signal.aborted) setLoading(false) }
    }, 150)
    return () => { clearTimeout(timer); controller.abort() }
  }, [pagination, q, status, category, currency, sort, refresh, attributionParams])
  const resetPage = () => setPagination(p => ({ ...p, pageIndex: 0 }))
  const columns = useMemo<ColumnDef<ReceivableOverviewRow>[]>(() => [
    { id: "title", header: "Order / customer", cell: ({ row }) => <>
      <Link className="font-medium underline" href={`/sales-orders/${row.original.orderId}`}>{row.original.title}</Link>
      <div className="mt-0.5 text-xs font-normal text-muted-foreground">{row.original.customerName}</div>
    </> },
    { id: "total", header: "Known total", cell: ({ row }) => formatDecimalCurrency(row.original.total, row.original.currency) },
    { id: "paid", header: "Net received", cell: ({ row }) => formatDecimalCurrency(row.original.paid, row.original.currency) },
    { id: "outstanding", header: "Outstanding", cell: ({ row }) => <strong>{formatDecimalCurrency(row.original.outstanding, row.original.currency)}</strong> },
    { id: "overdue", header: "Overdue", cell: ({ row }) => <span className={row.original.overdue !== "0" ? "font-medium text-rose-800 dark:text-rose-300" : "text-muted-foreground"}>
      {formatDecimalCurrency(row.original.overdue, row.original.currency)}
    </span> },
    { id: "nextDue", header: "Earliest unpaid due date", cell: ({ row }) => row.original.nextDue ? <span className="whitespace-nowrap">{formatDateOnly(row.original.nextDue)}</span> : "—" },
    { id: "status", header: "Status", cell: ({ row }) => <DueStatus order={row.original} today={data.today} /> },
  ], [formatDateOnly, data.today])
  const table = useReactTable({ data: data.items, columns, getRowId: row => row.orderId, state: { pagination },
    onPaginationChange: setPagination, manualPagination: true, pageCount: Math.max(1, Math.ceil(data.total / pagination.pageSize)),
    getCoreRowModel: getCoreRowModel() })
  const filterCount = Object.keys(attributionQuery(attribution)).length + Number(!!category) + Number(!!currency)
  function clearFilters() {
    setAttribution(emptyAttributionFilters)
    setCategory("")
    setCurrency("")
    resetPage()
  }
  return <div className={pageClass}>
    <AccessPageHeader title="Receivables" backHref="/sales-orders"
      description="Open an order to record a payment or review its history. Totals cover all matching confirmed orders with opened schedules you can access. Each currency is shown separately."
      help="Salesperson type refers to the current owner of the linked opportunity. Partner and supervisor filters use the original introduction."
      actions={<>
        {data.today && <span className="text-sm text-muted-foreground">As of {formatDateOnly(data.today)}</span>}
        <Button variant="outline" disabled={loading} onClick={() => setRefresh(n => n + 1)}><RefreshCw />Refresh</Button>
      </>} />
    <Surface className="@container space-y-3">
      <div className="flex flex-wrap items-center gap-2 [&>span]:grow @2xl:[&>span]:grow-0">
        <div className="relative min-w-0 basis-full @2xl:basis-52 @2xl:flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-9" aria-label="Search receivables" placeholder="Search orders or customers..." value={q} onChange={e => { setQ(e.target.value); resetPage() }} />
        </div>
        <Select aria-label="Balance status" value={status} onValueChange={v => { setStatus(v); resetPage() }}>
          <option value="OPEN">{category ? "Outstanding" : "Outstanding or unconfirmed"}</option>
          <option value="OVERDUE">Overdue</option>
          {!category && <option value="PENDING">Unconfirmed charges</option>}
          <option value="SETTLED">Settled</option>
          <option value="ALL">All opened schedules</option>
        </Select>
        <Select aria-label="Sort receivables" value={sort} onValueChange={v => { setSort(v); resetPage() }}>
          <option value="overdue:desc">Highest overdue</option>
          <option value="outstanding:desc">Highest outstanding</option>
          <option value="nextDue:asc">Earliest unpaid due date</option>
          <option value="title:asc">Order name</option>
        </Select>
        <Filters activeCount={filterCount} onReset={clearFilters}>
          <FormField id="receivable-category" label="Receivable category">
            <Select id="receivable-category" className="w-full" value={category} onValueChange={v => {
              setCategory(v as typeof category)
              if (v && status === "PENDING") setStatus("OPEN")
              resetPage()
            }}>
              <option value="">All categories</option>
              {receivableCategories.map(key => <option value={key} key={key}>{categoryLabels[key]}</option>)}
              <option value="UNCLASSIFIED">{categoryLabels.UNCLASSIFIED}</option>
            </Select>
          </FormField>
          <FormField id="receivable-currency" label="Currency">
            <Select id="receivable-currency" className="w-full" value={currency} onValueChange={v => { setCurrency(v); resetPage() }}>
              <option value="">All currencies</option>
              {[...new Set([...data.currencies, ...(currency ? [currency] : [])])].map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
          </FormField>
          <AttributionFilters value={attribution} onChange={value => { setAttribution(value); resetPage() }}
            choicesEndpoint={`/api/receivables/attribution-choices?${choiceParams}`} canFilterOrigin={data.canFilterOrigin ?? false} responsibleLabel="Salesperson type" />
        </Filters>
        {(filterCount > 0 || q || status !== "OPEN" || sort !== "overdue:desc") && <Button variant="ghost" onClick={() => {
          clearFilters()
          setQ("")
          setStatus("OPEN")
          setSort("overdue:desc")
        }}>Reset filters</Button>}
      </div>
      {(currency || category) && <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {currency && <StatusBadge tone="info">{currency}</StatusBadge>}
        {category && <><StatusBadge tone="info">{categoryLabels[category]}</StatusBadge>
          <span>Balances and settlement status cover this category only. Select All categories to include unconfirmed charges.</span></>}
      </div>}
    </Surface>
    {error ? <p role="alert" className="text-destructive">{error}</p> : <>
      {data.summaries.map(summary => <CurrencyBalances key={summary.currency} summary={summary} />)}
      <DataTable table={table} loading={loading}
        emptyMessage="No matching receivables. Open a schedule on a confirmed order, or change the filters."
        responsive={{
          label: "Receivables by order", rowLabel: order => `${order.title} · ${order.customerName}`,
          stackedFields: "rows", widths: { compact: 680, full: 1040 },
          columns: {
            title: { placement: "title" }, status: { placement: "badge" },
            total: { placement: "detail", numeric: true }, paid: { placement: "detail", numeric: true },
            outstanding: { numeric: true }, overdue: { numeric: true },
          },
        }} />
      <TablePagination table={table} totalRows={data.total} loading={loading} />
    </>}
  </div>
}
