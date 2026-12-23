"use client"
import { InfoHelp } from "@/components/erp/info-help"
import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties } from "react"
import { Node, mergeAttributes, isNodeSelection } from "@tiptap/core"
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type NodeViewProps } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import TextAlign from "@tiptap/extension-text-align"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/erp/controls"
import { Input } from "@/components/ui/input"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Link, List, ListOrdered, Minus, PilcrowLeft, Redo2, RotateCcw, ArrowUp, ArrowDown, SeparatorHorizontal, Subscript as SubscriptIcon, Superscript as SuperscriptIcon, Underline, Undo2, Eraser, Square, type LucideIcon } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { documentLinkSchema, issuerSignatureSection, documentValueKey, inlineDocumentWording, editableDocumentLayout, documentLayoutBlocks, starterDocumentLayout, type DocumentLayout, type TemplateCatalog } from "./layout"
import { type DocumentAppearance } from "./appearance"
import { withoutFontOverrides } from "./layout"
import { headingLevels } from "./typography"
import { DocumentSpacing, DocumentLink, Superscript, Subscript } from "./editor-formatting"
import { DocumentColumn, DocumentColumns, DocumentPanel, selectedColumnRow, selectedDocumentPanel, setDocumentColumns, toggleDocumentPanel } from "./editor-columns"

function FormatButton({ label, icon: Icon, disabled, pressed, onClick }: { label: string; icon: LucideIcon; disabled: boolean; pressed?: boolean; onClick: () => void }) {
  return <Tooltip delayDuration={250}><TooltipTrigger asChild>
    <Button type="button" variant="ghost" size="icon-sm" aria-label={label} aria-pressed={pressed} disabled={disabled} className="rounded-sm text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground" onMouseDown={event => event.preventDefault()} onClick={onClick}><Icon className="size-4" aria-hidden="true" /></Button>
  </TooltipTrigger><TooltipContent side="top" sideOffset={6}>{label}</TooltipContent></Tooltip>
}

function documentLayoutHasIssuer(layout: DocumentLayout) { return documentLayoutBlocks(layout.content).some(node => node.type === "documentSection" && node.attrs.key === issuerSignatureSection.key) }

const DocumentTitleContext = createContext<string | undefined>(undefined)

