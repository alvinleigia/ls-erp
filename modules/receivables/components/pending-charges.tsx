"use client"

import { ChargeCategory } from "./categories"
import { categoryLabels, type ReceivableCategory } from "@/types/receivables"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { FormField } from "@/components/form-field"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { formatDecimalCurrency } from "@/lib/formatting"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import type { PendingReceivableCharge } from "../contracts"

export type Estimate = { sourceKey: string; amount: string; reason: string; accountVersion: number; actorName: string; createdAt: string }
export type ChargeConfirmation = { id: string; sourceKey: string; label: string; amount: string; dueOn: string | null; reason: string; actorName: string; createdAt: string }
export function PendingCharges({ orderId, estimates = [], manageEstimates, pending = [], confirmations = [], version, canConfirm, currency, onSaved }: {
  orderId: string; estimates?: Estimate[]; manageEstimates?: boolean; pending?: PendingReceivableCharge[]; confirmations?: ChargeConfirmation[]; version?: number; canConfirm: boolean; currency: string; onSaved: () => Promise<void>
}) {
  const [revising, setRevising] = useState(false)
  const [category, setCategory] = useState<ReceivableCategory>("ADDITIONAL")
  const [selected, setSelected] = useState<PendingReceivableCharge>(), [amount, setAmount] = useState(""), [dueOn, setDueOn] = useState(""), [reason, setReason] = useState(""), [requestKey, setRequestKey] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("")
  const { formatDateTime, formatDateOnly } = useDateFormatter(), money = (n: string) => formatDecimalCurrency(n, currency)
  if (!pending.length) return null
  const remaining = pending.filter(row => !confirmations.some(c => c.sourceKey === row.sourceKey))
  function begin(charge: PendingReceivableCharge, revise: boolean) {
    setRevising(revise)
    setCategory(charge.provisional?.category ?? "ADDITIONAL")
    setSelected(charge); setAmount(""); setDueOn(""); setReason(""); setRequestKey(crypto.randomUUID()); setError("")
  }
  async function save() {
    if (!selected || !version) return
    setBusy(true); setError("")
    try {
      const body = { sourceKey: selected.sourceKey, requestKey, version, amount: amount.trim(), reason: reason.trim() }
      const response = await fetch(`/api/sales-orders/${orderId}/receivables/${revising ? "estimates" : "charges"}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(revising ? body : { ...body, category, dueOn: dueOn || null }),
      })
      const result = await response.json()
      if (!response.ok) throw Error(result.error || "Unable to confirm this charge.")
      await onSaved(); setSelected(undefined)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <details key={version ? "opened" : "preview"} open={!version} className="space-y-3 text-sm" aria-label="Unpriced extras">
    <summary className="cursor-pointer py-2 font-medium">Charges to be confirmed{remaining.length ? ` (${remaining.length})` : " — all confirmed"}</summary>
    {remaining.length > 0 && <p className="text-sm text-muted-foreground">These extras are excluded from the known total and outstanding balance until confirmed. Known instalments can still be collected.</p>}
    {pending.map(charge => {
      const saved = confirmations.find(row => row.sourceKey === charge.sourceKey)
      const history = estimates.filter(e => e.sourceKey === charge.sourceKey)
      const estimate = charge.provisional
      const current = history[0]?.amount ?? estimate?.quoted
      return <div key={charge.sourceKey} className="flex flex-wrap items-start justify-between gap-3 border-t pt-3">
        <div className="min-w-0 break-words"><p className="font-medium">{charge.label}</p>
        {estimate && current && <div className="space-y-1 text-sm">
          <p>{categoryLabels[estimate.category]} · {saved ? "Last estimate" : "Provisional estimate"} · {money(current)}</p>
          <details><summary className="cursor-pointer">Estimate history</summary>
            <p className="mt-1">Quoted · {money(estimate.quoted)} · {estimate.reason}</p>
            {history.map(e => <div key={e.accountVersion} className="mt-2 border-t pt-2">
              <p>{money(e.amount)} · {e.actorName} · {formatDateTime(e.createdAt)}</p><p>{e.reason}</p>
            </div>)}
          </details>
        </div>}
        {saved ? <><p>{money(saved.amount)}{saved.amount && Number(saved.amount) === 0 ? " — no charge due" : ""}{saved.dueOn ? ` · Original due date ${formatDateOnly(saved.dueOn.slice(0, 10))}` : ""}</p><p className="text-sm text-muted-foreground">Confirmed by {saved.actorName} · {formatDateTime(saved.createdAt)}</p><p className="whitespace-pre-wrap text-sm">{saved.reason}</p></> : <>{!estimate && <p className="text-sm">Amount to be confirmed</p>}{charge.conditions && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{charge.conditions}</p>}</>}</div>
        {!saved && canConfirm && (!estimate || manageEstimates) && <div className="flex flex-wrap gap-2">
          {estimate && <Button variant="outline" aria-label={`Revise estimate for ${charge.label}`} onClick={() => begin(charge, true)}>Revise estimate</Button>}
          <Button variant="outline" aria-label={`Confirm amount for ${charge.label}`} onClick={() => begin(charge, false)}>Confirm amount</Button>
        </div>}
      </div>
    })}
    {!version && remaining.length > 0 && <p className="text-sm text-muted-foreground">Open receivables for the known amounts before confirming these extras.</p>}
    <Dialog open={!!selected} onOpenChange={open => { if (!open && !busy) setSelected(undefined) }}><DialogContent><DialogHeader><DialogTitle>{revising ? "Revise estimate for" : "Confirm"} {selected?.label}</DialogTitle><DialogDescription>{revising ? "The revised estimate stays outside the amount owed until confirmed." : "This permanently records the agreed extra and adds it to the payment schedule. It does not change the original price or instalments. Enter zero only when no charge is due."}</DialogDescription></DialogHeader>
      <FormField id="charge-confirm-amount" label={`${revising ? "New estimate" : "Confirmed amount"} (${currency})`}><Input id="charge-confirm-amount" inputMode="decimal" disabled={busy} value={amount} onChange={e => setAmount(e.target.value)} /></FormField>
      {selected?.provisional ? <p className="text-sm">Current estimate · {money(estimates.find(row => row.sourceKey === selected.sourceKey)?.amount ?? selected.provisional.quoted)} · {categoryLabels[selected.provisional.category]}</p>
        : <ChargeCategory id="charge-confirm-category" value={category} onChange={setCategory} disabled={busy} />}
      {!revising && <FormField id="charge-confirm-due" label="Due date (optional)"><Input id="charge-confirm-due" type="date" disabled={busy} value={dueOn} onChange={e => setDueOn(e.target.value)} /></FormField>}
      <FormField id="charge-confirm-reason" label={revising ? "Reason for estimate revision" : "Confirmation reason / customer agreement reference"}><Textarea id="charge-confirm-reason" maxLength={revising ? 1000 : 2000} disabled={busy} value={reason} onChange={e => setReason(e.target.value)} /></FormField>
      {error && <p role="alert" className="text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={busy} onClick={() => setSelected(undefined)}>Go back</Button><Button loading={busy} disabled={!amount.trim() || !reason.trim()} onClick={save}>{revising ? "Save estimate" : "Confirm charge"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </details>
}
