import test from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { apply, inject } from '../index.js'
import {
  SESSION_OVERVIEW_PROJECTION_KEY, SESSION_OVERVIEW_STATE_VERSION,
  initSessionOverview, applySessionOverview, viewSessionOverview,
  createSessionOverviewDefinition, createSessionOverviewSchemas,
} from '../lib/projection.js'

const { stateSchema, viewSchema } = createSessionOverviewSchemas(z)
const header = Object.freeze({ id: 'session-a', createdAt: 1700000000000, cwd: 'C:\\work', agentPreset: 'standard' })
const event = (type, seq, data) => ({ type, seq, time: 1700000000000 + seq, data })
const fold = (events, seed = initSessionOverview(header)) => events.reduce(applySessionOverview, seed)
const present = (seq, files, turn = 1, callId = `call-${seq}`) => event('deliverables/presented', seq, { turn, callId, files })
const request = (seq, tools = undefined, provider = 'provider-a', model = 'model-a') => event('request/header', seq, {
  reason: 'initial', header: { config: { provider, model }, ...(tools === undefined ? {} : { tools }) },
})
const sample = (seq, usage, type = 'assistant/message') => event(type, seq, {
  turn: 1, step: 1, stream: [], ...(usage === undefined ? {} : { usage }),
})

function freeze(value) {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}

test('empty source facts remain unavailable, without environment/profile guesses', () => {
  const state = initSessionOverview()
  const value = viewSessionOverview(state)
  assert.deepEqual(value.environment, {
    sessionId: null, createdAt: null, cwd: null, agentPreset: null,
    provider: null, model: null, title: null, parentSession: null, origin: null,
  })
  assert.deepEqual(value.outputs, { files: [], total: 0 })
  assert.deepEqual(value.changes, { records: [], latest: null })
  assert.deepEqual(value.context, { contextWindow: null, lastUsage: null })
  assert.equal(value.connectors.source, null)
  assert.equal(value.connectors.headerSeq, null)
  assert.equal(value.connectors.health, 'not-probed')
  assert.deepEqual(stateSchema.parse(state), state)
  assert.deepEqual(viewSchema.parse(value), value)
  assert.strictEqual(viewSessionOverview(state), viewSessionOverview(state))
})

test('ignorable/irrelevant events retain state, view and every module reference', () => {
  const state = freeze(initSessionOverview(header))
  for (const item of [
    event('turn/start', 0, { turn: 1 }), event('step/end', 1, { turn: 1, step: 1 }),
    event('plugin:other', 2, { path: 'should-not-appear' }),
    event('tool/result', 3, { meta: { files: [{ path: 'not-presented.txt' }] } }),
    event('model/selection', 4, { provider: 'pending-provider', model: 'pending-model' }),
    sample(5), event('assistant/attempt', 6, { turn: 1, step: 1, stream: [] }),
  ]) {
    item.ignorable = true
    const next = applySessionOverview(state, freeze(item))
    assert.strictEqual(next, state)
    assert.strictEqual(viewSessionOverview(next), state.value)
  }
})

test('environment updates follow durable source fields and preserve unrelated references', () => {
  let state = initSessionOverview(header)
  const outputs = state.value.outputs
  state = applySessionOverview(state, event('working-directory/change', 0, { cwd: 'C:\\other' }))
  state = applySessionOverview(state, event('agent-preset/selected', 1, { agentPreset: 'minimal' }))
  state = applySessionOverview(state, event('session/title', 2, { title: 'Renamed session' }))
  state = applySessionOverview(state, request(3))
  state = applySessionOverview(state, event('request/context', 4, { provider: 'provider-a', model: 'model-a', contextWindow: 64000 }))
  assert.deepEqual(state.value.environment, {
    sessionId: 'session-a', createdAt: 1700000000000, cwd: 'C:\\other', agentPreset: 'minimal',
    provider: 'provider-a', model: 'model-a', title: 'Renamed session', parentSession: null, origin: null,
  })
  assert.equal(state.value.context.contextWindow, 64000)
  assert.strictEqual(state.value.outputs, outputs)
  const same = applySessionOverview(state, event('request/context', 5, { provider: 'provider-a', model: 'model-a', contextWindow: 64000 }))
  assert.strictEqual(same, state)
  const withoutCapacity = applySessionOverview(same, event('request/context', 6, { provider: 'provider-b', model: 'model-b' }))
  assert.equal(withoutCapacity.value.context.contextWindow, null)
  assert.equal(withoutCapacity.value.environment.model, 'model-b')
  assert.deepEqual(stateSchema.parse(withoutCapacity), withoutCapacity)
})

