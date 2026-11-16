import assert from 'node:assert/strict'
import {mkdtemp,symlink,writeFile,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createDocuments} from '../lib/documents.js'
const root=await mkdtemp(join(tmpdir(),'cowork-links-'));const docs=createDocuments({root,parser:new URL('../scripts/parse-document.py',import.meta.url).pathname});const item=await docs.save('note.txt',Buffer.from('source'));const outside=join(root,'outside.txt');await writeFile(outside,'not exposed')
const {unlink}=await import('node:fs/promises');await unlink(join(root,'files','note.txt'));await symlink(outside,join(root,'files','note.txt'));await assert.rejects(docs.bytes(item.id),/unavailable|symlink/i)
console.log('document symlinks cannot expose outside files')
