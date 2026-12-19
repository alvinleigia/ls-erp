/* eslint-disable @typescript-eslint/no-require-imports */
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{randomUUID,createHash}=require('node:crypto'),fs=require('node:fs'),{Pool}=require('pg'),{PrismaClient}=require('@prisma/client')
const {fixtureUser,fixtureRole,fixtureProfile,resetFixtureRoles}=require('./helpers/access-fixtures.cjs'),{materializeRules}=require('./helpers/resource-policy-data.cjs')
const {TenantPgAdapter}=require('../lib/tenant-pg-adapter.ts'),{runWithDatabaseActor}=require('../lib/database-actor.ts')
const {createApplicationCrmService}=require('../application/crm/service.ts'),{applicationSalesOrders}=require('../application/sales-orders/service.ts')
const {applicationOrderDocuments,applicationDocumentTemplates}=require('../application/order-documents/service.ts')
const {applicationCatalog}=require('../application/catalog/service.ts'),{applicationReservations}=require('../application/catalog/reservations.ts'),{applicationReceivables}=require('../application/receivables/service.ts')
const {createRecordSharingService}=require('../platform/access/sharing-service.ts'),{emptyQuotationContent}=require('../modules/sales-documents/quotation-validation.ts'),{renderBusinessDocument}=require('../platform/documents/pdf.ts')
require('../lib/logger.ts').logger.info=()=>{}
const url=new URL(process.env.CRM_TEST_DATABASE_URL||'http://invalid')
if(!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!='/ls_salon_crm_test')throw Error('Disposable local database only.')
const tenant='documents_'+randomUUID(),foreignTenant='documents_'+randomUUID(),pools=[],clients=[]
function client(tenantId,root=false){const u=new URL(url);if(!root){u.username='crm_test_runtime';u.password=''}const pool=new Pool({connectionString:u.toString(),max:6});pools.push(pool);const db=new PrismaClient({adapter:new TenantPgAdapter(pool,{tenantId,bypass:root})});clients.push(db);return db}
const root=client(undefined,true),db=client(tenant),foreignDb=client(foreignTenant),identity=u=>({tenantId:u.tenantId,userId:u.id}),status=code=>e=>e.status===code
const ACK='order-acknowledgement',BI='real-estate.booking-intimation',UA='real-estate.unit-allotment',objects=new Map(),calls={uploads:0,removals:0,urls:0}
const storage={async read(archive){assert(objects.has(archive.path));return Buffer.from(objects.get(archive.path))},async upload(t,source,id,bytes){calls.uploads++;const path=`${t}/orders/${source}/${id}/${randomUUID()}.pdf`;objects.set(path,Buffer.from(bytes));return {path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}},async remove(path){calls.removals++;objects.delete(path)},async url(path){calls.urls++;assert(objects.has(path));return 'https://documents.example.test/'+path}}
const fakeRender=async()=>Buffer.from('%PDF-synthetic')
let admin,staff,outsider,foreign,crm,orders,catalog,reservations,finance,company,project,category,contact,additional,secondApplicant,pipeline,stage
const docs=(user=admin,options={},connection=db)=>applicationOrderDocuments(connection,identity(user),{storage,render:fakeRender,...options})
const templates=(user=admin,connection=db)=>applicationDocumentTemplates(connection,identity(user))
const content=(items=[])=>({...structuredClone(emptyQuotationContent),title:'QA accepted agreement',supplierName:'QA Shared Company',currency:'INR',lines:items.length?items.map(item=>({description:item.name,quantity:'1',unit:'each',rate:String(item.price),catalogItemId:item.id,catalogItemVersion:item.version})):[{description:'Shared service',quantity:'1',unit:'each',rate:'300'}]})
async function fixture(items=[],confirmed=true,details={}){const d=await crm.createOpportunity({title:'QA source',contactId:contact.id,assignedUserId:staff.id,pipelineId:pipeline.id,stageId:stage.id,amount:'300',currency:'INR',expectedCloseOn:'2027-01-01'});await crm.replaceOpportunityParticipants(d.id,{version:1,participants:[{role:'ADDITIONAL_CUSTOMER',party:{kind:'PERSON',id:additional.id}},{role:'ADDITIONAL_CUSTOMER',party:{kind:'PERSON',id:secondApplicant.id}}]});const q=await crm.saveQuotation(d.id,{content:{...content(items),...details}}),o=await orders.create({quotationId:q.id,revision:1,orderedOn:'2026-01-01'});if(confirmed)await orders.transition(o.id,{action:'confirm',version:1});return {deal:d,quote:q,order:await orders.get(o.id),items}}
async function publish(key=ACK,patch={}){const current=await templates().get(company.id,key);await templates().publish({companyId:company.id,providerKey:key,version:current.version,content:{...current.content,enabled:true,address:'QA operating office\nPune, India',contact:'qa@example.test',terms:'QA approved terms. Pending charges require separate confirmation.',...patch},reviewed:true});return templates().get(company.id,key)}
const input=(p,extra={})=>({providerKey:p.providerKey,supersedesId:p.supersedesId,reason:'',previewHash:p.fingerprint,requestKey:randomUUID(),...extra})
async function propertyFixture(count=2,pending=false){const items=[];for(let i=0;i<count;i++)items.push(await catalog.save({code:'QA-'+randomUUID(),name:'QA Property '+(i+1),kind:'UNIT',price:String(100*(i+1)),currency:'INR',unit:'each',extensionKey:'realEstate',extension:{projectId:project.id,categoryId:category.id,area:String(1200+i*100),areaUnit:'SQ_FT',bedrooms:2}}));return fixture(items,true,{charges:pending?[{label:'Statutory charges',group:'',kind:'TBD',value:'0',basis:'BASE',included:false,due:'On confirmation by issuer'}]:[],instalments:[{label:'Initial instalment',percent:'25',days:0,note:'Agreed schedule'},{label:'Final instalment',percent:'75',days:30,note:''}]})}
async function holdAll(f){return Promise.all(f.items.map(item=>reservations.create(f.order.id,{itemId:item.id,expiresAt:new Date(Date.now()+86400000).toISOString()})))}
async function allocateAll(f){const held=await holdAll(f);for(const row of held)await reservations.transition(f.order.id,row.id,{action:'allocate',version:row.version})}
function proxyTransaction(wrap){return new Proxy(db,{get(target,key){if(key==='$transaction')return (fn,options)=>target.$transaction(tx=>fn(wrap(tx)),options);return target[key]}})}
function auditFailure(){return proxyTransaction(tx=>new Proxy(tx,{get(t,k){if(k==='auditLog')return new Proxy(t.auditLog,{get(a,m){return m==='createMany'?async()=>{throw Error('Audit unavailable')}:a[m]}});return t[k]}}))}
before(async()=>{
 await root.tenant.createMany({data:[tenant,foreignTenant].map(id=>({id,slug:id,name:id}))})
 const user=(tenantId,role)=>fixtureUser(root,{data:{tenantId,role,name:'QA '+role,email:randomUUID()+'@example.test'}})
 admin=await user(tenant,'ADMIN');staff=await user(tenant,'STAFF');outsider=await user(tenant,'STAFF');foreign=await user(foreignTenant,'ADMIN')
 await root.tenantModule.createMany({data:['crm','salesDocuments','salesOrders','catalog','realEstate','receivables','paymentPlans'].map(key=>({tenantId:tenant,key,allowed:true,enabled:true}))})
 crm=createApplicationCrmService(db,identity(admin));orders=applicationSalesOrders(db,identity(admin));catalog=applicationCatalog(db,identity(admin));reservations=applicationReservations(db,identity(admin));finance=applicationReceivables(db,identity(admin))
 contact=await root.crmContact.create({data:{tenantId:tenant,name:'QA Primary applicant',ownerUserId:staff.id,email:'primary@example.test'}})
 additional=await root.crmContact.create({data:{tenantId:tenant,name:'QA Additional applicant',ownerUserId:staff.id,email:'additional@example.test'}})
 secondApplicant=await root.crmContact.create({data:{tenantId:tenant,name:'QA Second co-applicant',ownerUserId:staff.id}})
 pipeline=await root.crmPipeline.create({data:{tenantId:tenant,name:'QA sales'}});stage=await root.crmStage.create({data:{tenantId:tenant,pipelineId:pipeline.id,name:'Open',position:0,kind:'OPEN',probability:10,color:'#123456'}})
 company=await root.businessCompany.findFirstOrThrow({where:{tenantId:tenant}})
 await root.businessCompany.update({where:{tenantId_id:{tenantId:tenant,id:company.id}},data:{name:'QA Shared Industries'}})
 project=await root.realEstateProject.create({data:{tenantId:tenant,name:'QA Common Gardens',code:'QA-CG',location:'QA Pune'}})
 category=await root.realEstatePropertyCategory.findUniqueOrThrow({where:{tenantId_nameKey:{tenantId:tenant,nameKey:'apartment'}}})
 for(const key of [ACK,BI,UA])await publish(key)
})
after(async()=>{await Promise.all(clients.map(c=>c.$disconnect()));await Promise.all(pools.map(p=>p.end()))})

