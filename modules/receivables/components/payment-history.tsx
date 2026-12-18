"use client"

import { useState } from "react"
import { RecordPanel } from "@/components/erp/record-detail"
import { StatusBadge } from "@/components/erp/status-badge"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { SourceDocuments } from "@/platform/documents/source-controls"
import { useBusinessModules } from "@/platform/module-provider"
import { paymentMethodLabel } from "../payment-details"
import { PaymentTable } from "./payment-table"

export type Payment = { id: string; amount: string; receivedOn: string; method: string; reference: string; bankName:string;transferType:string;note: string; status: string; actorName: string; createdAt: string; reversal: { kind: string; reason: string; reference: string; effectiveOn: string; actorName: string } | null }

export function PaymentHistory({ payments, canReverse, onReverse, money }: {
  payments: Payment[]
  canReverse: boolean
  onReverse: (payment: Payment) => void
  money: (amount: string) => string
}) {
  const { formatDateOnly, formatDateTime } = useDateFormatter()
  const canReadReceipts = useBusinessModules().can("paymentDocuments.read")
  const [receiptId, setReceiptId] = useState<string>()
  const receipt = payments.find(payment => payment.id === receiptId)
  const date = (payment: Payment) => formatDateOnly(payment.receivedOn.slice(0, 10))
  const label = (payment: Payment) => `Payment ${payment.reference || payment.id} · ${date(payment)} · ${money(payment.amount)}`
  return <>
    <PaymentTable rows={payments} rowId={payment => payment.id} emptyMessage="No payments recorded."
      responsive={{
        label: "Payment history", rowLabel: label,
        columns: {
          reference: { placement: "title" }, receivedOn: { placement: "subtitle" }, status: { placement: "badge" },
          amount: { numeric: true }, bank: { placement: "detail" },
        },
        actions: payment => [
          ...(canReadReceipts ? [{ label: "Receipt documents", onSelect: () => setReceiptId(payment.id) }] : []),
          ...(canReverse && payment.status === "POSTED" ? [{ label: "Correct or refund", onSelect: () => onReverse(payment) }] : []),
        ],
        details: payment => <div className="space-y-1 text-sm">
          <p className="text-muted-foreground">Recorded by {payment.actorName} · {formatDateTime(payment.createdAt)}</p>
          {payment.note && <p className="whitespace-pre-wrap">{payment.note}</p>}
          {payment.reversal && <p>
            {payment.reversal.kind === "REFUND" ? "Full refund recorded" : "Entry corrected"} · {formatDateOnly(payment.reversal.effectiveOn.slice(0, 10))} · {payment.reversal.actorName}
            <br />{payment.reversal.reason}{payment.reversal.reference && ` · ${payment.reversal.reference}`}
          </p>}
        </div>,
      }}
      columns={[
        { id: "receivedOn", header: "Payment date", cell: ({ row }) => date(row.original) },
        { id: "reference", header: "Reference", cell: ({ row }) => <span className="font-medium">{row.original.reference || "No reference"}</span> },
        { id: "method", header: "Method", cell: ({ row }) => paymentMethodLabel(row.original.method, row.original.transferType) },
        { id: "bank", header: "Payer bank", cell: ({ row }) => row.original.bankName || "—" },
        { id: "amount", header: "Amount", cell: ({ row }) => <strong>{money(row.original.amount)}</strong> },
        { id: "status", header: "Status", cell: ({ row: { original: payment } }) => payment.status === "POSTED"
          ? <StatusBadge tone="success">Posted</StatusBadge>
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
