import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createJobs} from '../lib/jobs.js'
const root=await mkdtemp(join(tmpdir(),'cowork-crash-')),module=new URL('../lib/jobs.js',import.meta.url).href
const script=`import {createJobs} from ${JSON.stringify(module)};const jobs=await createJobs({root:${JSON.stringify(root)},quietMs:0,handlers:{backup:async(job,stage)=>{await stage('uploading',{snapshot:{id:'persisted-snapshot',path:'/retained'}});console.log('PERSISTED');await new Promise(()=>{})}}});setInterval(()=>{},1000);await jobs.create('backup');await jobs.tick()`
const child=spawn(process.execPath,['--input-type=module','-e',script],{stdio:['ignore','pipe','inherit']})
await new Promise((yes,no)=>{child.stdout.on('data',chunk=>{if(String(chunk).includes('PERSISTED'))yes()});child.on('exit',()=>no(new Error('Child exited before persistence')))})
child.kill('SIGKILL');await new Promise(yes=>child.once('exit',(code,signal)=>{assert.equal(signal,'SIGKILL');yes()}))
const jobs=await createJobs({root,handlers:{backup:async(job)=>{assert.equal(job.snapshot.id,'persisted-snapshot');return {verified:true}}}})
await jobs.tick();assert.equal(jobs.list()[0].state,'completed');await jobs.close()
console.log('actual process termination preserves snapshot and queue for restart')