test('payment demand remains disabled until publication, then freezes only unpaid due amounts with normal access and stale-preview checks',async()=>{
 const key='payment-demand',current=await templates().get(company.id,key);assert.equal(current.version,0);assert.equal(current.content.enabled,false)
 const f=await fixture([],true,{instalments:[{label:'Initial due',percent:'50',days:0,note:''},{label:'Future balance',percent:'50',days:30,note:''}]})
 await assert.rejects(docs().prepare(f.order.id,{providerKey:key}),status(409))
 await publish(key)
 await assert.rejects(docs().prepare(f.order.id,{providerKey:key}),status(409))
 await finance.open(f.order.id,{dueDates:['2026-01-01','2099-01-01']})
 const prepared=await docs().prepare(f.order.id,{providerKey:key});assert.equal(prepared.evidence.amountRequested,'150')
 assert.equal(prepared.payload.blocks.find(b=>b.key==='due-items').table.rows.length,1)
 await assert.rejects(docs(outsider).prepare(f.order.id,{providerKey:key}),status(404))
 await finance.record(f.order.id,{requestKey:randomUUID(),version:1,amount:'20',receivedOn:'2026-01-01',method:'CASH',reference:'QA demand partial',note:''})
 await assert.rejects(docs().issue(f.order.id,input(prepared)),status(409))
 const fresh=await docs().prepare(f.order.id,{providerKey:key});assert.equal(fresh.evidence.amountRequested,'130')
 const request=input(fresh),issued=await docs().issue(f.order.id,request),bytes=Buffer.from(objects.get(issued.archive.path));assert.equal((await docs().issue(f.order.id,request)).id,issued.id)
 await finance.record(f.order.id,{requestKey:randomUUID(),version:2,amount:'130',receivedOn:'2026-01-01',method:'CASH',reference:'QA demand settled',note:''})
 await assert.rejects(docs().prepare(f.order.id,{providerKey:key,supersedesId:issued.id,reason:'Refresh after payment'}),status(409))
 await docs().download(f.order.id,issued.id,key);assert.deepEqual(objects.get(issued.archive.path),bytes)
 await assert.rejects(docs(outsider).download(f.order.id,issued.id,key),status(404))
 assert.equal(issued.snapshot.evidence.amountRequested,'130')
 const state=await finance.get(f.order.id)
 const plan=await finance.reviseSchedule(f.order.id,{action:'PROPOSE',version:state.account.version,requestKey:randomUUID(),sources:[state.lines[1].id],rows:[{label:'Revised final',amount:'150',dueOn:'2099-02-01'}],reason:'Change milestone',effectiveOn:'2026-01-01',evidence:'Signed customer annex'})
 const confirm={action:'APPROVE',proposalId:plan.id,requestKey:randomUUID(),reason:'Verified customer change'}
 await assert.rejects(finance.reviseSchedule(f.order.id,confirm),status(403))
 const other=await fixtureUser(root,{data:{tenantId:tenant,role:'ADMIN',name:'Second reviewer',email:randomUUID()+'@example.test'}})
 await applicationReceivables(db,identity(other)).reviseSchedule(f.order.id,confirm)
 const history=await docs().list(f.order.id)
 assert.equal(history.items.find(item=>item.id===issued.id).historical,true)
 assert.match(history.notice,/schedule changed/)
 await docs().download(f.order.id,issued.id,key)
 assert.deepEqual(objects.get(issued.archive.path),bytes)
})

test('generic provider works with Real Estate disabled; preview is runtime-only and issuance retries reuse exact stored bytes',async()=>{
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'realEstate'}},data:{enabled:false}})
 try{const f=await fixture(),s=docs(),p=await s.prepare(f.order.id,{providerKey:ACK});assert.equal(p.payload.blocks.filter(b=>b.title==='QA Additional applicant').length,1)
 const before=calls.uploads;await s.preview(f.order.id,{providerKey:ACK,previewHash:p.fingerprint});assert.equal(calls.uploads,before)
 const request=input(p),row=await s.issue(f.order.id,request),bytes=objects.get(row.archive.path);assert.equal(row.version,1);assert.equal((await s.issue(f.order.id,request)).id,row.id);assert.equal(calls.uploads,before+1)
 await root.crmContact.update({where:{id:additional.id},data:{name:'QA renamed source'}});await publish(ACK,{terms:'New reviewed wording'})
 await s.download(f.order.id,row.id,ACK);assert.deepEqual(objects.get(row.archive.path),bytes);assert.equal(row.snapshot.payload.terms.includes('New reviewed wording'),false)
 await assert.rejects(s.issue(f.order.id,{...request,reason:'Different payload'}),status(409))
 assert.equal((await s.list(f.order.id)).total,1);assert.equal(await root.auditLog.count({where:{entityId:f.order.id,event:'salesOrder.document.issued'}}),1)
 }finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'realEstate'}},data:{enabled:true}});await root.crmContact.update({where:{id:additional.id},data:{name:'QA Additional applicant'}})}
})

