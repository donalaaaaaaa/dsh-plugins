import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createDocuments} from '../lib/documents.js'
import {resolveRuntime} from '../lib/runtime.js'
const root=await mkdtemp(join(tmpdir(),'cowork-formats-')),fixtures=join(root,'fixtures'),docs=createDocuments({root})
try {
 await promisify(execFile)(resolveRuntime().python,[fileURLToPath(new URL('../scripts/make-document-fixtures.py',import.meta.url)),fixtures])
 for(const name of ['brief.txt','brief.md','brief.pdf','brief.docx']){
  const item=await docs.save(name,await readFile(join(fixtures,name))),text=await docs.preview(item.id)
  assert.equal(text.status,'ready');assert.ok(text.text.length>10);assert.ok(text.segments.length)
  if(name==='brief.docx')assert.ok(text.text.indexOf('BEFORE_TABLE')<text.text.indexOf('TABLE_CONTENT')&&text.text.indexOf('TABLE_CONTENT')<text.text.indexOf('AFTER_TABLE'))
 }
 const scan=await docs.save('scan.pdf',await readFile(join(fixtures,'scan.pdf')))
 assert.equal((await docs.preview(scan.id)).status,'needs-ocr')
 console.log('Generated TXT Markdown PDF DOCX fixtures, ordered tables and scanned PDF status passed')
} finally {await rm(root,{recursive:true,force:true})}
