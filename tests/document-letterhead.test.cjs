/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto')
const {PDFDocument,PDFPage,PDFArray,PDFRawStream,PDFName,decodePDFRawStream}=require('pdf-lib')
const {renderBusinessDocument}=require('../platform/documents/pdf.ts'),{letterheadPdf}=require('../platform/documents/letterhead-pdf.ts')
const {defaultDocumentAppearance}=require('../platform/documents/appearance.ts'),{companyDocumentSettingsSchema,resolveCompanyDocumentContent}=require('../platform/companies/document-settings.ts')
const {orderAcknowledgement}=require('../modules/sales-orders/document-provider.ts')
const profile={topMm:65,bottomMm:25},sha=b=>createHash('sha256').update(b).digest('hex')
const source=()=>({format:1,title:'Booking letter',reference:'SO-TEST/BI/001',date:'2026-11-06',sourceReference:'SO-TEST',company:{id:'test',name:'Example Company'},issuer:{address:'Company address, Goa, India',contact:'office@example.test',signatory:'Authorised signatory'},branding:null,appearance:{...defaultDocumentAppearance,letterhead:{...profile},repeatLogo:true,watermark:true,footer:'Company footer | example.test'},opening:'',terms:'',body:[{type:'paragraph',align:'left',runs:[{text:'Dear Example Customer,',bold:true}]},{type:'paragraph',align:'left',runs:[{text:'The accepted booking terms remain unchanged. ',underline:true},{text:'Read conditions',href:'https://example.test/terms'}]},{type:'section',blocks:[{title:'Accepted instalments',table:{headings:['Milestone','Amount','Conditions'],widths:[1,1,2],rows:Array.from({length:65},(_,i)=>['MILESTONE_'+String(i).padStart(3,'0'),'INR 1,000.00',i===23?'Long accepted conditions '.repeat(200):'Accepted conditions'])}}]}],blocks:[]})
function streams(pdf,page){const c=page.node.Contents(),refs=c instanceof PDFArray?c.asArray():c?[c]:[];return refs.map(ref=>{const stream=pdf.context.lookup(ref);assert(stream instanceof PDFRawStream);return Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1')})}

test('company letterhead settings are bounded, opt-in, independent of wording and frozen into new presentation',()=>{
 const blank=companyDocumentSettingsSchema.parse({});assert.equal(blank.letterhead.enabled,false)
 for(const value of [{enabled:true,topMm:10,bottomMm:25},{enabled:true,topMm:50,bottomMm:90},{enabled:true,topMm:50,bottomMm:25,css:'display:none'}])assert.equal(companyDocumentSettingsSchema.safeParse({letterhead:value}).success,false)
 const content=structuredClone(orderAcknowledgement.defaults),original=JSON.stringify(content),settings=companyDocumentSettingsSchema.parse({letterhead:{enabled:true,...profile}}),resolved=resolveCompanyDocumentContent(content,settings)
 assert.deepEqual(resolved.appearance.letterhead,profile);assert.equal(resolved.opening,content.opening);assert.equal(JSON.stringify(content),original)
 settings.letterhead.topMm=70;assert.equal(resolved.appearance.letterhead.topMm,65)
 const disabled=resolveCompanyDocumentContent({...content,appearance:{...defaultDocumentAppearance,letterhead:profile}},blank);assert.equal(disabled.appearance.letterhead,undefined)
})

test('digital and letterhead copies share exact body streams, page breaks, links and archived source bytes',async t=>{
 const labels=[],draw=PDFPage.prototype.drawText;t.mock.method(PDFPage.prototype,'drawText',function(text,options){if(text.includes(' | Page '))labels.push(options.y);return draw.call(this,text,options)})
 const document=source(),logo=await require('sharp')({create:{width:300,height:80,channels:4,background:'#ed8822'}}).png().toBuffer();document.logoDataUrl='data:image/png;base64,'+logo.toString('base64')
 document.body.unshift({type:'heading',level:2,align:'center',documentTitle:true,runs:[{text:document.title}]})
 const digital=await renderBusinessDocument(document,true),before=sha(digital),print=await letterheadPdf(digital),a=await PDFDocument.load(digital),b=await PDFDocument.load(print)
 assert(a.getPageCount()>2);assert.equal(a.getPageCount(),b.getPageCount());assert.equal(sha(digital),before)
 assert.equal(b.catalog.has(PDFName.of('ERPCompanyLetterheadVersion')),false)
 let marked=0
 for(let i=0;i<a.getPageCount();i++){
   const original=streams(a,a.getPage(i)),clean=streams(b,b.getPage(i));assert.equal(original.length,clean.length)
   for(let j=0;j<original.length;j++){marked+=(original[j].match(/\/ERPCompanyBranding BMC/g)||[]).length;assert.equal(clean[j],original[j].replace(/\/ERPCompanyBranding BMC\s*\n[\s\S]*?\nEMC\s*\n/g,''));assert(!clean[j].includes('/ERPCompanyBranding'))}
   assert.equal(a.getPage(i).node.Annots()?.size()??0,b.getPage(i).node.Annots()?.size()??0)
 }
 assert(marked>a.getPageCount(),'logos, watermark and footer are separate marked branding')
 assert(labels.every(y=>y>profile.bottomMm*72/25.4),'document references stay above the physical letterhead footer')
 fs.mkdirSync('tmp/pdfs',{recursive:true});fs.writeFileSync('tmp/pdfs/letterhead-digital.pdf',digital);fs.writeFileSync('tmp/pdfs/letterhead-print.pdf',print)
 const direct=await renderBusinessDocument(document,true,'letterhead'),c=await PDFDocument.load(direct);assert.equal(c.getPageCount(),b.getPageCount());for(let i=0;i<c.getPageCount();i++)assert.deepEqual(streams(c,c.getPage(i)),streams(b,b.getPage(i)))
})

test('continuation identity survives letterhead stripping when company contact text starts a page',async t=>{
 const doc=source(),draw=PDFPage.prototype.drawText,identity=[]
 doc.showSignatory=false;doc.body=[];doc.appearance.repeatHeading=true;doc.appearance.draftBanner=true
 doc.issuer.contact='Company contact detail '.repeat(500)
 t.mock.method(PDFPage.prototype,'drawText',function(text,options){if(text===doc.title||text===`${doc.reference} | ${doc.date}`||text==='DRAFT PREVIEW - NOT ISSUED')identity.push({ref:this.ref.toString(),encoded:options.font.encodeText(text).toString()});return draw.call(this,text,options)})
 const digital=await renderBusinessDocument(doc,true),print=await PDFDocument.load(await letterheadPdf(digital))
 assert(print.getPageCount()>2)
 for(const page of print.getPages()){
  const saved=streams(print,page).join('\n'),expected=identity.filter(item=>item.ref===page.ref.toString())
  assert.equal(expected.length,3)
  for(const item of expected)assert(saved.toLowerCase().includes(item.encoded.toLowerCase()),'document title, reference and preview notice remain outside branding')
 }
})

test('existing unconfigured PDFs stay digital, unsupported copies fail and insufficient space gives an actionable error',async()=>{
 const old=source();delete old.appearance.letterhead
 const bytes=await renderBusinessDocument(old,true);await assert.rejects(letterheadPdf(bytes),e=>e.status===409);await assert.rejects(renderBusinessDocument(old,true,'letterhead'),e=>e.status===409)
 const tiny=source();tiny.appearance.letterhead.topMm=20;await assert.rejects(renderBusinessDocument(tiny,true),/reserved header space/)
 const signed=await PDFDocument.load(await renderBusinessDocument(source(),true));signed.getForm();const signedBytes=await signed.save();await assert.rejects(letterheadPdf(signedBytes),e=>e.status===409)
})

test('each template can enable or disable letterhead printing independently of its company defaults',()=>{
 const {documentContentSchema}=require('../platform/documents/validation.ts')
 const base=structuredClone(orderAcknowledgement.defaults),off=companyDocumentSettingsSchema.parse({}),on=companyDocumentSettingsSchema.parse({letterhead:{enabled:true,topMm:70,bottomMm:40}})
 const custom={...base,letterhead:{enabled:true,topMm:55,bottomMm:30}},before=JSON.stringify(custom)
 assert(documentContentSchema.safeParse(custom).success)
 assert.deepEqual(resolveCompanyDocumentContent(custom,off).appearance.letterhead,{topMm:55,bottomMm:30})
 assert.deepEqual(resolveCompanyDocumentContent(custom,on).appearance.letterhead,{topMm:55,bottomMm:30})
 assert.deepEqual(resolveCompanyDocumentContent(base,on).appearance.letterhead,{topMm:70,bottomMm:40})
 assert.equal(resolveCompanyDocumentContent({...base,letterhead:{enabled:false}},on).appearance?.letterhead,undefined)
 assert.equal(JSON.stringify(custom),before)
 for(const letterhead of [{enabled:true,topMm:19,bottomMm:30},{enabled:true,topMm:55,bottomMm:51},{enabled:true,topMm:55},{enabled:false,topMm:55,bottomMm:30},{enabled:true,topMm:55,bottomMm:30,css:'hide'}])assert(!documentContentSchema.safeParse({...base,letterhead}).success)
 const frozen=resolveCompanyDocumentContent(custom,on);custom.letterhead.topMm=80;on.letterhead.bottomMm=50
 assert.deepEqual(frozen.appearance.letterhead,{topMm:55,bottomMm:30},'resolved presentation is a copy, never a live template/company reference')
})

test('a document footer can override company footer without giving up company address and signatory',()=>{
 const settings=companyDocumentSettingsSchema.parse({address:'Company address',contact:'Company contact',signatory:'Company signatory',footer:'Company footer'})
 const content={...structuredClone(orderAcknowledgement.defaults),useCompanyDetails:true,useCompanyFooter:false,appearance:{...defaultDocumentAppearance,footer:'Document-specific footer'}}
 const resolved=resolveCompanyDocumentContent(content,settings)
 assert.equal(resolved.address,'Company address');assert.equal(resolved.signatory,'Company signatory');assert.equal(resolved.appearance.footer,'Document-specific footer')
 assert.equal(resolveCompanyDocumentContent({...content,useCompanyFooter:true},settings).appearance.footer,'Company footer')
 const inherited=structuredClone(content);delete inherited.useCompanyFooter
 assert.equal(resolveCompanyDocumentContent(inherited,settings).appearance.footer,'Company footer','absent footer choice retains old inheritance')
 assert.equal(resolveCompanyDocumentContent({...content,useCompanyDetails:false,useCompanyFooter:true,address:'Custom address'},settings).address,'Custom address')
})
