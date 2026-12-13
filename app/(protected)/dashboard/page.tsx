"use client"
import { DonutFrame, DonutKey } from "@/components/erp/donut"
import { statusColor } from "@/components/erp/status-badge"
import { barTooltip, chartAxis, chartColors, chartGrid, chartTooltip } from "@/components/erp/chart-theme"
import { MetricCard } from "@/components/erp/metric-card"
import { SectionTabs } from "@/components/erp/section-tabs"
import { useListState } from "@/components/erp/list-navigation"

import * as React from "react"
import { PageHeader, pageClass, Surface, Filters } from "@/components/erp/page"
import { Section } from "@/components/erp/section"
import { Select } from "@/components/erp/controls"
import { Button } from "@/components/ui/button"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  ChartNoAxesColumn,
  ChartPie,
  ChartSpline,
  PackageSearch,
  CalendarClockIcon,
  CreditCardIcon,
  ScissorsIcon,
  UsersIcon,
} from "lucide-react"
import type { DateRange } from "react-day-picker"

import { DateRangePicker } from "@/components/date-range-picker"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { formatCurrencyFromCents } from "@/lib/formatting"
import type { AppSettingsPayload } from "@/types/scheduling"
import { useBusinessModules } from "@/platform/module-provider"
import { SalesWidgets } from "@/application/dashboard/sales-widgets"
import { AttributionFilters, emptyAttributionFilters } from "@/platform/collaborators/report-controls"
import { attributionQuery, type AttributionFilter } from "@/platform/collaborators/report-validation"
import type { SalesDashboard, DashboardFilterContext } from "@/application/dashboard/types"

type DashboardSummary = {
  stockOffice: {name:string;companyName:string;active:boolean}|null
  sales: SalesDashboard
  salesFilters: DashboardFilterContext
  visibility: {
    appointments: boolean
    leaves: boolean
    services: boolean
    inventory: boolean
  }
  range: {
    label: string
    startDate: string
    endDate: string
  }
  kpis: {
    revenueCents: number
    revenueTodayCents: number
    appointments: number
    appointmentsToday: number
    distinctCustomers: number
    pendingLeaves: number
    activeServices: number
    activeStaff: number
  }
  series: {
    daily: Array<{
      date: string
      label: string
      revenueCents: number
      bookings: number
    }>
  }
  appointmentStatus: Array<{
    status: string
    count: number
  }>
  topServices: Array<{
    serviceId: string
    name: string
    bookings: number
    revenueCents: number
  }>
  staffUtilization: Array<{
    staffProfileId: string
    name: string
    bookings: number
    bookedMinutes: number
    utilizationPercent: number
  }>
  upcomingAppointments: Array<{
    id: string
    startAt: string
    status: string
    customerName: string
    staffName: string
    serviceName: string
    priceCents: number
  }>
  lowStock: Array<{
    id: string
    sku: string
    name: string
    categoryName: string
    onHandQty: number
    reorderPoint: number
    reorderQty: number
  }>
  generatedAt: string
}

const normalizeStatusLabel = (status: string) =>
  status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")

const parseDateOnlyLocal = (value: string) => {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1)
}

