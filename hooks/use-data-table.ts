"use client"

import { useReactTable, type RowData, type Table, type TableOptions } from "@tanstack/react-table"

// TanStack v8 updates a single table instance in place. Keep the underlying
// instance and its state, but give memoized consumers a new view each render
// so a changed row model cannot be hidden behind the same object identity.
export function useDataTable<T extends RowData>(options: TableOptions<T>): Table<T> {
  "use no memo"
  // eslint-disable-next-line react-hooks/incompatible-library -- isolate the mutable v8 API here
  const table = useReactTable(options)
  return { ...table }
}
