"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { paymentMethodLabels, transferTypeLabels } from "../payment-details"
import type { Payment, PaymentDetails } from "./payment-history"

export const controlLabels = { NOTE: "Edit internal note", RECONCILE: "Match bank statement", UNRECONCILE: "Remove bank match" }
export type Control = keyof typeof controlLabels
export type ControlAction = { kind: Control; payment: Payment; version: number; key: string }

export function PaymentControlDialog({ action, endpoint, close, saved }: {
  action: ControlAction; endpoint: string; close: () => void; saved: (message: string) => Promise<void>
}) {
  const { payment, kind } = action
  const [value,setValue] = useState(kind === "NOTE" ? payment.note : "")
  const [reason,setReason] = useState("")
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState("")
  async function submit() {
    setBusy(true)
    setError("")
    try {
      const response = await fetch(endpoint + "/payments/" + payment.id + "/controls", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({requestKey:action.key, version:action.version, kind, value, reason}),
      })
      if (!response.ok) throw Error((await response.json()).error || "Unable to save the change.")
      await saved(kind === "NOTE" ? "Internal note updated." : kind === "RECONCILE" ? "Bank match recorded." : "Bank match removed.")
    } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog open onOpenChange={open => {if (!open && !busy) close()}}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>{controlLabels[kind]}</DialogTitle>
        <DialogDescription className="break-words">{payment.reference || "Payment"} &middot; {kind === "NOTE"
          ? "Internal only. Previous notes stay in history."
          : kind === "RECONCILE" ? "Check the date, amount and reference against the statement. Matching blocks corrections, reversals and refunds."
          : "Check the statement before releasing this match."}</DialogDescription>
      </DialogHeader>
      {kind === "NOTE" ? <label className="space-y-2 text-sm">Internal note
        <Textarea disabled={busy} value={value} onChange={e=>setValue(e.target.value)} maxLength={2000}/></label>
        : kind === "RECONCILE" ? <label className="space-y-2 text-sm">Bank statement reference
          <Input disabled={busy} value={value} onChange={e=>setValue(e.target.value)} maxLength={120}/></label>
        : <p className="break-words">{payment.reconciled}</p>}
      <label className="space-y-2 text-sm">Reason
        <Textarea disabled={busy} value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000}/></label>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <DialogFooter><Button variant="outline" disabled={busy} onClick={close}>Go back</Button>
        <Button disabled={busy || !reason.trim() || (kind === "NOTE" ? value.trim() === payment.note : kind === "RECONCILE" && !value.trim())}
          onClick={submit}>{kind === "NOTE" ? "Save note" : controlLabels[kind]}</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}

export function PaymentChanges({ original, proposed }: {original: PaymentDetails; proposed: PaymentDetails}) {
  const {formatDateOnly} = useDateFormatter()
  const values = (d:PaymentDetails) => [d.receivedOn ? formatDateOnly(d.receivedOn.slice(0,10)) : "", paymentMethodLabels[d.method], d.bankName.trim(), transferTypeLabels[d.transferType], d.reference.trim()]
  const before = values(original), after = values(proposed)
  const changes = ["Payment date","Method","Bank","Instrument","Reference"].map((label,index) =>
    ({label, previous:before[index], next:after[index]})).filter(row=>row.previous !== row.next)
  if (!changes.length) return null
  return <div className="rounded-lg border p-3 text-sm">
    <table className="w-full table-fixed text-left [overflow-wrap:anywhere]">
      <caption className="sr-only">Payment changes</caption>
      <thead><tr><th>Field</th><th>Original</th><th>Proposed</th></tr></thead>
      <tbody>{changes.map(row=><tr className="border-t align-top" key={row.label}><th className="py-2 font-medium">{row.label}</th>
        <td className="py-2 pr-2 text-muted-foreground">{row.previous || "None"}</td>
        <td className="py-2">{row.next || "None"}</td></tr>)}</tbody>
    </table>
  </div>
}
