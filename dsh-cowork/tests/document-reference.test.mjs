import assert from 'node:assert/strict'
import {mkdtemp,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createDocuments} from '../lib/documents.js'
const root=await mkdtemp(join(tmpdir(),'cowork-reference-')),docs=createDocuments({root,parser:new URL('../scripts/parse-document.py',import.meta.url).pathname})
const item=await docs.save('original.md',Buffer.from('Immutable document content'));const reference=await docs.reference(item.id);await docs.rename(item.id,'new.md');assert.equal(await readFile(reference.path,'utf8'),'Immutable document content');assert.ok(reference.textPath);assert.equal((await docs.reference(item.id)).path,reference.path)
console.log('document references remain readable after renaming')
