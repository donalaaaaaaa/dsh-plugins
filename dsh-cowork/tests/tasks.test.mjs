import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createTasks} from '../lib/tasks.js'

test('task status and outputs follow native events, preserving input links through restart', async t => {
  const root=await mkdtemp(join(tmpdir(),'cowork-tasks-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const tasks=createTasks({root})
  await tasks.register('session-a',{title:'Read a report',inputIds:['doc-a']})
  const session={id:'session-a',header:{cwd:root}}
  await tasks.event(session,{type:'turn/start',seq:1,data:{turn:1}})
  await tasks.event(session,{type:'tool/call',seq:2,data:{name:'write',callId:'call-a',arguments:JSON.stringify({file_path:join(root,'results','report.md')})}})
  assert.equal((await tasks.list())[0].status,'tool')
  await tasks.event(session,{type:'tool/result',seq:3,data:{message:{toolCallId:'call-a',isError:false}}})
  await tasks.event(session,{type:'turn/end',seq:4,data:{reason:{kind:'completed'}}})
  const restored=createTasks({root}),item=(await restored.list())[0]
  assert.equal(item.status,'completed')
  assert.deepEqual(item.inputIds,['doc-a'])
  assert.deepEqual(item.outputPaths,['report.md'])
  await restored.event(session,{type:'turn/end',seq:5,data:{reason:{kind:'error',error:{code:'TIMEOUT'}}}})
  assert.equal((await restored.list())[0].status,'failed')
})
