/* eslint-disable @typescript-eslint/no-require-imports */
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto'),fs=require('node:fs'),{Pool}=require('pg'),{PrismaClient}=require('@prisma/client')
const {TenantPgAdapter}=require('../lib/tenant-pg-adapter.ts'),{runWithDatabaseActor}=require('../lib/database-actor.ts')
const {fixtureUser,fixtureProfile,fixtureRole,resetFixtureRoles}=require('./helpers/access-fixtures.cjs')
const {createApplicationCrmService}=require('../application/crm/service.ts'),{applicationSalesOrders}=require('../application/sales-orders/service.ts'),{applicationReceivables}=require('../application/receivables/service.ts'),{applicationInvoiceDocuments,applicationCustomerInvoices}=require('../application/customer-invoices/service.ts'),{applicationDocumentTemplates}=require('../application/order-documents/service.ts')
const {emptyQuotationContent}=require('../modules/sales-documents/quotation-validation.ts'),{renderBusinessDocument}=require('../platform/documents/pdf.ts'),{validateDocumentLayout}=require('../platform/documents/layout.ts'),{invoiceCatalog}=require('../modules/customer-invoices/document-provider.ts')
require('../lib/logger.ts').logger.info=()=>{}
const url=new URL(process.env.CRM_TEST_DATABASE_URL||'http://invalid');if(!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!='/ls_salon_crm_test')throw Error('Disposable localhost database only.')
const tenant='invoice_'+randomUUID(),foreignTenant='invoice_'+randomUUID(),pools=[],clients=[],objects=new Map(),calls={uploads:0,removed:0}
function client(tenantId,bypass=false){const u=new URL(url);if(!bypass){u.username='crm_test_runtime';u.password=''}const pool=new Pool({connectionString:u.toString(),max:5});pools.push(pool);const c=new PrismaClient({adapter:new TenantPgAdapter(pool,{tenantId,bypass})});clients.push(c);return c}
const root=client(undefined,true),db=client(tenant),foreignDb=client(foreignTenant),identity=u=>({tenantId:u.tenantId,userId:u.id}),status=n=>e=>e.status===n
const storage={async read(archive){assert(objects.has(archive.path));return Buffer.from(objects.get(archive.path))},async upload(t,p,id,bytes){calls.uploads++;const path=`${t}/invoices/${p}/${id}/${randomUUID()}.pdf`;objects.set(path,Buffer.from(bytes));return{path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}},async remove(path){calls.removed++;objects.delete(path)},async url(path){assert(objects.has(path));return 'https://invoices.example.test/'+path}}
let admin,staff,manager,outsider,foreign,crm,orders,finance,company,contact,pipeline,stage
const docs=(user=admin,options={},connection=db)=>applicationInvoiceDocuments(connection,identity(user),{storage,render:async()=>Buffer.from('%PDF-synthetic'),...options})
async function fixture(amount='30',officeId,opened=true,overrides={}){
 const create=data=>officeId?root.crmOpportunity.create({data:{...data,tenantId:tenant,officeId,probability:10,expectedCloseOn:new Date(data.expectedCloseOn)}}):crm.createOpportunity(data)
 const d=await create({title:'QA generic sale',contactId:contact.id,assignedUserId:staff.id,pipelineId:pipeline.id,stageId:stage.id,amount:'100',currency:'INR',expectedCloseOn:'2027-01-01'})
 const q=await crm.saveQuotation(d.id,{content:{...structuredClone(emptyQuotationContent),title:'QA service quotation',supplierName:'QA Industries',currency:'INR',lines:[{description:'Shared service',quantity:'1',unit:'each',rate:'100'}],instalments:[{label:'Initial',percent:'20',days:0,note:''},{label:'Balance',percent:'80',days:30,note:''}],...overrides}}),o=await orders.create({quotationId:q.id,revision:1,orderedOn:'2026-01-01'})
 await orders.transition(o.id,{action:'confirm',version:1});if(opened)await finance.open(o.id,{dueDates:[null,null]})
 const payment=opened&&amount!=='0'?await finance.record(o.id,{requestKey:randomUUID(),version:1,amount,receivedOn:'2026-01-01',method:'BANK_TRANSFER',reference:'QA-'+randomUUID(),note:'Internal note not for customer PDF'}):null
 return {deal:d,order:await orders.get(o.id),payment}
}
before(async()=>{
 await root.tenant.createMany({data:[tenant,foreignTenant].map(id=>({id,slug:id,name:'QA Invoices'}))})
 const user=(tenantId,role)=>fixtureUser(root,{data:{tenantId,role,name:'QA '+role,email:randomUUID()+'@example.test'}})
 admin=await user(tenant,'ADMIN');staff=await user(tenant,'STAFF');manager=await user(tenant,'MANAGER');outsider=await user(tenant,'STAFF');foreign=await user(foreignTenant,'ADMIN')
 await root.tenantModule.createMany({data:[tenant,foreignTenant].flatMap(tenantId=>['crm','salesDocuments','salesOrders','receivables','paymentPlans','invoicing'].map(key=>({tenantId,key,allowed:true,enabled:true})))})
 crm=createApplicationCrmService(db,identity(admin));orders=applicationSalesOrders(db,identity(admin));finance=applicationReceivables(db,identity(admin))
 contact=await root.crmContact.create({data:{tenantId:tenant,name:'QA Accepted Customer',ownerUserId:staff.id}});pipeline=await root.crmPipeline.create({data:{tenantId:tenant,name:'QA Generic'}});stage=await root.crmStage.create({data:{tenantId:tenant,pipelineId:pipeline.id,name:'Open',kind:'OPEN',probability:10,color:'#123456',position:0}})
 company=await root.businessCompany.findFirstOrThrow({where:{tenantId:tenant}})
 const templates=applicationDocumentTemplates(db,identity(admin))
 for(const key of ['commercial-invoice','commercial-credit-note']){const current=await templates.get(company.id,key);await templates.publish({companyId:company.id,providerKey:key,version:0,reviewed:true,content:{...current.content,enabled:true,address:'QA operating office, Pune'}})}

})
after(async()=>{await Promise.all(clients.map(c=>c.$disconnect()));await Promise.all(pools.map(p=>p.end()))})