test('templates require real administrator publication, immutable versions and explicit conflict review',async()=>{
 const current=await templates().get(company.id,ACK),proposal={companyId:company.id,providerKey:ACK,version:current.version,content:current.content,reviewed:true}
 await assert.rejects(templates(staff).publish(proposal),status(403))
 await templates().publish(proposal);await assert.rejects(templates().publish(proposal),status(409))
 await assert.rejects(root.businessDocumentTemplate.update({where:{tenantId_companyId_providerKey_version:{tenantId:tenant,companyId:company.id,providerKey:ACK,version:current.version}},data:{content:{...current.content,title:'Changed'}}}),/immutable/)
 await assert.rejects(root.businessDocumentTemplate.delete({where:{tenantId_companyId_providerKey_version:{tenantId:tenant,companyId:company.id,providerKey:ACK,version:current.version}}}),/immutable/)
 const hidden=await root.businessCompany.create({data:{tenantId:tenant,name:'QA unpublished company',code:'UNPUB'}})
 const profile=await fixtureProfile(root,{data:{tenantId:tenant,name:'Template reader',nameKey:randomUUID(),permissions:['documentTemplates.read','documentTemplates.edit']}});await fixtureRole(root,{data:{tenantId:tenant,userId:staff.id,roleId:profile.id}})
 try{const listing=await templates(staff).catalog({pageSize:1});assert.equal(listing.total,1);assert.equal(listing.canPublish,false);assert.equal(listing.items[0].id,company.id);assert.equal((await templates(staff).catalog({q:hidden.name})).total,0);await assert.rejects(templates(staff).get(hidden.id,ACK),status(404));await templates(staff).get(company.id,ACK);await assert.rejects(templates(staff).publish({...proposal,version:current.version+1}),status(403))}finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:staff.id}})}
 const now=await templates().get(company.id,ACK);await assert.rejects(templates(admin,auditFailure()).publish({...proposal,version:now.version}),/Audit unavailable/);assert.equal((await templates().get(company.id,ACK)).version,now.version)
})

test('replacement chains retain originals, require latest predecessor/reason and reject native mutations',async()=>{
 const f=await fixture(),s=docs(),p=await s.prepare(f.order.id,{providerKey:ACK}),a=await s.issue(f.order.id,input(p))
 await assert.rejects(s.prepare(f.order.id,{providerKey:ACK,supersedesId:a.id,reason:''}))
 const r={providerKey:ACK,supersedesId:a.id,reason:'Correct reviewed contact wording'},next=await s.prepare(f.order.id,r),b=await s.issue(f.order.id,input(next,r))
 assert.equal(b.version,2);assert.equal(b.supersedesId,a.id);assert.equal((await s.list(f.order.id)).latest[0].id,b.id);await s.download(f.order.id,a.id,ACK)
 await assert.rejects(s.prepare(f.order.id,r),status(409));await assert.rejects(s.prepare(f.order.id,{providerKey:ACK}),status(409))
 await assert.rejects(root.salesOrderDocument.update({where:{tenantId_id:{tenantId:tenant,id:a.id}},data:{reason:'Rewrite'}}),/immutable/);await assert.rejects(root.salesOrderDocument.delete({where:{tenantId_id:{tenantId:tenant,id:a.id}}}),/immutable/)
 const raw=await root.salesOrderDocument.findUnique({where:{tenantId_id:{tenantId:tenant,id:b.id}}});delete raw.id;delete raw.createdAt
 for(const patch of [{orderId:'missing'},{companyId:'missing'},{version:9},{requestHash:'bad'},{archive:{path:'foreign/file.pdf'}},{snapshot:{}},{supersedesId:a.id,version:3}]){
  const id=randomUUID(),reference=`${f.order.reference}/ACK/003`,snapshot=structuredClone(raw.snapshot);snapshot.payload.reference=reference
  await assert.rejects(root.salesOrderDocument.create({data:{...raw,id,version:3,supersedesId:b.id,requestKey:randomUUID(),reference,snapshot,archive:{...raw.archive,path:`${tenant}/orders/${f.order.id}/${id}/${randomUUID()}.pdf`},...patch}}))
 }
 assert.equal(await runWithDatabaseActor(foreign.id,()=>foreignDb.salesOrderDocument.count({where:{orderId:f.order.id}})),0)
 assert.deepEqual(await runWithDatabaseActor(foreign.id,()=>foreignDb.$queryRaw`SELECT * FROM app.document_source_issuer(${tenant},${f.order.id})`),[])
 await orders.transition(f.order.id,{action:'cancel',version:2,reason:'Keep issued history'});await s.download(f.order.id,a.id,ACK)
})

test('concurrent retries and competing previews issue once, cleaning losing candidate objects',async()=>{
 const f=await fixture(),s=docs(),p=await s.prepare(f.order.id,{providerKey:ACK}),request=input(p),before=objects.size
 const same=await Promise.all([s.issue(f.order.id,request),s.issue(f.order.id,request)]);assert.equal(same[0].id,same[1].id);assert.equal(objects.size,before+1)
 const g=await fixture(),q=await s.prepare(g.order.id,{providerKey:ACK}),race=await Promise.allSettled([s.issue(g.order.id,input(q)),s.issue(g.order.id,input(q))]);assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal(race.find(r=>r.status==='rejected').reason.status,409)
 assert.equal(await root.salesOrderDocument.count({where:{orderId:g.order.id}}),1);assert.equal(objects.size,before+2)
})

test('failed audit removes the rolled-back upload; lost commit acknowledgement keeps the committed file and retry resolves it',async()=>{
 const f=await fixture(),p=await docs().prepare(f.order.id,{providerKey:ACK}),request=input(p),before=objects.size
 await assert.rejects(docs(admin,{},auditFailure()).issue(f.order.id,request),/Audit unavailable/);assert.equal(objects.size,before);assert.equal(await root.salesOrderDocument.count({where:{orderId:f.order.id}}),0)
 let lost=false;const ambiguous=new Proxy(db,{get(target,key){if(key==='$transaction')return async(fn,options)=>{const value=await target.$transaction(fn,options);if(value?.archive&&!lost){lost=true;throw Error('Lost commit acknowledgement')}return value};return target[key]}})
 await assert.rejects(docs(admin,{},ambiguous).issue(f.order.id,request),/Lost commit/);assert.equal(objects.size,before+1)
 const uploads=calls.uploads,retry=await docs().issue(f.order.id,request);assert(objects.has(retry.archive.path));assert.equal(calls.uploads,uploads)
})

