/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict')
const {realEstateReceiptDetails}=require('../modules/real-estate/receipt-details.ts'),{createPaymentReceiptProvider}=require('../modules/receivables/receipt-template.ts'),{starterDocumentLayout}=require('../platform/documents/layout.ts')
const project={id:'project',name:'Accepted project',code:'PRJ',location:'Goa',version:1,parent:null}
const unit={itemId:'unit',kind:'UNIT',code:'INTERNAL',name:'Accepted unit',documentEvidence:{key:'realEstate',value:{format:1,tenantId:'tenant',itemId:'unit',project,unitNumber:'106',companyCode:'CUSTOM-106',floor:null,category:'Plot',area:'333.56',areaUnit:'SQ_M'}}}
test('receipt property details use accepted source evidence, preserve custom codes and remain empty for generic sales',()=>{
 const context={order:{tenantId:'tenant'},snapshot:{items:[unit]}},before=JSON.stringify(context),result=realEstateReceiptDetails.read(context)
 assert.match(result.rows[0].label,/Plot 106/);assert.match(result.rows[0].value,/Accepted project.*333.56 sq m/);assert.equal(result.values['property.unit-code'],'CUSTOM-106');assert.equal(result.values['property.unit-number'],'106');assert.equal(JSON.stringify(context),before)
 assert.deepEqual(realEstateReceiptDetails.read({order:{tenantId:'tenant'},snapshot:{}}),{values:{},rows:[]})
 assert.deepEqual(realEstateReceiptDetails.read({order:{tenantId:'foreign'},snapshot:{items:[unit]}}),{values:{},rows:[]})
 const many=realEstateReceiptDetails.read({order:{tenantId:'tenant'},snapshot:{items:[unit,{...unit,itemId:'unit2',documentEvidence:{...unit.documentEvidence,value:{...unit.documentEvidence.value,itemId:'unit2',unitNumber:'107'}}}]}})
 assert.equal(many.rows.length,2);assert.deepEqual(many.values,{})
})
test('receipt preview includes realistic amounts, specific purpose and separate instalment and booking balances',()=>{
 const provider=createPaymentReceiptProvider(realEstateReceiptDetails),content={...provider.defaults,enabled:true,layout:starterDocumentLayout(provider.templateCatalog)},sample=provider.sample(content,provider.templateCatalog,{id:'company',name:'Example business'})
 const payment=sample.blocks.find(b=>b.key==='payment'),allocation=sample.blocks.find(b=>b.key==='allocations');assert(payment.table.rows.some(r=>r[0]==='Total outstanding as of issue'&&r[1]==='INR 4,600,000.00'));assert.deepEqual(allocation.table.rows[0],['Booking instalment','INR 551,100.00','INR 500,000.00','INR 51,100.00'])
 assert(!JSON.stringify(sample).includes('Interest amount'));assert(sample.blocks.find(b=>b.key==='references').table.rows.some(r=>r.includes('250 sq m')))
})

test('formatted receipt fields can replace the payment section only when every financial fact and status notice is retained',()=>{
 const {validateDocumentLayout}=require('../platform/documents/layout.ts'),provider=createPaymentReceiptProvider(realEstateReceiptDetails),catalog=provider.templateCatalog,required=catalog.sections.find(section=>section.key==='payment').alternativeFields
 const layout=starterDocumentLayout(catalog);layout.content=layout.content.filter(node=>node.type!=='documentSection'||node.attrs.key!=='payment')
 layout.content.push(...required.map(key=>({type:'paragraph',content:[{type:'text',text:catalog.fields.find(field=>field.key===key).label+': ',marks:[{type:'bold'}]},{type:'documentField',attrs:{key}}]})))
 assert.doesNotThrow(()=>validateDocumentLayout(layout,catalog))
 const sample=provider.sample({...provider.defaults,layout},catalog,{id:'company',name:'Example business'});assert(sample.body.some(node=>'runs' in node&&node.runs.some(run=>run.text.includes('Later corrections or refunds'))))
 for(const key of required){const incomplete=structuredClone(layout);incomplete.content=incomplete.content.filter(node=>!node.content?.some(field=>field.type==='documentField'&&field.attrs.key===key));assert.throws(()=>validateDocumentLayout(incomplete,catalog),/Restore required sections/)}
})

// Presentation values must preserve exact stored decimals, not JavaScript floats.
test('receipt amount words preserve Indian grouping, paise and sub-paise decimals without rounding',()=>{
 const {amountInWords}=require('../lib/money-words.ts')
 assert.equal(amountInWords('500000','INR'),'Indian rupees five lakh only')
 assert.equal(amountInWords('1911000.5','INR'),'Indian rupees nineteen lakh eleven thousand and fifty paise only')
 assert.equal(amountInWords('0.01','INR'),'Indian rupees zero and one paise only')
 assert.equal(amountInWords('0.0001','INR'),'Indian rupees zero point zero zero zero one only')
 assert.equal(amountInWords('10000000.0000','INR'),'Indian rupees one crore only')
 assert.equal(amountInWords('0','INR'),'Indian rupees zero only')
 assert.equal(amountInWords('500000.25','USD'),'USD five hundred thousand point two five only')
 assert.equal(amountInWords('9007199254740993','USD'),'USD nine quadrillion seven trillion one hundred ninety-nine billion two hundred fifty-four million seven hundred forty thousand nine hundred ninety-three only')
 for(const v of ['-1','1e6','1,000','1.00001','NaN','1000000000000000000'])assert.throws(()=>amountInWords(v,'INR'))
 assert.throws(()=>amountInWords('1','inr'))
})