const invoices=(user=admin,connection=db)=>applicationCustomerInvoices(connection,identity(user))
const draft=(f,extra={})=>invoices().create(f.order.id,{invoiceDate:'2026-01-01',dueOn:null,note:'QA customer note',requestKey:randomUUID(),...extra})
async function posted(f){const d=await draft(f);return invoices().transition(d.id,{action:'post',version:d.version,requestKey:randomUUID()})}
const credit=(r,reason='QA full credit')=>invoices().transition(r.id,{action:'credit',version:r.version,requestKey:randomUUID(),reason,effectiveOn:'2026-01-01'})
const documentInput=(p,extra={})=>({providerKey:p.providerKey,supersedesId:p.supersedesId,reason:'',previewHash:p.fingerprint,requestKey:randomUUID(),...extra})

test('invoice creation and posting reject outstanding estimates and equal-total swaps of provisional extras',async()=>{
 const f=await fixture('0',undefined,false,{charges:['10','20'].map((value,i)=>({label:'Fee '+i,kind:'FIXED',value,basis:'BASE',included:false,due:'',group:''}))})
 const d=await draft(f)
 await finance.open(f.order.id,{dueDates:[null,null,null,null],provisional:{keys:['charge:0','charge:1'],reason:'Actuals pending'}})
 const post=()=>invoices().transition(d.id,{action:'post',version:d.version,requestKey:randomUUID()})
 await assert.rejects(post(),/reconcile each provisional charge/)
 for(const [i,amount] of ['20','10'].entries())await finance.confirmCharge(f.order.id,{requestKey:randomUUID(),version:i+1,sourceKey:'charge:'+i,amount,dueOn:null,reason:'Actuals signed off'})
 assert.equal(String((await finance.get(f.order.id)).account.total),'130')
 await assert.rejects(post(),/reconcile each provisional charge/)
 await assert.rejects(draft(f),/reconcile each provisional charge/)
 assert.equal((await invoices().get(d.id)).status,'DRAFT')
})

