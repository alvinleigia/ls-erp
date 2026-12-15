/* eslint-disable @typescript-eslint/no-require-imports */
const {materializeRules}=require('./helpers/resource-policy-data.cjs')
const {fixtureUser,fixtureRole,fixtureProfile,resetFixtureRoles}=require("./helpers/access-fixtures.cjs")
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{Pool}=require('pg'),{PrismaClient}=require('@prisma/client')
const {TenantPgAdapter}=require('../lib/tenant-pg-adapter.ts'),{createApplicationCrmService}=require('../application/crm/service.ts'),{applicationSalesOrders}=require('../application/sales-orders/service.ts'),{emptyQuotationContent}=require('../modules/sales-documents/quotation-validation.ts')
require('../lib/logger.ts').logger.info=()=>{}
const url=new URL(process.env.CRM_TEST_DATABASE_URL||'http://invalid')
if(!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!='/ls_salon_crm_test')throw Error('Use the isolated local test database.')
const tenant='orders_'+randomUUID(),otherTenant='orders_'+randomUUID(),pools=[],clients=[]
function client(tenantId,root=false){const u=new URL(url);if(!root){u.username='crm_test_runtime';u.password=''}const pool=new Pool({connectionString:u.toString(),max:6});pools.push(pool);const db=new PrismaClient({adapter:new TenantPgAdapter(pool,{tenantId,bypass:root})});clients.push(db);return db}
const root=client(undefined,true),db=client(tenant),dbB=client(otherTenant),unscoped=client(undefined)
const identity=user=>({tenantId:user.tenantId,userId:user.id}),status=code=>e=>e.status===code
let manager,staff,other,foreign,orders,crm,deal,contact
const content=(extra={})=>({...structuredClone(emptyQuotationContent),title:'Annual maintenance',supplierName:'Shared Industries',currency:'INR',lines:[{description:'Support hours',quantity:'3',unit:'hour',rate:'100.125'}],...extra})
const quote=()=>crm.saveQuotation(deal.id,{content:content()})
before(async()=>{
 await root.tenant.createMany({data:[{id:tenant,slug:tenant,name:'Generic orders'},{id:otherTenant,slug:otherTenant,name:'Other'}]})
 const user=(tenantId,role)=>fixtureUser(root,{data:{tenantId,role,name:role,email:randomUUID()+'@example.test'}})
 manager=await user(tenant,'MANAGER');staff=await user(tenant,'STAFF');other=await user(tenant,'STAFF');foreign=await user(otherTenant,'ADMIN')
 await root.tenantModule.createMany({data:[tenant,otherTenant].flatMap(tenantId=>['crm','salesDocuments','salesOrders','receivables','paymentPlans'].map(key=>({tenantId,key,allowed:true,enabled:true})))})
 orders=applicationSalesOrders(db,identity(manager));crm=createApplicationCrmService(db,identity(manager))
 contact=await root.crmContact.create({data:{tenantId:tenant,name:'Original customer',email:'original@example.test',ownerUserId:staff.id}})
 const pipeline=await root.crmPipeline.create({data:{tenantId:tenant,name:'Sales'}}),stage=await root.crmStage.create({data:{tenantId:tenant,pipelineId:pipeline.id,name:'Qualified',position:0,kind:'OPEN',probability:10,color:'#123456'}})
 deal=await crm.createOpportunity({title:'Service contract',contactId:contact.id,assignedUserId:staff.id,pipelineId:pipeline.id,stageId:stage.id,amount:'300.375',currency:'INR',expectedCloseOn:'2027-01-01'})
})
after(async()=>{await Promise.all(clients.map(c=>c.$disconnect()));await Promise.all(pools.map(p=>p.end()))})


const {applicationReceivables}=require('../application/receivables/service.ts')
const svc=()=>applicationReceivables(db,identity(manager))
async function fresh(extra={}){const q=await crm.saveQuotation(deal.id,{content:content(extra)});const o=await orders.create({quotationId:q.id,revision:1});await orders.transition(o.id,{action:'confirm',version:1});return o.id}
async function opened(extra={},dates){const id=await fresh(extra),plan=(await svc().get(id)).plan;await svc().open(id,{dueDates:dates||plan.lines.map(()=>null)});return id}
const pay=(extra={})=>({requestKey:randomUUID(),version:1,amount:'50.12',receivedOn:'2026-01-01',method:'BANK_TRANSFER',reference:randomUUID(),note:'',...extra})
const reverse=(extra={})=>({requestKey:randomUUID(),version:2,kind:'CORRECTION',reason:'Mistaken entry',effectiveOn:'2026-01-02',reference:'',...extra})

