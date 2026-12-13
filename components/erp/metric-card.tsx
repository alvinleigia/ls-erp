import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { IconTile } from "./icon-tile"

const accents = {
  blue: "[--metric-accent:var(--chart-1)]",
  teal: "[--metric-accent:var(--chart-2)]",
  violet: "[--metric-accent:var(--chart-3)]",
  amber: "[--metric-accent:var(--chart-4)]",
  rose: "[--metric-accent:var(--chart-5)]",
}
export type MetricAccent = keyof typeof accents

// Whole-card links and buttons keep their original element and event handling.
export function metricCardClass(accent: MetricAccent = "blue", interactive = false) {
  return cn("erp-card erp-metric", accents[accent], interactive && "transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring")
}

type MetricProps = { label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: LucideIcon }

export function MetricContent({ label, value, hint, icon }: MetricProps) {
  return <>
    <div className={cn("flex w-full min-w-0 items-center justify-between gap-2 text-sm font-medium text-muted-foreground", icon && "min-h-10 sm:min-h-8")}>
      {label}
      {icon && <IconTile icon={icon} className="size-7 bg-[color-mix(in_oklab,var(--metric-accent)_12%,transparent)] text-[color:var(--metric-accent)] sm:size-8 dark:text-[color:var(--metric-accent)]" />}
    </div>
    <span className="max-w-full text-xl font-semibold sm:text-2xl tracking-tight tabular-nums">{value}</span>
    {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
  </>
}

export function MetricCard({ accent, ...props }: MetricProps & { accent?: MetricAccent }) {
  return <div className={metricCardClass(accent)}><MetricContent {...props} /></div>
}