test('only presented declarations become Outputs, with original indexes after deduplication', () => {
  const declaration = present(8, [
    { path: 'C:\\results\\a.txt', description: 'first' },
    { path: 'C:\\results\\a.txt', description: 'latest' },
    { path: 'legacy relative.txt' },
  ])
  const first = fold([declaration])
  assert.deepEqual(first.value.outputs, {
    total: 2,
    files: [
      { path: 'C:\\results\\a.txt', description: 'latest', seq: 8, index: 1, turn: 1, callId: 'call-8' },
      { path: 'legacy relative.txt', description: null, seq: 8, index: 2, turn: 1, callId: 'call-8' },
    ],
  })
  assert.strictEqual(applySessionOverview(first, declaration), first)
  const next = applySessionOverview(first, present(12, [{ path: 'C:\\results\\a.txt', description: 'updated declaration' }], 2))
  assert.equal(next.value.outputs.total, 2)
  assert.deepEqual(next.value.outputs.files.at(-1), {
    path: 'C:\\results\\a.txt', description: 'updated declaration', seq: 12, index: 0, turn: 2, callId: 'call-12',
  })
  assert.equal(first.value.outputs.files[0].description, 'latest')
  assert.deepEqual(stateSchema.parse(next), next)
})

test('file rename/delete tool results do not guess new deliverables or rewrite original open coordinates', () => {
  const state = fold([present(3, [{ path: 'old-name.pdf' }])])
  const unchanged = fold([
    event('tool/call', 4, { name: 'pwsh', arguments: 'Move-Item old-name.pdf new-name.pdf' }),
    event('tool/result', 5, { meta: { path: 'new-name.pdf', deleted: true } }),
    event('tool/call', 6, { name: 'edit', arguments: '{"file_path":"other.txt"}' }),
  ], freeze(state))
  assert.strictEqual(unchanged, state)
  const changedDirectory = applySessionOverview(state, event('working-directory/change', 7, { cwd: 'C:\\later' }))
  assert.strictEqual(changedDirectory.value.outputs, state.value.outputs)
  assert.equal(changedDirectory.value.outputs.files[0].path, 'old-name.pdf')
  assert.equal(changedDirectory.value.outputs.files[0].seq, 3)
  assert.equal(changedDirectory.value.outputs.files[0].index, 0)
})

test('inherited Outputs/Changes are not attributed to the current Session own suffix', () => {
  const inherited = initSessionOverview({ ...header, id: 'child-session', parentSession: 'session-a', origin: 'subagent' }, 10)
  assert.strictEqual(applySessionOverview(inherited, present(4, [{ path: 'parent-only.txt' }])), inherited)
  assert.strictEqual(applySessionOverview(inherited, event('workspace/changes', 9, { turn: 1 })), inherited)
  const own = fold([
    present(10, [{ path: 'child-output.txt' }], 2), event('workspace/changes', 11, { turn: 2 }),
  ], inherited)
  assert.equal(own.value.outputs.total, 1)
  assert.equal(own.value.outputs.files[0].seq, 10)
  assert.deepEqual(own.value.changes, { records: [{ seq: 11, turn: 2 }], latest: { seq: 11, turn: 2 } })
  assert.deepEqual(stateSchema.parse(own), own)
})