test('rechecks after rendering reject changed templates, disabled modules and revoked action/profile without issuance',async()=>{
 for(const change of ['template','module','profile']){
  const f=await fixture(),user=change==='profile'?staff:admin,s=docs(user),p=await s.prepare(f.order.id,{providerKey:ACK}),before=objects.size
  const mutate=async()=>{if(change==='template')await publish(ACK,{terms:'New wording '+randomUUID()});if(change==='module')await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'salesOrders'}},data:{enabled:false}});if(change==='profile'){const role=await fixtureProfile(root,{data:{tenantId:tenant,name:'Read only',nameKey:randomUUID(),permissions:['salesOrders.read','orderDocuments.read']}});await fixtureRole(root,{data:{tenantId:tenant,userId:staff.id,roleId:role.id}})}return fakeRender()}
  try{await assert.rejects(docs(user,{render:mutate}).issue(f.order.id,input(p)),status(change==='template'?409:403));assert.equal(await root.salesOrderDocument.count({where:{orderId:f.order.id}}),0);assert.equal(objects.size,before)}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'salesOrders'}},data:{enabled:true}});await resetFixtureRoles(root,{where:{tenantId:tenant,userId:staff.id}})}
 }
})

test('source privacy, separate parent Read, record None and native office boundaries are preserved',async()=>{
 const f=await fixture(),s=docs(),p=await s.prepare(f.order.id,{providerKey:ACK}),row=await s.issue(f.order.id,input(p)),sharing=createRecordSharingService(db,identity(admin)),v=await sharing.get('opportunities',f.deal.id)
 await sharing.save('opportunities',f.deal.id,{version:v.version,restricted:true,grants:[]});await assert.rejects(docs(outsider).list(f.order.id),status(404));assert.equal(await runWithDatabaseActor(outsider.id,()=>db.salesOrderDocument.count({where:{orderId:f.order.id}})),0)
 assert.deepEqual(await runWithDatabaseActor(outsider.id,()=>db.$queryRaw`SELECT * FROM app.document_source_issuer(${tenant},${f.order.id})`),[])
 assert.equal(await runWithDatabaseActor(staff.id,()=>db.businessCompany.count({where:{tenantId:tenant}})),0)
 const profile=await fixtureProfile(root,{data:{tenantId:tenant,name:'Only child',nameKey:randomUUID(),permissions:['orderDocuments.read','orderDocuments.create','orderDocuments.export']}});await fixtureRole(root,{data:{tenantId:tenant,userId:staff.id,roleId:profile.id}})
 try{await assert.rejects(docs(staff).download(f.order.id,row.id,ACK),status(403));await root.tenantAccessRole.update({where:{id:profile.id},data:{permissions:['salesOrders.read','orderDocuments.read','orderDocuments.create','orderDocuments.export']}});await root.tenantUserAccess.update({where:{tenantId_userId:{tenantId:tenant,userId:staff.id}},data:{rules:{...materializeRules('STAFF'),'orderDocuments.read':'NONE'}}});await assert.rejects(docs(staff).list(f.order.id),status(403))}finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:staff.id}})}
 const office=await root.businessOffice.create({data:{tenantId:tenant,companyId:company.id,name:'No staff membership',code:'DOC-HIDDEN'}})
 const d=await root.crmOpportunity.create({data:{tenantId:tenant,officeId:office.id,title:'Hidden office order',contactId:contact.id,assignedUserId:staff.id,pipelineId:pipeline.id,stageId:stage.id,amount:300,currency:'INR',probability:10,expectedCloseOn:new Date('2027-01-01')}})
 const q=await crm.saveQuotation(d.id,{content:content()}),o=await orders.create({quotationId:q.id,revision:1});await orders.transition(o.id,{action:'confirm',version:1});const pp=await s.prepare(o.id,{providerKey:ACK}),rr=await s.issue(o.id,input(pp));await assert.rejects(docs(staff).download(o.id,rr.id,ACK),status(404));assert.equal(await runWithDatabaseActor(staff.id,()=>db.salesOrderDocument.count({where:{orderId:o.id}})),0)
})

test('property letters require saved property evidence and owned live reservations; allocation and money remain separate',async()=>{
 const f=await propertyFixture(),s=docs();await assert.rejects(s.prepare(f.order.id,{providerKey:BI}),status(409));await assert.rejects(s.prepare(f.order.id,{providerKey:UA}),status(409))
 await holdAll(f);const p=await s.prepare(f.order.id,{providerKey:BI});assert.equal(p.evidence.allocations.length,2);assert.equal(p.payload.blocks.find(b=>b.title==='Booked property units').table.rows.length,2)
 fs.mkdirSync('tmp/pdfs',{recursive:true});fs.writeFileSync('tmp/pdfs/p5-booking-intimation.pdf',await renderBusinessDocument(p.payload))
 const issued=await s.issue(f.order.id,input(p));assert.equal(issued.providerKey,BI)
 await allocateAll(f);const unopened=await s.prepare(f.order.id,{providerKey:UA});assert.equal(unopened.evidence.financial.total,null);assert.match(unopened.payload.blocks.find(b=>b.title==='Financial position').paragraphs[0],/not verified/)
 await finance.open(f.order.id,{dueDates:[null,null]});await finance.record(f.order.id,{requestKey:randomUUID(),version:1,amount:'100',receivedOn:'2026-01-01',method:'CASH',reference:'QA',note:''})
 const allotted=await s.prepare(f.order.id,{providerKey:UA});assert.equal(allotted.evidence.financial.lines.length,2);assert(allotted.payload.blocks.some(b=>b.title==='QA Second co-applicant'));assert.equal(allotted.evidence.financial.total,'300');assert.equal(allotted.evidence.financial.paid,'100');assert.equal(allotted.evidence.financial.outstanding,'200');fs.writeFileSync('tmp/pdfs/p5-unit-allotment.pdf',await renderBusinessDocument(allotted.payload));const ua=await s.issue(f.order.id,input(allotted))
 assert.equal(String((await orders.get(f.order.id)).consideration),'300');assert.equal(await root.orderReceipt.count({where:{orderId:f.order.id}}),1)
 const profile=await fixtureProfile(root,{data:{tenantId:tenant,name:'No financial access',nameKey:randomUUID(),permissions:['salesOrders.read','orderDocuments.read','orderDocuments.create','orderDocuments.export','projects.read','catalogItems.read','unitReservations.read']}});await fixtureRole(root,{data:{tenantId:tenant,userId:staff.id,roleId:profile.id}})
 try{await assert.rejects(docs(staff).prepare(f.order.id,{providerKey:UA,supersedesId:ua.id,reason:'Replacement'}),status(403));await assert.rejects(docs(staff).download(f.order.id,ua.id,UA),status(403));assert.equal((await docs(staff).list(f.order.id)).items.some(r=>r.providerKey===UA),false)}finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:staff.id}})}
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'realEstate'}},data:{enabled:false}});try{await assert.rejects(s.download(f.order.id,issued.id,BI),status(403));assert.equal((await s.list(f.order.id)).total,0)}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'realEstate'}},data:{enabled:true}})}
})

