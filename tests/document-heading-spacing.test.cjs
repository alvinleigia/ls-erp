/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),fontkit=require('@pdf-lib/fontkit'),{PDFDocument,PDFPage}=require('pdf-lib');
const {renderBusinessDocument}=require('../platform/documents/pdf.ts'),{defaultDocumentAppearance,documentAppearanceSchema}=require('../platform/documents/appearance.ts');
const fonts=new Map();
function ink(row){const name=row.font.name.includes('Bold')?'Bold':'Regular';if(!fonts.has(name))fonts.set(name,fontkit.create(fs.readFileSync('public/assets/fonts/NotoSans-'+name+'.ttf')));const font=fonts.get(name);let top=0,bottom=0;for(const c of row.text)if(c.trim()){const box=font.glyphForCodePoint(c.codePointAt(0)).bbox;top=Math.max(top,box.maxY);bottom=Math.min(bottom,box.minY)}return {top:row.y+top*row.size/font.unitsPerEm,bottom:row.y+bottom*row.size/font.unitsPerEm}}
function lineInk(row,calls){const same=calls.filter(r=>r.page===row.page&&Math.abs(r.y-row.y)<.001).map(ink);return {top:Math.max(...same.map(r=>r.top)),bottom:Math.min(...same.map(r=>r.bottom))}}
const text=value=>({type:'paragraph',align:'left',runs:[{text:value}]}),heading=value=>({type:'heading',level:3,align:'left',runs:[{text:value}]}),table=(value='Saved amount')=>({type:'section',hideTitle:true,blocks:[{title:'Unchanged source',table:{headings:['Detail','Value'],widths:[2,1],rows:[[value,'100.00']]}}]});
const base=body=>({format:1,title:'QA spacing',reference:'QA-SPACING',date:'2026-12-04',sourceReference:'QA',company:{name:'QA Company'},issuer:{address:'',contact:'',signatory:''},showSignatory:false,opening:'',terms:'',branding:null,blocks:[],body,appearance:{...defaultDocumentAppearance,fontSize:9,margins:'narrow',companyHeading:false,lineHeight:1.12,spaceAfter:.25,headingSpacing:4,headingRules:false,tablePadding:4,tableStyle:'banded'}});
function capture(t){const text=[],lines=[],rectangles=[],draw=PDFPage.prototype.drawText,line=PDFPage.prototype.drawLine,rectangle=PDFPage.prototype.drawRectangle;t.mock.method(PDFPage.prototype,'drawText',function(value,opts){text.push({page:this,text:value,...opts});return draw.call(this,value,opts)});t.mock.method(PDFPage.prototype,'drawLine',function(opts){lines.push({page:this,...opts});return line.call(this,opts)});t.mock.method(PDFPage.prototype,'drawRectangle',function(opts){rectangles.push({page:this,...opts});return rectangle.call(this,opts)});return{text,lines,rectangles}}

test('one built-in margin gives equal painted gaps above and below headings beside dividers, tables and paragraphs',async t=>{
 const c=capture(t),value=base([text('Prior payment'),{type:'rule'},heading('Payment allocation'),table(),heading('Balance summary - as of issue'),table('Booking total'),heading('Terms and notes'),text('The wording stays unchanged.')]),original=JSON.stringify(value);
 const bytes=await renderBusinessDocument(value,true);assert.equal((await PDFDocument.load(bytes)).getPageCount(),1);assert.equal(JSON.stringify(value),original);
 const h=c.text.find(r=>r.text==='Payment'),b=c.text.find(r=>r.text==='Balance'),terms=c.text.find(r=>r.text==='Terms'),rule=c.lines.find(r=>r.thickness===.6);
 assert(Math.abs(rule.start.y-lineInk(h,c.text).top-4)<.01);
 const headers=c.rectangles.filter(r=>r.color?.red<.3);assert.equal(headers.length,2);assert(Math.abs(lineInk(h,c.text).bottom-(headers[0].y+headers[0].height)-4)<.01);
 const borders=c.lines.filter(r=>r.thickness===.4);assert(Math.abs(borders[1].start.y-lineInk(b,c.text).top-4)<.01);assert(Math.abs(lineInk(b,c.text).bottom-(headers[1].y+headers[1].height)-4)<.01);
 const next=c.text.find(r=>r.text==='The');assert(Math.abs(lineInk(terms,c.text).bottom-lineInk(next,c.text).top-4)<.01);
 for(const bad of [-.1,24.1,'4',Infinity])assert.equal(documentAppearanceSchema.safeParse({...value.appearance,headingSpacing:bad}).success,false);
 fs.mkdirSync('tmp/pdfs/heading-spacing',{recursive:true});fs.writeFileSync('tmp/pdfs/heading-spacing/balanced.pdf',bytes);
});

test('generated headings and editable headings share the same margins without changing their case or source values',async t=>{
 const c=capture(t),body=[text('Preceding content'),{type:'section',blocks:[{title:'pAyMeNt DETAILS',paragraphs:['MEHARDEEP KAUR']},{title:'SECOND Details',table:{headings:['Label','Value'],widths:[1,1],rows:[['UPPERCASE ID','GST-01']]}}]}];await renderBusinessDocument(base(body),true);
 const h=c.text.find(r=>r.text==='pAyMeNt'),prior=c.text.find(r=>r.text==='Preceding'),value=c.text.find(r=>r.text==='MEHARDEEP KAUR');assert(h&&prior&&value);assert(Math.abs(lineInk(prior,c.text).bottom-lineInk(h,c.text).top-4)<.01);assert(Math.abs(lineInk(h,c.text).bottom-lineInk(value,c.text).top-4)<.01);assert(c.text.some(r=>r.text==='UPPERCASE ID'));assert(c.text.some(r=>r.text==='GST-01'));
});

