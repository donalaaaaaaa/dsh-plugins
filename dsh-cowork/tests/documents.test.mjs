import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createDocuments} from '../lib/documents.js'
const root=await mkdtemp(join(tmpdir(),'cowork-docs-'))
const docs=createDocuments({root,python:'/data/claude/tools/cowork-python-v060/bin/python',parser:new URL('../scripts/parse-document.py',import.meta.url).pathname})
const item=await docs.save('中文 笔记.md',Buffer.from('# 文档\n这是实验内容。'))
assert.equal((await docs.preview(item.id)).text,'# 文档\n这是实验内容。')
await docs.rename(item.id,'新名字.md');assert.equal((await docs.list())[0].name,'新名字.md')
assert.ok((await docs.preview(item.id)).text.includes('实验'))
await assert.rejects(docs.rename(item.id,'../escape.md'))
await assert.rejects(docs.save('新名字.md',Buffer.from('overwrite')),/exists/)
const binary=await docs.save('opaque.bin',Buffer.from([0,1,2]));assert.equal((await docs.preview(binary.id)).status,'unsupported')
await assert.rejects(docs.save('.credentials.yaml',Buffer.from('secret')))
console.log('document persistence, preview, stable identity rename and validation passed')