test('Create and Export bounds intersect, and property reservations retain their independent Read scope',async()=>{
 const f=await fixture(),g=await propertyFixture(1);await holdAll(g)
 const profile=await fixtureProfile(root,{data:{tenantId:tenant,name:'Scoped issuer',nameKey:randomUUID(),permissions:['salesOrders.read','orderDocuments.read','orderDocuments.create','orderDocuments.export','projects.read','catalogItems.read','unitReservations.read']}})
 await fixtureRole(root,{data:{tenantId:tenant,userId:outsider.id,roleId:profile.id}})
 const base={...materializeRules('STAFF'),'salesOrders.read':'ALL','orderDocuments.read':'ALL','orderDocuments.create':'ALL','orderDocuments.export':'OWN','unitReservations.read':'ALL','projects.read':'ALL'}
 try{
  await root.tenantUserAccess.update({where:{tenantId_userId:{tenantId:tenant,userId:outsider.id}},data:{rules:base}})
  assert.equal((await docs(outsider).list(f.order.id)).canIssue,false);await assert.rejects(docs(outsider).prepare(f.order.id,{providerKey:ACK}),status(404))
  await root.tenantUserAccess.update({where:{tenantId_userId:{tenantId:tenant,userId:outsider.id}},data:{rules:{...base,'orderDocuments.export':'ALL','unitReservations.read':'OWN'}}})
  const p=await docs(outsider).prepare(f.order.id,{providerKey:ACK}),row=await docs(outsider).issue(f.order.id,input(p));await docs(outsider).download(f.order.id,row.id,ACK)
  await assert.rejects(docs(outsider).prepare(g.order.id,{providerKey:BI}),status(404))
 }finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:outsider.id}})}
})

test('property and financial changes during rendering invalidate review; expired holds do not authorize a booking letter',async()=>{
 const f=await propertyFixture(1),held=await holdAll(f),p=await docs().prepare(f.order.id,{providerKey:BI}),before=objects.size
 await assert.rejects(docs(admin,{render:async()=>{await reservations.transition(f.order.id,held[0].id,{action:'release',version:1,reason:'QA source changed'});return fakeRender()}}).issue(f.order.id,input(p)),status(409));assert.equal(objects.size,before)
 // Allow time to acquire the hold under load, then wait only until its actual deadline.
 const expiry = Date.now() + 10_000
 await reservations.create(f.order.id,{itemId:f.items[0].id,expiresAt:new Date(expiry).toISOString()})
 await new Promise(resolve => setTimeout(resolve, Math.max(0, expiry - Date.now() + 100)))
 await assert.rejects(docs().prepare(f.order.id,{providerKey:BI}),status(409))
 await allocateAll(f);await finance.open(f.order.id,{dueDates:[null,null]});const q=await docs().prepare(f.order.id,{providerKey:UA})
 await assert.rejects(docs(admin,{render:async()=>{await finance.record(f.order.id,{requestKey:randomUUID(),version:1,amount:'1',receivedOn:'2026-01-01',method:'CASH',reference:'',note:''});return fakeRender()}}).issue(f.order.id,input(q)),status(409));assert.equal(objects.size,before)
 await root.realEstateUnit.update({where:{tenantId_itemId:{tenantId:tenant,itemId:f.items[0].id}},data:{area:'999'}});await assert.rejects(docs().prepare(f.order.id,{providerKey:UA}),status(409))
})

test('pending charges remain explicit in letters and do not become a fabricated receivable balance',async()=>{
 const f=await propertyFixture(1,true);await allocateAll(f)
 const p=await docs().prepare(f.order.id,{providerKey:UA})
 assert.equal(p.evidence.financial.state,'UNOPENED');assert.equal(p.evidence.financial.total,null)
 assert(p.payload.blocks.some(b=>b.title==='Pending charges'));assert(p.payload.blocks.find(b=>b.title==='Additional charges').table.rows.some(row=>row[1]==='To be confirmed'))
 const plan=(await finance.get(f.order.id)).plan;await finance.open(f.order.id,{dueDates:plan.lines.map(()=>null)})
 await assert.rejects(docs().issue(f.order.id,input(p)),status(409))
 const current=await docs().prepare(f.order.id,{providerKey:UA});assert.equal(Number(current.evidence.financial.total),Number(plan.total))
 assert(current.payload.blocks.some(b=>b.title==='Pending charges'));await docs().issue(f.order.id,input(current))
})

test('historical missing property evidence has no live fallback; explicit saved-item refresh is versioned and request-only',async()=>{
 const f=await propertyFixture(1),snapshot=structuredClone(f.order.snapshot);delete snapshot.items[0].documentEvidence
 // Simulate a pre-P5 saved quotation via the native immutable revision fixture.
 const d=await crm.createOpportunity({title:'QA historical source',contactId:contact.id,assignedUserId:staff.id,pipelineId:pipeline.id,stageId:stage.id,amount:'100',currency:'INR',expectedCloseOn:'2027-01-01'})
 const q=await root.crmQuotation.create({data:{tenantId:tenant,opportunityId:d.id,title:snapshot.content.title,currency:'INR',consideration:'100'}});await root.crmQuotationRevision.create({data:{tenantId:tenant,quotationId:q.id,number:1,snapshot}})
 const o=await orders.create({quotationId:q.id,revision:1});await orders.transition(o.id,{action:'confirm',version:1});await reservations.create(o.id,{itemId:f.items[0].id,expiresAt:new Date(Date.now()+86400000).toISOString()});await assert.rejects(docs().prepare(o.id,{providerKey:BI}),status(404))
 const saved=await crm.saveQuotation(d.id,{version:1,content:{...content(f.items),lines:content(f.items).lines.map(row=>({...row,refreshCatalogItem:true}))}},q.id),current=await crm.getQuotation(saved.id)
 assert.equal(current.snapshot.items[0].documentEvidence.key,'realEstate');assert.equal(JSON.stringify(current.snapshot).includes('refreshCatalogItem'),false);assert.equal((await orders.get(o.id)).snapshot.items[0].documentEvidence,undefined)
})