const collection=(id,extra={})=>({collectionOrderId:id,contactId:contact.id,opportunityId:deal.id,title:'Collection call',type:'CALL',callDirection:'OUTBOUND',assignedUserId:staff.id,dueOn:'2026-01-02',...extra})
test('collection work reuses activity assignment, notes, outcomes and inherited follow-ups without changing balances',async()=>{
 const id=await opened(),before=await svc().get(id),task=await crm.createWork(collection(id))
 assert.equal(task.collectionOrderId,id);assert.equal(task.assignedUserId,staff.id)
 assert.equal((await crm.listWork({collectionOrderId:id,scope:'visible'})).total,1)
 const own=createApplicationCrmService(db,identity(staff));await own.addWorkNote(task.id,{message:'Customer requested a call tomorrow.'})
 const followUp={title:'Next collection call',type:'CALL',callDirection:'OUTBOUND',assignedUserId:staff.id,dueOn:'2026-01-03'}
 await own.completeWork(task.id,{version:1,outcome:'CONNECTED',summary:'Customer confirmed the next step.',occurredAt:'2026-01-02T10:00:00Z',followUp})
 const pending=await crm.listWork({collectionOrderId:id,scope:'visible'});assert.equal(pending.total,1);assert.equal(pending.items[0].collectionOrderId,id);assert.equal(pending.items[0].followUpOfId,task.id)
 assert.equal((await crm.listWork({collectionOrderId:id,scope:'visible',state:'all',pageSize:1})).total,2)
 assert((await own.listWorkHistory(task.id,{})).items.some(e=>e.event==='crm.work.note.added'))
 const after=await svc().get(id);assert.equal(String(after.outstanding),String(before.outstanding));assert.equal(after.account.version,before.account.version)
 await assert.rejects(own.completeWork(task.id,{version:1,outcome:'CONNECTED',summary:'Again',occurredAt:'2026-01-02T10:00:00Z'}),status(409))
})
test('collection creation rejects unopened, foreign, out-of-scope, mismatched, settled and cancelled receivables',async()=>{
 const unopened=await fresh();await assert.rejects(crm.createWork(collection(unopened)),status(404))
 const id=await opened();await assert.rejects(createApplicationCrmService(dbB,identity(foreign)).createWork(collection(id,{assignedUserId:foreign.id})),status(404))
 await assert.rejects(createApplicationCrmService(db,identity(other)).createWork(collection(id,{assignedUserId:other.id})),status(404))
 await assert.rejects(crm.createWork(collection(id,{opportunityId:''})),status(400))
 await assert.rejects(crm.createWork(collection(id,{assignedUserId:foreign.id})),status(400))
 await svc().record(id,pay({amount:'300.38'}));assert.equal((await crm.getCollectionContext(id)).canCreate,false);await assert.rejects(crm.createWork(collection(id)),status(409))
 const cancelled=await opened();await orders.transition(cancelled,{action:'cancel',version:2,reason:'Cancelled QA'});await assert.rejects(crm.createWork(collection(cancelled)),status(409))
})
test('collection access is fresh; activity assignees do not gain financial access; revoked links do not prevent closing work',async()=>{
 const id=await opened(),task=await crm.createWork(collection(id,{assignedUserId:other.id})),assigned=createApplicationCrmService(db,identity(other))
 assert.equal((await assigned.getWork(task.id)).id,task.id);await assert.rejects(applicationReceivables(db,identity(other)).get(id),status(404))
 await assert.rejects(assigned.listWork({collectionOrderId:id,scope:'visible'}),status(404))
 const role=await fixtureProfile(root,{data:{tenantId:tenant,name:'Follow-up test',nameKey:randomUUID(),permissions:['activities.read','activities.create','activities.edit','salesOrders.read','receivables.read']}})
 await fixtureRole(root,{data:{tenantId:tenant,userId:manager.id,roleId:role.id}})
 try{
  await assert.rejects(crm.createWork(collection(id)),status(403)) // assignment needs assign permission
  await crm.createWork(collection(id,{assignedUserId:manager.id}))
  await root.tenantAccessRole.update({where:{tenantId_id:{tenantId:tenant,id:role.id}},data:{permissions:['activities.read','activities.create','activities.edit']}})
  await assert.rejects(crm.getCollectionContext(id),status(403));await assert.rejects(crm.createWork(collection(id,{assignedUserId:manager.id})),status(403))
 }finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:manager.id}})}
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:false}})
 try{
  await assert.rejects(crm.getCollectionContext(id),status(403));await assert.rejects(crm.createWork(collection(id)),status(403))
  await assigned.completeWork(task.id,{version:1,outcome:'NO_ANSWER',summary:'No answer; manager will review.',occurredAt:'2026-01-02T10:00:00Z'})
 }finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:true}})}
 assert.equal((await crm.getWork(task.id)).status,'COMPLETED')
})
test('collection links are tenant-safe and immutable; audit failure rolls back the activity and its events',async()=>{
 const id=await opened(),task=await crm.createWork(collection(id)),otherId=await opened()
 for(const collectionOrderId of [otherId,null])await assert.rejects(root.crmTask.update({where:{tenantId_id:{tenantId:tenant,id:task.id}},data:{collectionOrderId}}))
 assert.equal((await dbB.crmTask.findMany({where:{tenantId:tenant,collectionOrderId:id}})).length,0)
 assert.equal((await unscoped.crmTask.findMany({where:{collectionOrderId:id}})).length,0)
 const broken=new Proxy(db,{get(target,key){if(key==='$transaction')return (fn,options)=>target.$transaction(tx=>fn(new Proxy(tx,{get(t,k){if(k==='auditLog')return new Proxy(t.auditLog,{get(a,m){return m==='createMany'?async()=>{throw Error('Audit unavailable')}:a[m]}});return t[k]}})),options);return target[key]}})
 const before=await root.crmTask.count({where:{tenantId:tenant,collectionOrderId:otherId}})
 await assert.rejects(createApplicationCrmService(broken,identity(manager)).createWork(collection(otherId)),/Audit unavailable/)
 assert.equal(await root.crmTask.count({where:{tenantId:tenant,collectionOrderId:otherId}}),before)
 const event=await root.auditLog.findFirst({where:{tenantId:tenant,entityId:task.id,event:'crm.work.created'}});assert.equal(event.after.collectionOrderId,id)
})

test('frozen instalments and extra charges reconcile; partial payments allocate due dates before unscheduled',async()=>{
 const id=await opened({instalments:[{label:'First',percent:'50',days:0,note:''},{label:'Final',percent:'50',days:10,note:''}],charges:[{label:'Delivery',kind:'FIXED',value:'20',basis:'BASE',included:false,due:'',group:''}]},[null,'2025-01-01','2025-02-01'])
 let state=await svc().get(id);assert.equal(String(state.account.total),'320.38');assert.equal(String(state.overdue),'170.19')
 const row=await svc().record(id,pay({amount:'160'}));state=await svc().get(id)
 assert.deepEqual(state.lines.map(l=>String(l.paid)),['0','150.19','9.81']);assert.equal(String(state.outstanding),'160.38');assert.equal(String(state.overdue),'10.19')
 assert.equal(row.status,'POSTED');assert.equal(state.account.version,2)
 await assert.rejects(svc().open(id,{dueDates:[null,null,null]}),status(409))
})
test('pending charges allow known collections; draft orders and malformed schedules are denied',async()=>{
 const id=await fresh({charges:[{label:'TBD',kind:'TBD',value:'0',basis:'BASE',included:false,due:'',group:''}]})
 assert.equal((await svc().get(id)).plan.blocked,null);await svc().open(id,{dueDates:[null]});assert.equal((await svc().get(id)).plan.pending[0].label,'TBD')
 const q=await quote(),draft=await orders.create({quotationId:q.id,revision:1});await assert.rejects(svc().open(draft.id,{dueDates:[null]}),status(409))
 const confirmed=await fresh();await assert.rejects(svc().open(confirmed,{dueDates:[null,null]}),status(400))
})

