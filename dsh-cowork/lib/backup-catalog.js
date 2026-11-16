import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

const command = promisify(execFile)
const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id)

export function createBackupCatalog({store, readLocal, run = command, now = Date.now, ttl = 60000}) {
  let cache, pending
  const known = new Map()
  const remember = item => { known.set(`${item.id}|${item.sourceRemote || ''}`, item); return item }
  async function list({force = false} = {}) {
    const remote = store.remote.replace(/\/$/, '')
    if (pending) await pending
    if (force || !cache || cache.remote !== remote || now() - cache.at >= ttl) {
      pending = (async () => {
        try {
          const result = await run('rclone', ['lsjson', remote, '--dirs-only', '--max-depth', '1'],
            {timeout: 30000, maxBuffer: 8 * 1024 * 1024})
          const rows = JSON.parse(result.stdout)
          if (!Array.isArray(rows)) throw new Error('Invalid cloud listing')
          cache = {remote, at: now(), error: null, items: rows.filter(row => row.IsDir && validId(row.Name))
            .map(row => remember({id: row.Name, sourceRemote: `${remote}/${row.Name}`,
              createdAt: row.ModTime || null, files: null, localAvailable: false,
              cloudAvailable: true, cloudVerified: false}))}
        } catch {
          cache = {remote, at: now(), items: [], error: '无法读取云端目录，请检查 Google Drive 连接后刷新。'}
        }
      })()
      try { await pending } finally { pending = undefined }
    }
    const items = new Map(cache.items.map(item => [`${item.id}|${item.sourceRemote}`, item]))
    for (const local of await store.listBackups()) {
      const item = remember({...local, localAvailable: true,
        sourceRemote: local.sourceRemote || (local.cloudVerified ? `${remote}/${local.id}` : undefined)})
      const key = `${item.id}|${item.sourceRemote}`
      items.set(key, {...items.get(key), ...item})
    }
    return {items: [...items.values()].sort((a, b) => b.id.localeCompare(a.id)), error: cache.error,
      checkedAt: cache.at, remote}
  }
  async function detail(id, sourceRemote) {
    if (!validId(id)) throw new Error('Invalid snapshot ID')
    await list()
    const key = `${id}|${sourceRemote || ''}`
    let item = known.get(key)
    if (!item && !sourceRemote) item = [...known.values()].find(row => row.id === id && row.localAvailable)
    if (!item) throw new Error('Unknown snapshot source; refresh the backup list')
    let manifest = item.localAvailable ? await readLocal(id) : null
    if (!manifest && item.sourceRemote) {
      const result = await run('rclone', ['cat', `${item.sourceRemote}/manifest.json`],
        {timeout: 30000, maxBuffer: 8 * 1024 * 1024})
      manifest = JSON.parse(result.stdout)
    }
    if (!manifest || ![1, 2].includes(manifest.version) || manifest.id !== id || !Array.isArray(manifest.files)) {
      throw new Error('Invalid backup manifest')
    }
    return {...item, manifest}
  }
  return {list, detail, invalidate() { cache = undefined }}
}
