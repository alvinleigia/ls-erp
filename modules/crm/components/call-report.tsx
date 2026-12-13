"use client"
import { MetricCard } from "@/components/erp/metric-card"
import * as React from "react"
import Link from "@/platform/access/link"
import { useListState } from "@/components/erp/list-navigation"
import { AccessPageHeader } from "@/platform/access/record-page"
import { Surface, pageClass } from "@/components/erp/page"
import { Section } from "@/components/erp/section"
import { InfoHelp } from "@/components/erp/info-help"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DropdownSelect } from "@/components/ui/dropdown-select"
import { RecordSelect } from "@/components/erp/record-select"
import { FormField } from "@/components/form-field"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { useBusinessModules } from "@/platform/module-provider"
import type { CallReport as Report } from "../call-report"

export function CallReport() {
  const [date, setDate] = useListState("call-report", "date", "")
  const [scope, setScope] = useListState("call-report", "scope", "mine")
  const [owner, setOwner] = useListState("call-report", "owner", "")
  const [team, setTeam] = useListState("call-report", "team", "")
  const [direction, setDirection] = useListState("call-report", "direction", "")
  const [revision, setRevision] = React.useState(0)
  const [state, setState] = React.useState<{ data: Report | null; error: string; key: string }>({ data: null, error: "", key: "" })
  const { formatDateOnly } = useDateFormatter(), { can } = useBusinessModules()
  const params = new URLSearchParams({ scope, ...(date ? { date } : {}), ...(owner ? { assignedUserId: owner } : {}), ...(team ? { salesTeamId: team } : {}), ...(direction ? { callDirection: direction } : {}) }).toString()
  const key = params + ":" + revision, loading = state.key !== key, data = !loading ? state.data : null
  React.useEffect(() => {
    const controller = new AbortController()
    void fetch(`/api/crm/reports/calls?${params}`, { signal: controller.signal, cache: "no-store" }).then(async response => {
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Unable to load call report.")
      if (!controller.signal.aborted) setState({ data: result, error: "", key })
    }).catch(error => { if (!controller.signal.aborted) setState({ data: null, error: error.message, key }) })
    return () => controller.abort()
  }, [params, key])
  const mayManage = data?.canManage ?? state.data?.canManage ?? false
  const metrics = data ? [
    { label: "Total calls", accent: "blue" as const, value: data.totals.calls, href: data.links.calls, help: "Completed or logged call attempts on this date. Repeated calls to the same contact count separately; open and cancelled work do not count." },
    { label: "Answered", accent: "teal" as const, value: data.totals.answered, href: data.links.answered, help: "Connected plus Not interested: both record a conversation. The outcome table shows them separately." },
    { label: "No answer", accent: "amber" as const, value: data.totals.noAnswer, href: data.links.noAnswer, help: "Calls recorded with the No answer outcome. Busy, voicemail and wrong number stay separate." },
    { label: "Other outcomes", accent: "violet" as const, value: data.totals.other, href: data.links.other, help: "Busy, voicemail, wrong number and unclassified outcomes. Together with Answered and No answer, these reconcile to Total calls." },
    { label: "Unique contacts", accent: "blue" as const, value: data.totals.contacts, help: "Distinct contact records called in this selection. Multiple attempts to one contact count once here." },
    { label: "Calls with next follow-up", accent: "teal" as const, value: data.totals.followUps, help: "Calls with a saved, readable next activity, created manually or by a follow-up rule. Cancelled next activities are excluded. This is not an additional call attempt." },
  ] : []
  return <section className={pageClass}>
    <AccessPageHeader title="Daily call report" description="End-of-day call totals from saved CRM activity outcomes." actions={<Button variant="outline" asChild><Link href="/crm/activities">Open activities</Link></Button>} />
    <Surface><div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-4">
      <FormField id="call-report-date" label="Report date" className="col-span-2 sm:col-span-1"><Input id="call-report-date" type="date" value={date || state.data?.date || ""} onChange={event => setDate(event.target.value)} /></FormField>
      <FormField id="call-report-scope" label="Scope"><DropdownSelect id="call-report-scope" label="Call report scope" value={scope} options={[{ value: "mine", label: "My calls" }, ...(mayManage ? [{ value: "team", label: "All accessible calls" }] : [])]} onValueChange={value => { setScope(value); setOwner(""); setTeam("") }} /></FormField>
      <FormField id="call-report-direction" label="Direction"><DropdownSelect id="call-report-direction" label="Call direction" value={direction} options={[{ value: "", label: "All directions" }, { value: "OUTBOUND", label: "Outbound" }, { value: "INBOUND", label: "Inbound" }]} onValueChange={setDirection} /></FormField>
      <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-1"><Button variant="outline" disabled={loading} onClick={() => { setDate(""); setRevision(n => n + 1) }}>Today</Button><Button variant="outline" disabled={loading} onClick={() => setRevision(n => n + 1)}>Refresh</Button></div>
      {scope === "team" && can(["reports.read", "activities.read", "opportunities.read"]) && <FormField id="call-report-team" label="Sales team"><RecordSelect id="call-report-team" endpoint="/api/crm/report-teams" placeholder="All accessible teams" value={team} onChange={value => { setTeam(value); setOwner("") }} />{team && <Button variant="link" size="sm" onClick={() => setTeam("")}>Clear team</Button>}</FormField>}
      {scope === "team" && can("assignmentTargets.read") && <FormField id="call-report-owner" label="Assigned staff"><RecordSelect id="call-report-owner" endpoint="/api/crm/assignees" placeholder="All accessible staff" value={owner} onChange={setOwner} />{owner && <Button variant="link" size="sm" onClick={() => setOwner("")}>Clear staff</Button>}</FormField>}
    </div></Surface>
    {loading && <p role="status">Loading call report…</p>}
    {!loading && state.error && <p role="alert" className="text-destructive">{state.error}</p>}
    {data && <>
      <div className="flex items-center gap-2 text-sm"><p>{formatDateOnly(data.date)} · {data.timeZone} · {data.scope === "mine" ? "My calls" : "Accessible calls"}</p><InfoHelp title="Call report calculations">Counts use the date each call was marked complete or logged, in the business time zone, and are credited to its assigned staff member. Backdated occurrence notes do not move a completion to another reporting day. Contact-only calls are included; a selected sales team includes only calls linked to the selected team&apos;s enquiries or opportunities. These are saved CRM records, not automatic phone-dial counts.</InfoHelp></div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">{metrics.map(metric => <MetricCard key={metric.label} accent={metric.accent} label={<div className="flex items-center gap-2"><h2 className="text-sm font-medium">{metric.label}</h2><InfoHelp title={metric.label}>{metric.help}</InfoHelp></div>} value={metric.href ? <Link href={metric.href} className="underline underline-offset-4">{metric.value}<span className="sr-only"> {metric.label}</span></Link> : metric.value} />)}</div>
      <Section title="Call outcomes" description="Each call appears in one outcome. Click a count to open its filtered activity list."><div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Outcome</TableHead><TableHead className="text-right">Calls</TableHead></TableRow></TableHeader><TableBody>{data.outcomes.map(row => <TableRow key={row.outcome}><TableCell>{row.label}</TableCell><TableCell className="text-right"><Link className="underline" href={row.href}>{row.count}<span className="sr-only"> {row.label} calls</span></Link></TableCell></TableRow>)}<TableRow className="font-semibold"><TableCell>Total calls</TableCell><TableCell className="text-right">{data.totals.calls}</TableCell></TableRow></TableBody></Table></div></Section>
    </>}
  </section>
}
