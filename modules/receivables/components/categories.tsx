import { categoryLabels, extraCategories, type CategoryBalance, type ReceivableCategory } from "@/types/receivables"
import { PaymentTable } from "./payment-table"
import { FormField } from "@/components/form-field"

export function ChargeCategory({ id, value, disabled, onChange }: {
  id: string; value: ReceivableCategory; disabled: boolean; onChange: (category: ReceivableCategory) => void
}) {
  return <FormField id={id} label="Charge category">
    <select id={id} className="erp-field w-full" value={value} disabled={disabled}
      onChange={e => onChange(e.target.value as ReceivableCategory)}>
      {extraCategories.map(code => <option key={code} value={code}>{categoryLabels[code]}</option>)}
    </select>
  </FormField>
}

export function CategorySummary({ balances, money }: { balances: CategoryBalance[]; money: (n: string) => string }) {
  if (!balances.some(row => row.category !== "UNCLASSIFIED")) return null
  return <details className="text-sm">
    <summary className="cursor-pointer py-2 font-medium">Balances by category</summary>
    <PaymentTable rows={balances} rowId={row => row.category}
      responsive={{
        label: "Balances by category", rowLabel: row => categoryLabels[row.category],
        columns: { category: { placement: "title" }, amount: { numeric: true }, paid: { numeric: true }, outstanding: { numeric: true } },
      }}
      columns={[
        { id: "category", header: "Category", cell: ({ row }) => categoryLabels[row.original.category] },
        { id: "amount", header: "Known total", cell: ({ row }) => money(row.original.amount) },
        { id: "paid", header: "Net received", cell: ({ row }) => money(row.original.paid) },
        { id: "outstanding", header: "Outstanding", cell: ({ row }) => <strong>{money(row.original.outstanding)}</strong> },
      ]}
    />
  </details>
}
