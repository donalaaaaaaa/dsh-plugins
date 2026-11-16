const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
let registration
const calls = [], effects=[]
const react = { createElement: (...args) => args, useEffect: fn => effects.push(fn) }
vm.runInNewContext(fs.readFileSync('lib/client.js', 'utf8'), {crypto:require('node:crypto').webcrypto,fetch:()=>Promise.resolve({json:async()=>({})}),window:{__ModuleLoader__:{load:r=>registration=r}}})
assert.equal(registration.id, 'dsh-cowork-code-prototype')
const plugin=registration.factory(name=>{assert.equal(name,'react');return react})
assert.ok(plugin.inject.includes('remote.session'),'Native rename namespace must be declared before use')
let prompted
plugin.apply({slots:{inject:(key,cb)=>cb(),register:(options,component)=>calls.push({options,component})},layout:{selectPanel:v=>calls.push({selection:v})},sessions:{},workspaces:{},
 remote:{session:{prompt:async input=>{prompted=input;return {ok:true}}}},uiWorkspace:{openSession:()=>{}}})
for(const key of ['cowork-demo-preview','code-conversation']) {
 const entry=calls.find(x=>x.options?.key===key)
 entry.component(entry.options.inject())
 effects.pop()()
  assert.equal(calls.at(-1).selection,key==='cowork-demo-preview'?'cowork-data':null)
}
assert.ok(calls.some(x=>x.options?.label==='数据与备份'))
assert.ok(!fs.readFileSync('lib/client.js','utf8').includes("renderSlot('main.conversation'"), 'Native session is selected through its owner')
console.log('Cowork/Code native navigation and data panel contracts passed')
const panel=calls.find(x=>x.options?.key==='cowork-data')
panel.options.inject().resumeSession('session-stopped').then(()=>{
 assert.ok(prompted.content.some(part=>part.type==='text'&&part.text.trim()),'Continue paused/stopped tasks with an admitted native user prompt')
 console.log('Stopped task continuation uses a nonempty native prompt')
}).catch(error=>{console.error(error);process.exitCode=1})
