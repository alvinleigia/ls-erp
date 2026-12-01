/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict')
const {datasetSchema,datasetKinds,datasetHref,parseDataset,datasetPeriodLabel}=require('../platform/reporting/record-dataset.ts')
const {cleanListLocation,isListReturnNavigation,rememberedListHref}=require('../lib/list-navigation.ts')
const base={from:'2026-11-30',through:'2026-12-06'}
test('every dashboard selection routes to its owning module with typed conditions',()=>{
 for(const [resource,kinds] of Object.entries(datasetKinds))for(const kind of kinds){const href=datasetHref({...base,kind,responsibleType:'external',introducedByCollaboratorId:'partner'}),url=new URL(href,'https://test.invalid'),value=parseDataset(url.searchParams.get('dataset'),resource);assert.equal(url.pathname,'/crm/'+resource);assert.equal(value.kind,kind);assert.equal(value.responsibleType,'external');assert.equal(value.introducedByCollaboratorId,'partner');assert.equal(cleanListLocation(href),href)}
})
test('malformed, cross-resource, forged and contradictory selections are rejected',()=>{
 for(const extra of [{kind:'unknown'},{from:'2026-12-07'},{through:'2028-01-01'},{kind:'enquiries',introduction:'unattributed',introducedByCollaboratorId:'partner'},{tenantId:'foreign'},{sql:'TRUE'}])assert.equal(datasetSchema.safeParse({...base,kind:'enquiries',...extra}).success,false)
 assert.throws(()=>parseDataset('{','activities'));assert.throws(()=>parseDataset(JSON.stringify({...base,kind:'pipeline'}),'enquiries'))
})
test('current and completed selections explain their correct time basis',()=>{
 for(const kind of ['pipeline','openActivities','overdueActivities','planDocuments'])assert.equal(datasetPeriodLabel({...base,kind}),'Current position')
 assert.match(datasetPeriodLabel({...base,kind:'completedCalls'}),/^Completed:/);assert.match(datasetPeriodLabel({...base,kind:'won'}),/^Closed:/);assert.match(datasetPeriodLabel({...base,kind:'enquiries'}),/^Created:/)
})
test('fresh navigation never qualifies as a remembered cross-view return',()=>{
 assert.equal(isListReturnNavigation('/dashboard',datasetHref({...base,kind:'completedCalls'})),false)
 assert.equal(isListReturnNavigation('/crm/enquiries','/crm/activities'),false)
 assert.equal(isListReturnNavigation('/crm/activities/id','/crm/activities?scope=visible'),false)
 assert.equal(isListReturnNavigation('/crm/activities/id','/crm/activities'),true)
 assert.equal(isListReturnNavigation('/crm/activities','/crm/activities'),true)
 assert.equal(isListReturnNavigation('/crm/activities-other/id','/crm/activities'),false)
 const href=datasetHref({...base,kind:'completedCalls'}),saved=href+'&l.work-list.pagination='+encodeURIComponent(JSON.stringify({pageIndex:4,pageSize:20}))
 assert.equal(rememberedListHref('/crm/activities',saved),saved)
})
