/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict'),{PDFDocument,PDFPage}=require('pdf-lib')
const {documentLayoutSchema,validateDocumentLayout,resolveDocumentLayout,documentFlowNodes,documentLayoutBlocks,inlineDocumentWording}=require('../platform/documents/layout.ts')
const panels=require('../platform/documents/pdf-panels.ts'),{renderBusinessDocument}=require('../platform/documents/pdf.ts'),{defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
const p=text=>({type:'paragraph',content:[{type:'text',text}]}),field=key=>({type:'paragraph',content:[{type:'documentField',attrs:{key},marks:[{type:'bold'}]}]}),section=key=>({type:'documentSection',attrs:{key}})
const row=(...cells)=>({type:'documentColumns',content:cells.map(content=>({type:'documentColumn',content}))}),panel=(...content)=>({type:'documentPanel',content})
const catalog={fields:[{key:'payment.amount',label:'Amount'},{key:'template.opening',label:'Opening'}],sections:[{key:'allocations',label:'Allocations',required:true}]}
const base=body=>({format:1,title:'QA panel',reference:'QA-PANEL',date:'2026-12-04',sourceReference:'QA',company:{name:'QA'},issuer:{address:'',contact:'',signatory:''},showSignatory:false,opening:'',terms:'',branding:null,blocks:[],body,appearance:{...defaultDocumentAppearance,fontSize:9,companyHeading:false,lineHeight:1.2,spaceAfter:0,footer:'QA footer'}})

test('shared panels retain protected facts, wording and bounds without accepting nesting or unknown tags',()=>{
 const layout={type:'doc',content:[panel(row([p('Amount'),field('payment.amount')],[field('template.opening')]),{type:'horizontalRule'},section('allocations'))]},before=JSON.stringify(layout)
 assert.doesNotThrow(()=>validateDocumentLayout(layout,catalog))
 assert.equal(documentLayoutBlocks(layout.content).filter(n=>n.type==='documentSection').length,1)
 assert.equal(documentFlowNodes(resolveDocumentLayout(layout,catalog,{'payment.amount':'100.00','template.opening':'Welcome'},[{key:'allocations',title:'Allocation'}])).filter(n=>n.type==='section').length,1)
 assert.equal(documentLayoutBlocks(inlineDocumentWording(layout,{opening:'Welcome',terms:''}).content).some(n=>n.content?.some(t=>t.text==='Welcome')),true)
 assert.equal(JSON.stringify(layout),before)
 for(const bad of [panel(),panel(panel(p('nested'))),row([panel(p('inside column'))]),panel({...section('allocations'),attrs:{key:'allocations',tableColumns:2}}),panel(row([{...section('allocations'),attrs:{key:'allocations',tableColumns:2}}]))])assert.equal(documentLayoutSchema.safeParse({type:'doc',content:[bad]}).success,false)
 for(const content of [[panel(field('unknown'),section('allocations'))],[panel(section('allocations')),section('allocations')],[panel(field('payment.amount'))]])assert.throws(()=>validateDocumentLayout({type:'doc',content},catalog))
 assert.equal(documentLayoutSchema.safeParse({type:'doc',content:[panel(...Array.from({length:119},()=>p('bounded')))]}).success,true)
 assert.equal(documentLayoutSchema.safeParse({type:'doc',content:[panel(...Array.from({length:120},()=>p('too many')))]}).success,false)
})

test('three columns and two rows share exactly one background and a full-width inner divider',async t=>{
 const drawn=[],backgrounds=[],rules=[],draw=PDFPage.prototype.drawText,line=PDFPage.prototype.drawLine,add=panels.addPdfPanels
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,page:this,...options});return draw.call(this,text,options)})
 t.mock.method(PDFPage.prototype,'drawLine',function(options){rules.push(options);return line.call(this,options)})
 t.mock.method(panels,'addPdfPanels',(pdf,items)=>{backgrounds.push(...items);return add(pdf,items)})
 const text=text=>({type:'paragraph',align:'left',runs:[{text}]}),columns=prefix=>({type:'columns',columns:Array.from({length:3},(_,i)=>[text(prefix+i)])})
 const body=[{type:'panel',content:[columns('TOP'),{type:'rule'},columns('BOTTOM')]},text('AFTER')],before=JSON.stringify(body)
 const bytes=await renderBusinessDocument(base(body),true);assert.equal((await PDFDocument.load(bytes)).getPageCount(),1);assert.equal(JSON.stringify(body),before)
 assert.equal(backgrounds.length,1);assert.equal(backgrounds[0].width,511)
 for(const prefix of ['TOP','BOTTOM'])assert.equal(new Set(drawn.filter(n=>n.text.startsWith(prefix)).map(n=>n.y)).size,1)
 const divider=rules.find(r=>r.start.x===52&&r.end.x===543);assert(divider)
 assert(drawn.find(n=>n.text==='TOP0').y>divider.start.y);assert(drawn.find(n=>n.text==='BOTTOM0').y<divider.start.y)
 assert(drawn.find(n=>n.text==='AFTER').y<backgrounds[0].y)
 assert(drawn.filter(n=>/^(TOP|BOTTOM)/.test(n.text)).every(n=>n.x>=52&&n.x+n.font.widthOfTextAtSize(n.text,n.size)<=543.1))
})

