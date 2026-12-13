import type { ReactNode } from "react"

// The total repeats the visible figures. Leave pointer events to the chart.
export function DonutFrame({ total, children, decorative }: { total: number; children: ReactNode; decorative?: boolean }) {
  const value = total.toLocaleString()
  return <div aria-hidden={decorative} className="relative h-52 min-w-0">
    {children}
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
      <span className="text-xs text-muted-foreground">Total</span>
      <span className="font-semibold tracking-tight tabular-nums" style={{ fontSize: `min(1.5rem, ${140 / value.length}px)` }}>{value}</span>
    </div>
  </div>
}

export function DonutKey({ color, label, children }: { color: string; label: string; children: ReactNode }) {
  return <li className="flex items-start justify-between gap-3 text-sm">
    <span className="flex min-w-0 items-start gap-2 [overflow-wrap:anywhere]">
      <span aria-hidden="true" className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>{" "}
    <span className="shrink-0 font-medium tabular-nums">{children}</span>
  </li>
}
