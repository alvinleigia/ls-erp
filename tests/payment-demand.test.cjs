/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict'),{PDFDocument}=require('pdf-lib')
const {demandPosition,createPaymentDemandProvider}=require('../modules/receivables/demand-template.ts')
const {validateDocumentLayout,documentValueKey}=require('../platform/documents/layout.ts')
const {renderBusinessDocument}=require('../platform/documents/pdf.ts')
const {realEstateReceiptDetails}=require('../modules/real-estate/receipt-details.ts')
const line=(label,amount,paid,dueOn)=>({label,amount,paid,outstanding:String(Number(amount)-Number(paid)),dueOn})
const financial={state:'OPENED',version:1,total:'1010',paid:'60',outstanding:'950',lines:[line('Overdue','100','30','2026-12-01'),line('Due today','200','20','2026-12-03'),line('Future','300','0','2026-12-04'),line('Undated','400','0',null),line('Paid','10','10','2026-11-01')]}

test('demand requests only dated unpaid dues, preserving partial payments and distinguishing future and undated balances',()=>{
 const before=JSON.stringify(financial),p=demandPosition(financial,'2026-12-03')
 assert.deepEqual(p.due.map(row=>row.label),['Overdue','Due today']);assert.equal(p.amount,'250');assert.equal(p.future,'300');assert.equal(p.undated,'400');assert.equal(JSON.stringify(financial),before)
 assert.throws(()=>demandPosition({state:'UNOPENED'},'2026-12-03'),/Open and review receivables/)
 const precise={...financial,lines:[{...line('Exact','1','0','2026-12-03'),amount:'0.3',paid:'0.1',outstanding:'0.2'},{...line('Other','1','0','2026-12-03'),amount:'0.2',paid:'0.1',outstanding:'0.1'}]}
 assert.equal(demandPosition(precise,'2026-12-03').amount,'0.3')
})
test('editable starter preserves every essential repeated financial section and does not enable issuance',()=>{
 const p=createPaymentDemandProvider(async()=>financial,realEstateReceiptDetails),c=p.defaults,before=documentValueKey(c)
 assert.equal(c.enabled,false);assert.doesNotThrow(()=>validateDocumentLayout(c.layout,p.templateCatalog))
 for(const key of ['amount-due','due-items','balance-summary','demand-notice','bank-details','participants','references']){
  const copy=structuredClone(c.layout)
  copy.content=copy.content.filter(n=>(n.type!=='documentSection'||n.attrs.key!==key)&&!(key==='demand-notice'&&n.content?.some(part=>part.type==='documentField'&&part.attrs.key==='demand.notice')))
  for(const row of copy.content.filter(n=>n.type==='documentColumns'))for(const column of row.content)column.content=column.content.filter(n=>(n.type!=='documentSection'||n.attrs.key!==key)&&!(key==='demand-notice'&&n.content?.some(part=>part.type==='documentField'&&part.attrs.key==='demand.notice')))
  assert.throws(()=>validateDocumentLayout(copy,p.templateCatalog))
 }
 const preview=p.sample(c,p.templateCatalog,{id:'sample',name:'Sample Company'})
 assert(preview.blocks.some(b=>b.key==='references'&&b.table.rows.some(r=>r.includes('250 sq m'))))
 assert(preview.blocks.find(b=>b.key==='due-items').table.rows[0].includes('INR 3,10,000.00'))
 assert.equal(documentValueKey(c),before)
})
test('demand provider propagates financial authorization errors and rejects future-only or fully paid requests',async()=>{
 const c={order:{id:'order',tenantId:'tenant',currency:'INR',reference:'SO-1'},date:'2026-12-03',snapshot:{dateFormat:'dd/MM/yyyy',context:[],content:{bank:{}},calculation:{hasPending:false}}}
 const denied=createPaymentDemandProvider(async()=>{throw Object.assign(new Error('Denied'),{status:404})})
 await assert.rejects(denied.blocks({}, {}, c),e=>e.status===404)
 for(const lines of [[],[line('Future','100','0','2026-12-04')],[line('No date','100','0',null)],[line('Paid','100','100','2026-12-01')]]){
  await assert.rejects(createPaymentDemandProvider(async()=>({...financial,lines})).blocks({}, {}, c),/no unpaid instalments/)
 }
})
test('the reusable renderer accepts digital and letterhead demand previews and long repeated tables',async()=>{
 const p=createPaymentDemandProvider(async()=>financial),content={...p.defaults,appearance:{...p.defaults.appearance,letterhead:{topMm:35,bottomMm:20}}},payload=p.sample(content,p.templateCatalog,{id:'sample',name:'Sample Company'})
 for(const variant of ['digital','letterhead'])assert((await PDFDocument.load(await renderBusinessDocument(payload,true,variant))).getPageCount()>=1)
 const rows=payload.blocks.find(b=>b.key==='due-items').table.rows
 rows.push(...Array.from({length:45},(_,i)=>['Scheduled charge '+i,'03/12/2026','INR 100.00','INR 0.00','INR 100.00']))
 assert((await PDFDocument.load(await renderBusinessDocument(payload,true))).getPageCount()>1)
})

test('category breakdown is opt-in for both templates and reconciles exact partial balances',()=>{
 const {categoryBalances}=require('../modules/receivables/categories.ts')
 const {paymentReceiptProvider}=require('../modules/receivables/receipt-template.ts')
 const lines=[{category:'CONSIDERATION',amount:'150.19',paid:'130.19'},{category:'CONSIDERATION',amount:'150.19',paid:'0.01'},{category:'STATUTORY',amount:'20',paid:'0'}, {amount:'1',paid:'1'}]
 assert.deepEqual(categoryBalances(lines),[
  {category:'CONSIDERATION',amount:'300.38',paid:'130.2',outstanding:'170.18'},
  {category:'STATUTORY',amount:'20',paid:'0',outstanding:'20'},
  {category:'UNCLASSIFIED',amount:'1',paid:'1',outstanding:'0'},
 ])
 const {starterDocumentLayout}=require('../platform/documents/layout.ts')
 for (const provider of [paymentReceiptProvider,createPaymentDemandProvider(async()=>financial)]){
  const layout=starterDocumentLayout(provider.templateCatalog)
  const sample=()=>provider.sample({...provider.defaults,layout},provider.templateCatalog,{id:'sample',name:'Sample Company'})
  assert(!JSON.stringify(sample().body).includes('category-balances'))
  layout.content.push({type:'documentSection',attrs:{key:'category-balances'}})
  const block=sample().body.at(-1).blocks[0]
  assert.deepEqual(block.table.rows.map(r=>r[0]),['Sale consideration','Additional charges'])
 }
})