test('long repeated panel content continues safely and digital/letterhead copies preserve every row',async t=>{
 const calls=[],draw=PDFPage.prototype.drawText,backgrounds=[],add=panels.addPdfPanels
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){calls.push({text,page:this,...options});return draw.call(this,text,options)})
 t.mock.method(panels,'addPdfPanels',(pdf,items)=>{backgrounds.push(...items);return add(pdf,items)})
 const document=base([{type:'panel',content:[{type:'section',blocks:[{title:'Allocation',table:{headings:['Item','Amount'],widths:[3,1],rows:Array.from({length:90},(_,i)=>['ALLOCATION_'+i,'100.00'])}}]}]},{type:'paragraph',align:'left',runs:[{text:'AFTER_PANEL'}]}])
 document.appearance={...document.appearance,letterhead:{topMm:45,bottomMm:25}}
 const before=JSON.stringify(document),digital=await renderBusinessDocument(document,true),middle=calls.length,digitalPanels=backgrounds.length,print=await renderBusinessDocument(document,true,'letterhead')
 assert((await PDFDocument.load(digital)).getPageCount()>1);assert.equal((await PDFDocument.load(digital)).getPageCount(),(await PDFDocument.load(print)).getPageCount());assert.equal(JSON.stringify(document),before)
 assert.equal(digitalPanels,(await PDFDocument.load(digital)).getPageCount());assert.equal(backgrounds.length,digitalPanels*2)
 const positions=rows=>rows.map(({text,x,y,size})=>({text,x,y,size}));assert.deepEqual(positions(calls.slice(0,middle)),positions(calls.slice(middle)))
 for(let i=0;i<90;i++)assert.equal(calls.slice(0,middle).filter(n=>n.text==='ALLOCATION_'+i).length,1)
 const after=calls.find(n=>n.text==='AFTER_PANEL'),last=calls.find(n=>n.text==='ALLOCATION_89');assert.equal(after.page,last.page);assert(after.y<last.y)
 assert(calls.filter(n=>/^ALLOCATION_/.test(n.text)).every(n=>n.x>=52&&n.y>100&&n.x+n.font.widthOfTextAtSize(n.text,n.size)<=543.1))
})

