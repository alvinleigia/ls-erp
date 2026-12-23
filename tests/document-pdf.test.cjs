/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{PDFDocument}=require('pdf-lib')
const {renderBusinessDocument}=require('../platform/documents/pdf.ts')
const basic=()=>({format:1,title:'QA Shared Agreement',reference:'SO-000001/ACK/001',date:'2026-10-28',sourceReference:'SO-000001',company:{id:'qa',name:'QA Shared Industries'},issuer:{address:'QA office',contact:'qa@example.test',signatory:'Authorised signatory'},opening:'Accepted business facts',terms:'Plain reviewed terms.',branding:null,blocks:[{title:'Accepted customers',paragraphs:['QA Buyer','QA Co-applicant']}]})
test('shared PDF preview and issued bytes are valid without an industry module',async()=>{
 const value=basic(),draft=await renderBusinessDocument(value,true),issued=await renderBusinessDocument(value,false)
 assert.equal(Buffer.from(issued).subarray(0,5).toString(),'%PDF-');assert.equal((await PDFDocument.load(issued)).getPageCount(),1);assert.notDeepEqual(draft,issued)
 fs.mkdirSync('tmp/pdfs',{recursive:true});fs.writeFileSync('tmp/pdfs/p5-generic-issued.pdf',issued);fs.writeFileSync('tmp/pdfs/p5-generic-preview.pdf',draft)
})
test('long tables and one oversized cell paginate within the reusable renderer',async()=>{
 const value=basic();value.blocks=[{title:'Large customer set',table:{headings:['Customer','Accepted address'],widths:[1,3],rows:Array.from({length:100},(_,i)=>[`QA Customer ${i+1}`,i===20?'Long token '+('x'.repeat(4500)):'QA address '.repeat(15)])}}]
 const bytes=await renderBusinessDocument(value),pdf=await PDFDocument.load(bytes);assert(pdf.getPageCount()>4);assert(pdf.getPageCount()<100);fs.writeFileSync('tmp/pdfs/p5-large-participants.pdf',bytes)
})
test('unsupported font characters fail explicitly instead of dropping source characters',async()=>{
 const value=basic();value.opening='QA \u{1F680}';await assert.rejects(renderBusinessDocument(value),e=>e.status===400)
})

test('highlighted draft notices clear the company address while issued document geometry stays unchanged',async t=>{
 const {PDFPage}=require('pdf-lib'),panels=require('../platform/documents/pdf-panels.ts'),{defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
 const calls=[],backgrounds=[],draw=PDFPage.prototype.drawText,add=panels.addPdfPanels
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){calls.push({text,...options});return draw.call(this,text,options)})
 t.mock.method(panels,'addPdfPanels',(pdf,items)=>{backgrounds.push(...items);return add(pdf,items)})
 const value=basic();value.appearance={...defaultDocumentAppearance,draftBanner:true,colour:'charcoal-orange',lineHeight:1,spaceAfter:0}
 await renderBusinessDocument(value,true)
 const address=calls.find(r=>r.text==='QA office'),banner=backgrounds[0],notice=calls.find(r=>r.text==='DRAFT PREVIEW - NOT ISSUED')
 assert(banner);assert(address.y-banner.y-banner.height>=5.99);assert(notice.y<banner.y+banner.height&&notice.y>banner.y)
 calls.length=0;await renderBusinessDocument(value,false);const issued=calls.map(({text,x,y,size})=>({text,x,y,size}))
 calls.length=0;await renderBusinessDocument({...value,appearance:{...value.appearance,draftBanner:false}},false)
 assert.deepEqual(calls.map(({text,x,y,size})=>({text,x,y,size})),issued)
})

