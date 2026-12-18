import { formatDecimalCurrency } from "@/lib/formatting"
import type { ReceivableCurrencySummary } from "@/types/receivables"

type Totals = Pick<ReceivableCurrencySummary, "currency" | "total" | "paid" | "outstanding" | "overdue">

/** Display the authoritative balances for one currency, even when the list spans pages. */
export function BalanceTotals({ balances, totalLabel = "Known total" }: { balances: Totals; totalLabel?: string }) {
  const { currency, total, paid, outstanding, overdue } = balances
  return <dl className="grid grid-cols-1 @[18rem]:grid-cols-2 @[40rem]:grid-cols-4 gap-1 @[18rem]:gap-3 tabular-nums">
    {[
      [totalLabel, total, ""],
      ["Net received", paid, paid !== "0" ? "text-teal-800 dark:text-teal-300" : ""],
      ["Outstanding", outstanding, ""],
      ["Overdue", overdue, overdue !== "0" ? "text-rose-800 dark:text-rose-300" : ""],
    ].map(([name, value, tone]) => <div key={name} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-1 rounded-lg bg-muted/50 px-2 py-1.5 @[18rem]:block @[18rem]:px-3 @[18rem]:py-2.5">
      <dt className="text-xs text-muted-foreground">{name}</dt>
      <dd className={`ml-auto @[18rem]:mt-1 text-sm font-semibold @3xl:text-base [overflow-wrap:anywhere] ${tone}`}>{formatDecimalCurrency(value, currency)}</dd>
    </div>)}
  </dl>
}
