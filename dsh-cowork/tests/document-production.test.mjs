import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createDocuments} from '../lib/documents.js'

test('long text advertises truncation and supports reading later segments', async t=>{
  const root=await mkdtemp(join(tmpdir(),'cowork-long-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const docs=createDocuments({root})
  const item=await docs.save('long.md',Buffer.from('first '.repeat(35000)+'THE_END'))
  const preview=await docs.preview(item.id)
  assert.equal(preview.truncated,true)
  assert.ok(preview.totalPages>1)
  const last=await docs.preview(item.id,{page:preview.totalPages})
  assert.ok(last.text.includes('THE_END'))
})

test('Markdown export produces a DOCX result linked to its source',async t=>{
  const root=await mkdtemp(join(tmpdir(),'cowork-export-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const docs=createDocuments({root})
  const source=await docs.save('report.md',Buffer.from('# 报告\n\n- 第一条\n\n[来源](https://example.com/reference)'))
  const exported=await docs.exportDocx(source.id)
  const bytes=await docs.bytes(exported.id)
  assert.equal(bytes.subarray(0,2).toString(),'PK')
  assert.equal(exported.category,'result')
  assert.equal(exported.sourceDocumentId,source.id)
})
