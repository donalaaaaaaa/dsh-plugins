import assert from 'node:assert/strict'
import test from 'node:test'
import { planImportBatch, pluginUpdateMatcher } from '../lib/import-preview.js'
import { normalizeDiscovered, normalizeStored, publicServer } from '../lib/servers.js'

const raw = { command: 'fixture', args: ['--token', 'FAKE_SECRET'], env: { TOKEN: 'FAKE_SECRET' } }
const first = normalizeDiscovered('Codex', '/source', 'docs', { ...raw, enabledTools: ['browse'] })
const second = normalizeDiscovered('Codex', '/other', 'one more', { ...raw, enabledTools: [] })
const blocked = { key: 'blocked', source: 'Codex', sourcePath: '/blocked', name: 'auth', importBlock: { code: 'unsupported-auth', message: 'Configure a credential in DSH first.' } }
const base = { servers: [], reservedNames: new Set(['docs']), discovered: [first, second, blocked], activationMode: 'on_demand' }

test('batch preview masks connection details, allocates unique names and keeps private credentials only for the save', () => {
  const plan = planImportBatch({ ...base, keys: [first.key, second.key] })
  assert.deepEqual(plan.previews.map(item => [item.serverName, item.status, item.renamed]), [['docs_2', 'ready', true], ['one_more', 'ready', true]])
  assert.deepEqual(plan.previews[0].args, ['--token', '[redacted]'])
  assert.deepEqual(plan.previews[1].enabledTools, [])
  assert.ok(!JSON.stringify(plan.previews).includes('FAKE_SECRET'))
  assert.deepEqual(plan.candidates.map(item => item.activationMode), ['on_demand', 'on_demand'])
  assert.deepEqual(plan.candidates.map(item => item.env.TOKEN), ['FAKE_SECRET', 'FAKE_SECRET'])
  assert.equal(base.reservedNames.size, 1)
})

test('duplicates by source or selected connection and blocked items suppress every save candidate', () => {
  const plan = planImportBatch({ ...base, keys: [first.key, first.key, blocked.key, 'missing'] })
  assert.deepEqual(plan.previews.map(item => item.status), ['ready', 'duplicate', 'blocked', 'blocked'])
  assert.deepEqual(plan.previews.map(item => item.reasonCode), [undefined, 'already_imported', 'unsupported-auth', 'not_found'])
  assert.deepEqual(plan.candidates, [])
  const selected = planImportBatch({ ...base, keys: [first.key] }).candidates[0]
  const edited = { ...selected, command: 'changed' }
  assert.equal(planImportBatch({ ...base, keys: [first.key], servers: [edited] }).previews[0].status, 'duplicate')
})

const plugin = (version, name, config, id = 'docs@work') => ({
  ...normalizeDiscovered('Codex plugin', `/codex/plugins/cache/work/docs/${version}/.mcp.json`, name, config),
  pluginId: id, pluginVersion: version, pluginState: 'installed',
})

test('a plugin update remains matched after label and namespace edits and reports only safe differences', () => {
  const before = plugin('1.9.0', 'original.name', { command: 'old', cwd: '/v1', args: ['--token', 'FAKE_OLD'], enabledTools: ['read'] })
  const first = planImportBatch({ ...base, discovered: [before], keys: [before.key] }).candidates[0]
  const saved = normalizeStored({ ...first, serverName: 'customized', label: 'My label' })
  assert.equal(saved.sourceServerName, 'original.name'); assert.equal(publicServer(saved).pluginVersion, '1.9.0')
  const newer = plugin('1.10.0', 'original.name', { url: 'https://docs.test/mcp?token=FAKE_NEW', enabledTools: [], disabledTools: ['write'] })
  const { previews, candidates } = planImportBatch({ ...base, discovered: [newer], keys: [newer.key], servers: [saved] })
  assert.deepEqual(candidates, []); assert.equal(previews[0].status, 'duplicate')
  const update = previews[0].pluginUpdate
  assert.equal(update.previousVersion, '1.9.0'); assert.equal(update.currentVersion, '1.10.0')
  assert.deepEqual(update.changes.map(v => v.field), ['transport','command','args','cwd','url','enabledTools','disabledTools'])
  assert.equal(update.changes.find(v => v.field === 'url').redacted, true)
  assert.deepEqual(update.changes.find(v => v.field === 'enabledTools'), { field: 'enabledTools', previous: ['read'], current: [] })
  assert.ok(!JSON.stringify(update).includes('FAKE_'))
  assert.equal(pluginUpdateMatcher([saved])(plugin('1.10.0', 'sibling', raw)), null)
  assert.equal(pluginUpdateMatcher([saved])(plugin('1.10.0', 'original.name', raw, 'docs@other')), null)
})

test('legacy Codex rows compare only with a matching cache component and plausible original namespace', () => {
  const row = normalizeStored({ ...raw, serverName: 'remote_docs', label: 'remote.docs', source: 'Codex plugin',
    sourcePath: 'D:\\alt-home\\plugins\\cache\\work\\docs\\1.2.0\\.mcp.json' })
  const incoming = plugin('1.3.0', 'remote.docs', { ...raw, enabledTools: [] })
  const compared = pluginUpdateMatcher([row])(incoming)
  assert.equal(compared.previousVersion, '1.2.0')
  assert.deepEqual(compared.changes, [{ field:'enabledTools', previous:null, current:[] }])
  assert.equal(pluginUpdateMatcher([{ ...row, serverName: 'remote_docs_2' }])(incoming).previousVersion, '1.2.0')
  assert.equal(pluginUpdateMatcher([{ ...row, label:'edited' }])(incoming), null)
  assert.equal(pluginUpdateMatcher([row])({ ...incoming, sourcePath:'/home/plugins/cache/work/docs/1.3.0/other.json' }), null)
})