test('balanced spacing preserves repeated rows and letterhead body geometry across page breaks',async t=>{
 const c=capture(t),body=[heading('Repeated payment schedule'),{type:'section',hideTitle:true,blocks:[{title:'Schedule',table:{headings:['Reference','Amount'],widths:[3,1],rows:Array.from({length:95},(_,i)=>['ROW_'+i,'100.00'])}}]},heading('Final heading'),text('Final content')],value=base(body);value.appearance.letterhead={topMm:40,bottomMm:25};value.appearance.repeatHeading=true;const digital=await renderBusinessDocument(value,true),middle=c.text.length,print=await renderBusinessDocument(value,true,'letterhead');assert((await PDFDocument.load(digital)).getPageCount()>1);assert.equal((await PDFDocument.load(digital)).getPageCount(),(await PDFDocument.load(print)).getPageCount());const positions=a=>a.map(({text,x,y,size})=>({text,x,y,size}));assert.deepEqual(positions(c.text.slice(0,middle)),positions(c.text.slice(middle)));for(let i=0;i<95;i++)assert.equal(c.text.slice(0,middle).filter(r=>r.text==='ROW_'+i).length,1);const end=c.text.find(r=>r.text==='Final'),following=c.text.find(r=>r.text==='Final'&&r.font.name.includes('Regular'));assert.equal(end.page,following.page);assert(c.text.every(r=>r.y>=34));
});


test('column cards and list endings use structural spacing without adding another heading margin',async t=>{
 const c=capture(t),panels=require('../platform/documents/pdf-panels.ts'),backgrounds=[],add=panels.addPdfPanels;t.mock.method(panels,'addPdfPanels',(pdf,items)=>{backgrounds.push(...items);return add(pdf,items)});
 const value=base([heading('Before card'),{type:'columns',panel:true,columnPanels:[true,false],columns:[[heading('Customer'),text('Customer name')],[heading('Booking details'),text('SO-1')]]},heading('After card'),{type:'paragraph',align:'left',indent:1,marker:'1.',runs:[{text:'First condition'}]},{type:'paragraph',align:'left',indent:1,marker:'2.',runs:[{text:'Second condition'}]},text('Important notice')]);await renderBusinessDocument(value,true);
 assert.equal(backgrounds.length,1);const before=c.text.find(r=>r.text==='Before'),after=c.text.find(r=>r.text==='After'),card=backgrounds[0];assert(Math.abs(lineInk(before,c.text).bottom-(card.y+card.height)-4)<.01);assert(Math.abs(card.y-lineInk(after,c.text).top-4)<.01);
 const second=c.text.find(r=>r.text==='Second'),notice=c.text.find(r=>r.text==='Important');assert(Math.abs(lineInk(second,c.text).bottom-lineInk(notice,c.text).top-6)<.01);
});

test('all registered document families can use shared native spacing without changing accepted facts or case',async()=>{
 const providers=[require('../modules/sales-orders/document-provider.ts').orderAcknowledgement,require('../modules/receivables/receipt-template.ts').paymentReceiptProvider,...require('../modules/customer-invoices/document-provider.ts').invoiceDocumentProviders,...require('../platform/tax/localizations/india-statutory-pdf.ts').statutoryTemplateTypes,...require('../modules/real-estate/order-documents.ts').realEstateOrderDocuments(()=>{throw Error('Samples must not read a ledger')})];
 for(const provider of providers){const payload=provider.sample({...provider.defaults,appearance:{...defaultDocumentAppearance,headingSpacing:4}},provider.templateCatalog,{id:'qa',name:'QA Mixed CASE Company'}),original=JSON.stringify(payload);const pdf=await renderBusinessDocument(payload,true);assert((await PDFDocument.load(pdf)).getPageCount()>=1);assert.equal(JSON.stringify(payload),original)}
});

test('intentional empty editor paragraphs still add space when built-in heading margins are enabled',async t=>{
 const c=capture(t);await renderBusinessDocument(base([heading('Same heading'),text('After text')]),true);const split=c.text.length;await renderBusinessDocument(base([heading('Same heading'),text(''),text('After text')]),true);
 const first=c.text.slice(0,split),second=c.text.slice(split),plain=first.find(r=>r.text==='After'),spaced=second.find(r=>r.text==='After');assert(plain.y-spaced.y>=9);assert.equal(first.find(r=>r.text==='Same').y,second.find(r=>r.text==='Same').y);
});

test('normal wording clears column cards and empty source titles do not add invisible heading space',async t=>{
 const c=capture(t),panels=require('../platform/documents/pdf-panels.ts'),backgrounds=[],add=panels.addPdfPanels;t.mock.method(panels,'addPdfPanels',(pdf,items)=>{backgrounds.push(...items);return add(pdf,items)});
 await renderBusinessDocument(base([{type:'columns',panel:true,columns:[[text('Customer')],[text('Booking')]]},text('Opening wording'),{type:'section',highlightSummary:true,blocks:[{title:'',paragraphs:['Requested: 100.00'],summary:{label:'Requested',value:'100.00',paragraphIndex:0}}]},heading('Following heading'),table()]),true);
 const card=backgrounds[0],summary=backgrounds[2],opening=c.text.find(r=>r.text==='Opening');assert.equal(backgrounds.length,3);assert(Math.abs(card.y-lineInk(opening,c.text).top-6)<.01);assert(Math.abs(lineInk(opening,c.text).bottom-(summary.y+summary.height)-6)<.01);
 const h=c.text.find(r=>r.text==='Following');assert(Math.abs(summary.y-lineInk(h,c.text).top-4)<.01);
});
