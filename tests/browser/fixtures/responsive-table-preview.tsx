"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { getCoreRowModel, getFilteredRowModel, getPaginationRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table"
import { DataTable } from "@/components/data-table"
import { Checkbox } from "@/components/erp/controls"
import { TablePagination } from "@/components/erp/pagination"
import { StatusBadge } from "@/components/erp/status-badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search } from "lucide-react"

// Local-only preview with synthetic rows. No API or financial mutations.
const sample = [
  { id: "01", name: "Booking deposit", due: "06 Feb 2026", amount: 100000, paid: 100000, balance: 0, status: "Paid", reference: "DEMO-0101" },
  { id: "02", name: "Allotment", due: "10 Feb 2026", amount: 400000, paid: 150000, balance: 250000, status: "Overdue", reference: "DEMO-0102" },
  { id: "03", name: "First instalment", due: "15 Mar 2026", amount: 350000, paid: 0, balance: 350000, status: "Overdue", reference: "DEMO-0103" },
  { id: "04", name: "Second instalment", due: "20 Jan 2027", amount: 250000, paid: 0, balance: 250000, status: "Upcoming", reference: "DEMO-0104" },
  { id: "05", name: "Final instalment", due: "15 Mar 2027", amount: 300000, paid: 0, balance: 300000, status: "Upcoming", reference: "DEMO-0105" },
  { id: "06", name: "Documentation", due: "Unscheduled", amount: 35000, paid: 0, balance: 35000, status: "Pending", reference: "DEMO-0106" },
]
type Item = typeof sample[number]
const long = [{ ...sample[0], name: "LongReference".repeat(7), reference: "REFERENCE".repeat(12), amount: 1234567890, paid: 1234567890 }]
const money = new Intl.NumberFormat("en-IN", { currency: "INR", style: "currency", maximumFractionDigits: 0 })
const columns: ColumnDef<Item>[] = [
  { id: "selection", header: ({ table }) => <Checkbox aria-label="Select page" checked={table.getIsAllPageRowsSelected()} onChange={table.getToggleAllPageRowsSelectedHandler()} />,
    cell: ({ row }) => <Checkbox aria-label={`Select ${row.original.name}`} checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} /> },
  { accessorKey: "name", header: "Milestone", cell: ({ row }) => <span className="font-semibold">{row.original.name}</span> },
  { accessorKey: "due", header: "Due date", cell: ({ row }) => <span className="whitespace-nowrap">{row.original.due}</span> },
  { accessorKey: "reference", header: "Reference" },
  { accessorKey: "amount", header: "Scheduled", cell: ({ row }) => money.format(row.original.amount) },
  { accessorKey: "paid", header: "Received", cell: ({ row }) => money.format(row.original.paid) },
  { accessorKey: "balance", header: "Balance", cell: ({ row }) => <strong>{money.format(row.original.balance)}</strong> },
  { accessorKey: "status", header: "Status", cell: ({ row: { original: item } }) =>
    <div className="flex flex-wrap gap-1">
      {item.paid > 0 && item.balance > 0 && <StatusBadge tone="info">Part paid</StatusBadge>}
      <StatusBadge status={item.status.toUpperCase()} tone={item.status === "Upcoming" ? "secondary" : undefined}>{item.status}</StatusBadge>
    </div> },
]

export function ResponsiveTablePreview() {
  const params = useSearchParams()
  const [action, setAction] = useState("")
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack owns mutable state in this isolated preview.
  const table = useReactTable({
    data: params.has("long") ? long : sample, columns, getRowId: item => item.id,
    initialState: { pagination: { pageIndex: 0, pageSize: 5 }, columnVisibility: { selection: params.has("select") } },
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(), getPaginationRowModel: getPaginationRowModel(),
  })
  return <section aria-label="Schedule preview" className="mx-auto min-w-0 max-w-6xl space-y-4">
    <h1 className="text-xl font-semibold">Payment schedule</h1>
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden="true" className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
        <Input className="pl-9" aria-label="Search milestones" placeholder="Search milestones" value={table.getState().globalFilter ?? ""} onChange={e => table.setGlobalFilter(e.target.value)} />
      </div>
      {params.has("controls") && <Button variant="outline" onClick={() => table.getColumn("reference")?.toggleVisibility()}>Toggle reference</Button>}
    </div>
    <DataTable table={table} loading={params.has("loading")} emptyMessage="No matching instalments." responsive={params.has("legacy") ? undefined : {
      label: "Instalments", rowLabel: item => item.name,
      columns: {
        selection: { placement: "selection" }, name: { placement: "title" }, due: { placement: "subtitle" },
        reference: { placement: "detail" }, status: { placement: "badge" },
        amount: { numeric: true }, paid: { numeric: true }, balance: { numeric: true },
      },
      actions: item => item.id === "03" ? [] : [
        { label: "View details", onSelect: () => setAction(item.name) },
        { label: "Manage dates", disabled: !item.balance, onSelect: () => setAction(item.due) },
      ],
    }} />
    {action && <p role="status">{action}</p>}
    <TablePagination table={table} loading={params.has("loading")} totalRows={table.getFilteredRowModel().rows.length} />
  </section>
}
