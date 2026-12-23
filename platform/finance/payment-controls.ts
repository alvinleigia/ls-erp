import { Prisma, type PaymentControlEvent } from "@prisma/client"
import { z } from "zod"
import { BusinessError } from "@/platform/policy"

export const paymentControlSchema = z.strictObject({
  version: z.number().int().positive(), requestKey: z.uuid(),
  kind: z.enum(["NOTE", "RECONCILE", "UNRECONCILE"]),
  reason: z.string().trim().min(1).max(1000), value: z.string().trim().max(2000),
}).refine(d => d.kind === "NOTE" || (d.kind === "RECONCILE" ? !!d.value && d.value.length <= 120 : !d.value),
  {message: "Enter a statement reference only when reconciling."})

// Events are newest first. Notes are internal and never replace an issued document.
export function currentControls(events: PaymentControlEvent[], originalNote: string) {
  const bank = events.find(e => e.kind !== "NOTE")
  return {
    note: events.find(e => e.kind === "NOTE")?.value ?? originalNote,
    reconciled: bank?.kind === "RECONCILE" ? bank.value : null,
  }
}

export function requireUnmatched(reference: string | null) {
  if (reference) throw new BusinessError(409, "This payment is reconciled. Ask accounts to remove the bank match first.")
}

// Conservative in-product ceilings on recorded cash per INR order. The caller
// classifies the source. This cannot verify receipts outside this order.
export async function checkCash(tx: Prisma.TransactionClient,
  order: {tenantId:string; id:string; currency:string}, property: boolean,
  method: string, amount: Prisma.Decimal, replacing?: string) {
  if (method !== "CASH" || order.currency !== "INR") return
  const limit = property ? 20000 : 200000
  const prior = await tx.orderReceipt.aggregate({
    where: { tenantId: order.tenantId, orderId: order.id, method: "CASH", status: "POSTED", ...(replacing ? {id:{not: replacing}} : {}) },
    _sum: {amount:true},
  })
  if (amount.plus(prior._sum.amount ?? 0).gte(limit))
    throw new BusinessError(409, "Cash on this order reaches the INR " + limit.toLocaleString("en-IN") + " control limit. Refer the original evidence to accounts. Do not split or relabel the payment.")
}
