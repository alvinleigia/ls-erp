"use client"

import { getCoreRowModel, type ColumnDef } from "@tanstack/react-table"
import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table"
import type { ResponsiveTableOptions } from "@/components/erp/responsive-table"

// Schedule and category rows are complete. Payment history is already paged by the server.
export function PaymentTable<T>({ rows, rowId, columns, responsive, emptyMessage }: {
  rows: T[]
  rowId: (row: T) => string
  columns: ColumnDef<T>[]
  responsive: ResponsiveTableOptions<T>
  emptyMessage?: string
}) {
  const table = useDataTable({ data: rows, columns, getRowId: rowId, getCoreRowModel: getCoreRowModel(), manualPagination: true })
  return <DataTable table={table} responsive={{ stackedFields: "rows", ...responsive }} emptyMessage={emptyMessage} />
}