test('optional beside-logo header wraps titles beside the image and keeps reference below both',async t=>{
 const {PDFPage}=require('pdf-lib'),{defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
 const logo=await require('sharp')({create:{width:300,height:80,channels:4,background:'#ed8822'}}).png().toBuffer()
 const drawn=[],images=[],draw=PDFPage.prototype.drawText,image=PDFPage.prototype.drawImage
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options});return draw.call(this,text,options)})
 t.mock.method(PDFPage.prototype,'drawImage',function(value,options){images.push(options);return image.call(this,value,options)})
 for(const custom of [false,true]){
  drawn.length=0;images.length=0
  const value=basic();value.logoDataUrl='data:image/png;base64,'+logo.toString('base64')
  value.title='HeaderTitle '+(custom?'long descriptive quotation heading '.repeat(4):'payment plan')
  value.appearance={...defaultDocumentAppearance,headerLayout:'beside-logo',logoSize:'small',companyHeading:false}
  if(custom)value.body=[{type:'heading',level:1,align:'left',documentTitle:true,runs:[{text:value.title,underline:true}]},{type:'paragraph',align:'left',runs:[{text:'Saved body'}]}]
  const before=JSON.stringify(value),pdf=await PDFDocument.load(await renderBusinessDocument(value,true))
  assert.equal(pdf.getPageCount(),1);assert.equal(JSON.stringify(value),before)
  const title=drawn.filter(r=>r.text.includes('HeaderTitle')),reference=drawn.find(r=>r.text.includes(value.reference))
  assert.equal(title.length,1);assert(title[0].x>=images[0].x+images[0].width+10)
  assert(reference.y<images[0].y&&reference.y<title[0].y)
  for(const row of drawn)assert(row.x+row.font.widthOfTextAtSize(row.text,row.size)<=554,'text stays inside page margin')
  if(custom)assert(drawn.find(r=>r.text==='Saved').y<reference.y)
 }
 // No logo and reserved-letterhead templates retain the existing stacked geometry.
 for(const hasProfile of [false,true]){
  const value=basic();value.appearance={...defaultDocumentAppearance,companyHeading:false,...(hasProfile?{letterhead:{topMm:65,bottomMm:25}}:{})}
  if(hasProfile)value.logoDataUrl='data:image/png;base64,'+logo.toString('base64')
  drawn.length=0;await renderBusinessDocument(value);const stacked=drawn.find(r=>r.text===value.title)
  value.appearance.headerLayout='beside-logo';drawn.length=0;await renderBusinessDocument(value)
  const fallback=drawn.find(r=>r.text===value.title);assert.equal(fallback.x,stacked.x);assert.equal(fallback.y,stacked.y)
 }
})

test('compact detail sections place labels above values in ordinary columns without changing saved rows',async t=>{
 const {PDFPage}=require('pdf-lib'),draw=PDFPage.prototype.drawText,drawn=[]
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options});return draw.call(this,text,options)})
 const value=basic(),rows=[['LabelA','ValueA'],['LabelB','ValueB']]
 value.body=[{type:'columns',columns:[
  [{type:'section',compact:true,labelsAbove:true,boldLabels:true,hideTitle:true,blocks:[{title:'Details',table:{headings:['Label','Value'],widths:[1,1],rows}}]}],
  [{type:'section',compact:true,labelsAbove:true,boldLabels:true,hideTitle:true,blocks:[{title:'Other',table:{headings:['Label','Value'],widths:[1,1],rows:[['LabelC','ValueC']]}}]}]
 ]}]
 const before=JSON.stringify(value),pdf=await PDFDocument.load(await renderBusinessDocument(value))
 assert.equal(pdf.getPageCount(),1);assert.equal(JSON.stringify(value),before)
 for(const name of ['A','B','C']){
  const label=drawn.find(r=>r.text===`Label${name}`),cell=drawn.find(r=>r.text===`Value${name}`)
  assert(label&&cell);assert.equal(label.x,cell.x);assert(label.y>cell.y);assert.notEqual(label.font,cell.font)
 }
 assert(drawn.find(r=>r.text==='LabelC').x>drawn.find(r=>r.text==='LabelA').x)
})