test('specific instalment and PLC allocations preserve totals, retries, refund and financial scope',async()=>{
 const id=await opened({instalments:[{label:'Booking',percent:'50',days:0,note:''},{label:'Final',percent:'50',days:10,note:''}],charges:[{label:'PLC',kind:'FIXED',value:'20',basis:'BASE',included:false,due:'',group:''}]})
 const state=await svc().get(id),plc=state.lines.find(l=>l.label==='PLC'),final=state.lines.find(l=>l.label==='Final'),input=pay({amount:'30',bankName:'Example Bank',transferType:'NEFT',allocations:[{lineId:plc.id,amount:'20'},{lineId:final.id,amount:'10'}]})
 const saved=await svc().record(id,input);assert.equal(saved.bankName,'Example Bank');assert.equal(saved.transferType,'NEFT')
 assert.equal((await svc().record(id,input)).id,saved.id)
 const after=await svc().get(id);assert.deepEqual(after.lines.map(l=>String(l.paid)),['0','10','20']);assert.equal(String(after.outstanding),'290.38')
 await assert.rejects(svc().record(id,{...input,allocations:[{lineId:final.id,amount:'30'}]}),status(409))
 await assert.rejects(svc().record(id,{...input,bankName:'Changed Bank'}),status(409))
 await assert.rejects(root.orderReceipt.update({where:{tenantId_id:{tenantId:tenant,id:saved.id}},data:{bankName:'Changed'}}),/immutable/)
 await svc().reverse(id,saved.id,reverse({kind:'REFUND',reference:'QA-refund',version:2}))
 assert.equal(String((await svc().get(id)).outstanding),'320.38')
})

test('selected allocation validation rejects wrong orders, duplicates, excess, zero, precision and mismatched totals atomically',async()=>{
 const id=await opened(),otherId=await opened(),line=(await svc().get(id)).lines[0],otherLine=(await svc().get(otherId)).lines[0]
 for(const allocations of [[{lineId:otherLine.id,amount:'10'}],[{lineId:line.id,amount:'10'},{lineId:line.id,amount:'10'}],[{lineId:line.id,amount:'0'}],[{lineId:line.id,amount:'1000'}],[{lineId:line.id,amount:'10.001'}],[{lineId:line.id,amount:'9'}]])await assert.rejects(svc().record(id,pay({amount:'10',allocations})),e=>[400,409].includes(e.status))
 await assert.rejects(async()=>svc().record(id,pay({transferType:'NEFT',method:'CASH'})))
 assert.equal((await svc().get(id)).total,0);assert.equal((await svc().get(id)).account.version,1)
})
test('duplicate requests are idempotent; altered payload, duplicate reference, precision and overpayment rejected',async()=>{
 const id=await opened(),input=pay(),rows=await Promise.all([svc().record(id,input),svc().record(id,input)])
 assert.equal(rows[0].id,rows[1].id);assert.equal(await root.orderReceipt.count({where:{tenantId:tenant,orderId:id}}),1)
 await assert.rejects(svc().record(id,{...input,amount:'1'}),status(409))
 for(const amount of ['0','0.001','999'])await assert.rejects(svc().record(id,pay({version:2,amount})),e=>[400,409].includes(e.status))
 await assert.rejects(svc().record(id,pay({version:2,receivedOn:'2099-01-01'})),status(400))
 const otherId=await opened();await assert.rejects(svc().record(otherId,pay({reference:input.reference.toUpperCase()})),status(409))
 await assert.rejects(svc().record(id,pay()),status(409))
})
test('corrections and full refunds retain immutable originals and resolve cancellation even with module disabled',async()=>{
 const id=await opened(),payment=await svc().record(id,pay()),rev=reverse()
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:false}})
 try{await assert.rejects(orders.transition(id,{action:'cancel',version:2,reason:'Test'}),status(409));await assert.rejects(svc().get(id),status(403))}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:true}})}
 const corrected=await svc().reverse(id,payment.id,rev);assert.deepEqual(await svc().reverse(id,payment.id,rev),corrected)
 const replacement=await svc().record(id,pay({version:3,reference:payment.reference}))
 await assert.rejects(svc().reverse(id,replacement.id,reverse({version:4,effectiveOn:'2025-12-31'})),status(400))
 await svc().reverse(id,replacement.id,reverse({version:4,kind:'REFUND',reference:'external-refund'}))
 const state=await svc().get(id);assert.equal(String(state.paid),'0');assert.equal(state.items.length,2);assert(state.items.every(p=>p.status==='REVERSED'&&p.reversal))
 await orders.transition(id,{action:'cancel',version:2,reason:'Refund complete'});assert.equal(String((await svc().get(id)).outstanding),'0')
 await assert.rejects(svc().record(id,pay({version:5})),status(409))
 await assert.rejects(root.orderReceipt.update({where:{tenantId_id:{tenantId:tenant,id:payment.id}},data:{amount:'1'}}))
 await assert.rejects(root.orderReceiptReversal.delete({where:{tenantId_paymentId:{tenantId:tenant,paymentId:payment.id}}}))
})
test('concurrent payments and cancellation cannot leave a paid cancelled order',async()=>{
 const id=await opened(),results=await Promise.allSettled([svc().record(id,pay()),orders.transition(id,{action:'cancel',version:2,reason:'Concurrent cancellation'})])
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
 const state=await svc().get(id);if(state.status==='CANCELLED')assert.equal(String(state.paid),'0');else assert.equal(state.status,'CONFIRMED')
 const second=await opened(),payments=await Promise.allSettled([svc().record(second,pay({amount:'200'})),svc().record(second,pay({amount:'200'}))]);assert.equal(payments.filter(r=>r.status==='fulfilled').length,1)
})
test('fresh role, user, scope, module dependency and forced RLS checks protect financial records',async()=>{
 const id=await opened();await svc().record(id,pay())
 await assert.rejects(applicationReceivables(dbB,identity(foreign)).get(id),status(404))
 await assert.rejects(applicationReceivables(db,identity(other)).get(id),status(404))
 await assert.rejects(applicationReceivables(db,identity(staff)).record(id,pay({version:2})),status(403))
 for(const model of ['orderReceivable','orderReceivableLine','orderReceipt','orderReceiptAllocation','orderReceiptReversal']){assert.equal((await unscoped[model].findMany()).length,0);assert.equal((await dbB[model].findMany({where:{tenantId:tenant}})).length,0)}
 const role=await fixtureProfile(root,{data:{tenantId:tenant,name:'Balance only',nameKey:randomUUID(),permissions:['salesOrders.read','receivables.read']}})
 await fixtureRole(root,{data:{tenantId:tenant,userId:manager.id,roleId:role.id}})
 try{const view=await svc().get(id);assert.equal(view.canRecord,false);assert.equal(view.items.length,0);await assert.rejects(svc().record(id,pay({version:2})),status(403));await root.tenantUserAccess.update({where:{tenantId_userId:{tenantId:tenant,userId:manager.id}},data:{rules:materializeRules('MANAGER','OWN')}});await assert.rejects(svc().get(id),status(404))}finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:manager.id}})}
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'salesOrders'}},data:{enabled:false}});try{await assert.rejects(svc().get(id),status(403))}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'salesOrders'}},data:{enabled:true}})}
})

