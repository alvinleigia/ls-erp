import { categoryLabels, extraCategories, type CategoryBalance, type ReceivableCategory } from "@/types/receivables"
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
  return <div className="overflow-x-auto">
    <table className="erp-table">
      <caption className="pb-3 text-left font-medium">Balances by category</caption>
      <thead><tr><th>Category</th><th>Known total</th><th>Net received</th><th>Outstanding</th></tr></thead>
      <tbody>{balances.map(row => <tr key={row.category}>
        <td>{categoryLabels[row.category]}</td>
        <td className="whitespace-nowrap">{money(row.amount)}</td>
        <td className="whitespace-nowrap">{money(row.paid)}</td>
        <td className="whitespace-nowrap">{money(row.outstanding)}</td>
      </tr>)}</tbody>
    </table>
  </div>
}
