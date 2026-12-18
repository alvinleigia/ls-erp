import { test, expect } from "@playwright/test"
import { seed, login, json, assignProfiles } from "./fixtures"
import { emptyQuotationContent } from "../../modules/sales-documents/quotation-validation"

test("shared booking review, saved date/reference, multiple units and independent agreement status", async ({ browser }) => {
  test.setTimeout(180_000)
  const f=await seed(),admin=await login(browser,f.origin,f.users.admin.email),{page,context}=admin
  try{
    await f.db.query('UPDATE "TenantModule" SET enabled=false WHERE "tenantId"=$1 AND key=\'realEstate\'',[f.slug])
    for(const key of ['salesOrders','catalog'])await f.db.query('INSERT INTO "TenantModule" ("tenantId",key,allowed,enabled,"updatedAt") VALUES ($1,$2,true,true,now())',[f.slug,key])
    const terminology=await json(context,'/api/settings/terminology')
    await json(context,'/api/settings/terminology',200,'PATCH',{version:terminology.version,changes:[{key:'salesOrders.order.singular',label:'Booking'},{key:'salesOrders.order.plural',label:'Bookings'}]})
    const person=await json(context,'/api/crm/contacts',201,'POST',{name:'QA Booking buyer'})
    const pipeline=await json(context,'/api/crm/pipelines',201,'POST',{name:'Booking checks',stages:[{name:'Open',kind:'OPEN',probability:10,color:'#123456'},{name:'Won',kind:'WON',probability:100,color:'#00aa00'},{name:'Lost',kind:'LOST',probability:0,color:'#aa0000'}]})
    const deal=await json(context,'/api/crm/opportunities',201,'POST',{title:'Shared equipment booking',contactId:person.id,assignedUserId:f.users.admin.id,pipelineId:pipeline.id,stageId:pipeline.stages[0].id,amount:'300',currency:'INR',expectedCloseOn:'2027-01-01'})
    const items=[]
    for(const [code,price] of [['QA-A','100'],['QA-B','200']])items.push(await json(context,'/api/catalog/items',201,'POST',{code,name:`Equipment ${code}`,kind:'UNIT',price,currency:'INR',unit:'each'}))
    const quote=await json(context,`/api/crm/opportunities/${deal.id}/quotations`,201,'POST',{content:{...structuredClone(emptyQuotationContent),title:'Equipment booking',supplierName:'QA Industries',currency:'INR',lines:items.map(item=>({description:item.name,quantity:'1',unit:'each',rate:String(item.price),catalogItemId:item.id,catalogItemVersion:item.version}))}})
    const prepared=await json(context,`/api/sales-orders/context?quotationId=${quote.id}&revision=1`)
    expect(prepared.existing).toBeNull()
    await page.goto(`/crm/quotations/${quote.id}`)
    await page.getByRole('button',{name:'Create Booking',exact:true}).click()
    const dialog=page.getByRole('dialog',{name:'Review Booking',exact:true})
    await expect(dialog.getByLabel('Booking date',{exact:true})).toHaveValue(prepared.orderedOn.split('-').reverse().join('/'))
    await dialog.getByLabel('Booking date',{exact:true}).fill('10/02/2026')
    await page.setViewportSize({width:390,height:844})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await expect(dialog.getByRole('button',{name:'Create draft',exact:true})).toBeInViewport()
    await page.screenshot({path:test.info().outputPath('booking-review-mobile.png'),fullPage:true,animations:'disabled'})
    await dialog.getByRole('button',{name:'Create draft',exact:true}).click()
    await expect(page).toHaveURL(/\/sales-orders\/[^/]+$/)
    const id=page.url().split('/').pop()!,order=await json(context,`/api/sales-orders/${id}`)
    expect(order.reference).toBe('SO-000001');expect(order.orderedOn.slice(0,10)).toBe('2026-02-10')
    await expect(page.getByText(order.reference,{exact:true})).toBeVisible()
    await expect(page.getByText('Booking date',{exact:true})).toHaveCount(1)
    await page.getByText('Quotation details and sales context',{exact:true}).click()
    await expect(page.getByText('Booking date on quotation',{exact:true})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Confirmation review',exact:true})).toBeVisible()
    await page.getByRole('tab',{name:'Units',exact:true}).click()
    await page.getByRole('button',{name:'Reserve unit',exact:true}).first().click()
    await page.getByRole('button',{name:'Save reservation',exact:true}).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText('Reserved',{exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Confirm Booking',exact:true}).click()
    await page.getByRole('button',{name:'Confirm agreement',exact:true}).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button',{name:'Allocate unit',exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Allocate unit',exact:true}).click()
    await page.getByRole('button',{name:'Confirm allocation',exact:true}).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText('Allocated',{exact:true})).toBeVisible()
    expect((await json(context,`/api/sales-orders/${id}`)).status).toBe('CONFIRMED')
    await page.getByRole('button',{name:'Actions',exact:true}).click()
    await page.getByRole('menuitem',{name:'Correct order date'}).click()
    const correction=page.getByRole('dialog',{name:'Correct order date'})
    await expect(correction).toContainText('unit assignments (1)')
    await correction.getByLabel('New order date').fill('06/02/2026')
    await expect(correction.getByRole('button',{name:'Apply correction'})).toBeDisabled()
    await correction.getByLabel('Reason for correction').fill('Verified signed agreement')
    await page.screenshot({path:test.info().outputPath('date-correction-mobile.png'),animations:'disabled'})
    await correction.getByRole('button',{name:'Apply correction'}).click()
    await expect(correction).toHaveCount(0)
    await expect(page.getByText('Allocated',{exact:true})).toBeVisible()
    expect((await json(context,`/api/sales-orders/${id}`)).orderedOn.slice(0,10)).toBe('2026-02-06')
    await page.getByRole('tab',{name:'History',exact:true}).click()
    await expect(page.getByText('Verified signed agreement')).toBeVisible()
    await page.getByRole('tab',{name:'Units',exact:true}).click()
    await expect(page.getByText('Allocated',{exact:true})).toBeVisible()
    await page.setViewportSize({width:1280,height:900})
    await page.screenshot({path:test.info().outputPath('booking-allocated-desktop.png'),fullPage:true,animations:'disabled'})
    await page.goto(`/crm/quotations/${quote.id}`)
    await page.getByRole('button',{name:'Create Booking',exact:true}).click()
    await expect(page.getByRole('dialog')).toContainText(order.reference)
    await expect(page.getByRole('button',{name:'Create draft',exact:true})).toHaveCount(0)
    await page.getByRole('button',{name:'Open existing order',exact:true}).click()
    await expect(page).toHaveURL(new RegExp(`/sales-orders/${id}$`))
    await page.getByRole('button',{name:'Cancel Booking',exact:true}).click()
    await page.getByLabel('Cancellation reason',{exact:true}).fill('Replace the equipment booking')
    await page.getByRole('button',{name:'Cancel order',exact:true}).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByRole('tab',{name:'Units',exact:true}).click()
    await expect(page.getByText('Released',{exact:true})).toBeVisible()
    expect((await json(context,`/api/sales-orders/${id}`)).reference).toBe(order.reference)
    await page.goto('/sales-orders')
    await page.getByRole('textbox',{name:'Search orders',exact:true}).fill(order.reference)
    await expect(page.getByRole('link',{name:'Equipment booking',exact:true})).toBeVisible()
    expect((await json(context,`/api/sales-orders?q=${order.reference}`)).total).toBe(1)
    await page.setViewportSize({width:390,height:844})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:test.info().outputPath('booking-reference-search-mobile.png'),fullPage:true,animations:'disabled'})
  }finally{await context.close();await f.db.end()}
})

