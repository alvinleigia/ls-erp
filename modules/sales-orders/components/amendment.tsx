"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { formatDecimalCurrency } from "@/lib/formatting"
import type { createSalesOrderService } from "../service"
import { orderRequest } from "./request"

type Review = Awaited<ReturnType<ReturnType<typeof createSalesOrderService>["reviewAmendment"]>>
export type AmendmentEvent = Omit<NonNullable<Review["pending"]>, "createdAt"> & { createdAt: string }
const labels: Record<string, string> = {
  REQUEST: "Amendment requested", APPROVE: "Amendment approved", REJECT: "Amendment declined", WITHDRAW: "Amendment withdrawn",
}

function Changes({ event }: { event: Pick<AmendmentEvent, "summary" | "reason" | "evidence" | "actorName"> }) {
  const { summary, reason, evidence, actorName } = event
  const money = (amount: string) => formatDecimalCurrency(amount, summary.currency)
  return <div className="space-y-1 break-words text-sm">
    {summary.applicants.length > 0 && <p>Co-applicants · {summary.applicants.join(", ")}</p>}
    {summary.charges.map(({label, from, to}, i) => <p key={i}>{label} · {money(from)} → {money(to)}</p>)}
    <p className="font-medium">Known extras · {money(summary.previousExtras)} → {money(summary.extras)}</p>
    <p>Consideration unchanged · {money(summary.consideration)}</p>
    <p>Source · {evidence}</p>
    <p className="whitespace-pre-wrap text-muted-foreground">{actorName} · {reason}</p>
  </div>
}

export function AmendmentHistory({ events }: { events: AmendmentEvent[] }) {
  const { formatDateTime } = useDateFormatter()
  if (!events.length) return null
  return <div className="mb-5 space-y-3">
    <h3 className="font-medium">Applicant and charge amendments</h3>
    {events.map(event => <div key={event.id} className="space-y-2 rounded-lg border p-4 text-sm">
      <p className="font-medium">{labels[event.kind]} · {formatDateTime(event.createdAt)}
        {event.decision === "STALE" && " · Superseded"}</p>
      <Changes event={event} />
    </div>)}
  </div>
}

export function AmendmentDialog({ id, reload, close, notify }: {
  id: string; reload: () => Promise<void>; close: () => void; notify: (message: string) => void
}) {
  const url = "/api/sales-orders/" + id + "/amendments"
  const [view, setView] = useState<Review>()
  const [applicants, setApplicants] = useState<string[]>([])
  const [values, setValues] = useState<Record<number, string>>({})
  const [reason, setReason] = useState(""), [evidence, setEvidence] = useState("")
  const [error, setError] = useState(""), [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    orderRequest<Review>(url).then(data => { if (active) setView(data) })
      .catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [url])
  const pending = view?.pending
  const options = view?.canEdit && view.options
  const withdraw = pending?.own && view?.canEdit
  const decide = pending && !pending.own && view?.canApprove
  const charges = Object.entries(values).filter(([,amount]) => amount.trim()).map(([i,amount]) => ({index:Number(i),amount:amount.trim()}))
  const ready = !busy && !!reason.trim()
  async function save(action: "REQUEST" | "WITHDRAW" | "APPROVE" | "REJECT") {
    if (!view || !ready) return
    setBusy(true)
    setError("")
    try {
      await orderRequest(url, { method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ action, requestKey:crypto.randomUUID(), reason, version:view.version, impactHash:view.impactHash,
          ...(pending ? {proposalId:pending.id} : { edits:{ applicants, charges, evidence } }) }) })
      notify(labels[action] + ".")
      close()
      await reload().catch(() => notify(labels[action] + ". Refresh to see the latest order."))
    } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close() }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{pending ? "Review amendment" : "Amend applicants and charges"}</DialogTitle>
        <DialogDescription>A second authorised user must approve. The primary customer, sale price, instalments, unit allocation and previously issued documents stay unchanged.</DialogDescription>
      </DialogHeader>
      {!view && !error && <p role="status">Loading…</p>}
      {pending && <Changes event={pending} />}
      {options && <div className="min-w-0 space-y-4 text-sm">
        <fieldset className="space-y-2"><legend className="font-medium">Applicants</legend>
          <p className="break-words">On this order · {options.existing.join(", ")}</p>
          {!options.applicants.length && <p className="text-muted-foreground">Add co-applicants to the linked opportunity first.</p>}
          {options.applicants.map(p => <label key={p.key} className="flex items-center gap-2">
            <input type="checkbox" checked={applicants.includes(p.key)} disabled={busy} onChange={e =>
              setApplicants(e.target.checked ? [...applicants, p.key] : applicants.filter(k => k !== p.key))} />
            <span className="break-all">Add {p.name}{p.email && " · " + p.email}</span>
          </label>)}
        </fieldset>
        {!!options.charges.length && <fieldset className="space-y-2">
          <legend className="font-medium">Known extras · {formatDecimalCurrency(options.extras,options.currency)}</legend>
          <p className="text-muted-foreground">Enter a fixed amount in {options.currency} to replace an amount or percentage. Leave unchanged charges blank.</p>
          {options.charges.map(c => <label className="grid grid-cols-[1fr_8rem] items-center gap-3 border-t pt-2" key={c.index}>
            <span className="min-w-0 break-words">{c.label} · {formatDecimalCurrency(c.amount, options.currency)}
              {c.kind === "PERCENT" && " (percentage)"}
              {c.due && <span className="block text-xs text-muted-foreground">{c.due}</span>}
            </span>
            <Input aria-label={"New amount for " + c.label} inputMode="decimal" placeholder="Unchanged" disabled={busy}
              value={values[c.index] ?? ""} onChange={e => setValues({...values,[c.index]:e.target.value})} />
          </label>)}
        </fieldset>}
        <label className="block">Source reference
          <Input required maxLength={300} value={evidence} disabled={busy} onChange={e => setEvidence(e.target.value)} />
        </label>
      </div>}
      {view && !options && !pending && <p>No amendment is awaiting review.</p>}
      {(options || withdraw || decide) && <label className="text-sm">Reason
        <Textarea required maxLength={1000} disabled={busy} value={reason} onChange={e => setReason(e.target.value)} />
      </label>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={close}>Close</Button>
        {options && <Button disabled={!ready || !evidence.trim() || !(applicants.length || charges.length)} onClick={() => save("REQUEST")}>Request amendment</Button>}
        {withdraw && <Button disabled={!ready} onClick={() => save("WITHDRAW")}>Withdraw request</Button>}
        {decide && <>
          <Button variant="outline" disabled={!ready} onClick={() => save("REJECT")}>Decline</Button>
          <Button disabled={!ready} onClick={() => save("APPROVE")}>Approve amendment</Button>
        </>}
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