test('editable layouts preview sample data without writes, freeze accepted fields and retain current authorization',async()=>{
 const current=await templates().get(company.id,ACK),layout=structuredClone(current.content.layout)
 layout.content.unshift({type:'paragraph',content:[{type:'text',text:'QA Welcome ',marks:[{type:'bold'}]},{type:'documentField',attrs:{key:'customer.name'}},{type:'text',text:' | '},{type:'documentField',attrs:{key:'order.total'}}]})
 const draft={companyId:company.id,providerKey:ACK,version:current.version,content:{...current.content,layout}}
 const before={templates:await root.businessDocumentTemplate.count({where:{tenantId:tenant}}),documents:await root.salesOrderDocument.count({where:{tenantId:tenant}}),audits:await root.auditLog.count({where:{tenantId:tenant}})}
 const sample=await templates().preview(draft);assert.equal(Buffer.from(sample).subarray(0,5).toString(),'%PDF-')
 assert.deepEqual({templates:await root.businessDocumentTemplate.count({where:{tenantId:tenant}}),documents:await root.salesOrderDocument.count({where:{tenantId:tenant}}),audits:await root.auditLog.count({where:{tenantId:tenant}})},before)
 await assert.rejects(templates(staff).preview(draft),status(403))
 const other=await root.businessCompany.create({data:{tenantId:foreignTenant,name:'QA Foreign Preview',code:'QAFOREIGN'}})
 await assert.rejects(templates().preview({...draft,companyId:other.id}),status(404))
 const bad=structuredClone(layout);bad.content.unshift({type:'paragraph',content:[{type:'documentField',attrs:{key:'customer.password'}}]})
 await assert.rejects(async()=>templates().publish({...draft,content:{...draft.content,layout:bad},reviewed:true}),status(400))
 await assert.rejects(templates().preview({...draft,content:{...draft.content,layout:bad}}),status(400))
 await templates().publish({...draft,reviewed:true});await assert.rejects(templates().preview(draft),status(409))
 try{
  const f=await fixture(),prepared=await docs().prepare(f.order.id,{providerKey:ACK}),first=prepared.payload.body[0]
  assert.equal(first.type,'paragraph');assert.equal(first.runs[1].text,f.order.snapshot.customer.name);assert.equal(first.runs[0].bold,true);assert.ok(first.runs[3].text.includes('300'))
  const row=await docs().issue(f.order.id,input(prepared)),frozen=structuredClone(row.snapshot.payload.body),original=objects.get(row.archive.path)
  await publish(ACK,{opening:'Changed future wording'})
  await docs().download(f.order.id,row.id,ACK);assert.deepEqual(objects.get(row.archive.path),original)
  assert.deepEqual((await root.salesOrderDocument.findUnique({where:{tenantId_id:{tenantId:tenant,id:row.id}}})).snapshot.payload.body,frozen)
 }finally{await publish(ACK,current.content)}
})

test('company settings follow the saved issuing office across projects, with native tenant and office isolation',async()=>{
 const {createCompanyService}=require('../platform/companies/service.ts'),{companyDocumentSettingsSchema,officeDocumentDefaults}=require('../platform/companies/document-settings.ts'),directory=createCompanyService(db,identity(admin))
 const a=await directory.createCompany({name:'Company A',code:'A-'+randomUUID().slice(0,6),documentSettings:{address:'Office A',bank:{accountNumber:'1111'}}}),b=await directory.createCompany({name:'Company B',code:'B-'+randomUUID().slice(0,6),documentSettings:{address:'Office B',bank:{accountNumber:'2222'}}})
 for(const target of [a,b]){
  const office=await directory.createOffice({name:'Source office',code:randomUUID().slice(0,8),companyId:target.id})
  const deal=await root.crmOpportunity.create({data:{tenantId:tenant,officeId:office.id,title:'Company defaults source',contactId:contact.id,assignedUserId:admin.id,pipelineId:pipeline.id,stageId:stage.id,amount:'300',currency:'INR',probability:10,expectedCloseOn:new Date('2027-01-01T00:00:00Z')}})
  const defaults=await crm.quotationDefaults(deal.id);assert.equal(defaults.content.supplierName,target.name);assert.equal(defaults.content.bank.accountNumber,target.id===a.id?'1111':'2222')
  assert.deepEqual(await runWithDatabaseActor(outsider.id,()=>db.$queryRaw`SELECT * FROM app.office_document_defaults(${tenant},${office.id})`),[])
  assert.deepEqual(await runWithDatabaseActor(foreign.id,()=>foreignDb.$queryRaw`SELECT * FROM app.office_document_defaults(${tenant},${office.id})`),[])
  await assert.rejects(createCompanyService(db,identity(staff)).updateCompany(target.id,{version:1,documentSettings:companyDocumentSettingsSchema.parse({})}),status(403))
 }
 const current=await directory.getCompany(a.id);await directory.updateCompany(a.id,{version:current.version,documentSettings:companyDocumentSettingsSchema.parse({address:'Changed A'})})
 await assert.rejects(directory.updateCompany(a.id,{version:current.version,documentSettings:companyDocumentSettingsSchema.parse({})}),status(409))
 await assert.rejects(runWithDatabaseActor(outsider.id,()=>officeDocumentDefaults(db,tenant,'missing-office')),status(404))
})

test('company setting edits invalidate prepared letters while issued snapshots and accepted quotation bank details stay fixed',async()=>{
 const {createCompanyService}=require('../platform/companies/service.ts'),{companyDocumentSettingsSchema}=require('../platform/companies/document-settings.ts'),directory=createCompanyService(db,identity(admin)),f=await fixture([],true,{bank:{accountName:'Accepted company account',accountNumber:'ACCEPTED-111',accountType:'Current',bankName:'Test Bank',branch:'Test office',routingCode:'TEST'}})
 async function settings(address){const current=await directory.getCompany(company.id);await directory.updateCompany(company.id,{version:current.version,documentSettings:companyDocumentSettingsSchema.parse({address,contact:'office@example.test',footer:'Shared company footer',bank:{accountNumber:'NEW-222'}})})}
 await settings('First issuing address');await publish(ACK,{useCompanyDetails:true})
 const first=await docs().prepare(f.order.id,{providerKey:ACK});assert.equal(first.payload.issuer.address,'First issuing address');assert.equal(first.payload.appearance.footer,'Shared company footer')
 await settings('Second issuing address');await assert.rejects(docs().issue(f.order.id,input(first)),status(409))
 const prepared=await docs().prepare(f.order.id,{providerKey:ACK}),issued=await docs().issue(f.order.id,input(prepared)),before=await root.salesOrderDocument.findUniqueOrThrow({where:{tenantId_id:{tenantId:tenant,id:issued.id}}})
 await settings('Third issuing address');const after=await root.salesOrderDocument.findUniqueOrThrow({where:{tenantId_id:{tenantId:tenant,id:issued.id}}});assert.deepEqual(after.snapshot,before.snapshot);assert.equal(after.snapshot.payload.issuer.address,'Second issuing address')
 assert.equal((await crm.getQuotation(f.quote.id)).snapshot.content.bank.accountNumber,'ACCEPTED-111');assert.equal((await orders.get(f.order.id)).snapshot.content.bank.accountNumber,'ACCEPTED-111')
 await docs().download(f.order.id,issued.id,ACK)
})

