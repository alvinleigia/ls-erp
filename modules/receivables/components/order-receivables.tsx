"use client"
import { blankPlan, PlanFields, Revisions, validPlan, type RevisionContext, type Plan } from "./revisions"
import { PendingCharges, type ChargeConfirmation, type Estimate } from "./pending-charges"
import type { ReceivablePlan } from "../contracts"
import { categoryLabels, type CategoryBalance, type ReceivableCategory } from "@/types/receivables"
import { CategorySummary, ChargeCategory } from "./categories"
import { SectionTabs } from "@/components/erp/section-tabs"
import { useListState } from "@/components/erp/list-navigation"
import { useCallback, useEffect, useState } from "react"
import { CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { FormField } from "@/components/form-field"
import { Section } from "@/components/erp/section"
import { Pagination } from "@/components/erp/pagination"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { SourceDocuments } from "@/platform/documents/source-controls"
import { useBusinessModules } from "@/platform/module-provider"
import { formatDecimalCurrency } from "@/lib/formatting"
import { paymentMethodLabels as methods,transferTypeLabels,paymentMethodLabel } from '../payment-details'
import { PaymentSchedule, type ScheduleLine as Line, type DateChange } from "./schedule"
type Payment = { id: string; amount: string; receivedOn: string; method: string; reference: string; bankName:string;transferType:string;note: string; status: string; actorName: string; createdAt: string; reversal: { kind: string; reason: string; reference: string; effectiveOn: string; actorName: string } | null }
type Result = { canApproveSchedule:boolean; revisions: RevisionContext | null; estimates: Estimate[]; canManageEstimates: boolean; dateHistory: DateChange[]; canChangeDates: boolean; account: { total: string; version: number } | null; currency: string; status: string; today: string; chargeConfirmations?: ChargeConfirmation[]; canConfirmCharge?: boolean; plan: ReceivablePlan; categoryBalances: CategoryBalance[]; lines: Line[]; paid: string; outstanding: string; overdue: string; items: Payment[]; total: number; page: number; pageSize: number; canOpen: boolean; canRecord: boolean; canReverse: boolean; canReadPayments: boolean }
// Quotation amounts are positive decimal strings with at most four fractional digits.
function scheduleSum(lines: ReceivablePlan["lines"]) {
  const scaled = lines.reduce((sum, { amount }) => {
    const [whole, fraction = ""] = amount.split(".")
    return sum + BigInt(whole + fraction.padEnd(4, "0"))
  }, BigInt(0)).toString().padStart(5, "0")
  return scaled.slice(0, -4) + "." + scaled.slice(-4)
}
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init }), result = await response.json()
  if (!response.ok) throw Error(result.error || "Unable to update receivables.")
  return result
}
export function OrderReceivables({ orderId, renderFollowUps }: { orderId: string; renderFollowUps?: (version: number, expectedOn?: string) => React.ReactNode }) {
  const modules=useBusinessModules(),[receiptPayment,setReceiptPayment]=useState<string>()
  const endpoint = `/api/sales-orders/${orderId}/receivables`, { formatDateOnly, formatDateTime } = useDateFormatter()
  const [data, setData] = useState<Result>(), [page, setPage] = useListState("order-receivables", "page", 1), [error, setError] = useState(""), [busy, setBusy] = useState(false)
  const [action, setAction] = useState<{ kind: "open" | "record" | "reverse"; payment?: Payment; key: string; version: number } | null>(null)
  const [dates, setDates] = useState<string[]>([]), [amount, setAmount] = useState(""), [effective, setEffective] = useState(""), [method, setMethod] = useState("BANK_TRANSFER"), [reference, setReference] = useState(""), [note, setNote] = useState(""), [reversal, setReversal] = useState("CORRECTION")
  const [bankName,setBankName]=useState(''),[transferType,setTransferType]=useState(''),[allocationMode,setAllocationMode]=useState('automatic'),[allocations,setAllocations]=useState<Record<string,string>>({})
  const [categories, setCategories] = useState<ReceivableCategory[]>([])
  const [provisional, setProvisional] = useState<string[]>([]), [reason, setReason] = useState("")
  const [historical, setHistorical] = useState<Plan>()
  const [notice, setNotice] = useState("")
  const sale = data?.plan.lines.filter(l=>l.category==="CONSIDERATION") ?? []
  const availableCategories = (data?.categoryBalances ?? []).filter(row => row.category !== "UNCLASSIFIED" && row.outstanding !== "0")
  const load = useCallback(async (signal?: AbortSignal) => { setData(await request<Result>(`${endpoint}?page=${page}`, { signal })) }, [endpoint, page])
  useEffect(() => { const c = new AbortController(); load(c.signal).catch(e => { if (!c.signal.aborted) { setData(undefined); setError(e.message) } }); return () => c.abort() }, [load])
  const money = (value: string) => formatDecimalCurrency(value, data?.currency || "INR")
  function open(kind: "open" | "record" | "reverse", payment?: Payment) {
    if (!data) return
    toast.dismiss(endpoint)
    setNotice("")
    setAction({ kind, payment, key: crypto.randomUUID(), version: data.account?.version || 1 }); setDates(data.plan.lines.map(l => l.dueOn || "")); setAmount(""); setEffective(data.today); setReference(""); setNote(""); setMethod("BANK_TRANSFER"); setReversal("CORRECTION"); setError("")
    setHistorical(undefined);setProvisional([]); setReason("")
    setCategories(data.plan.lines.map(line => line.category))
    setBankName('');setTransferType('');setAllocationMode('automatic');setAllocations({})
  }
  async function save() {
    if (!action) return
    setBusy(true); setError("")
    const body = action.kind === "open" ? { categories, ...(historical ? {historical:{...historical,requestKey:action.key}} : {}), ...(provisional.length ? { provisional: { keys: provisional, reason: reason.trim() } } : {}), dueDates: dates.map(d => d || null) } : action.kind === "record" ? { requestKey: action.key, version: action.version, amount, receivedOn: effective, method, reference, note,bankName,transferType,...(allocationMode !== "specific" && allocationMode !== "automatic" ? { allocationCategory: allocationMode } : {}),
      ...(allocationMode==='specific'?{allocations:Object.entries(allocations).filter(([,value])=>value.trim()).map(([lineId,amount])=>({lineId,amount:amount.trim()}))}:{}) } : { requestKey: action.key, version: action.version, kind: reversal, reason: note, effectiveOn: effective, reference }
    try {
      const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      let message: string
      if (action.kind === "record") {
        const saved = await request<Payment>(`${endpoint}/payments`, init)
        message = `Payment recorded · ${money(saved.amount)} · ${paymentMethodLabel(saved.method, saved.transferType)}`
      } else if (action.kind === "open") {
        await request(endpoint, init)
        message = "Receivables schedule confirmed."
      } else {
        await request(`${endpoint}/payments/${action.payment!.id}/reverse`, init)
        message = reversal === "REFUND" ? "Refund recorded." : "Payment correction recorded."
      }
      setAction(null)
      setNotice(message)
      toast.success(message, { id: endpoint })
      // The write has committed. Never offer another save against stale balances.
      try {
        await load()
      } catch {
        setData(undefined)
        setError("Your changes were saved. Select Refresh receivables to reload the balances.")
      }
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <Section title="Receivables" help={(data) && (data.account) && <div><p className="font-medium">Payment allocation</p>Choose specific instalments or charges when recording a payment, or allocate automatically to the earliest due balance first. Blank due dates are excluded from overdue totals.</div>}><div className="space-y-4">
    <p className="text-sm text-muted-foreground">Track amounts owed against the saved order. Record payments received elsewhere; this does not collect money or issue a tax invoice.</p>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => { setError(""); load().catch(e => { setData(undefined); setError(e.message) }) }}>Refresh receivables</Button>{data?.canOpen && <Button onClick={() => open("open")}>Open receivables</Button>}{data?.canRecord && <Button onClick={() => open("record")}>Record payment</Button>}</div>
    {notice && <div role="status" className="flex items-start gap-2 text-sm font-medium">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-800 dark:text-teal-300" aria-hidden="true" />
      {notice}
    </div>}
    {error && !action && <p role="alert" className="text-destructive">{error}</p>}
    {data && <>
      <PendingCharges orderId={orderId} estimates={data.estimates} manageEstimates={data.canManageEstimates} pending={data.plan.pending} confirmations={data.chargeConfirmations} version={data.account?.version} canConfirm={!!data.canConfirmCharge} currency={data.currency} onSaved={load} />
      {!data.account && <p>{data.plan.blocked || (data.status === "CONFIRMED" ? "Receivables have not been opened. Review the schedule and dates before opening." : "Confirm this order to open receivables.")}</p>}
      {data.account && <><dl className="grid grid-cols-2 gap-4 rounded-lg border p-4 lg:grid-cols-4">{[[data.plan.pending?.length ? "Known total" : "Order total", data.account.total], ["Net received", data.paid], ["Outstanding", data.outstanding], ["Overdue", data.overdue]].map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="break-words text-lg font-semibold">{money(value)}</dd></div>)}</dl>
        <CategorySummary balances={data.categoryBalances ?? []} money={money} />
        {data.status === "CANCELLED" && <p>Order cancelled. The schedule and payment history are retained; no balance is due.</p>}<SectionTabs scope={`order-receivables-${orderId}`} keepMounted tabs={[{value:'overview',label:'Schedule',content:<>{data.revisions && <Revisions key={data.account.version} context={data.revisions} canApprove={data.canApproveSchedule} editable={data.canChangeDates} version={data.account.version} lines={data.lines} money={money} endpoint={endpoint} today={data.today} currency={data.currency} onSaved={load}/>}<PaymentSchedule key={orderId} endpoint={endpoint} lines={data.lines} version={data.account.version} history={data.dateHistory ?? []} canChange={data.canChangeDates} money={money} cancelled={data.status === "CANCELLED"} onSaved={load} /></>},...(data.canReadPayments?[{value:'payments',label:'Payment history',content:<>{data.canReadPayments && <div className="space-y-3"><h3 className="font-medium">Payment history</h3>{!data.items.length && <p>No payments recorded.</p>}{data.items.map(p => <article key={p.id} className="space-y-2 rounded-lg border p-4" aria-label={`Payment ${p.reference || p.id}`}><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 break-words"><p className="font-medium">{money(p.amount)} · {paymentMethodLabel(p.method,p.transferType)}</p><p>{formatDateOnly(p.receivedOn.slice(0, 10))} · {p.reference || "No reference"}</p><p className="text-sm text-muted-foreground">Recorded by {p.actorName} · {formatDateTime(p.createdAt)}</p></div>{p.status === "POSTED" && data.canReverse && <Button variant="outline" onClick={() => open("reverse", p)}>Correct or refund</Button>}</div>{p.note && <p className="whitespace-pre-wrap break-words text-sm">{p.note}</p>}{p.reversal && <p className="break-words text-sm">{p.reversal.kind === "REFUND" ? "Full refund recorded" : "Entry corrected"} · {formatDateOnly(p.reversal.effectiveOn.slice(0, 10))} · {p.reversal.actorName}<br />{p.reversal.reason}{p.reversal.reference && ` · ${p.reversal.reference}`}</p>}{modules.can("paymentDocuments.read")&&<><Button variant="outline" onClick={()=>setReceiptPayment(current=>current===p.id?undefined:p.id)}>{receiptPayment===p.id?"Hide receipt documents":"Receipt documents"}</Button>{receiptPayment===p.id&&<SourceDocuments key={`${p.id}-${p.status}`} endpoint={`/api/payment-receipts/${p.id}/documents`} permissionResource="paymentDocuments" title="Payment receipt documents" description="Issue a receipt for this recorded payment. A receipt does not collect money or change the balance."/>}</>}</article>)}<Pagination {...data} onPageChange={setPage} label="Payments pagination" /></div>}</>}]:[]),...(renderFollowUps?[{value:'followups',label:'Collection follow-ups',content:<>{renderFollowUps?.(data.account.version, data.lines.flatMap(line => line.expectedOn && line.outstanding !== "0" ? [line.expectedOn.slice(0, 10)] : []).sort()[0])}</>}]:[])]}/></>}
    </>}
    <Dialog open={!!action} onOpenChange={value => { if (!value && !busy) { setAction(null); setError("") } }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{action?.kind === "open" ? "Open receivables" : action?.kind === "record" ? "Record payment" : "Correct or refund payment"}</DialogTitle><DialogDescription>{action?.kind === "open" ? "Amounts include approved order amendments and known extra charges. Review categories and dates before confirming. Categories are fixed. Authorised managers can revise outstanding due dates with a reason. Leave unknown dates blank." : action?.kind === "record" ? "Enter a payment already received in the order currency. Partial payments are supported." : "Correct a mistaken entry, or record a full refund already paid externally. The original entry remains in history."}</DialogDescription></DialogHeader>
      {action?.kind === "open" ? <div className="space-y-4">{data?.canApproveSchedule && sale.length>0 && <label className="flex gap-2 text-sm"><input type="checkbox" disabled={busy} checked={!!historical} onChange={e=>{setHistorical(e.target.checked?blankPlan(data.today):undefined);setDates(data.plan.lines.map(l=>l.dueOn||""))}}/>Use verified historical schedule</label>}
      {historical && data && <fieldset className="space-y-3" disabled={busy}>
        <p className="text-sm font-medium">Accepted schedule · retained for comparison</p>
        {sale.map((line,i)=><p className="text-sm" key={i}>{line.label} · {money(line.amount)} · {line.dueOn?formatDateOnly(line.dueOn):"Undated"} {line.conditions}</p>)}
        <PlanFields plan={historical} set={setHistorical} selected={sale} today={data.today} currency={data.currency}/>
        <p className="text-sm">Confirming the schedule activates this verified opening immediately. Check the agreement and all dates first.</p>
      </fieldset>}
      {data?.plan.lines.map((l, i) => historical && l.category==="CONSIDERATION" ? null : <div className="space-y-2 border-b pb-4 last:border-0" key={i}>
        <FormField id={`receivable-due-${i}`} label={`${l.label} · ${money(l.amount)}`}><Input type="date" id={`receivable-due-${i}`} disabled={busy || provisional.includes(l.sourceKey ?? "")} value={dates[i] || ""} onChange={e => setDates(previous => previous.map((d, n) => n === i ? e.target.value : d))} /></FormField>
        {l.category === "CONSIDERATION"
          ? <p className="text-sm text-muted-foreground">{categoryLabels.CONSIDERATION}</p>
          : <ChargeCategory id={`receivable-category-${i}`} disabled={busy} value={categories[i]} onChange={value => setCategories(current => current.map((c, n) => n === i ? value : c))} />}
        {l.conditions && <p className="text-sm text-muted-foreground">{l.conditions}</p>}
        {data.canManageEstimates && l.category === "ADDITIONAL" && l.sourceKey && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" disabled={busy} checked={provisional.includes(l.sourceKey)}
            onChange={e => {
              const key = l.sourceKey!, checked = e.target.checked
              setProvisional(keys => checked ? [...keys, key] : keys.filter(k => k !== key))
              if (checked) setDates(previous => previous.map((d, n) => n === i ? "" : d))
            }} />
          Provisional estimate for {l.label}
        </label>}
      </div>)}
      {provisional.length > 0 && data && <div className="space-y-2 rounded-md border p-3 text-sm">
        <p className="font-medium">Confirmed receivables · {money(scheduleSum(data.plan.lines.filter(l => !provisional.includes(l.sourceKey ?? ""))))}</p>
        <p>Excluded estimates · {money(scheduleSum(data.plan.lines.filter(l => provisional.includes(l.sourceKey ?? ""))))}</p>
        <p>Confirm these extras separately when the amounts are agreed. Until then, they cannot receive payments or appear in payment demands.</p>
        <FormField id="opening-reason" label="Reason for provisional charges"><Textarea id="opening-reason" value={reason} maxLength={1000} disabled={busy} onChange={e => setReason(e.target.value)} /></FormField>
      </div>}
      </div> : <>
        {action?.kind === "record" ? <><FormField id="payment-amount" label={`Amount (${data?.currency})`}><Input id="payment-amount" inputMode="decimal" value={amount} disabled={busy} onChange={e => setAmount(e.target.value)} /></FormField><FormField id="payment-method" label="Payment method"><select id="payment-method" className="erp-field w-full" value={method} disabled={busy} onChange={e => {setMethod(e.target.value);setTransferType('');setBankName('')}}>{Object.entries(methods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormField></> : <><p className="font-medium">Full amount: {action?.payment && money(action.payment.amount)}</p><FormField id="payment-reversal" label="Reversal type"><select id="payment-reversal" className="erp-field w-full" value={reversal} disabled={busy} onChange={e => setReversal(e.target.value)}><option value="CORRECTION">Correct a mistaken entry</option><option value="REFUND">Record a full refund</option></select></FormField></>}
        {action?.kind==='record'&&<div className="space-y-4">
          {(method==='BANK_TRANSFER'||method==='CHEQUE')&&<><FormField id="payment-bank" label="Payer bank / drawn on (optional)"><Input id="payment-bank" maxLength={200} value={bankName} disabled={busy} onChange={e=>setBankName(e.target.value)}/></FormField><FormField id="payment-transfer-type" label="Transfer / instrument type (optional)"><select id="payment-transfer-type" className="erp-field w-full" value={transferType} disabled={busy} onChange={e=>setTransferType(e.target.value)}><option value="">Not specified</option>{Object.entries(transferTypeLabels).filter(([key])=>method==='CHEQUE'?key==='DD':key!=='DD').map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></FormField></>}
          <FormField id="payment-allocation" label="Payment towards"><select id="payment-allocation" className="erp-field w-full" disabled={busy} value={allocationMode} onChange={e=>setAllocationMode(e.target.value)}><option value="automatic">Automatically allocate by due date</option>
            {availableCategories.length > 0 && <optgroup label="Allocate only within a category">
              {availableCategories.map(row => <option key={row.category} value={row.category}>{categoryLabels[row.category]} · {money(row.outstanding)}</option>)}
            </optgroup>}
            <option value="specific">Specific instalments or charges</option></select></FormField>
          {allocationMode !== "specific" && <p className="text-sm text-muted-foreground">
            {allocationMode === "automatic"
              ? "Applies to all categories, earliest due first. Select a category above to restrict this payment."
              : "Earliest due first within this category only. Use specific allocations to split across categories."}
          </p>}
          {allocationMode==='specific'&&<fieldset className="space-y-3 rounded-lg border p-3"><legend className="px-1 text-sm font-medium">Allocate the amount received</legend><p className="text-sm text-muted-foreground">Enter amounts against the lines being paid. Leave other lines blank. The allocations must equal the payment amount.</p>{data?.lines.filter(line=>Number(line.outstanding)>0).map(line=><FormField key={line.id} id={`payment-line-${line.id}`} label={`${line.label} - balance ${money(line.outstanding)}${line.category ? ` · ${categoryLabels[line.category]}` : ""}`}><Input id={`payment-line-${line.id}`} inputMode="decimal" disabled={busy} value={allocations[line.id]||''} onChange={e=>setAllocations(previous=>({...previous,[line.id]:e.target.value}))}/></FormField>)}</fieldset>}
        </div>}
        <FormField id="payment-date" label={action?.kind === "record" ? "Payment date" : "Effective date"}><Input id="payment-date" type="date" max={data?.today} value={effective} disabled={busy} onChange={e => setEffective(e.target.value)} /></FormField>
        <FormField id="payment-reference" label={action?.kind === "record" ? `Payment reference${method === "CASH" ? " (optional)" : ""}` : reversal === "CORRECTION" ? "Correction reference (optional)" : "Refund reference"}><Input id="payment-reference" maxLength={120} value={reference} disabled={busy} onChange={e => setReference(e.target.value)} /></FormField>
        <FormField id="payment-note" label={action?.kind === "record" ? "Note (optional)" : "Reason"}><Textarea id="payment-note" maxLength={2000} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></FormField>
      </>}
      {error && <p role="alert" className="text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={busy} onClick={() => { setAction(null); setError("") }}>Go back</Button><Button loading={busy} onClick={save} disabled={action?.kind === "open" ? (!!historical && !validPlan(historical,sale,data!.currency,data!.today)) || provisional.length > 0 && !reason.trim() : (!effective || (action?.kind === "record" ? !amount || (method !== "CASH" && !reference.trim()) : !note.trim() || (reversal === "REFUND" && !reference.trim())))}>{action?.kind === "open" ? "Confirm schedule" : action?.kind === "record" ? "Save payment" : "Confirm reversal"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </div></Section>
}
