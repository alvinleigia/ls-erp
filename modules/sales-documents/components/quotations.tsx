"use client"
import { startRequest } from "@/lib/start-request"
import { RecordDatasetFilter, useRecordDataset } from "@/components/erp/record-dataset"
import { datasetLabels } from "@/platform/reporting/record-dataset"
import { useDateFormatter } from "@/hooks/use-date-formatter"
import { DocumentAppearanceControls } from "@/platform/documents/appearance-controls"

import { useListState } from "@/components/erp/list-navigation"
import { SourceTaxInputs } from "@/platform/tax/source-inputs-controls"
import { useTerminology, useTerminologyReader } from "@/platform/terminology/provider"
import { withRecordView, useRecordView, AccessRecordForm, AccessSummarySection } from "@/platform/access/record-view"
import { QuotationPdfActions } from "./quotation-pdf-actions"
import { QuotationSummary } from "./quotation-summary"
import { DocumentLayoutEditor } from "@/platform/documents/layout-editor"
import { editableDocumentLayout, starterDocumentLayout } from "@/platform/documents/layout"
import { quotationLayoutCatalog } from "../quotation-layout-catalog"
import * as React from "react"
import { useBusinessModules } from "@/platform/module-provider"
import Link from "@/platform/access/link"
import { useListRouter as useRouter } from "@/components/erp/list-navigation"
import { getCoreRowModel, type ColumnDef } from "@tanstack/react-table"
import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/form-field"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Select, Checkbox } from "@/components/erp/controls"
import { Section } from "@/components/erp/section"
import { AccessPageHeader, AccessFormActions } from "@/platform/access/record-page"
import { Surface, pageClass } from "@/components/erp/page"
import { Pagination, TablePagination } from "@/components/erp/pagination"
import { RecordSelect } from "@/components/erp/record-select"
import { QuotationContentFields } from "./quotation-content"
import { useFormErrors } from "@/hooks/use-form-errors"
import { emptyQuotationContent, quotationContentSchema, type QuotationContent } from "../quotation-validation"
import type { QuotationCompanyDesign } from "../company-template"
import type { QuotationSnapshot } from "../quotation-service"