test('accepted booking date stays separate from order date and later quotation/company edits do not rewrite issued letters',async()=>{
 const {formatDateForDisplay}=require('../lib/date.ts'),{createCompanyService}=require('../platform/companies/service.ts')
 const f=await fixture([],true,{bookingDate:'2025-12-25'}),current=await templates().get(company.id,ACK),layout=structuredClone(current.content.layout)
 layout.content.unshift({type:'paragraph',content:[{type:'text',text:'Booking date: '},{type:'documentField',attrs:{key:'order.booking-date'}},{type:'text',text:' | Order date: '},{type:'documentField',attrs:{key:'order.date'}}]})
 await publish(ACK,{layout})
 const first=await docs().prepare(f.order.id,{providerKey:ACK}),runs=first.payload.body[0].runs
 assert.equal(runs[1].text,formatDateForDisplay('2025-12-25',f.order.snapshot.dateFormat));assert.equal(runs[3].text,formatDateForDisplay('2026-01-01',f.order.snapshot.dateFormat));assert.notEqual(runs[1].text,runs[3].text)
 const issued=await docs().issue(f.order.id,input(first)),archive=Buffer.from(objects.get(issued.archive.path)),original=structuredClone(issued.snapshot)
 await crm.saveQuotation(f.deal.id,{version:1,content:{...f.order.snapshot.content,bookingDate:'2026-02-01'}},f.quote.id)
 const directory=createCompanyService(db,identity(admin)),before=await directory.getCompany(company.id)
 await directory.updateCompany(company.id,{version:before.version,name:'QA Consistent Company Name'})
 const replacement=await docs().prepare(f.order.id,{providerKey:ACK,supersedesId:issued.id,reason:'QA name correction'})
 assert.equal(replacement.payload.company.name,'QA Consistent Company Name');assert.equal(replacement.payload.body[0].runs[1].text,runs[1].text)
 await docs().download(f.order.id,issued.id,ACK);assert.deepEqual(objects.get(issued.archive.path),archive)
 assert.deepEqual((await root.salesOrderDocument.findUniqueOrThrow({where:{tenantId_id:{tenantId:tenant,id:issued.id}}})).snapshot,original)
})

test('provider scalar fields use authorised accepted property facts, reject multi-unit ambiguity and freeze issued documents',async()=>{
 const {propertyDocumentFields}=require('../modules/real-estate/document-fields.ts')
 const current=await templates().get(company.id,BI),layout=structuredClone(current.content.layout)
 layout.content=layout.content.filter(node=>node.attrs?.key!=='property-units')
 layout.content.push(...propertyDocumentFields.map(field=>({type:'paragraph',content:[{type:'text',text:field.label+': ',marks:[{type:'bold'}]},{type:'documentField',attrs:{key:field.key}}]})))
 try{
  await publish(BI,{layout})
  const single=await propertyFixture(1);await holdAll(single)
  const prepared=await docs().prepare(single.order.id,{providerKey:BI}),rows=prepared.payload.body.filter(n=>n.type==='paragraph'&&n.runs[0]?.bold)
  assert.equal(rows.length,propertyDocumentFields.length)
  const referenceLabel=propertyDocumentFields.find(field=>field.key==='property.unit-code').label+': '
  assert.equal(rows.find(n=>n.runs[0].text===referenceLabel).runs[1].text,single.items[0].code)
  assert.equal(rows.find(n=>n.runs[0].text==='Project / phase name: ').runs[1].text,project.name)
  assert.equal(rows.find(n=>n.runs[0].text==='Area: ').runs[1].text,'1200')
  assert.equal(prepared.payload.body.some(n=>n.type==='section'&&n.blocks.some(b=>b.key==='property-units')),false)
  await assert.rejects(docs(staff).prepare(single.order.id,{providerKey:BI}),status(404))
  const multi=await propertyFixture(2);await holdAll(multi)
  const uploads=calls.uploads
  await assert.rejects(docs().prepare(multi.order.id,{providerKey:BI}),e=>e.status===409&&/exactly one saved property unit/.test(e.message))
  assert.equal(calls.uploads,uploads)
  const issued=await docs().issue(single.order.id,input(prepared)),saved=structuredClone(issued.snapshot),bytes=Buffer.from(objects.get(issued.archive.path))
  await publish(BI,current.content)
  const repeated=await docs().prepare(multi.order.id,{providerKey:BI})
  assert.equal(repeated.payload.body.find(n=>n.type==='section'&&n.blocks.some(b=>b.key==='property-units')).blocks[0].table.rows.length,2)
  await docs().download(single.order.id,issued.id,BI);assert.deepEqual(objects.get(issued.archive.path),bytes)
  assert.deepEqual((await root.salesOrderDocument.findUniqueOrThrow({where:{tenantId_id:{tenantId:tenant,id:issued.id}}})).snapshot,saved)
 }finally{await publish(BI,current.content)}
})

test('letterhead copies use frozen issued bytes with no extra upload and preserve access checks',async()=>{
 const previous=await root.businessCompany.findUniqueOrThrow({where:{id:company.id}}),s=docs(admin,{render:renderBusinessDocument});await publish(ACK)
 const old=await fixture(),oldPrepared=await s.prepare(old.order.id,{providerKey:ACK}),oldIssued=await s.issue(old.order.id,input(oldPrepared))
 await assert.rejects(s.download(old.order.id,oldIssued.id,ACK,'letterhead'),status(409))
 try{
  await root.businessCompany.update({where:{id:company.id},data:{documentSettings:{...previous.documentSettings,letterhead:{enabled:true,topMm:65,bottomMm:25}},version:{increment:1}}})
  const f=await fixture(),p=await s.prepare(f.order.id,{providerKey:ACK});assert.equal(p.payload.appearance.letterhead.topMm,65)
  const preview=await s.preview(f.order.id,{providerKey:ACK,previewHash:p.fingerprint,variant:'letterhead'});assert.equal(Buffer.from(preview).subarray(0,5).toString(),'%PDF-')
  const row=await s.issue(f.order.id,input(p)),before=Buffer.from(objects.get(row.archive.path)),uploads=calls.uploads;assert.equal(row.archive.letterhead,true)
  const listed=await s.list(f.order.id);assert.equal(listed.items[0].letterheadAvailable,true);assert.equal(Object.hasOwn(listed.items[0],'archive'),false)
  const print=await s.download(f.order.id,row.id,ACK,'letterhead');assert.equal(Buffer.from(print).subarray(0,5).toString(),'%PDF-');assert.equal(calls.uploads,uploads)
  await root.businessCompany.update({where:{id:company.id},data:{documentSettings:{letterhead:{enabled:false,topMm:80,bottomMm:50}},version:{increment:1}}})
  assert.deepEqual(await s.download(f.order.id,row.id,ACK,'letterhead'),print);assert.deepEqual(objects.get(row.archive.path),before);assert.match(await s.download(f.order.id,row.id,ACK),/^https:/)
  await assert.rejects(docs(outsider).download(f.order.id,row.id,ACK,'letterhead'),status(404));await assert.rejects(docs(foreign,{},foreignDb).download(f.order.id,row.id,ACK,'letterhead'),status(403))
  assert.equal(await root.salesOrderDocument.count({where:{tenantId:tenant,orderId:f.order.id}}),1)
 }finally{await root.businessCompany.update({where:{id:company.id},data:{documentSettings:previous.documentSettings,version:{increment:1}}})}
})