test('Connectors summarize latest request schema names, not credentials, configuration or health', () => {
  const names = ['write', 'mcp__beta_server__search', 'mcp__alpha__list', 'mcp__alpha__read', 'mcp__alpha__list']
  const tools = names.map((name) => ({ name, description: 'not-published', parameters: { secret: 'credential-value' } }))
  const req = request(2, tools)
  req.data.header.config.apiKey = 'credential-value'
  req.data.header.headers = { authorization: 'credential-value' }
  const first = fold([req])
  assert.deepEqual(first.value.connectors, {
    servers: [
      { name: 'alpha', tools: ['mcp__alpha__list', 'mcp__alpha__read'], count: 2 },
      { name: 'beta_server', tools: ['mcp__beta_server__search'], count: 1 },
    ],
    toolCount: 4, mcpToolCount: 3, headerSeq: 2, source: 'request/header', health: 'not-probed',
  })
  assert.equal(JSON.stringify(first).includes('credential-value'), false)
  assert.equal(JSON.stringify(first).includes('not-published'), false)
  assert.strictEqual(applySessionOverview(first, req), first)
  const next = applySessionOverview(first, request(4))
  assert.deepEqual(next.value.connectors.servers, [])
  assert.equal(next.value.connectors.toolCount, 0)
  assert.equal(next.value.connectors.source, 'request/header')
  assert.equal(next.value.connectors.headerSeq, 4)
  assert.deepEqual(stateSchema.parse(next), next)
})

test('Changes preserve latest raw announcement per turn; no ephemeral summary totals are invented', () => {
  const one = event('workspace/changes', 5, { turn: 1 })
  const first = fold([one])
  assert.strictEqual(applySessionOverview(first, one), first)
  const next = fold([
    event('workspace/changes', 7, { turn: 1 }), event('workspace/changes', 10, { turn: 2 }),
  ], first)
  assert.deepEqual(next.value.changes, {
    records: [{ seq: 7, turn: 1 }, { seq: 10, turn: 2 }], latest: { seq: 10, turn: 2 },
  })
  assert.equal('total' in next.value.changes.latest, false)
  assert.equal('files' in next.value.changes, false)
  assert.equal('added' in next.value.changes, false)
  assert.deepEqual(first.value.changes.records, [{ seq: 5, turn: 1 }])
})

test('Context preserves final provider usage or last embedded attempt sample without cumulative estimates', () => {
  const usage = { inputTokens: 11, outputTokens: 5, cacheReadTokens: 3, cacheWriteTokens: 2, totalTokens: 21, reasoningTokens: 1 }
  const final = sample(4, usage)
  final.data.stream = [{ type: 'chunk', time: 1, chunk: { type: 'usage', usage: { inputTokens: 999, outputTokens: 999 } } }]
  const first = fold([final])
  assert.deepEqual(first.value.context.lastUsage, { seq: 4, turn: 1, step: 1, ...usage })
  assert.strictEqual(applySessionOverview(first, final), first)
  const attempt = event('assistant/attempt', 7, { turn: 2, step: 3, stream: [
    { type: 'chunk', time: 1, chunk: { type: 'usage', usage: { inputTokens: 1, outputTokens: 1 } } },
    { type: 'text-chunks', time0: 2, index: 0, dt: [0], texts: ['does not become a usage estimate'] },
    { type: 'chunk', time: 3, chunk: { type: 'usage', usage: { inputTokens: 20, outputTokens: 4 } } },
  ] })
  const next = applySessionOverview(first, attempt)
  assert.deepEqual(next.value.context.lastUsage, { seq: 7, turn: 2, step: 3, inputTokens: 20, outputTokens: 4 })
  assert.equal('cumulative' in next.value.context, false)
  assert.equal('pressureTokens' in next.value.context, false)
  assert.deepEqual(stateSchema.parse(next), next)
  assert.equal(first.value.context.lastUsage.inputTokens, 11)
})