test('commercial drafts retain exact accepted prices and customers; idempotency and active-order uniqueness prevent duplicate billing',async()=>{
 const f=await fixture(),key=randomUUID(),d=await draft(f,{requestKey:key}),again=await draft(f,{requestKey:key});assert.equal(d.id,again.id);assert.equal(d.status,'DRAFT');assert.equal(d.reference,null);assert.equal(d.snapshot.kind,'COMMERCIAL');assert.deepEqual(d.snapshot.order,f.order.snapshot);assert.equal((await invoices().get(d.id)).recordAccess.id,f.order.id)
 await assert.rejects(draft(f,{requestKey:key,note:'Other request'}),status(409));await assert.rejects(draft(f),status(409));await assert.rejects(async()=>draft(f,{total:'999'}));await assert.rejects(async()=>invoices().edit(d.id,{version:1,invoiceDate:'2026-01-01',dueOn:null,note:'',requestKey:randomUUID(),lines:[]}))
 const editKey=randomUUID(),patch={version:1,invoiceDate:'2026-01-01',dueOn:'2026-02-01',note:'Reviewed note',requestKey:editKey},edited=await invoices().edit(d.id,patch);assert.equal(edited.version,2);assert.equal((await invoices().edit(d.id,patch)).version,2);assert.deepEqual(edited.snapshot,d.snapshot);await assert.rejects(invoices().edit(d.id,{...patch,requestKey:randomUUID()}),status(409))
})
test('posting requires a confirmed matching receivable and valid dates, consumes one number and freezes the invoice',async()=>{
 const f=await fixture('0',undefined,false),d=await draft(f);await assert.rejects(invoices().transition(d.id,{action:'post',version:1,requestKey:randomUUID()}),status(409));await finance.open(f.order.id,{dueDates:[null,null]})
 const key=randomUUID(),p=await invoices().transition(d.id,{action:'post',version:1,requestKey:key});assert.match(p.reference,/^INV\/\d{6}$/);assert.equal((await invoices().transition(d.id,{action:'post',version:1,requestKey:key})).reference,p.reference)
 await assert.rejects(invoices().edit(d.id,{version:2,invoiceDate:'2026-01-01',dueOn:null,note:'Rewrite posted invoice',requestKey:randomUUID()}),status(409));await assert.rejects(invoices().transition(d.id,{action:'cancel',version:2,reason:'Try direct cancellation',requestKey:randomUUID()}),status(409));await assert.rejects(root.customerInvoice.update({where:{tenantId_id:{tenantId:tenant,id:d.id}},data:{note:'Tamper',version:{increment:1}}}),/full credit|immutable/)
 const other=await fixture('0');await assert.rejects(draft(other,{invoiceDate:'2099-01-01'}),status(400));await assert.rejects(draft(other,{dueOn:'2025-12-31'}),status(400))
})
test('pre-existing payments are explicitly applied and released without changing receipts or order balances',async()=>{
 const f=await fixture(),p=await posted(f),s=invoices(),before=await finance.get(f.order.id);assert.equal((await s.get(p.id)).payments.paid,'0');const key=randomUUID(),a=await s.apply(p.id,{requestKey:key,paymentId:f.payment.id,amount:'30'});assert.equal((await s.apply(p.id,{requestKey:key,paymentId:f.payment.id,amount:'30'})).id,a.id);assert.equal((await s.get(p.id)).payments.outstanding,'70')
 await assert.rejects(s.apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'1'}),status(409));await assert.rejects(s.apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'1.001'}),status(400));const foreign=await fixture();await assert.rejects(s.apply(p.id,{requestKey:randomUUID(),paymentId:foreign.payment.id,amount:'1'}),status(404))
 const release={requestKey:randomUUID(),reason:'QA reassign payment'},r=await s.release(p.id,a.id,release);assert.equal((await s.release(p.id,a.id,release)).applicationId,r.applicationId);assert.equal((await s.get(p.id)).payments.paid,'0');await s.apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'30'});const after=await finance.get(f.order.id);assert.equal(after.paid.toString(),before.paid.toString());assert.equal(after.account.version,before.account.version);assert.equal((await root.orderReceipt.findUnique({where:{tenantId_id:{tenantId:tenant,id:f.payment.id}}})).status,'POSTED')
})
test('full credits retain history, release applications and let a replacement invoice use the same recorded advance',async()=>{
 const f=await fixture(),p=await posted(f),s=invoices();await s.apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'30'});const c=await credit(p);assert.equal(c.status,'CREDITED');const detail=await s.get(c.id);assert.match(detail.credit.reference,/^CN\/\d{6}$/);assert.equal(detail.credit.amount.toString(),'100');assert.equal(detail.payments.paid,'0');assert.equal(detail.payments.outstanding,'0');assert(detail.payments.items.every(a=>a.release));assert.equal(detail.historyPagination.total,3);assert.equal((await finance.get(f.order.id)).paid.toString(),'30')
 const replacement=await posted(f);assert.notEqual(replacement.reference,p.reference);await s.apply(replacement.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'30'});assert.equal((await s.get(replacement.id)).payments.paid,'30');await assert.rejects(root.customerCreditNote.update({where:{tenantId_invoiceId:{tenantId:tenant,invoiceId:p.id}},data:{reason:'Rewrite'}}),/immutable/)
})
test('a posted invoice blocks order cancellation even when Invoicing is off; credit and resolved payments allow it',async()=>{
 const f=await fixture(),p=await posted(f);await assert.rejects(orders.transition(f.order.id,{action:'cancel',version:2,reason:'QA cancel'}),status(409));await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'invoicing'}},data:{enabled:false}})
 try{await assert.rejects(orders.transition(f.order.id,{action:'cancel',version:2,reason:'Try hidden invoice'}),status(409))}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'invoicing'}},data:{enabled:true}})}
 await credit(p);await assert.rejects(orders.transition(f.order.id,{action:'cancel',version:2,reason:'Payment unresolved'}),status(409));const state=await finance.get(f.order.id);await finance.reverse(f.order.id,f.payment.id,{requestKey:randomUUID(),version:state.account.version,kind:'REFUND',reason:'QA refund',reference:'QA-'+randomUUID(),effectiveOn:'2026-01-01'});assert.equal((await orders.transition(f.order.id,{action:'cancel',version:2,reason:'QA resolved'})).status,'CANCELLED')
})
test('concurrent applications cannot over-apply and reversal requires prior invoice release without erasing applications',async()=>{
 const f=await fixture('100'),p=await posted(f),s=invoices(),results=await Promise.allSettled([s.apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'60'}),s.apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'60'})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal((await s.get(p.id)).payments.paid,'60');const state=await finance.get(f.order.id)
 const reversal={requestKey:randomUUID(),version:state.account.version,kind:'CORRECTION',reason:'QA correction',reference:'',effectiveOn:'2026-01-01'}
 await assert.rejects(finance.reverse(f.order.id,f.payment.id,reversal),status(409))
 assert.equal((await s.get(p.id)).payments.paid,'60')
 await s.release(p.id,results.find(r=>r.status==='fulfilled').value.id,{requestKey:randomUUID(),reason:'Release before reversal'})
 await finance.reverse(f.order.id,f.payment.id,reversal);const detail=await s.get(p.id);assert.equal(detail.payments.paid,'0');assert.equal(detail.payments.outstanding,'100');assert.equal(detail.payments.items[0].payment.status,'REVERSED');assert.equal((await s.choices(p.id,{page:1,q:''})).total,0)
})
test('tenant, parent Read, action scopes, Restricted ancestry and office access remain mandatory for invoices and PDFs',async()=>{
 const f=await fixture(),p=await posted(f),s=invoices();await assert.rejects(invoices(outsider).get(p.id),status(404));await assert.rejects(invoices(foreign,foreignDb).get(p.id),status(404));await s.get(p.id);await invoices(manager).get(p.id)
 const sharing=require('../platform/access/sharing-service.ts').createRecordSharingService(db,identity(admin)),v=await sharing.get('opportunities',f.deal.id);await sharing.save('opportunities',f.deal.id,{version:v.version,restricted:true,grants:[]});await assert.rejects(invoices(manager).get(p.id),status(404));assert.equal(await runWithDatabaseActor(manager.id,()=>db.customerInvoice.count({where:{id:p.id}})),0)
 const profile=await fixtureProfile(root,{data:{tenantId:tenant,name:'QA invoice reader',nameKey:randomUUID(),permissions:['customerInvoices.read','salesOrders.read','receivables.read']}});await fixtureRole(root,{data:{tenantId:tenant,userId:staff.id,roleId:profile.id}})
 try{const visible=await invoices(staff).get(p.id);assert.equal(visible.payments,null);assert.equal((await invoices(staff).list(f.order.id)).statement.payments,null);await assert.rejects(invoices(staff).choices(p.id,{page:1,q:''}),status(403));await assert.rejects(invoices(staff).transition(p.id,{action:'credit',version:p.version,requestKey:randomUUID(),reason:'No cancel grant',effectiveOn:'2026-01-01'}),status(403))}finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:staff.id}})}
 const office=await root.businessOffice.create({data:{tenantId:tenant,companyId:company.id,name:'QA invoice hidden office',code:'INV-HIDDEN'}}),hidden=await fixture('0',office.id),d=await draft(hidden);await assert.rejects(invoices(staff).get(d.id),status(404));assert.equal(await runWithDatabaseActor(staff.id,()=>db.customerInvoice.count({where:{id:d.id}})),0)
})
test('audit failure rolls back posting numbers and full credits including all releases',async()=>{
 const f=await fixture(),d=await draft(f),before=await root.customerInvoiceSequence.findMany({where:{tenantId:tenant}}),broken=new Proxy(db,{get(target,key){if(key==='$transaction')return(fn,options)=>target.$transaction(tx=>fn(new Proxy(tx,{get(t,k){if(k==='auditLog')return new Proxy(t.auditLog,{get(a,m){return m==='createMany'?async()=>{throw Error('QA audit unavailable')}:a[m]}});return t[k]}})),options);return target[key]}})
 await assert.rejects(invoices(admin,broken).transition(d.id,{action:'post',version:1,requestKey:randomUUID()}),/QA audit unavailable/);assert.equal((await invoices().get(d.id)).status,'DRAFT');assert.deepEqual(await root.customerInvoiceSequence.findMany({where:{tenantId:tenant}}),before)
 const p=await invoices().transition(d.id,{action:'post',version:1,requestKey:randomUUID()});await invoices().apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'30'});await assert.rejects(invoices(admin,broken).transition(p.id,{action:'credit',version:2,requestKey:randomUUID(),reason:'QA failed credit',effectiveOn:'2026-01-01'}),/QA audit unavailable/);const detail=await invoices().get(p.id);assert.equal(detail.status,'POSTED');assert.equal(detail.credit,null);assert.equal(detail.payments.paid,'30');assert.equal(detail.payments.items[0].release,null)
})
test('native transition history, immutable source snapshots and application caps cannot be bypassed',async()=>{
 const f=await fixture(),d=await draft(f);await assert.rejects(root.customerInvoice.update({where:{tenantId_id:{tenantId:tenant,id:d.id}},data:{status:'POSTED',version:{increment:1}}}),/immutable history/);assert.equal((await invoices().get(d.id)).status,'DRAFT');const p=await invoices().transition(d.id,{action:'post',version:1,requestKey:randomUUID()});await assert.rejects(root.customerInvoice.update({where:{tenantId_id:{tenantId:tenant,id:p.id}},data:{snapshot:{...p.snapshot,total:'999'},version:{increment:1}}}),/immutable/)
 await assert.rejects(root.invoicePaymentApplication.create({data:{tenantId:tenant,invoiceId:p.id,orderId:f.order.id,paymentId:f.payment.id,requestKey:randomUUID(),amount:'999',createdBy:admin.id,actorName:'QA'}}),/exceeds/);await assert.rejects(db.customerInvoiceSequence.findMany());await assert.rejects(root.customerInvoiceEvent.delete({where:{tenantId_invoiceId_version:{tenantId:tenant,invoiceId:p.id,version:1}}}),/immutable/)
})
test('invoice and credit PDFs reuse real rendering, immutable exact files and explicit historical acknowledgement',async()=>{
 const f=await fixture(),p=await posted(f),s=docs(admin,{render:renderBusinessDocument}),prepared=await s.prepare(p.id,{providerKey:'commercial-invoice'});validateDocumentLayout((await applicationDocumentTemplates(db,identity(admin)).get(company.id,'commercial-invoice')).content.layout,invoiceCatalog);const bytes=await s.preview(p.id,{providerKey:'commercial-invoice',previewHash:prepared.fingerprint});assert.equal(Buffer.from(bytes).subarray(0,5).toString(),'%PDF-');fs.mkdirSync('tmp/customer-invoices',{recursive:true});fs.writeFileSync('tmp/customer-invoices/invoice-preview.pdf',bytes)
 const key=documentInput(prepared),a=await s.issue(p.id,key),old=Buffer.from(objects.get(a.archive.path));assert.equal((await s.issue(p.id,key)).id,a.id);await credit(p);await assert.rejects(s.download(p.id,a.id,'commercial-invoice'),status(409));await s.download(p.id,a.id,'commercial-invoice',true);assert.deepEqual(objects.get(a.archive.path),old);const cp=await s.prepare(p.id,{providerKey:'commercial-credit-note'}),c=await s.issue(p.id,documentInput(cp));assert.match(c.reference,/^CN\/\d{6}\/V1$/);fs.writeFileSync('tmp/customer-invoices/credit-note.pdf',objects.get(c.archive.path));await assert.rejects(s.prepare(p.id,{providerKey:'commercial-invoice',supersedesId:a.id,reason:'After credit'}),status(409))
})
test('credit during invoice rendering invalidates the prepared source and cleans the unused upload',async()=>{
 const f=await fixture(),p=await posted(f),prepared=await docs().prepare(p.id,{providerKey:'commercial-invoice'}),before=objects.size;await assert.rejects(docs(admin,{render:async()=>{await credit(p);return Buffer.from('%PDF-race')}}).issue(p.id,documentInput(prepared)),status(409));assert.equal(objects.size,before);assert.equal(await root.customerInvoiceDocument.count({where:{tenantId:tenant,invoiceId:p.id}}),0)
})

