import { Prisma } from "@prisma/client"
import { receivableCategories, type CategoryBalance } from "@/types/receivables"

type Amount = string | Prisma.Decimal
type Line = { category?: string | null; amount: Amount; paid: Amount }

// Rebuild from the same posted allocations as the order. No second ledger.
// Unknown historical lines stay visible without guessing their purpose.
export function categoryBalances(lines: readonly Line[]): CategoryBalance[] {
  const balances = new Map<CategoryBalance["category"], { amount: Prisma.Decimal; paid: Prisma.Decimal }>()
  for (const line of lines) {
    const category = receivableCategories.find(code => code === line.category) ?? "UNCLASSIFIED"
    const row = balances.get(category) ?? { amount: new Prisma.Decimal(0), paid: new Prisma.Decimal(0) }
    balances.set(category, { amount: row.amount.plus(line.amount), paid: row.paid.plus(line.paid) })
  }
  return Array.from(balances, ([category, row]) => ({
    category, amount: row.amount.toString(), paid: row.paid.toString(), outstanding: row.amount.minus(row.paid).toString(),
  }))
}
