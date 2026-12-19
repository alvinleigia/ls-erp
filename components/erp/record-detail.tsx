"use client"

import * as React from "react"
import { MoreHorizontal } from "lucide-react"
import { InfoHelp } from "./info-help"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"

// Record-local navigation. Inactive panels are not mounted, so embedded lists
// fetch only when opened. Business components retain their own permissions.
export function RecordTabs({ tabs, value: requestedValue, onChange, keepMounted = false, validationErrors }: {
  tabs: { value: string; label: string; content: React.ReactNode }[];
  value: string; onChange: (value: string) => void;
  keepMounted?: boolean;
  validationErrors?: unknown;
}) {
  const id = React.useId()
  const root = React.useRef<HTMLDivElement>(null)
  const validating = React.useRef(false)
  function ownedPanel(element: HTMLElement) {
    let panel = element.closest<HTMLElement>("[data-record-panel]")
    while (panel && panel.closest("[data-record-tabs]") !== root.current) panel = panel.parentElement?.closest<HTMLElement>("[data-record-panel]") || null
    return panel
  }
  React.useEffect(() => {
    if (!validationErrors) return
    const error = root.current?.querySelector<HTMLElement>("[data-field-error]")
    const panel = error && ownedPanel(error)
    if (!panel?.hidden) return
    onChange(panel.dataset.recordPanel!)
    requestAnimationFrame(() => document.getElementById(error!.dataset.fieldError!)?.focus())
  }, [validationErrors, onChange])
  const value = tabs.some(tab => tab.value === requestedValue) ? requestedValue : tabs[0]?.value || ""
  return <div ref={root} data-record-tabs className="min-w-0 space-y-5" onInvalidCapture={event => {
    const input = event.target as HTMLInputElement
    const panel = ownedPanel(input)
    if (validating.current) { if (panel?.hidden) event.preventDefault(); return }
    validating.current = true
    requestAnimationFrame(() => { validating.current = false })
    if (!panel?.hidden) return
    event.preventDefault()
    onChange(panel.dataset.recordPanel!)
    requestAnimationFrame(() => { input.focus(); input.reportValidity() })
  }}>
    <div role="tablist" aria-label="Record sections" className="flex max-w-full gap-1 overflow-x-auto border-b pb-2" onKeyDown={event => {
      if (!tabs.length) return
      const index = tabs.findIndex(tab => tab.value === value)
      const next = event.key === "ArrowRight" ? (index + 1) % tabs.length : event.key === "ArrowLeft" ? (index - 1 + tabs.length) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1
      if (next < 0) return
      event.preventDefault(); onChange(tabs[next].value)
      document.getElementById(`${id}-${tabs[next].value}`)?.focus()
    }}>
      {tabs.map(tab => <Button key={tab.value} autoIcon={false} type="button" role="tab" id={`${id}-${tab.value}`} aria-selected={value === tab.value} aria-controls={`${id}-panel-${tab.value}`} tabIndex={value === tab.value ? 0 : -1} variant={value === tab.value ? "secondary" : "ghost"} className="shrink-0 text-muted-foreground aria-selected:bg-blue-500/10 aria-selected:text-blue-800 dark:aria-selected:text-blue-300" onClick={() => onChange(tab.value)}>{tab.label}</Button>)}
    </div>
    {tabs.filter(tab => keepMounted || tab.value === value).map(tab => <div key={tab.value} role="tabpanel" id={`${id}-panel-${tab.value}`} data-record-panel={tab.value} hidden={tab.value !== value} aria-labelledby={`${id}-${tab.value}`} tabIndex={0} className="min-w-0 space-y-6">{tab.content}</div>)}
  </div>
}

