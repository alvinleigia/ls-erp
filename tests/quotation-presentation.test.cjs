/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict')
const {PDFDocument,PDFPage}=require('pdf-lib')
const {catalogQuotationItems}=require('../modules/catalog/quotation-items.ts')
const {propertyQuotationDetails,propertyQuotationMeasure}=require('../modules/real-estate/quotation-details.ts')
const {quotationMeasuredRate}=require('../modules/sales-documents/quotation-item-measure.ts')
const {calculateQuotation}=require('../modules/sales-documents/quotation-calculation.ts')
const {quotationLayoutSample}=require('../modules/sales-documents/quotation-layout-sample.ts')
const {quotationLayoutCatalog:catalog}=require('../modules/sales-documents/quotation-layout-catalog.ts')
const {quotationLayoutDocument}=require('../modules/sales-documents/quotation-layout.ts')
const {buildQuotationPdf}=require('../modules/sales-documents/quotation-pdf.ts')
const {starterDocumentLayout,validateDocumentLayout}=require('../platform/documents/layout.ts')
const {defaultDocumentAppearance,documentAppearanceSchema}=require('../platform/documents/appearance.ts')
const field=key=>({type:'documentField',attrs:{key}}),section=key=>({type:'documentSection',attrs:{key}})
const record=snapshot=>({id:'QA-QUOTE',revision:2,revisionCreatedAt:'2026-12-02',snapshot})
const evidence={format:1,tenantId:'tenant-a',itemId:'unit-a',project:{id:'project-a',name:'Accepted phase',code:'PH01',location:'Goa',version:2,parent:null},category:'Plot',unitNumber:'44',companyCode:'SITE-44',area:'247',areaUnit:'SQ_M'}
const reference={itemId:'unit-a',version:2,code:'internal-unit',name:'Accepted plot',displayName:'Plot 44',kind:'UNIT',currency:'INR',documentEvidence:{key:'realEstate',value:evidence}}
const noReads=new Proxy({}, {get(){throw Error('Retained evidence must not read the live directory')}})

test('quotation reference details omit the internal opportunity while retaining dates and project context',()=>{
 const s=quotationLayoutSample(starterDocumentLayout(catalog))
 s.opportunity='Internal opportunity - never a customer reference'
 s.content.bookingDate='2026-12-02';s.content.validUntil='2026-12-16'
 s.context=[{label:'Project',value:'Accepted project'}]
 const before=JSON.stringify(s),d=quotationLayoutDocument(record(s))
 const rows=d.blocks.find(b=>b.key==='reference-details').table.rows
 assert(!JSON.stringify(rows).includes(s.opportunity))
 assert(rows.some(r=>r[0]==='Booking date'));assert(rows.some(r=>r[0]==='Valid until'))
 assert(rows.some(r=>r[0]==='Project'&&r[1]==='Accepted project'))
 assert.deepEqual(d.blocks.find(b=>b.key==='reference-details').table.groupStarts,[2])
 assert.equal(JSON.stringify(s),before)
 s.content.validUntil='';assert.deepEqual(quotationLayoutDocument(record(s)).blocks.find(b=>b.key==='reference-details').table.groupStarts,[1])
 s.content.bookingDate='';assert.deepEqual(quotationLayoutDocument(record(s)).blocks.find(b=>b.key==='reference-details').table.groupStarts,[])
})

test('instalment conditions separate timing, date and notes inline without forced line breaks',()=>{
 const s=quotationLayoutSample(starterDocumentLayout(catalog))
 s.calculation.instalments=[
  {label:'Booking',percent:'10',amount:'100.00',days:0,dueDate:'2026-12-02',note:'Immediate'},
  {label:'Next milestone',percent:'90',amount:'900.00',days:30,dueDate:null,note:''}
 ]
 const before=JSON.stringify(s),table=quotationLayoutDocument(record(s)).blocks.find(b=>b.key==='payment-schedule').table
 assert(table.widths[3]>table.widths[0]&&table.widths[3]>table.widths[2])
 const due=table.rows[0][3].split(' | ')
 assert.equal(due.length,3);assert.equal(due[0],'On booking');assert(due[1]);assert.equal(due[2],'Immediate')
 assert(!table.rows[0][3].includes('\n'))
 assert.equal(table.rows[1][3],'30 days from booking')
 assert.equal(JSON.stringify(s),before)
})