import type { AppSettingsPayload } from "@/types/scheduling"
import { formatDecimalCurrency } from "@/lib/formatting"
function useQuotationSettings() {
 const [settings, setSettings] = React.useState<AppSettingsPayload>()
 React.useEffect(() => { const controller = new AbortController(); request<{ settings: AppSettingsPayload }>("/api/settings/display", { signal: controller.signal }).then(row => setSettings(row.settings)).catch(() => {}); return () => controller.abort() }, [])
 return settings
}
const editableQuotation = (content: QuotationContent): QuotationContent => content.layout ? { ...content, layout: editableDocumentLayout(content.layout, quotationLayoutCatalog, content.appearance?.titleAlign) } : content
const templateBase = "/crm/configuration/quotation-templates"
async function request<T>(url: string, init?: RequestInit): Promise<T> { const response = await fetch(url, { cache: "no-store", ...init }), data = await response.json(); if (!response.ok) throw Object.assign(new Error(data.error || "Unable to load the document."), { response: data }); return data }
type Item = { id: string; name?: string; title?: string; version?: number; currency?: string; consideration?: string; documentId?: string; instalmentLabel?: string; plannedOn?: string | null; plannedAmount?: string }
export function OpportunityDocuments({ opportunityId }: { opportunityId: string }) {
  const { enabled } = useBusinessModules()
  return enabled("salesDocuments") ? <QuotationList opportunityId={opportunityId} /> : null
}
export function QuotationList({ opportunityId, all = false }: { opportunityId?: string; all?: boolean }) {
  const dataset = useRecordDataset("quotations"), instalments = !!dataset.value?.kind.endsWith("Instalments")
  const { formatDateOnly } = useDateFormatter()
  const term = useTerminology()
  const template = !opportunityId && !all, settings = useQuotationSettings()
  const [query, setQuery] = useListState(`quotation-${template ? "templates" : "documents"}`, "query", { pageIndex: 0, pageSize: 10 }), [search, setSearch] = useListState(`quotation-${template ? "templates" : "documents"}`, "search", "", { resetPages: true }), [archived, setArchived] = useListState(`quotation-${template ? "templates" : "documents"}`, "archived", "false", { resetPages: true })
  const [data, setData] = React.useState<{ items: Item[]; total: number; canManage?: boolean }>({ items: [], total: 0 }), [error, setError] = React.useState(""), [loading, setLoading] = React.useState(true)
  React.useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setLoading(true); setError("")
      const base = opportunityId ? `/api/crm/opportunities/${opportunityId}/quotations` : all ? "/api/crm/quotations" : "/api/crm/quotation-templates"
      request<typeof data>(`${base}?${new URLSearchParams({ page: String(query.pageIndex + 1), pageSize: String(query.pageSize), q: search, archived, ...(all && dataset.raw ? { dataset: dataset.raw } : {}) })}`, { signal: controller.signal }).then(setData).catch(error => { if (!controller.signal.aborted) { setError(error.message); setData({ items: [], total: 0 }) } }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 150)
    return () => { clearTimeout(timer); controller.abort() }
  }, [opportunityId, all, query, search, archived, dataset.raw])
  const columns = React.useMemo<ColumnDef<Item>[]>(() => [
    { id: "title", header: template ? "Template" : term("salesDocuments.quotation.singular", "Document"), cell: ({ row }) => <Link className="font-medium underline" href={template ? `${templateBase}/${row.original.id}` : `/crm/quotations/${row.original.documentId || row.original.id}`}>{row.original.name || row.original.title}</Link> },
    ...(instalments ? [
      { accessorKey: "instalmentLabel", header: "Instalment" },
      { id: "plannedOn", header: "Planned date", cell: ({ row }: { row: { original: Item } }) => <span className="whitespace-nowrap">{row.original.plannedOn ? formatDateOnly(row.original.plannedOn) : "Undated"}</span> },
      { id: "plannedAmount", header: "Planned amount", cell: ({ row }: { row: { original: Item } }) => formatDecimalCurrency(row.original.plannedAmount || "0", row.original.currency || "USD", settings) },
    ] : [{ accessorKey: "version", header: "Version" }]),
    ...(!template && !instalments ? [{ id: "amount", header: "Consideration", cell: ({ row }: { row: { original: Item } }) => formatDecimalCurrency(row.original.consideration || "0", row.original.currency || "USD", settings) }] : []),
  ], [template, settings, term, instalments, formatDateOnly])
  const table = useDataTable({ getRowId: row => row.id, data: data.items, columns, state: { pagination: query }, onPaginationChange: update => setQuery(previous => { const next = typeof update === "function" ? update(previous) : update; return next.pageSize !== previous.pageSize ? { ...next, pageIndex: 0 } : next }), manualPagination: true, pageCount: Math.max(1, Math.ceil(data.total / query.pageSize)), getCoreRowModel: getCoreRowModel() })
  const title = template ? term("salesDocuments.quotation.singular", "Quotation templates", "{label} templates")
    : instalments && dataset.value ? datasetLabels[dataset.value.kind] : term("salesDocuments.quotation.plural", "Quotations")
  const content = <>
    {all && <RecordDatasetFilter resource="quotations" />}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {(template || all) && <div className="flex flex-wrap gap-3"><Input aria-label={template ? "Search templates" : term("salesDocuments.quotation.plural", "Search quotations", "Search {label}")} placeholder={template ? "Search templates..." : term("salesDocuments.quotation.plural", "Search quotations...", "Search {label}...")} className="max-w-sm" value={search} onChange={event => { setSearch(event.target.value); setQuery(q => ({ ...q, pageIndex: 0 })) }} />{template && <Select aria-label="Template status" value={archived} onValueChange={value => { setArchived(value); setQuery(q => ({ ...q, pageIndex: 0 })) }}><option value="false">Active templates</option><option value="true">Archived templates</option></Select>}</div>}
    <DataTable table={table} loading={loading}
      emptyMessage={template ? "No templates found." : `No ${term("salesDocuments.quotation.plural", "quotations")} or ${term("paymentPlans.paymentPlan.plural", "payment plans")} yet.`}
      responsive={{
        label: title, rowLabel: row => row.name || row.title || row.id, stackedFields: "rows",
        columns: {
          title: { placement: "title" }, instalmentLabel: { placement: "subtitle" },
          version: { numeric: true }, amount: { numeric: true }, plannedAmount: { numeric: true },
        },
      }} />
    <TablePagination table={table} totalRows={data.total} loading={loading} />
  </>
  return template ? <div className={pageClass}><AccessPageHeader title={title} backHref="/crm/quotations" actions={data.canManage && <Button asChild><Link href={`${templateBase}/new`}>New template</Link></Button>} /><Surface>{content}</Surface></div> : all ? <div className={pageClass}><AccessPageHeader title={title} description={term("crm.opportunity.plural", "Saved sales documents for the opportunities you can access.", "Saved sales documents for the {label} you can access.")} actions={<Button asChild><Link href="/crm/opportunities">{term("crm.opportunity.plural", "Open opportunities", "Open {label}")}</Link></Button>} /><Surface>{content}</Surface></div> : <Section title="Sales documents" actions={<Button asChild><Link href={`/crm/quotations/new?opportunityId=${opportunityId}`}>{term("salesDocuments.quotation.singular", "New document", "New {label}")}</Link></Button>}>{content}</Section>
}

