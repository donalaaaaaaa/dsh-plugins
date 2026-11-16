import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {restoredToolDecision} from '../lib/restored-boundary.js'
const root=await mkdtemp(join(tmpdir(),'cowork-boundary-'));await mkdir(join(root,'results'));await writeFile(join(root,'note.txt'),'text');await symlink('/etc',join(root,'outside'))
assert.equal((await restoredToolDecision(root,{name:'read',arguments:{file_path:'note.txt'}})).kind,'allow')
assert.equal((await restoredToolDecision(root,{name:'write',arguments:{file_path:'results/result.md'}})).kind,'allow')
assert.equal((await restoredToolDecision(root,{name:'read',arguments:{file_path:'/etc/passwd'}})).kind,'deny')
assert.equal((await restoredToolDecision(root,{name:'write',arguments:{file_path:'outside/pwn.txt'}})).kind,'deny')
assert.equal((await restoredToolDecision(root,{name:'bash',arguments:{command:'cat /etc/passwd'}})).kind,'deny')
console.log('restored workspace file and command boundaries passed')