test('fixed, percentage and balance drafts reserve exactly one accepted order; credits release only their invoice share',async()=>{
 const f=await fixture(),a=await draft(f,{billing:{mode:'AMOUNT',value:'20',label:'Booking'}}),b=await draft(f,{billing:{mode:'PERCENT',value:'30',label:'Progress'}}),c=await draft(f,{billing:{mode:'BALANCE',label:'Final'}})
 assert.equal(a.billing.amount,'20');assert.equal(b.billing.amount,'30.00');assert.equal(c.billing.amount,'50.00');assert.deepEqual(a.snapshot.order,f.order.snapshot)
 let summary=(await invoices().list(f.order.id)).statement;assert.equal(Number(summary.reserved),100);assert.equal(Number(summary.available),0);await assert.rejects(draft(f,{billing:{mode:'AMOUNT',value:'0.01'}}),status(409))
 const p=await invoices().transition(a.id,{action:'post',version:1,requestKey:randomUUID()});summary=(await invoices().list(f.order.id)).statement;assert.equal(Number(summary.posted),20);assert.equal(Number(summary.reserved),80);await credit(p);summary=(await invoices().list(f.order.id)).statement;assert.equal(Number(summary.credited),20);assert.equal(Number(summary.available),20)
 const noteEdit=await invoices().edit(c.id,{version:1,invoiceDate:'2026-01-01',dueOn:null,note:'Date/note changes must not reprice a balance draft',requestKey:randomUUID()});assert.deepEqual(noteEdit.billing,c.billing)
 const replacement=await draft(f,{billing:{mode:'BALANCE',label:'Replacement booking'}});assert.equal(Number(replacement.billing.amount),20);assert.equal((await finance.get(f.order.id)).paid.toString(),'30')
})