const toDateOnlyLocal = (value: Date) => {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, "0")
  const day = String(value.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function MobileColumn({ children }: { children: string }) {
  return <span aria-hidden="true" className="block text-xs font-normal text-muted-foreground sm:hidden">{children}</span>
}

export default function DashboardPage() {
  const { flags, permissions, loading: modulesLoading } = useBusinessModules()
  const [attribution, setAttribution] = useListState<AttributionFilter>("dashboard", "attribution", emptyAttributionFilters, { resetPages: true })
  const attributionParams = new URLSearchParams(attributionQuery(attribution)).toString()
  const [range, setRange] = useListState<"today" | "week" | "month" | "custom">("dashboard", "range", "week", { resetPages: true })
  const [refresh, setRefresh] = React.useState(0)
  const [appliedCustom, setAppliedCustom] = useListState<DateRange | undefined>("dashboard", "appliedCustom", undefined, { kind: "date-range", resetPages: true })
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>()
  const [settings, setSettings] = React.useState<
    Pick<
      AppSettingsPayload,
      "currency" | "currencySymbolPlacement" | "locale" | "numberFormat" | "firstDayOfWeek" | "timeZone"
    >
  >({})
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const { formatDate } = useDateFormatter()

  React.useEffect(() => {
    let mounted = true
    fetch("/api/settings/display", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null
        const data = (await response.json()) as { settings?: AppSettingsPayload }
        return data.settings ?? null
      })
      .then((data) => {
        if (!mounted || !data) return
        setSettings({
          currency: data.currency,
          currencySymbolPlacement: data.currencySymbolPlacement,
          locale: data.locale,
          numberFormat: data.numberFormat,
          firstDayOfWeek: data.firstDayOfWeek,
          timeZone: data.timeZone,
        })
      })
      .catch(() => undefined)

    return () => {
      mounted = false
    }
  }, [])

  React.useEffect(() => {
    if (modulesLoading) return
    const controller = new AbortController()
    const query = new URLSearchParams({ range, ...Object.fromEntries(new URLSearchParams(attributionParams)) })
    if (range === "custom" && appliedCustom?.from && appliedCustom?.to) {
      query.set("startDate", toDateOnlyLocal(appliedCustom.from))
      query.set("endDate", toDateOnlyLocal(appliedCustom.to))
    }

    setLoading(true)
    setError(null)

    fetch(`/api/dashboard/summary?${query.toString()}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null
          throw new Error(body?.error || "Unable to load dashboard")
        }
        return (await response.json()) as DashboardSummary
      })
      .then((data) => {
        if (controller.signal.aborted) return
        setSummary(data)
      })
      .catch((fetchError) => {
        if (controller.signal.aborted) return
        setError(fetchError instanceof Error ? fetchError.message : "Unable to load dashboard")
      })
      .finally(() => {
        if (controller.signal.aborted) return
        setLoading(false)
      })

    return () => {
      controller.abort()
    }
  }, [range, appliedCustom, refresh, flags, permissions, modulesLoading, attributionParams])

  const rangeText = React.useMemo(() => {
    if (!summary?.range) return ""
    const from = parseDateOnlyLocal(summary.range.startDate)
    const to = parseDateOnlyLocal(summary.range.endDate)
    return `${formatDate(from)} - ${formatDate(to)}`
  }, [formatDate, summary])

  const revenueSeries = React.useMemo(
    () =>
      (summary?.series.daily ?? []).map((row) => ({
        ...row,
        revenue: Number((row.revenueCents / 100).toFixed(2)),
      })),
    [summary]
  )

  const headerCards = React.useMemo(() => {
    if (!summary) return []
    return [
      {
        label: "Revenue",
        accent: "teal" as const,
        visible: summary.visibility.appointments,
        value: formatCurrencyFromCents(summary.kpis.revenueCents, settings),
        hint: `Today ${formatCurrencyFromCents(summary.kpis.revenueTodayCents, settings)}`,
        icon: CreditCardIcon,
      },
      {
        label: "Appointments",
        accent: "blue" as const,
        visible: summary.visibility.appointments,
        value: String(summary.kpis.appointments),
        hint: `Today ${summary.kpis.appointmentsToday}`,
        icon: CalendarClockIcon,
      },
      {
        label: "Unique customers",
        accent: "violet" as const,
        visible: summary.visibility.appointments,
        value: String(summary.kpis.distinctCustomers),
        hint: `${summary.kpis.activeStaff} active staff`,
        icon: UsersIcon,
      },
      {
        label: "Pending leaves",
        accent: "amber" as const,
        visible: summary.visibility.leaves,
        value: String(summary.kpis.pendingLeaves),
        hint: "Awaiting approval",
        icon: CalendarClockIcon,
      },
      {
        label: "Active services",
        accent: "teal" as const,
        visible: summary.visibility.services,
        value: String(summary.kpis.activeServices),
        hint: "Available services",
        icon: ScissorsIcon,
      },
    ].filter(card => card.visible)
  }, [settings, summary])

  const formatUpcomingDate = React.useCallback(
    (value: string) => formatDate(value),
    [formatDate]
  )

  const hasSales = !!summary && Object.values(summary.sales).some(Boolean)
  const hasPeriod = !!summary && (summary.visibility.appointments || hasSales)

  const formatUpcomingTime = React.useCallback(
    (value: string) =>
      new Date(value).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: settings.timeZone,
      }),
    [settings.timeZone]
  )


  return (
    <div className={`${pageClass} [contain:inline-size]`}>
      <PageHeader title="Dashboard" description="Business activity, bookings and operational summaries."  help={(!(loading || modulesLoading)) && (!(error)) && (summary) && (Object.keys(attributionQuery(attribution)).length > 0) && <div><p className="font-medium">Dashboard filters</p>Sales filters apply to CRM and document widgets and project sales counts. Operational and project-directory totals keep their own scope. User type follows the current sales owner or activity assignee; partner origin follows saved source evidence.</div>}/>
      <Surface className="flex flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="flex flex-wrap items-center gap-2">
          {!modulesLoading && hasPeriod && <>
          <Select aria-label="Period" value={range} onValueChange={value => {
            setRange(value as typeof range)
            if (value !== "custom") { setDateRange(undefined); setAppliedCustom(undefined) }
          }}>
            <option value="today">Today</option><option value="week">This week</option><option value="month">This month</option>
            {range === "custom" && <option value="custom">Custom range</option>}
          </Select>
          <DateRangePicker value={dateRange} numberOfMonths={1} placeholder="Custom date range" onChange={next => {
            setDateRange(next)
            if (next?.from && next?.to) { setAppliedCustom(next); setRange("custom") }
          }} />
          </>}
          {!modulesLoading && (hasSales || Object.keys(attributionQuery(attribution)).length > 0) && <Filters label="Sales filters" activeCount={Object.keys(attributionQuery(attribution)).length} onReset={() => setAttribution(emptyAttributionFilters)}><AttributionFilters value={attribution} onChange={setAttribution} choicesEndpoint={`/api/dashboard/sales-attribution-choices?${new URLSearchParams({range,...Object.fromEntries(new URLSearchParams(attributionParams)),...(range === "custom" && appliedCustom?.from && appliedCustom?.to ? {startDate:toDateOnlyLocal(appliedCustom.from),endDate:toDateOnlyLocal(appliedCustom.to)} : {})})}`} canFilterOrigin={summary?.salesFilters.canFilterOrigin ?? false} responsibleLabel="Sales owner / assigned user type" /></Filters>}
          <Button variant="outline" onClick={() => setRefresh(value => value + 1)} disabled={loading}>Refresh</Button>
        </div>
        {!modulesLoading && hasPeriod && <p className="text-sm text-muted-foreground">{rangeText || "Choose a period to view metrics."}</p>}
      </Surface>
      {loading || modulesLoading ? <p role="status" className="text-sm text-muted-foreground">Loading metrics...</p> : error ? <Surface><p role="alert" className="text-sm text-destructive">{error}</p></Surface> : summary && <>{!hasSales && !Object.values(summary.visibility).some(Boolean) && <Surface>
          <p className="font-medium">No dashboard summaries available for your current modules.</p>
          <p className="text-sm text-muted-foreground">Open a module from the sidebar to get started.</p>
        </Surface>}{summary.salesFilters.omitted.map(message => <p key={message} role="status" className="text-sm text-muted-foreground">{message}</p>)}<SectionTabs scope="dashboard-sections" keepMounted tabs={[...(summary.sales.enquiries || summary.sales.opportunities || summary.sales.activities?[{value:"sales",label:"CRM and sales",content:<><SalesWidgets data={summary.sales} settings={settings} context={summary.salesFilters} section="crm"/></>}]:[]),...(summary.sales.projects?[{value:"projects",label:"Projects",content:<><SalesWidgets data={summary.sales} settings={settings} context={summary.salesFilters} section="projects"/></>}]:[]),...(summary.sales.quotations || summary.sales.paymentPlans?[{value:"documents",label:"Sales documents",content:<><SalesWidgets data={summary.sales} settings={settings} context={summary.salesFilters} section="documents"/></>}]:[]),...(Object.values(summary.visibility).some(Boolean)?[{value:"operations",label:"Operations",content:<>{headerCards.length > 0 && <div className="erp-metric-grid">
          {headerCards.map(card => <MetricCard key={card.label} label={card.label} value={card.value} hint={card.hint} icon={card.icon} accent={card.accent} />)}
        </div>}
{summary.visibility.appointments && <section className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Section icon={ChartSpline} title="Revenue trend" description="Revenue and booking volume by day" className="grid grid-rows-[auto_1fr]"><div className="h-full min-h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries}>
                <defs>
                  <linearGradient id="dashboardRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColors[1]} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={chartColors[1]} stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...chartGrid} />
                <XAxis dataKey="label" {...chartAxis} />
                <YAxis {...chartAxis} />
                <Tooltip
                  {...chartTooltip}
                  formatter={(value, name) => {
                    if (name === "revenue") {
                      return [formatCurrencyFromCents(Math.round(Number(value) * 100), settings), "Revenue"]
                    }
                    return [String(value), "Bookings"]
                  }}
                />
                <Area dot={revenueSeries.length <= 31 ? { r: 3, fill: chartColors[1], stroke: "var(--card)", strokeWidth: 1.5 } : false} isAnimationActive={false} type="monotone" dataKey="revenue" stroke={chartColors[1]} strokeWidth={2} fill="url(#dashboardRevenueFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div></Section>

        <Section icon={ChartPie} title="Appointment status mix" description="Status distribution in selected range">
          <DonutFrame total={summary.kpis.appointments}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie isAnimationActive={false} data={summary?.appointmentStatus ?? []} dataKey="count" nameKey="status" innerRadius="57%" outerRadius="86%" paddingAngle={2}>
                  {(summary?.appointmentStatus ?? []).map(row => (
                    <Cell key={row.status} fill={statusColor(row.status)} stroke="var(--card)" />
                  ))}
                </Pie>
                <Tooltip {...chartTooltip} formatter={(value, name) => [value, normalizeStatusLabel(String(name || "Status"))]} />
              </PieChart>
            </ResponsiveContainer>
          </DonutFrame>
          <ul className="space-y-2">
            {summary.appointmentStatus.map(row => (
              <DonutKey key={row.status} color={statusColor(row.status)} label={normalizeStatusLabel(row.status)}>{row.count}</DonutKey>
            ))}
          </ul>
        </Section>
      </section>}
{summary.visibility.appointments && <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Section icon={ChartNoAxesColumn} title="Daily bookings" description="Booking count by day"><div className="h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={summary?.series.daily ?? []}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                barCategoryGap="18%"
              >
                <CartesianGrid {...chartGrid} />
                <XAxis dataKey="label" {...chartAxis} />
                <YAxis {...chartAxis} allowDecimals={false} />
                <Tooltip {...barTooltip} />
                <Bar isAnimationActive={false} dataKey="bookings" maxBarSize={44} fill={chartColors[0]} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div></Section>

        <Section icon={UsersIcon} title="Staff load" description="Booked time in selected range (8h/day baseline)"><div className="space-y-3">
            {(summary?.staffUtilization ?? []).length === 0 ? (
              <div className="text-sm text-muted-foreground">No staff bookings in selected range.</div>
            ) : (
              (summary?.staffUtilization ?? []).map((staff) => (
                <div key={staff.staffProfileId} className="rounded-xl border bg-muted/20 px-3 py-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{staff.name}</span>
                    <span className="text-xs text-muted-foreground">{staff.bookings} bookings</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-chart-2" style={{ width: `${staff.utilizationPercent}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {Math.round(staff.bookedMinutes / 60)}h {staff.bookedMinutes % 60}m booked ({staff.utilizationPercent}%)
                  </div>
                </div>
              ))
            )}
          </div></Section>
      </section>}
{(summary.visibility.appointments || summary.visibility.inventory) && <section className={`grid gap-6 ${summary.visibility.appointments && summary.visibility.inventory ? "xl:grid-cols-3" : ""}`}>
        {summary.visibility.appointments && <Section icon={CalendarClockIcon} title="Upcoming appointments" description="Next confirmed/scheduled slots" className={summary.visibility.inventory ? "xl:col-span-2" : undefined}><div className="overflow-x-auto">
            <table className="erp-table max-sm:block sm:min-w-[32rem]">
              <thead className="max-sm:sr-only">
                <tr className="border-b">
                  <th>Date</th>
                  <th>Time</th>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Staff</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody className="max-sm:block">
                {(summary?.upcomingAppointments ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center text-muted-foreground">No upcoming appointments.</td>
                  </tr>
                ) : (
                  (summary?.upcomingAppointments ?? []).map((row) => (
                    <tr key={row.id} className="border-b last:border-0 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-2 max-sm:py-3 max-sm:first:pt-0 max-sm:last:pb-0 max-sm:[&>td]:p-0 max-sm:[&>td]:text-left max-sm:[overflow-wrap:anywhere]">
                      <td className="text-muted-foreground"><MobileColumn>Date</MobileColumn>{formatUpcomingDate(row.startAt)}</td>
                      <td className="text-muted-foreground"><MobileColumn>Time</MobileColumn>{formatUpcomingTime(row.startAt)}</td>
                      <td className="font-medium"><MobileColumn>Customer</MobileColumn>{row.customerName}</td>
                      <td className="text-muted-foreground"><MobileColumn>Service</MobileColumn>{row.serviceName}</td>
                      <td className="text-muted-foreground"><MobileColumn>Staff</MobileColumn>{row.staffName}</td>
                      <td className="text-right font-semibold"><MobileColumn>Value</MobileColumn>{formatCurrencyFromCents(row.priceCents, settings)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div></Section>}

        {summary.visibility.inventory && <Section icon={PackageSearch} title="Low stock alerts" description={summary.stockOffice ? `Stock office: ${summary.stockOffice.companyName} / ${summary.stockOffice.name}${summary.stockOffice.active ? "" : " (Closed)"}. Products at or below reorder point.` : "Products at or below reorder point"} descriptionDisplay="inline"><div className="space-y-3">
            {(summary?.lowStock ?? []).length === 0 ? (
              <div className="text-sm text-muted-foreground">No low stock items.</div>
            ) : (
              (summary?.lowStock ?? []).map((item) => (
                <div key={item.id} className="rounded-xl border bg-muted/20 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">{item.name}</span>
                    <span className="text-xs text-muted-foreground">{item.sku}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">{item.categoryName}</div>
                  <div className="mt-2 text-xs">
                    On hand <span className="font-semibold text-foreground">{item.onHandQty}</span> / Reorder point{" "}
                    <span className="font-semibold text-foreground">{item.reorderPoint}</span>
                  </div>
                </div>
              ))
            )}
          </div></Section>}
      </section>}
{summary.visibility.appointments && summary.visibility.services && <Section icon={ScissorsIcon} title="Top services" description="Revenue leaders in selected range"><div className="overflow-x-auto">
          <table className="erp-table max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5">
            <thead>
              <tr className="border-b">
                <th>Service</th>
                <th className="text-right">Bookings</th>
                <th className="text-right">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {(summary?.topServices ?? []).length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-5 text-center text-muted-foreground">No service sales in selected range.</td>
                </tr>
              ) : (
                (summary?.topServices ?? []).map((row) => (
                  <tr key={row.serviceId} className="border-b last:border-0">
                    <td className="font-medium">{row.name}</td>
                    <td className="text-right">{row.bookings}</td>
                    <td className="text-right font-semibold">{formatCurrencyFromCents(row.revenueCents, settings)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div></Section>}</>}]:[])]}/></>}
    </div>
  )
}
