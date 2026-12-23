import { Node, mergeAttributes, isNodeSelection, type Editor } from "@tiptap/core"

export const DocumentColumn = Node.create({
  name: "documentColumn", isolating: true,
  addAttributes: () => ({ panel: { default: null, rendered: false, parseHTML: element => element.dataset.panel === "true" ? true : element.dataset.panel === "false" ? false : null } }),
  content: "(paragraph | heading | bulletList | orderedList | documentSection | documentPageBreak | horizontalRule)+",
  parseHTML: () => [{ tag: "div[data-document-column]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-document-column": "", "data-panel": node.attrs.panel == null ? "inherit" : String(node.attrs.panel), class: `min-w-0 rounded border border-dashed p-2 break-words ${node.attrs.panel === true ? "bg-muted/40" : ""}` }), 0],
})
export const DocumentColumns = Node.create({
  name: "documentColumns", group: "block", content: "documentColumn{1,3}", isolating: true,
  addAttributes: () => ({ balance: { default: null }, panel: { default: null }, fitPanels: { default: null, rendered: false, parseHTML: element => element.dataset.fitPanels === "true" ? true : null } }),
  parseHTML: () => [{ tag: "div[data-document-columns]" }],
  renderHTML: ({ node, HTMLAttributes }) => {
    const weights=Array.from({length:node.childCount},(_,i)=>node.attrs.balance==="first-wide"&&i===0||node.attrs.balance==="last-wide"&&i===node.childCount-1?2:1)
    return ["div", mergeAttributes(HTMLAttributes, { "data-document-columns": "", "data-fit-panels": node.attrs.fitPanels ? "true" : null, style:`--document-columns: ${weights.map(n=>`${n}fr`).join(" ")}`, class: `my-3 grid grid-cols-1 gap-3 sm:grid-cols-[var(--document-columns)] ${node.attrs.fitPanels?"items-start":""} ${node.attrs.panel?"[&>[data-panel=inherit]]:bg-muted/40 [&>[data-document-column]]:rounded-lg":""}` }), 0]
  },
})

export const DocumentPanel = Node.create({
  name: "documentPanel", group: "block", isolating: true,
  content: "(paragraph | heading | bulletList | orderedList | documentSection | documentPageBreak | horizontalRule | documentColumns)+",
  parseHTML: () => [{ tag: "div[data-document-panel]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-document-panel": "", class: "my-3 rounded-lg border bg-muted/40 p-3" }), 0],
})

export function selectedDocumentPanel(editor: Editor) {
  const selection=editor.state.selection
  if(isNodeSelection(selection)&&selection.node.type.name==="documentPanel")return {node:selection.node,pos:selection.from}
  for(let depth=selection.$from.depth;depth>0;depth--)if(selection.$from.node(depth).type.name==="documentPanel")return {node:selection.$from.node(depth),pos:selection.$from.before(depth)}
}

// Group whole sibling blocks rather than replacing selected text or losing tags.
// Unwrapping retains the exact content and its reading order.
export function toggleDocumentPanel(editor: Editor) {
  const panel=selectedDocumentPanel(editor)
  if(panel)return editor.chain().focus().insertContentAt({from:panel.pos,to:panel.pos+panel.node.nodeSize},panel.node.content.toJSON()).run()
  const selection=editor.state.selection,range=selection.$from.blockRange(selection.$to)
  const row=selection.empty?selectedColumnRow(editor):undefined
  if(row&&editor.state.doc.resolve(row.pos).parent.type.name==="doc")return editor.chain().focus().insertContentAt({from:row.pos,to:row.pos+row.node.nodeSize},{type:"documentPanel",content:[row.node.toJSON()]}).setTextSelection(row.pos+4).run()
  if(!range||range.parent.type.name!=="doc")return false
  const content=editor.state.doc.slice(range.start,range.end).content.toJSON()
  if(content.some((node:{type:string})=>node.type==="documentPanel"))return false
  return editor.chain().focus().insertContentAt({from:range.start,to:range.end},{type:"documentPanel",content}).setTextSelection(range.start+1).run()
}

export function selectedColumnRow(editor: Editor) {
  const selection = editor.state.selection
  if (isNodeSelection(selection) && selection.node.type.name === "documentColumns") return { node: selection.node, pos: selection.from }
  for (let depth = selection.$from.depth; depth > 0; depth--) {
    if (selection.$from.node(depth).type.name === "documentColumns") return { node: selection.$from.node(depth), pos: selection.$from.before(depth) }
  }
}

// Reducing the count moves remaining content into the last column. Single column
// unwraps the row. Never discard source sections, fields or wording on resize.
export function setDocumentColumns(editor: Editor, count: number) {
  if (![1, 2, 3].includes(count)) return false
  const row = selectedColumnRow(editor)
  if (row) {
    const columns = Array.from({ length: row.node.childCount }, (_, index) => row.node.child(index).toJSON())
    const content = count === 1 ? columns.flatMap(column => column.content) : Array.from({ length: count }, (_, index) => {
      const blocks = index === count - 1 ? columns.slice(index).flatMap(column => column.content) : columns[index]?.content
      return { type: "documentColumn", ...(columns[index]?.attrs ? { attrs: columns[index].attrs } : {}), content: blocks?.length ? blocks : [{ type: "paragraph" }] }
    })
    const replacement = count === 1 ? content : { type: "documentColumns", attrs: row.node.attrs, content }
    return editor.chain().focus().insertContentAt({ from: row.pos, to: row.pos + row.node.nodeSize }, replacement).setTextSelection(row.pos + (count === 1 ? 1 : 3)).run()
  }
  if (count === 1) return false
  const selection = editor.state.selection
  const blockDepth=selectedDocumentPanel(editor)?2:1
  const pos = selection.$from.depth>=blockDepth ? selection.$from.after(blockDepth) : selection.to
  return editor.chain().focus().insertContentAt(pos, { type: "documentColumns", content: Array.from({ length: count }, () => ({ type: "documentColumn", content: [{ type: "paragraph" }] })) }).setTextSelection(pos + 3).run()
}
