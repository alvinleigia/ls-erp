"use client"
import { InfoHelp } from "@/components/erp/info-help"
import { SpacingInput } from "./spacing-input"
import { FormField } from "@/components/form-field"
import { Select, Checkbox, Textarea } from "@/components/erp/controls"
import { SectionTabs } from "@/components/erp/section-tabs"
import { defaultDocumentAppearance, type DocumentAppearance, type DocumentPalette } from "./appearance"

export function DocumentAppearanceControls({ value, disabled, companyPalette, footerReadOnly = false, companyFooter, onCompanyFooterChange, onChange }: { companyPalette?: DocumentPalette; companyFooter?: string; onCompanyFooterChange?: (value: boolean) => void; value?: DocumentAppearance; disabled: boolean; footerReadOnly?: boolean; onChange: (value: DocumentAppearance | undefined) => void }) {
  const style = value ?? defaultDocumentAppearance
  const palette = companyPalette ?? style.palette
  const footerError = !footerReadOnly && style.footer.split("\n").length > 3 ? "Keep the footer to three text lines." : undefined
  function change<K extends keyof DocumentAppearance>(key: K, next: DocumentAppearance[K]) { onChange({ ...style, [key]: next }) }
  function spacing(key: "lineHeight" | "spaceAfter" | "headingSpacing", next: number | null) { const value={...style};if(next===null)delete value[key];else value[key]=next;onChange(value) }
  function choice<K extends keyof DocumentAppearance>(key: K, label: string, options: [string, string][], numeric = false) {
    return <FormField id={`pdf-style-${key}`} label={label}><Select id={`pdf-style-${key}`} value={String(style[key] ?? (key === "issuerLayout" ? "stacked" : 0))} onValueChange={next => change(key, (numeric ? Number(next) : next) as DocumentAppearance[K])}>{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></FormField>
  }
  return <div className="min-w-0 space-y-5">
    <p className="text-sm text-muted-foreground">Manage font sizes in the Document typography tab under Companies and offices.</p>
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/30 px-4 py-3"><label className="flex items-center gap-2 text-sm font-medium"><Checkbox disabled={disabled} checked={!!value} onChange={event => onChange(event.target.checked ? { ...defaultDocumentAppearance } : undefined)} />Customise document styling</label><InfoHelp title="Custom document styling">Enable to adjust spacing, branding, tables and footer for this template. Leaving this off uses the default PDF appearance. Print-copy availability is configured separately.</InfoHelp></div>
    {value && <>
      <SectionTabs scope="document-appearance" keepMounted validationErrors={footerError} tabs={[{ value: "text", label: "Text and spacing", content: <fieldset disabled={disabled} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><div className="mb-2 flex items-center gap-2"><span className="text-sm font-medium">Document spacing</span><InfoHelp title="Document spacing">Line height is the distance between text lines (1-3 times the text size). Space after is the paragraph gap (0-48 pt). Heading spacing sets equal margins above and below body headings (0-24 pt), including generated section headings. It takes precedence around headings and accounts for neighbouring tables, panels and dividers, so no empty paragraphs are needed there. These settings apply throughout the PDF, including generated sections and table text. Enter starts a new paragraph; Shift + Enter starts a new line in the same paragraph. Empty values use the saved defaults. Table padding and protected footer spacing are separate.</InfoHelp></div><div className="grid gap-4 sm:grid-cols-2">
          <SpacingInput key={`line:${style.lineHeight??"default"}`} label="Line height" value={style.lineHeight} min={1} max={3} step={0.05} disabled={disabled} onChange={next=>spacing("lineHeight",next)} />
          <SpacingInput key={`after:${style.spaceAfter??"default"}`} label="Space after (pt)" value={style.spaceAfter} min={0} max={48} step={1} disabled={disabled} onChange={next=>spacing("spaceAfter",next)} />
          <SpacingInput key={`heading:${style.headingSpacing??"default"}`} label="Heading spacing (pt)" value={style.headingSpacing} min={0} max={24} step={0.5} disabled={disabled} onChange={next=>spacing("headingSpacing",next)} />
        </div></div>
        {choice("margins", "Page margins", [["standard", "Standard"], ["narrow", "Narrow"], ["wide", "Wide"]])}
        {choice("colour", "Document colours", [["navy", "Navy"], ["black", "Black"], ["teal", "Teal"], ["charcoal-orange", palette ? "Company colours" : "Charcoal and orange"]])}
        {style.colour === "charcoal-orange" && palette && <div className="flex flex-wrap gap-4 text-sm sm:col-span-2">
          <span className="flex items-center gap-2"><span className="size-4 rounded border" style={{ backgroundColor: palette.header }} />Table header {palette.header}</span>
          <span className="flex items-center gap-2"><span className="size-4 rounded border" style={{ backgroundColor: palette.accent }} />Accent {palette.accent}</span>
        </div>}
        <label className="flex items-center gap-2"><Checkbox checked={!!style.draftBanner} onChange={event=>change("draftBanner",event.target.checked)}/>Highlight the draft preview notice</label>
        <label className="flex items-center gap-2"><Checkbox checked={!!style.softEmphasis} onChange={event=>change("softEmphasis",event.target.checked)}/>Use softer charcoal for bold text and headings</label>
        {choice("referenceLayout", "Reference and date layout", [["line", "Together"], ["split", "Reference left, date right"], ["header", "Under heading beside logo"]])}
      </fieldset> }, { value: "letterhead", label: "Branding", content: <fieldset disabled={disabled} className="space-y-4"><div className="flex items-center gap-2"><h3 className="text-sm font-medium">Digital PDF branding</h3><InfoHelp title="Digital PDF branding">These settings control the company branding shown in the digital PDF. The print-on-letterhead copy omits automatic company branding and retains the document content.</InfoHelp></div><div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <FormField id="pdf-style-headerLayout" label="Heading position" help="Beside logo places the logo on the left and heading on the right. Templates with reserved letterhead space keep the heading below the header for printing."><Select id="pdf-style-headerLayout" value={style.headerLayout??"stacked"} onValueChange={next=>change("headerLayout",next as DocumentAppearance["headerLayout"])}><option value="stacked">Below logo</option><option value="beside-logo">Right of logo</option></Select></FormField>
        {style.headerLayout!=="beside-logo"&&choice("logoAlign", "Logo alignment", [["left", "Left"], ["center", "Centre"], ["right", "Right"]])}
        {choice("logoSize", "Logo size", [["small", "Small"], ["medium", "Medium"], ["large", "Large"]])}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{([['companyHeading', 'Show company name above the title'], ['repeatLogo', 'Repeat logo on later pages'], ['watermark', 'Use the selected document logo as a watermark']] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2"><Checkbox checked={style[key]} onChange={event => change(key, event.target.checked)} />{label}</label>)}</div>
      <label className="flex items-center gap-2"><Checkbox checked={!!style.repeatHeading} onChange={event=>change("repeatHeading",event.target.checked)}/>Repeat heading and reference on later pages</label>
      </fieldset> }, { value: "footer", label: "Tables and footer", content: <fieldset disabled={disabled} className="space-y-4">
        {choice("tableStyle", "Table style", [["shaded", "Shaded header"], ["grid", "Bordered grid"], ["minimal", "Minimal lines"], ["banded", "Dark header and alternating rows"]])}
        {choice("issuerLayout", "Sign-off arrangement", [["stacked", "Stacked"], ["split", "Company left, signatory right"]])}
        <FormField id="pdf-style-tablePadding" label="Table row padding"><Select id="pdf-style-tablePadding" value={String(style.tablePadding ?? "default")} onValueChange={next => { const value={...style};if(next==="default")delete value.tablePadding;else value.tablePadding=Number(next);onChange(value) }}>{[["default","Document default"],["4","4 pt"],["6","6 pt"],["8","8 pt"],["12","12 pt"],["16","16 pt"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select></FormField>
        <label className="flex items-center gap-2"><Checkbox checked={!!style.boldSignatory} onChange={event=>change("boldSignatory",event.target.checked)}/>Bold company name and signatory in the sign-off</label>
        {choice("signatoryBlankLines", "Signing space above signatory", [0,1,2,3,4,5,6].map(count=>[String(count),count===0?"Default spacing":`${count} blank ${count===1?"line":"lines"}`]), true)}
        {onCompanyFooterChange&&<label className="flex items-center gap-2"><Checkbox checked={footerReadOnly} onChange={event=>onCompanyFooterChange(event.target.checked)}/>Use company footer</label>}
        <FormField id="pdf-style-footer" label="Repeating footer" error={footerError} help="Up to 300 characters across three text lines. Page numbers and the document reference remain visible. Logo options use the selected document logo; no additional upload is needed."><Textarea id="pdf-style-footer" disabled={footerReadOnly} rows={3} maxLength={300} value={footerReadOnly&&companyFooter!==undefined?companyFooter:style.footer} onChange={event => change("footer", event.target.value)} /></FormField>
      </fieldset> }]} />
    </>}
  </div>
}