test('fitted backgrounds stop at each column end without moving text or extending short columns onto later pages',async t=>{
 const calls=[],backgrounds=[],draw=PDFPage.prototype.drawText,add=panels.addPdfPanels
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){calls.push({text,x:options.x,y:options.y,page:this});return draw.call(this,text,options)})
 t.mock.method(panels,'addPdfPanels',(pdf,items)=>{backgrounds.push(...items);return add(pdf,items)})
 const cells=row([section('allocations')],[p('Reference'),p('Date')])
 const layout={type:'doc',content:[{...cells,attrs:{panel:true}},p('AFTER')]}
 const blocks=[{key:'allocations',title:'Details',paragraphs:Array.from({length:80},(_,i)=>'ITEM_'+i)}]
 const render=async(headingSpacing=8)=>{
   const doc=base(resolveDocumentLayout(layout,catalog,{},blocks))
   if(headingSpacing!==null)doc.appearance.headingSpacing=headingSpacing
   return renderBusinessDocument(doc,true)
 }
 await render()
 const positions=()=>calls.map(({text,x,y})=>({text,x,y}))
 const before=positions()
 assert(backgrounds.length>2)
 assert.equal(backgrounds.filter(b=>b.x===42).length,backgrounds.filter(b=>b.x>42).length)
 calls.length=0
 backgrounds.length=0
 layout.content[0].attrs.fitPanels=true
 await render()
 assert.deepEqual(positions(),before)
 const left=backgrounds.filter(b=>b.x===42),right=backgrounds.filter(b=>b.x>42)
 assert(left.length>1)
 assert.equal(right.length,1)
 assert(right[0].height<left[0].height)
 assert.equal(right[0].y+right[0].height,left[0].y+left[0].height)
 assert(calls.find(c=>c.text==='Date').y>right[0].y)
 const after=calls.find(c=>c.text==='AFTER')
 assert.equal(after.page,left.at(-1).page)
 assert(after.y<left.at(-1).y)
 calls.length=0
 backgrounds.length=0
 await render(null)
 assert(calls.find(c=>c.text==='AFTER').y+9<=backgrounds.filter(b=>b.x===42).at(-1).y)
})

test('individual column backgrounds inherit defaults and can be removed without moving text or changing source facts',async t=>{
 const layout={type:'doc',content:[{...row([field('payment.amount')],[section('allocations')]),attrs:{panel:true}}]},source=JSON.stringify(layout),values={'payment.amount':'500.00'},blocks=[{key:'allocations',title:'Allocation',paragraphs:['Booking']}];
 const inherited=resolveDocumentLayout(layout,catalog,values,blocks);assert.equal(inherited[0].columnPanels,undefined);
 const plainRight=structuredClone(layout);plainRight.content[0].content[1].attrs={panel:false};
 assert.doesNotThrow(()=>validateDocumentLayout(plainRight,catalog));const mixed=resolveDocumentLayout(plainRight,catalog,values,blocks);assert.deepEqual(mixed[0].columnPanels,[true,false]);
 assert.deepEqual(documentFlowNodes(inherited),documentFlowNodes(mixed));assert.equal(JSON.stringify(layout),source);
 for(const value of ['false',1,{colour:'red'}]){const bad=structuredClone(plainRight);bad.content[0].content[1].attrs.panel=value;assert.equal(documentLayoutSchema.safeParse(bad).success,false)}
 const calls=[],backgrounds=[],draw=PDFPage.prototype.drawText,add=panels.addPdfPanels;
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){calls.push({text,...options});return draw.call(this,text,options)});
 t.mock.method(panels,'addPdfPanels',(pdf,items)=>{backgrounds.push(...items);return add(pdf,items)});
 await renderBusinessDocument(base(inherited),true);const originalPositions=calls.map(({text,x,y,size})=>({text,x,y,size}));assert.equal(backgrounds.length,2);
 calls.length=0;backgrounds.length=0;await renderBusinessDocument(base(mixed),true);assert.equal(backgrounds.length,1);assert.equal(backgrounds[0].x,42);assert.deepEqual(calls.map(({text,x,y,size})=>({text,x,y,size})),originalPositions);
 const noPanels=structuredClone(plainRight);noPanels.content[0].content[0].attrs={panel:false};backgrounds.length=0;await renderBusinessDocument(base(resolveDocumentLayout(noPanels,catalog,values,blocks)),true);assert.equal(backgrounds.length,0);
 const justRight=structuredClone(layout);justRight.content[0].attrs={panel:false};justRight.content[0].content[1].attrs={panel:true};backgrounds.length=0;await renderBusinessDocument(base(resolveDocumentLayout(justRight,catalog,values,blocks)),true);assert.equal(backgrounds.length,1);assert(backgrounds[0].x>42);
})
