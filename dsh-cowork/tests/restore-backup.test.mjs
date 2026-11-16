import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, access } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createDataStore, restoreSnapshot } from '../lib/data-store.js'
const base=await mkdtemp(join(tmpdir(),'cowork-restore-'))
const store=createDataStore({filesRoot:join(base,'files'),backupRoot:join(base,'snapshots'),dshHome:join(base,'dsh')})
await store.saveFile('中文.txt',Buffer.from('可恢复备份'))
const snapshot=await store.snapshot()
const result=await restoreSnapshot(snapshot.path,join(base,'restored'))
assert.equal(result.files,1)
assert.equal(await readFile(join(base,'restored','files','中文.txt'),'utf8'),'可恢复备份')
await assert.rejects(restoreSnapshot(snapshot.path,join(base,'restored')),/exists/)
await writeFile(join(snapshot.path,'files','中文.txt'),'tampered')
await assert.rejects(restoreSnapshot(snapshot.path,join(base,'tampered')),/hash|integrity/i)
await assert.rejects(access(join(base,'tampered')))
const manifest=JSON.parse(await readFile(join(snapshot.path,'manifest.json')))
manifest.files[0].path='../escape'
await writeFile(join(snapshot.path,'manifest.json'),JSON.stringify(manifest))
await assert.rejects(restoreSnapshot(snapshot.path,join(base,'escape')),/path/i)
console.log('backup restore, integrity, path and destination protection tests passed')
