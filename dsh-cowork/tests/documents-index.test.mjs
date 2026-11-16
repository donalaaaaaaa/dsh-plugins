import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, mkdir, writeFile, unlink, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createDocuments} from '../lib/documents.js'

test('the index tracks edited, deleted and nested results without changing stable identities', async t => {
  const root = await mkdtemp(join(tmpdir(), 'cowork-index-'))
  t.after(() => rm(root, {recursive: true, force: true}))
  const docs = createDocuments({root})
  await docs.scan()
  await writeFile(join(root, 'results', 'report.md'), 'a')
  const first = (await docs.scan())[0]
  await writeFile(join(root, 'results', 'report.md'), 'updated report')
  await mkdir(join(root, 'results', 'nested'))
  await writeFile(join(root, 'results', 'nested', 'second.md'), 'second')
  const next = await docs.scan()
  assert.equal(next.find(item => item.id === first.id).bytes, 14)
  assert.ok(next.some(item => item.relativePath === 'nested/second.md'))
  await unlink(join(root, 'results', 'report.md'))
  assert.equal((await docs.scan()).some(item => item.id === first.id), false)
})