test('focused receipt details table covers payment fields while amounts, balances and notice remain mandatory',()=>{
 const {validateDocumentLayout}=require('../platform/documents/layout.ts'),provider=createPaymentReceiptProvider(realEstateReceiptDetails),catalog=provider.templateCatalog
 const old=starterDocumentLayout(catalog)
 assert(!old.content.some(n=>n.type==='documentSection'&&n.attrs.key==='payment-details'))
 const layout=structuredClone(old);layout.content=layout.content.filter(n=>n.type!=='documentSection'||n.attrs.key!=='payment')
 layout.content.push({type:'documentSection',attrs:{key:'payment-details',hideTitle:true,boldHeader:true}})
 const remaining=['payment.amount','balance.total','balance.received','balance.outstanding','payment.notice']
 for(const key of [...remaining,'payment.amount-words'])layout.content.push({type:'paragraph',content:[{type:'documentField',attrs:{key}}]})
 assert.doesNotThrow(()=>validateDocumentLayout(layout,catalog))
 for(const key of remaining){const missing=structuredClone(layout);missing.content=missing.content.filter(n=>!n.content?.some(field=>field.attrs?.key===key));assert.throws(()=>validateDocumentLayout(missing,catalog),/Restore required sections/)}
 const noDetails=structuredClone(layout);noDetails.content=noDetails.content.filter(n=>n.type!=='documentSection'||n.attrs.key!=='payment-details');assert.throws(()=>validateDocumentLayout(noDetails,catalog),/Restore required sections/)
 const sample=provider.sample({...provider.defaults,layout},catalog,{id:'company',name:'Example business'}),details=sample.blocks.find(n=>n.key==='payment-details')
 assert.deepEqual(details.table.rows,[['Payment towards','Booking instalment'],['Payment mode','NEFT'],['Payer bank / drawn on','Example Bank'],['Transaction reference','SAMPLE-TXN'],['Payment date','2026-01-01']])
 assert(sample.body.some(n=>'runs'in n&&n.runs.some(r=>r.text==='Indian rupees five lakh only')))
 const {resolveDocumentLayout}=require('../platform/documents/layout.ts');assert.throws(()=>resolveDocumentLayout(layout,catalog,{},sample.blocks.filter(b=>b.key!=='payment-details')),/no accepted source facts/)
 const invalid={...catalog,sections:catalog.sections.map(s=>s.key==='payment-details'?{...s,providedFields:['unregistered.fact']}:s)}
 assert.throws(()=>validateDocumentLayout(layout,invalid),/unavailable field/)
})

test('balance summary table preserves all three accepted totals and cannot replace the payment or status notice',()=>{
 const {validateDocumentLayout,resolveDocumentLayout}=require('../platform/documents/layout.ts'),provider=createPaymentReceiptProvider(realEstateReceiptDetails),catalog=provider.templateCatalog
 const layout=starterDocumentLayout(catalog);assert(!layout.content.some(n=>n.attrs?.key==='balance-summary'))
 layout.content=layout.content.filter(n=>n.attrs?.key!=='payment');layout.content.push({type:'documentSection',attrs:{key:'payment-details'}},{type:'documentSection',attrs:{key:'balance-summary',boldHeader:true,alignEnd:3}})
 for(const key of ['payment.amount','payment.notice'])layout.content.push({type:'paragraph',content:[{type:'documentField',attrs:{key}}]})
 assert.doesNotThrow(()=>validateDocumentLayout(layout,catalog))
 const sample=provider.sample({...provider.defaults,layout},catalog,{id:'company',name:'Example business'}),summary=sample.blocks.find(b=>b.key==='balance-summary')
 assert.deepEqual(summary.table,{headings:['Booking / order','Booking total','Received to date','Total outstanding'],widths:[2,1,1,1],rows:[['SAMPLE-ORDER','INR 5,100,000.00','INR 500,000.00','INR 4,600,000.00']]})
 assert.throws(()=>resolveDocumentLayout(layout,catalog,{},sample.blocks.filter(b=>b.key!=='balance-summary')),/no accepted source facts/)
 for(const key of ['payment.amount','payment.notice']){const copy=structuredClone(layout);copy.content=copy.content.filter(n=>!n.content?.some(f=>f.attrs?.key===key));assert.throws(()=>validateDocumentLayout(copy,catalog),/Restore required sections/)}
 const missing=structuredClone(layout);missing.content=missing.content.filter(n=>n.attrs?.key!=='balance-summary');assert.throws(()=>validateDocumentLayout(missing,catalog),/Restore required sections/)
 const {receiptBlocks}=require('../modules/receivables/receipt-template.ts'),{formatDecimalCurrency}=require('../lib/formatting.ts')
 const source={order:{currency:'INR',reference:'SO-QA'},payment:{amount:{toString:()=> '12.34'},receivedOn:new Date('2026-12-04T00:00:00Z'),method:'CASH',reference:null,bankName:null},snapshot:{participants:{format:1,participants:[{role:'CUSTOMER',party:{kind:'PERSON',id:'qa',name:'QA Customer',email:null,phone:null,sourceVersion:1}}]},context:[],dateFormat:'yyyy-MM-dd'},financial:{total:'1000',received:'123.45',outstanding:'876.55'},allocations:[]}
 const before=JSON.stringify(source),accepted=receiptBlocks(source).find(b=>b.key==='balance-summary')
 assert.deepEqual(accepted.table.rows[0],['SO-QA',...['1000','123.45','876.55'].map(value=>formatDecimalCurrency(value,'INR',source.snapshot))]);assert.equal(JSON.stringify(source),before)
})
