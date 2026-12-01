/* eslint-disable @typescript-eslint/no-require-imports */
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{Pool}=require('pg'),{PrismaClient}=require('@prisma/client')
const {TenantPgAdapter}=require('../lib/tenant-pg-adapter.ts'),{fixtureUser}=require('./helpers/access-fixtures.cjs'),{createApplicationCrmService}=require('../application/crm/service.ts')
const {createCompanyService}=require('../platform/companies/service.ts'),{createOfficeAccessService}=require('../platform/companies/office-access.ts'),{createRecordSharingService}=require('../platform/access/sharing-service.ts')
const {createAssignmentService}=require('../modules/crm/assignment-service.ts'),{authorizeBusinessOperation}=require('../platform/access/operation.ts'),{emptyQuotationContent}=require('../modules/sales-documents/quotation-validation.ts')
require('../lib/logger.ts').logger.info=()=>{};require('../lib/logger.ts').logger.error=()=>{}
const url=new URL(process.env.CRM_TEST_DATABASE_URL||'http://invalid');if(!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!='/ls_salon_crm_test')throw Error('Use the disposable local test database only.')
const tenant='bulk_'+randomUUID(),foreignTenant='bulk_'+randomUUID(),pools=[],clients=[],identity=u=>({tenantId:u.tenantId,userId:u.id})
function client(t,root=false){const u=new URL(url);if(!root){u.username='crm_test_runtime';u.password=''}const pool=new Pool({connectionString:u.toString(),max:4});pools.push(pool);const db=new PrismaClient({adapter:new TenantPgAdapter(pool,{tenantId:t,bypass:root})});clients.push(db);return db}
const root=client(undefined,true),db=client(tenant);let admin,manager,a,b,outsider,wrongOffice,foreign,foreignEnquiry,noAssign,crm,managed,contact,team,otherTeam,office,elsewhere,pipeline,stage
const clean=x=>JSON.parse(JSON.stringify(x)),refs=rows=>rows.map(({id,version})=>({id,version})),assign=(rows,target)=>({records:refs(rows),assignedUserId:target.id})
async function lead(extra={}){return crm.createEnquiry({contactId:contact.id,title:'Assignment enquiry '+randomUUID(),assignedUserId:a.id,salesTeamId:team.id,requirements:'Keep notes',...extra})}
async function deal(extra={}){return crm.createOpportunity({contactId:contact.id,title:'Assignment opportunity '+randomUUID(),assignedUserId:a.id,salesTeamId:team.id,pipelineId:pipeline.id,stageId:stage.id,amount:'125.5',currency:'INR',expectedCloseOn:'2027-01-01',...extra})}
async function membership(user,ids){const access=createOfficeAccessService(db,identity(admin)),current=await access.getMemberships(user.id);await access.saveMemberships(user.id,{version:current.version,officeIds:ids,companies:[],creationOfficeId:ids[0]})}
before(async()=>{
 await root.tenant.createMany({data:[{id:tenant,slug:tenant,name:'Bulk assignment'},{id:foreignTenant,slug:foreignTenant,name:'Foreign'}]})
 async function user(t,role,name,fixture=true){const args={data:{tenantId:t,role,name,email:randomUUID()+'@example.test'}};return fixture?fixtureUser(root,args):root.user.create(args)}
 admin=await user(tenant,'ADMIN','Admin');manager=await user(tenant,'MANAGER','Manager');a=await user(tenant,'STAFF','Staff A');b=await user(tenant,'STAFF','Staff B');outsider=await user(tenant,'STAFF','Outside team');wrongOffice=await user(tenant,'STAFF','Other office');foreign=await user(foreignTenant,'ADMIN','Foreign');noAssign=await user(tenant,'MANAGER','No profile',false)
 const foreignCompany=await root.businessCompany.create({data:{tenantId:foreignTenant,name:'Foreign company',code:'FOREIGN'}}),foreignOffice=await root.businessOffice.create({data:{tenantId:foreignTenant,companyId:foreignCompany.id,name:'Foreign office',code:'FOREIGN'}}),foreignContact=await root.crmContact.create({data:{tenantId:foreignTenant,ownerUserId:foreign.id,name:'Private foreign customer'}})
 foreignEnquiry=await root.crmEnquiry.create({data:{tenantId:foreignTenant,officeId:foreignOffice.id,contactId:foreignContact.id,assignedUserId:foreign.id,title:'Private foreign enquiry'}})
 await root.tenantModule.createMany({data:['crm','salesDocuments','paymentPlans'].map(key=>({tenantId:tenant,key,allowed:true,enabled:true}))})
 const companies=createCompanyService(db,identity(admin)),company=await companies.createCompany({name:'Company',code:'BULK'});office=await companies.createOffice({companyId:company.id,name:'Main',code:'MAIN'});elsewhere=await companies.createOffice({companyId:company.id,name:'Other',code:'OTHER'})
 for(const u of[admin,manager,a,b,outsider,noAssign])await membership(u,[office.id]);await membership(wrongOffice,[elsewhere.id])
 team=await root.businessTeam.create({data:{tenantId:tenant,name:'Managed team',nameKey:'managed team',workflow:'BOTH'}});otherTeam=await root.businessTeam.create({data:{tenantId:tenant,name:'Other team',nameKey:'other team',workflow:'BOTH'}})
 await root.businessTeamMember.createMany({data:[manager,a,b,wrongOffice].map(u=>({tenantId:tenant,teamId:team.id,userId:u.id,isManager:u.id===manager.id})).concat([{tenantId:tenant,teamId:otherTeam.id,userId:outsider.id}])})
 const policy=await root.tenantUserAccess.findUniqueOrThrow({where:{tenantId_userId:{tenantId:tenant,userId:manager.id}}});const rules={...policy.rules};for(const resource of['enquiries','opportunities','activities','assignmentTargets'])for(const action of['read','edit','assign'])if(resource!=='assignmentTargets'||action==='read')rules[resource+'.'+action]='MANAGED_TEAMS';await root.tenantUserAccess.update({where:{tenantId_userId:{tenantId:tenant,userId:manager.id}},data:{rules}})
 contact=await root.crmContact.create({data:{tenantId:tenant,name:'Customer',ownerUserId:a.id}});pipeline=await root.crmPipeline.create({data:{tenantId:tenant,name:'Sales'}});stage=await root.crmStage.create({data:{tenantId:tenant,pipelineId:pipeline.id,name:'Open',position:0,kind:'OPEN',probability:50,color:'#123456'}})
 crm=createApplicationCrmService(db,identity(admin));managed=createApplicationCrmService(db,identity(manager))
})
after(async()=>{for(const c of clients)await c.$disconnect();for(const p of pools)await p.end()})
test('manager bulk assignment moves only inherited open work and logs each handoff',async()=>{
 const first=await lead(),second=await lead();const open=await crm.createTask(first.id,{title:'Inherited',dueOn:'2027-01-01'}),manual=await crm.createWork({contactId:contact.id,enquiryId:first.id,opportunityId:'',title:'Manual call',type:'CALL',callDirection:'OUTBOUND',assignedUserId:a.id,dueOn:'2027-01-01'})
 const completed=await crm.createWork({contactId:contact.id,enquiryId:first.id,opportunityId:'',title:'Completed call',type:'CALL',callDirection:'OUTBOUND',assignedUserId:a.id,dueOn:'2026-12-01',completion:{outcome:'CONNECTED',summary:'History',occurredAt:'2026-12-01T10:00:00Z'}})
 await root.crmTask.update({where:{id:completed.id},data:{followParentAssignment:true}});const historical=await root.crmTask.findUniqueOrThrow({where:{id:completed.id}}),prior=await root.crmEnquiry.findUniqueOrThrow({where:{id:first.id}})
 const result=await managed.assignEnquiries(assign([first,second],b));assert.deepEqual(result.results.map(r=>r.status),['assigned','assigned'])
 const current=await root.crmEnquiry.findUniqueOrThrow({where:{id:first.id}});assert.deepEqual(clean(current),{...clean(prior),assignedUserId:b.id,version:prior.version+1,updatedAt:clean(current).updatedAt})
 assert.equal((await root.crmTask.findUniqueOrThrow({where:{id:open.id}})).assignedUserId,b.id);assert.equal((await root.crmTask.findUniqueOrThrow({where:{id:manual.id}})).assignedUserId,a.id);assert.deepEqual(await root.crmTask.findUniqueOrThrow({where:{id:completed.id}}),historical)
 assert.equal(await root.crmTaskEvent.count({where:{tenantId:tenant,taskId:open.id,event:'crm.work.assignment.inherited'}}),1);assert.equal(await root.auditLog.count({where:{tenantId:tenant,entityId:{in:[first.id,second.id]},event:'crm.enquiry.assigned'}}),2)
 const retry=await managed.assignEnquiries(assign([first,second],b));assert(retry.results.every(r=>r.status==='unchanged'));assert.equal(await root.auditLog.count({where:{tenantId:tenant,entityId:{in:[first.id,second.id]},event:'crm.enquiry.assigned'}}),2)
})
test('mixed batches skip stale, foreign and missing records without leaking data',async()=>{
 const valid=await lead(),stale=await lead();await crm.addNote(stale.id,{message:'Note does not change version'});await root.crmEnquiry.update({where:{id:stale.id},data:{version:{increment:1}}})
 const result=await managed.assignEnquiries({assignedUserId:b.id,records:[...refs([valid,stale]),...refs([foreignEnquiry]),{id:'missing',version:1}]});assert.deepEqual(result.results.map(r=>r.status),['assigned','skipped','skipped','skipped']);assert.match(result.results[1].message,/changed/);assert(!JSON.stringify(result).includes('Private foreign'));assert.equal((await root.crmEnquiry.findUniqueOrThrow({where:{id:stale.id}})).assignedUserId,a.id);assert.deepEqual(await root.crmEnquiry.findUniqueOrThrow({where:{id:foreignEnquiry.id}}),foreignEnquiry)
})
test('ordinary enquiry editing retains the shared inherited-work handoff',async()=>{
 const row=await lead(),task=await crm.createTask(row.id,{title:'Single edit follow-up',dueOn:'2027-01-01'})
 const next=await crm.updateEnquiry(row.id,{title:row.title,requirements:row.requirements,status:row.status,version:row.version,assignedUserId:b.id})
 assert.equal(next.assignedUserId,b.id);assert.equal(next.salesTeamId,team.id);assert.equal((await root.crmTask.findUniqueOrThrow({where:{id:task.id}})).assignedUserId,b.id)
 assert.equal(await root.crmTaskEvent.count({where:{tenantId:tenant,taskId:task.id,event:'crm.work.assignment.inherited'}}),1)
})
test('team, office and inactive/foreign staff checks keep rows unchanged',async()=>{
 for(const target of[outsider,wrongOffice,foreign]){const row=await lead(),before=await root.crmEnquiry.findUniqueOrThrow({where:{id:row.id}});const result=await crm.assignEnquiries(assign([row],target));assert.equal(result.results[0].status,'skipped');assert.deepEqual(await root.crmEnquiry.findUniqueOrThrow({where:{id:row.id}}),before)}
 await root.user.update({where:{id:b.id},data:{status:'SUSPENDED'}});try{const row=await lead();assert.equal((await crm.assignEnquiries(assign([row],b))).results[0].status,'skipped')}finally{await root.user.update({where:{id:b.id},data:{status:'ACTIVE'}})}
})
test('manager scope and Restricted sharing cannot be bypassed by selected IDs',async()=>{
 const outside=await lead({assignedUserId:outsider.id,salesTeamId:otherTeam.id}),hidden=await lead(),sharing=createRecordSharingService(db,identity(admin));await sharing.save('enquiries',hidden.id,{version:0,restricted:true,grants:[]})
 const result=await managed.assignEnquiries(assign([outside,hidden],b));assert(result.results.every(r=>r.status==='skipped'));assert.equal((await root.crmEnquiry.findUniqueOrThrow({where:{id:hidden.id}})).assignedUserId,a.id)
})
test('restricted inherited work blocks the whole individual reassignment',async()=>{
 const row=await lead(),task=await crm.createTask(row.id,{title:'Restricted inherited',dueOn:'2027-01-01'});await createRecordSharingService(db,identity(admin)).save('activities',task.id,{version:0,restricted:true,grants:[]})
 const result=await managed.assignEnquiries(assign([row],b));assert.equal(result.results[0].status,'skipped');assert.equal((await root.crmEnquiry.findUniqueOrThrow({where:{id:row.id}})).assignedUserId,a.id);assert.equal((await root.crmTask.findUniqueOrThrow({where:{id:task.id}})).assignedUserId,a.id)
})
test('opportunity assignment preserves enquiry, activities, quotation facts and team',async()=>{
 const enquiry=await lead(),row=await deal({enquiryId:enquiry.id,enquiryVersion:enquiry.version});const task=await crm.createWork({contactId:contact.id,enquiryId:'',opportunityId:row.id,title:'Independent activity',type:'TASK',assignedUserId:a.id,dueOn:'2027-01-01'})
 const quote=await crm.saveQuotation(row.id,{content:{...structuredClone(emptyQuotationContent),title:'Preserve quote',supplierName:'Company',currency:'INR',lines:[{description:'Item',quantity:'1',unit:'item',rate:'125.5'}]}}),prior=await root.crmOpportunity.findUniqueOrThrow({where:{id:row.id}}),savedQuote=await root.crmQuotation.findUniqueOrThrow({where:{tenantId_id:{tenantId:tenant,id:quote.id}}})
 const result=await managed.assignOpportunities(assign([row],b));assert.equal(result.results[0].status,'assigned');const next=await root.crmOpportunity.findUniqueOrThrow({where:{id:row.id}});assert.deepEqual(clean(next),{...clean(prior),assignedUserId:b.id,version:prior.version+1,updatedAt:clean(next).updatedAt});assert.equal((await root.crmEnquiry.findUniqueOrThrow({where:{id:enquiry.id}})).assignedUserId,a.id);assert.equal((await root.crmTask.findUniqueOrThrow({where:{id:task.id}})).assignedUserId,a.id);assert.deepEqual(await root.crmQuotation.findUniqueOrThrow({where:{tenantId_id:{tenantId:tenant,id:quote.id}}}),savedQuote)
})
test('missing Assign permission and disabled module reject the entire request',async()=>{
 const row=await lead();await assert.rejects(createApplicationCrmService(db,identity(noAssign)).assignEnquiries(assign([row],b)),e=>e.status===403)
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'crm'}},data:{enabled:false}});try{await assert.rejects(crm.assignEnquiries(assign([row],b)),e=>e.status===403)}finally{await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'crm'}},data:{enabled:true}})}assert.equal((await root.crmEnquiry.findUniqueOrThrow({where:{id:row.id}})).assignedUserId,a.id)
})
test('audit failure rolls back ownership and history and stops remaining rows',async()=>{
 const first=await lead(),second=await lead(),historyCount=await root.crmActivity.count({where:{tenantId:tenant,enquiryId:{in:[first.id,second.id]},event:'assigned'}}),service=createAssignmentService({run:(requirement,fn)=>db.$transaction(async tx=>fn(tx,await authorizeBusinessOperation(tx,identity(admin),requirement,['crm']))),checkAssignee:async()=>{},audit:async()=>{throw Error('Synthetic audit failure')}})
 const result=await service.assignEnquiries(assign([first,second],b));assert(result.interrupted);assert(result.results.every(r=>r.status==='notProcessed'));for(const row of[first,second]){assert.equal((await root.crmEnquiry.findUniqueOrThrow({where:{id:row.id}})).assignedUserId,a.id);assert.equal(await root.crmActivity.count({where:{tenantId:tenant,enquiryId:{in:[first.id,second.id]},event:'assigned'}}),historyCount)}
})