test('broad financial permissions cannot bypass a narrower source order read policy',async()=>{
 const id=await opened()
 await root.tenantUserAccess.update({where:{tenantId_userId:{tenantId:tenant,userId:manager.id}},data:{rules:{...materializeRules('MANAGER','ALL'),'salesOrders.read':'OWN'}}})
 try{
  await assert.rejects(svc().get(id),status(404))
  await assert.rejects(svc().record(id,pay()),status(404))
  assert.equal(await root.orderReceipt.count({where:{tenantId:tenant,orderId:id}}),0)
 }finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:manager.id}})}
})
test('deferred database checks reject unreconciled receipts and cross-order allocations',async()=>{
 const id=await opened(),data={tenantId:tenant,orderId:id,requestKey:randomUUID(),amount:'10',receivedOn:new Date('2026-01-01'),method:'CASH',createdBy:manager.id,actorName:'Manager'}
 await assert.rejects(root.orderReceipt.create({data}));assert.equal(await root.orderReceipt.count({where:{tenantId:tenant,orderId:id}}),0)
 const otherId=await opened(),line=await root.orderReceivableLine.findFirst({where:{tenantId:tenant,orderId:otherId}})
 await assert.rejects(root.$transaction(async tx=>{const p=await tx.orderReceipt.create({data});await tx.orderReceiptAllocation.create({data:{tenantId:tenant,orderId:id,paymentId:p.id,lineId:line.id,amount:'10'}})}))
})
test('audit failure rolls back opening, payment and reversal with all balances intact',async()=>{
 const broken=new Proxy(db,{get(target,key){if(key==='$transaction')return (fn,options)=>target.$transaction(tx=>fn(new Proxy(tx,{get(t,k){if(k==='auditLog')return new Proxy(t.auditLog,{get(a,m){return m==='createMany'?async()=>{throw Error('Audit unavailable')}:a[m]}});return t[k]}})),options);return target[key]}}),service=applicationReceivables(broken,identity(manager))
 const id=await fresh();await assert.rejects(service.open(id,{dueDates:[null]}),/Audit unavailable/);assert.equal((await svc().get(id)).account,null)
 await svc().open(id,{dueDates:[null]});await assert.rejects(service.record(id,pay()),/Audit unavailable/);assert.equal(String((await svc().get(id)).paid),'0')
 const p=await svc().record(id,pay());await assert.rejects(service.reverse(id,p.id,reverse()),/Audit unavailable/);const view=await svc().get(id);assert.equal(view.items[0].status,'POSTED');assert.equal(view.account.version,2)
})
test('currency precision follows zero and three decimal currencies; zero-rounded instalments are omitted',async()=>{
 const jpy=await opened({currency:'JPY',lines:[{description:'Service',quantity:'1',unit:'contract',rate:'1'}],instalments:[{label:'Small',percent:'1',days:0,note:''},{label:'Remainder',percent:'99',days:1,note:''}]})
 assert.equal((await svc().get(jpy)).lines.length,1);await assert.rejects(svc().record(jpy,pay({amount:'0.1'})),status(400))
 await svc().record(jpy,pay({amount:'1'}));assert.equal(String((await svc().get(jpy)).outstanding),'0')
 const kwd=await opened({currency:'KWD'});await svc().record(kwd,pay({amount:'0.001'}));assert.equal(String((await svc().get(kwd)).outstanding),'300.374')
 await assert.rejects(svc().record(kwd,pay({version:2,amount:'0.0001'})),status(400))
})
test('overdue excludes today and undated balances using the tenant business date',async()=>{
 const settings=await root.appSetting.create({data:{tenantId:tenant,timeZone:'Pacific/Kiritimati'}})
 try{
  const id=await fresh(),view=await svc().get(id),parts=new Intl.DateTimeFormat('en-US',{timeZone:'Pacific/Kiritimati',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),value=k=>parts.find(p=>p.type===k).value
  assert.equal(view.today,`${value('year')}-${value('month')}-${value('day')}`)
  await svc().open(id,{dueDates:[view.today]});assert.equal(String((await svc().get(id)).overdue),'0')
  const undated=await opened();assert.equal(String((await svc().get(undated)).overdue),'0')
 }finally{await root.appSetting.delete({where:{id:settings.id}})}
})
test('overview ageing reconciles at every boundary, keeps currencies separate and excludes cancelled/unopened orders',async()=>{
 const title='Ageing '+randomUUID(),id=await fresh({title,lines:[{description:'Service',quantity:'1',unit:'contract',rate:'100'}],instalments:Array.from({length:10},(_,i)=>({label:`Part ${i}`,percent:'10',days:i,note:''}))})
 const today=(await svc().get(id)).today,day=n=>new Date(Date.parse(today+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
 await svc().open(id,{dueDates:[0,-1,-30,-31,-60,-61,-90,-91,1,null].map(n=>n===null?null:day(n))})
 await svc().record(id,pay({amount:'5'}))
 const jpy=await opened({title:title+' yen',currency:'JPY',lines:[{description:'Service',quantity:'1',unit:'each',rate:'20'}]})
 const cancelled=await opened({title:title+' cancelled'});await orders.transition(cancelled,{action:'cancel',version:2,reason:'Exclude from overview'})
 await fresh({title:title+' unopened'})
 const result=await svc().list({q:title,pageSize:1});assert.equal(result.total,2);assert.equal(result.items.length,1);assert.equal(result.totalPages,2);assert.deepEqual(result.currencies.includes('JPY'),true)
 const inr=result.summaries.find(s=>s.currency==='INR');assert.deepEqual([inr.total,inr.paid,inr.outstanding,inr.overdue,inr.current,inr.unscheduled,inr.days1to30,inr.days31to60,inr.days61to90,inr.days91plus],['100','5','95','65','20','10','20','20','20','5'])
 assert.equal(result.summaries.find(s=>s.currency==='JPY').outstanding,'20')
 const second=await svc().list({q:title,page:2,pageSize:1});assert.equal(second.items[0].orderId,jpy);assert.deepEqual(second.summaries,result.summaries)
 assert.equal((await svc().list({q:title,page:3,pageSize:1})).items.length,0)
 assert.equal((await svc().list({q:title,status:'OVERDUE'})).total,1)
 assert.equal((await svc().list({q:title,currency:' jpy '})).items[0].orderId,jpy)
 await svc().reverse(id,(await svc().get(id)).items[0].id,reverse());assert.equal((await svc().list({q:title,currency:'INR'})).summaries[0].days91plus,'10')
})
test('overview uses numeric sorting, literal searches, settled filters and fresh balances after reversals',async()=>{
 const title='List %_'+randomUUID(),small=await opened({title:title+' small',lines:[{description:'Service',quantity:'1',unit:'each',rate:'9'}]}),large=await opened({title:title+' large',lines:[{description:'Service',quantity:'1',unit:'each',rate:'100'}]})
 assert.deepEqual((await svc().list({q:title,sort:'outstanding',order:'desc'})).items.map(i=>i.orderId),[large,small])
 assert.deepEqual((await svc().list({q:title,sort:'outstanding',order:'asc'})).items.map(i=>i.orderId),[small,large])
 const receipt=await svc().record(small,pay({amount:'9'}));assert.equal((await svc().list({q:title})).total,1)
 const settled=await svc().list({q:title,status:'SETTLED'});assert.equal(settled.total,1);assert.equal(settled.items[0].outstanding,'0');assert.equal(settled.items[0].nextDue,null)
 assert.equal((await svc().list({q:title,status:'ALL'})).total,2)
 assert.equal((await svc().list({q:"' OR true --"})).total,0)
 assert.equal((await svc().list({q:'List %_',status:'ALL'})).total,2)
 await svc().reverse(small,receipt.id,reverse());assert.equal((await svc().list({q:title})).total,2)
})
test('overview counts, currency options and summaries enforce own/team scope and current permissions',async()=>{
 const id=await opened({title:'Scoped overview '+randomUUID()}),search={q:id}
 assert.equal((await applicationReceivables(dbB,identity(foreign)).list(search)).total,0)
 assert.deepEqual((await applicationReceivables(db,identity(other)).list(search)).summaries,[])
 assert.deepEqual((await applicationReceivables(db,identity(other)).list(search)).currencies,[])
 assert.equal((await applicationReceivables(db,identity(staff)).list(search)).total,1)
 const role=await fixtureProfile(root,{data:{tenantId:tenant,name:'Scoped balances',nameKey:randomUUID(),permissions:['salesOrders.read','receivables.read'],salesRecordScope:'OWN'}})
 await fixtureRole(root,{data:{tenantId:tenant,userId:manager.id,roleId:role.id}})
 const team=await root.businessTeam.create({data:{tenantId:tenant,name:'Payments team',nameKey:'payments team'}})
 try{
  assert.equal((await svc().list(search)).total,0)
  await root.tenantUserAccess.update({where:{tenantId_userId:{tenantId:tenant,userId:manager.id}},data:{rules:materializeRules('MANAGER','MANAGED_TEAMS')}})
  await root.businessTeamMember.create({data:{tenantId:tenant,teamId:team.id,userId:manager.id,isManager:true}})
  await root.crmOpportunity.update({where:{tenantId_id:{tenantId:tenant,id:deal.id}},data:{salesTeamId:team.id}})
  assert.equal((await svc().list(search)).total,1)
  await root.businessTeamMember.update({where:{tenantId_teamId_userId:{tenantId:tenant,teamId:team.id,userId:manager.id}},data:{isManager:false}})
  assert.equal((await svc().list(search)).total,0)
  await root.tenantAccessRole.update({where:{tenantId_id:{tenantId:tenant,id:role.id}},data:{permissions:['salesOrders.read']}})
  await assert.rejects(svc().list(search),status(403))
 }finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:manager.id}});await root.crmOpportunity.update({where:{tenantId_id:{tenantId:tenant,id:deal.id}},data:{salesTeamId:null}})}
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:false}})
 try{await assert.rejects(svc().list(search),status(403))}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:true}})}
})