function TokenView({ node, selected, extension }: NodeViewProps) {
  const documentTitle = useContext(DocumentTitleContext)
  const catalog = extension.options.catalog as TemplateCatalog
  const isTitle = node.type.name === "documentField" && node.attrs.documentTitle === true
  const section = node.type.name === "documentSection"
  const issuer = section && node.attrs.key === issuerSignatureSection.key
  const label = (section ? catalog.sections : catalog.fields).find(row => row.key === node.attrs.key)?.label ?? "Unavailable field"
  return <NodeViewWrapper as={section ? "div" : "span"} aria-label={isTitle ? "Document title field" : undefined} contentEditable={false} style={{ ...(section && node.attrs.textAlign ? {textAlign:node.attrs.textAlign} : {}) }} className={`${section ? "my-3 rounded-md border p-3" : isTitle ? "inline-block rounded bg-muted/40 px-1" : "mx-0.5 inline-block rounded bg-muted px-1.5 text-sm"} ${selected ? "ring-2 ring-ring" : ""}`}>
    <span>{section ? issuer ? label : `Section: ${label}` : isTitle ? documentTitle || label : label}</span>{section && <span className="ml-2 text-xs text-muted-foreground">{issuer ? "Company details and signing space" : "Saved records populate this section"}</span>}
  </NodeViewWrapper>
}
const Field = Node.create({
  name: "documentField", group: "inline", inline: true, atom: true,
  addOptions: () => ({ catalog: { fields: [], sections: [] } as TemplateCatalog }),
  addAttributes: () => ({ key: { default: "" }, documentTitle: { default: null, parseHTML: element => element.getAttribute("data-document-title") === "true" ? true : null, renderHTML: attrs => attrs.documentTitle ? { "data-document-title": "true" } : {} } }),
  parseHTML: () => [{ tag: "span[data-document-field]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes, { "data-document-field": "" }), HTMLAttributes.key],
  addNodeView: () => ReactNodeViewRenderer(TokenView),
})
const DynamicSection = Field.extend({
  name: "documentSection", group: "block", inline: false, draggable: true,
  addAttributes: () => ({ key: { default: "" }, compact: { default: false }, hideAdditionalCustomers: { default: null }, pendingNoticeInTerms: { default: null }, hideTitle: { default: null }, labelsAbove: { default: null }, labelValue: { default: null }, panel: { default: null }, tableColumns: { default: null }, squareSeparators: { default: null }, highlightSummary: { default: null }, highlightLastRow: { default: null }, boldLabels: { default: null }, alignEnd: { default: null } }),
  parseHTML: () => [{ tag: "div[data-document-section]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-document-section": "" }), HTMLAttributes.key],
})
const PageBreak = Node.create({
  name: "documentPageBreak", priority: 1000, group: "block", atom: true, selectable: true,
  parseHTML: () => [{ tag: "hr[data-document-page-break]" }],
  renderHTML: () => ["hr", { "data-document-page-break": "", "aria-label": "Page break", class: "my-6 border-dashed border-t-2" }],
})

export function DocumentLayoutEditor({ value, catalog: sourceCatalog, includeIssuer = false, disabled, onChange, starterWording, appearance, documentTitle }: { includeIssuer?: boolean; documentTitle?: string; appearance?: DocumentAppearance; value: DocumentLayout; catalog: TemplateCatalog; disabled: boolean; onChange: (value: DocumentLayout) => void; starterWording?: { opening: string; terms: string } }) {
  const catalog: TemplateCatalog = includeIssuer ? { ...sourceCatalog, sections: [...sourceCatalog.sections, issuerSignatureSection] } : sourceCatalog
  const [search, setSearch] = useState(""), [reset, setReset] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false), [linkUrl, setLinkUrl] = useState(""), [linkError, setLinkError] = useState("")
  const cleanLayout = useMemo(() => withoutFontOverrides(value), [value])
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ blockquote: false, code: false, codeBlock: false, link: false, strike: false, trailingNode: false, heading: { levels: [1, 2, 3, 4, 5, 6] } }), DocumentSpacing, DocumentLink, Superscript, Subscript, TextAlign.configure({ types: ["heading", "paragraph", "documentSection"], alignments: ["left", "center", "right"] }), Field.configure({ catalog }), DynamicSection.configure({ catalog }), PageBreak, DocumentColumn, DocumentColumns, DocumentPanel],
    content: cleanLayout, editable: !disabled,
    editorProps: { attributes: { role: "textbox", "aria-label": "Document layout", "aria-multiline": "true", class: "min-h-80 whitespace-pre-wrap p-4 outline-none [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:text-lg [&_h3]:font-semibold [&_h4]:text-base [&_h4]:font-semibold [&_h5]:text-sm [&_h5]:font-semibold [&_h6]:text-xs [&_h6]:font-semibold [&_hr]:my-4 [&_hr]:border-t [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_sup]:text-[0.7em] [&_sub]:text-[0.7em]" }, handleClick: (_view, _pos, event) => { if ((event.target as HTMLElement).closest("a")) { event.preventDefault(); return true } return false } },
    onUpdate: ({ editor }) => onChange(editor.getJSON() as DocumentLayout),
  })
  const active = useEditorState({ editor, selector: ({ editor }) => ({ bold: editor?.isActive("bold") ?? false, italic: editor?.isActive("italic") ?? false, underline: editor?.isActive("underline") ?? false, superscript: editor?.isActive("superscript") ?? false, subscript: editor?.isActive("subscript") ?? false, headingLevel: editor?.isActive("heading") ? editor.getAttributes("heading").level : 0, link: editor?.isActive("link") ?? false, left: editor?.isActive({ textAlign: "left" }) ?? false, center: editor?.isActive({ textAlign: "center" }) ?? false, right: editor?.isActive({ textAlign: "right" }) ?? false, bulletList: editor?.isActive("bulletList") ?? false, orderedList: editor?.isActive("orderedList") ?? false, undo: editor?.can().undo() ?? false, redo: editor?.can().redo() ?? false, section: editor?.isActive("documentSection") ?? false, sectionKey: editor?.getAttributes("documentSection").key, hideAdditionalCustomers: editor?.getAttributes("documentSection").hideAdditionalCustomers === true, pendingNoticeInTerms: editor?.getAttributes("documentSection").pendingNoticeInTerms === true, issuer: editor?.getAttributes("documentSection").key === issuerSignatureSection.key, canMoveUp: !!editor && editor.state.selection.$from.index() > 0, canMoveDown: !!editor && editor.state.selection.$from.index() < editor.state.selection.$from.parent.childCount - 1, compact: editor?.getAttributes("documentSection").compact === true, hideTitle: editor?.getAttributes("documentSection").hideTitle === true, labelsAbove: editor?.getAttributes("documentSection").labelsAbove === true, labelValue: editor?.getAttributes("documentSection").labelValue === true, sectionPanel: editor?.getAttributes("documentSection").panel === true, tableColumns: editor?.getAttributes("documentSection").tableColumns === 2, squareSeparators: editor?.getAttributes("documentSection").squareSeparators === true, highlightSummary: editor?.getAttributes("documentSection").highlightSummary === true, highlightLastRow: editor?.getAttributes("documentSection").highlightLastRow === true, boldLabels: editor?.getAttributes("documentSection").boldLabels === true, alignEnd: editor?.getAttributes("documentSection").alignEnd ?? 0, shadedPanel: !!editor&&!!selectedDocumentPanel(editor), fitPanels: !!editor&&selectedColumnRow(editor)?.node.attrs.fitPanels===true, panel: !!editor&&selectedColumnRow(editor)?.node.attrs.panel===true, inColumn: editor?.isActive("documentColumn") ?? false, columnPanel: editor?.getAttributes("documentColumn").panel ?? (!!editor&&selectedColumnRow(editor)?.node.attrs.panel===true), balance: editor ? selectedColumnRow(editor)?.node.attrs.balance ?? "equal" : "equal", columns: editor ? selectedColumnRow(editor)?.node.childCount ?? 1 : 1 }) })
  useEffect(() => { editor?.setEditable(!disabled, false) }, [editor, disabled])
  useEffect(() => { if (editor && documentValueKey(editor.getJSON()) !== documentValueKey(cleanLayout)) editor.commands.setContent(cleanLayout, { emitUpdate: false }) }, [editor, cleanLayout])
  const busy = disabled || !editor
  function insertDynamic(key: string, section = false) {
    if (!editor || disabled) return
    const node = { type: section ? "documentSection" : "documentField", attrs: { key, ...(!section && ["document.title", "quote.title"].includes(key) ? { documentTitle: true } : {}) } }
    const selection = editor.state.selection
    // A selected source section is a whole block. Inserting a new variable must
    // not silently replace it and discard repeated customers or payment rows.
    if (isNodeSelection(selection) && selection.node.isBlock) {
      editor.chain().focus().insertContentAt(selection.to, section ? node : { type: "paragraph", content: [node] }).run()
    } else editor.chain().focus().insertContent(node).run()
    editor.view.focus()
  }
  function moveIssuer(direction: -1 | 1) {
    if (!editor || disabled) return
    const selection = editor.state.selection
    if (!isNodeSelection(selection) || selection.node.type.name !== "documentSection" || selection.node.attrs.key !== issuerSignatureSection.key) return
    const parent = selection.$from.parent, index = selection.$from.index(), siblingIndex = index + direction
    if (siblingIndex < 0 || siblingIndex >= parent.childCount) return
    const sibling = parent.child(siblingIndex), from = direction < 0 ? selection.from - sibling.nodeSize : selection.from, to = direction < 0 ? selection.to : selection.to + sibling.nodeSize
    const content = direction < 0 ? [selection.node.toJSON(), sibling.toJSON()] : [sibling.toJSON(), selection.node.toJSON()]
    editor.chain().focus().insertContentAt({ from, to }, content).setNodeSelection(direction < 0 ? from : from + sibling.nodeSize).run()
  }
  const query = search.trim().toLowerCase()
  const groupNames: Record<string, string> = { document: "Document", company: "Company", customer: "Customer", order: "Booking and order", bank: "Bank details", template: "Wording", payment: "Payment", invoice: "Invoice", credit: "Credit note", quote: "Quotation", supplier: "Supplier", balance: "Balance summary" }
  const groups: Record<string, TemplateCatalog["fields"]> = {}
  for (const field of catalog.fields) {
    if (starterWording && ["template.opening", "template.terms"].includes(field.key)) continue
    const group = field.group ?? groupNames[field.key.split(".")[0]] ?? "Other fields"
    if (!`${field.label} ${group}`.toLowerCase().includes(query)) continue
    ;(groups[group] ??= []).push(field)
  }
  const issuerMatches = includeIssuer && "issuer and signature company signing".includes(query)
  const sections = catalog.sections.filter(section => section.key !== issuerSignatureSection.key && `${section.label} repeating sections`.toLowerCase().includes(query))
  return <div className="space-y-3">

    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-3">
        <div className="rounded-lg border bg-background">
          <div role="group" aria-label="Document formatting" className="rounded-t-lg border-b bg-muted/30 p-1.5">
            <div className="flex flex-wrap items-center gap-y-1">
              <div role="group" aria-label="History" className="mr-1 flex items-center border-r pr-1">
                <FormatButton label="Undo" icon={Undo2} disabled={busy || !active?.undo} onClick={() => editor?.chain().focus().undo().run()} />
                <FormatButton label="Redo" icon={Redo2} disabled={busy || !active?.redo} onClick={() => editor?.chain().focus().redo().run()} />
              </div>
              <div role="group" aria-label="Text formatting" className="mr-1 flex items-center border-r pr-1">
                <select aria-label="Text style" className="h-8 w-28 rounded-sm bg-transparent px-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring" disabled={busy || active?.section || active?.bulletList || active?.orderedList} value={active?.headingLevel ?? 0} onChange={event => { const level=Number(event.target.value);if(!level)editor?.chain().focus().setParagraph().run();else editor?.chain().focus().setHeading({level:level as 1|2|3|4|5|6}).run() }}><option value="0">Normal text</option>{headingLevels.map(level=><option key={level} value={level}>Heading {level} (H{level})</option>)}</select>
                <FormatButton label="Bold" icon={Bold} pressed={active?.bold} disabled={busy} onClick={() => editor?.chain().focus().toggleBold().run()} />
                <FormatButton label="Italic" icon={Italic} pressed={active?.italic} disabled={busy} onClick={() => editor?.chain().focus().toggleItalic().run()} />
                <FormatButton label="Underline" icon={Underline} pressed={active?.underline} disabled={busy} onClick={() => editor?.chain().focus().toggleUnderline().run()} />
              </div>
              <div role="group" aria-label="Inline formatting" className="mr-1 flex items-center border-r pr-1">
                <FormatButton label="Superscript" icon={SuperscriptIcon} pressed={active?.superscript} disabled={busy} onClick={() => editor?.chain().focus().toggleMark("superscript").run()} />
                <FormatButton label="Subscript" icon={SubscriptIcon} pressed={active?.subscript} disabled={busy} onClick={() => editor?.chain().focus().toggleMark("subscript").run()} />
                <FormatButton label="Link" icon={Link} pressed={active?.link} disabled={busy} onClick={() => { setLinkUrl(editor?.getAttributes("link").href ?? ""); setLinkError(""); setLinkOpen(true) }} />
                <FormatButton label="Clear formatting" icon={Eraser} disabled={busy} onClick={() => {
                  if (!editor) return
                  editor.chain().focus().unsetAllMarks().command(({ tr, state }) => { tr.doc.nodesBetween(tr.selection.from, tr.selection.to, (node, pos) => { if (["paragraph", "heading"].includes(node.type.name)) tr.setNodeMarkup(pos, state.schema.nodes.paragraph) }); return true }).run()
                }} />
              </div>
              <div role="group" aria-label="Alignment" className="flex items-center">
                {([{ align: "left", icon: AlignLeft }, { align: "center", icon: AlignCenter }, { align: "right", icon: AlignRight }] as const).map(({ align, icon }) => <FormatButton key={align} label={align[0].toUpperCase() + align.slice(1)} icon={icon} pressed={active?.[align]} disabled={busy} onClick={() => editor?.chain().focus().setTextAlign(align).run()} />)}
              </div>
              <div className="ml-auto flex items-center"><InfoHelp title="Document layout">Select text or a field to format it. Enter adds a paragraph; Shift + Enter adds a line break. Choose Normal text or H1-H6 for the selected text block. Set Line height, Space after and Heading spacing in PDF style for the whole document, including generated sections. Heading spacing supplies matching margins automatically, so no blank paragraphs are needed around headings. Enter starts a paragraph with the paragraph gap; Shift + Enter starts a line within the same paragraph. The Document title field is part of the body; select its paragraph and choose Normal text or H1-H6 like any other heading. Lists support up to three levels. Pasting retains supported text, lists, links and formatting while dropping external fonts, colours, images and unsupported styles. Clear formatting restores normal text and spacing without deleting tags or repeating sections. Links accept http, https or mailto addresses and become clickable in the PDF. Use the PDF preview to check pagination. Use 2 or 3 columns to insert a row; click inside a cell before adding text or dynamic content. Changing back to Single column keeps all content in reading order. Columns stack on narrow editor screens; the PDF keeps the chosen layout. Long columns continue on later pages. Select whole rows and separators, then choose Group in shaded panel to use one continuous background. Remove shaded panel keeps all its content. Panels cannot nest. Required sections must remain. Company branding, reference and page numbers are automatic.</InfoHelp></div>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-y-1 border-t pt-1">
              <div role="group" aria-label="Lists" className="mr-1 flex items-center border-r pr-1">
                <FormatButton label="Bulleted list" icon={List} pressed={active?.bulletList} disabled={busy} onClick={() => editor?.chain().focus().toggleBulletList().run()} />
                <FormatButton label="Numbered list" icon={ListOrdered} pressed={active?.orderedList} disabled={busy} onClick={() => editor?.chain().focus().toggleOrderedList().run()} />
              </div>
              <div role="group" aria-label="Insert blocks" className="flex items-center">
                <select aria-label="Layout columns" className="h-8 rounded-sm bg-transparent px-1 text-xs" disabled={busy} value={active?.columns ?? 1} onChange={event => { if(editor)setDocumentColumns(editor,Number(event.target.value)) }}><option value="1">Single column</option><option value="2">2 columns</option><option value="3">3 columns</option></select>
                {(active?.columns??1)>1&&<select aria-label="Column widths" className="h-8 rounded-sm bg-transparent px-1 text-xs" disabled={busy} value={active?.balance??"equal"} onChange={event=>editor?.chain().focus().updateAttributes("documentColumns",{balance:event.target.value==="equal"?null:event.target.value}).run()}><option value="equal">Equal widths</option><option value="first-wide">Wider first column</option><option value="last-wide">Wider last column</option></select>}
                {(active?.columns??1)>1&&<label className="mx-2 flex items-center gap-1 text-xs"><Checkbox checked={active?.panel??false} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentColumns",{panel:event.target.checked||null}).run()}/>Panel background</label>}
                {(active?.columns??1)>1&&<label className="mx-2 flex items-center gap-1 text-xs"><Checkbox checked={active?.fitPanels??false} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentColumns",{fitPanels:event.target.checked||null}).run()}/>Fit backgrounds to content</label>}
                {active?.inColumn&&<label className="mx-2 flex items-center gap-1 text-xs"><Checkbox checked={active.columnPanel} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentColumn",{panel:event.target.checked}).run()}/>Selected column background</label>}
                <FormatButton label={active?.shadedPanel?"Remove shaded panel":"Group in shaded panel"} icon={Square} pressed={active?.shadedPanel??false} disabled={busy} onClick={()=>{if(editor)toggleDocumentPanel(editor)}} />
                <FormatButton label="Add paragraph" icon={PilcrowLeft} disabled={busy} onClick={() => editor?.chain().focus().insertContentAt(editor.state.doc.content.size, { type: "paragraph" }).run()} />
                <FormatButton label="Page break" icon={SeparatorHorizontal} disabled={busy} onClick={() => editor?.chain().focus().insertContent({ type: "documentPageBreak" }).run()} />
                <FormatButton label="Separator" icon={Minus} disabled={busy} onClick={() => { if(!editor)return;const selection=editor.state.selection;editor.chain().focus().insertContentAt(isNodeSelection(selection)&&selection.node.isBlock?selection.to:selection.from,{type:"horizontalRule"}).run();editor.view.focus() }} />
              </div>
              <div className="ml-auto"><FormatButton label="Use starter layout" icon={RotateCcw} disabled={busy} onClick={() => setReset(true)} /></div>
            </div>
          </div>

          <div style={{"--document-heading-space":appearance?.headingSpacing===undefined?undefined:`${appearance.headingSpacing}pt`,"--document-line-height":appearance?.lineHeight,"--document-space-after":appearance?.spaceAfter===undefined?undefined:`${appearance.spaceAfter}pt`} as CSSProperties} className={`${appearance?.lineHeight===undefined?"":"[&_p]:!leading-[var(--document-line-height)] [&_h1]:!leading-[var(--document-line-height)] [&_h2]:!leading-[var(--document-line-height)] [&_h3]:!leading-[var(--document-line-height)] [&_h4]:!leading-[var(--document-line-height)] [&_h5]:!leading-[var(--document-line-height)] [&_h6]:!leading-[var(--document-line-height)]"} ${appearance?.spaceAfter===undefined?"[&_p]:my-2":"[&_p]:!mt-0 [&_p]:!mb-[var(--document-space-after)]"} ${appearance?.headingSpacing!==undefined?"[&_h1]:!my-[var(--document-heading-space)] [&_h2]:!my-[var(--document-heading-space)] [&_h3]:!my-[var(--document-heading-space)] [&_h4]:!my-[var(--document-heading-space)] [&_h5]:!my-[var(--document-heading-space)] [&_h6]:!my-[var(--document-heading-space)]":appearance?.spaceAfter===undefined?"":"[&_h1]:!mb-[var(--document-space-after)] [&_h2]:!mb-[var(--document-space-after)] [&_h3]:!mb-[var(--document-space-after)] [&_h4]:!mb-[var(--document-space-after)] [&_h5]:!mb-[var(--document-space-after)] [&_h6]:!mb-[var(--document-space-after)]"}`} ><DocumentTitleContext.Provider value={documentTitle}><EditorContent editor={editor} /></DocumentTitleContext.Provider></div>
        </div>
        {active?.section && !active.issuer && <div aria-label="Section display" className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
          {catalog.sections.some(section => section.key === active.sectionKey && section.canMovePendingNotice) &&
            <label className="flex items-center gap-2"><Checkbox checked={active.pendingNoticeInTerms} disabled={busy} onChange={event => editor?.chain().focus().updateAttributes("documentSection", { pendingNoticeInTerms: event.target.checked || null }).run()} />Move pending-charge notice to Terms and remarks</label>}
          {catalog.sections.some(section => section.key === active.sectionKey && section.canHideAdditionalCustomers) &&
            <label className="flex items-center gap-2"><Checkbox checked={active.hideAdditionalCustomers} disabled={busy} onChange={event => editor?.chain().focus().updateAttributes("documentSection", { hideAdditionalCustomers: event.target.checked || null }).run()} />Hide co-applicants on this quotation</label>}
          <label className="flex items-center gap-2"><Checkbox checked={active.compact} disabled={busy} onChange={event => editor?.chain().focus().updateAttributes("documentSection", { compact: event.target.checked }).run()} />Compact labelled details</label>
          {active.compact && <label className="flex items-center gap-2"><Checkbox checked={active.labelsAbove} disabled={busy} onChange={event => editor?.chain().focus().updateAttributes("documentSection", { labelsAbove: event.target.checked || null }).run()} />Labels above values</label>}
          <label className="flex items-center gap-2"><Checkbox checked={active.hideTitle} disabled={busy} onChange={event => editor?.chain().focus().updateAttributes("documentSection", { hideTitle: event.target.checked || null }).run()} />Hide table section heading</label>
          {!active.compact && <label className="flex items-center gap-2"><Checkbox checked={active.highlightLastRow} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentSection",{highlightLastRow:event.target.checked||null}).run()}/>Highlight final table row</label>}
          <label className="flex items-center gap-2"><Checkbox checked={active.sectionPanel} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentSection",{panel:event.target.checked||null}).run()}/>Section panel background</label>
          <label className="flex items-center gap-2"><Checkbox checked={active.highlightSummary} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentSection",{highlightSummary:event.target.checked||null}).run()}/>Highlight section total</label>
          {active.compact ? <label className="flex items-center gap-2"><Checkbox checked={active.labelValue} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentSection",{labelValue:event.target.checked||null}).run()}/>Labels left, values right</label> : <>
            <label className="flex items-center gap-2"><Checkbox checked={active.squareSeparators} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentSection",{squareSeparators:event.target.checked||null}).run()}/>Accent square separators</label>
            {(active.columns??1)===1&&<label className="flex items-center gap-2"><Checkbox checked={active.tableColumns} disabled={busy} onChange={event=>editor?.chain().focus().updateAttributes("documentSection",{tableColumns:event.target.checked?2:null}).run()}/>Split table into two columns</label>}
          </>}
          {active.compact ? <label className="flex items-center gap-2"><Checkbox checked={active.boldLabels} disabled={busy} onChange={event => editor?.chain().focus().updateAttributes("documentSection", { boldLabels: event.target.checked || null }).run()} />Bold labels</label> : <label className="flex items-center gap-2">Right-align last columns<input aria-label="Right-align last columns" type="number" min={0} max={12} className="w-14 rounded border px-2 py-1" disabled={busy} value={active.alignEnd} onChange={event => { const count=Number(event.target.value);if(Number.isInteger(count)&&count>=0&&count<=12)editor?.chain().focus().updateAttributes("documentSection",{alignEnd:count||null}).run() }} /></label>}
        </div>}
        {active?.issuer && <div aria-label="Issuer and signature controls" className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
          <Button type="button" variant="outline" size="sm" disabled={busy || !active.canMoveUp} onMouseDown={event=>event.preventDefault()} onClick={()=>moveIssuer(-1)}><ArrowUp className="size-4"/>Move up</Button>
          <Button type="button" variant="outline" size="sm" disabled={busy || !active.canMoveDown} onMouseDown={event=>event.preventDefault()} onClick={()=>moveIssuer(1)}><ArrowDown className="size-4"/>Move down</Button>
          <InfoHelp title="Issuer and signature">Company name, signatory and contact details come from the template&apos;s company settings. Move this block or add paragraphs around it for spacing. Signing space and emphasis remain under PDF style. The preview shows the saved details.</InfoHelp>
        </div>}
      </div>
      <aside aria-label="Insert dynamic content" className="order-first min-w-0 rounded-lg border bg-muted/20 p-3 xl:order-none xl:sticky xl:top-4">
        <div className="mb-3 flex items-center gap-2"><h3 className="font-medium">Insert dynamic content</h3><InfoHelp title="Insert dynamic content">Place the cursor in the document, then choose a field. Fixed labels can be typed and formatted normally. Sections repeat all accepted records, including multiple customers, units and instalments. Required sections must remain, or be replaced by every listed alternative field. Single-record fields cannot represent multiple records; use a repeating section instead. Searching does not change your draft.</InfoHelp></div>
        <Input aria-label="Find fields or sections" placeholder="Find fields or sections..." value={search} onChange={event => setSearch(event.target.value)} />
        <div className="mt-3 max-h-72 space-y-3 overflow-y-auto overscroll-contain xl:max-h-[60vh]">
          {Object.entries(groups).map(([group, fields]) => <details key={group} open className="min-w-0">
            <summary className="cursor-pointer text-sm font-medium">{group}</summary>
            <div className="mt-1 space-y-1">{fields.map(field => <Button key={field.key} type="button" variant="ghost" size="sm" className="h-auto w-full justify-start whitespace-normal text-left" aria-label={`Insert ${field.label}`} disabled={busy} onMouseDown={event => event.preventDefault()} onClick={() => insertDynamic(field.key)}>{field.label}</Button>)}</div>
          </details>)}
          {sections.length > 0 && <details open><summary className="cursor-pointer text-sm font-medium">Repeating sections</summary><div className="mt-1 space-y-1">{sections.map(section => <div key={section.key}>
            <Button type="button" variant="ghost" size="sm" className="h-auto w-full justify-start whitespace-normal text-left" aria-label={`Insert section: ${section.label}`} disabled={busy} onMouseDown={event => event.preventDefault()} onClick={() => insertDynamic(section.key, true)}>{section.label}{section.required ? " (required)" : ""}</Button>
            {section.alternativeFields?.length ? <p className="px-3 text-xs text-muted-foreground">Or insert all individual fields: {section.alternativeFields.map(key => catalog.fields.find(field => field.key === key)?.label ?? key).join(", ")}.</p> : null}
          </div>)}</div></details>}
          {issuerMatches && <div><p className="text-sm font-medium">Company and signature</p><Button type="button" variant="ghost" size="sm" className="h-auto w-full justify-start whitespace-normal text-left" aria-label="Insert section: Issuer and signature" disabled={busy || documentLayoutHasIssuer(value)} onMouseDown={event=>event.preventDefault()} onClick={()=>insertDynamic(issuerSignatureSection.key,true)}>Issuer and signature</Button></div>}
          {!issuerMatches && !Object.keys(groups).length && !sections.length && <p className="text-sm text-muted-foreground" role="status">No matching fields or sections.</p>}
        </div>
      </aside>
    </div>

    <Dialog open={linkOpen} onOpenChange={setLinkOpen}><DialogContent><DialogHeader><DialogTitle>Link selected text</DialogTitle><DialogDescription>Use a website or email address. The link opens from the PDF, not while editing.</DialogDescription></DialogHeader><label className="space-y-2">Link address<Input aria-label="Link address" placeholder="https://example.com or mailto:name@example.com" disabled={busy} value={linkUrl} onChange={event => { setLinkUrl(event.target.value); setLinkError("") }} /></label>{linkError && <p role="alert" className="text-sm text-destructive">{linkError}</p>}<DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => { editor?.chain().focus().extendMarkRange("link").unsetMark("link").run(); setLinkOpen(false) }}>Remove link</Button><Button type="button" variant="outline" onClick={() => setLinkOpen(false)}>Cancel</Button><Button type="button" disabled={busy} onClick={() => { const parsed = documentLinkSchema.safeParse(linkUrl); if (!parsed.success) { setLinkError(parsed.error.issues[0].message); return } editor?.chain().focus().extendMarkRange("link").setMark("link", { href: parsed.data }).run(); setLinkOpen(false) }}>Apply link</Button></DialogFooter></DialogContent></Dialog>

    <Dialog open={reset} onOpenChange={setReset}><DialogContent><DialogHeader><DialogTitle>Use the starter layout?</DialogTitle><DialogDescription>{starterWording?"This replaces the document body, including edited wording and formatting, with the starter content. The document title, company details and PDF style are retained.":"This replaces the unsaved layout. Company details and approved wording are retained."} Published versions and issued PDFs stay unchanged.</DialogDescription></DialogHeader><DialogFooter><Button type="button" variant="outline" onClick={() => setReset(false)}>Cancel</Button><Button type="button" onClick={() => { const layout=editableDocumentLayout(starterDocumentLayout(sourceCatalog),sourceCatalog,appearance?.titleAlign,includeIssuer);onChange(starterWording?inlineDocumentWording(layout,starterWording):layout);setReset(false) }}>Replace layout</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