test('new unit numbers and company codes flow through frozen orders, reservations and property PDFs',async()=>{
 await publish(BI)
 const item=await catalog.save({kind:'UNIT',price:'100',currency:'INR',unit:'apartment',extensionKey:'realEstate',extension:{projectId:project.id,categoryId:category.id,unitNumber:'0101',companyCode:'Ewissen/Altura_0101',floor:'1'}})
 const f=await fixture([item]);await holdAll(f)
 const saved=f.order.snapshot.items[0];assert.equal(saved.code,item.code);assert.equal(saved.documentEvidence.value.unitNumber,'0101');assert.equal(saved.documentEvidence.value.companyCode,'Ewissen/Altura_0101')
 const history=await reservations.history(f.order.id);assert.match(history.items[0].displayLabel,/Ewissen\/Altura_0101/);assert.ok(!history.items[0].displayLabel.includes(item.code))
 const s=docs(admin,{render:renderBusinessDocument}),prepared=await s.prepare(f.order.id,{providerKey:BI}),table=prepared.payload.blocks.find(b=>b.key==='property-units').table
 assert.match(table.rows[0][0],/0101/);assert.match(table.rows[0][0],/Ewissen\/Altura_0101/);assert.ok(!table.rows[0][0].includes(item.code));assert.match(table.rows[0][0],/Floor: 1/)
 const issued=await s.issue(f.order.id,input(prepared)),bytes=Buffer.from(objects.get(issued.archive.path));fs.mkdirSync('tmp/pdfs',{recursive:true});fs.writeFileSync('tmp/pdfs/unit-nomenclature.pdf',bytes)
 await root.realEstateUnit.update({where:{tenantId_itemId:{tenantId:tenant,itemId:item.id}},data:{unitNumber:'0102'}})
 await assert.rejects(s.prepare(f.order.id,{providerKey:BI,supersedesId:issued.id,reason:'Changed physical number'}),status(409))
 await s.download(f.order.id,issued.id,BI);assert.deepEqual(objects.get(issued.archive.path),bytes)
 assert.deepEqual((await orders.get(f.order.id)).snapshot,f.order.snapshot)
})

test('pre-nomenclature accepted property snapshots remain usable without rewriting their evidence',async()=>{
 const f=await propertyFixture(1);await holdAll(f)
 const snapshot=structuredClone(f.order.snapshot),accepted=JSON.stringify(snapshot)
 for(const ref of snapshot.items){delete ref.displayCode;delete ref.displayName;for(const key of ['unitNumber','companyCode','floor'])delete ref.documentEvidence.value[key]}
 await root.realEstateUnit.update({where:{tenantId_itemId:{tenantId:tenant,itemId:f.items[0].id}},data:{companyCode:f.items[0].code}})
 const {realEstateOrderDocuments}=require('../modules/real-estate/order-documents.ts'),{authorizeBusinessOperation}=require('../platform/access/operation.ts'),provider=realEstateOrderDocuments(async()=>{throw Error('No finance read expected')}).find(p=>p.key===BI)
 const result=await db.$transaction(async tx=>{const actor=await authorizeBusinessOperation(tx,identity(admin),'orderDocuments.create',['salesOrders','realEstate','catalog']);return provider.blocks(tx,actor,{order:f.order,snapshot,date:'2026-01-01',office:await tx.businessOffice.findFirstOrThrow({where:{tenantId:tenant,id:f.order.officeId}}),company:await tx.businessCompany.findFirstOrThrow({where:{tenantId:tenant,id:company.id}})})})
 assert.match(result.blocks.find(b=>b.key==='property-units').table.rows[0][0],new RegExp(f.items[0].code))
 assert.equal(JSON.stringify(f.order.snapshot),accepted);assert.equal(snapshot.items[0].documentEvidence.value.companyCode,undefined)
})

test('order date correction keeps the archived PDF and invalidates the earlier replacement preview',async()=>{
 const f=await fixture(),id=f.order.id,s=docs(),p=await s.prepare(id,{providerKey:ACK})
 const issued=await s.issue(id,input(p)),bytes=Buffer.from(objects.get(issued.archive.path))
 const replacement={providerKey:ACK,supersedesId:issued.id,reason:'Reviewed agreement date'}
 const previous=await s.prepare(id,replacement),view=await orders.reviewDate(id)
 assert.equal(view.documents,1)
 await orders.correctDate(id,{version:view.version,action:'SUBMIT',requestKey:randomUUID(),impactHash:view.impactHash,newDate:'2025-12-30',reason:'Checked original order'})
 await assert.rejects(s.issue(id,input(previous,replacement)),status(409))
 const next=await s.prepare(id,replacement)
 assert.notEqual(next.fingerprint,previous.fingerprint)
 const updated=await s.issue(id,input(next,replacement))
 assert.notEqual(updated.id,issued.id)
 assert.deepEqual(objects.get(issued.archive.path),bytes)
})

test('approved amendments preserve the allocated unit, issued letter and original quotation',async()=>{
 const f=await propertyFixture(1),id=f.order.id,s=docs()
 await allocateAll(f)
 const issued=await s.issue(id,input(await s.prepare(id,{providerKey:UA})))
 const bytes=Buffer.from(objects.get(issued.archive.path))
 const allocation=()=>root.unitReservation.findMany({where:{tenantId:tenant,orderId:id}})
 const before=await allocation()
 assert.equal(before[0].status,'ALLOCATED')
 const customer=await root.crmContact.create({data:{tenantId:tenant,name:'QA legacy buyer',ownerUserId:admin.id}})
 const current=await crm.getOpportunityParticipants(f.deal.id)
 await crm.replaceOpportunityParticipants(f.deal.id,{version:current.version,participants:[additional,secondApplicant,customer].map(x=>({
   role:'ADDITIONAL_CUSTOMER',party:{kind:'PERSON',id:x.id}
 }))})
 const view=await orders.reviewAmendment(id)
 assert.equal(view.options.documents,1)
 const reviewer=applicationSalesOrders(db,identity(await fixtureUser(root,{data:{tenantId:tenant,role:'ADMIN',name:'Reviewer',email:randomUUID()+'@example.test'}})))
 const proposal=await orders.amend(id,{action:'REQUEST',version:view.version,requestKey:randomUUID(),impactHash:view.impactHash,
   edits:{applicants:[view.options.applicants[0].key],charges:[],evidence:'Original booking form'},reason:'Add missing applicant'})
 await reviewer.amend(id,{action:'APPROVE',version:view.version,impactHash:view.impactHash,proposalId:proposal.id,requestKey:randomUUID(),reason:'Checked original'})
 assert.deepEqual(await allocation(),before)
 assert.deepEqual(objects.get(issued.archive.path),bytes)
 assert.equal((await crm.getQuotation(f.quote.id)).snapshot.participants.participants.length,3)
 assert.equal((await orders.get(id)).snapshot.participants.participants.length,4)
 await finance.open(id,{dueDates:[null,null]})
 await assert.rejects(orders.reviewAmendment(id),status(409))
})
