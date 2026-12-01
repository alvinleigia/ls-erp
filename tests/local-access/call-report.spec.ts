import { test, expect, type Browser } from "@playwright/test"
import { seed, login, json, assignOffices } from "./fixtures"
import { defaultRecordRules, supportedScopes } from "@/platform/access/rules"

test.use({ actionTimeout: 15_000 })
async function setup(browser: Browser) {
  const f=await seed(),admin=await login(browser,f.origin,f.users.admin.email),office=(await json(admin.context,"/api/offices")).items[0]
  for(const user of [f.users.admin,f.users.staff,f.users.manager])await assignOffices(admin.context,user.id,[office.id],office.id)
  const role=await json(admin.context,"/api/access/roles",201,"POST",{name:"Personal calls only",permissions:["reports.read","activities.read"]}),access=await json(admin.context,`/api/access/users/${f.users.staff.id}`)
  const rules=defaultRecordRules();rules["reports.read"]="OWN";rules["activities.read"]="OWN"
  await json(admin.context,`/api/access/users/${f.users.staff.id}`,200,"PATCH",{version:access.accessPolicy.version,roleIds:[role.id],rules})
  const managerAccess=await json(admin.context,`/api/access/users/${f.users.manager.id}`),managerRules=defaultRecordRules()
  for(const key of Object.keys(managerRules) as (keyof typeof managerRules)[])if(supportedScopes(key.split(".")[0] as Parameters<typeof supportedScopes>[0]).includes("ALL"))managerRules[key]="ALL"
  await json(admin.context,`/api/access/users/${f.users.manager.id}`,200,"PATCH",{version:managerAccess.accessPolicy.version,roleIds:managerAccess.accessAssignments.map((r:{roleId:string})=>r.roleId),rules:managerRules})
  const a=await json(admin.context,"/api/crm/contacts",201,"POST",{name:"Call customer A"}),b=await json(admin.context,"/api/crm/contacts",201,"POST",{name:"Call customer B"})
  let team=await json(admin.context,"/api/crm/sales-teams",201,"POST",{name:"Daily call team",workflow:"BOTH"})
  for(const user of [f.users.admin,f.users.staff])team=await json(admin.context,`/api/teams/${team.id}/members`,200,"POST",{version:team.version,userId:user.id})
  const enquiry=await json(admin.context,"/api/crm/enquiries",201,"POST",{title:"Daily call enquiry",contactId:a.id,assignedUserId:f.users.staff.id,salesTeamId:team.id})
  await json(admin.context,"/api/crm/follow-up-rules",201,"POST",{name:"Daily retry rule",sourceType:"CALL",outcome:"NO_ANSWER",maxDepth:3,nextStep:{title:"Retry unanswered call",type:"CALL",callDirection:"OUTBOUND",dayOffset:1}})
  for(const [i,outcome] of ["CONNECTED","NOT_INTERESTED","NO_ANSWER","BUSY","VOICEMAIL","WRONG_NUMBER","CONNECTED"].entries()){
    const call=await json(admin.context,"/api/crm/work",201,"POST",{title:`Daily ${outcome} ${i}`,type:"CALL",callDirection:i===1?"INBOUND":"OUTBOUND",assignedUserId:f.users.staff.id,contactId:i===2?b.id:a.id,dueOn:"2020-01-01",...(i===0?{enquiryId:enquiry.id}:{})})
    const preview=outcome==="NO_ANSWER"?await json(admin.context,`/api/crm/work/${call.id}/follow-up?version=${call.version}&outcome=NO_ANSWER`):null
    await json(admin.context,`/api/crm/work/${call.id}/complete`,200,"POST",{version:call.version,outcome,summary:"Synthetic daily call",occurredAt:"2020-01-01T09:00:00Z",...(preview?{ruleDecision:{id:preview.rule.id,version:preview.rule.version,action:"APPLY",dueOn:preview.schedule.dueOn,reminderAt:preview.schedule.reminderAt}}:{})})
  }
  const other=await json(admin.context,"/api/crm/work",201,"POST",{title:"Manager own call",type:"CALL",callDirection:"OUTBOUND",assignedUserId:f.users.manager.id,contactId:a.id,dueOn:"2020-01-01"})
  await json(admin.context,`/api/crm/work/${other.id}/complete`,200,"POST",{version:other.version,outcome:"CONNECTED",summary:"Other user's call",occurredAt:new Date().toISOString()})
  return {f,admin,team}
}