const pendingCharge=(label='Unconfirmed maintenance')=>({label,kind:'TBD',value:'0',basis:'BASE',included:false,due:'Subject to customer agreement',group:''})
const confirmation=(extra={})=>({requestKey:randomUUID(),version:1,sourceKey:'charge:0',amount:'25.50',dueOn:null,reason:'Customer agreed the final maintenance fee',...extra})
test('known payments proceed while pending; confirmation appends only the extra and preserves snapshots, instalments and receipts',async()=>{
 const id=await opened({charges:[pendingCharge()]}),before=await root.salesOrder.findUnique({where:{tenantId_id:{tenantId:tenant,id}}}),initial=await svc().get(id)
 const payment=await svc().record(id,pay()),paid=await svc().get(id)
 const input=confirmation({version:2,dueOn:'2026-02-01'}),saved=await svc().confirmCharge(id,input),after=await svc().get(id)
 assert.equal(saved.label,'Unconfirmed maintenance');assert.equal(String(after.account.total),'325.88');assert.equal(String(after.paid),'50.12');assert.equal(String(after.outstanding),'275.76');assert.equal(after.account.version,3)
 assert.deepEqual(after.lines.slice(0,initial.lines.length),paid.lines);assert.equal(after.lines.at(-1).id,saved.lineId)
 assert.equal(after.chargeConfirmations.length,1);assert.equal(after.canConfirmCharge,true)
 assert.deepEqual((await root.salesOrder.findUnique({where:{tenantId_id:{tenantId:tenant,id}}})).snapshot,before.snapshot)
 assert.deepEqual(await root.orderReceipt.findUnique({where:{tenantId_id:{tenantId:tenant,id:payment.id}}}),payment)
 assert.equal((await svc().confirmCharge(id,input)).id,saved.id)
 await assert.rejects(svc().confirmCharge(id,{...input,reason:'Changed'}),status(409))
 await assert.rejects(svc().confirmCharge(id,confirmation({version:3})),status(409))
 await svc().open(id,{dueDates:[null]}) // initial open retry still works after an addition
 const audit=await root.auditLog.findFirst({where:{tenantId:tenant,entityId:id,event:'receivable.charge.confirmed'}})
 assert.equal(audit.after.amount,'25.5');assert.equal(audit.after.previousTotal,'300.38')
 const remaining=await svc().record(id,pay({version:3,amount:'275.76'}));assert.equal(String((await svc().get(id)).outstanding),'0')
 await svc().reverse(id,remaining.id,reverse({version:4}));assert.equal(String((await svc().get(id)).outstanding),'275.76')
 await assert.rejects(root.orderReceivableCharge.update({where:{tenantId_id:{tenantId:tenant,id:saved.id}},data:{amount:'1'}}),/Financial records/)
 await assert.rejects(root.orderReceivableCharge.delete({where:{tenantId_id:{tenantId:tenant,id:saved.id}}}),/Financial records/)
})
test('zero is explicit no-charge confirmation; duplicate labels retain separate source identities',async()=>{
 const id=await opened({charges:[pendingCharge('Maintenance'),pendingCharge('Maintenance')]}),state=await svc().get(id)
 const zero=await svc().confirmCharge(id,confirmation({amount:'0'}));assert.equal(zero.lineId,null)
 let after=await svc().get(id);assert.equal(after.lines.length,state.lines.length);assert.equal(String(after.account.total),String(state.account.total));assert.equal(after.account.version,2)
 await svc().confirmCharge(id,confirmation({version:2,sourceKey:'charge:1',amount:'10'}));after=await svc().get(id)
 assert.equal(after.chargeConfirmations.length,2);assert.equal(after.lines.length,state.lines.length+1);assert.equal(String(after.account.total),'310.38')
})
test('concurrent confirmation retries and payment writes cannot double-charge or silently use a stale balance',async()=>{
 const id=await opened({charges:[pendingCharge()]}),input=confirmation(),rows=await Promise.all([svc().confirmCharge(id,input),svc().confirmCharge(id,input)])
 assert.equal(rows[0].id,rows[1].id);assert.equal((await svc().get(id)).chargeConfirmations.length,1)
 const second=await opened({charges:[pendingCharge()]}),results=await Promise.allSettled([svc().confirmCharge(second,confirmation()),svc().record(second,pay())])
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected'&&r.reason.status===409).length,1)
})
test('charge confirmation rejects unopened/cancelled, invalid sources, precision, foreign tenants, revoked actions and module activation',async()=>{
 const unopened=await fresh({charges:[pendingCharge()]});await assert.rejects(svc().confirmCharge(unopened,confirmation()),status(409))
 const id=await opened({charges:[pendingCharge()]})
 for(const input of [confirmation({amount:'-1'}),confirmation({amount:'1.001'}),confirmation({reason:''}),confirmation({sourceKey:'charge:1'}),confirmation({version:99})])await assert.rejects(async()=>svc().confirmCharge(id,input))
 await assert.rejects(applicationReceivables(dbB,identity(foreign)).confirmCharge(id,confirmation()),status(404))
 await assert.rejects(applicationReceivables(db,identity(other)).confirmCharge(id,confirmation()),status(403))
 assert.equal(await dbB.orderReceivableCharge.count({where:{tenantId:tenant,orderId:id}}),0)
 assert.equal(await unscoped.orderReceivableCharge.count({where:{orderId:id}}),0)
 const role=await fixtureProfile(root,{data:{tenantId:tenant,name:'Read balances',nameKey:randomUUID(),permissions:['salesOrders.read','receivables.read'],salesRecordScope:'ALL'}})
 await fixtureRole(root,{data:{tenantId:tenant,userId:manager.id,roleId:role.id}})
 try{assert.equal((await svc().get(id)).canConfirmCharge,false);await assert.rejects(svc().confirmCharge(id,confirmation()),status(403))}finally{await resetFixtureRoles(root,{where:{tenantId:tenant,userId:manager.id}})}
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:false}})
 try{await assert.rejects(svc().confirmCharge(id,confirmation()),status(403))}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'receivables'}},data:{enabled:true}})}
 assert.equal((await svc().get(id)).chargeConfirmations.length,0)
 await orders.transition(id,{action:'cancel',version:2,reason:'No longer required'});await assert.rejects(svc().confirmCharge(id,confirmation()),status(409))
})
test('native charge guards reject arbitrary total changes, wrong source/line and unbalanced additions',async()=>{
 const id=await opened({charges:[pendingCharge()]}),state=await svc().get(id)
 await assert.rejects(root.orderReceivable.update({where:{tenantId_orderId:{tenantId:tenant,orderId:id}},data:{total:'400',version:{increment:1}}}),/immutable/)
 const data={tenantId:tenant,orderId:id,sourceKey:'charge:0',label:'Unconfirmed maintenance',accountVersion:2,amount:'0',reason:'Native fixture',requestKey:randomUUID(),createdBy:manager.id,actorName:manager.name}
 await assert.rejects(root.orderReceivableCharge.create({data:{...data,sourceKey:'charge:9'}}),/unpriced saved extra/)
 await assert.rejects(root.orderReceivableCharge.create({data:{...data,label:'Forged label'}}),/unpriced saved extra/)
 await assert.rejects(root.orderReceivableCharge.create({data}),/advance the balance version/)
 await assert.rejects(root.orderReceivableCharge.create({data:{...data,amount:state.lines[0].amount,lineId:state.lines[0].id}}),/new schedule line/)
 assert.equal((await svc().get(id)).chargeConfirmations.length,0)
})

