import assert from 'node:assert/strict'
import {mapPath,transformArtifact} from '../lib/session-migration.js'
assert.equal(mapPath('/old/work/notes.txt',[['/old/work','/new/work']]),'/new/work/notes.txt')
assert.equal(mapPath('/old/work-other/x',[['/old/work','/new/work']]),'/old/work-other/x')
const a={header:{id:'session-test',cwd:'/old/work',version:4},inheritedEventCount:0,events:[{type:'user/message',seq:0,data:{content:[{type:'text',text:'Read /old/work/notes.txt'}]}},{type:'tool/call',seq:1,data:{arguments:{file_path:'/old/work/notes.txt'}}}]}
const b=transformArtifact(a,[['/old/work','/new/work']])
assert.equal(b.header.id,a.header.id);assert.equal(b.header.cwd,'/new/work');assert.equal(b.events[0].data.content[0].text,a.events[0].data.content[0].text);assert.equal(b.events[1].data.arguments.file_path,'/new/work/notes.txt');assert.equal(a.header.cwd,'/old/work')
console.log('session identity, event order and structured path migration passed')
