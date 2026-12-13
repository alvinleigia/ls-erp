"use client"
import { InfoHelp } from "@/components/erp/info-help"
import { moneyText } from './agreement'
import type { InvoiceTaxAllocation } from './invoice-allocation'
export function InvoiceTaxSummary({value}:{value:InvoiceTaxAllocation}){
 const money=(n:number)=>moneyText(n,value.minorDigits)
 return <div className="space-y-3" role="region" aria-label="Frozen invoice tax allocation"><div className="flex min-w-0 items-center gap-2"><p>Net: {value.currency} {money(value.netMinor)} · Tax: {money(value.taxMinor)} · Gross: {money(value.grossMinor)}</p><InfoHelp title="Tax allocation">Allocated from the accepted agreement and actual remaining component balances. Current tax-master values are not used.</InfoHelp></div><div className="overflow-x-auto"><table className="erp-table"><caption className="sr-only">Allocated net and tax components by accepted line</caption><thead><tr><th>Line</th><th>Net</th><th>Tax components</th><th>Gross</th></tr></thead><tbody>{value.lines.map(l=><tr className="border-t" key={l.key}><td>{Number(l.key)+1}</td><td>{money(l.netMinor)}</td><td>{l.components.map(c=>`${c.code}: ${money(c.amountMinor)}`).join('; ')||'No charged components'}</td><td>{money(l.grossMinor)}</td></tr>)}</tbody></table></div></div>
}
