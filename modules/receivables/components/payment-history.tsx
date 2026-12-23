"use client"
import { controlLabels, type Control } from "./payment-controls"


import { useState } from "react"
import { History } from "lucide-react"
import { RecordPanel } from "@/components/erp/record-detail"
import { StatusBadge } from "@/components/erp/status-badge"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { SourceDocuments } from "@/platform/documents/source-controls"
import { useBusinessModules } from "@/platform/module-provider"
import { paymentMethodLabel } from "../payment-details"
import { PaymentTable } from "./payment-table"

export type PaymentDetails = { receivedOn: string; method: string; reference: string; bankName: string; transferType: string }
export type Payment = {
  originalNote?: string
  controls?: { kind: Control; actorName: string; createdAt: string; reason: string; accountVersion: number; value: string }[]
  reconciled?: string | null
  documentCount?: number
  replaces?: { original: PaymentDetails; reason: string } | null
  pending?: { id: string; actorName: string; details: PaymentDetails & { closedPeriod: boolean }; reason: string; own: boolean; canReview: boolean } | null
  history?: { kind: string; actorName: string; createdAt: string; reason: string }[]
   id: string; amount: string; receivedOn: string; method: string; reference: string; bankName:string;transferType:string;note: string; status: string; actorName: string; createdAt: string; reversal: { kind: string; reason: string; reference: string; effectiveOn: string; actorName: string } | null }