test("staff EOD counters, native outcome filtering, dates and mobile layout work without sales directory permissions",async({browser})=>{
  test.setTimeout(180_000)
  const s=await setup(browser),viewer=await login(browser,s.f.origin,s.f.users.staff.email),{page,context}=viewer,errors:string[]=[]
  page.on("pageerror",e=>errors.push(e.message))
  try{
    await page.goto("/crm/call-report")
    await expect(page.getByRole("heading",{name:"Daily call report",exact:true})).toBeVisible()
    await expect(page.getByRole("link",{name:"7 Total calls",exact:true})).toBeVisible()
    await expect(page.getByRole("link",{name:"3 Answered",exact:true})).toBeVisible()
    const result=await json(context,"/api/crm/reports/calls");expect(result.totals).toEqual({calls:7,answered:3,noAnswer:1,other:3,contacts:2,followUps:1})
    await json(context,"/api/crm/reports/calls?scope=team",403);await json(context,`/api/crm/reports/calls?assignedUserId=${s.f.users.manager.id}`,403)
    await page.screenshot({path:"test-results/local-access/call-report-staff-desktop.png",fullPage:true,animations:"disabled"})
    await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:"test-results/local-access/call-report-staff-mobile.png",fullPage:true,animations:"disabled"})
    await page.setViewportSize({width:1280,height:900})
    await page.getByRole("link",{name:"3 Answered",exact:true}).click()
    await expect(page).toHaveURL(/outcome=ANSWERED/);await expect(page.locator("tbody tr")).toHaveCount(3)
    await expect(page.getByRole("columnheader",{name:"Outcome",exact:true})).toBeVisible()
    await page.getByRole("button",{name:/^Filters/}).click()
    await page.getByRole("button",{name:"Call outcome",exact:true}).click();await page.getByRole("menuitemradio",{name:"No answer",exact:true}).click()
    await page.getByRole("heading",{name:"My Work",exact:true}).click()
    await expect(page.locator("tbody tr")).toHaveCount(1);await expect(page.getByRole("link",{name:"Daily NO_ANSWER 2",exact:true})).toBeVisible()
    await page.goto("/crm/call-report");await expect(page.getByRole("link",{name:"7 Total calls",exact:true})).toBeVisible()
    await page.getByLabel("Report date",{exact:true}).fill("2030-01-01");await expect(page.getByRole("link",{name:"0 Total calls",exact:true})).toBeVisible()
    await page.getByRole("button",{name:"Today",exact:true}).click();await expect(page.getByRole("link",{name:"7 Total calls",exact:true})).toBeVisible()
    const access=await json(s.admin.context,`/api/access/users/${s.f.users.staff.id}`);await json(s.admin.context,`/api/access/users/${s.f.users.staff.id}`,200,"PATCH",{version:access.accessPolicy.version,roleIds:[],rules:access.accessPolicy.rules})
    await page.getByRole("button",{name:"Refresh",exact:true}).click();await expect(page.getByRole("alert").filter({hasText:"does not permit"}).first()).toBeVisible();await expect(page.getByRole("link",{name:"7 Total calls",exact:true})).toHaveCount(0)
    expect(errors).toEqual([])
  }finally{await context.close();await s.admin.context.close();await s.f.db.end()}
})

test("manager call counters use only the selected source team and direction",async({browser})=>{
  test.setTimeout(180_000)
  const s=await setup(browser),viewer=await login(browser,s.f.origin,s.f.users.manager.email),{page}=viewer
  try{
    await page.goto("/crm/call-report");await expect(page.getByRole("link",{name:"1 Total calls",exact:true})).toBeVisible()
    await page.getByRole("button",{name:"Call report scope",exact:true}).click();await page.getByRole("menuitemradio",{name:"All accessible calls",exact:true}).click()
    await expect(page.getByRole("link",{name:"8 Total calls",exact:true})).toBeVisible()
    await page.getByRole("button",{name:"Call direction",exact:true}).click();await page.getByRole("menuitemradio",{name:"Inbound",exact:true}).click()
    await expect(page.getByRole("link",{name:"1 Total calls",exact:true})).toBeVisible()
    await page.getByRole("button",{name:"Call direction",exact:true}).click();await page.getByRole("menuitemradio",{name:"All directions",exact:true}).click()
    await page.getByRole("combobox",{name:"Sales team",exact:true}).click();await page.getByPlaceholder("Type to search...").fill("Daily call team");await page.getByRole("option",{name:"Daily call team",exact:true}).click()
    await expect(page.getByRole("link",{name:"1 Total calls",exact:true})).toBeVisible()
    await page.getByRole("link",{name:"1 Total calls",exact:true}).click();await expect(page.locator("tbody tr")).toHaveCount(1);await expect(page.getByRole("link",{name:"Daily CONNECTED 0",exact:true})).toBeVisible()
  }finally{await viewer.context.close();await s.admin.context.close();await s.f.db.end()}
})
