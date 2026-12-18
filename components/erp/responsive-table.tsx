"use client"

import { useEffect, useId, useRef, useState } from "react"
import { flexRender, type Cell, type Row, type Table as TableInstance } from "@tanstack/react-table"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { RecordMenu, type RecordMenuAction } from "./record-detail"

type ColumnLayout = {
  /** Detail fields move into the disclosure in both narrow layouts. */
  placement?: "title" | "subtitle" | "badge" | "selection" | "detail" | "action"
  numeric?: boolean
  /** Use a readable label for a column with a custom header. */
  label?: string
  /** Keep an interactive header (e.g. sort) above the mobile list. */
  mobileHeader?: boolean
}

export type ResponsiveTableOptions<T> = {
  label: string
  rowLabel: (record: T) => string
  columns: Record<string, ColumnLayout>
  /** The caller supplies only actions permitted for the current record. */
  actions?: (record: T) => RecordMenuAction[]
  /** Wide values such as amounts with currency codes need the whole line on phones. */
  stackedFields?: "rows" | "grid"
  /** Additional record information available at every width. */
  details?: (record: T) => React.ReactNode
  /** Minimum container widths in CSS pixels. */
  widths?: { compact: number; full: number }
}

type Layout = "full" | "compact" | "stacked"

function useTableLayout({ compact, full } = { compact: 640, full: 960 }) {
  const ref = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<Layout>("full")
  useEffect(() => {
    const node = ref.current
    if (!node || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      if (width > 0) setLayout(width < compact ? "stacked" : width < full ? "compact" : "full")
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [compact, full])
  return { ref, layout }
}

function value<T>(cell: Cell<T, unknown>) {
  return flexRender(cell.column.columnDef.cell, cell.getContext())
}

function Fields<T>({ cells, columns, rows }: { cells: Cell<T, unknown>[]; columns: ResponsiveTableOptions<T>["columns"]; rows?: boolean }) {
  if (!cells.length) return null
  return <dl className={cn("grid gap-2 text-sm", !rows && "grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))]")}>
    {cells.map(cell => {
      const { id, columnDef } = cell.column
      const meta = columnDef.meta as { label?: string } | undefined
      const label = columns[id]?.label ?? meta?.label ?? (typeof columnDef.header === "string" ? columnDef.header : id)
      return <div key={cell.id} className={cn("min-w-0", rows && "flex flex-wrap items-baseline justify-between gap-x-3")}>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className={cn("font-medium", rows ? "ml-auto text-right" : "mt-1", columns[id]?.numeric && "tabular-nums")}>{value(cell)}</dd>
      </div>
    })}
  </dl>
}

type RecordRowProps<T> = {
  row: Row<T>
  layout: Layout
  options: ResponsiveTableOptions<T>
  actions: RecordMenuAction[]
  hasMenu: boolean
  hasDetails: boolean
  expanded: boolean
  onToggle: () => void
}

function RecordRow<T>({ row, layout, options, actions, hasMenu, hasDetails, expanded, onToggle }: RecordRowProps<T>) {
  const detailsId = useId()
  const { columns } = options
  const name = options.rowLabel(row.original)
  const cells = row.getVisibleCells()
  const placement = (cell: Cell<T, unknown>) => columns[cell.column.id]?.placement
  const main = layout === "full" ? cells : cells.filter(cell => placement(cell) !== "detail")
  // Row actions may open a modal sheet. Only the sheet should lock background pointer events.
  const menu = actions.length > 0 && <RecordMenu modal={false} label={`Actions for ${name}`} actions={actions} />
  const toggle = hasDetails && <Button type="button" variant="ghost" size={layout === "stacked" ? "sm" : "icon"}
    aria-expanded={expanded} aria-controls={expanded ? detailsId : undefined}
    aria-label={`${expanded ? "Hide" : "Show"} details for ${name}`} onClick={onToggle}>
    <ChevronDown aria-hidden="true" className={cn(expanded && "rotate-180")} />
    {layout === "stacked" && (expanded ? "Hide details" : "Show details")}
  </Button>
  const fieldRows = layout === "stacked" && options.stackedFields === "rows"
  const details = hasDetails && expanded && <div id={detailsId} className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
    {layout !== "full" && <Fields cells={cells.filter(cell => placement(cell) === "detail")} columns={columns} rows={fieldRows} />}
    {options.details?.(row.original)}
  </div>

  if (layout === "stacked") {
    const group = (key: ColumnLayout["placement"]) => main.filter(cell => placement(cell) === key)
    const render = (key: ColumnLayout["placement"]) => group(key).map(cell => <div key={cell.id}>{value(cell)}</div>)
    return <li className="space-y-3 px-3 py-4 text-sm [overflow-wrap:anywhere]">
      <div className="flex items-start gap-2">
        {render("selection")}
        <div className="@container/record min-w-0 flex-1 wrap-break-word">
          <div className="flex flex-col gap-1.5 @xs/record:flex-row @xs/record:items-start @xs/record:gap-2">
            <div className="min-w-0 @xs/record:flex-1">
              <div className="font-semibold">{render("title")}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{render("subtitle")}</div>
            </div>
            {group("badge").length > 0 && <div className="flex flex-wrap gap-1 @xs/record:max-w-[45%] @xs/record:justify-end">{render("badge")}</div>}
          </div>
        </div>
        {render("action")}
        {menu}
      </div>
      <Fields cells={group(undefined)} columns={columns} rows={fieldRows} />
      {hasDetails && <div className="border-t pt-1">
        {toggle}
        {expanded && <div className="pt-2">{details}</div>}
      </div>}
    </li>
  }

  return <>
    <TableRow>
      {hasDetails && <TableCell className="w-12 px-1">{toggle}</TableCell>}
      {main.map(cell => <TableCell key={cell.id} className={cn(
        "[overflow-wrap:anywhere]", placement(cell) === "badge" && "min-w-24",
        columns[cell.column.id]?.numeric && "text-right tabular-nums whitespace-nowrap",
      )}>
        {value(cell)}
      </TableCell>)}
      {hasMenu && <TableCell className="w-12 px-1.5 text-right">{menu}</TableCell>}
    </TableRow>
    {details && <TableRow className="bg-muted/30">
      <TableCell colSpan={main.length + 1 + Number(hasMenu)}>{details}</TableCell>
    </TableRow>}
  </>
}

/** Opt-in presentation for flat TanStack lists. Never change column visibility or paging on resize. */
export function ResponsiveTable<T>({ table, options, loading, emptyMessage }: {
  table: TableInstance<T>
  options: ResponsiveTableOptions<T>
  loading: boolean
  emptyMessage: string
}) {
  const { ref, layout } = useTableLayout(options.widths)
  // A resize can replace the parent table with a list. Keep disclosures tied to record IDs.
  const [expanded, setExpanded] = useState(() => new Set<string>())
  function toggle(id: string) {
    setExpanded(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const { columns, label } = options
  const headers = table.getHeaderGroups().at(-1)?.headers ?? []
  const hasDetails = !!options.details || (layout !== "full" && headers.some(h => columns[h.column.id]?.placement === "detail"))
  const main = layout === "full" ? headers : headers.filter(h => columns[h.column.id]?.placement !== "detail")
  const controls = main.filter(h => columns[h.column.id]?.placement === "selection" || columns[h.column.id]?.mobileHeader)
  const records = loading ? [] : table.getRowModel().rows.map(row => ({ row, actions: options.actions?.(row.original) ?? [] }))
  const hasMenu = records.some(record => record.actions.length > 0)
  const rows = records.map(record => <RecordRow key={record.row.id} {...record} layout={layout} options={options}
    expanded={expanded.has(record.row.id)} onToggle={() => toggle(record.row.id)} hasMenu={hasMenu} hasDetails={hasDetails} />)
  const empty = <p role="status" className="py-4 text-center text-sm text-muted-foreground">{loading ? "Loading…" : emptyMessage}</p>

  return <div ref={ref} aria-busy={loading} className="erp-card min-w-0 overflow-hidden">
    {layout === "stacked" ? <>
      {!!controls.length && <div className="flex flex-wrap items-center gap-3 border-b bg-muted/30 px-4 py-2">
        {controls.map(h => {
          const column = columns[h.column.id]
          const header = flexRender(h.column.columnDef.header, h.getContext())
          return column.placement === "selection" && column.label
            ? <label key={h.id} className="flex items-center gap-2 text-sm font-medium">{header}{column.label}</label>
            : <div key={h.id}>{header}</div>
        })}
      </div>}
      {rows.length ? <ul aria-label={label} className="divide-y">{rows}</ul> : empty}
    </> : <Table aria-label={label} className={cn(layout === "compact" && "[&_th]:px-2 [&_td]:px-2")}>
      <TableHeader><TableRow>
        {hasDetails && <TableHead scope="col"><span className="sr-only">Details</span></TableHead>}
        {main.map(h => <TableHead key={h.id} scope="col" className={cn(columns[h.column.id]?.numeric && "text-right")}>
          {flexRender(h.column.columnDef.header, h.getContext())}
        </TableHead>)}
        {hasMenu && <TableHead scope="col"><span className="sr-only">Actions</span></TableHead>}
      </TableRow></TableHeader>
      <TableBody>{rows.length ? rows : <TableRow>
        <TableCell colSpan={Math.max(1, main.length + Number(hasDetails))}>{empty}</TableCell>
      </TableRow>}</TableBody>
    </Table>}
  </div>
}