test('template samples show registration and its QR without setting any real quotation defaults',()=>{
 const s=quotationLayoutSample(starterDocumentLayout(catalog)),d=quotationLayoutDocument(record(s))
 assert.equal(d.blocks.find(b=>b.key==='registration').qrCode,'https://example.test/registration')
 assert.match(s.content.registration,/example only/)
 const {emptyQuotationContent}=require('../modules/sales-documents/quotation-validation.ts')
 assert.equal(emptyQuotationContent.registration,'');assert.equal(emptyQuotationContent.registrationUrl,'')
})

test('new revisions normalise saved item facts without live reads or changing the accepted reference',async()=>{
 const content={currency:'INR',lines:[{catalogItemId:'unit-a',catalogItemVersion:2,quantity:'1'}]},before=JSON.stringify(reference)
 const [item]=await catalogQuotationItems([{key:'realEstate',documentDetails:propertyQuotationDetails,documentMeasure:propertyQuotationMeasure}])(noReads,{tenantId:'tenant-a'},content,[reference])
 assert.equal(JSON.stringify(reference),before);assert.deepEqual(item.documentEvidence,reference.documentEvidence)
 assert.deepEqual(item.documentDetails,[{label:'Plot / apartment number',value:'44'},{label:'Unit code',value:'SITE-44'},{label:'Property type',value:'Plot'},{label:'Area',value:'247 sq m'}])
 assert.deepEqual(item.documentMeasure,{quantity:'247',unit:'sq m'})
 // Later formatting code cannot rewrite previously saved detail labels/values.
 const retained=await catalogQuotationItems([{key:'realEstate',documentDetails(){throw Error('Must retain accepted details')}}])(noReads,{tenantId:'tenant-a'},content,[item])
 assert.deepEqual(retained,[item])
})

test('equivalent area rates are exact display-only calculations and refresh when the agreed plot price changes',()=>{
 assert.deepEqual(quotationMeasuredRate('3902600.00',{quantity:'247',unit:'sq m'}),{amount:'15800.00',unit:'sq m',approximate:false})
 assert.deepEqual(quotationMeasuredRate('1911000.00',{quantity:'273',unit:'sq m'}),{amount:'7000.00',unit:'sq m',approximate:false})
 assert.deepEqual(quotationMeasuredRate('100.00',{quantity:'3',unit:'sq ft'}),{amount:'33.3333',unit:'sq ft',approximate:true})
 assert.deepEqual(quotationMeasuredRate('100.00',{quantity:'250',unit:'g'},'2'),{amount:'0.20',unit:'g',approximate:false})
 assert.deepEqual(quotationMeasuredRate('0.01',{quantity:'10000',unit:'g'}),{amount:'0.0001',unit:'g',approximate:true,belowPrecision:true})
 assert.deepEqual(quotationMeasuredRate('123.456',{quantity:'0.25',unit:'kg'}),{amount:'493.824',unit:'kg',approximate:false})
 assert.throws(()=>quotationMeasuredRate('100.00',{quantity:'0',unit:'sq m'}))
 const s=quotationLayoutSample(starterDocumentLayout(catalog));s.content.layout.content.unshift(section('item-details'));s.items[0].documentMeasure={quantity:'247',unit:'sq m'};s.content.lines[0].rate='3902600';s.calculation=calculateQuotation(s.content)
 const before=JSON.stringify(s),block=quotationLayoutDocument(record(s)).blocks.find(b=>b.key==='item-details')
 assert(block.table.rows.some(row=>row[0]==='Equivalent rate / sq m'&&row[1].includes('15,800.00')));assert.equal(JSON.stringify(s),before)
 s.content.lines[0].rate='4149600';s.calculation=calculateQuotation(s.content)
 assert(quotationLayoutDocument(record(s)).blocks.find(b=>b.key==='item-details').table.rows.some(row=>row[1].includes('16,800.00')))
})

