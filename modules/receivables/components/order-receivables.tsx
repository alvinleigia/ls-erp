"use client"
import { PaymentChanges, PaymentControlDialog, type ControlAction } from "./payment-controls"
import { startRequest } from "@/lib/start-request"
import { blankPlan, PlanFields, Revisions, validPlan, type RevisionContext, type Plan } from "./revisions"
import { PendingCharges, type ChargeConfirmation, type Estimate } from "./pending-charges"
import type { ReceivablePlan } from "../contracts"
import { categoryLabels, type CategoryBalance, type ReceivableCategory } from "@/types/receivables"
import { CategorySummary, ChargeCategory } from "./categories"
import { SectionTabs } from "@/components/erp/section-tabs"
import { useListState } from "@/components/erp/list-navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { CheckCircle2, Wallet, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { FormField } from "@/components/form-field"
import { Section } from "@/components/erp/section"
import { Pagination } from "@/components/erp/pagination"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { BalanceTotals } from "./balance-totals"
import { PaymentHistory, type Payment } from "./payment-history"
import { formatDecimalCurrency } from "@/lib/formatting"
import { needsPaymentReview,paymentMethodLabels as methods,transferTypeLabels,paymentMethodLabel } from '../payment-details'
import { PaymentSchedule, type ScheduleLine as Line, type DateChange } from "./schedule"
type ActionKind = "open" | "record" | "reverse" | "refund" | "correct"
type Result = { paymentView: "active" | "all"; historicalCount: number; lockedThrough?: string | null; property?: boolean; canAnnotate?: boolean; canReconcile?: boolean; canCorrect?: boolean; canApproveSchedule:boolean; revisions: RevisionContext | null; estimates: Estimate[]; canManageEstimates: boolean; dateHistory: DateChange[]; canChangeDates: boolean; account: { total: string; version: number } | null; currency: string; status: string; today: string; chargeConfirmations?: ChargeConfirmation[]; canConfirmCharge?: boolean; plan: ReceivablePlan; categoryBalances: CategoryBalance[]; lines: Line[]; paid: string; outstanding: string; overdue: string; items: Payment[]; total: number; page: number; pageSize: number; canOpen: boolean; canRecord: boolean; canReverse: boolean; canReadPayments: boolean }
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
  const endpoint = `/api/sales-orders/${orderId}/receivables`, { formatDateOnly } = useDateFormatter()
  const [data, setData] = useState<Result>(), [page, setPage] = useListState("order-receivables", "page", 1), [error, setError] = useState(""), [busy, setBusy] = useState(false)
  const [showHistory, setShowHistory] = useListState("order-receivables", "showHistory", false, { resetPages: true })
  const paymentView = showHistory ? "all" : "active"
  const [control,setControl] = useState<ControlAction>()
  const [action, setAction] = useState<{ kind: ActionKind; payment?: Payment; key: string; version: number } | null>(null)
  const [dates, setDates] = useState<string[]>([]), [amount, setAmount] = useState(""), [effective, setEffective] = useState(""), [method, setMethod] = useState("BANK_TRANSFER"), [reference, setReference] = useState(""), [note, setNote] = useState(""), [closedPeriod, setClosedPeriod] = useState(false)
  const [bankName,setBankName]=useState(''),[transferType,setTransferType]=useState(''),[allocationMode,setAllocationMode]=useState('automatic'),[allocations,setAllocations]=useState<Record<string,string>>({})
  const [categories, setCategories] = useState<ReceivableCategory[]>([])
  const [provisional, setProvisional] = useState<string[]>([]), [reason, setReason] = useState("")
  const [historical, setHistorical] = useState<Plan>()
  const [notice, setNotice] = useState("")
  const sale = data?.plan.lines.filter(l=>l.category==="CONSIDERATION") ?? []
  const availableCategories = (data?.categoryBalances ?? []).filter(row => row.category !== "UNCLASSIFIED" && row.outstanding !== "0")
  const latestRead = useRef(0)
  const load = useCallback(async (signal?: AbortSignal) => {
    const read = ++latestRead.current
    const result = await request<Result>(`${endpoint}?page=${page}&payments=${paymentView}`, { signal })
    if (signal?.aborted || read !== latestRead.current) return
    setData(result)
    if (result.page !== page) setPage(result.page)
  }, [endpoint, page, paymentView, setPage])
  useEffect(() => startRequest(signal => {
    load(signal).catch(e => { if (!signal.aborted) { setData(undefined); setError(e.message) } });
  }), [load])
  const money = (value: string) => formatDecimalCurrency(value, data?.currency || "INR")
  function open(kind: ActionKind, payment?: Payment) {
    if (!data) return
    toast.dismiss(endpoint)
    setNotice("")
    setAction({ kind, payment, key: crypto.randomUUID(), version: data.account?.version || 1 }); setDates(data.plan.lines.map(l => l.dueOn || "")); setAmount(""); setEffective(data.today); setReference(""); setNote(""); setMethod("BANK_TRANSFER"); setClosedPeriod(false); setError("")
    setHistorical(undefined);setProvisional([]); setReason("")
    setCategories(data.plan.lines.map(line => line.category))
    setBankName('');setTransferType('');setAllocationMode('automatic');setAllocations({})
    if (kind === "correct" && payment) {
      const values = payment.pending?.details ?? payment
      setEffective(values.receivedOn.slice(0,10)); setMethod(values.method); setBankName(values.bankName)
      setTransferType(values.transferType); setReference(values.reference); setClosedPeriod(!!payment.pending?.details.closedPeriod)
    }
  }
  const reversal = action?.kind === "refund" ? "REFUND" : "CORRECTION"
  const correcting = action?.kind === "correct"
  const payment = action?.payment
  const pending = correcting ? payment?.pending : null
  const original = payment?.receivedOn.slice(0,10) ?? ""
  const requestOnly = correcting && !data?.canReverse
  const review = requestOnly || correcting && needsPaymentReview(original, effective, data?.today ?? "", payment?.documentCount ?? 0, closedPeriod, payment?.method, method)
  const editing = correcting || action?.kind === "record"
  const changed = payment && (effective !== original || method !== payment.method || bankName.trim() !== payment.bankName ||
    transferType !== payment.transferType || reference.trim() !== payment.reference)
  const dateLocked = !!data?.lockedThrough && ((!!effective && effective <= data.lockedThrough) || (!!original && original <= data.lockedThrough))
  const invalid = dateLocked || !effective || effective > (data?.today ?? "") || (editing && method !== "CASH" && !reference.trim()) ||
    (action?.kind === "record" ? !amount : !note.trim() || (correcting ? !changed : effective < original || reversal === "REFUND" && !reference.trim()))
  async function finish(message: string) {
      setAction(null)
      setControl(undefined)
      setNotice(message)
      toast.success(message, { id: endpoint })
      // The write has committed. Never offer another save against stale balances.
      try {
        await load()
      } catch {
        setData(undefined)
        setError("Your changes were saved. Select Refresh receivables to reload the balances.")
      }
  }
  async function save(decision?: "APPROVE" | "REJECT" | "WITHDRAW") {
    if (!action) return
    setBusy(true); setError("")
    const body = correcting ? {
      requestKey: action.key, version: action.version, action: decision ?? "SUBMIT",
      ...(decision ? { proposalId: pending?.id, ...(decision === "REJECT" && {reason:note}) }
        : { reason: note, details: { receivedOn: effective, method, bankName, transferType, reference, closedPeriod } }),
    } : action.kind === "open" ? { categories, ...(historical ? {historical:{...historical,requestKey:action.key}} : {}), ...(provisional.length ? { provisional: { keys: provisional, reason: reason.trim() } } : {}), dueDates: dates.map(d => d || null) } : action.kind === "record" ? { requestKey: action.key, version: action.version, amount, receivedOn: effective, method, reference, note,bankName,transferType,...(allocationMode !== "specific" && allocationMode !== "automatic" ? { allocationCategory: allocationMode } : {}),
      ...(allocationMode==='specific'?{allocations:Object.entries(allocations).filter(([,value])=>value.trim()).map(([lineId,amount])=>({lineId,amount:amount.trim()}))}:{}) } : { requestKey: action.key, version: action.version, kind: reversal, reason: note, effectiveOn: effective, reference }
    try {
      const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      let message: string
      if (correcting) {
        const result = await request<{ kind: string }>(`${endpoint}/payments/${action.payment!.id}/corrections`, init)
        message = result.kind === "REQUEST" ? "Correction requested. The payment stays posted until a different manager approves."
          : result.kind === "WITHDRAW" ? "Correction withdrawn." : result.kind === "REJECT" ? "Correction rejected."
          : "Payment details corrected. Amount and allocations unchanged." + (payment?.documentCount ? " Review the original receipt and issue a new receipt if required." : "")
      } else if (action.kind === "record") {
        const saved = await request<Payment>(`${endpoint}/payments`, init)
        message = `Payment recorded · ${money(saved.amount)} · ${paymentMethodLabel(saved.method, saved.transferType)}`
      } else if (action.kind === "open") {
        await request(endpoint, init)
        message = "Receivables schedule confirmed."
      } else {
        await request(`${endpoint}/payments/${action.payment!.id}/reverse`, init)
        message = reversal === "REFUND" ? "Refund recorded." : "Payment reversed."
      }
      await finish(message)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <Section title="Receivables" icon={Wallet}
    description="Record payments received elsewhere. This does not collect money or issue a tax invoice."
    help={data?.account && <div><p className="font-medium">Payment allocation</p>Choose specific instalments or charges when recording a payment, or allocate automatically to the earliest due balance first. Blank due dates are excluded from overdue totals.</div>}
    actions={<>
      <Button variant="outline" size="icon" title="Refresh receivables" aria-label="Refresh receivables" disabled={busy}
        onClick={() => { setError(""); load().catch(e => { setData(undefined); setError(e.message) }) }}><RefreshCw /></Button>
      {data?.canOpen && <Button onClick={() => open("open")}>Open receivables</Button>}
      {data?.canRecord && <Button onClick={() => open("record")}>Record payment</Button>}
    </>}>
    <div className="@container space-y-4">
    {control && <PaymentControlDialog action={control} endpoint={endpoint} close={()=>setControl(undefined)} saved={finish} />}
    {data?.lockedThrough && <p className="text-sm text-muted-foreground">Accounts locked through {formatDateOnly(data.lockedThrough)}. Earlier payments are read-only except for internal notes.</p>}
    {notice && <div role="status" className="flex items-start gap-2 text-sm font-medium">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-800 dark:text-teal-300" aria-hidden="true" />
      {notice}
    </div>}
    {error && !action && <p role="alert" className="text-destructive">{error}</p>}
    {data && <>
      {!data.account && <p>{data.plan.blocked || (data.status === "CONFIRMED" ? "Receivables have not been opened. Review the schedule and dates before opening." : "Confirm this order to open receivables.")}</p>}
      {data.account && <BalanceTotals balances={{ currency: data.currency, total: data.account.total, paid: data.paid,
        outstanding: data.outstanding, overdue: data.overdue }} totalLabel={data.plan.pending?.length ? "Known total" : "Order total"} />}
      <div className="divide-y empty:hidden">
        {data.account && <CategorySummary balances={data.categoryBalances ?? []} money={money} />}
        <PendingCharges orderId={orderId} estimates={data.estimates} manageEstimates={data.canManageEstimates}
          pending={data.plan.pending} confirmations={data.chargeConfirmations} version={data.account?.version}
          canConfirm={!!data.canConfirmCharge} currency={data.currency} onSaved={load} />
      </div>
      {data.account && <>
        {data.status === "CANCELLED" && <p>Order cancelled. The schedule and payment history are retained. No balance is due.</p>}
        <div className="[&>[data-record-tabs]>[role=tablist]]:flex-wrap [&>[data-record-tabs]>[role=tablist]>button]:px-2">
          <SectionTabs scope={`order-receivables-${orderId}`} keepMounted tabs={[
            { value: "overview", label: "Schedule", content: <>
              {data.revisions && <Revisions key={data.account.version} context={data.revisions} canApprove={data.canApproveSchedule}
                editable={data.canChangeDates} version={data.account.version} lines={data.lines} money={money}
                endpoint={endpoint} today={data.today} currency={data.currency} onSaved={load} />}
              <PaymentSchedule key={orderId} endpoint={endpoint} lines={data.lines} version={data.account.version}
                history={data.dateHistory ?? []} canChange={data.canChangeDates} money={money}
                today={data.today} cancelled={data.status === "CANCELLED"} onSaved={load} />
            </> },
            ...(data.canReadPayments ? [{ value: "payments", label: "Payment history", content: <div className="space-y-3">
              {(data.historicalCount > 0 || showHistory) && <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                {showHistory && <p className="mr-auto text-sm text-muted-foreground">Corrected originals and refunds are excluded from net received.</p>}
                <label className="inline-flex cursor-pointer items-center gap-2 py-1 text-sm font-medium">
                  <input type="checkbox" className="size-4 accent-primary" checked={showHistory} disabled={busy}
                    onChange={event => setShowHistory(event.target.checked)} />
                  Show historical entries ({data.historicalCount})
                </label>
              </div>}
              {data.paymentView !== paymentView ? <p role="status" className="text-sm text-muted-foreground">Loading payments...</p> : <>
              <PaymentHistory payments={data.items} hasHistory={data.historicalCount > 0} canAnnotate={data.canAnnotate} canReconcile={data.canReconcile} lockedThrough={data.lockedThrough}
                onControl={(kind,payment)=>{setError("");setNotice("");setControl({kind,payment,key:crypto.randomUUID(),version:data.account!.version})}} canCorrect={data.canCorrect} canReverse={data.canReverse} onAction={open} money={money} />
              <Pagination {...data} onPageChange={setPage} label="Payments pagination" />
              </>}
            </div> }] : []),
            ...(renderFollowUps ? [{ value: "followups", label: "Collection follow-ups", content: <>
              {renderFollowUps(data.account.version, data.lines.flatMap(line => line.expectedOn && line.outstanding !== "0" ? [line.expectedOn.slice(0, 10)] : []).sort()[0])}
            </> }] : []),
          ]} />
        </div>
      </>}
    </>}
    <Dialog open={!!action} onOpenChange={value => { if (!value && !busy) { setAction(null); setError("") } }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{action?.kind === "open" ? "Open receivables" : action?.kind === "record" ? "Record payment" : correcting ? pending ? "Review correction" : requestOnly ? "Request payment correction" : "Correct payment details" : action?.kind === "refund" ? "Record refund" : "Reverse payment"}</DialogTitle><DialogDescription>{action?.kind === "open" ? "Amounts include approved order amendments and known extra charges. Review categories and dates before confirming. Categories are fixed. Authorised managers can revise outstanding due dates with a reason. Leave unknown dates blank." : action?.kind === "record" ? "Enter a payment already received in the order currency. Partial payments are supported." : correcting ? "The amount and allocations stay the same. The original entry remains in history." : action?.kind === "refund" ? "Record a full refund already paid externally." : "Remove the full payment from the balance. To change just the date, choose Correct payment details instead."}</DialogDescription></DialogHeader>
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
        {payment && <div className="space-y-1 rounded-lg border p-3 text-sm break-words">
          {correcting && <p className="text-muted-foreground">Original payment</p>}
          <strong>{money(payment.amount)} &middot; {formatDateOnly(original)}</strong>
          <p>{[paymentMethodLabel(payment.method, payment.transferType), payment.bankName, payment.reference].filter(Boolean).join(" \u00b7 ")}</p>
          {correcting && !!payment.documentCount && <p>Issued receipts stay on file. A corrected receipt must be issued separately.</p>}
          {pending?.details.closedPeriod && <p>Flagged as a closed accounting period.</p>}
          {pending && <p>Requested by {pending.actorName} &middot; {pending.reason}</p>}
        </div>}
        {action?.kind === "record" && <FormField id="payment-amount" label={`Amount (${data?.currency})`}><Input id="payment-amount" inputMode="decimal" value={amount} disabled={busy} onChange={e => setAmount(e.target.value)} /></FormField>}
        {editing && <fieldset disabled={busy || !!pending} className="space-y-4">
          {pending && <legend className="font-medium">Proposed details</legend>}
          <FormField id="payment-method" label="Payment method"><select id="payment-method" className="erp-field w-full" value={method} disabled={busy} onChange={e => {setMethod(e.target.value);setTransferType('');setBankName('')}}>{Object.entries(methods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormField>
          {(method==='BANK_TRANSFER'||method==='CHEQUE')&&<><FormField id="payment-bank" label="Payer bank / drawn on (optional)"><Input id="payment-bank" maxLength={200} value={bankName} disabled={busy} onChange={e=>setBankName(e.target.value)}/></FormField><FormField id="payment-transfer-type" label="Transfer / instrument type (optional)"><select id="payment-transfer-type" className="erp-field w-full" value={transferType} disabled={busy} onChange={e=>setTransferType(e.target.value)}><option value="">Not specified</option>{Object.entries(transferTypeLabels).filter(([key])=>method==='CHEQUE'?key==='DD':key!=='DD').map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></FormField></>}
        </fieldset>}
        {action?.kind==='record'&&<div className="space-y-4">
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
        <FormField id="payment-date" label={editing ? "Payment date" : action?.kind === "refund" ? "Refund date" : "Reversal date"}><Input id="payment-date" type="date" min={editing ? undefined : original} max={data?.today} value={effective} disabled={busy || !!pending} onChange={e => setEffective(e.target.value)} /></FormField>
        <FormField id="payment-reference" label={editing ? `Payment reference${method === "CASH" ? " (optional)" : ""}` : reversal === "CORRECTION" ? "Correction reference (optional)" : "Refund reference"}><Input id="payment-reference" maxLength={120} value={reference} disabled={busy || !!pending} onChange={e => setReference(e.target.value)} /></FormField>
        {correcting && payment && <PaymentChanges original={payment} proposed={{method,bankName,transferType,receivedOn:effective,reference}} />}
        {dateLocked && data?.lockedThrough && <p role="alert" className="text-destructive">Accounts are locked through {formatDateOnly(data.lockedThrough)}. A manager cannot override this date.</p>}
        {editing && method==="CASH" && data?.currency==="INR" && <p className="text-sm text-muted-foreground">Cash recorded on this order must stay below INR {data.property ? "20,000" : "2,00,000"}. Ask accounts to check other payments from this payer before saving.</p>}
        {correcting && !pending && <>
          <label className="flex gap-2 text-sm"><input type="checkbox" disabled={busy} checked={closedPeriod} onChange={e=>setClosedPeriod(e.target.checked)} />Either date falls in a closed accounting period</label>
          {review && <p className="text-sm text-muted-foreground">{requestOnly ? "All your corrections need approval from a different manager." : "Payment method changes, issued receipts, flagged periods and dates outside this month need approval from a different manager."} The original payment remains active during review.</p>}
        </>}
        {(!pending || pending.canReview) && <FormField id="payment-note" label={pending ? "Reason if rejecting" : action?.kind === "record" ? "Note (optional)" : "Reason"}><Textarea id="payment-note" maxLength={2000} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></FormField>}
      </>}
      {error && <p role="alert" className="text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={busy} onClick={() => { setAction(null); setError("") }}>Go back</Button>
        {pending ? pending.own ? <Button disabled={busy} onClick={() => save("WITHDRAW")}>Withdraw request</Button> : pending.canReview && <>
          <Button variant="outline" disabled={busy || !note.trim()} onClick={() => save("REJECT")}>Reject</Button>
          <Button disabled={busy || !!note.trim() || dateLocked} onClick={() => save("APPROVE")}>Approve correction</Button>
        </> : <Button loading={busy} onClick={() => save()} disabled={busy || (action?.kind === "open"
          ? (!!historical && !validPlan(historical,sale,data!.currency,data!.today)) || provisional.length > 0 && !reason.trim() : invalid)}>
          {action?.kind === "open" ? "Confirm schedule" : action?.kind === "record" ? "Save payment" : correcting ? review ? "Request correction" : "Save correction" : action?.kind === "refund" ? "Confirm refund" : "Confirm reversal"}
        </Button>}</DialogFooter>
    </DialogContent></Dialog>
  </div></Section>
}
