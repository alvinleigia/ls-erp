import type { DocumentBlock } from "@/platform/documents/contracts"
import { categoryLabels, type CategoryBalance } from "@/types/receivables"

export const categorySection = { key: "category-balances", label: "Balances by category", required: false }

export function categoryBlock(balances: CategoryBalance[], money: (value: string) => string): DocumentBlock {
  return {
    key: categorySection.key, title: categorySection.label,
    table: {
      headings: ["Category", "Known total", "Received", "Outstanding"], widths: [1.6, 1, 1, 1],
      rows: balances.map(row => [categoryLabels[row.category], money(row.amount), money(row.paid), money(row.outstanding)]),
    },
  }
}

export function sampleCategoryBlock(received: string, money: (value: string) => string) {
  return categoryBlock([
    { category: "CONSIDERATION", amount: "5000000", paid: received, outstanding: received === "500000" ? "4500000" : "4800000" },
    { category: "ADDITIONAL", amount: "100000", paid: "0", outstanding: "100000" },
  ], money)
}