test('unconfirmed extras remain in collection overview after known balance is paid and never appear settled prematurely',async()=>{
 const id=await opened({charges:[pendingCharge()]}),initial=await svc().get(id)
 await svc().record(id,pay({amount:initial.account.total.toString()}))
 const current=await svc().list({q:id});assert.equal(current.total,1);assert.equal(current.items[0].outstanding,'0');assert.equal(current.items[0].pendingCharges,true)
 assert.equal((await svc().list({q:id,status:'SETTLED'})).total,0);assert.equal((await svc().list({q:id,status:'PENDING'})).total,1)
 assert.equal((await applicationReceivables(dbB,identity(foreign)).list({q:id,status:'PENDING'})).total,0)
 await svc().confirmCharge(id,confirmation({version:2,amount:'0'}))
 assert.equal((await svc().list({q:id})).total,0);assert.equal((await svc().list({q:id,status:'PENDING'})).total,0);assert.equal((await svc().list({q:id,status:'SETTLED'})).total,1)
})

test('charge confirmation rolls back the amount, line and version if its audit cannot be saved',async()=>{
 const id=await opened({charges:[pendingCharge()]})
 const broken=new Proxy(db,{get(target,key){if(key==='$transaction')return(fn,options)=>target.$transaction(tx=>fn(new Proxy(tx,{get(t,k){if(k==='auditLog')return new Proxy(t.auditLog,{get(a,m){return m==='createMany'?async()=>{throw Error('Audit unavailable')}:a[m]}});return t[k]}})),options);return target[key]}})
 await assert.rejects(applicationReceivables(broken,identity(manager)).confirmCharge(id,confirmation()),/Audit unavailable/)
 const state=await svc().get(id);assert.equal(state.chargeConfirmations.length,0);assert.equal(state.lines.length,1);assert.equal(state.account.version,1);assert.equal(String(state.account.total),'300.38')
})

