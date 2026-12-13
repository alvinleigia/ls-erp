"use client"
import { ArchiveBadge } from "@/components/erp/status-badge"
import { InfoHelp } from "@/components/erp/info-help"
import { withRecordView, useRecordView, AccessRecordForm, AccessSummarySection } from "@/platform/access/record-view"
import * as React from "react"
import { useListRouter as useRouter } from "@/components/erp/list-navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/form-field"
import { Checkbox, Select } from "@/components/erp/controls"
import { AccessPageHeader, AccessFormActions } from "@/platform/access/record-page"
import { pageClass } from "@/components/erp/page"
import { Section } from "@/components/erp/section"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { choiceTitles, type ChoiceKind, type PropertyChoice } from "../choices"

export const PropertyChoiceEditor = withRecordView(PropertyChoiceEditorBody)
function PropertyChoiceEditorBody({ kind, id }: { kind: ChoiceKind; id?: string }) {
  const view = useRecordView()!
  const router = useRouter(), backHref = `/crm/configuration/real-estate/${kind}`
  const [value, setValue] = React.useState<PropertyChoice>({ id: "", name: "", position: 0, isDefault: false, archived: false, version: 1 })
  const [canManage, setCanManage] = React.useState(false), [loading, setLoading] = React.useState(true), [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState(""), [revision, setRevision] = React.useState(0), [originalArchived, setOriginalArchived] = React.useState(false), [confirm, setConfirm] = React.useState(false)
  React.useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError("")
    fetch(`/api/real-estate/choices/${kind}${id ? `/${encodeURIComponent(id)}` : "?pageSize=1"}`, { signal: controller.signal, cache: "no-store" }).then(async response => {
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Unable to load choice.")
      setCanManage(data.canManage)
      if (id) { setValue(data); setOriginalArchived(data.archived) }
    }).catch(error => { if (!controller.signal.aborted) setError(error.message) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [kind, id, revision])
  async function save() {
    setSaving(true); setError("")
    try {
      const { name, position, isDefault, archived, version } = value
      const response = await fetch(`/api/real-estate/choices/${kind}${id ? `/${encodeURIComponent(id)}` : ""}`, { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, position, isDefault, archived, ...(id ? { version } : {}) }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Unable to save choice. Check the name, order and default selection.")
      view.done(); toast.success("Choice saved."); router.push(backHref)
    } catch (error) { setError((error as Error).message); setConfirm(false) } finally { setSaving(false) }
  }
  return <div className={pageClass}><AccessPageHeader title={id ? value.name || "Choice" : "New choice"} description={choiceTitles[kind]} backHref={backHref} actions={<AccessFormActions form="choice-form" cancelHref={backHref} canSave={canManage && !loading} saving={saving} saveLabel="Save choice"><Button variant="outline" disabled={saving} onClick={() => setRevision(value => value + 1)}>Refresh</Button></AccessFormActions>} descriptionDisplay="inline" />
    {loading ? <p>Loading choice…</p> : <AccessRecordForm id="choice-form" saving={saving} error={error} disabled={!canManage} fingerprint={value} initialSection="Choice details"
      overview={<AccessSummarySection title="Choice details" canEdit={canManage} fields={[{ label: "Name", value: value.name }, { label: "Display order", value: value.position }, { label: "Default", value: value.isDefault ? "Yes" : "No" }, { label: "Status", value: <ArchiveBadge archived={value.archived} /> }]} />} onSubmit={event => { event.preventDefault(); if (id && value.archived !== originalArchived) setConfirm(true); else void save() }}>
      <Section title="Choice details" description="Defaults apply to new records. Renaming a choice preserves labels already saved on records."><fieldset disabled={!canManage || saving} className="grid gap-4 sm:grid-cols-2">
        <FormField id="choice-name" label="Name"><Input id="choice-name" required maxLength={100} value={value.name} onChange={event => setValue({ ...value, name: event.target.value })} /></FormField>
        <FormField id="choice-order" label="Display order"><Input id="choice-order" type="number" required min={0} max={1000000} value={value.position} onChange={event => setValue({ ...value, position: Number(event.target.value) })} /><p className="text-xs text-muted-foreground">Lower numbers appear first.</p></FormField>
        <FormField id="choice-status" label="Status"><Select id="choice-status" className="w-full" value={value.archived ? "archived" : "active"} onValueChange={status => setValue({ ...value, archived: status === "archived", ...(status === "archived" ? { isDefault: false } : {}) })}><option value="active">Active</option><option value="archived">Archived</option></Select></FormField>
        <div className="space-y-2"><div className="flex min-w-0 items-center gap-2"><label className="flex items-center gap-2 text-sm"><Checkbox checked={value.isDefault} disabled={value.archived} onChange={event => setValue({ ...value, isDefault: event.target.checked })} />Use as default</label><InfoHelp title="Default choice">Replaces the current default for this list. Existing records stay unchanged.</InfoHelp></div></div>
      </fieldset></Section></AccessRecordForm>}
    <Dialog open={confirm} onOpenChange={open => { if (!saving) setConfirm(open) }}><DialogContent><DialogHeader><DialogTitle>{value.archived ? "Archive choice?" : "Restore choice?"}</DialogTitle><DialogDescription>{value.archived ? "Existing records keep this choice. It will no longer be available for new selections or as a default." : "This choice will be available for new selections again."}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={saving} onClick={() => setConfirm(false)}>Cancel</Button><Button loading={saving} onClick={() => void save()}>Confirm and save</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