test('milestones use accepted payable amounts, cannot be billed twice and draft cancellation frees the milestone',async()=>{
 const f=await fixture(),a=await draft(f,{billing:{mode:'MILESTONE',position:0,label:'Initial demand'}});assert.equal(Number(a.billing.amount),20);await assert.rejects(draft(f,{billing:{mode:'MILESTONE',position:0}}),status(409));const b=await draft(f,{billing:{mode:'MILESTONE',position:1}});assert.equal(Number(b.billing.amount),80)
 await invoices().transition(a.id,{action:'cancel',version:1,requestKey:randomUUID(),reason:'QA revise initial demand'});assert.equal(Number((await draft(f,{billing:{mode:'MILESTONE',position:0}})).billing.amount),20)
})

test('selected quantities and mixed fixed shares conserve currency rounding, accepted discounts and final line remainders',async()=>{
 const f=await fixture('0',undefined,true,{lines:[{description:'Three units',quantity:'3',unit:'each',rate:'33.3333'}]}),rows=[]
 for(let n=0;n<3;n++)rows.push(await draft(f,{billing:{mode:'LINES',lines:[{lineIndex:0,quantity:'1'}]}}))
 assert.deepEqual(rows.map(r=>r.billing.amount),['33.33','33.34','33.33']);const summary=(await invoices().list(f.order.id)).statement;assert.equal(Number(summary.available),0);assert.equal(Number(summary.lines[0].quantity),0);await assert.rejects(draft(f,{billing:{mode:'LINES',lines:[{lineIndex:0,quantity:'1'}]}}),status(409))
 const g=await fixture('0',undefined,true,{lines:[{description:'Discounted service',quantity:'2',unit:'each',rate:'75'}],discount:'50'}),first=await draft(g,{billing:{mode:'AMOUNT',value:'25'}});assert.equal(Number(first.billing.allocations[0].quantity),0.5);const second=await draft(g,{billing:{mode:'LINES',lines:[{lineIndex:0,quantity:'1'}]}}),last=await draft(g,{billing:{mode:'BALANCE'}});assert.equal(Number(second.billing.amount),50);assert.equal(Number(last.billing.amount),25);assert.equal(Number(last.billing.allocations[0].quantity),0.5)
})

