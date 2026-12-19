"use client"
import { startRequest } from "@/lib/start-request"
import { InfoHelp } from "@/components/erp/info-help"
import { useEffect,useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/erp/controls'
import { FormField } from '@/components/form-field'
import { moneyText,type TaxAgreement } from './agreement'

type Approval={id:string;agreement:TaxAgreement;basisReference:string;createdAt:string}
type Data={reviewId:string|null;approval:Approval|null;canApprove:boolean;reason:string;pricing:{agreement:TaxAgreement|null;gross:string|null;reason:string}|null}
export function TaxAgreementSummary({agreement}:{agreement:TaxAgreement}){
 const amount=(v:number)=>moneyText(v,agreement.minorDigits)
 return <div className="space-y-3"><p>Net: {agreement.currency} {amount(agreement.netMinor)} · Tax: {amount(agreement.taxMinor)} · Agreed gross: {amount(agreement.grossMinor)}</p><div className="overflow-x-auto"><table className="erp-table"><caption className="sr-only">Frozen tax calculation by source line</caption><thead><tr><th>Line</th><th>Discount</th><th>Net</th><th>Tax components</th><th>Gross</th></tr></thead><tbody>{agreement.lines.map((l,i)=><tr key={l.key} className="border-t"><td>{i+1}</td><td>{amount(l.discountMinor)}</td><td>{amount(l.netMinor)}</td><td>{l.components.map(c=>`${c.code} ${c.percent}%: ${amount(c.amountMinor)}`).join('; ')||'No charged components'}</td><td>{amount(l.grossMinor)}</td></tr>)}</tbody></table></div></div>
}
export function SourceTaxPricing({endpoint,revision}:{endpoint:string;revision:number}){
 const [data,setData]=useState<Data>(),[error,setError]=useState(''),[basis,setBasis]=useState(''),[reviewed,setReviewed]=useState(false),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0)
 useEffect(()=>startRequest(signal => {
    setData(undefined);setError('');setBasis('');setReviewed(false);fetch(`${endpoint}?revision=${revision}`,{cache:'no-store',signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Unable to load pricing review.');return d}).then(d=>{if(!signal.aborted)setData(d)}).catch(e=>{if(!signal.aborted)setError(e.message)});
  }),[endpoint,revision,refresh])
 async function approve(){if(!data?.pricing?.gross||!data.reviewId)return;setBusy(true);setError('');try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,reviewId:data.reviewId,expectedGross:data.pricing.gross,basisReference:basis,reviewed})}),d=await r.json();if(!r.ok)throw Error(d.error||'Pricing approval failed.');setRefresh(v=>v+1)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const agreement=data?.approval?.agreement||data?.pricing?.agreement
 return <section aria-label="Tax-aware pricing review" className="space-y-4 rounded-md border p-4"><div className="flex min-w-0 items-center gap-2"><h3 className="font-semibold">{data?.approval?'Approved tax-aware pricing':'Review tax-aware pricing'}</h3><InfoHelp title="Pricing approval">Approval reconciles the existing customer-agreed amount; it does not amend prices or certify statutory eligibility. Tax-aware invoicing is a separate workflow.</InfoHelp></div>{error&&<p role="alert" className="text-destructive">{error}</p>}{!data&&!error&&<p>Loading pricing review…</p>}{agreement&&<TaxAgreementSummary agreement={agreement}/>}<p role="status">{data?.reason}</p>{data?.approval?<><p>Review basis: {data.approval.basisReference}</p><p className="text-sm">Orders created from this revision retain the approved agreement. Invoices use the approved tax balances. Statutory invoice and credit PDFs require separate issuance controls.</p></>:data?.canApprove&&<fieldset className="space-y-3" disabled={busy}><FormField id="tax-pricing-basis" label="Pricing review basis"><Textarea id="tax-pricing-basis" maxLength={1000} value={basis} onChange={e=>setBasis(e.target.value)}/></FormField><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>I reviewed the pricing basis, allocated discounts and tax breakdown, and confirm they reconcile with the unchanged agreed amount.</label><Button type="button" loading={busy} disabled={!reviewed||basis.trim().length<10} onClick={()=>void approve()}>Approve reconciled pricing</Button></fieldset>}<Button variant="outline" type="button" disabled={busy} onClick={()=>setRefresh(v=>v+1)}>Reload pricing review (discard draft)</Button></section>
}
