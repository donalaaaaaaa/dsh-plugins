import assert from 'node:assert/strict'
import { mkdtemp, readFile, mkdir, writeFile, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createDataStore } from '../lib/data-store.js'
const base = await mkdtemp(join(tmpdir(), 'cowork-data-'))
const store = createDataStore({ filesRoot: join(base,'files'), backupRoot: join(base,'backups'), dshHome: join(base,'dsh'), remote: 'gdrive:test-cowork' })
await store.saveFile('笔记.txt', Buffer.from('持久存储测试'))
assert.equal((await readFile(join(base,'files','笔记.txt'))).toString(), '持久存储测试')
await assert.rejects(store.saveFile('笔记.txt', Buffer.from('overwrite')), /exists/)
for (const name of ['../escape', '/tmp/escape', 'a/b', '..', '.env', '.credentials.yaml']) await assert.rejects(store.saveFile(name, Buffer.from('x')))
await symlink('/etc/passwd', join(base,'files','outside.txt'))
assert.equal((await store.listFiles()).some(f => f.name === 'outside.txt'), false)
await mkdir(join(base,'dsh','sessions'), {recursive:true})
await writeFile(join(base,'dsh','sessions','test.jsonl'), '{"type":"user/message"}\n')
await writeFile(join(base,'dsh','.credentials.yaml'), 'SECRET_DO_NOT_BACKUP')
await writeFile(join(base,'files','.env'), 'SECRET_DO_NOT_BACKUP')
await mkdir(join(base,'dsh','storages'),{recursive:true})
await writeFile(join(base,'dsh','storages','cowork-trash.json'),JSON.stringify({version:1,items:[]}))
const snapshot = await store.snapshot()
const manifest = JSON.parse(await readFile(join(snapshot.path, 'manifest.json')))
assert.equal(manifest.files.length, 3)
assert.ok(manifest.files.every(f => f.sha256.length === 64))
assert.ok(manifest.files.some(f=>f.path==='cowork-trash.json'),'Trash journal is included in backup')
assert.ok(manifest.files.every(f => !f.path.includes('credentials') && !f.path.endsWith('.env')))
assert.equal((await store.listBackups()).length, 1)
console.log('data storage, traversal, no overwrite, symlink and backup exclusion tests passed')