test('frozen categories isolate automatic payments, support mixed splits and keep order and report balances reconciled',async()=>{
 const id=await fresh({instalments:[{label:'Booking',percent:'50',days:0,note:''},{label:'Final',percent:'50',days:10,note:''}],
  charges:[{label:'Filing',kind:'FIXED',value:'20',basis:'BASE',included:false,due:'',group:''},pendingCharge()]})
 const dueDates=['2025-03-01','2025-02-01','2025-01-01'],categories=['CONSIDERATION','CONSIDERATION','STATUTORY']
 const service=svc()
 assert.deepEqual((await service.get(id)).plan.lines.map(l=>l.category),['CONSIDERATION','CONSIDERATION','ADDITIONAL'])
 for(const invalid of [categories.slice(1),['ADDITIONAL','CONSIDERATION','STATUTORY'],['CONSIDERATION','CONSIDERATION','CONSIDERATION']])
  await assert.rejects(service.open(id,{dueDates,categories:invalid}),status(400))
 assert.equal((await service.get(id)).account,null)
 await service.open(id,{dueDates,categories})
 await service.open(id,{dueDates,categories})
 await assert.rejects(service.open(id,{dueDates,categories:['CONSIDERATION','CONSIDERATION','OTHER']}),status(409))
 const input=pay({allocationCategory:'CONSIDERATION',amount:'200'})
 const posted=await service.record(id,input)
 assert.equal((await service.record(id,input)).id,posted.id)
 await assert.rejects(service.record(id,{...input,allocationCategory:'STATUTORY'}),status(409))
 await assert.rejects(service.record(id,pay({version:2,allocationCategory:'STATUTORY',amount:'20.01'})),status(409))
 await assert.rejects(service.record(id,pay({version:2,allocationCategory:'DEPOSIT',amount:'1'})),status(409))
 let state=await service.get(id)
 assert.equal(state.total,1)
 assert.deepEqual(state.lines.map(l=>String(l.paid)),['49.81','150.19','0'])
 const split=pay({version:2,amount:'110.38',allocations:[{lineId:state.lines[0].id,amount:'100.38'},{lineId:state.lines[2].id,amount:'10'}]})
 assert.throws(()=>service.record(id,{...split,allocationCategory:'CONSIDERATION'}),/either a category or specific allocations/)
 const mixed=await service.record(id,split)
 state=await service.get(id)
 assert.deepEqual(state.categoryBalances,[{category:'CONSIDERATION',amount:'300.38',paid:'300.38',outstanding:'0'},{category:'STATUTORY',amount:'20',paid:'10',outstanding:'10'}])
 assert.equal(String(state.outstanding),'10')
 const settled=await service.list({category:'CONSIDERATION',q:id,status:'SETTLED'})
 assert.equal(settled.total,1)
 assert.equal(settled.summaries[0].paid,'300.38')
 assert.equal((await service.list({category:'STATUTORY',q:id})).summaries[0].outstanding,'10')
 assert.equal((await service.list({q:id})).summaries[0].total,'320.38')
 assert.equal((await applicationReceivables(dbB,identity(foreign)).list({category:'STATUTORY',q:id})).total,0)
 await service.reverse(id,mixed.id,reverse({version:3}))
 assert.deepEqual((await service.get(id)).categoryBalances.map(r=>r.outstanding),['100.38','20'])
 const extra=confirmation({version:4,category:'MAINTENANCE',sourceKey:'charge:1'})
 await service.confirmCharge(id,extra)
 await assert.rejects(service.confirmCharge(id,{...extra,category:'OTHER'}),status(409))
 assert.equal((await service.get(id)).lines.at(-1).category,'MAINTENANCE')
})
test('legacy lines remain unclassified and still accept ordinary payments without reclassification',async()=>{
 const id=await fresh()
 await root.$transaction(async tx=>{
  await tx.orderReceivable.create({data:{tenantId:tenant,orderId:id,currency:'INR',total:'300.38',createdBy:manager.id,actorName:'Manager'}})
  await tx.orderReceivableLine.create({data:{tenantId:tenant,orderId:id,position:0,label:'Order consideration',amount:'300.38'}})
 })
 await assert.rejects(svc().record(id,pay({allocationCategory:'CONSIDERATION'})),status(409))
 await svc().record(id,pay())
 const state=await svc().get(id)
 assert.equal(state.lines[0].category,null)
 assert.equal(state.categoryBalances[0].category,'UNCLASSIFIED')
 assert.equal((await svc().list({category:'UNCLASSIFIED',q:id})).summaries[0].outstanding,'250.26')
})

test('four receipts can settle six instalments without consuming earlier extras or changing the accepted sale',async()=>{
 const orderId=await fresh({
  lines:[{description:'Synthetic unit',quantity:'1',unit:'unit',rate:'1911000'}],
  instalments:[10,10,25,25,20,10].map((percent,i)=>({label:'Stage '+i,percent:String(percent),days:i*30,note:''})),
  charges:['95550','19110','40000','270000','35000'].map((value,i)=>({label:'Charge '+i,kind:'FIXED',value,basis:'BASE',included:false,due:'',group:''}))
 })
 const original=()=>root.salesOrder.findUnique({where:{tenantId_id:{tenantId:tenant,id:orderId}}})
 const before=await original(),s=svc()
 await s.open(orderId,{dueDates:[...Array(6).fill('2026-02-10'),...Array(5).fill('2026-01-01')],categories:[...Array(6).fill('CONSIDERATION'),'STATUTORY','STATUTORY','ADDITIONAL','ADDITIONAL','ADDITIONAL']})
 for(const [i,amount] of ['100000','400000','411000','1000000'].entries()){
  await s.record(orderId,pay({version:i+1,amount,allocationCategory:'CONSIDERATION'}))
 }
 const state=await s.get(orderId)
 assert.equal(state.total,4)
 assert.deepEqual(state.categoryBalances.map(row=>row.outstanding),['0','114660','345000'])
 assert.equal(String(state.outstanding),'459660')
 assert.deepEqual(await original(),before)
 await assert.rejects(root.$transaction(async tx=>{
  const receipt=await tx.orderReceipt.create({data:{tenantId:tenant,orderId,allocationCategory:'CONSIDERATION',requestKey:randomUUID(),amount:'10',receivedOn:new Date('2026-01-01'),method:'CASH',createdBy:manager.id,actorName:'Manager'}})
  await tx.orderReceiptAllocation.create({data:{tenantId:tenant,orderId,paymentId:receipt.id,lineId:state.lines[6].id,amount:'10'}})
 }))
 assert.equal((await s.get(orderId)).total,4)
})