test('company header and accent colours render with contrasting header text',async t=>{
 const {PDFPage,rgb}=require('pdf-lib'),{defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
 const text=PDFPage.prototype.drawText,rect=PDFPage.prototype.drawRectangle,headers=[],fills=[]
 t.mock.method(PDFPage.prototype,'drawText',function(value,options){if(value==='Metric')headers.push(options.color);return text.call(this,value,options)})
 t.mock.method(PDFPage.prototype,'drawRectangle',function(options){fills.push(options.color);return rect.call(this,options)})
 for(const header of ['#ffff00','#000033']){
   const appearance={...defaultDocumentAppearance,colour:'charcoal-orange',palette:{header,accent:'#0000ff'},tableStyle:'banded',draftBanner:true}
   const body=[{type:'section',highlightLastRow:true,blocks:[{title:'Summary',table:{headings:['Metric','Amount'],widths:[1,1],rows:[['Total','10.00']]}}]}]
   await renderBusinessDocument({...basic(),appearance,body},true)
 }
 assert.deepEqual(headers,[rgb(0,0,0),rgb(1,1,1)])
 assert(fills.some(c=>c?.red===1&&c.green===1&&c.blue===0))
 assert(fills.some(c=>c?.red===0&&c.green===0&&c.blue===.2))
 assert(fills.some(c=>c?.red===.88&&c.green===.88&&c.blue===1))
})

test('reference styling keeps selectable facts, white table headings, an emphasized total and draft-only banner',async t=>{
 const {PDFPage}=require('pdf-lib'),{defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
 const draw=PDFPage.prototype.drawText,rect=PDFPage.prototype.drawRectangle,drawn=[],rectangles=[]
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options});return draw.call(this,text,options)})
 t.mock.method(PDFPage.prototype,'drawRectangle',function(options){rectangles.push(options);return rect.call(this,options)})
 const value=basic(),logo=await require('sharp')({create:{width:300,height:80,channels:4,background:'#ed8822'}}).png().toBuffer()
 value.logoDataUrl='data:image/png;base64,'+logo.toString('base64')
 value.appearance={...defaultDocumentAppearance,colour:'charcoal-orange',tableStyle:'banded',headingRules:true,draftBanner:true,headerLayout:'beside-logo',referenceLayout:'header',issuerLayout:'split',companyHeading:false,boldSignatory:true}
 value.body=[{type:'heading',level:2,align:'left',runs:[{text:'Accepted facts'}]},{type:'section',highlightLastRow:true,blocks:[{title:'Summary',table:{headings:['Metric','Amount'],widths:[1,1],rows:[['Base','100.00'],['Extras','10.00'],['Total','110.00']]}}]}]
 const before=JSON.stringify(value),bytes=await renderBusinessDocument(value,true)
 assert.equal((await PDFDocument.load(bytes)).getPageCount(),1);assert.equal(JSON.stringify(value),before)
 assert(drawn.some(r=>r.text==='DRAFT PREVIEW - NOT ISSUED'&&r.font.name.includes('Bold')))
 assert(drawn.filter(r=>r.text==='Metric'||r.text==='Amount').every(r=>r.font.name.includes('Bold')&&r.color.red===1&&r.color.green===1&&r.color.blue===1))
 assert(drawn.find(r=>r.text==='110.00').font.name.includes('Bold'));assert(!drawn.find(r=>r.text==='100.00').font.name.includes('Bold'))
 assert(rectangles.some(r=>r.color?.red===1&&r.color?.green===.949))
 const company=drawn.find(r=>r.text===value.company.name),signatory=drawn.find(r=>r.text===value.issuer.signatory)
 assert.equal(company.y,signatory.y);assert(signatory.x>company.x)
 assert.equal(drawn.filter(r=>r.text===`${value.reference} | ${value.date}`).length,1)
 drawn.length=0;await renderBusinessDocument(value,false);assert(!drawn.some(r=>r.text==='DRAFT PREVIEW - NOT ISSUED'))
})

test('multi-page information panels stay behind all text and survive letterhead conversion',async t=>{
 const {PDFPage,PDFArray,PDFRawStream,decodePDFRawStream}=require('pdf-lib'),{defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
 const {letterheadPdf}=require('../platform/documents/letterhead-pdf.ts'),draw=PDFPage.prototype.drawText,drawn=[]
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options,page:this});return draw.call(this,text,options)})
 const value=basic();value.showSignatory=false
 value.appearance={...defaultDocumentAppearance,colour:'charcoal-orange',tableStyle:'banded',repeatHeading:true,draftBanner:true,letterhead:{topMm:45,bottomMm:25},companyHeading:false}
 const rows=(prefix,count)=>({type:'section',hideTitle:true,blocks:[{title:'Rows',table:{headings:['Identity','Value'],widths:[1,1],rows:Array.from({length:count},(_,i)=>[`${prefix}_${i}`,'Saved accepted detail'])}}]})
 value.body=[{type:'columns',panel:true,columns:[[rows('LEFT',100)],[rows('RIGHT',140)]]},{type:'paragraph',align:'left',runs:[{text:'AFTER_PANELS'}]}]
 const before=JSON.stringify(value),digital=await renderBusinessDocument(value,true),print=await letterheadPdf(digital),a=await PDFDocument.load(digital),b=await PDFDocument.load(print)
 assert(a.getPageCount()>2);assert.equal(a.getPageCount(),b.getPageCount());assert.equal(JSON.stringify(value),before)
 for(const [prefix,count]of [['LEFT',100],['RIGHT',140]])for(let i=0;i<count;i++)assert.equal(drawn.filter(r=>r.text===`${prefix}_${i}`).length,1)
 assert(drawn.some(r=>r.text==='AFTER_PANELS'))
 const headings=drawn.filter(r=>r.text===value.title),notices=drawn.filter(r=>r.text==='DRAFT PREVIEW - NOT ISSUED')
 assert.equal(headings.length,a.getPageCount());assert.equal(notices.length,a.getPageCount())
 for(const heading of headings.slice(1)){
  const reference=drawn.find(r=>r.page===heading.page&&r.text===`${value.reference} | ${value.date}`)
  const notice=notices.find(r=>r.page===heading.page)
  assert(reference&&notice);assert(heading.y>reference.y&&reference.y>notice.y)
  assert.equal(Math.round(heading.x+heading.font.widthOfTextAtSize(heading.text,heading.size)),553)
  for(const row of drawn.filter(r=>r.page===heading.page&&/^(LEFT|RIGHT)_/.test(r.text)))assert(row.y<notice.y-10)
 }
 for(const row of drawn)assert(row.x>=42&&row.y>30&&row.x+row.font.widthOfTextAtSize(row.text,row.size)<=554,'content remains within page bounds')
 for(let i=0;i<a.getPageCount();i++){
  const stream=pdf=>{const contents=pdf.getPage(i).node.Contents();assert(contents instanceof PDFArray);const first=pdf.context.lookup(contents.get(0));assert(first instanceof PDFRawStream);return Buffer.from(decodePDFRawStream(first).decode()).toString('latin1')}
  const background=stream(a);assert(background.includes('0.957'));assert(background.includes(' c\n'));assert.equal(stream(b),background)
 }
 fs.writeFileSync('tmp/pdfs/reference-style-panels.pdf',digital)
})

