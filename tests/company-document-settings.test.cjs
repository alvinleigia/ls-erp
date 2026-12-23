/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict')
const {companyDocumentSettingsSchema,resolveCompanyDocumentContent}=require('../platform/companies/document-settings.ts')
const {orderAcknowledgement}=require('../modules/sales-orders/document-provider.ts')
const {statutoryTemplateTypes}=require('../platform/tax/localizations/india-statutory-pdf.ts')
const {defaultTypography,typographyKeys,typographyRoles}=require('../platform/documents/typography.ts')
const {defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
const {cleanTemplateFonts}=require('../platform/companies/document-settings.ts')

test('every company type size is bounded and unrecognised roles are rejected',()=>{
 for(const key of typographyKeys){
   const [,min,max]=typographyRoles[key]
   for(const size of [min-1,max+1,9.5,'12pt'])assert(!companyDocumentSettingsSchema.safeParse({typography:{...defaultTypography,[key]:size}}).success)
 }
 assert(!companyDocumentSettingsSchema.safeParse({typography:{...defaultTypography,font:'remote'}}).success)
})

test('company typography supersedes nested template formatting without changing the original layout or archived snapshots',()=>{
 const marked={type:'text',text:'Condition',marks:[{type:'bold'},{type:'fontSize',attrs:{size:30}}]}
 const layout={type:'doc',content:[{type:'documentPanel',content:[{type:'documentColumns',content:[
   {type:'documentColumn',content:[{type:'orderedList',content:[{type:'listItem',content:[{type:'paragraph',content:[marked]}]}]}]},
   {type:'documentColumn',content:[{type:'documentSection',attrs:{key:'summary',boldHeader:false}}]},
 ]}]}]}
 const template={...orderAcknowledgement.defaults,layout,appearance:{...defaultDocumentAppearance,fontSize:12,titleSize:24,typography:{...defaultTypography,heading:14}}}
 const original=structuredClone(template)
 const typography={...defaultTypography,heading:13,body:11}
 const first=resolveCompanyDocumentContent(template,{typography})
 const second=resolveCompanyDocumentContent(template,{})
 typography.body=12
 assert.equal(first.appearance.fontSize,11)
 assert.equal(first.appearance.typography.body,11)
 assert.equal(first.appearance.typography.heading,13)
 assert.equal(second.appearance.titleSize,17)
 assert.deepEqual(second.appearance.typography,defaultTypography)
 assert.equal(cleanTemplateFonts(first).appearance.typography,undefined)
 assert.doesNotMatch(JSON.stringify(first.layout),/fontSize|boldHeader/)
 assert.match(JSON.stringify(first.layout),/bold/)
 assert.deepEqual(template,original)
})

test('rendered company sizes cover titles, headings, table rows, totals, terms and footer',async t=>{
 const {PDFPage}=require('pdf-lib')
 const {renderBusinessDocument}=require('../platform/documents/pdf.ts')
 const draws=[],draw=PDFPage.prototype.drawText
 t.mock.method(PDFPage.prototype,'drawText',function(text,opts){draws.push([text,opts.size,opts.font.name]);return draw.call(this,text,opts)})
 const typography={title:19,heading:14,body:11,tableHeader:12,tableBody:8,total:13,terms:9,footer:10}
 const {appearance}=resolveCompanyDocumentContent({...orderAcknowledgement.defaults,useCompanyFooter:true},{typography,footer:'Office'})
 await renderBusinessDocument({format:1,title:'Title',reference:'QA',date:'2026-12-23',company:{name:'Company'},issuer:{address:'',contact:'',signatory:''},showSignatory:false,appearance,blocks:[],body:[
   {type:'paragraph',documentTitle:true,runs:[{text:'Title',fontSize:36}]},
   {type:'heading',level:3,runs:[{text:'Heading',fontSize:8}]},
   {type:'paragraph',runs:[{text:'Opening',fontSize:30}]},
   {type:'section',highlightLastRow:true,blocks:[{key:'totals',title:'Summary',table:{headings:['Header'],widths:[1],rows:[['Amount'],['Total']]}}]},
   {type:'section',blocks:[{key:'terms',title:'Conditions',paragraphs:['Agreed']}]},
 ]})
 for(const [text,size,bold] of [['Title',19,true],['Heading',14,true],['Opening',11,false],['Summary',14,true],['Header',12,true],['Amount',8,false],['Total',13,true],['Agreed',9,false],['Office',10,false]]){
   const row=draws.find(([value])=>value===text)
   assert.equal(row?.[1],size,text);assert.equal(/Bold/.test(row[2]),bold,text)
 }
})
test('company palettes are bounded, isolated by issuer and captured only for branded templates',()=>{
 const {defaultDocumentAppearance}=require('../platform/documents/appearance.ts')
 const branded={...orderAcknowledgement.defaults,appearance:{...defaultDocumentAppearance,colour:'charcoal-orange'}}
 const palette={header:'#274e13',accent:'#ff9900'}
 for(const bad of [{header:'red'},{accent:'#12'},{header:'#000000ff'},{accent:'url(x)'},{opacity:1}])
   assert.equal(companyDocumentSettingsSchema.safeParse({palette:{...palette,...bad}}).success,false)
 const first=resolveCompanyDocumentContent(branded,{palette})
 assert.deepEqual(first.appearance.palette,palette)
 palette.header='#123456'
 assert.equal(first.appearance.palette.header,'#274e13')
 assert.equal(resolveCompanyDocumentContent(branded,{palette}).appearance.palette.header,'#123456')
 assert.equal(resolveCompanyDocumentContent(first,{}).appearance.palette,undefined)
 assert.equal(resolveCompanyDocumentContent(branded,{}).appearance.palette,undefined)
 assert.equal(resolveCompanyDocumentContent({...branded,appearance:defaultDocumentAppearance},{palette}).appearance.palette,undefined)
})
test('company defaults are bounded presentation and payment instructions, without customer or executable fields',()=>{
 const value=companyDocumentSettingsSchema.parse({});assert.equal(value.address,'');assert.equal(value.bank.accountNumber,'')
 for(const patch of [{address:'x'.repeat(1501)},{website:'javascript:alert(1)'},{footer:'a\nb\nc\nd'},{bank:{password:'secret'}},{customerAddress:'private'}])assert.equal(companyDocumentSettingsSchema.safeParse(patch).success,false)
})
test('company details are opt-in, cloned into new content, and never replace accepted bank instructions',()=>{
 const original={...orderAcknowledgement.defaults,address:'Template address'},settings=companyDocumentSettingsSchema.parse({address:'Company address',contact:'Office contact',footer:'Company footer',signatory:'Accounts office',bank:{accountNumber:'1234'}})
 assert.equal(resolveCompanyDocumentContent(original,settings).address,original.address)
 const resolved=resolveCompanyDocumentContent({...original,useCompanyDetails:true},settings)
 assert.equal(resolved.address,'Company address');assert.equal(resolved.contact,'Office contact');assert.equal(resolved.appearance.footer,'Company footer');assert.equal(resolved.signatory,'Accounts office')
 settings.address='Changed later';assert.equal(resolved.address,'Company address');assert.equal(original.address,'Template address');assert.equal(Object.hasOwn(resolved,'bank'),false)
 assert(statutoryTemplateTypes.every(provider=>provider.companyDetails===false))
})
