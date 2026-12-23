import { PDFDocument, PDFName, PDFString, PDFOperator, PDFOperatorNames, rgb, type PDFPage, type PDFFont, type PDFImage } from "pdf-lib"
import fontkit, { type Font } from "@pdf-lib/fontkit"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { downloadDocumentLogo } from "../branding/storage"
import { BusinessError } from "../policy"
import type { DocumentBlock, DocumentPayload } from "./contracts"
import type { PrintableDocument } from "./contracts"
import QRCode from "qrcode"
import type { DocumentFlow } from "./layout"
import { documentLinkSchema, documentFlowNodes } from "./layout"
import { colourChannels, defaultDocumentAppearance, documentAppearanceSchema, headerTextColour } from "./appearance"
import type { DocumentVariant } from "./letterhead"
import { brandingLayer, letterheadPdf, markLetterheadPdf } from "./letterhead-pdf"
import { headingFontSize, lineHeight, paragraphSpaceAfter, textFontSizeSchema } from "./typography"
import { addPdfPanels, type PdfPanel } from "./pdf-panels"

// A fixed, bounded font set is shared by warm requests; PDF font objects remain per document.
const fontFiles = new Map<string, Promise<Buffer>>()
const metricFonts = new Map<string, Promise<Font>>()
function fontBytes(name: string) {
  let bytes = fontFiles.get(name)
  if (!bytes) { bytes = readFile(path.join(process.cwd(), `public/assets/fonts/NotoSans-${name}.ttf`)); fontFiles.set(name, bytes); bytes.catch(() => fontFiles.delete(name)) }
  return bytes
}

