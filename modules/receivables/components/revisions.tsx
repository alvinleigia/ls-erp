"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { instalmentAmounts } from "@/lib/instalment-amounts"
import type { ScheduleLine } from "./schedule"

type Row = { label:string; amount:string; dueOn:string|null; condition:string }
export type Plan = { rows:Row[]; evidence:string; reason:string; effectiveOn:string }
type Entry = Row & {id:string;side:"IN"|"OUT";paid?:string}
type Revision = {
  id:string; kind:string; own:boolean; status:string; proposalId:string|null; accountVersion:number
  reason:string; actorName:string; createdAt:string
  details:{entries?:Entry[];effectiveOn:string;evidence:string;beforeOverdue:string;afterOverdue:string;separateApproval:boolean;demandVersion:number}
}
export type RevisionContext = {invoiceBlocked:boolean;demandVersion:number;events:Revision[]}
const empty = ():Row=>({label:"",amount:"",dueOn:null,condition:""})
export const blankPlan = (today:string):Plan=>({effectiveOn:today,reason:"",evidence:"",rows:[empty()]})
type Source = {amount:string;dueOn:string|null}
function totals(currency:string,selected:Source[],rows:Row[],today:string){
  const {units,money,distribute}=instalmentAmounts(currency)
  function sum(items:Source[],overdue=false){
    return items.reduce((a,r)=>!overdue || (r.dueOn && r.dueOn.slice(0,10)<today) ? a+units(r.amount) : a,BigInt(0))
  }
  const total=sum(selected)
  return {units,money,distribute,total,difference:total-sum(rows),before:sum(selected,true),after:sum(rows,true)}
}
export function validPlan(plan:Plan,selected:Source[],currency:string,today:string) {
  const t=totals(currency,selected,plan.rows,today)
  return !!(plan.effectiveOn && plan.effectiveOn<=today && plan.reason.trim() && plan.evidence.trim() &&
    t.total>BigInt(0) && !t.difference && plan.rows.every(r=>r.label.trim() && t.units(r.amount)>BigInt(0) && (r.dueOn || r.condition.trim())))
}
export function PlanFields({plan,set,selected,today,currency}:{plan:Plan;set:(p:Plan)=>void;selected:Source[];today:string;currency:string}){
  const {rows}=plan
  const {units,money,distribute,total,difference,before,after}=totals(currency,selected,rows,today)
  const [percentages,percent]=useState<string[]>([])
  const weights=rows.map((_,i)=>{const [w,f=""]=(percentages[i]??"").split(".")
    return /^\d{1,3}(\.\d{1,4})?$/.test(percentages[i]??"") ? BigInt(w+f.padEnd(4,"0")):BigInt(0)})
  function split(parts:bigint[]){
    const amounts=distribute(total,parts)
    set({...plan,rows:rows.map((r,i)=>({...r,amount:amounts[i]}))})
  }
  return <div className="space-y-3 text-sm">
    <div className="rounded-md bg-muted p-3" aria-live="polite">
      <p className="font-medium">{selected.length} selected → {rows.length} instalments · {currency} {money(total)}</p>
      <p>Difference {money(difference)} · Overdue on selected rows {money(before)} → {money(after)}</p>
    </div>
    <p>Enter amounts in {currency}. For a conditional milestone, leave the date blank until it is due. Entering a date makes it eligible for demands on that date.</p>
    {rows.map((row,i)=>{
      const change=(v:Partial<Row>)=>set({...plan,rows:rows.map((r,n)=>i===n?{...r,...v}:r)})
      return <fieldset className="grid gap-2 rounded-md border p-3 sm:grid-cols-2" key={i}>
        <legend>Instalment {i+1}</legend>
        <label>Milestone<Input maxLength={150} value={row.label} onChange={e=>change({label:e.target.value})}/></label>
        <label>Amount ({currency})<Input inputMode="decimal" value={row.amount} onChange={e=>change({amount:e.target.value})}/></label>
        <label>Due date<Input type="date" value={row.dueOn??""} onChange={e=>change({dueOn:e.target.value||null})}/></label>
        <label>Condition<Input maxLength={300} value={row.condition} onChange={e=>change({condition:e.target.value})}/></label>
        {rows.length>1 && <Button type="button" variant="ghost" onClick={()=>{percent([]);set({...plan,rows:rows.filter((_,n)=>n!==i)})}}>Remove instalment</Button>}
      </fieldset>
    })}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={rows.length>=30} onClick={()=>{percent([]);set({...plan,rows:[...rows,empty()]})}}>Add instalment</Button>
      <Button variant="outline" disabled={!total} onClick={()=>split(rows.map(()=>BigInt(1)))}>Split equally</Button>
      <Button variant="outline" disabled={difference+units(rows.at(-1)!.amount)<=BigInt(0)} onClick={()=>set({...plan,rows:rows.map((r,i)=>i===rows.length-1?{...r,amount:money(difference+units(r.amount))}:r)})}>Fill last balance</Button>
    </div>
    {rows.length>1 && <details><summary className="cursor-pointer">Distribute by percentage of selected balance</summary>
      <div className="grid gap-2 sm:grid-cols-3">{rows.map((r,i)=><label key={i}>{r.label || i+1} (%)<Input inputMode="decimal" value={percentages[i]??""} onChange={e=>percent(rows.map((_,n)=>n===i?e.target.value:percentages[n]??""))}/></label>)}</div>
      <Button variant="outline" disabled={!weights.every(w=>w>BigInt(0)) || weights.reduce((a,b)=>a+b,BigInt(0))!==BigInt(1000000)} onClick={()=>split(weights)}>Apply percentages</Button></details>}
    <label className="block">Agreement effective date<Input type="date" max={today} value={plan.effectiveOn} onChange={e=>set({...plan,effectiveOn:e.target.value})}/></label>
    <label className="block">Verified agreement reference<Input value={plan.evidence} maxLength={250} onChange={e=>set({...plan,evidence:e.target.value})}/></label>
    <label className="block">Reason for schedule change<Textarea value={plan.reason} maxLength={1000} onChange={e=>set({...plan,reason:e.target.value})}/></label>
    <p>Changes take effect on approval. Historical reports and issued documents retain their original details.</p>
  </div>
}

