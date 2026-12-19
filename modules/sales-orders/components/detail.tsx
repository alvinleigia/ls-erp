"use client"
import { startRequest } from "@/lib/start-request"
import { StatusBadge } from "@/components/erp/status-badge"
import { useCallback, useEffect, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/erp/controls"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Section } from "@/components/erp/section"
import { pageClass, Surface } from "@/components/erp/page"
import { AccessRecordTabs } from "@/platform/access/record-tabs"
import type { Requirement } from "@/platform/access/catalog"
import { AccessPageHeader } from "@/platform/access/record-page"
import { withRecordView, useRecordView } from "@/platform/access/record-view"
import type { RecordAccess } from "@/platform/access/record-actions"
import Link from "@/platform/access/link"
import { useTerminology } from "@/platform/terminology/provider"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { formatDecimalCurrency } from "@/lib/formatting"
import { AmendmentHistory, type AmendmentEvent } from "./amendment"
import { OrderActions, DateCorrectionHistory, type DateEvent } from "./date-correction"
import { orderRequest } from "./request"
import { orderStatus, type OrderRow } from "./list"
import type { OrderConfirmationReview } from "../contracts"
import { VerificationCheckpointNotice } from "@/platform/verification/checkpoint-notice"
import type { CheckpointReview } from "@/platform/verification/checkpoint-contracts"
type OrderDetail = OrderRow & { amendments: AmendmentEvent[]; dateHistory: DateEvent[]; dateReviewPending: boolean; recordAccess: RecordAccess; snapshot: unknown; confirmationReview?: OrderConfirmationReview; verificationReview?: CheckpointReview; canConfirm: boolean; canCancel: boolean; history: { version: number; status: string; actorName: string; reason: string; createdAt: string }[] }
export const OrderDetail = withRecordView(OrderDetailBody)
function OrderDetailBody({ id, renderPanels }: { id: string; renderPanels: (snapshot: unknown, version: number) => { value: string; label: string; content: ReactNode; permission?: Requirement }[] }) {
  const { loadAccess, tab, setTab } = useRecordView()!
  const term = useTerminology(), { formatDateTime, formatDateOnly } = useDateFormatter()
  const [row, setRow] = useState<OrderDetail>(), [error, setError] = useState(""), [busy, setBusy] = useState(false), [action, setAction] = useState<"confirm" | "cancel" | null>(null), [reason, setReason] = useState("")
  const load = useCallback(async (signal?: AbortSignal) => { const data = await orderRequest<OrderDetail>(`/api/sales-orders/${id}`, { signal }); if (signal?.aborted) return; loadAccess(data.recordAccess); setRow(data) }, [id, loadAccess])
  useEffect(() => startRequest(signal => {
    load(signal).catch(e => { if (!signal.aborted) setError(e.message) });
  }), [load])
  async function transition() {
    if (!row || !action) return
    setBusy(true); setError("")
    try {
      await orderRequest(`/api/sales-orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, version: row.version, ...(action === "cancel" ? { reason } : {}) }) })
      setAction(null); setReason(""); await load()
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const label = term("salesOrders.order.singular", "sales order")
  return <div className={pageClass}><AccessPageHeader title={row?.title || label} backHref="/sales-orders" badge={row && <StatusBadge status={row.status}>{orderStatus(row.status)}</StatusBadge>} actions={row && <><Button variant="outline" disabled={busy} onClick={() => { setError(""); load().catch(e => setError(e.message)) }}>Refresh</Button>{row.orderedOn && row.reference && row.status !== "CANCELLED" && <OrderActions amendable={row.status === "CONFIRMED"} key={row.id} id={row.id} access={row.recordAccess} reload={load} />}{row.canConfirm && <Button onClick={() => { setError(""); setAction("confirm") }}>Confirm {label}</Button>}{row.canCancel && <Button variant="outline" onClick={() => { setError(""); setAction("cancel") }}>Cancel {label}</Button>}</>} />
    {error && !action && <p role="alert" className="text-destructive">{error}</p>}
    {!row && !error && <p>Loading order...</p>}
    {row && <><Surface><dl aria-label="Order summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{ label: "Reference", value: row.reference || "Not recorded" }, { label: "Customer", value: row.customerName }, { label: term("salesOrders.order.singular", "Order date", "{label} date"), value: formatDateOnly(row.orderedOn) }, { label: "Consideration", value: formatDecimalCurrency(row.consideration, row.currency) }].map(field => <div key={field.label} className="min-w-0"><dt className="text-sm text-muted-foreground">{field.label}</dt><dd className="mt-1 break-words font-medium">{field.value}</dd></div>)}</dl><div className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-sm text-muted-foreground"><Link className="underline" href={`/crm/quotations/${row.quotationId}?revision=${row.revision}`}>Quotation revision {row.revision}</Link><span>Created {formatDateTime(row.createdAt)}</span></div>{row.dateReviewPending && <p role="status" className="text-sm font-medium">Order date correction awaiting review. Open Actions to view the request.</p>}{row.amendments.some(e => e.decision === "PENDING") && <p role="status" className="text-sm font-medium">Amendment awaiting review. Open Actions to review applicants and charges.</p>}<p className="text-sm text-muted-foreground">The original quotation stays on file. Approved amendments appear in History.</p></Surface>
      {row.confirmationReview && <Section title="Confirmation review"><p className="text-sm text-muted-foreground">Current customer requirements, version {row.confirmationReview.configurationVersion}. Checked against this saved revision and checked again when you confirm.</p>{row.confirmationReview.missing.length ? <><p className="mt-3 font-medium">Customer details need correction before confirmation:</p><ul className="mt-2 list-disc space-y-1 pl-5">{row.confirmationReview.missing.slice(0, 8).map((item, index) => <li key={index}>{item.participant}: {item.label}</li>)}</ul>{row.confirmationReview.missing.length > 8 && <p>And {row.confirmationReview.missing.length - 8} more missing fields.</p>}<p className="mt-3 text-sm">Correct the source details, save a new quotation revision, then cancel and replace this draft. Editing the current customer cannot change this saved agreement.</p></> : <p className="mt-3">Customer details meet the current confirmation requirements.</p>}</Section>}
      <VerificationCheckpointNotice review={row.verificationReview} />
      <AccessRecordTabs value={tab} onChange={setTab} tabs={[...renderPanels(row.snapshot, row.version), { value: "history", label: "History", content: <Section title="History"><AmendmentHistory events={row.amendments} /><DateCorrectionHistory events={row.dateHistory} /><ol className="space-y-4">{row.history.map(event => <li key={event.version} className="rounded-lg border p-4"><p className="font-medium">{orderStatus(event.status)} · {event.actorName}</p><p className="text-sm text-muted-foreground">{formatDateTime(event.createdAt)}</p>{event.reason && <p className="mt-2 whitespace-pre-wrap break-words">{event.reason}</p>}</li>)}</ol></Section> }]} /></>}
    <Dialog open={!!action} onOpenChange={open => { if (!open && !busy) { setAction(null); setError("") } }}><DialogContent><DialogHeader><DialogTitle>{action === "confirm" ? `Confirm ${label}?` : `Cancel ${label}?`}</DialogTitle><DialogDescription>{action === "confirm" ? "Confirm that the customer has agreed to these terms. This records the agreement; it does not reserve stock or property, collect payments, or close the opportunity." : "Cancellation is permanent and releases any unit reservations or allocations. The order and its history will be retained. You can create a replacement from a saved quotation."}</DialogDescription></DialogHeader>
      {action === "confirm" && <VerificationCheckpointNotice review={row?.verificationReview} />}
      {action === "cancel" && <div className="space-y-2"><label htmlFor="order-cancel-reason" className="text-sm font-medium">Cancellation reason</label><Textarea id="order-cancel-reason" maxLength={2000} required value={reason} disabled={busy} onChange={e => setReason(e.target.value)} /></div>}
      {error && <p role="alert" className="text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={busy} onClick={() => { setAction(null); setError("") }}>Go back</Button><Button variant={action === "cancel" ? "destructive" : "default"} loading={busy} disabled={action === "cancel" && !reason.trim()} onClick={transition}>{action === "confirm" ? "Confirm agreement" : "Cancel order"}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
