import test from 'node:test'
import assert from 'node:assert/strict'
import {createBackupCatalog} from '../lib/backup-catalog.js'

test('cloud-only snapshots are discoverable and details retain the original remote', async () => {
  const calls = []
  let remote = 'gdrive:first'
  const catalog = createBackupCatalog({
    store: {get remote() { return remote }, listBackups: async () => []},
    readLocal: async () => null,
    run: async (command, args) => {
      calls.push([command, ...args])
      return {stdout: JSON.stringify(args[0] === 'lsjson'
        ? [{IsDir: true, Name: 'snapshot-a'}, {IsDir: true, Name: '../escape'}]
        : {version: 2, id: 'snapshot-a', files: [], source: {documentsRoot: '/docs'}})}
    },
  })
  const first = await catalog.list()
  assert.equal(first.items.length, 1)
  assert.equal(first.items[0].localAvailable, false)
  assert.equal(first.items[0].sourceRemote, 'gdrive:first/snapshot-a')
  await catalog.list()
  assert.equal(calls.length, 1, 'ordinary refresh uses cached cloud listing')
  const detail = await catalog.detail('snapshot-a', 'gdrive:first/snapshot-a')
  assert.equal(detail.manifest.version, 2)
  remote = 'gdrive:second'
  assert.equal(first.items[0].sourceRemote, 'gdrive:first/snapshot-a')
  await assert.rejects(catalog.detail('snapshot-a', 'unknown:outside/snapshot-a'), /Unknown/)
})