type Document = { recordAccess?: import("@/platform/access/record-actions").RecordAccess; archivedPdf: { issuedAt: string } | null; id: string; opportunityId: string; title: string; version: number; revision: number; snapshot: QuotationSnapshot; paymentPlansEnabled: boolean }
type Template = { id: string; name: string; content: QuotationContent; version: number; archived: boolean; canManage: boolean; paymentPlansEnabled: boolean }
export const QuotationEditor = withRecordView(QuotationEditorBody)
function QuotationEditorBody({ id, opportunityId: initialOpportunityId, template = false, revision, documentActions }: { id?: string; opportunityId?: string; template?: boolean; revision?: number; documentActions?: (document: { id: string; revision: number }, disabled: boolean) => React.ReactNode }) {
  const readTerm = useTerminologyReader()
  const term = useTerminology()
  const view = useRecordView()!
  const { loadAccess } = view
  const settings = useQuotationSettings()
  const modules = useBusinessModules()
  const [companyDesign, setCompanyDesign] = React.useState<QuotationCompanyDesign | null>(null)
  const [companyDesignVersion, setCompanyDesignVersion] = React.useState<number | null>()
  const [paymentPlans, setPaymentPlans] = React.useState(false)
  const { errors, setErrors, setErrorsFromResponse, clearErrors } = useFormErrors()
  const router = useRouter(), [opportunityId, setOpportunityId] = React.useState(initialOpportunityId || "")
  const [value, setValue] = React.useState<QuotationContent>(emptyQuotationContent), [name, setName] = React.useState(""), [archived, setArchived] = React.useState(false)
  const [version, setVersion] = React.useState<number>(), [document, setDocument] = React.useState<Document | null>(null), [context, setContext] = React.useState<{ label: string; value: string }[]>([])
  const [error, setError] = React.useState(""), [loading, setLoading] = React.useState(true), [failed, setFailed] = React.useState(false), [saving, setSaving] = React.useState(false), [canManage, setCanManage] = React.useState(false)
  const [templateId, setTemplateId] = React.useState(""), [confirm, setConfirm] = React.useState<"template" | "archive" | "layout" | null>(null)
  React.useEffect(() => startRequest(signal => {
    setLoading(true); setFailed(false); setError("")
    async function load() {
      if (template) {
        if (id) { const row = await request<Template>(`/api/crm/quotation-templates/${id}`, { signal }); if (signal.aborted) return; setValue(editableQuotation(row.content)); setName(row.name); setVersion(row.version); setArchived(row.archived); setCanManage(row.canManage); setPaymentPlans(row.paymentPlansEnabled) }
        else { const row = await request<{ canManage: boolean; paymentPlansEnabled: boolean }>("/api/crm/quotation-templates?pageSize=1", { signal }); if (signal.aborted) return; setCanManage(row.canManage); setPaymentPlans(row.paymentPlansEnabled); const display = await request<{ settings: AppSettingsPayload }>("/api/settings/display", { signal }); if (signal.aborted) return; setValue({ ...emptyQuotationContent, currency: display.settings.currency || "USD" }) }
      } else if (id) {
        const row = await request<Document>(`/api/crm/quotations/${id}${revision ? `?revision=${revision}` : ""}`, { signal }); if (signal.aborted) return; setPaymentPlans(row.paymentPlansEnabled); setDocument(row); loadAccess(row.recordAccess); setOpportunityId(row.opportunityId); setValue(editableQuotation(row.snapshot.content)); setCompanyDesign(row.snapshot.companyDesign??null); setCompanyDesignVersion(undefined); setVersion(row.version); setContext(row.snapshot.context)
      } else {
        if (!initialOpportunityId) throw new Error(readTerm("crm.opportunity.singular", "Open an opportunity and choose New document.", "Open an {label} and choose New document."))
        const row = await request<{ companyDesign: QuotationCompanyDesign | null; content: QuotationContent; context: typeof context; paymentPlansEnabled: boolean }>(`/api/crm/opportunities/${initialOpportunityId}/quotations/defaults`, { signal }); if (signal.aborted) return; setPaymentPlans(row.paymentPlansEnabled); setValue(editableQuotation(row.content)); setCompanyDesign(row.companyDesign); setCompanyDesignVersion(row.companyDesign?.version); setContext(row.context)
      }
    }
    load().catch(error => { if (!signal.aborted) { setError(error.message); setFailed(true) } }).finally(() => { if (!signal.aborted) setLoading(false) })
  }), [loadAccess, readTerm, id, template, initialOpportunityId, revision])
  const plansEnabled = paymentPlans && modules.enabled("paymentPlans")
  const scheduleLocked = !plansEnabled && value.instalments.length > 0
  const unavailable = !modules.enabled("salesDocuments")
  const oldVersion = !!document && document.revision !== document.version
  const back = template ? templateBase : opportunityId ? `/crm/opportunities/${opportunityId}` : "/crm/opportunities"
  async function save(event: React.FormEvent) {
    event.preventDefault(); setError(""); clearErrors()
    const parsed = quotationContentSchema.safeParse(value)
    if (!parsed.success) {
      const top: Record<string, string> = { title: "quote-title", currency: "quote-currency", supplierName: "supplier", website: "website", bookingDate: "booking-date", validUntil: "valid-until", registration: "registration", registrationUrl: "registration-url", logoDataUrl: "quote-logo", discount: "discount", terms: "quote-terms" }
      const prefixes: Record<string, string> = { lines: "line", charges: "charge", instalments: "instalment", details: "detail" }
      setErrors(Object.fromEntries(parsed.error.issues.map(issue => { const [root, index, field] = issue.path; const key = root === "bank" ? `bank-${String(index)}` : prefixes[String(root)] && field ? `${prefixes[String(root)]}-${String(field)}-${String(index)}` : top[String(root)] || String(root); return [key, issue.message] })))
      setError(parsed.error.issues[0].message); return
    }
    setSaving(true)
    try {
      const url = template ? `/api/crm/quotation-templates${id ? `/${id}` : ""}` : id ? `/api/crm/quotations/${id}` : `/api/crm/opportunities/${opportunityId}/quotations`
      const row = await request<{ id: string; version: number }>(url, { method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: value, version, ...(template ? { name, archived } : { ...(templateId ? {templateId} : {}), ...(companyDesignVersion !== undefined ? {companyDesignVersion,...(companyDesignVersion&&companyDesign?.scope?{companyDesignScope:{key:companyDesign.scope.key,id:companyDesign.scope.id}}:{})} : {}) }) }) })
      if (!id) router.push(template ? `${templateBase}/${row.id}` : `/crm/quotations/${row.id}`)
      else { setVersion(row.version); if (!template) { const saved = await request<Document>(`/api/crm/quotations/${id}`); setDocument(saved); loadAccess(saved.recordAccess); setValue(editableQuotation(saved.snapshot.content)); setCompanyDesign(saved.snapshot.companyDesign??null); setCompanyDesignVersion(undefined); setContext(saved.snapshot.context) } view.done() }
    } catch (error) { setErrorsFromResponse((error as { response?: { details?: { fieldErrors?: Record<string, string[]> } } }).response); setError((error as Error).message) } finally { setSaving(false) }
  }
  async function applyTemplate() {
    setConfirm(null); setSaving(true); setError("")
    try { const row = await request<Template>(`/api/crm/quotation-templates/${templateId}`); if (!plansEnabled && row.content.instalments.length) throw new Error(term("paymentPlans.paymentPlan.singular", "This template contains a payment plan.", "This template contains a {label}.") + " " + term("salesDocuments.quotation.singular", "Enable Payment Plans or choose a quotation-only template.", "Enable Payment Plans or choose a {label}-only template.")); setValue(editableQuotation({ ...row.content, bank: value.bank, currency: value.currency, bookingDate: value.bookingDate, validUntil: value.validUntil, ...(companyDesign?{layout:value.layout,appearance:value.appearance}:{}) })) } catch (error) { setError((error as Error).message) } finally { setSaving(false) }
  }
  async function applyCompanyDesign() {
    setSaving(true); setError("")
    try {
      const row = await request<{ companyDesign: QuotationCompanyDesign | null; content: QuotationContent }>(`/api/crm/opportunities/${opportunityId}/quotations/defaults`)
      if (!row.companyDesign) throw new Error("No enabled quotation template is published for this project or its issuing company. Ask an administrator to configure Settings > Document templates > Quotation.")
      setCompanyDesign(row.companyDesign); setCompanyDesignVersion(row.companyDesign.version)
      setValue(previous => editableQuotation({ ...previous, layout: row.content.layout, appearance: row.content.appearance }))
    } catch (error) { setError((error as Error).message) } finally { setSaving(false) }
  }
  async function previewLayout(){
    if(!value.layout)return
    setSaving(true);setError("")
    try{const r=await fetch('/api/crm/quotation-layout/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({layout:value.layout,...(opportunityId&&!template?{opportunityId}:{}),...(value.appearance?{appearance:value.appearance}:{})})});if(!r.ok)throw Error((await r.json()).error);const url=URL.createObjectURL(await r.blob()),link=window.document.createElement('a');link.href=url;link.download='quotation-layout-sample.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setError((e as Error).message)}finally{setSaving(false)}
  }
  const editable = !failed && !unavailable && !scheduleLocked && !oldVersion && (!template || canManage)
  if (loading) return <p>Loading document…</p>
  return <div className={pageClass}>
    <AccessPageHeader title={template ? id ? name || term("salesDocuments.quotation.singular", "Quotation template", "{label} template") : term("salesDocuments.quotation.singular", "New quotation template", "New {label} template") : id ? `${document?.title || term("salesDocuments.quotation.singular", "Quotation")} · version ${document?.revision}` : term("salesDocuments.quotation.singular", "New quotation", "New {label}")} backHref={back} actions={<AccessFormActions form="quotation-form" cancelHref={back} saving={saving} disabled={failed || unavailable || scheduleLocked || oldVersion} canSave={!template || canManage} saveLabel={template ? "Save template" : id ? "Save new version" : term("salesDocuments.quotation.singular", "Save document", "Save {label}")}>{document && documentActions?.(document, view.editing || saving || unavailable || failed)}{document && modules.can("quotations.export") && <QuotationPdfActions key={`${document.id}-${document.revision}`} id={document.id} revision={document.revision} issued={!!document.archivedPdf} letterheadAvailable={!!value.layout&&!!value.appearance?.letterhead&&(!document.archivedPdf||!!(document.archivedPdf as {letterhead?:boolean}).letterhead)} canIssue={modules.can("quotations.edit")} disabled={view.editing || saving || unavailable} onIssued={async () => setDocument(await request<Document>(`/api/crm/quotations/${document.id}?revision=${document.revision}`))} />}</AccessFormActions>} />

    {document && <p className="text-sm text-muted-foreground">{document.archivedPdf ? "Issued version: downloads use the archived PDF. Edits create a new draft version." : "Draft version: preview it or issue it to preserve the exact PDF."}</p>}
    {scheduleLocked && <p className="rounded-lg border p-4 text-sm">Payment Plans is disabled. This saved schedule is read-only. Enable Payment Plans to make changes.</p>}
    {unavailable && !modules.loading && <p role="alert">Sales Documents is not enabled.</p>}
    {oldVersion && <p className="text-sm">This saved version is read-only. <Link className="underline" href={`/crm/quotations/${id}`}>Edit the latest version</Link>.</p>}
    {document && <Pagination page={document.revision} pageSize={1} total={document.version} label={term("salesDocuments.quotation.singular", "Document versions", "{label} versions")} onPageChange={number => router.push(`/crm/quotations/${id}?revision=${number}`)} />}
    <AccessRecordForm id="quotation-form" onSubmit={save} initialSection={template ? "Template configuration" : "Document details"} saving={saving} disabled={!editable} error={error} fingerprint={{ value, name, archived, templateId }} saveLabel={template ? "Save template" : "Save new version"}
      overview={<QuotationSummary value={value} snapshot={document?.snapshot} section="overview" overviewSections={["document", "context", "additional", "totals"]} canEdit={editable} name={template ? name : undefined} archived={archived} />}
      tabs={[
        ...(document ? [{ value: "customers", label: "Customers", content: <QuotationSummary value={value} snapshot={document.snapshot} section="overview" overviewSections={["customers"]} canEdit={editable} /> }] : []),
        ...(document ? [{value:"tax",label:"Tax preparation",content:<SourceTaxInputs key={`${document.id}-${document.revision}`} endpoint={`/api/crm/quotations/${document.id}/tax-inputs`} revision={document.revision}/>}]:[]),
        { value: "pricing", label: "Pricing and charges", content: <QuotationSummary value={value} snapshot={document?.snapshot} section="pricing" canEdit={editable} /> },
        ...(plansEnabled || value.instalments.length ? [{ value: "payments", label: term("paymentPlans.paymentPlan.singular", "Payment plan"), content: <QuotationSummary value={value} snapshot={document?.snapshot} section="payments" canEdit={editable} /> }] : []),
        { value: "terms", label: "Bank and terms", content: <QuotationSummary value={value} snapshot={document?.snapshot} section="terms" canEdit={editable} /> },
        { value: "layout", label: "PDF layout", content: <AccessSummarySection title="PDF layout" fields={[{label:"Layout",value:document?.snapshot.companyDesign?`${document.snapshot.companyDesign.scope?`Project design: ${document.snapshot.companyDesign.scope.name}`:"Company design"} - version ${document.snapshot.companyDesign.version}`:value.layout?"Saved custom layout":"Standard layout"}]} canEdit={editable}><p>Saved versions retain their layout and accepted values. Issued downloads use the archived file.</p></AccessSummarySection> },
      ]}>
    {template && <Section title="Template configuration"><div className="max-w-md space-y-4"><FormField id="template-name" label="Template name" error={errors.name}><Input id="template-name" required maxLength={150} value={name} disabled={!canManage || saving} onChange={event => setName(event.target.value)} /></FormField><label className="flex items-center gap-2 text-sm"><Checkbox checked={archived} disabled={!canManage || saving} onChange={event => event.target.checked ? setConfirm("archive") : setArchived(false)} />Archived</label></div></Section>}
    {!template && !oldVersion && !scheduleLocked && <Section title="Start from a template" description={`Applying a template replaces document contents. ${term("crm.contact.singular", "Customer")} and linked record details are retained.`}><div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end"><FormField id="quotation-template" label="Template" className="min-w-0 flex-1"><RecordSelect id="quotation-template" endpoint="/api/crm/quotation-templates" value={templateId} onChange={setTemplateId} disabled={saving || failed} /></FormField><Button type="button" variant="outline" disabled={!templateId || saving || failed} onClick={() => setConfirm("template")}>Apply template</Button></div></Section>}
    {context.length > 0 && <Section title="Linked records"><dl className="grid gap-3 sm:grid-cols-3">{context.map(item => <div key={item.label}><dt className="text-sm text-muted-foreground">{item.label}</dt><dd>{item.value}</dd></div>)}</dl></Section>}
    <Section title="PDF layout" description="Company and project quotation designs are published in Settings > Document templates > Quotation. The nearest project override takes priority. Loading a design changes presentation only; save a new version to keep it." help={(value.layout) && <div><p className="font-medium">PDF layout preview</p>The sample uses example data. Preview a saved version for its actual customer, prices, instalments, logo and registration QR. Layout editing never records a payment.</div>}>{!template&&<div className="mb-4 flex flex-wrap items-center gap-3"><span className="text-sm text-muted-foreground">{companyDesign?`${companyDesign.scope?`Project design: ${companyDesign.scope.name}`:"Company design"} - version ${companyDesign.version}`:"No published design selected"}</span><Button type="button" variant="outline" disabled={!editable||saving} onClick={applyCompanyDesign}>Load current design</Button></div>}<label className="flex items-center gap-2 text-sm"><Checkbox checked={!!value.layout} disabled={!editable||saving} onChange={event=>{if(event.target.checked)setValue({...value,layout:editableDocumentLayout(starterDocumentLayout(quotationLayoutCatalog),quotationLayoutCatalog,value.appearance?.titleAlign)});else setConfirm("layout")}}/>Use a custom PDF layout</label>{value.layout&&<div className="mt-4 space-y-4"><DocumentAppearanceControls value={value.appearance} disabled={!editable||saving} onChange={appearance=>setValue({...value,appearance})}/><DocumentLayoutEditor value={value.layout} catalog={quotationLayoutCatalog} documentTitle={value.title} appearance={value.appearance} disabled={!editable||saving} onChange={layout=>setValue({...value,layout})}/><Button type="button" variant="outline" disabled={saving||!editable} onClick={previewLayout}>Download layout sample</Button></div>}</Section>
    <QuotationContentFields paymentPlansEnabled={plansEnabled} errors={errors} settings={document?.snapshot || settings} value={value} onChange={setValue} disabled={saving || failed || unavailable || scheduleLocked || oldVersion || (template && !canManage)} template={template} onError={setError} />
  </AccessRecordForm><Dialog open={!!confirm} onOpenChange={open => !open && setConfirm(null)}><DialogContent><DialogHeader><DialogTitle>{confirm === "layout" ? "Use the standard PDF layout?" : confirm === "archive" ? "Archive this template?" : "Apply this template?"}</DialogTitle><DialogDescription>{confirm === "layout" ? "This removes the unsaved custom layout. Previously saved versions and issued files stay unchanged." : confirm === "archive" ? "The template will be unavailable for new documents after you save. Existing versions are preserved." : "This replaces your current document fields. Previously saved versions remain unchanged."}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button><Button onClick={() => confirm === "layout" ? (setValue(({layout: _layout, appearance: _appearance, ...rest})=>{void _layout;void _appearance;return rest}),setCompanyDesign(null),setCompanyDesignVersion(null),setConfirm(null)) : confirm === "archive" ? (setArchived(true), setConfirm(null)) : void applyTemplate()}>{confirm === "layout" ? "Use standard layout" : confirm === "archive" ? "Archive" : "Apply template"}</Button></DialogFooter></DialogContent></Dialog></div>
}
