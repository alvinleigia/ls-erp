import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

const tones = {
  neutral: "border-border bg-muted text-muted-foreground",
  info: "border-blue-500/25 bg-blue-500/10 text-blue-800 dark:text-blue-300",
  engaged: "border-cyan-500/25 bg-cyan-500/10 text-cyan-800 dark:text-cyan-300",
  success: "border-teal-500/25 bg-teal-500/10 text-teal-800 dark:text-teal-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-300",
  danger: "border-rose-500/25 bg-rose-500/10 text-rose-800 dark:text-rose-300",
  secondary: "border-violet-500/25 bg-violet-500/10 text-violet-800 dark:text-violet-300",
}

type Tone = keyof typeof tones

// Match known codes only. Caller-owned text, custom labels and permissions stay intact.
const statusTones = new Map<string, Tone>([
  ...["NEW", "OPEN", "SCHEDULED", "ORDERED", "VALIDATING", "IMPORTING", "READY"].map(code => [code, "info"] as const),
  ["CONTACTED", "engaged"], ["CONFIRMED", "engaged"], ["QUALIFIED", "secondary"],
  ...["ACTIVE", "APPROVED", "COMPLETED", "VERIFIED", "RECEIVED", "IMPORTED", "COMPLETE", "WON", "CONVERTED", "PAID"].map(code => [code, "success"] as const),
  ...["PENDING", "IN_PROGRESS", "DRAFT", "UNDER_REVIEW", "REVIEW_REQUIRED", "CHANGES_REQUIRED", "DUPLICATE", "REVIEW"].map(code => [code, "warning"] as const),
  ...["CANCELED", "CANCELLED", "REJECTED", "REVOKED", "OVERDUE", "EXPIRED", "INVALID", "FAILED", "LOST"].map(code => [code, "danger"] as const),
  ["NO_SHOW", "secondary"],
  ["AVAILABLE", "success"], ["RESERVED", "warning"], ["ALLOCATED", "engaged"], ["SOLD", "secondary"],
])

const chartTone: Record<Tone, string> = {
  info: "var(--chart-1)", success: "var(--chart-2)", secondary: "var(--chart-3)",
  engaged: "var(--chart-6)", warning: "var(--chart-4)", danger: "var(--chart-5)", neutral: "var(--chart-7)",
}

// Calendar events have white text in both themes.
const calendarTone: Record<Tone, string> = {
  info: "var(--color-blue-700)", success: "var(--color-teal-700)", secondary: "var(--color-violet-700)",
  engaged: "var(--color-cyan-800)", warning: "var(--color-amber-800)", danger: "var(--color-rose-700)", neutral: "var(--color-slate-700)",
}

export function statusColor(status: string, surface: "chart" | "calendar" = "chart") {
  const tone = statusTones.get(status) ?? "neutral"
  return surface === "calendar" ? calendarTone[tone] : chartTone[tone]
}

export function StatusBadge({ status, tone = statusTones.get(status ?? "") ?? "neutral", children }: {
  status?: string | null; tone?: Tone; children: ReactNode
}) {
  // Size table columns to whole words. Only split a token if the container itself is narrower.
  return <span data-tone={tone} className={cn("inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-xs font-medium wrap-break-word", tones[tone])}>
    {children}
  </span>
}

export function ArchiveBadge({ archived }: { archived: boolean }) {
  return <StatusBadge status={archived ? "ARCHIVED" : "ACTIVE"}>{archived ? "Archived" : "Active"}</StatusBadge>
}
