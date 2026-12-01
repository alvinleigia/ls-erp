/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test'),assert=require('node:assert/strict')
const {bulkAssign,bulkAssignmentSchema}=require('../platform/assignments/bulk.ts')
const {BusinessError}=require('../platform/policy.ts')
require('../lib/logger.ts').logger.error=()=>{}
const input={assignedUserId:'staff',records:[{id:'a',version:1},{id:'b',version:2},{id:'c',version:3}]}
test('bulk assignment bounds and distinct optimistic versions are mandatory',()=>{
 for(const value of [{...input,records:[]},{...input,records:Array.from({length:21},(_,i)=>({id:String(i),version:1}))},{...input,records:[input.records[0],input.records[0]]},{...input,records:[{id:'a',version:0}]},{...input,tenantId:'forged'},{...input,records:[{id:'a',version:1,salesTeamId:'forged'}]}])assert.equal(bulkAssignmentSchema.safeParse(value).success,false)
 assert(bulkAssignmentSchema.safeParse(input).success)
})
test('global authorization precedes every callback',async()=>{let calls=0;await assert.rejects(bulkAssign(input,async()=>{throw new BusinessError(403,'Denied')},async()=>{calls++}),e=>e.status===403);assert.equal(calls,0)})
test('expected conflicts skip one row, retain successful and unchanged outcomes',async()=>{
 const result=await bulkAssign(input,async()=>{},async r=>{if(r.id==='b')throw new BusinessError(409,'Changed');return{status:r.id==='c'?'unchanged':'assigned',version:r.version+1}})
 assert.equal(result.interrupted,false);assert.deepEqual(result.results.map(r=>r.status),['assigned','skipped','unchanged']);assert.equal(result.results[1].message,'Changed')
})
test('unexpected failure stops remaining writes and never exposes database details',async()=>{
 const calls=[],result=await bulkAssign(input,async()=>{},async r=>{calls.push(r.id);if(r.id==='b')throw Error('private database details');return{status:'assigned',version:2}})
 assert(result.interrupted);assert.deepEqual(calls,['a','b']);assert.deepEqual(result.results.map(r=>r.status),['assigned','notProcessed','notProcessed']);assert(!JSON.stringify(result).includes('private database'))
})