test("paid order date correction requires a second user's approval", async ({ browser }) => {
  test.setTimeout(120_000)
  const f = await seed(), admin = await login(browser, f.origin, f.users.admin.email)
  const { page, context } = admin
  try {
    await f.db.query(`INSERT INTO "TenantModule" ("tenantId",key,allowed,enabled,"updatedAt")
      VALUES ($1,'salesOrders',true,true,now()),($1,'receivables',true,true,now())`, [f.slug])
    const buyer = await json(context,'/api/crm/contacts',201,'POST',{name:'QA agreement date buyer'})
    const pipeline = await json(context,'/api/crm/pipelines',201,'POST',{name:'QA date review',stages:[
      {name:'Open',kind:'OPEN',probability:10,color:'#123456'}, {name:'Won',kind:'WON',probability:100,color:'#00aa00'},
      {name:'Lost',kind:'LOST',probability:0,color:'#aa0000'}]})
    const deal = await json(context,'/api/crm/opportunities',201,'POST',{title:'QA agreement',contactId:buyer.id,
      assignedUserId:f.users.manager.id,pipelineId:pipeline.id,stageId:pipeline.stages[0].id,amount:'100',currency:'INR',expectedCloseOn:'2027-01-01'})
    const quote = await json(context,`/api/crm/opportunities/${deal.id}/quotations`,201,'POST',{content:{
      ...structuredClone(emptyQuotationContent),supplierName:'QA Industries',currency:'INR',
      lines:[{description:'Service',quantity:'1',unit:'each',rate:'100'}]}})
    const order = await json(context,'/api/sales-orders',200,'POST',{quotationId:quote.id,revision:1,orderedOn:'2026-02-10'})
    const path = '/sales-orders/' + order.id, api = '/api' + path
    await json(context,api,200,'PATCH',{action:'confirm',version:1})
    await json(context,api+'/receivables',200,'POST',{dueDates:['2026-02-10']})
    await json(context,api+'/receivables/payments',200,'POST',{requestKey:crypto.randomUUID(),version:1,amount:'30',
      receivedOn:'2026-02-01',method:'BANK_TRANSFER',reference:'QA-ADVANCE',note:''})
    await page.goto(path)
    await page.getByRole('button',{name:'Actions',exact:true}).click()
    await page.getByRole('menuitem',{name:'Correct order date'}).click()
    await page.getByLabel('New order date').fill('06/02/2026')
    await expect(page.getByText(/predates this order date/)).toBeVisible()
    await page.getByLabel('Reason for correction').fill('Source agreement checked')
    await page.getByRole('button',{name:'Request approval'}).click()
    await expect(page.getByText(/correction awaiting review/)).toBeVisible()
    expect((await json(context,api)).orderedOn.slice(0,10)).toBe('2026-02-10')
    const reviewer = await login(browser,f.origin,f.users.manager.email)
    try {
      const review = reviewer.page
      await review.goto(path)
      await review.getByRole('button',{name:'Actions',exact:true}).click()
      await review.getByRole('menuitem',{name:'Correct order date'}).click()
      await expect(review.getByText('Source agreement checked')).toBeVisible()
      await review.getByLabel('Decision reason').fill('Independently verified')
      await review.screenshot({path:test.info().outputPath('date-review.png'),animations:'disabled'})
      await review.getByRole('button',{name:'Approve correction'}).click()
      await expect(review.getByText('Correction approved.',{exact:true})).toBeVisible()
      expect((await json(context,api)).orderedOn.slice(0,10)).toBe('2026-02-06')
    } finally { await reviewer.context.close() }
  } finally { await context.close(); await f.db.end() }
})

