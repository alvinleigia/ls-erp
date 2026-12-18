"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import type { RecordAccess } from "@/platform/access/record-actions"
import type { createSalesOrderService } from "../service"
import { AmendmentDialog } from "./amendment"
import { orderRequest } from "./request"

type Review = Awaited<ReturnType<ReturnType<typeof createSalesOrderService>["reviewDate"]>>
export type DateEvent = Omit<NonNullable<Review["pending"]>, "createdAt"> & { createdAt: string }
const labels: Record<string, string> = {
  REQUEST: "Correction requested", APPLY: "Date corrected", APPROVE: "Correction approved",
  REJECT: "Correction declined", WITHDRAW: "Request withdrawn",
}

export function DateCorrectionHistory({ events }: { events: DateEvent[] }) {
  const { formatDateOnly, formatDateTime } = useDateFormatter()
  if (!events.length) return null
  return <div className="mb-5 space-y-3">
    <h3 className="font-medium">Order date corrections</h3>
    <ol className="space-y-2">{events.map(event => <li key={event.id} className="rounded-lg border p-4 text-sm">
      <p className="font-medium">{labels[event.kind]} · {formatDateOnly(event.oldDate)} → {formatDateOnly(event.newDate)}</p>
      <p className="text-muted-foreground">{event.actorName} · {formatDateTime(event.createdAt)}</p>
      <p className="mt-2 whitespace-pre-wrap break-words">{event.reason}</p>
    </li>)}</ol>
    <h3 className="font-medium">Order status</h3>
  </div>
}

export function OrderActions({ id, access, reload, amendable }: { amendable: boolean; id: string; access: RecordAccess; reload: () => Promise<void> }) {
  const { formatDateOnly } = useDateFormatter()
  const [amending, setAmending] = useState(false)
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const [view, setView] = useState<Review>(), [reason, setReason] = useState(""), [date, setDate] = useState("")
  const [error, setError] = useState(""), [notice, setNotice] = useState("")
  const url = "/api/sales-orders/" + id + "/date-corrections"
  const pending = view?.pending
  const withdraw = pending?.own && view?.canEdit
  const decide = pending && !pending.own && view?.canApprove
  const submit = !pending && view?.canEdit
  const dates = access.permissions["salesOrders.edit"] || access.permissions["salesOrders.approve"]
  const amendments = amendable && access.permissions["salesOrders.confirm"] && (dates || access.permissions["salesOrders.request"])
  if (!dates && !amendments) return null

  async function review() {
    setOpen(true); setBusy(true); setError(""); setNotice(""); setView(undefined); setReason(""); setDate("")
    try { setView(await orderRequest<Review>(url)) }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  async function save(action: "SUBMIT" | "APPROVE" | "REJECT" | "WITHDRAW") {
    if (!view || busy) return
    setBusy(true); setError("")
    try {
      const result = await orderRequest<{kind: string}>(url, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, version: view.version, impactHash: view.impactHash, requestKey: crypto.randomUUID(),
          newDate: pending?.newDate ?? date, proposalId: pending?.id, reason }),
      })
      setView(undefined)
      setNotice(labels[result.kind] + ".")
      await reload()
      setOpen(false)
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  return <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="outline">Actions <ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {dates && <DropdownMenuItem onSelect={review}>
          {access.permissions["salesOrders.edit"] ? "Correct order date" : "Review order date"}
        </DropdownMenuItem>}
        {amendments && <DropdownMenuItem onSelect={() => { setNotice(""); setAmending(true) }}>
          Amend applicants and charges
        </DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
    {amending && <AmendmentDialog id={id} reload={reload} close={() => setAmending(false)} notify={setNotice} />}
    {notice && <span role="status" className="text-sm">{notice}</span>}
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value) }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader><DialogTitle>{pending || !access.permissions["salesOrders.edit"] ? "Review order date" : "Correct order date"}</DialogTitle>
          <DialogDescription>Only correct a data entry error. Check the original agreement first.</DialogDescription>
        </DialogHeader>
        {!view && busy && <p role="status">Loading…</p>}
        {view && <div className="min-w-0 space-y-4 text-sm">
          <div className="grid grid-cols-2 items-center gap-3">
            <div>Current order date<p className="mt-1 font-medium">{formatDateOnly(view.oldDate)}</p></div>
            {pending ? <div>Requested date<p className="mt-1 font-medium">{formatDateOnly(pending.newDate)}</p></div> :
              submit && <div><label htmlFor="corrected-date">New order date</label>
                <Input className="mt-1" id="corrected-date" type="date" min="0001-01-01" max={view.latestAllowed} required
                  disabled={busy} value={date} onChange={e => setDate(e.target.value)} /></div>}
          </div>
          {pending && <div className="break-words rounded-md border p-3"><strong>Requested by {pending.actorName}</strong>
            <p className="whitespace-pre-wrap">{pending.reason}</p></div>}
          {!pending && !submit && <p>No current request to review.</p>}
          <div className="space-y-2 rounded-md bg-muted p-3">
            <h3 className="font-medium">What stays unchanged</h3>
            <p>Order reference, quotation{view.bookingDate && " (booking date " + formatDateOnly(view.bookingDate) + ")"}, amounts and unit assignments ({view.units}).</p>
            <p>Payments{view.payments !== null && " (" + view.payments + ")"}, invoices{view.invoices !== null && " (" + view.invoices + ")"} and issued PDFs stay as recorded.</p>
            {view.schedule && <p>Instalment due dates stay on the existing schedule. Review them separately in Receivables.</p>}
            {(view.documents > 0 || view.receipts > 0) && <p>Review existing documents separately if a replacement is needed.</p>}
          </div>
          {view.latestAllowed < view.today && <p>The earliest invoice limits the order date to {formatDateOnly(view.latestAllowed)} or earlier.</p>}
          {view.firstPayment && (pending?.newDate || date) > view.firstPayment && <p>A payment on {formatDateOnly(view.firstPayment)} predates this order date. Verify whether it was an advance.</p>}
          {view.requiresApproval && <p>A payment or posted invoice requires approval by a different authorised user.</p>}
          {decide && !view.canApproveImpact && <p>Approval requires access to linked payments and posted invoices.</p>}
          {(submit || decide || withdraw) && <div>
            <label htmlFor="correction-reason" className="font-medium">{pending ? "Decision reason" : "Reason for correction"}</label>
            <Textarea id="correction-reason" className="mt-1" required disabled={busy} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} />
          </div>}
        </div>}
        {error && <div role="alert" className="text-sm text-destructive">{error} <Button variant="outline" disabled={busy} onClick={review}>Review again</Button></div>}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Close</Button>
          {submit && view && <Button disabled={busy || !reason.trim() || !date || date === view.oldDate || date > view.latestAllowed}
            onClick={() => save("SUBMIT")}>{view.requiresApproval ? "Request approval" : "Apply correction"}</Button>}
          {withdraw && <Button disabled={busy || !reason.trim()} onClick={() => save("WITHDRAW")}>Withdraw request</Button>}
          {decide && <><Button variant="outline" disabled={busy || !reason.trim()} onClick={() => save("REJECT")}>Decline</Button>
            <Button disabled={busy || !reason.trim() || !view?.canApproveImpact} onClick={() => save("APPROVE")}>Approve correction</Button></>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>
}