test('zero usage is real data; negative, fractional, infinite and unsafe counts fail explicitly', () => {
  const zero = fold([sample(0, { inputTokens: 0, outputTokens: 0 })])
  assert.equal(zero.value.context.lastUsage.inputTokens, 0)
  assert.deepEqual(stateSchema.parse(zero), zero)
  for (const field of ['inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'cacheWriteTokens', 'reasoningTokens']) {
    for (const invalid of [-1, -0, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() => fold([sample(1, { inputTokens: 0, outputTokens: 0, [field]: invalid })]), TypeError)
    }
  }
  for (const invalid of [0, -1, 0.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => fold([event('request/context', 1, { provider: 'p', model: 'm', contextWindow: invalid })]), TypeError)
  }
})

test('malformed consumed data and inconsistent strict schemas are not silently stripped/defaulted', () => {
  assert.throws(() => initSessionOverview({ cwd: 42 }), TypeError)
  assert.throws(() => fold([present(1, [{ path: ' ' }])]), TypeError)
  assert.throws(() => fold([present(1, [{ path: 'a.txt', description: null }])]), TypeError)
  assert.throws(() => fold([request(1, [{ name: '' }])]), TypeError)
  assert.throws(() => fold([request(1, {})]), TypeError)
  assert.throws(() => stateSchema.parse({ ...initSessionOverview(header), surprise: true }))
  const valid = fold([present(2, [{ path: 'a.txt' }])])
  assert.throws(() => viewSchema.parse({ ...valid.value, outputs: { ...valid.value.outputs, total: 99 } }))
  assert.throws(() => viewSchema.parse({ ...valid.value, connectors: { ...valid.value.connectors, source: 'request/header' } }))
  assert.throws(() => viewSchema.parse({ ...valid.value, context: { contextWindow: 0, lastUsage: null } }))
  assert.throws(() => viewSchema.parse({ ...valid.value, changes: { records: [], latest: { seq: 2, turn: 1 } } }))
  assert.throws(() => stateSchema.parse({ ...valid, inheritedEventCount: 3 }))
})

test('pure replay and a detached checkpoint followed by tail replay produce the same schema-valid view', () => {
  const events = freeze([
    request(0, [{ name: 'mcp__server__tool' }]),
    event('request/context', 1, { provider: 'provider-a', model: 'model-a', contextWindow: 32000 }),
    present(2, [{ path: 'report.docx', description: 'Report' }]),
    sample(3, { inputTokens: 100, outputTokens: 30 }),
    event('workspace/changes', 4, { turn: 1 }),
    event('working-directory/change', 5, { cwd: 'C:\\new-work' }),
    present(6, [{ path: 'report.docx', description: 'Revised report' }], 2),
    event('workspace/changes', 7, { turn: 2 }),
  ])
  const initial = freeze(initSessionOverview(header))
  const originalJson = JSON.stringify(initial)
  const full = fold(events, initial)
  const checkpoint = stateSchema.parse(JSON.parse(JSON.stringify(fold(events.slice(0, 4), initial))))
  const restored = fold(events.slice(4), freeze(checkpoint))
  assert.equal(JSON.stringify(initial), originalJson)
  assert.deepEqual(restored, full)
  assert.deepEqual(stateSchema.parse(full), full)
  assert.deepEqual(viewSchema.parse(viewSessionOverview(full)), full.value)
})

test('definition has explicit version, real schemas and allocation-free detail-only wire view', () => {
  const definition = createSessionOverviewDefinition(z)
  assert.equal(definition.key, SESSION_OVERVIEW_PROJECTION_KEY)
  assert.equal(definition.stateVersion, SESSION_OVERVIEW_STATE_VERSION)
  assert.equal(definition.wire.summary, false)
  assert.equal(typeof definition.stateSchema.parse, 'function')
  assert.equal(typeof definition.wire.viewSchema.parse, 'function')
  const state = definition.init(header, 0)
  assert.strictEqual(definition.wire.view(state), state.value)
  assert.strictEqual(definition.wire.view(state), definition.wire.view(state))
})

test('Host activation awaits the registry ready handle before retaining its cleanup', async () => {
  const registered = Promise.withResolvers()
  const ready = Promise.withResolvers()
  const effects = []
  let disposed = 0
  let settled = false
  const ctx = {
    sessionProjections: { register(definition) {
      assert.equal(definition.key, 'sessionOverview')
      registered.resolve()
      return ready.promise
    } },
    effect(factory) { effects.push(factory()) },
  }
  assert.deepEqual(inject, ['sessionProjections'])
  const activation = apply(ctx).then(() => { settled = true })
  await registered.promise
  assert.equal(settled, false)
  assert.equal(effects.length, 0)
  ready.resolve({ async dispose() { disposed++ } })
  await activation
  assert.equal(effects.length, 1)
  await effects[0]()
  assert.equal(disposed, 1)
})
