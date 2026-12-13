"use client"

import { barTooltip, chartAxis, chartColors, chartGrid } from "@/components/erp/chart-theme"
import type { ReactNode } from "react"
import Link from "next/link"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { MetricCard, type MetricAccent } from "@/components/erp/metric-card"
import { Button } from "@/components/ui/button"
import { formatDecimalCurrency } from "@/lib/formatting"
import type { AppSettingsPayload } from "@/types/scheduling"
import type { DashboardCount, DashboardValue } from "@/types/dashboard"

export function ViewAll({ href, children }: { href: string; children: ReactNode }) {
  return <Button variant="outline" size="sm" asChild><Link href={href}>{children}</Link></Button>
}
export function Metrics({ items }: { items: { label: string; value: number | string; hint: string; href?: string; accent?: MetricAccent }[] }) {
  return <div className="erp-metric-grid">{items.map(item =>
    <MetricCard key={item.label} label={item.label} hint={item.hint} accent={item.accent} value={
      item.href ? <Link className="underline underline-offset-4" href={item.href}>{item.value}<span className="sr-only"> {item.label}</span></Link> : item.value
    } />
  )}</div>
}
export function PreviewTable({ columns, rows, empty }: { columns: string[]; rows: { key: string; cells: ReactNode[] }[]; empty: string }) {
  return <div className="overflow-x-auto"><table className="erp-table">
    <thead><tr className="border-b text-muted-foreground">{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map(row => <tr key={row.key} className="border-b last:border-0">{row.cells.map((cell, i) => <td key={i} className="align-top">{cell}</td>)}</tr>) : <tr><td colSpan={columns.length} className="py-6 text-center text-muted-foreground">{empty}</td></tr>}</tbody>
  </table></div>
}
export function CountChart({ rows, noun = "Records" }: { rows: DashboardCount[]; noun?: string }) {
  if (!rows.length) return <p className="py-8 text-center text-sm text-muted-foreground">No matching records.</p>
  return <div className="w-full" style={{ height: Math.max(190, rows.length * 42 + 35) }}>
    <ResponsiveContainer width="100%" height="100%"><BarChart data={rows} layout="vertical" margin={{ left: 0, right: 20 }}>
      <CartesianGrid {...chartGrid} horizontal={false} />
      <XAxis type="number" allowDecimals={false} {...chartAxis} />
      <YAxis type="category" dataKey="label" width={125} {...chartAxis} tickFormatter={v => String(v).length > 19 ? `${String(v).slice(0, 18)}…` : String(v)} />
      <Tooltip {...barTooltip} />
      <Bar dataKey="count" name={noun} fill={chartColors[0]} radius={[0, 4, 4, 0]} maxBarSize={32} isAnimationActive={false} label={{ position: "right", fill: "var(--foreground)", fontSize: 12 }} />
    </BarChart></ResponsiveContainer>
  </div>
}
export const recordLink = (path: string, id: string, title: string) => <Link className="font-medium underline underline-offset-4" href={`${path}/${id}`}>{title}</Link>
export const percent = (value: number | null) => value === null ? "—" : `${value}%`

export type DashboardDisplaySettings = Pick<AppSettingsPayload, "numberFormat" | "currencySymbolPlacement">
export function ValuesTable({ rows, noun, settings }: { rows: DashboardValue[]; noun: string; settings: DashboardDisplaySettings }) {
  return <PreviewTable columns={["Currency", noun, "Value"]} rows={rows.map(row => ({ key: row.currency, cells: [row.currency, row.count, formatDecimalCurrency(row.amount, row.currency, settings)] }))} empty="No values to report." />
}
