"use client"
import { RecordTabs } from "@/components/erp/record-detail"
import { useListState } from "@/components/erp/list-navigation"
import { InfoHelp } from "@/components/erp/info-help"
import { AttributionFilters, emptyAttributionFilters } from "@/platform/collaborators/report-controls"
import { attributionQuery, type AttributionFilter } from "@/platform/collaborators/report-validation"
import { Filters } from "@/components/erp/page"
import { useTerminology, useTerminologyReader } from "@/platform/terminology/provider"
import { Pagination } from "@/components/erp/pagination"
import { Section } from "@/components/erp/section"
import { AccessPageHeader } from "@/platform/access/record-page"
import { Surface, pageClass } from "@/components/erp/page"
import { Select } from "@/components/erp/controls"
import * as React from "react"
import Link from "@/platform/access/link"
import { CalendarDays, ChevronDown, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/form-field"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RecordSelect } from "@/components/erp/record-select"
import { selectClass } from "./record-list"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { ActivityTypeSelect, activityTypeFilter } from "./activity-type-select"
import type { ActivityOverview as Overview, StaffActivityRow, FollowUpGapRow } from "@/types/crm-reports"
import type { ListResponse } from "@/types/api"

function Pager({ page, data, loading, setPage }: { page: number; data: { total: number; totalPages: number } | null; loading: boolean; setPage: (page: number) => void }) { return <Pagination resolved={!!data} page={page} pageSize={10} total={data?.total ?? 0} totalPages={data?.totalPages} loading={loading} onPageChange={setPage} /> }
export function ActivityOverview() {
  const readTerm = useTerminologyReader()
  const [panel, setPanel] = useListState("activity-overview", "panel", "overview")
  const term = useTerminology()
  const [data, setData] = React.useState<Overview | null>(null)
  const [staff, setStaff] = React.useState<ListResponse<StaffActivityRow> | null>(null)
  const [gaps, setGaps] = React.useState<ListResponse<FollowUpGapRow> | null>(null)
  const [attribution, setAttribution] = useListState<AttributionFilter>("activity-overview", "attribution", emptyAttributionFilters, { resetPages: true })
  const [scope, setScope] = useListState("activity-overview", "scope", "mine", { resetPages: true })
  const [owner, setOwner] = useListState("activity-overview", "owner", "", { resetPages: true })
  const [team, setTeam] = useListState("activity-overview", "team", "", { resetPages: true })
  const [type, setType] = useListState("activity-overview", "type", "", { resetPages: true })
  const [from, setFrom] = React.useState("")
  const [through, setThrough] = React.useState("")
  const [period, setPeriod] = useListState<{ from: string; through: string } | null>("activity-overview", "period", null, { kind: "period", resetPages: true })
  const [periodOpen, setPeriodOpen] = React.useState(false)
  const [staffPage, setStaffPage] = useListState("activity-overview", "staffPage", 1)
  const [gapPage, setGapPage] = useListState("activity-overview", "gapPage", 1)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState("")
  const [revision, setRevision] = React.useState(0)
  const { formatDate } = useDateFormatter()
  const reset = () => { setStaffPage(1); setGapPage(1) }
  const params = new URLSearchParams({ ...attributionQuery(attribution), scope, ...(period || {}), ...(owner ? { assignedUserId: owner } : {}), ...(team ? { salesTeamId: team } : {}), ...activityTypeFilter(type) }).toString()
  React.useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(""); setStaff(null); setGaps(null)
    const timer = setTimeout(async () => {
      setLoading(true); setError("")
      const get = async (path: string) => { const response = await fetch(`/api/crm/reports/${path}`, { signal: controller.signal, cache: "no-store" }); const result = await response.json(); if (!response.ok) throw new Error(result.error || readTerm("crm.activity.singular", "Unable to load activity report.", "Unable to load {label} report.")); return result }
      try {
        const [overview, people, missing] = await Promise.all([get(`activities?${params}`), get(`staff?${params}&page=${staffPage}&pageSize=10`), get(`follow-up-gaps?${params}&page=${gapPage}&pageSize=10`)])
        if (!controller.signal.aborted) { setData(overview); setStaff(people); setGaps(missing); if (!period) { setFrom(overview.from); setThrough(overview.through) } }
      } catch (error) { if (!controller.signal.aborted) { setError((error as Error).message); setStaff(null); setGaps(null) } }
      finally { if (!controller.signal.aborted) setLoading(false) }
    }, 100)
    return () => { clearTimeout(timer); controller.abort() }
  }, [readTerm, params, period, staffPage, gapPage, revision])
  const workLink = (kind: "open" | "overdue" | "today" | "completed", assignedUserId = owner) => `/crm/activities?${new URLSearchParams({ ...attributionQuery(attribution), scope: scope === "team" ? "visible" : "mine", state: kind === "completed" ? "completed" : "open", ...(assignedUserId ? { assignedUserId } : {}), ...(team ? { salesTeamId: team } : {}), ...activityTypeFilter(type), ...(kind === "completed" && data ? { completedFrom: data.from, completedThrough: data.through } : kind !== "open" ? { due: kind } : {}) })}`
  return <section className={pageClass}>
    <AccessPageHeader title={term("crm.activity.singular", "Activity overview", "{label} overview")} description={term("crm.activity.plural", "Current workload, completed activities and follow-up gaps.", "Current workload, completed {label} and follow-up gaps.")} actions={<><Button variant="outline" asChild><Link href="/crm/call-report">Daily call report</Link></Button><Button asChild><Link href="/crm/activities/new">{term("crm.activity.singular", "Schedule activity", "Schedule {label}")}</Link></Button></>} />
    <Surface className="p-3 sm:p-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Overview filters">
        <Select id="report-scope" aria-label="Scope" className={selectClass} value={scope} onValueChange={value => { setScope(value); setOwner(""); setTeam(""); reset() }}><option value="mine">My work</option>{data?.canManage && <option value="team">All accessible work</option>}</Select>
        {scope === "team" && <div className="min-w-0 basis-full sm:basis-48"><label htmlFor="report-team" className="sr-only">Sales team</label><RecordSelect id="report-team" placeholder="All accessible teams" endpoint="/api/crm/report-teams?includeArchived=true" value={team} onChange={value => { setTeam(value); setOwner(""); reset() }} />{team && <Button type="button" size="sm" variant="link" onClick={() => { setTeam(""); setOwner(""); reset() }}>All accessible teams</Button>}</div>}
        <div className="min-w-0 w-60"><label htmlFor="report-type" className="sr-only">{term("crm.activity.singular", "Activity type", "{label} type")}</label><ActivityTypeSelect id="report-type" filter value={type} onChange={value => { setType(value); reset() }} /></div>
        {scope === "team" && <div className="min-w-0 basis-full sm:basis-48"><label htmlFor="report-owner" className="sr-only">Assigned user</label><RecordSelect id="report-owner" placeholder="All users" endpoint="/api/crm/assignees" value={owner} onChange={value => { setOwner(value); reset() }} /></div>}
        <Filters activeCount={Object.keys(attributionQuery(attribution)).length} onReset={() => { setAttribution(emptyAttributionFilters); reset() }}><AttributionFilters value={attribution} onChange={value => { setAttribution(value); reset() }} choicesEndpoint={`/api/crm/reports/activity-attribution-choices?${params}`} canFilterOrigin={data?.canFilterOrigin ?? false} /></Filters>
        <Popover open={periodOpen} onOpenChange={open => { setPeriodOpen(open); if (open && data) { setFrom(data.from); setThrough(data.through) } }}>
          <PopoverTrigger asChild><Button type="button" variant="outline" aria-label="Completion period" disabled={!data} className="min-w-0 basis-full justify-between font-normal sm:basis-auto"><CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="truncate">{data ? `${formatDate(data.from)} \u2013 ${formatDate(data.through)}` : "Completion period"}</span><ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /></Button></PopoverTrigger>
          <PopoverContent align="start" collisionPadding={16} className="w-[min(24rem,calc(100vw-2rem))] space-y-4 p-4" aria-label="Completion period">
            <div><div className="flex min-w-0 items-center gap-2"><h2 className="font-semibold">Completion period</h2><InfoHelp title="Completion period">{term("crm.activity.plural", "Choose which completed activities to include.", "Choose which completed {label} to include.")}</InfoHelp></div></div>
            <form className="space-y-4 [color-scheme:light] dark:[color-scheme:dark]" onSubmit={event => { event.preventDefault(); setPeriod({ from, through }); reset(); setPeriodOpen(false) }}>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2"><FormField id="report-from" label="From" className="min-w-0"><Input id="report-from" type="date" required value={from} onChange={event => setFrom(event.target.value)} /></FormField><FormField id="report-through" label="Through (inclusive)" className="min-w-0"><Input id="report-through" type="date" required min={from} value={through} onChange={event => setThrough(event.target.value)} /></FormField></div>
              <div className="flex justify-end gap-2 border-t pt-3"><Button type="button" variant="outline" onClick={() => setPeriodOpen(false)}>Cancel</Button><Button type="submit" disabled={loading || !from || !through}>Apply period</Button></div>
            </form>
          </PopoverContent>
        </Popover>
        <div className="ml-auto flex items-center gap-1"><Button variant="ghost" size="sm" disabled={loading} onClick={() => { setAttribution(emptyAttributionFilters); setOwner(""); setTeam(""); setType(""); setPeriod(null); reset(); setRevision(value => value + 1) }}>Reset filters</Button><span className="mx-1 h-5 w-px bg-border" aria-hidden="true" /><Button variant="ghost" size="icon" aria-label="Refresh" title="Refresh" disabled={loading} onClick={() => setRevision(value => value + 1)}><RefreshCw className="size-4" aria-hidden="true" /></Button></div>
      </div>
    </Surface>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {loading && <p role="status">{term("crm.activity.singular", "Loading activity report...", "Loading {label} report...")}</p>}
    {!loading && !error && data && <><div className="flex items-center gap-2"><p className="text-sm text-muted-foreground">{formatDate(data.from)} through {formatDate(data.through)} · {data.timeZone}</p><InfoHelp title="Activity report calculations">Current workload is shown regardless of period. Completions use the date work was marked complete or logged, from {formatDate(data.from)} through {formatDate(data.through)} in {data.timeZone}, credited to the assigned user. User type describes that account, not the introducing partner or the person who clicked Complete.</InfoHelp></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{([
        [term("crm.activity.plural", "Open activities", "Open {label}"), data.totals.open, workLink("open")], ["Overdue", data.totals.overdue, workLink("overdue")], ["Due today", data.totals.dueToday, workLink("today")], ["Completed in period", data.totals.completed, workLink("completed")], [`${term("crm.opportunity.plural", "Deals")} with no open ${term("crm.activity.singular", "activity")}`, data.totals.withoutActivity, "#follow-up-gaps"],
      ] as const).map(([label, count, href]) => <Link key={label} href={href} onClick={href === "#follow-up-gaps" ? event => { event.preventDefault(); setPanel("gaps"); requestAnimationFrame(() => document.getElementById("follow-up-gaps")?.scrollIntoView({ behavior: "smooth" })) } : undefined} className="rounded-xl border bg-card p-4 shadow-sm hover:bg-muted"><p className="text-sm">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{count}</p></Link>)}</div><RecordTabs value={panel} onChange={setPanel} tabs={[{value:"overview",label:"Overview",content:<><div className="grid gap-5 lg:grid-cols-2"><Section title={term("crm.activity.plural", "Activities by type", "{label} by type")}> <table className="w-full text-left text-sm"><thead><tr><th className="py-2">Type</th><th>Open now</th><th>Completed in period</th></tr></thead><tbody>{data.byType.map(row => <tr key={row.type} className="border-t"><th className="py-3 font-normal">{data.activityTypeName || row.type}</th><td>{row.open}</td><td>{row.completed}</td></tr>)}</tbody></table></Section>
      <Section title={<>Call outcomes in period</>}> {data.callOutcomes.length ? data.callOutcomes.map(row => <div key={row.outcome} className="flex justify-between gap-3 border-b py-2 text-sm"><span>{row.outcome.replaceAll("_", " ")}</span><strong>{row.count}</strong></div>) : <p className="text-sm text-muted-foreground">No completed calls in this selection.</p>}</Section></div></>},{value:"workload",label:"User workload",content:<><Section title={<>{scope === "team" ? "User workload" : "My workload"}</>}> <div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead><tr><th className="p-3">User</th><th className="p-3">Open</th><th className="p-3">Overdue</th><th className="p-3">Due today</th><th className="p-3">Completed in period</th></tr></thead><tbody>{staff?.items.map(row => <tr key={row.id} className="border-t"><th className="p-3 font-normal">{row.name || "Unnamed user"}<span className="ml-2 text-xs text-muted-foreground">{row.userType === "external" ? "External collaborator" : "Internal user"}</span>{row.status !== "ACTIVE" && <span className="ml-2 text-muted-foreground">({row.status})</span>}</th>{(["open", "overdue", "today", "completed"] as const).map(kind => <td key={kind} className="p-3"><Link className="underline" href={workLink(kind, row.id)}>{row[kind === "today" ? "dueToday" : kind]}</Link></td>)}</tr>)}</tbody></table></div>{staff?.total === 0 && <p>No users match this selection.</p>}<Pager page={staffPage} data={staff} loading={loading} setPage={setStaffPage} /></Section></>},{value:"gaps",label:"Follow-up gaps",content:<><Section id="follow-up-gaps" title={`Open ${term("crm.opportunity.plural", "opportunities")} with no open ${term("crm.activity.singular", "activity")}`} help={<div><p className="font-medium">Follow-up coverage</p>{`Uses the selected ${term("crm.opportunity.singular", "deal")} owner, across all ${term("crm.activity.singular", "activity")} types and dates. Archived pipelines, stages and ${term("crm.contact.plural", "customers")} are excluded. ${term("crm.activity.singular", "An activity", "The {label}")} must be linked directly to the ${term("crm.opportunity.singular", "opportunity")}; overdue open work still counts as assigned.`}</div>}>
        {gaps?.items.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div><Link className="font-medium underline" href={`/crm/opportunities/${row.id}`}>{row.title}</Link><p className="text-sm">{row.contact.name} Â· {row.assignee.name || "Unnamed staff"}</p><p className="text-xs text-muted-foreground">{row.pipeline.name} / {row.stage.name} Â· Expected close {formatDate(row.expectedCloseOn.slice(0, 10))}</p></div><Button variant="outline" asChild><Link href={`/crm/activities/new?opportunityId=${encodeURIComponent(row.id)}`}>Schedule follow-up</Link></Button></article>)}
        {gaps?.total === 0 && <p className="text-sm text-muted-foreground">No follow-up gaps in this selection.</p>}<Pager page={gapPage} data={gaps} loading={loading} setPage={setGapPage} />
      </Section></>}]}/></>}
  </section>
}