const revise=(line,extra={})=>({lineId:line.id,kind:'DUE',version:1,requestKey:randomUUID(),newOn:'2099-02-01',reason:'Approved extension',...extra})
test('rescheduling preserves payments and original terms, updates ageing, demand and future allocation order',async()=>{
 const title=randomUUID(),id=await opened({title,instalments:[{label:'Booking',percent:'50',days:0,note:''},{label:'Final',percent:'50',days:10,note:''}]},['2025-01-01','2025-02-01'])
 const service=svc(),original=async()=>root.orderReceivableLine.findMany({where:{tenantId:tenant,orderId:id},orderBy:{position:'asc'}}),before=await original()
 const receipt=await service.record(id,pay({amount:'50'}))
 const allocations=async()=>root.orderReceiptAllocation.findMany({where:{tenantId:tenant,paymentId:receipt.id}}),saved=await allocations()
 const change=revise(before[0],{version:2})
 const [a,b]=await Promise.all([service.changeDate(id,change),service.changeDate(id,change)])
 assert.equal(a.id,b.id)
 await assert.rejects(service.changeDate(id,{...change,reason:'Other'}),status(409))
 await assert.rejects(service.record(id,pay({version:2})),status(409))
 const summary=await service.list({q:title,status:'OVERDUE'})
 assert.equal(summary.items[0].nextDue,'2025-02-01');assert.equal(summary.items[0].overdue,'150.19')
 const state=await service.get(id)
 assert.equal(String(state.overdue),'150.19');assert.equal(state.account.version,3)
 assert.equal(state.lines[0].originalDueOn.toISOString().slice(0,10),'2025-01-01')
 assert.equal(state.dateHistory[0].reason,change.reason);assert.equal(state.dateHistory[0].actorName,manager.name)
 const {demandPosition}=require('../modules/receivables/demand-template.ts')
 const position=demandPosition({state:'OPENED',lines:state.lines.map(l=>({...l,dueOn:l.dueOn.toISOString().slice(0,10)}))},'2026-01-01')
 assert.equal(String(position.amount),'150.19')
 await service.record(id,pay({version:3,amount:'150.19'}))
 const updated=await service.get(id)
 assert.equal(String(updated.lines[1].outstanding),'0');assert.equal(String(updated.lines[0].outstanding),'100.19')
 await assert.rejects(service.changeDate(id,revise(before[1],{version:4})),status(409))
 assert.deepEqual(await original(),before);assert.deepEqual(await allocations(),saved)
 assert.equal(await root.auditLog.count({where:{tenantId:tenant,entityId:id,event:'receivable.date.changed'}}),1)
 await assert.rejects(root.orderReceivableDateChange.deleteMany({where:{tenantId:tenant,orderId:id}}))
 assert.equal(await unscoped.orderReceivableDateChange.count({where:{orderId:id}}),0)
})
test('setting an undated extra, extending twice and clearing a promise preserve every previous date',async()=>{
 const id=await opened({charges:[pendingCharge()]}),s=svc()
 await s.confirmCharge(id,confirmation({dueOn:null}))
 const line=(await s.get(id)).lines[1]
 await s.changeDate(id,revise(line,{version:2,newOn:'2025-01-01'}))
 await s.changeDate(id,revise(line,{version:3,kind:'EXPECTED'}))
 const state=await s.get(id)
 assert.equal(state.lines[1].expectedOn.toISOString().slice(0,10),'2099-02-01')
 assert.equal(state.lines[1].originalDueOn,null);assert.equal(String(state.overdue),String(line.amount))
 await s.changeDate(id,revise(line,{version:4,kind:'EXPECTED',newOn:null}))
 await s.changeDate(id,revise(line,{version:5,newOn:'2025-02-01'}))
 await s.changeDate(id,revise(line,{version:6}))
 const final=await s.get(id)
 assert.equal(final.lines[1].expectedOn,null);assert.equal(String(final.overdue),'0')
 assert.deepEqual(final.dateHistory.map(r=>r.previousOn?.toISOString().slice(0,10)??null),['2025-02-01','2025-01-01','2099-02-01',null,null])
})
test('date changes enforce scoped access, validation, active status, version and audit rollback',async()=>{
 const id=await opened(),line=(await svc().get(id)).lines[0],data=revise(line)
 for(const invalid of [{reason:' '},{kind:'PAYMENT'},{newOn:'2026-02-29'},{newOn:null},{amount:'45'}])
  await assert.rejects(async()=>svc().changeDate(id,{...data,...invalid}),/Zod|invalid|reason|date|Unrecognized/i)
 await assert.rejects(svc().changeDate(id,{...data,version:2}),status(409))
 await assert.rejects(applicationReceivables(db,identity(staff)).changeDate(id,data),status(403))
 await assert.rejects(applicationReceivables(dbB,identity(foreign)).changeDate(id,data),status(404))
 await assert.rejects(svc().changeDate(await opened(),data),status(404))
 await assert.rejects(svc().changeDate(await fresh(),data),status(409))
 const broken=new Proxy(db,{get(target,key){if(key==='$transaction')return(fn,options)=>target.$transaction(tx=>fn(new Proxy(tx,{get(t,k){if(k==='auditLog')return new Proxy(t.auditLog,{get(a,m){return m==='createMany'?async()=>{throw Error('Audit unavailable')}:a[m]}});return t[k]}})),options);return target[key]}})
 await assert.rejects(applicationReceivables(broken,identity(manager)).changeDate(id,data),/Audit unavailable/)
 assert.equal((await svc().get(id)).account.version,1);assert.equal((await svc().get(id)).dateHistory.length,0)
 await orders.transition(id,{action:'cancel',version:2,reason:'Cancelled order'})
 await assert.rejects(svc().changeDate(id,data),status(409))
})
test('a concurrent date change and receipt cannot commit against the same schedule version',async()=>{
 const id=await opened(),line=(await svc().get(id)).lines[0]
 const results=await Promise.allSettled([svc().changeDate(id,revise(line)),svc().record(id,pay())])
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
 assert.equal(results.find(r=>r.status==='rejected').reason.status,409)
 const state=await svc().get(id)
 assert.equal(state.total+state.dateHistory.length,1);assert.equal(state.account.version,2)
})

test('accepted calculation controls category boundaries even when labels collide or no schedule is supplied',()=>{
 const {quotationReceivablePlan}=require('../application/receivables/plan.ts')
 const plan=quotationReceivablePlan({calculation:{
  consideration:'110',totalKnown:'130',instalments:[],
  charges:[
   {label:'Statutory',included:true,amount:'10'},
   {label:'Order consideration',included:false,amount:'20'},
   {label:'Registration',included:false,amount:'0'},
   {label:'Unknown',included:false,amount:null,due:''}
  ]
 }})
 assert.deepEqual(plan.lines.map(l=>[l.category,l.amount]),[['CONSIDERATION','110'],['ADDITIONAL','20']])
 assert.equal(plan.pending[0].sourceKey,'charge:3')
})