type Props={canApprove:boolean;context:RevisionContext;lines:ScheduleLine[];currency:string;today:string;version:number;endpoint:string;editable:boolean;money:(s:string)=>string;onSaved:()=>Promise<void>}
export function Revisions({canApprove,context,lines,currency,today,version,endpoint,editable,money,onSaved}:Props){
  const [selected,setSelected]=useState<string[]>([]),[plan,setPlan]=useState(blankPlan(today))
  const [action,setAction]=useState(""),[proposal,setProposal]=useState<Revision>()
  const [reason,setReason]=useState(""),[key,setKey]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("")
  const [separate,setSeparate]=useState(false)
  const {formatDateOnly,formatDateTime}=useDateFormatter()
  const eligible=lines.filter(l=>l.category==="CONSIDERATION" && l.outstanding!=="0")
  const sources=eligible.filter(l=>selected.includes(l.id)).map(l=>({...l,amount:l.outstanding}))
  const required=!!context.demandVersion || sources.some(l=>l.dueOn && l.dueOn.slice(0,10)<today)
  function begin(kind:string,row?:Revision){
    setKey(crypto.randomUUID());setAction(kind);setProposal(row);setReason("");setSelected([]);setPlan(blankPlan(today));setError("");setSeparate(false)
  }
  async function save(){
    setBusy(true);setError("")
    try {
      const body=proposal ? {proposalId:proposal.id,reason} : {...plan,version,sources:selected,separateApproval:separate || required}
      const r=await fetch(endpoint+"/revisions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,action,requestKey:key})})
      if(!r.ok)throw Error((await r.json()).error || "Could not update the schedule.")
      await onSaved();setAction("")
    }catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  function review(row:Revision){
    const d=row.details
    if(!d.entries)return null
    return <div className="space-y-2 break-words text-sm">
      <p>{row.reason} · {d.evidence} · Effective {formatDateOnly(d.effectiveOn)}</p>
      {(["OUT","IN"] as const).map(side=><div key={side}><b>{side==="OUT"?"Previous outstanding":"Revised instalments"}</b>
        {d.entries!.filter(e=>e.side===side).map(e=><p key={e.id}>{e.label} · {money(e.amount)} · {e.dueOn?formatDateOnly(e.dueOn):"Undated"} {e.condition} {e.paid && e.paid!=="0" && "(paid "+money(e.paid)+")"}</p>)}</div>)}
      <p>Overdue at proposal · {money(d.beforeOverdue)} → {money(d.afterOverdue)}</p>
      {!!d.demandVersion && <p>Review payment demand v{d.demandVersion}. Issue a replacement if needed before sending reminders.</p>}
    </div>
  }
  return <div className="space-y-2">
    {editable && !!eligible.length && (context.invoiceBlocked?<p>Reconcile draft or posted invoices before revising this schedule.</p>:<Button variant="outline" onClick={()=>begin("PROPOSE")}>Revise instalments</Button>)}
    {context.events.map(row=>{
      const pending=row.status==="PENDING" && editable
      if (row.kind==="PROPOSE" && !pending && row.status!=="STALE" && row.status!=="PENDING") return null
      const original=context.events.find(e=>e.id===row.proposalId)
      const needsOther=row.details.separateApproval || row.details.entries?.some(e=>e.side==="OUT" && e.dueOn && e.dueOn<today)
      return <details key={row.id} open={pending} className="space-y-2 rounded-md border p-3 text-sm">
        <summary className="cursor-pointer font-medium">Schedule · {({APPROVE:"Approved",PROPOSE:"Proposed",PENDING:"Pending approval",STALE:"Outdated",WITHDRAW:"Withdrawn",REJECT:"Rejected",HISTORICAL:"Historical opening"} as Record<string,string>)[row.status]} · {row.actorName} · {formatDateTime(row.createdAt)}</summary>
        {original && <p>Proposed by {original.actorName} · {formatDateTime(original.createdAt)} · {original.reason}</p>}
        {review(row.details.entries?row:original??row)}
        {original && <p>Decision · {row.reason}</p>}
        {pending && <div className="flex flex-wrap items-center gap-2">
          {!canApprove?<p>Schedule approval permission required.</p>:row.own && needsOther?<p>Another manager must approve.</p>:<Button disabled={context.invoiceBlocked} onClick={()=>begin("APPROVE",row)}>Approve revision</Button>}
          {(row.own || canApprove) && <Button variant="outline" onClick={()=>begin(row.own?"WITHDRAW":"REJECT",row)}>{row.own?"Withdraw":"Reject"}</Button>}</div>}
      </details>
    })}
    <Dialog open={!!action} onOpenChange={v=>{if(!v&&!busy)setAction("")}}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>{proposal?"Review schedule decision":"Revise instalments"}</DialogTitle>
        <DialogDescription>The current plan remains active until approval. Only selected outstanding amounts move.</DialogDescription></DialogHeader>
      <fieldset disabled={busy} className="space-y-3">
        {proposal?<>{review(proposal)}<label className="block text-sm">Decision reason<Textarea maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label></>:<>
        {eligible.map(l=><label key={l.id} className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={selected.includes(l.id)} onChange={e=>setSelected(e.target.checked?[...selected,l.id]:selected.filter(id=>id!==l.id))}/>
          <span>{l.label} · {l.dueOn?formatDateOnly(l.dueOn.slice(0,10)):"Undated"} · {l.condition}<br/>Scheduled {money(l.amount)} · Paid {money(l.paid)} · Remaining {money(l.outstanding)}</span>
        </label>)}
        <PlanFields plan={plan} set={setPlan} selected={sources} today={today} currency={currency}/>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={required||separate} disabled={required} onChange={e=>setSeparate(e.target.checked)}/>Require another manager to approve</label>
        {!!context.demandVersion && <p>Payment demand v{context.demandVersion} will need review. No message will be sent.</p>}
        </>}
      </fieldset>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <DialogFooter><Button disabled={busy} variant="outline" onClick={()=>setAction("")}>Cancel</Button>
      <Button loading={busy} disabled={proposal?!reason.trim():!validPlan(plan,sources,currency,today)} onClick={save}>{proposal?({APPROVE:"Confirm approval",REJECT:"Confirm rejection",WITHDRAW:"Confirm withdrawal"} as Record<string,string>)[action]:"Submit for approval"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>
}