test('industry details are optional, bounded and bound to the same tenant/item',async()=>{
 assert.throws(()=>propertyQuotationDetails(evidence,{tenantId:'tenant-b',itemId:'unit-a'}),e=>e.status===409)
 assert.throws(()=>propertyQuotationDetails(evidence,{tenantId:'tenant-a',itemId:'unit-b'}),e=>e.status===409)
 const content={currency:'INR',lines:[{catalogItemId:'unit-a',catalogItemVersion:2,quantity:'1'}]}
 const bare={...reference};delete bare.documentEvidence
 assert.deepEqual(await catalogQuotationItems([])(noReads,{tenantId:'tenant-a'},content,[bare]),[bare])
 await assert.rejects(catalogQuotationItems([{key:'realEstate',documentDetails:()=>[{label:'Area',value:'x'.repeat(2001)}]}])(noReads,{tenantId:'tenant-a'},content,[reference]))
 const missing=propertyQuotationDetails({...evidence,area:null,unitNumber:null,companyCode:null},{tenantId:'tenant-a',itemId:'unit-a'})
 assert(missing.some(r=>r.value==='Not supplied'));assert(!missing.some(r=>r.value==='0 sq m'))
})

test('saved specifications repeat by linked item/version and never alter price or history',()=>{
 const s=quotationLayoutSample(starterDocumentLayout(catalog));s.content.layout.content.unshift(section('item-details'))
 s.items.push({...s.items[0],itemId:'unlinked',documentDetails:[{label:'Hidden',value:'Must not appear'}]})
 const before=JSON.stringify(s),d=quotationLayoutDocument(record(s)),blocks=d.blocks.filter(b=>b.key==='item-details')
 assert.equal(blocks.length,1);assert.match(JSON.stringify(blocks),/Example accepted item specification/);assert(!JSON.stringify(blocks).includes('Must not appear'))
 assert.equal(JSON.stringify(s),before)
 const copy=structuredClone(s);copy.items[0].documentDetails=[{label:'Reference',value:'Another saved item'}];copy.items[0].itemId='second';copy.content.lines.push({...copy.content.lines[0],catalogItemId:'second'})
 copy.items.push(s.items[0]);assert.equal(quotationLayoutDocument(record(copy)).blocks.filter(b=>b.key==='item-details').length,2)
 assert.deepEqual(copy.calculation,s.calculation)
})

test('editable pricing totals must retain every amount and the pending-charge notice',()=>{
 const s=quotationLayoutSample(starterDocumentLayout(catalog)),totals=catalog.sections.find(s=>s.key==='totals')
 s.content.layout.content=s.content.layout.content.filter(n=>n.attrs?.key!=='totals')
 s.content.layout.content.push({type:'paragraph',content:totals.alternativeFields.map(field)})
 assert.doesNotThrow(()=>validateDocumentLayout(s.content.layout,catalog))
 const d=quotationLayoutDocument(record(s)),text=JSON.stringify(d.body);assert.match(text,/Pending charges are additional/);assert(!text.includes('undefined'))
 for(const key of totals.alternativeFields){const missing=structuredClone(s.content.layout);missing.content.at(-1).content=missing.content.at(-1).content.filter(n=>n.attrs.key!==key);assert.throws(()=>validateDocumentLayout(missing,catalog))}
})

test('bounded table padding retains readable baselines, all rows and repeat headings across pages',async t=>{
 for(const value of [0,3,17,100])assert.equal(documentAppearanceSchema.safeParse({...defaultDocumentAppearance,tablePadding:value}).success,false)
 const s=quotationLayoutSample(starterDocumentLayout(catalog));s.content.appearance={...defaultDocumentAppearance,fontSize:9,lineHeight:1,spaceAfter:2,spacing:'compact',tablePadding:4,tableStyle:'grid'}
 s.content.layout.content.unshift(section('item-details'));s.items[0].documentDetails=Array.from({length:140},(_,i)=>({label:`Specification ${i}`,value:'Accepted detail with descenders: pgy'}))
 const drawn=[],draw=PDFPage.prototype.drawText
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options});return draw.call(this,text,options)})
 const before=JSON.stringify(s),bytes=await buildQuotationPdf(record(s),true),pdf=await PDFDocument.load(bytes)
 assert(pdf.getPageCount()>1);assert.equal(JSON.stringify(s),before);assert(drawn.some(r=>r.text==='Specification 139'));assert(drawn.filter(r=>r.text==='Specification').length>1)
 for(const row of drawn)assert(row.y>25&&row.y<842,`${row.text}: outside page`)
 assert(drawn.some(r=>r.text.includes('To be confirmed')))
})