test('aligned fact cards use muted labels, independent wrapped rows and right-aligned accepted values',async t=>{
 const {PDFPage}=require('pdf-lib'),draw=PDFPage.prototype.drawText,line=PDFPage.prototype.drawLine,drawn=[],lines=[],panels=[]
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options});return draw.call(this,text,options)})
 t.mock.method(PDFPage.prototype,'drawLine',function(options){lines.push(options);return line.call(this,options)})
 const panelModule=require('../platform/documents/pdf-panels.ts'),addPanels=panelModule.addPdfPanels
 t.mock.method(panelModule,'addPdfPanels',function(pdf,items){panels.push(...items);return addPanels(pdf,items)})
 const value=basic();value.showSignatory=false;value.issuer.contact=''
 value.appearance={...require('../platform/documents/appearance.ts').defaultDocumentAppearance,draftBanner:true}
 value.body=[{type:'columns',panel:true,columns:[[{type:'paragraph',align:'left',runs:[{text:'Customer card'}]}],[{type:'section',compact:true,labelValue:true,hideTitle:true,blocks:[{title:'Facts',table:{headings:['Key','Value'],widths:[1,1],groupStarts:[2],rows:[['Date','2026-12-02'],['Valid until','2026-12-16'],['Developer','Accepted Seller'],['Area','250 sq m']]}}]}]]}]
 const before=JSON.stringify(value);await renderBusinessDocument(value,true)
 for(const [label,text]of [['Date','2026-12-02'],['Valid until','2026-12-16'],['Developer','Accepted Seller'],['Area','250 sq m']]){
  const left=drawn.find(r=>r.text===label),right=drawn.find(r=>r.text===text)
  assert(left&&right);assert.equal(left.y,right.y);assert(left.color.red>right.color.red)
  assert.equal(Math.round(right.x+right.font.widthOfTextAtSize(right.text,right.size)),543)
 }
 const valid=drawn.find(r=>r.text==='Valid until'),developer=drawn.find(r=>r.text==='Developer')
 assert(lines.some(rule=>rule.start.y<valid.y&&rule.start.y>developer.y&&rule.start.x>300))
 const banner=panels.find(panel=>panel.colour),cards=panels.filter(panel=>!panel.colour)
 assert.equal(cards.length,2)
 for(const card of cards)assert(banner.y-card.y-card.height>=8,'draft banner has a visible gap above both cards')
 assert.equal(JSON.stringify(value),before)
})

