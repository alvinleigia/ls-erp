"use client"

import { barTooltip, chartAxis, chartColors as colors, chartGrid, chartTooltip } from "@/components/erp/chart-theme"
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { DonutFrame, DonutKey } from "@/components/erp/donut"
import { Section } from "@/components/erp/section"
import { ChartBar, ChartPie } from "lucide-react"
import type { ReactNode } from "react"

export type ReportChartRow = { label: string; value: number; secondary?: number; color?: string }

// Charts consume already-authorized report responses. Their adjacent numbers
// remain available to keyboard/screen-reader users and when every count is zero.
export function ReportDonut({ title, description, rows }: { title: string; description: string; rows: ReportChartRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  return <Section icon={ChartPie} title={title} description={description}>
    {total > 0 ? <DonutFrame total={total} decorative><ResponsiveContainer width="100%" height="100%"><PieChart accessibilityLayer={false}>
      <Pie data={rows} dataKey="value" nameKey="label" innerRadius="57%" outerRadius="86%" paddingAngle={2} isAnimationActive={false}>
        {rows.map((row, i) => <Cell key={`${i}:${row.label}`} fill={row.color ?? colors[i % colors.length]} stroke="var(--card)" />)}
      </Pie><Tooltip {...chartTooltip} />
    </PieChart></ResponsiveContainer></DonutFrame> : <p className="py-8 text-center text-sm text-muted-foreground">No matching records for this chart.</p>}
    <ul className="space-y-2">{rows.map((row, i) => <DonutKey key={`${i}:${row.label}`} color={row.color ?? colors[i % colors.length]} label={row.label}>
      {row.value.toLocaleString()} <span className="font-normal text-muted-foreground">({total ? (100 * row.value / total).toFixed(1) : "0.0"}%)</span>
    </DonutKey>)}</ul>
  </Section>
}

export function ReportBars({ title, description, context, rows, primary = "Records", secondary }: { title: string; description: string; context?: ReactNode; rows: ReportChartRow[]; primary?: string; secondary?: string }) {
  const hasValues = rows.some(row => row.value > 0 || (row.secondary || 0) > 0)
  return <Section icon={ChartBar} title={title} description={description}>
    {context && <p className="text-sm text-muted-foreground">{context}</p>}
    {hasValues ? <div aria-hidden="true" className="min-w-0" style={{ height: Math.max(220, rows.length * (secondary ? 54 : 36) + 40) }}>
      <ResponsiveContainer width="100%" height="100%"><BarChart accessibilityLayer={false} data={rows} layout="vertical" margin={{ left: 0, right: 24 }}>
        <CartesianGrid {...chartGrid} horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...chartAxis} />
        <YAxis type="category" dataKey="label" width={105} {...chartAxis} tickFormatter={value => String(value).length > 16 ? `${String(value).slice(0, 15)}…` : String(value)} />
        <Tooltip {...barTooltip} />
        <Bar dataKey="value" name={primary} fill={colors[0]} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />
        {secondary && <Bar dataKey="secondary" name={secondary} fill={colors[1]} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />}
      </BarChart></ResponsiveContainer>
    </div> : <p className="py-8 text-center text-sm text-muted-foreground">No matching records for this chart.</p>}
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground"><span><span aria-hidden="true" className="mr-1 inline-block size-2 rounded-sm" style={{ backgroundColor: colors[0] }} />{primary}</span>{secondary && <span><span aria-hidden="true" className="mr-1 inline-block size-2 rounded-sm" style={{ backgroundColor: colors[1] }} />{secondary}</span>}</div>
    <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Chart figures</summary><div className="mt-2 max-w-full overflow-x-auto"><table className="erp-table"><thead><tr><th scope="col">Group</th><th scope="col">{primary}</th>{secondary && <th scope="col">{secondary}</th>}</tr></thead><tbody>{rows.map((row, i) => <tr key={`${i}:${row.label}`} className="border-t"><th scope="row" className="font-normal">{row.label}</th><td>{row.value.toLocaleString()}</td>{secondary && <td>{(row.secondary || 0).toLocaleString()}</td>}</tr>)}</tbody></table></div></details>
  </Section>
}
