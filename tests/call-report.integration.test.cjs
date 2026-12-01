/* eslint-disable @typescript-eslint/no-require-imports */
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{Pool}=require('pg'),{PrismaClient}=require('@prisma/client')
const {TenantPgAdapter}=require('../lib/tenant-pg-adapter.ts'),{createCrmService}=require('../modules/crm/service.ts'),{createOfficeAccessService}=require('../platform/companies/office-access.ts'),{createAccessRoleService}=require('../platform/access/service.ts'),{createRecordSharingService}=require('../platform/access/sharing-service.ts'),{defaultRecordRules,supportedScopes}=require('../platform/access/rules.ts')
require('../lib/logger.ts').logger.info=()=>{}
const url=new URL(process.env.CRM_TEST_DATABASE_URL||'http://invalid');if(!['localhost','127.0.0.1'].includes(url.hostname)||url.pathname!='/ls_salon_crm_test')throw Error('Disposable local database only.')
const tenant='call_report_'+randomUUID(),foreign=tenant+'_other',clients=[],pools=[],identity=u=>({tenantId:u.tenantId,userId:u.id}),status=n=>e=>e.status===n
function client(tenantId,bypass=false){const u=new URL(url);if(!bypass){u.username='crm_test_runtime';u.password=''}const pool=new Pool({connectionString:u.toString(),max:4});pools.push(pool);const db=new PrismaClient({adapter:new TenantPgAdapter(pool,{tenantId,bypass})});clients.push(db);return db}
const root=client(undefined,true),db=client(tenant),other=client(foreign),crm=u=>createCrmService(db,identity(u)),day='2026-12-01'
let admin,staff,second,manager,foreignAdmin,contacts,rows=[],profiles,reportRole,staffRole,allRules,team
before(async()=>{
 await root.tenant.createMany({data:[tenant,foreign].map(id=>({id,slug:id,name:id}))});await root.appSetting.create({data:{tenantId:tenant,timeZone:'Asia/Kolkata'}})
 const user=(role)=>root.user.create({data:{tenantId:tenant,role,name:role,email:randomUUID()+'@example.test'}})
 admin=await user('ADMIN');staff=await user('STAFF');second=await user('STAFF');manager=await user('MANAGER');foreignAdmin=await root.user.create({data:{tenantId:foreign,role:'ADMIN',email:randomUUID()+'@example.test'}})
 await root.tenantModule.createMany({data:[tenant,foreign].map(tenantId=>({tenantId,key:'crm',allowed:true,enabled:true}))})
 const access=createOfficeAccessService(db,identity(admin));for(const u of [admin,staff,second,manager]){const p=await access.getMemberships(u.id);await access.saveMemberships(u.id,{version:p.version,officeIds:['office_'+tenant],companies:[],creationOfficeId:'office_'+tenant})}
 profiles=createAccessRoleService(db,identity(admin));allRules=defaultRecordRules();for(const key of Object.keys(allRules))if(supportedScopes(key.split('.')[0]).includes('ALL'))allRules[key]='ALL'
 reportRole=await profiles.save({name:'Calls across accessible work',permissions:['reports.read','activities.read']});staffRole=await profiles.save({name:'My call report',permissions:['reports.read','activities.read']})
 for(const u of [staff,manager]){const p=await profiles.assignment(u.id);await profiles.assign(u.id,{version:p.accessPolicy.version,roleIds:[u.id===staff.id?staffRole.id:reportRole.id],rules:{...allRules,...(u.id===staff.id?{'reports.read':'OWN','activities.read':'OWN'}:{})}})}
 contacts=[await crm(admin).createContact({name:'Caller A'}),await crm(admin).createContact({name:'Caller B'})]
 const schedule={title:'Next step',type:'CALL',callDirection:'OUTBOUND',assignedUserId:staff.id,dueOn:'2030-01-01'}
 const outcomes=['CONNECTED','NOT_INTERESTED','NO_ANSWER','BUSY','VOICEMAIL','WRONG_NUMBER','CONNECTED','CONNECTED']
 for(let i=0;i<outcomes.length;i++){
  const row=await crm(admin).createWork({...schedule,title:'Call '+i,contactId:contacts[i===2?1:0].id,callDirection:i===1?'INBOUND':'OUTBOUND'})
  await crm(admin).completeWork(row.id,{version:row.version,outcome:outcomes[i],summary:'Synthetic call',occurredAt:'2020-01-01T09:00:00Z',...(i===0?{followUp:schedule}:{})})
  await root.crmTask.update({where:{id:row.id},data:{completedAt:new Date(i===0?'2026-11-30T18:30:00Z':i===1?'2026-12-01T18:29:59.999Z':'2026-12-01T09:00:00Z'),...(i===7?{outcome:null}:{})}});rows.push(row)
 }
 const rule=await crm(admin).createFollowUpRule({name:'Retry no answer',sourceType:'CALL',outcome:'NO_ANSWER',maxDepth:3,nextStep:{title:'Rule retry',type:'CALL',callDirection:'OUTBOUND',dayOffset:1}})
 const automatic=await crm(admin).createWork({...schedule,title:'Rule call',contactId:contacts[1].id}),preview=await crm(admin).previewWorkFollowUp(automatic.id,{version:automatic.version,outcome:'NO_ANSWER'})
 await crm(admin).completeWork(automatic.id,{version:automatic.version,outcome:'NO_ANSWER',summary:'Synthetic no answer',occurredAt:new Date().toISOString(),ruleDecision:{id:rule.id,version:preview.rule.version,action:'APPLY',reason:'',dueOn:preview.schedule.dueOn,reminderAt:preview.schedule.reminderAt}})
 await root.crmTask.update({where:{id:automatic.id},data:{completedAt:new Date('2026-12-01T09:00:00Z')}});rows.push(automatic)
 for(const [title,owner,at] of [['Before day',staff,'2026-11-30T18:29:59.999Z'],['After day',staff,'2026-12-01T18:30:00Z'],['Other staff',second,'2026-12-01T09:00:00Z']]){
  const row=await crm(admin).createWork({...schedule,title,assignedUserId:owner.id,contactId:contacts[0].id});await crm(admin).completeWork(row.id,{version:row.version,outcome:'CONNECTED',summary:'Boundary fixture',occurredAt:'2020-01-01T09:00:00Z'});await root.crmTask.update({where:{id:row.id},data:{completedAt:new Date(at)}})
 }
 await crm(admin).createWork({...schedule,title:'Open call',contactId:contacts[0].id})
 const cancelled=await crm(admin).createWork({...schedule,title:'Cancelled call',contactId:contacts[0].id});await crm(admin).cancelWork(cancelled.id,{version:cancelled.version,reason:'Cancelled test'})
 team=await root.businessTeam.create({data:{tenantId:tenant,name:'One reporting team',nameKey:'one reporting team'}});await root.businessTeamMember.createMany({data:[admin,staff].map(u=>({tenantId:tenant,teamId:team.id,userId:u.id}))})
 const lead=await crm(admin).createEnquiry({title:'Team source',contactId:contacts[0].id,assignedUserId:staff.id,salesTeamId:team.id});await root.crmTask.update({where:{id:rows[0].id},data:{enquiryId:lead.id}})
})
after(async()=>{await Promise.all(clients.map(c=>c.$disconnect()));await Promise.all(pools.map(p=>p.end()))})