test('split summary tables retain every variable row exactly once and highlight only the final source row',async t=>{
 const {PDFPage}=require('pdf-lib'),draw=PDFPage.prototype.drawText,drawn=[]
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options});return draw.call(this,text,options)})
 for(const count of [1,6,121]){
  drawn.length=0
  const value=basic();value.showSignatory=false;value.issuer.contact=''
  value.body=[{type:'section',hideTitle:true,tableColumns:2,highlightLastRow:true,boldHeader:true,alignEnd:1,blocks:[{title:'Totals',table:{headings:['Summary','Amount'],widths:[2,1],rows:Array.from({length:count},(_,i)=>[`ROW_${i}`,String(i)+'.00'])}}]}]
  const before=JSON.stringify(value),pdf=await PDFDocument.load(await renderBusinessDocument(value))
  for(let i=0;i<count;i++)assert.equal(drawn.filter(r=>r.text===`ROW_${i}`).length,1)
  assert(drawn.find(r=>r.text===`ROW_${count-1}`).font.name.includes('Bold'))
  if(count>1){assert(!drawn.find(r=>r.text==='ROW_0').font.name.includes('Bold'));assert(drawn.find(r=>r.text===`ROW_${Math.ceil(count/2)}`).x>300)}
  if(count>100)assert(pdf.getPageCount()>1)
  assert.equal(JSON.stringify(value),before)
 }
})

test('structured square separators and a highlighted section total preserve the same accepted facts',async t=>{
 const {PDFPage}=require('pdf-lib'),draw=PDFPage.prototype.drawText,rect=PDFPage.prototype.drawRectangle,drawn=[],rectangles=[]
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){drawn.push({text,...options});return draw.call(this,text,options)})
 t.mock.method(PDFPage.prototype,'drawRectangle',function(options){rectangles.push(options);return rect.call(this,options)})
 const value=basic();value.showSignatory=false;value.issuer.contact=''
 const parts=['On booking','2026-12-02','Immediate']
 value.body=[{type:'section',hideTitle:true,squareSeparators:true,highlightSummary:true,blocks:[{title:'Schedule',paragraphs:['Accepted conditions','Total instalments: INR 100.00 (100%)'],summary:{label:'Total instalments',value:'INR 100.00 (100%)',paragraphIndex:1},table:{headings:['Milestone','Conditions'],widths:[1,3],rows:[['Booking',parts.join(' | ')]],segments:[{column:1,rows:[parts]}]}}]}]
 const before=JSON.stringify(value);await renderBusinessDocument(value,true)
 assert.equal(rectangles.filter(r=>r.width===3&&r.height===3).length,2)
 assert.equal(drawn.filter(r=>r.text==='Total instalments:').length,1)
 const label=drawn.find(r=>r.text==='Total instalments:'),amount=drawn.find(r=>r.text==='INR 100.00 (100%)'),row=drawn.find(r=>r.text==='Booking')
 assert.equal(label.y,amount.y);assert(label.y<row.y);assert(amount.font.name.includes('Bold'));assert.equal(JSON.stringify(value),before)
 for(const part of parts)assert(drawn.some(r=>r.text.includes(part)))
 value.body[0].blocks[0].table.segments[0].rows[0]=['Changed'];await assert.rejects(renderBusinessDocument(value),/preserve the accepted cell/)
})


test('legacy heading rules no longer draw underlines and retain heading weight and geometry',async t=>{
 const {PDFPage}=require('pdf-lib'),{defaultDocumentAppearance}=require('../platform/documents/appearance.ts'),draw=PDFPage.prototype.drawText,line=PDFPage.prototype.drawLine,calls=[],rules=[]
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){calls.push({text,...options});return draw.call(this,text,options)})
 t.mock.method(PDFPage.prototype,'drawLine',function(options){rules.push(options);return line.call(this,options)})
 const value=basic();value.appearance={...defaultDocumentAppearance,headingRules:true};await renderBusinessDocument(value)
 const geometry=rows=>rows.map(({text,x,y,size,font})=>({text,x,y,size,font:font.name})),styled=geometry(calls)
 assert.equal(rules.length,0);assert(calls.find(row=>row.text==='Accepted customers').font.name.includes('Bold'))
 calls.length=0;rules.length=0;value.appearance.headingRules=false;await renderBusinessDocument(value)
 assert.deepEqual(geometry(calls),styled);assert.equal(rules.length,0);assert(!calls.find(row=>row.text==='QA Buyer').font.name.includes('Bold'))
 calls.length=0;delete value.appearance.headingRules;await renderBusinessDocument(value)
 assert(!calls.find(row=>row.text==='Accepted customers').font.name.includes('Bold'))
 value.appearance.headingRules=true
 value.body=[{type:'heading',level:2,align:'left',runs:[{text:'Pricing summary'}]},{type:'rule'}]
 rules.length=0;await renderBusinessDocument(value,true)
 assert.deepEqual(rules.map(r=>r.thickness),[.6])
})