export function ReadOnlyFields({ fields }: { fields: { label: string; value: React.ReactNode }[] }) {
  return <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{fields.map(field => <div key={field.label} className="min-w-0"><dt className="text-sm text-muted-foreground">{field.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm font-medium">{field.value === null || field.value === undefined || field.value === "" ? "Not specified" : field.value}</dd></div>)}</dl>
}

export function RecordPanel({ title, description, onClose, actions, children }: {
  title: string; description: string; onClose: () => void; actions?: React.ReactNode; children: React.ReactNode;
}) {
  return <Sheet open onOpenChange={open => { if (!open) onClose() }}><SheetContent className="w-full gap-0 sm:max-w-2xl">
    <SheetHeader className="shrink-0 border-b p-5 pr-12"><SheetTitle>{title}</SheetTitle><SheetDescription>{description}</SheetDescription></SheetHeader>
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">{children}</div>
    <SheetFooter className="shrink-0 flex-row flex-wrap justify-end border-t bg-background p-4"><Button type="button" variant="outline" onClick={onClose}>Close</Button>{actions}</SheetFooter>
  </SheetContent></Sheet>
}

export type RecordMenuAction = { label: string; onSelect: () => void; disabled?: boolean }

export function RecordMenu({ actions, label = "More actions", modal = true }: { actions: RecordMenuAction[]; label?: string; modal?: boolean }) {
  return <DropdownMenu modal={modal}><DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" aria-label={label}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end">{actions.map(action => <DropdownMenuItem key={action.label} disabled={action.disabled} onSelect={action.onSelect}>{action.label}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
}

export function EditPanel({ open, title, description, help, onClose, onSubmit, saving, disabled, dirty, error, children, footerActions, saveLabel = "Save changes" }: {
  open: boolean; title: string; description: string; onClose: () => void; onSubmit: React.FormEventHandler<HTMLFormElement>;
  saving: boolean; disabled?: boolean; dirty: boolean; error?: string; children: React.ReactNode; help?: React.ReactNode; footerActions?: React.ReactNode; saveLabel?: string;
}) {
  const formId = React.useId()
  const [discard, setDiscard] = React.useState(false)
  function close() { if (!saving) { if (dirty) setDiscard(true); else onClose() } }
  return <><Sheet open={open} onOpenChange={next => { if (!next) close() }}><SheetContent className="w-full gap-0 sm:max-w-2xl" onInteractOutside={event => { event.preventDefault() }}>
    <SheetHeader className="shrink-0 border-b p-5 pr-12"><div className="flex items-center gap-2"><SheetTitle className="min-w-0">{title}</SheetTitle>{help && <InfoHelp title={title}>{help}</InfoHelp>}</div><SheetDescription>{description}</SheetDescription></SheetHeader>
    <form id={formId} onSubmit={event => { event.preventDefault(); event.stopPropagation(); onSubmit(event) }} onInvalidCapture={event => { const target = event.target as HTMLElement; const section = target.closest("details"); if (section) section.open = true }} className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <fieldset disabled={saving} className="min-w-0 space-y-5">{children}</fieldset>
    </form>
    <SheetFooter className="shrink-0 flex-row flex-wrap justify-end border-t bg-background p-4"><Button type="button" variant="outline" disabled={saving} onClick={close}>Cancel</Button>{footerActions}<Button type="submit" form={formId} loading={saving} loadingText="Saving..." disabled={disabled}>{saveLabel}</Button></SheetFooter>
  </SheetContent></Sheet>
  <Dialog open={discard} onOpenChange={setDiscard}><DialogContent><DialogHeader><DialogTitle>Discard unsaved changes?</DialogTitle><DialogDescription>Your changes in this section have not been saved.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setDiscard(false)}>Keep editing</Button><Button onClick={() => { setDiscard(false); onClose() }}>Discard changes</Button></DialogFooter></DialogContent></Dialog>
  </>
}

// Mount a fresh instance for each small configuration draft.
export function DraftPanel({ fingerprint, ...props }: Omit<React.ComponentProps<typeof EditPanel>, "open" | "dirty"> & { fingerprint: unknown }) {
  const [baseline] = React.useState(() => JSON.stringify(fingerprint))
  return <EditPanel {...props} open dirty={baseline !== JSON.stringify(fingerprint)} />
}