export function PaymentHistory({ payments, hasHistory, canReverse, canCorrect, canAnnotate, canReconcile, lockedThrough, onControl, onAction, money }: {
  payments: Payment[]
  hasHistory: boolean
  canReverse: boolean
  canCorrect?: boolean
  canAnnotate?: boolean
  canReconcile?: boolean
  lockedThrough?: string | null
  onControl: (kind: Control, payment: Payment) => void
  onAction: (kind: "correct" | "reverse" | "refund", payment: Payment) => void
  money: (amount: string) => string
}) {
  const { formatDateOnly, formatDateTime } = useDateFormatter()
  const canReadReceipts = useBusinessModules().can("paymentDocuments.read")
  const [receiptId, setReceiptId] = useState<string>()
  const receipt = payments.find(payment => payment.id === receiptId)
  const date = (payment: PaymentDetails) => formatDateOnly(payment.receivedOn.slice(0, 10))
  const label = (payment: Payment) => `Payment ${payment.reference || payment.id} · ${date(payment)} · ${money(payment.amount)}`
  const locked = (payment: Payment) => !!lockedThrough && payment.receivedOn.slice(0,10) <= lockedThrough
  return <>
    <PaymentTable rows={payments} rowId={payment => payment.id} emptyMessage={hasHistory ? "No active payments. Select Show historical entries to see earlier payments." : "No payments recorded."}
      responsive={{
        label: "Payment history", rowLabel: label,
        columns: {
          reference: { placement: "title" }, receivedOn: { placement: "subtitle" }, status: { placement: "badge" },
          amount: { numeric: true }, bank: { placement: "detail" },
        },
        actions: payment => [
          ...(canReadReceipts ? [{ label: "Receipt documents", onSelect: () => setReceiptId(payment.id) }] : []),
          ...(canAnnotate && payment.status === "POSTED" ? [{label:controlLabels.NOTE,onSelect:()=>onControl("NOTE",payment)}] : []),
          ...(canReconcile && payment.method !== "CASH" && payment.status === "POSTED" && !payment.pending && !locked(payment) ? [{
            label: payment.reconciled ? controlLabels.UNRECONCILE : controlLabels.RECONCILE,
            onSelect:()=>onControl(payment.reconciled ? "UNRECONCILE" : "RECONCILE",payment),
          }] : []),
          ...(canCorrect && payment.status === "POSTED" && (payment.pending || (!locked(payment) && !payment.reconciled)) ? [{
            label: payment.pending ? "Review correction" : canReverse ? "Correct payment details" : "Request payment correction", onSelect: () => onAction("correct", payment),
          }] : []),
          ...(canReverse && payment.status === "POSTED" && !payment.pending && !payment.reconciled && !locked(payment) ? [
            { label: "Reverse payment", onSelect: () => onAction("reverse", payment) },
            { label: "Record refund", onSelect: () => onAction("refund", payment) },
          ] : []),
        ],
        details: payment => <div className="space-y-1 text-sm">
          <p className="text-muted-foreground">Recorded by {payment.actorName} · {formatDateTime(payment.createdAt)}</p>
          {payment.note && <p className="whitespace-pre-wrap">{payment.note}</p>}
          {payment.reconciled && <p>Bank statement match &middot; {payment.reconciled}</p>}
          {payment.controls?.some(event=>event.kind==="NOTE") && <p>Original note &middot; {payment.originalNote || "None"}</p>}
          {payment.controls?.map(event=><p key={event.accountVersion} className="whitespace-pre-wrap break-words">
            {{NOTE:"Note changed",RECONCILE:"Bank matched",UNRECONCILE:"Match removed"}[event.kind]} &middot; {event.actorName} &middot; {formatDateTime(event.createdAt)} &middot; {event.reason}
            {event.kind!=="UNRECONCILE" && <><br/>{event.value || "Note cleared"}</>}
          </p>)}
          {payment.replaces && <p>Corrected payment. Previous details &middot; {date(payment.replaces.original)} &middot; {paymentMethodLabel(payment.replaces.original.method, payment.replaces.original.transferType)} &middot; {payment.replaces.original.bankName} &middot; {payment.replaces.original.reference}<br />{payment.replaces.reason}</p>}
          {payment.history?.map(event => <p key={event.createdAt}>
            {{ REQUEST: "Correction requested", APPLY: "Details corrected", APPROVE: "Correction approved", REJECT: "Correction rejected", WITHDRAW: "Correction withdrawn" }[event.kind]} &middot; {event.actorName} &middot; {formatDateTime(event.createdAt)} &middot; {event.reason}
          </p>)}
          {payment.reversal && <p>
            {payment.reversal.kind === "REFUND" ? "Full refund recorded" : "Entry corrected"} · {formatDateOnly(payment.reversal.effectiveOn.slice(0, 10))} · {payment.reversal.actorName}
            <br />{payment.reversal.reason}{payment.reversal.reference && ` · ${payment.reversal.reference}`}
          </p>}
        </div>,
      }}
      columns={[
        { id: "receivedOn", header: "Payment date", cell: ({ row }) => date(row.original) },
        { id: "reference", header: "Reference", cell: ({ row: { original: payment } }) => <span className="flex min-w-0 flex-col gap-1">
          <span className="font-medium">{payment.reference || "No reference"}</span>
          {payment.replaces && <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
            <History className="size-3.5 shrink-0" aria-hidden="true" />Correction history
          </span>}
        </span> },
        { id: "method", header: "Method", cell: ({ row }) => paymentMethodLabel(row.original.method, row.original.transferType) },
        { id: "bank", header: "Payer bank", cell: ({ row }) => row.original.bankName || "—" },
        { id: "amount", header: "Amount", cell: ({ row }) => <strong>{money(row.original.amount)}</strong> },
        { id: "status", header: "Status", cell: ({ row: { original: payment } }) => payment.pending ? <StatusBadge tone="warning">Correction pending</StatusBadge> : payment.status === "POSTED"
          ? <StatusBadge tone="success">{payment.reconciled ? "Reconciled" : locked(payment) ? "Posted (locked)" : "Posted"}</StatusBadge>
          : <StatusBadge tone="warning">{payment.reversal ? payment.reversal.kind === "REFUND" ? "Refunded" : "Corrected" : payment.status}</StatusBadge> },
      ]}
    />
    {canReadReceipts && receipt && <RecordPanel title="Receipt documents" description={label(receipt)} onClose={() => setReceiptId(undefined)}>
      <SourceDocuments key={`${receipt.id}-${receipt.status}`} endpoint={`/api/payment-receipts/${receipt.id}/documents`}
        permissionResource="paymentDocuments" title="Payment receipt documents"
        description="Issue a receipt for this recorded payment. A receipt does not collect money or change the balance." />
    </RecordPanel>}
  </>
}
