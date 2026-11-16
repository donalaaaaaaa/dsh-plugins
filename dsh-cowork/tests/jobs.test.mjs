import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createJobs} from '../lib/jobs.js'
const root=await mkdtemp(join(tmpdir(),'cowork-jobs-'));let clock=1000,idle=false,calls=0,fail=true
const jobs=await createJobs({root,now:()=>clock,isIdle:()=>idle,quietMs:60000,handlers:{backup:async(job,stage)=>{calls++;await stage('uploading');if(fail)throw new Error('offline');return {verified:true}}}})
await jobs.enqueueBackup({sessionId:'session-a',seq:3})
await jobs.enqueueBackup({sessionId:'session-a',seq:3})
await jobs.enqueueBackup({sessionId:'session-b',seq:4})
assert.equal(jobs.list().length,1);clock+=60001;await jobs.tick();assert.equal(calls,0)
idle=true;await jobs.tick();assert.equal(calls,1);assert.equal(jobs.list()[0].state,'retry-wait');assert.equal(jobs.list()[0].nextAttemptAt,clock+60000)
clock+=60001
const resumed=await createJobs({root,now:()=>clock,isIdle:()=>true,quietMs:60000,handlers:{backup:async()=>{calls++;return {verified:true}}}})
await resumed.tick();assert.equal(resumed.list()[0].state,'completed');assert.equal(calls,2)
await resumed.enqueueBackup({sessionId:'session-a',seq:3});assert.equal(resumed.list().length,1,'completed trigger is durable and deduplicated')
await resumed.enqueueBackup({sessionId:'session-a',seq:5});assert.equal(resumed.list().length,2)
const forced=await resumed.create('restore',{snapshotId:'test'});assert.ok(forced.id)
await resumed.close();await jobs.close()
console.log('durable job dedupe, idle merge, retry and restart tests passed')