test('daily counters reconcile all saved outcomes, attempts, distinct contacts and follow-ups in tenant-local time',async()=>{
 const r=await crm(staff).callReport({date:day});assert.equal(r.timeZone,'Asia/Kolkata');assert.equal(r.scope,'mine');assert.equal(r.canManage,false)
 assert.deepEqual(r.totals,{calls:9,answered:3,noAnswer:2,other:4,contacts:2,followUps:2});assert.equal(r.outcomes.reduce((n,v)=>n+v.count,0),9)
 assert.equal(r.outcomes.find(x=>x.outcome==='UNKNOWN').count,1);assert.equal(r.outcomes.find(x=>x.outcome==='CONNECTED').count,2)
 assert.equal((await crm(staff).callReport({date:day,callDirection:'OUTBOUND'})).totals.calls,8)
 assert.equal((await crm(staff).callReport({date:day,callDirection:'INBOUND'})).totals.calls,1)
 const today=await crm(staff).callReport({});assert.equal(today.date,today.today)
})
test('counter and outcome links open exactly matching native paged call lists',async()=>{
 const r=await crm(staff).callReport({date:day})
 for(const [key,count] of [['calls',r.totals.calls],['answered',r.totals.answered],['noAnswer',r.totals.noAnswer],['other',r.totals.other],...r.outcomes.map(x=>[x.outcome,x.count])]){
  const href=r.links[key]||r.outcomes.find(x=>x.outcome===key).href,args=Object.fromEntries(new URL(href,'http://local').searchParams),first=await crm(staff).listWork({...args,pageSize:1})
  assert.equal(first.total,count,key);const ids=[];for(let page=1;page<=first.totalPages;page++)ids.push(...(await crm(staff).listWork({...args,pageSize:1,page})).items.map(x=>x.id));assert.equal(new Set(ids).size,count)
 }
})
test('staff cannot request another user or team scope; manager filters retain source teams and contact-only calls',async()=>{
 await assert.rejects(crm(staff).callReport({date:day,scope:'team'}),status(403));await assert.rejects(crm(staff).callReport({date:day,assignedUserId:second.id}),status(403))
 assert.equal((await crm(manager).callReport({date:day,scope:'team'})).totals.calls,10)
 assert.equal((await crm(manager).callReport({date:day,scope:'team',assignedUserId:second.id})).totals.calls,1)
 assert.equal((await crm(manager).callReport({date:day,scope:'team',salesTeamId:team.id})).totals.calls,1)
 assert.equal((await createCrmService(other,identity(foreignAdmin)).callReport({date:day,scope:'team',assignedUserId:staff.id})).totals.calls,0)
})
test('cancelled next steps are excluded and Restricted work is not counted',async()=>{
 const next=await root.crmTask.findFirstOrThrow({where:{followUpOfId:rows[0].id}});await crm(admin).cancelWork(next.id,{version:next.version,reason:'No longer needed'})
 assert.equal((await crm(staff).callReport({date:day})).totals.followUps,1)
 const sharing=createRecordSharingService(db,identity(admin)),p=await sharing.get('activities',rows[0].id);await sharing.save('activities',rows[0].id,{version:p.version,restricted:true,grants:[]})
 assert.equal((await crm(manager).callReport({date:day,scope:'team'})).totals.calls,9)
 await sharing.save('activities',rows[0].id,{version:p.version+1,restricted:false,grants:[]})
})
test('office removal, current permission revocation and module activation remain mandatory',async()=>{
 const access=createOfficeAccessService(db,identity(admin)),m=await access.getMemberships(manager.id);await access.saveMemberships(manager.id,{version:m.version,officeIds:[],companies:[],creationOfficeId:null})
 assert.equal((await crm(manager).callReport({date:day,scope:'team'})).totals.calls,0)
 const p=await profiles.assignment(staff.id);await profiles.assign(staff.id,{version:p.accessPolicy.version,roleIds:[],rules:p.accessPolicy.rules});await assert.rejects(crm(staff).callReport({date:day}),status(403))
 await root.tenantModule.update({where:{tenantId_key:{tenantId:tenant,key:'crm'}},data:{enabled:false}});await assert.rejects(crm(admin).callReport({date:day}),status(403))
})
