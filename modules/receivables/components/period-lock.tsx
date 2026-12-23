"use client"

import { useState } from "react"
import { useBusinessModules } from "@/platform/module-provider"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/erp/controls"
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader, DialogFooter } from "@/components/ui/dialog"

type Periods = {
  today: string
  version: number
  history: {version:number; through:string; actorName:string; createdAt:string; reason:string}[]
}

export function PeriodLock() {
  const access = useBusinessModules()
  const { formatDateOnly, formatDateTime } = useDateFormatter()
  const [open,setOpen] = useState(false)
  const [data,setData] = useState<Periods>()
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState("")
  const [through,setThrough] = useState("")
  const [reason,setReason] = useState("")
  const [confirmed,setConfirmed] = useState(false)
  const [key,setKey] = useState("")
  const [notice,setNotice] = useState("")
  if (!access.canManage || !access.enabled("receivables") || !access.can("businessSettings.edit")) return null
  const current = data?.history[0]?.through.slice(0,10)
  const valid = !!data && !!through && through > (current ?? "") && through < data.today
  async function update(save: boolean) {
    setError("");setBusy(true);setNotice("")
    if (!save) {setData(undefined);setOpen(true)}
    try {
      const response = await fetch("/api/financial-periods",save ? {
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({version:data?.version,through,reason,confirmed,requestKey:key}),
      } : {cache:"no-store"})
      const result = await response.json()
      if (!response.ok) throw Error(result.error || "Unable to read financial periods.")
      setData(result)
      setKey(crypto.randomUUID());setConfirmed(false);setThrough("");setReason("")
      if (save) setNotice("Accounts locked through " + formatDateOnly(through) + ".")
    } catch (e) {setError((e as Error).message)} finally {setBusy(false)}
  }
  return <div className="rounded-xl border bg-card p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">Financial periods</h2>
        <p className="text-sm text-muted-foreground">Manage the closing date for all companies and offices in this workspace.</p></div>
      <Button variant="outline" onClick={()=>update(false)}>Review period lock</Button>
    </div>
    {notice && !open && <p role="status">{notice}</p>}
    <Dialog open={open} onOpenChange={v=>{if (!busy) setOpen(v)}}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Financial period lock</DialogTitle>
          <DialogDescription>Applies to sales order payments, corrections, refunds, invoice posting and credit notes in every company and office. The date can only move forward.</DialogDescription>
        </DialogHeader>
        {data && <>
          <strong>{current ? "Locked through " + formatDateOnly(current) : "No closed period"}</strong>
          <label className="space-y-2 text-sm">Lock through (inclusive)
            <Input type="date" value={through} disabled={busy} onChange={e=>{setThrough(e.target.value);setConfirmed(false)}} /></label>
          {!!through && !valid && <p role="alert">Choose a past day after the current lock.</p>}
          <label className="space-y-2 text-sm">Closing reference and reason
            <Textarea disabled={busy} value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000}/></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={!valid || busy}
            onChange={e=>setConfirmed(e.target.checked)}/>I have checked all pending payments and corrections. I understand that closing {valid ? "through " + formatDateOnly(through) : "this period"} is permanent.</label>
          {data.history.length>0 && <details><summary>Recent closes</summary>{data.history.map(row=>
            <p key={row.version} className="mt-2 break-words text-sm">{formatDateOnly(row.through.slice(0,10))} &middot; {row.actorName} &middot; {formatDateTime(row.createdAt)}<br/>{row.reason}</p>)}</details>}
        </>}
        {busy && !data && <p role="status">Loading financial periods...</p>}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={()=>setOpen(false)}>Close</Button>
          <Button disabled={!valid || !reason.trim() || !confirmed || busy} onClick={()=>update(true)}>Lock period permanently</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
}
