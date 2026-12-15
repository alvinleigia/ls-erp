// Stable codes for schedule lines. Never infer them from a translated charge name.
export const extraCategories = ["ADDITIONAL", "STATUTORY", "MAINTENANCE", "TAX", "DEPOSIT", "OTHER"] as const
export const receivableCategories = ["CONSIDERATION", ...extraCategories] as const
export type ReceivableCategory = typeof receivableCategories[number]
export const categoryLabels: Record<ReceivableCategory | "UNCLASSIFIED", string> = {
  CONSIDERATION: "Sale consideration", ADDITIONAL: "Additional charges", STATUTORY: "Statutory charges",
  MAINTENANCE: "Maintenance", TAX: "Taxes", DEPOSIT: "Deposits", OTHER: "Other charges",
  UNCLASSIFIED: "Unclassified (previous schedule)",
}
export type CategoryBalance = {
  category: ReceivableCategory | "UNCLASSIFIED"
  amount: string
  paid: string
  outstanding: string
}

export type ReceivableOverviewRow = { orderId: string; title: string; customerName: string; currency: string; total: string; paid: string; outstanding: string; overdue: string; nextDue: string | null; pendingCharges?: boolean }
export type ReceivableCurrencySummary = { currency: string; orders: number; total: string; paid: string; outstanding: string; overdue: string; current: string; unscheduled: string; days1to30: string; days31to60: string; days61to90: string; days91plus: string }
export type ReceivableOverview = { canFilterOrigin?: boolean; items: ReceivableOverviewRow[]; summaries: ReceivableCurrencySummary[]; currencies: string[]; today: string; total: number; page: number; pageSize: number; totalPages: number }