// Registered providers supply plain text and tables. No HTML, expressions,
// arbitrary image URLs or industry-specific fields enter this renderer.
export async function renderBusinessDocument(document: PrintableDocument, preview = false, variant: DocumentVariant = "digital") {
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit)
  const style = document.appearance ? documentAppearanceSchema.parse(document.appearance) : defaultDocumentAppearance
  const type = style.typography
  const sectionSize = type?.heading ?? style.fontSize + 1
  const totalSize = type?.total ?? style.fontSize + 1
  const footerSize = type?.footer ?? 8, footerLeading = footerSize + 2
  const continuationSize = type?.title ?? 14
  const profile = style.letterhead
  if (variant === "letterhead" && !profile) throw new BusinessError(409, "Enable letterhead printing for this document template or its issuing company first.")
  if (profile) markLetterheadPdf(pdf)
  const font = await pdf.embedFont(await fontBytes("Regular"), { subset: true })
  const variants: Record<string,PDFFont> = { regular:font }
  const requiredFonts = new Set<string>()
  if(type || style.tableStyle==="banded"||style.headingRules!==undefined||style.headingSpacing!==undefined||style.draftBanner||style.repeatHeading)requiredFonts.add("Bold")
  if(style.boldSignatory&&document.showSignatory!==false)requiredFonts.add("Bold")
  for (const node of documentFlowNodes(document.body ?? [])) {
    if (node.type === "section" && (node.boldLabels || node.boldHeader || node.highlightLastRow || node.highlightSummary)) requiredFonts.add("Bold")
    if ("runs" in node) for (const run of node.runs) {
    const bold = run.bold || node.type === "heading" || !!(type && node.documentTitle)
    if (bold || run.italic) requiredFonts.add(bold ? run.italic ? "BoldItalic" : "Bold" : "Italic")
  }
  }
  for (const name of requiredFonts) variants[name] = await pdf.embedFont(await fontBytes(name), { subset: true })
  const nativeSpacing = style.headingSpacing !== undefined
  const faces = new Map<PDFFont, Font>()
  if (nativeSpacing) for (const [name, face] of Object.entries(variants)) {
    const key = name === "regular" ? "Regular" : name
    let metrics = metricFonts.get(key)
    if (!metrics) { metrics = fontBytes(key).then(bytes => fontkit.create(bytes)); metricFonts.set(key, metrics); metrics.catch(() => metricFonts.delete(key)) }
    faces.set(face, await metrics)
  }
  const orange = style.colour === "charcoal-orange"
  const supported = new Set(font.getCharacterSet()), ink = orange ? rgb(.145,.157,.165) : style.colour === "black" ? rgb(.08,.08,.08) : style.colour === "teal" ? rgb(.04,.28,.3) : rgb(.1,.15,.2), muted = orange ? rgb(.384,.412,.427) : style.colour === "black" ? rgb(.3,.3,.3) : rgb(.36,.4,.44), pale = orange ? rgb(.957,.961,.961) : style.colour === "black" ? rgb(.95,.95,.95) : rgb(.94,.96,.97)
  const palette = orange ? style.palette : undefined
  const white = rgb(1,1,1)
  const headerFill = palette ? rgb(...colourChannels(palette.header)) : rgb(.208,.235,.243)
  const headerInk = palette ? rgb(...colourChannels(headerTextColour(palette.header))) : white
  const accent = palette ? rgb(...colourChannels(palette.accent)) : orange ? rgb(.85,.545,.314) : ink
  const accentPale = palette ? rgb(.88+.12*accent.red,.88+.12*accent.green,.88+.12*accent.blue) : orange ? rgb(1,.949,.902) : pale
  const panelColour: [number, number, number] = [accentPale.red, accentPale.green, accentPale.blue]
  const panels: PdfPanel[] = []
  const emphasisInk = style.softEmphasis ? rgb(.3,.3,.3) : ink
  const margin = { standard: 42, narrow: 32, wide: 54 }[style.margins], fullWidth = 595 - margin * 2, pageTop = 842 - margin - 5, top = profile ? Math.min(pageTop,842-profile.topMm*72/25.4) : pageTop
  const gap = style.spacing === "compact" ? 3 : 6, after = style.spacing === "compact" ? 6 : 9, draftNoticeGap = 6
  const textLeading = (size: number) => style.lineHeight !== undefined ? size * style.lineHeight : size + gap
  const blockAfter = (fallback = after) => style.spaceAfter ?? fallback
  const tableSize = type?.tableBody ?? style.fontSize - 1, headerSize = type?.tableHeader ?? tableSize
  const tableLineHeight = (size: number) => style.lineHeight !== undefined ? size * style.lineHeight : size + (style.spacing === "compact" ? 3 : 5)
  const tableLeading = tableLineHeight(tableSize), padding = style.tablePadding ?? (style.spacing === "compact" ? 8 : 12)
  let width = fullWidth, contentX = margin, pageIndex = 0
  let page = pdf.addPage([595,842]), y = pageTop, logo: PDFImage | undefined, brandingDepth = 0
  const pages = [page], pageStarts = [pageTop]
  // Track painted edges, not leftover baselines/padding. Heading margins can then
  // collapse consistently beside paragraphs, table borders, cards and dividers.
  type ContentEdge = { page: number; bottom: number }
  let bodySpacing = false, contentEdge: ContentEdge | undefined, pendingHeading: (ContentEdge & { gap: number }) | undefined
  function inkBounds(text: string, face: PDFFont, size: number) {
    const metrics = faces.get(face)
    if (!metrics) return { top: size * .75, bottom: -size * .25 }
    let top = 0, bottom = 0
    for (const char of text) if (char.trim()) { const box = metrics.glyphForCodePoint(char.codePointAt(0)!).bbox; top = Math.max(top, box.maxY); bottom = Math.min(bottom, box.minY) }
    return { top: top * size / metrics.unitsPerEm, bottom: bottom * size / metrics.unitsPerEm }
  }
  function recordBottom(value: number) {
    if (!nativeSpacing || !bodySpacing) return
    if (!contentEdge || pageIndex > contentEdge.page || pageIndex === contentEdge.page && value < contentEdge.bottom) contentEdge = { page: pageIndex, bottom: value }
  }
  function recordText(text: string, face: PDFFont, size: number, baseline: number) { if (nativeSpacing && bodySpacing) recordBottom(baseline + inkBounds(text, face, size).bottom) }
  function afterHeading(topOffset: number) {
    if (!nativeSpacing || !bodySpacing || !pendingHeading) return false
    if (pendingHeading.page === pageIndex) y = pendingHeading.bottom - pendingHeading.gap - topOffset
    pendingHeading = undefined
    return true
  }
  function beforeGroup(topOffset: number) {
    if (afterHeading(topOffset) || !nativeSpacing || !bodySpacing) return
    if (contentEdge?.page === pageIndex) y = contentEdge.bottom - Math.max(6,blockAfter()) - topOffset
  }
  function afterGroup() {
    if (nativeSpacing && bodySpacing && contentEdge) pendingHeading = { ...contentEdge, gap: Math.max(6,blockAfter()) }
  }
  function beforeHeading(topOffset: number, needed: number) {
    pendingHeading = undefined
    if (contentEdge?.page === pageIndex) y = contentEdge.bottom - style.headingSpacing! - topOffset
    ensure(needed)
  }

  const beginBranding = (p: PDFPage) => p.pushOperators(PDFOperator.of(PDFOperatorNames.BeginMarkedContent,[brandingLayer]))
  const endBranding = (p: PDFPage) => p.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent))
  function branding(operation: () => void) { if (!profile) return operation(); const first = brandingDepth++ === 0; if(first)beginBranding(page);try{operation()}finally{brandingDepth--;if(first)endBranding(page)} }
  const [logoWidth, logoHeight] = { small: [110,40], medium: [145,55], large: [180,68] }[style.logoSize]
  if(document.logoDataUrl&&(!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(document.logoDataUrl)||document.logoDataUrl.length>400000))throw new BusinessError(400,"Use a bounded PNG document logo.")
  if (document.logoDataUrl || document.branding?.logo) logo = await pdf.embedPng(document.logoDataUrl ? Buffer.from(document.logoDataUrl.split(',')[1], 'base64') : await downloadDocumentLogo(document.branding!.logo!.path))
  function drawLogo(align = style.logoAlign) {
    if (!logo) return
    const scaled = logo.scale(Math.min(logoWidth/logo.width,logoHeight/logo.height))
    const x = margin + (align === "center" ? (width-scaled.width)/2 : align === "right" ? width-scaled.width : 0)
    branding(()=>page.drawImage(logo!,{x,y:y-scaled.height,width:scaled.width,height:scaled.height})); y-=logoHeight+13
  }
  function watermark() {
    if (!logo || !style.watermark) return
    const scaled = logo.scale(Math.min(300/logo.width,160/logo.height))
    branding(()=>page.drawImage(logo!,{x:(595-scaled.width)/2,y:(842-scaled.height)/2,width:scaled.width,height:scaled.height,opacity:.035}))
  }
  function nextPage() {
    contentEdge = undefined; pendingHeading = undefined
    if(profile&&brandingDepth)endBranding(page)
    pageIndex++
    if (pages[pageIndex]) { page=pages[pageIndex]; y=pageStarts[pageIndex]; if(profile&&brandingDepth)beginBranding(page); return }
    if (pages.length >= 100) throw new BusinessError(413, "This document exceeds 100 pages. Shorten the template or saved details.")
    page = pdf.addPage([595,842]); pages.push(page); y = pageTop
    const enclosingDepth=brandingDepth,wasBodySpacing=bodySpacing;brandingDepth=0;bodySpacing=false
    // Page branding always uses the full page, including pages created in a column.
    const savedWidth=width,savedX=contentX; width=fullWidth;contentX=margin
    try {
      watermark(); if(style.repeatLogo)drawLogo(); if(profile){if(y<top)throw new BusinessError(400,"Increase the reserved header space to fit the company logo.");y=top}
      // A branding paragraph can itself overflow. Continuation identity stays
      // outside that paragraph's branding layer, including the letterhead copy.
      if(style.repeatHeading){paragraph(document.title,continuationSize,ink,"right",after,variants.Bold);paragraph(`${document.reference} | ${document.date}`,9,muted,"right");if(style.draftBanner&&preview)drawDraftNotice()}
    }
    finally { width=savedWidth;contentX=savedX;bodySpacing=wasBodySpacing;brandingDepth=enclosingDepth;if(profile&&enclosingDepth)beginBranding(page) }
    pageStarts[pageIndex]=y
  }
  function ensure(height: number) { if (y-height < bottom) nextPage() }
  function wrap(value: string, maxWidth: number, size = style.fontSize, face = font) {
    const rows: string[] = []
    const clean = value.replace(/\r/g,"").replace(/\t/g," ").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"")
    if ([...clean].some(c => c !== "\n" && !supported.has(c.codePointAt(0)!))) throw new BusinessError(400, "The PDF font cannot render some characters. Ask your administrator about language support.")
    for (const paragraph of clean.split("\n")) {
      let row = ""
      for (const word of paragraph.split(/\s+/)) {
        const candidate = row ? `${row} ${word}` : word
        if (face.widthOfTextAtSize(candidate,size) <= maxWidth) { row = candidate; continue }
        if (row) rows.push(row); row = ""
        for (const char of word) { if (row && face.widthOfTextAtSize(row+char,size)>maxWidth) { rows.push(row); row="" }; row+=char }
      }
      rows.push(row)
    }
    return rows
  }
  const footerLines = style.footer ? wrap(style.footer,width,footerSize) : []
  if (footerLines.length > 6) throw new BusinessError(400,"The footer is too long for these margins. Shorten it before previewing.")
  const pageLabelY = profile ? Math.max(profile.bottomMm*72/25.4+4, footerLines.length ? footerLines.length*footerLeading+64 : 34) : 34
  const bottom = Math.max(margin+23, footerLines.length ? footerLines.length*footerLeading+64 : 0, profile ? pageLabelY+16 : 0)
  function paragraph(value: string, size = style.fontSize, color = ink, align: "left" | "center" | "right" = "left", trailing = after, face = font) {
    if (!value) return
    const lines = wrap(value,width,size,face)
    afterHeading(inkBounds(lines[0] ?? "",face,size).top)
    for (const line of lines) {
      if(!line){const blank=style.lineHeight!==undefined||style.spaceAfter!==undefined?textLeading(size):blockAfter();ensure(blank);y-=blank;recordBottom(y);continue}
      ensure(Math.max(size+7,textLeading(size)))
      const used=face.widthOfTextAtSize(line,size),x=contentX+(align==="center"?(width-used)/2:align==="right"?width-used:0)
      page.drawText(line,{x,y,size,font:face,color});recordText(line,face,size,y);y-=textLeading(size)
    }
    y-=blockAfter(trailing)
  }
  function drawDraftNotice(){
    const height=textLeading(9)+12;ensure(height+10+draftNoticeGap);y-=draftNoticeGap;const bannerTop=y+9
    panels.push({page,x:contentX,y:bannerTop-height,width,height,colour:panelColour})
    const savedX=contentX,savedWidth=width;contentX+=10;width-=20;y=bannerTop-15
    paragraph("DRAFT PREVIEW - NOT ISSUED",9,orange&&!palette?rgb(.60,.298,.094):ink,"left",0,variants.Bold)
    contentX=savedX;width=savedWidth;y=bannerTop-height-18
  }
  type TextBlock = Extract<DocumentFlow[number],{runs:unknown}>
  function textSize(node: TextBlock, terms = false) {
    if (type) {
      if (node.documentTitle) return type.title
      if (node.type === "heading") return type.heading
      return terms || (document.terms && node.runs.some(run => run.text === document.terms)) ? type.terms : type.body
    }
    return node.type==="heading"?headingFontSize(style.fontSize,node.level??2):style.fontSize
  }
  function formatted(node:TextBlock, following = 35, terms = false) {
    const nativeHeading = nativeSpacing && bodySpacing && node.type === "heading" && !node.documentTitle
    let firstLine = true
    if (!node.runs.some(run=>run.text.trim())) afterHeading(inkBounds("Ag",font,style.fontSize).top)
    const size=textSize(node,terms)
    const customSize=!type && node.runs.some(run=>run.fontSize!==undefined),runSizes=node.runs.map(run=>type || run.fontSize===undefined?size:textFontSizeSchema.parse(run.fontSize))
    const markerSize=customSize?node.runs.find(run=>run.text.trim())?.fontSize??size:size
    // A large summary value needs ascent above its baseline after a small label.
    // Keep existing full-width document geometry unchanged.
    if(!nativeHeading&&!customSize&&width<fullWidth&&node.type==="heading")y-=Math.max(0,size-style.fontSize)
    const indent = (node.indent ?? 0) * 24 + (node.marker ? Math.max(0,font.widthOfTextAtSize(node.marker,markerSize)+6-24) : 0), available = width - indent
    if(available<=0)throw new BusinessError(400,"Reduce the font size or list indentation for this column.")
    const multiplier = style.lineHeight ?? lineHeight(node.lineSpacing)
    const lineLeading = (size:number) => multiplier !== undefined ? size * multiplier : size + gap
    const leading = lineLeading(size)
    const trailing = style.spaceAfter ?? paragraphSpaceAfter(node.paragraphSpacing) ?? blockAfter()
    // Keep a template heading with the first line of the following content.
    const headingSize=customSize&&runSizes.length?Math.max(...runSizes):size
    if(node.type==="heading"&&!nativeHeading)ensure(Math.min(240,wrap(node.runs.map(run=>run.text).join(""),available,headingSize).length*lineLeading(headingSize)+35))
    type Piece={text:string;font:PDFFont;width:number;underline:boolean;size:number;baseSize:number;shift:number;href?:string}
    let line:Piece[]=[],used=0,marker=node.marker,previousSize=customSize?style.fontSize:size
    function flush(){
      const lineSize=customSize&&line.length?Math.max(...line.map(piece=>Math.max(piece.baseSize,piece.size+piece.shift)),...(marker?[markerSize]:[])):size,advance=customSize?lineLeading(lineSize):leading
      let ascent=customSize?Math.max(0,lineSize-previousSize):0
      if (firstLine && nativeSpacing && bodySpacing) {
        const topInk = Math.max(...line.map(piece => inkBounds(piece.text,piece.font,piece.size).top + piece.shift), marker ? inkBounds(marker,font,markerSize).top : 0)
        if (nativeHeading) { beforeHeading(topInk,Math.min(240,lineLeading(headingSize)*wrap(node.runs.map(run=>run.text).join(""),available,headingSize).length+style.headingSpacing!+following)); ascent=0 }
        else if (afterHeading(topInk)) ascent=0
      }
      firstLine=false
      const currentPage=pageIndex;ensure(Math.max(lineSize+7,advance)+ascent)
      if(customSize&&pageIndex!==currentPage)ascent=Math.max(0,lineSize-style.fontSize)
      y-=ascent;let x=contentX+indent+(node.align==="center"?(available-used)/2:node.align==="right"?available-used:0)
      if(marker){page.drawText(marker,{x:contentX+indent-6-font.widthOfTextAtSize(marker,markerSize),y,size:markerSize,font,color:ink});recordText(marker,font,markerSize,y);marker=undefined}
      let link: { href:string; x:number; end:number; low:number; high:number } | undefined
      function finishLink(){if(!link)return;const annotation=pdf.context.obj({Type:"Annot",Subtype:"Link",Rect:[link.x,link.low,link.end,link.high],Border:[0,0,0],A:{Type:"Action",S:"URI",URI:PDFString.of(link.href)}});const ref=pdf.context.register(annotation);const annotations=page.node.Annots();if(annotations)annotations.push(ref);else page.node.set(PDFName.of("Annots"),pdf.context.obj([ref]));link=undefined}
      for(const piece of line){
        const baseline=y+piece.shift
        const runInk=piece.font===variants.Bold||piece.font===variants.BoldItalic?emphasisInk:ink
        page.drawText(piece.text,{x,y:baseline,size:piece.size,font:piece.font,color:runInk});recordText(piece.text,piece.font,piece.size,baseline)
        if(piece.underline&&piece.width)page.drawLine({start:{x,y:baseline-2},end:{x:x+piece.width,y:baseline-2},thickness:Math.max(.5,piece.size/18),color:runInk})
        if(piece.href){if(link?.href!==piece.href)finishLink();if(!link)link={href:piece.href,x,end:x,low:baseline-3,high:baseline+piece.size};link.end=x+piece.width;link.low=Math.min(link.low,baseline-3);link.high=Math.max(link.high,baseline+piece.size)}else finishLink()
        x+=piece.width
      }
      finishLink();y-=advance;previousSize=lineSize;line=[];used=0
    }
    function add(text:string,f:PDFFont,underline:boolean,runSize:number,baseSize:number,shift:number,href?:string){const w=f.widthOfTextAtSize(text,runSize);line.push({text,font:f,width:w,underline,size:runSize,baseSize,shift,href});used+=w}
    for(const run of node.runs){
      const f=run.bold||node.type==="heading"||type&&node.documentTitle?run.italic?variants.BoldItalic:variants.Bold:run.italic?variants.Italic:font
      const baseSize=type?size:run.fontSize??size,runSize=run.script?baseSize*.7:baseSize,shift=run.script==="super"?baseSize*.35:run.script==="sub"?-baseSize*.2:0
      const href=run.href?new URL(documentLinkSchema.parse(run.href)).href:undefined
      const clean=run.text.replace(/\r/g,"").replace(/\t/g," ").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"")
      if([...clean].some(c=>c!=="\n"&&!supported.has(c.codePointAt(0)!)))throw new BusinessError(400,"The PDF font cannot render some characters. Ask your administrator about language support.")
      for(const word of clean.match(/\n|[^\S\n]+|[^\s]+/g)??[]){
        if(word==="\n"){if(line.length)flush();else{afterHeading(inkBounds("Ag",font,size).top);const blank=style.lineHeight!==undefined||style.spaceAfter!==undefined?leading:trailing;ensure(blank);y-=blank;recordBottom(y)}continue}
        const w=f.widthOfTextAtSize(word,runSize)
        if(used+w>available&&line.length)flush()
        if(!line.length&&/^\s+$/.test(word))continue
        if(w<=available){add(word,f,!!run.underline||!!href,runSize,baseSize,shift,href);continue}
        for(const char of word){const charWidth=f.widthOfTextAtSize(char,runSize);if(charWidth>available)throw new BusinessError(400,"Reduce the font size or list indentation for this column.");if(used+charWidth>available&&line.length)flush();add(char,f,!!run.underline||!!href,runSize,baseSize,shift,href)}
      }
    }
    if(line.length)flush();else if(marker){ensure(markerSize+7);page.drawText(marker,{x:contentX+indent-6-font.widthOfTextAtSize(marker,markerSize),y,size:markerSize,font,color:ink});y-=customSize?lineLeading(markerSize):leading}else if(style.lineHeight!==undefined||style.spaceAfter!==undefined){ensure(leading);y-=leading}y-=trailing
    if (nativeSpacing && bodySpacing && firstLine) recordBottom(y)
    if (nativeHeading) pendingHeading = contentEdge ? { ...contentEdge, gap: style.headingSpacing! } : undefined
  }
  function section(title: string, following=49, align: "left" | "center" | "right" = "left") {
    if (nativeSpacing && bodySpacing) { if(title.trim())formatted({type:"heading",level:3,align,runs:[{text:title}]},following);return }
    const before=style.spaceAfter!==undefined?0:style.spacing==="compact"?6:10,size=sectionSize,face=type||style.headingRules!==undefined?variants.Bold:font,lines=wrap(title,width,size,face)
    ensure(before+lines.length*textLeading(size)+blockAfter(3)+following);y-=before;paragraph(title,size,ink,align,3,face)
  }
  function table(headings: string[], rows: string[][], weights: number[], alignEnd = 0, boldHeader = false, highlightLastRow = false, segments: NonNullable<DocumentBlock["table"]>["segments"] = []) {
    beforeGroup(8)
    const baseOffset=style.tablePadding===undefined?-4:-4+(8-padding)/2
    if (!headings.length || headings.length !== weights.length || weights.some(value => value <= 0) || rows.some(row => row.length !== headings.length)) throw new Error("Invalid document table")
    const total = weights.reduce((a,b)=>a+b,0), widths = weights.map(value=>width*value/total), headerFont = type || boldHeader || style.tableStyle === "banded" ? variants.Bold : font
    // Give split summaries room for the currency and amount on one line.
    if (type && highlightLastRow && alignEnd === 1 && widths.length === 2 && rows.length) {
      const needed = variants.Bold.widthOfTextAtSize(rows[rows.length-1][1], type.total) + 13
      const amountWidth = Math.max(widths[1], Math.min(needed, width * .54))
      widths[0] = width - amountWidth
      widths[1] = amountWidth
    }
    function cells(lines: string[][], header: boolean, rowIndex = 0, highlighted = false) {
      const size = header ? headerSize : highlighted && type ? type.total : tableSize
      const leading = tableLineHeight(size), textOffset = baseOffset - (type ? size - 9 : 0)
      const height = Math.max(...lines.map(value=>value.length),1)*leading+padding
      if (header && (style.tableStyle === "shaded" || style.tableStyle === "banded")) page.drawRectangle({x:contentX,y:y-height+8,width,height,color:style.tableStyle==="banded"?headerFill:pale})
      if(!header&&(highlighted||style.tableStyle==="banded"))page.drawRectangle({x:contentX,y:y-height+8,width,height,color:highlighted?accentPale:rowIndex%2===1?pale:white})
      let x=contentX
      const cellFont=header?headerFont:highlighted?variants.Bold:font
      lines.forEach((cell,index)=>{ cell.forEach((line,i)=>{
        let lineX=alignEnd && index>=lines.length-alignEnd ? x+widths[index]-6-cellFont.widthOfTextAtSize(line,size) : x+6
        const baseline=y-i*leading+textOffset,color=header?(style.tableStyle==="banded"?headerInk:boldHeader?emphasisInk:muted):ink
        if(!header&&segments.some(part=>part.column===index)){
          for(const [partIndex,part]of line.split("\u2022").entries()){
            if(partIndex){const marker=cellFont.widthOfTextAtSize("\u2022",size);page.drawRectangle({x:lineX+(marker-3)/2,y:baseline+size*.22,width:3,height:3,color:accent});lineX+=marker}
            if(part)page.drawText(part,{x:lineX,y:baseline,size,font:cellFont,color});lineX+=cellFont.widthOfTextAtSize(part,size)
          }
        }else page.drawText(line,{x:lineX,y:baseline,size,font:cellFont,color})
      }); if(style.tableStyle==="grid")page.drawRectangle({x,y:y-height+8,width:widths[index],height,borderColor:muted,borderWidth:.4});x+=widths[index] })
      y-=height;if(style.tableStyle!=="grid")page.drawLine({start:{x:contentX,y:y+7},end:{x:contentX+width,y:y+7},color:rgb(.85,.88,.9),thickness:.4})
    }
    const headers = headings.map((value,i)=>wrap(value,widths[i]-12,headerSize,headerFont)), headerHeight = Math.max(...headers.map(lines=>lines.length))*tableLineHeight(headerSize)+padding
    const headingDepth=style.repeatHeading?wrap(document.title,fullWidth,continuationSize,variants.Bold).length*textLeading(continuationSize)+blockAfter()+wrap(`${document.reference} | ${document.date}`,fullWidth,9).length*textLeading(9)+blockAfter()+(preview&&style.draftBanner?textLeading(9)+21+draftNoticeGap:0):0
    const freshTop = top - (style.repeatLogo && logo && !profile ? logoHeight+13 : 0)-headingDepth
    if(headerHeight+tableLeading+padding>freshTop-bottom)throw new BusinessError(413,"Table headings are too tall. Shorten them or use compact details.")
    const display=(value:string,row:number,column:number)=>{const parts=segments.find(part=>part.column===column)?.rows[row];if(parts&&parts.join(" | ")!==value)throw new Error("Document table segments must preserve the accepted cell.");return parts?parts.join(" \u2022 "):value}
    const firstHighlighted = highlightLastRow && rows.length === 1
    const firstSize = firstHighlighted && type ? type.total : tableSize
    const firstLines=rows[0]?.map((value,i)=>wrap(display(value,0,i),widths[i]-12,firstSize,firstHighlighted?variants.Bold:font).length)??[1]
    ensure(headerHeight+Math.min(Math.max(...firstLines)*tableLineHeight(firstSize)+padding,freshTop-bottom-headerHeight));cells(headers,true)
    for (const [rowIndex,row] of rows.entries()) {
      const highlighted=highlightLastRow&&rowIndex===rows.length-1
      const rowSize = highlighted && type ? type.total : tableSize, rowLeading = tableLineHeight(rowSize)
      if (headerHeight+rowLeading+padding>freshTop-bottom) throw new BusinessError(413,"Reduce table text sizes or shorten the headings.")
      const lines=row.map((value,i)=>wrap(display(value,rowIndex,i),widths[i]-12,rowSize,highlighted?variants.Bold:font));let offset=0,remaining=Math.max(...lines.map(value=>value.length),1)
      // Keep ordinary rows together; split only a cell taller than a fresh page.
      const freshCapacity=Math.floor((freshTop-headerHeight-bottom-padding)/rowLeading)
      if(remaining<=freshCapacity && y-(remaining*rowLeading+padding)<bottom){nextPage();cells(headers,true)}
      while (remaining>0) {
        let capacity=Math.floor((y-bottom-padding)/rowLeading)
        if (capacity<1) { nextPage();cells(headers,true);capacity=Math.floor((y-bottom-padding)/rowLeading) }
        const count=Math.min(capacity,remaining)
        cells(lines.map(value=>value.slice(offset,offset+count)),false,rowIndex,highlighted);offset+=count;remaining-=count
      }
    }
    recordBottom(y+7)
    // The table cursor is below its border, but is not yet a text baseline.
    // Keep room for the next line's ascent even when paragraph space is zero.
    y-=style.spaceAfter!==undefined?style.fontSize+style.spaceAfter:style.spacing==="compact"?8:13
  }
  const inlineTitle = documentFlowNodes(document.body ?? []).some(node => "runs" in node && node.documentTitle)
  const leadingTitle = document.body?.[0]
  const hasLeadingTitle = !!leadingTitle && "runs" in leadingTitle && !!leadingTitle.documentTitle
  let referenceInHeader = false
  watermark()
  if(style.headerLayout==="beside-logo"&&logo&&!profile&&(!inlineTitle||hasLeadingTitle)){
    const rowTop=y;drawLogo("left");const logoBottom=y
    const savedX=contentX,savedWidth=width
    contentX=margin+logoWidth+20;width=fullWidth-logoWidth-20
    const titleSize=type ? type.title : hasLeadingTitle&&leadingTitle&&"runs" in leadingTitle?Math.max(leadingTitle.type==="heading"?headingFontSize(style.fontSize,leadingTitle.level??2):style.fontSize,...leadingTitle.runs.map(run=>run.fontSize??0)):style.titleSize
    y=style.referenceLayout==="header"?rowTop-titleSize*.8:rowTop-Math.max(titleSize,logoHeight/2+titleSize*.3)
    if(style.companyHeading)branding(()=>paragraph(document.company.name,style.fontSize+7))
    if(hasLeadingTitle&&leadingTitle&&"runs" in leadingTitle)formatted(leadingTitle)
    else paragraph(document.title,style.titleSize,ink,style.titleAlign,after,type?variants.Bold:font)
    if(style.referenceLayout==="header"){paragraph(`${document.reference} | ${document.date}`,9,muted,"right");referenceInHeader=true}
    contentX=savedX;width=savedWidth;y=Math.min(logoBottom,y)-6
  }else{
    drawLogo()
    if(style.companyHeading)branding(()=>paragraph(document.company.name,style.fontSize+7))
    if(profile){if(document.issuer.address)branding(()=>paragraph(document.issuer.address,9,muted));if(y<top)throw new BusinessError(400,"Increase the reserved header space or shorten the company's digital header before previewing.");y=top}
    if(hasLeadingTitle&&leadingTitle&&"runs" in leadingTitle)formatted(leadingTitle)
    else if(!inlineTitle)paragraph(document.title,style.titleSize,ink,style.titleAlign,after,type?variants.Bold:font)
  }
  if(referenceInHeader){/* The same reference/date are already below the heading. */}
  else if(style.referenceLayout==="split"){
    const left=wrap(document.reference,width*.65-8,9),right=wrap(document.date,width*.35,9)
    for(let i=0;i<Math.max(left.length,right.length);i++){ensure(Math.max(16,textLeading(9)));if(left[i])page.drawText(left[i],{x:margin,y,size:9,font,color:muted});if(right[i])page.drawText(right[i],{x:margin+width-font.widthOfTextAtSize(right[i],9),y,size:9,font,color:muted});y-=textLeading(9)}y-=blockAfter()
  }else paragraph(`${document.reference} | ${document.date}`,9,muted)
  if(style.draftBanner){
    if(document.issuer.address&&!profile)paragraph(document.issuer.address,9,muted)
    if(preview)drawDraftNotice()
  }else{
    if (preview) paragraph("DRAFT PREVIEW - NOT ISSUED",10,muted)
    if (document.issuer.address && !profile) paragraph(document.issuer.address,9,muted)
  }
  function labelValue(label:string,value:string){
    afterHeading(Math.max(inkBounds(label,font,tableSize).top,inkBounds(value,font,tableSize).top))
    const size=tableSize,labelWidth=width*.48,valueWidth=width-labelWidth-10,labelLines=wrap(label,labelWidth,size),valueLines=wrap(value,valueWidth,size)
    let offset=0,remaining=Math.max(labelLines.length,valueLines.length)
    while(remaining){ensure(textLeading(size)+8);const count=Math.min(remaining,Math.max(1,Math.floor((y-bottom-8)/textLeading(size))))
      for(let i=0;i<count;i++){
        const left=labelLines[offset+i],right=valueLines[offset+i],baseline=y-i*textLeading(size)
        if(left){page.drawText(left,{x:contentX,y:baseline,size,font,color:muted});recordText(left,font,size,baseline)}
        if(right){page.drawText(right,{x:contentX+width-font.widthOfTextAtSize(right,size),y:baseline,size,font,color:ink});recordText(right,font,size,baseline)}
      }
      y-=count*textLeading(size);offset+=count;remaining-=count
    }
    y-=blockAfter()
  }
  function summaryBar(summary:NonNullable<DocumentBlock["summary"]>){
    beforeGroup(9)
    const face=variants.Bold,left=wrap(summary.label+":",width*.4-20,type?.total??style.fontSize,face),right=wrap(summary.value,width*.6-20,totalSize,face)
    const height=Math.max(left.length,right.length)*textLeading(totalSize)+20;ensure(height+12)
    const startY=y;panels.push({page,x:contentX,y:y-height+9,width,height,colour:panelColour})
    for(const [i,line]of left.entries())page.drawText(line,{x:contentX+10,y:startY-8-i*textLeading(totalSize),size:type?.total??style.fontSize,font:face,color:ink})
    for(const [i,line]of right.entries())page.drawText(line,{x:contentX+width-10-face.widthOfTextAtSize(line,totalSize),y:startY-8-i*textLeading(totalSize),size:totalSize,font:face,color:ink})
    recordBottom(startY-height+9)
    y=startY-height-blockAfter()
    afterGroup()
  }
  type SectionOptions=Omit<Extract<DocumentFlow[number],{type:"section"}>,"type"|"blocks">
  async function drawBlocks(blocks:DocumentPayload["blocks"],compact=false, options:SectionOptions={}){for (const block of blocks) {
    let following=49
    if(block.table&&!block.paragraphs?.length&&!compact){const t=block.table,total=t.widths.reduce((a,b)=>a+b,0),count=(row:string[])=>Math.max(...row.map((value,i)=>wrap(value,width*t.widths[i]/total-12,tableSize).length),1);following=Math.min(240,(count(t.headings)+count(t.rows[0]??t.headings))*tableLeading+30)}
    if(!options.hideTitle||!block.table)section(block.title,following,options.textAlign)
    if(options.panel){afterHeading(style.fontSize);ensure(90)}
    const panelStart=pageIndex,panelY=y+style.fontSize,savedX=contentX,savedWidth=width
    if(options.panel){contentX+=10;width-=20;y-=10}
    const summary=options.highlightSummary?block.summary:undefined
    if(summary&&block.paragraphs?.[summary.paragraphIndex]!==`${summary.label}: ${summary.value}`)throw new Error("Document summary must preserve its accepted paragraph.")
    for (const [index,text]of (block.paragraphs??[]).entries()) if(index!==summary?.paragraphIndex)paragraph(text,options.panel&&text===block.qrCode?8:block.key==="terms"&&type?type.terms:style.fontSize,options.panel&&text===block.qrCode?muted:ink,options.textAlign??"left",compact?2:after)
    if (block.table) {
      if(compact){const t=block.table;for(const [rowIndex,row]of t.rows.entries()){
        if(options.labelValue&&rowIndex>0&&t.groupStarts?.includes(rowIndex)){
          ensure(textLeading(tableSize)+18)
          page.drawLine({start:{x:contentX,y:y+5},end:{x:contentX+width,y:y+5},thickness:.5,color:rgb(.85,.88,.9)});y-=5
        }
        if(row.length===2&&options.labelValue)labelValue(row[0],row[1])
        else if(row.length===2&&options.labelsAbove){
          const labelHeight=wrap(row[0],width,style.fontSize,options.boldLabels?variants.Bold:font).length*textLeading(style.fontSize)+blockAfter()
          ensure(Math.min(labelHeight+textLeading(style.fontSize)+7,top-bottom))
          formatted({type:"paragraph",align:options.textAlign??"left",runs:[{text:row[0],bold:!!options.boldLabels}]})
          paragraph(row[1],style.fontSize,ink,options.textAlign??"left",2)
        }else if(row.length===2&&options.boldLabels)formatted({type:"paragraph",align:options.textAlign??"left",runs:[{text:`${row[0]}: `,bold:true},{text:row[1]}]})
        else paragraph(row.length===2?`${row[0]}: ${row[1]}`:row.map((cell,i)=>`${t.headings[i]}: ${cell}`).join(" | "),style.fontSize,ink,options.textAlign??"left",2)
      };if(!t.rows.length)paragraph(t.headings.join(" | "))}
      else if(options.tableColumns&&block.table.rows.length>1){
        if(savedWidth!==fullWidth)throw new BusinessError(400,"Place a split table outside other columns.")
        const split=Math.ceil(block.table.rows.length/2),source=block.table
        await drawFlow([{type:"columns",columns:[0,1].map(index=>{
          const start=index?split:0,end=index?source.rows.length:split
          return [{...options,type:"section" as const,panel:false,tableColumns:undefined,hideTitle:true,highlightLastRow:!!index&&options.highlightLastRow,blocks:[{title:block.title,table:{...source,rows:source.rows.slice(start,end),segments:source.segments?.map(part=>({...part,rows:part.rows.slice(start,end)}))}}]}]
        })}])
      }else table(block.table.headings,block.table.rows,block.table.widths,options.alignEnd,options.boldHeader,options.highlightLastRow,options.squareSeparators?block.table.segments:[])
    }
    if(compact && style.spaceAfter===undefined)y-=after-2
    if(block.qrCode){if(block.qrCode.length>1000||!/^https?:\/\//.test(block.qrCode))throw new BusinessError(400,"Invalid document registration link.");ensure(90);const image=await pdf.embedPng(await QRCode.toBuffer(block.qrCode,{width:240,margin:2,errorCorrectionLevel:'M'}));page.drawImage(image,{x:contentX,y:y-80,width:80,height:80});recordBottom(y-80);y-=92}
    if(summary)summaryBar(summary)
    if(options.panel){
      for(let index=panelStart;index<=pageIndex;index++){
        const panelTop=index===panelStart?panelY:pageStarts[index]+style.fontSize,panelBottom=Math.max(bottom,index===pageIndex?y-10:bottom)
        panels.push({page:pages[index],x:savedX,y:panelBottom,width:savedWidth,height:panelTop-panelBottom})
      }
      recordBottom(Math.max(bottom,y-10));y-=10;contentX=savedX;width=savedWidth
      afterGroup()
    }
  }}
  function issuerMetrics() {
      const signatoryFont=style.boldSignatory?variants.Bold:font,signatoryInk=style.boldSignatory?emphasisInk:ink
      const contactHeight=document.issuer.contact?wrap(document.issuer.contact,width,9).length*textLeading(9)+blockAfter()+(style.signatoryBlankLines?Math.max(0,16-textLeading(9)):0):0
      const signatureGap=style.signatoryBlankLines ? style.signatoryBlankLines*(textLeading(style.fontSize)+blockAfter()) : 12
      const height=style.issuerLayout==="split"
        ? 16+textLeading(9)+blockAfter(3)+Math.max(wrap(document.company.name,(width-18)/2,style.fontSize,signatoryFont).length,wrap(document.issuer.signatory,(width-18)/2,style.fontSize,signatoryFont).length)*textLeading(style.fontSize)+blockAfter()+signatureGap+contactHeight
        : 6+textLeading(9)+blockAfter(3)+(wrap(document.company.name,width,style.fontSize,signatoryFont).length+wrap(document.issuer.signatory,width,style.fontSize,signatoryFont).length)*textLeading(style.fontSize)+blockAfter()*2+signatureGap+contactHeight
      return { height, signatoryFont, signatoryInk, signatureGap }
  }
  function drawIssuer() {
    if(document.showSignatory!==false){
      const { height, signatoryFont, signatoryInk, signatureGap } = issuerMetrics()
      ensure(height);y-=6
      if(style.issuerLayout==="split"){
        page.drawLine({start:{x:contentX,y:y+4},end:{x:contentX+width,y:y+4},thickness:.4,color:rgb(.85,.88,.9)})
        y-=10;paragraph("Issued by",9,muted,"left",3);y-=signatureGap
        const savedX=contentX,savedWidth=width,startY=y;width=(savedWidth-18)/2
        paragraph(document.company.name,style.fontSize,signatoryInk,"left",after,signatoryFont);const endY=y
        contentX=savedX+(savedWidth+18)/2;y=startY
        paragraph(document.issuer.signatory,style.fontSize,signatoryInk,"right",after,signatoryFont)
        contentX=savedX;width=savedWidth;y=Math.min(y,endY)
      }else{paragraph("Issued by",9,muted,"left",3);paragraph(document.company.name,style.fontSize,signatoryInk,"left",after,signatoryFont);y-=signatureGap;paragraph(document.issuer.signatory,style.fontSize,signatoryInk,"left",after,signatoryFont)}
    }
    if (document.issuer.contact) branding(()=>paragraph(document.issuer.contact,9,muted))
  }
  function flowTop(node:DocumentFlow[number]|undefined):number {
    if(!node)return 0
    if("runs" in node)return Math.max(0,...node.runs.map(run=>inkBounds(run.text,run.bold||node.type==="heading"?variants.Bold:font,type?textSize(node):run.fontSize??textSize(node)).top))
    if(node.type==="section") {const block=node.blocks[0];if(!block)return 0;if(!node.hideTitle||!block.table)return inkBounds(block.title,variants.Bold,sectionSize).top;return block.paragraphs?.length?inkBounds(block.paragraphs[0],font,style.fontSize).top:8}
    return node.type==="rule"?-6:style.fontSize
  }
  // Keep a closing section with the signing block when both fit on a fresh page.
  // Only inspect a simple text tail. Tables and columns paginate independently.
  function keepClosingSection(nodes: DocumentFlow) {
    if (!type || width !== fullWidth || document.showSignatory === false) return
    const hasInlineIssuer = nodes.at(-1)?.type === "issuer"
    if (!hasInlineIssuer && documentFlowNodes(document.body ?? []).some(node => node.type === "issuer")) return
    const tail = hasInlineIssuer ? nodes.slice(0,-1) : nodes
    if (!tail.length || tail.some(node => node.type !== "paragraph")) return
    let needed = issuerMetrics().height + textLeading(sectionSize) + (style.headingSpacing ?? after) * 2
    for (const node of tail) if (node.type === "paragraph") {
      const size = textSize(node, true)
      const count = wrap(node.runs.map(run => run.text).join(""), width - (node.indent ?? 0)*24, size).length
      needed += count * textLeading(size) + blockAfter()
    }
    if (needed < pageStarts[pageIndex] - bottom && y - needed < bottom) nextPage()
  }
  async function drawFlow(nodes:DocumentFlow) {
    let inTerms = false
    for(const [nodeIndex,node] of nodes.entries()) {
      // Older templates store authored terms as ordinary paragraphs and lists.
      if (node.type === "heading") {
        inTerms = /^(terms\b|transfer conditions\b)/i.test(node.runs.map(run=>run.text).join("").trim())
        if (inTerms) keepClosingSection(nodes.slice(nodeIndex+1))
      }
      if (node.type === "section") inTerms = node.blocks.some(block => block.key === "terms")
      if(node.type==="panel") {
        if(node.content.some(child=>child.type==="panel"))throw new BusinessError(400,"Use shaded panels without nesting.")
        beforeGroup(style.fontSize);ensure(90)
        contentEdge=undefined;pendingHeading=undefined
        const startPage=pageIndex,startY=y+style.fontSize,savedX=contentX,savedWidth=width,panelPadding=10
        contentX+=panelPadding;width-=panelPadding*2;y-=panelPadding
        await drawFlow(node.content)
        for(let index=startPage;index<=pageIndex;index++){
          const panelTop=index===startPage?startY:pageStarts[index]+style.fontSize,panelBottom=Math.max(bottom,index===pageIndex?y-panelPadding:bottom)
          panels.push({page:pages[index],x:savedX,y:panelBottom,width:savedWidth,height:panelTop-panelBottom})
        }
        recordBottom(Math.max(bottom,y-panelPadding));pendingHeading=undefined
        contentX=savedX;width=savedWidth;y-=panelPadding+Math.max(style.fontSize,blockAfter())
        afterGroup()
      }else if(node.type==="columns") {
        if(node.columns.length<1||node.columns.length>3||node.columns.some(column=>column.some(child=>child.type==="columns"||child.type==="panel")))throw new BusinessError(400,"Use one to three columns without nested rows or panels.")
        const panelled=node.columnPanels?node.columnPanels.some(Boolean):!!node.panel,rowPadding=node.panel||node.columnPanels?.some(Boolean)?10:0
        beforeGroup(panelled?style.fontSize:Math.max(...node.columns.map(column=>flowTop(column[0])))-rowPadding)
        const savedX=contentX,savedWidth=width,columnGap=18,panelPadding=rowPadding
        const weights=node.columns.map((_,i)=>node.balance==="first-wide"&&i===0||node.balance==="last-wide"&&i===node.columns.length-1?2:1)
        const unitWidth=(savedWidth-columnGap*(node.columns.length-1))/weights.reduce((a,b)=>a+b,0)
        // Keep a leading registration block with its QR code before starting either column.
        let minimumHeight=65
        for(const [i,[first]] of node.columns.entries()){
          if(first?.type!=="section")continue
          const block=first.blocks[0]
          if(!block?.qrCode)continue
          const inset=panelPadding+(first.panel?10:0)
          const available=unitWidth*weights[i]-2*inset
          const heading=textLeading(sectionSize)+(style.headingSpacing??after)
          const lines=(block.paragraphs??[]).reduce((height,text)=>{
            const size=first.panel&&text===block.qrCode?8:style.fontSize
            return height+wrap(text,available,size).length*textLeading(size)+blockAfter(first.compact?2:after)
          },0)
          minimumHeight=Math.max(minimumHeight,heading+lines+2*inset+92)
        }
        ensure(Math.min(minimumHeight,pageStarts[pageIndex]-bottom))
        const startPage=pageIndex,startY=y
        const columnEnds: { page: number; y: number }[] = []
        let endPage=startPage,endY=startY,columnX=savedX,endEdge:ContentEdge|undefined
        for(const [index,column] of node.columns.entries()) {
          contentEdge=undefined;pendingHeading=undefined
          pageIndex=startPage;page=pages[pageIndex];y=startY-panelPadding;contentX=columnX+panelPadding;width=unitWidth*weights[index]-panelPadding*2
          columnX+=width+panelPadding*2+columnGap
          await drawFlow(column)
          columnEnds.push({ page: pageIndex, y })
          const edge=contentEdge as ContentEdge|undefined
          if(edge&&(!endEdge||edge.page>endEdge.page||edge.page===endEdge.page&&edge.bottom<endEdge.bottom))endEdge={...edge}
          if(pageIndex>endPage || pageIndex===endPage&&y<endY){endPage=pageIndex;endY=y}
        }
        if(panelled){
          // A shorter background can stop early. Following content still clears the entire row.
          let x=savedX
          for(const [columnIndex,weight] of weights.entries()){
            const end=node.fitPanels?columnEnds[columnIndex]:{page:endPage,y:endY}
            if(node.columnPanels?.[columnIndex]??node.panel){
              for(let index=startPage;index<=end.page;index++){
                const panelTop=(index===startPage?startY:pageStarts[index])+style.fontSize
                const panelBottom=Math.max(bottom,index===end.page?end.y-panelPadding:bottom)
                panels.push({page:pages[index],x,y:panelBottom,width:unitWidth*weight,height:panelTop-panelBottom})
              }
            }
            x+=unitWidth*weight+columnGap
          }
        }
        contentX=savedX;width=savedWidth;pageIndex=endPage;page=pages[pageIndex];y=endY-panelPadding-blockAfter()
        // Without edge-based spacing the next paragraph starts directly on this baseline.
        if(node.fitPanels && panelled && !nativeSpacing) y-=style.fontSize
        contentEdge=endEdge;pendingHeading=undefined;if(panelled)recordBottom(Math.max(bottom,endY-panelPadding))
        afterGroup()
      }else if(node.type==="issuer")drawIssuer()
      else if(node.type==="section")await drawBlocks(node.blocks,node.compact,node)
      else if(node.type==="pageBreak")nextPage()
      else if(node.type==="rule"){beforeGroup(-6);ensure(20);y-=6;page.drawLine({start:{x:contentX,y},end:{x:contentX+width,y},thickness:.6,color:muted});recordBottom(y);y-=14}
      else {
        formatted(node,nodes[nodeIndex+1]?.type==="columns"?65:nodes[nodeIndex+1]?.type==="panel"?90:35,inTerms)
        if(nativeSpacing&&node.indent&&!((nodes[nodeIndex+1] as {indent?:number}|undefined)?.indent)&&contentEdge)pendingHeading={...contentEdge,gap:Math.max(6,blockAfter())}
      }
    }
  }
  bodySpacing = true;contentEdge = undefined;pendingHeading = undefined
  if(document.body)await drawFlow(leadingTitle&&"runs" in leadingTitle&&leadingTitle.documentTitle?document.body.slice(1):document.body)
  else{paragraph(document.opening);await drawBlocks(document.blocks);if (document.terms) { section("Terms and notes");paragraph(document.terms,type?.terms) }}
  if(!documentFlowNodes(document.body??[]).some(node=>node.type==="issuer"))drawIssuer()
  if(document.notice)paragraph(document.notice,9,muted)
  pages.forEach((p,i)=>{
    if(footerLines.length){if(profile)beginBranding(p);const ruleY=50+footerLines.length*footerLeading+4;p.drawLine({start:{x:margin,y:ruleY},end:{x:margin+width,y:ruleY},thickness:.4,color:muted});footerLines.forEach((line,index)=>p.drawText(line,{x:margin+(width-font.widthOfTextAtSize(line,footerSize))/2,y:50+(footerLines.length-1-index)*footerLeading,size:footerSize,font,color:muted}));if(profile)endBranding(p)}
    // References can be long; retain the complete identity even with narrow pages.
    const label=`${preview?"DRAFT | ":""}${document.reference} | Page ${i+1} / ${pages.length}`,size=Math.min(footerSize,width/font.widthOfTextAtSize(label,1));p.drawText(label,{x:margin,y:pageLabelY,size,font,color:muted})
  })
  pdf.setTitle(document.title);pdf.setAuthor(document.company.name);pdf.setSubject(document.reference)
  addPdfPanels(pdf,panels)
  const bytes = await pdf.save()
  return variant === "letterhead" ? letterheadPdf(bytes) : bytes
}
