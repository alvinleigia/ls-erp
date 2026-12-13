export const chartColors = [
  "var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)",
  "var(--chart-5)", "var(--chart-6)", "var(--chart-7)",
]

export const chartAxis = { stroke: "var(--muted-foreground)", fontSize: 12, axisLine: false, tickLine: false, tickMargin: 8 }
export const chartGrid = { stroke: "var(--border)", strokeDasharray: "3 3" }
export const chartTooltip = {
  contentStyle: {
    backgroundColor: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    boxShadow: "0 4px 12px rgb(0 0 0 / 12%)",
    fontSize: 12,
  },
  labelStyle: { color: "var(--muted-foreground)" },
  itemStyle: { color: "var(--popover-foreground)", fontWeight: 500 },
}
export const barTooltip = { ...chartTooltip, cursor: { fill: "var(--muted)", opacity: 0.5 } }