test('an advance is applied across partial invoices once, and crediting one preserves other invoices and order payments',async()=>{
 const f=await fixture('80'),a=await draft(f,{billing:{mode:'AMOUNT',value:'20'}}),b=await draft(f,{billing:{mode:'BALANCE'}}),pa=await invoices().transition(a.id,{action:'post',version:1,requestKey:randomUUID()}),pb=await invoices().transition(b.id,{action:'post',version:1,requestKey:randomUUID()})
 await invoices().apply(pa.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'20'});await invoices().apply(pb.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'60'});await assert.rejects(invoices().apply(pb.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'0.01'}),status(409));let s=(await invoices().list(f.order.id)).statement;assert.equal(s.payments.received,'80');assert.equal(s.payments.unapplied,'0');assert.equal(Number(s.payments.invoiceOutstanding),20)
 await credit(pa);s=(await invoices().list(f.order.id)).statement;assert.equal(s.payments.received,'80');assert.equal(s.payments.unapplied,'20');assert.equal(Number(s.posted),80);assert.equal((await invoices().get(pb.id)).payments.paid,'60');assert.equal((await finance.get(f.order.id)).outstanding.toString(),'20')
})

test('concurrent partial drafts cannot overbill, and draft edits release capacity without rewriting posted allocations',async()=>{
 const f=await fixture(),results=await Promise.allSettled([draft(f,{billing:{mode:'PERCENT',value:'80'}}),draft(f,{billing:{mode:'PERCENT',value:'80'}})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);const d=results.find(r=>r.status==='fulfilled').value
 const edited=await invoices().edit(d.id,{version:1,invoiceDate:'2026-01-01',dueOn:null,note:'Reduced',requestKey:randomUUID(),billing:{mode:'AMOUNT',value:'40'}});assert.equal(Number(edited.billing.amount),40);assert.equal(Number((await draft(f,{billing:{mode:'BALANCE'}})).billing.amount),60)
 const p=await invoices().transition(edited.id,{action:'post',version:2,requestKey:randomUUID()});await assert.rejects(root.customerInvoice.update({where:{tenantId_id:{tenantId:tenant,id:p.id}},data:{billing:{...p.billing,amount:'1'},version:{increment:1}}}),/immutable|full credit/)
})

test('partial PDF facts contain only this billed share while accepted source snapshots and historical files remain exact',async()=>{
 const f=await fixture(),d=await draft(f,{billing:{mode:'PERCENT',value:'20',label:'Booking demand'}}),p=await invoices().transition(d.id,{action:'post',version:1,requestKey:randomUUID()}),s=docs(admin,{render:renderBusinessDocument}),prepared=await s.prepare(p.id,{providerKey:'commercial-invoice'})
 assert.deepEqual(prepared.payload.blocks.find(b=>b.key==='totals').table.rows,[['Accepted order total (reference)','INR 100.00'],['Amount billed by this invoice','INR 20.00']]);assert.equal(Number(prepared.evidence.total),20);assert.equal(Number(prepared.evidence.billing.amount),20);assert.equal(Number(p.snapshot.total),100);assert.equal(prepared.payload.body.some(n=>n.type==='section'&&n.blocks.some(b=>b.table?.rows.some(r=>r.includes('INR 20.00')))),true)
 const issued=await s.issue(p.id,documentInput(prepared));fs.writeFileSync('tmp/customer-invoices/partial-invoice.pdf',objects.get(issued.archive.path));await credit(p);await s.download(p.id,issued.id,'commercial-invoice',true);assert.equal((await s.prepare(p.id,{providerKey:'commercial-credit-note'})).evidence.total,'20.00')
})

test('native read-committed writers cannot exceed the contract while waiting on its source lock',async()=>{
 const f=await fixture(),template=await draft(f);await invoices().transition(template.id,{action:'cancel',version:1,requestKey:randomUUID(),reason:'QA native concurrent source'})
 let acquired,release;const locked=new Promise(r=>acquired=r),gate=new Promise(r=>release=r)
 const write=hold=>root.$transaction(async tx=>{const key=randomUUID(),row=await tx.customerInvoice.create({data:{tenantId:tenant,orderId:f.order.id,requestKey:key,invoiceDate:new Date('2026-01-01'),snapshot:template.snapshot,billing:{request:{mode:'AMOUNT',value:'80',label:'QA native'}},createdBy:admin.id,actorName:'QA native'}});await tx.customerInvoiceEvent.create({data:{tenantId:tenant,invoiceId:row.id,version:1,status:'DRAFT',actorId:admin.id,actorName:'QA native',requestKey:key,requestHash:'c'.repeat(64)}});if(hold){acquired();await gate}return row},{isolationLevel:'ReadCommitted',timeout:20000})
 const first=write(true);await locked;const second=write(false);const waiting=Promise.allSettled([first,second]);await new Promise(r=>setTimeout(r,150));release();const results=await waiting;assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(Number((await invoices().list(f.order.id)).statement.reserved),80)
})

test('currency precision, invalid selections and zero-price source lines keep positive exact invoice totals',async()=>{
 const f=await fixture('0',undefined,true,{currency:'JPY'});await assert.rejects(draft(f,{billing:{mode:'AMOUNT',value:'0.01'}}),status(409));await assert.rejects(draft(f,{billing:{mode:'PERCENT',value:'101'}}),status(409));await assert.rejects(draft(f,{billing:{mode:'LINES',lines:[{lineIndex:0,quantity:'1'},{lineIndex:0,quantity:'1'}]}}),status(409));assert.equal((await draft(f,{billing:{mode:'PERCENT',value:'33.3333'}})).billing.amount,'33');assert.equal((await draft(f,{billing:{mode:'BALANCE'}})).billing.amount,'67')
 const g=await fixture('0',undefined,true,{lines:[{description:'Unpriced first item',quantity:'1',unit:'each',rate:'0'},{description:'Unpriced second item',quantity:'1',unit:'each',rate:'0'}],charges:[{label:'Agreed charge',group:'',kind:'FIXED',value:'100',basis:'BASE',included:true,due:''}]}),a=await draft(g,{billing:{mode:'LINES',lines:[{lineIndex:0,quantity:'1'}]}}),b=await draft(g,{billing:{mode:'BALANCE'}});assert.equal(Number(a.billing.amount),50);assert.equal(Number(b.billing.amount),50);assert.equal(Number((await invoices().list(g.order.id)).statement.available),0)
})

test('commercial invoice letterhead copies retain credited-original acknowledgement and exact archived facts',async()=>{
 const previous=await root.businessCompany.findUniqueOrThrow({where:{id:company.id}})
 try{
  await root.businessCompany.update({where:{id:company.id},data:{documentSettings:{...previous.documentSettings,letterhead:{enabled:true,topMm:65,bottomMm:25}},version:{increment:1}}})
  const f=await fixture(),p=await posted(f),s=docs(admin,{render:renderBusinessDocument}),prepared=await s.prepare(p.id,{providerKey:'commercial-invoice'}),row=await s.issue(p.id,documentInput(prepared)),before=Buffer.from(objects.get(row.archive.path)),uploads=calls.uploads
  const print=await s.download(p.id,row.id,'commercial-invoice',false,'letterhead');assert.equal(Buffer.from(print).subarray(0,5).toString(),'%PDF-');assert.equal((await s.list(p.id)).items[0].letterheadAvailable,true)
  await credit(p);await assert.rejects(s.download(p.id,row.id,'commercial-invoice',false,'letterhead'),status(409));assert.deepEqual(await s.download(p.id,row.id,'commercial-invoice',true,'letterhead'),print)
  assert.equal(calls.uploads,uploads);assert.deepEqual(objects.get(row.archive.path),before)
 }finally{await root.businessCompany.update({where:{id:company.id},data:{documentSettings:previous.documentSettings,version:{increment:1}}})}
})
test('instalment revision billing capacity uses current rows and prevents changing a draft invoice',async()=>{
 const f=await fixture('0'),src=f.order.id,state=await finance.get(src)
 const input={action:'PROPOSE',version:1,requestKey:randomUUID(),sources:state.lines.map(l=>l.id),reason:'Merge',effectiveOn:'2026-01-01',evidence:'Signed amendment',rows:[{label:'Merged',amount:'100',dueOn:'2099-01-01'}]}
 const p=await finance.reviseSchedule(src,input)
 await finance.reviseSchedule(src,{action:'APPROVE',proposalId:p.id,reason:'Approved',requestKey:randomUUID()})
 await assert.rejects(draft(f,{billing:{mode:'MILESTONE',position:0}}),status(409))
 const current=(await finance.get(src)).lines[0]
 const invoice=await draft(f,{billing:{mode:'MILESTONE',position:current.position}})
 assert.equal(Number(invoice.billing.amount),100)
 await assert.rejects(finance.reviseSchedule(src,{...input,version:2,requestKey:randomUUID(),sources:[current.id]}),status(409))
})

test('order date correction respects invoice dates and requires a posted invoice review even without payments',async()=>{
 const f=await fixture('0'),id=f.order.id,inv=await posted(f),view=await orders.reviewDate(id)
 assert.equal(view.latestAllowed,'2026-01-01')
 assert.equal(view.payments,0);assert.equal(view.requiresApproval,true)
 const input={action:'SUBMIT',requestKey:randomUUID(),version:view.version,impactHash:view.impactHash,newDate:'2025-12-31',reason:'Agreement verified'}
 await assert.rejects(orders.correctDate(id,{...input,newDate:'2026-01-02'}),status(409))
 const request=await orders.correctDate(id,input)
 assert.equal(request.kind,'REQUEST')
 const reviewer=applicationSalesOrders(db,identity(manager))
 const decision={...input,requestKey:randomUUID(),action:'APPROVE',proposalId:request.id}
 await reviewer.correctDate(id,decision)
 assert.equal((await orders.get(id)).orderedOn.toISOString().slice(0,10),input.newDate)
 assert.equal((await invoices().get(inv.id)).status,'POSTED')
})

test('correcting an applied payment is blocked without changing invoice settlement',async()=>{
 const f=await fixture(),p=await posted(f),s=invoices(),id=f.order.id
 await s.apply(p.id,{requestKey:randomUUID(),paymentId:f.payment.id,amount:'30'})
 const state=await finance.get(id)
 await assert.rejects(finance.correct(id,f.payment.id,{requestKey:randomUUID(),action:'SUBMIT',reason:'Bank correction',version:state.account.version,
   details:{receivedOn:state.today,method:'BANK_TRANSFER',bankName:'Bank',reference:f.payment.reference,transferType:'NEFT',closedPeriod:false}}),
   e=>e.status===409 && /invoice application/.test(e.message))
 assert.equal((await s.get(p.id)).payments.paid,'30')
 assert.equal((await finance.get(id)).account.version,state.account.version)
})

test('financial lock blocks backdated posting and credit while retaining prior invoices',async()=>{
 const a=await fixture(),b=await fixture(),d=await draft(a),p=await posted(b)
 await finance.closePeriod({version:0,through:'2026-01-01',requestKey:randomUUID(),reason:'Reviewed close',confirmed:true})
 await assert.rejects(invoices().transition(d.id,{action:'post',version:d.version,requestKey:randomUUID()}),e=>e.status===409 && /locked/.test(e.message))
 await assert.rejects(credit(p),e=>e.status===409 && /locked/.test(e.message))
 assert.equal((await invoices().get(p.id)).status,'POSTED')
})