test("applicant and extra charge amendment requires independent approval before receivables", async ({ browser }) => {
  test.setTimeout(120_000)
  const f = await seed(), admin = await login(browser, f.origin, f.users.admin.email)
  const { context } = admin
  try {
    await f.db.query(`INSERT INTO "TenantModule" ("tenantId",key,allowed,enabled,"updatedAt")
      VALUES ($1,'salesOrders',true,true,now()),($1,'receivables',true,true,now())`, [f.slug])
    const buyer = await json(context,'/api/crm/contacts',201,'POST',{name:'QA Buyer'})
    const pipeline = await json(context,'/api/crm/pipelines',201,'POST',{name:'QA approval',stages:[
      {name:'Open',kind:'OPEN',probability:10,color:'#123456'}, {name:'Won',kind:'WON',probability:100,color:'#00aa00'},
      {name:'Lost',kind:'LOST',probability:0,color:'#aa0000'}]})
    const deal = await json(context,'/api/crm/opportunities',201,'POST',{title:'QA agreement',contactId:buyer.id,
      assignedUserId:f.users.manager.id,pipelineId:pipeline.id,stageId:pipeline.stages[0].id,amount:'100',currency:'INR',expectedCloseOn:'2027-01-01'})
    const quote = await json(context,`/api/crm/opportunities/${deal.id}/quotations`,201,'POST',{content:{
      ...structuredClone(emptyQuotationContent),supplierName:'QA Industries',currency:'INR',
      charges:[{label:'Registration',group:'',kind:'PERCENT',basis:'BASE',value:'5',included:false,due:'At deed'}],
      lines:[{description:'Service',quantity:'1',unit:'each',rate:'100'}]}})
    const order = await json(context,'/api/sales-orders',200,'POST',{quotationId:quote.id,revision:1,orderedOn:'2026-02-10'})
    const path = '/sales-orders/' + order.id, api = '/api' + path
    await json(context,api,200,'PATCH',{action:'confirm',version:1})
    const applicant = await json(context,'/api/crm/contacts',201,'POST',{name:'QA Coapplicant'})
    const participants = '/api/crm/opportunities/' + deal.id + '/participants'
    await json(context,participants,200,'PUT',{version:(await json(context,participants)).version,
      participants:[{role:'ADDITIONAL_CUSTOMER',party:{kind:'PERSON',id:applicant.id}}]})
    const role = await json(context,'/api/access/roles',201,'POST',{name:'QA amendment requester',moduleKey:'all',
      permissions:['salesOrders.read','salesOrders.confirm','salesOrders.request','opportunities.read','contacts.read','quotations.read']})
    await assignProfiles(context,f.users.manager.id,[role.id],{salesRecordScope:'ALL'})
    const requester = await login(browser,f.origin,f.users.manager.email)
    try {
      const page = requester.page
      await json(requester.context,api+'/date-corrections',403)
      const access = (await json(requester.context,api)).recordAccess.permissions
      expect(access['salesOrders.edit']).toBe(false)
      expect(access['salesOrders.approve']).toBe(false)
      expect(access['salesOrders.request']).toBe(true)
      await page.goto(path)
      await page.getByRole('button',{name:'Actions',exact:true}).click()
      await expect(page.getByRole('menuitem',{name:/order date/})).toHaveCount(0)
      await page.getByRole('menuitem',{name:'Amend applicants and charges'}).click()
      await page.getByLabel('Add QA Coapplicant').check()
      await page.getByLabel('New amount for Registration').fill('10')
      await page.getByLabel('Source reference').fill('Booking record 119')
      await page.getByRole('dialog').getByLabel('Reason').fill('Align with original schedule')
      await page.screenshot({path:test.info().outputPath('request.png'),animations:'disabled'})
      await page.setViewportSize({width:390,height:844})
      expect(await page.getByRole('dialog').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await page.screenshot({path:test.info().outputPath('mobile.png'),animations:'disabled'})
      await page.getByRole('button',{name:'Request amendment'}).click()
      await expect(page.getByText(/Amendment awaiting review/)).toBeVisible()
      expect((await json(context,api)).snapshot.calculation.extras).toBe('5.00')
      const request = await json(requester.context,api+'/amendments')
      await json(requester.context,api+'/amendments',403,'POST',{action:'APPROVE',version:request.version,proposalId:request.pending.id,
        impactHash:request.impactHash,requestKey:crypto.randomUUID(),reason:'No approval access'})
    } finally { await requester.context.close() }
    const review = admin.page
    await review.goto(path)
    await review.getByRole('button',{name:'Actions',exact:true}).click()
    await review.getByRole('menuitem',{name:'Amend applicants and charges'}).click()
    await expect(review.getByRole('dialog').getByText(/QA Coapplicant/)).toBeVisible()
    await review.getByRole('dialog').getByLabel('Reason').fill('Checked original schedule')
    await review.screenshot({path:test.info().outputPath('review.png'),animations:'disabled'})
    await review.getByRole('button',{name:'Approve amendment'}).click()
    await expect(review.getByText('Amendment approved.',{exact:true})).toBeVisible()
    const saved = await json(context,api)
    expect(saved.snapshot.calculation.extras).toBe('10.00')
    expect(saved.snapshot.participants.participants.length).toBe(2)
    expect(saved.amendments.length).toBe(2)
    await json(context,api+'/receivables',200,'POST',{dueDates:['2026-02-10',null]})
    await json(context,api+'/amendments',409)
  } finally { await context.close(); await f.db.end() }
})
