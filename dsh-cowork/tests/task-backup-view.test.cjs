const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')

test('a continued task is backed up only when the snapshot covers its latest event',()=>{
 let registration
 const window={__ModuleLoader__:{load:value=>{registration=value}}}
 // Expose the existing component within the test VM without changing its production exports.
 const source=fs.readFileSync('lib/client.js','utf8').replace('function DataPanel(', 'window.testTaskWorkspace = TaskWorkspace; function DataPanel(')
 vm.runInNewContext(source,{window})
 registration.factory(()=>({createElement:(...args)=>args,useState:value=>[value,()=>{}],useEffect:()=>{}}))
 const task={sessionId:'session-continued',title:'Report',inputIds:[],outputPaths:[],status:'completed',lastSeq:100}
 const backup={kind:'backup',state:'completed',input:{triggers:[{sessionId:task.sessionId,seq:90}]},completedAt:Date.now()}
 const render=()=>JSON.stringify(window.testTaskWorkspace({documents:[],tasks:[task],jobs:[backup],busy:false}))
 assert.ok(render().includes('尚无该任务的已完成备份'))
 backup.input.triggers[0].seq=100
 assert.ok(render().includes('已备份'))
})
