import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'

// Use installed host peers, or the caller's read-only extracted host fixture.
// No fake Schema: missing real peers is a test failure, not a silently skipped suite.
const initialDirectory = process.cwd()
if (process.env.MCP_MANAGER_TEST_HOST_ROOT) process.chdir(process.env.MCP_MANAGER_TEST_HOST_ROOT)
const backend = await import('../index.js')
const { Config, createManager, loadHostModule, registerHttpRoutes } = backend
assert.ok(Config, 'Real host Schemastery must resolve; set MCP_MANAGER_TEST_HOST_ROOT to an extracted/installed host package root')
const { isVolatile, updateVolatile } = await loadHostModule('@deepseek-ai/cosmokit')
process.chdir(initialDirectory)

const remote = (patch = {}) => ({ id: 'remote-id', serverName: 'remote', kind: 'remote', transport: 'streamable-http', url: 'https://example.test/mcp', enabled: true, ...patch })
const local = (patch = {}) => ({ id: 'local-id', serverName: 'local', kind: 'local', transport: 'stdio', command: 'node', args: ['@scope/package'], enabled: true, ...patch })
const deferred = () => Promise.withResolvers()
function resolveConfig(raw) {
  const outcome = Config['~standard'].validate(raw)
  assert.equal(outcome.issues, undefined, JSON.stringify(outcome.issues))
  return outcome.value
}

function fixture(servers = [], options = {}) {
  const raw = { servers: structuredClone(servers) }
  const config = resolveConfig(raw)
  const events = new EventEmitter()
  const effects = []
  const toolMap = new Map()
  const mounts = []
  const commits = []
  const editAttempts = []
  const logs = []
  let editorChain = Promise.resolve()
  let activeEdits = 0, maxActiveEdits = 0
  const fiber = { state: 2, uid: 1, effectiveConfig: config }
  const entry = { options: { id: 'mcp-manager', name: '@local/dsh-mcp-manager', config: raw }, fiber }
  fiber.entry = entry
  const nativeEntries = options.nativeEntries || []
  const controls = { failure: '', editBarrier: null, disposeBarrier: null, disposeError: '', autoReady: options.autoReady !== false, settleOnDispose: options.settleOnDispose !== false }
  const editor = {
    entries: () => [entry, ...nativeEntries],
    edit(target, change) {
      const task = editorChain.then(async () => {
        assert.equal(target, entry)
        activeEdits += 1
        maxActiveEdits = Math.max(maxActiveEdits, activeEdits)
        editAttempts.push(target)
        try {
          if (controls.editBarrier) await controls.editBarrier.promise
          if (controls.failure === 'before') throw new Error('disk write failed')
          const before = structuredClone(entry.options.config)
          const next = change(structuredClone(before), options.inherited || {})
          const candidate = resolveConfig(next)
          if (controls.failure === 'after-callback') throw new Error('disk write failed')
          entry.options.config = structuredClone(next)
          updateVolatile(config.servers, candidate.servers)
          events.emit('loader/volatile-update', [['servers']])
          if (controls.failure === 'after-commit') {
            entry.options.config = before
            updateVolatile(config.servers, resolveConfig(before).servers)
            events.emit('loader/volatile-update', [['servers']])
            throw new Error('reconciliation failed; rolled back')
          }
          commits.push(structuredClone(next))
        } finally { activeEdits -= 1 }
      })
      editorChain = task.catch(() => {})
      return task
    },
  }
  const ctx = {
    fiber, config, entry, editor, events,
    get(key) { return key === 'configEditor' ? editor : undefined },
    on(event, listener) { events.on(event, listener) },
    effect(run, label) { const effect = run(); effects.push({ label, effect }); return effect },
    logger: Object.fromEntries(['warn', 'error'].map((level) => [level, (value) => logs.push({ level, value })])),
    tools: { definitions: () => [...toolMap.values()], register(tool) { toolMap.set(tool.name, tool); return () => toolMap.delete(tool.name) } },
    plugin(plugin, mcpConfig) {
      assert.equal(plugin, options.mcpClient || fakeMcpClient)
      assert.equal(mcpConfig.failOnStartupError, true)
      const ready = deferred()
      const record = { config: structuredClone(mcpConfig), ready, disposeCalls: 0, core: null, wrapped: null }
      const core = {
        state: 1, uid: mounts.length + 2,
        await: () => ready.promise,
        async dispose() {
          record.disposeCalls += 1
          if (controls.disposeError) throw new Error(controls.disposeError)
          core.uid = null
          core.state = 5
          events.emit('internal/status', core)
          if (controls.disposeBarrier) await controls.disposeBarrier.promise
          for (const name of toolMap.keys()) if (name.startsWith(`mcp__${mcpConfig.serverName}__`)) toolMap.delete(name)
          core.state = 4
          if (controls.settleOnDispose) ready.resolve(core)
        },
      }
      core.ctx = { fiber: core }
      const wrapped = Object.create(core)
      wrapped.then = (resolve, reject) => ready.promise.then(resolve, reject)
      record.core = core
      record.wrapped = wrapped
      record.succeed = (state = 2) => { core.state = state; events.emit('internal/status', core); ready.resolve(core) }
      record.reject = (error) => { core.state = 3; ready.reject(error) }
      mounts.push(record)
      if (controls.autoReady) queueMicrotask(() => record.succeed())
      return wrapped
    },
  }
  const manager = createManager(ctx, config, { mcpClient: options.mcpUnavailable ? null : options.mcpClient || fakeMcpClient, mcpError: options.mcpUnavailable ? 'MCP module unavailable' : '', discover: options.discover || (() => []) })
  return { manager, ctx, config, entry, editor, toolMap, mounts, commits, editAttempts, controls, logs, get maxActiveEdits() { return maxActiveEdits } }
}
const fakeMcpClient = { name: 'fake-mcp-client', async apply() {} }
const cleanupFixture = (f) => {
  f.controls.editBarrier?.resolve()
  f.controls.disposeBarrier?.resolve()
  return f.manager.dispose()
}
const clean = async (t, f) => { t.after(() => cleanupFixture(f)); await f.manager.whenConnectionsSettled(); return f }

function response() {
  return { status: 0, headers: {}, body: '', writeHead(status, headers = {}) { this.status = status; this.headers = headers }, end(body = '') { this.body = body; this.writableEnded = true } }
}
function httpRequest(method = 'POST', headers = {}) {
  const stream = new EventEmitter()
  stream.method = method
  stream.url = method === 'GET' ? '/dsh-mcp-manager/snapshot' : '/dsh-mcp-manager/action'
  stream.headers = { host: '127.0.0.1:50260', 'content-type': 'application/json', ...headers }
  stream.resume = () => {}
  return stream
}
function routes(manager = { snapshot: () => ({ ok: true, servers: [] }), handleAction: async () => ({ ok: true, servers: [] }) }, allow = true) {
  const registered = new Map(), calls = []
  const inner = {
    webServer: { register(route) { registered.set(route.path, route.handler); return () => registered.delete(route.path) } },
    connection: { isTrusted: () => true, authorizeIndex(req, res) { calls.push(req); if (!allow) { res.writeHead(401); res.end('Unauthorized'); return false } return true } },
    effect(run) { return run() },
  }
  registerHttpRoutes({ inject(required, run) { assert.deepEqual(required, ['webServer', 'connection']); run(inner) } }, manager)
  return { registered, calls, inner }
}
async function invoke(handler, text = '{}', headers = {}) {
  const req = httpRequest('POST', headers), res = response()
  const pending = handler(req, res)
  req.emit('data', Buffer.from(text))
  req.emit('end')
  await pending
  return res
}

test('real host schema creates a volatile reference and snapshot reads it without replacing it', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false })]))
  assert.equal(isVolatile(f.config.servers), true)
  assert.equal(Array.isArray(f.config.servers), false)
  assert.equal(Object.isFrozen(f.config.servers.get()), true)
  assert.equal(f.manager.snapshot().servers.length, 1)
  assert.equal(f.manager.snapshot().servers[0].serverName, 'remote')
  assert.deepEqual(f.manager.snapshot().capabilities, { canPersist: true, canConnect: true })
})

test('real Schema preserves command-only local transport inference without remote defaults', async (t) => {
  const f = await clean(t, fixture([{ id: 'command-only', serverName: 'command_only', command: 'node', enabled: false }]))
  const result = f.manager.snapshot()
  assert.deepEqual(result.configurationErrors, [])
  assert.equal(result.servers[0].transport, 'stdio')
  assert.equal(result.servers[0].kind, 'local')
  assert.equal(result.capabilities.canPersist, true)
})

test('missing stored ids stay deterministic across snapshots, volatile clones and reapply', async (t) => {
  const raw = remote({ id: '', enabled: false })
  const first = await clean(t, fixture([raw]))
  const id = first.manager.snapshot().servers[0].id
  assert.match(id, /^mcp_legacy_/)
  assert.equal(first.manager.snapshot().servers[0].id, id)
  updateVolatile(first.config.servers, resolveConfig({ servers: [structuredClone(raw)] }).servers)
  first.ctx.events.emit('loader/volatile-update', [['servers']])
  await first.manager.whenSynced()
  assert.equal(first.manager.snapshot().servers[0].id, id)
  const second = await clean(t, fixture([structuredClone(raw)]))
  assert.equal(second.manager.snapshot().servers[0].id, id)
  const result = await first.manager.handleAction({ action: 'update', id, patch: { label: 'updated' } })
  assert.equal(result.ok, true)
  assert.equal(first.config.servers.get()[0].id, id)
})

test('add persists through the real volatile contract and returns pending startup promptly', async (t) => {
  const f = fixture([], { autoReady: false })
  t.after(() => f.manager.dispose())
  const reference = f.config.servers
  const result = await f.manager.handleAction({ action: 'add', ...remote({ id: undefined }) })
  assert.equal(result.ok, true)
  assert.equal(result.persisted, true)
  assert.equal(result.server.status, 'connecting')
  assert.equal(f.config.servers, reference)
  assert.equal(isVolatile(reference), true)
  assert.equal(reference.get().length, 1)
  await f.manager.whenSynced()
  assert.equal(f.mounts.length, 1)
  assert.equal(f.mounts[0].core.state, 1)
})

test('concurrent adds and patches are serialized and derive from latest locked config', async (t) => {
  const f = await clean(t, fixture())
  const [a, b] = await Promise.all([
    f.manager.handleAction({ action: 'add', ...remote({ serverName: 'one', url: 'https://one.test', enabled: false }) }),
    f.manager.handleAction({ action: 'add', ...remote({ serverName: 'two', url: 'https://two.test', enabled: false }) }),
  ])
  assert.equal(a.ok, true); assert.equal(b.ok, true)
  assert.deepEqual(f.config.servers.get().map((server) => server.serverName), ['one', 'two'])
  const id = f.manager.snapshot().servers[0].id
  const results = await Promise.all([
    f.manager.handleAction({ action: 'update', id, patch: { label: 'new label' } }),
    f.manager.handleAction({ action: 'update', id, patch: { headers: { Authorization: 'Bearer private' } } }),
  ])
  assert.equal(results.every((result) => result.ok), true)
  assert.equal(f.config.servers.get()[0].label, 'new label')
  assert.equal(f.config.servers.get()[0].headers.Authorization, 'Bearer private')
  assert.equal(f.maxActiveEdits, 1)
})

test('a configuration change arriving before editor callback is preserved rather than overwritten', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false })]))
  f.controls.editBarrier = deferred()
  const action = f.manager.handleAction({ action: 'add', ...remote({ serverName: 'added', enabled: false }) })
  await Promise.resolve(); await Promise.resolve()
  const external = { servers: [remote({ enabled: false }), remote({ id: 'external', serverName: 'external', enabled: false })] }
  f.entry.options.config = structuredClone(external)
  updateVolatile(f.config.servers, resolveConfig(external).servers)
  f.ctx.events.emit('loader/volatile-update', [['servers']])
  f.controls.editBarrier.resolve()
  assert.equal((await action).ok, true)
  assert.deepEqual(f.config.servers.get().map((server) => server.serverName), ['remote', 'external', 'added'])
})

test('duplicate manual names and invalid values fail with stable codes and never save renamed copies', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false }), local({ enabled: false })]))
  assert.equal((await f.manager.handleAction({ action: 'add', ...remote() })).errorCode, 'duplicate_name')
  assert.equal((await f.manager.handleAction({ action: 'update', id: 'local-id', patch: { serverName: 'remote' } })).errorCode, 'duplicate_name')
  for (const [patch, code] of [[{ serverName: 'bad name' }, 'invalid_name'], [{ type: 'sse' }, 'unsupported_transport'], [{ url: 'ftp://example.test' }, 'invalid_url'], [{ headers: { X: 9 } }, 'invalid_headers'], [{ env: { X: {} } }, 'invalid_env']]) {
    assert.equal((await f.manager.handleAction({ action: 'update', id: 'remote-id', patch })).errorCode, code)
  }
  assert.deepEqual(f.manager.snapshot().servers.map((server) => server.serverName), ['remote', 'local'])
  assert.equal(f.commits.length, 0)
})

test('unknown configuration fields are rejected but flat action routing keys remain compatible', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false })]))
  assert.equal((await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { unsupportedOption: true } })).errorCode, 'invalid_field')
  assert.equal((await f.manager.handleAction({ action: 'update', id: 'remote-id', unsupportedOption: true })).errorCode, 'invalid_field')
  assert.equal((await f.manager.handleAction({ action: 'add', server: { serverName: 'new', url: 'https://new.test', unsupportedOption: true } })).errorCode, 'invalid_field')
  const result = await f.manager.handleAction({ action: 'update', id: 'remote-id', key: '', label: 'flat label' })
  assert.equal(result.ok, true)
  assert.equal(f.config.servers.get()[0].label, 'flat label')
  assert.equal(f.commits.length, 1)
})

test('omitted secret records remain intact and only explicit empty objects clear them', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false, env: { TOKEN: 'env-private' }, headers: { Authorization: 'Bearer header-private' } })]))
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { label: 'renamed label' } })
  assert.deepEqual(f.config.servers.get()[0].env, { TOKEN: 'env-private' })
  assert.deepEqual(f.config.servers.get()[0].headers, { Authorization: 'Bearer header-private' })
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { headers: {} } })
  assert.deepEqual(f.config.servers.get()[0].env, { TOKEN: 'env-private' })
  assert.deepEqual(f.config.servers.get()[0].headers, {})
  const snapshot = JSON.stringify(f.manager.snapshot())
  assert.equal(snapshot.includes('env-private'), false)
  assert.equal(snapshot.includes('header-private'), false)
})

test('unknown ids and invalid envelope objects are typed failures, not coercions', async (t) => {
  const f = await clean(t, fixture())
  assert.equal((await f.manager.handleAction({ action: 'remove', id: 'unknown' })).errorCode, 'unknown_server')
  assert.equal((await f.manager.handleAction({ action: 'add', server: null })).errorCode, 'invalid_server')
  assert.equal((await f.manager.handleAction({ action: 'update', patch: [] })).errorCode, 'invalid_server')
  assert.equal((await f.manager.handleAction([])).errorCode, 'invalid_body')
  assert.equal((await f.manager.handleAction({ action: {} })).errorCode, 'unknown_action')
})

test('save failures never remove or restart an existing connection; the queue recovers', async (t) => {
  const f = await clean(t, fixture([remote()]))
  f.controls.failure = 'after-callback'
  const remove = await f.manager.handleAction({ action: 'remove', id: 'remote-id' })
  const edit = await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { url: 'https://next.test/mcp' } })
  await f.manager.whenSynced()
  assert.equal(remove.errorCode, 'persistence_failed')
  assert.equal(edit.errorCode, 'persistence_failed')
  assert.equal(remove.persisted, false)
  assert.equal(f.mounts.length, 1)
  assert.equal(f.mounts[0].disposeCalls, 0)
  assert.equal(f.config.servers.get()[0].url, 'https://example.test/mcp')
  f.controls.failure = ''
  assert.equal((await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { label: 'recovered' } })).ok, true)
})

test('volatile signals emitted during failed editor reconciliation do not tear down the old mount', async (t) => {
  const f = await clean(t, fixture([remote()]))
  f.controls.failure = 'after-commit'
  const result = await f.manager.handleAction({ action: 'disable', id: 'remote-id' })
  await f.manager.whenSynced()
  assert.equal(result.errorCode, 'persistence_failed')
  assert.equal(f.manager.snapshot().servers[0].enabled, true)
  assert.equal(f.mounts[0].disposeCalls, 0)
})

test('unavailable persistence is a refusal, not a memory-only mutation', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false })]))
  f.editor.entries = () => []
  assert.equal(f.manager.snapshot().capabilities.canPersist, false)
  const result = await f.manager.handleAction({ action: 'remove', id: 'remote-id' })
  assert.equal(result.ok, false)
  assert.equal(result.persisted, false)
  assert.equal(result.errorCode, 'persistence_unavailable')
  assert.equal(f.config.servers.get().length, 1)
  assert.equal(f.editAttempts.length, 0)
})

test('missing MCP client still permits durable disabled configurations and advertises inability to connect', async (t) => {
  const f = await clean(t, fixture([], { mcpUnavailable: true }))
  assert.deepEqual(f.manager.snapshot().capabilities, { canPersist: true, canConnect: false })
  const result = await f.manager.handleAction({ action: 'add', ...remote({ enabled: false }) })
  assert.equal(result.persisted, true)
  assert.equal(result.server.status, 'disabled')
  assert.equal(f.mounts.length, 0)
})

test('concurrent mount synchronization starts one fiber even while readiness is pending', async (t) => {
  const f = fixture([remote()], { autoReady: false })
  t.after(() => f.manager.dispose())
  await Promise.all([f.manager.sync(), f.manager.sync(), f.manager.sync()])
  assert.equal(f.mounts.length, 1)
  assert.equal(f.manager.snapshot().servers[0].status, 'connecting')
  f.mounts[0].succeed()
  await f.manager.whenConnectionsSettled()
  assert.equal(f.manager.snapshot().servers[0].status, 'ready')
})

test('startup readiness allows zero tools; tools_registered never claims a live transport probe', async (t) => {
  const f = await clean(t, fixture([remote()]))
  assert.equal(f.manager.snapshot().servers[0].status, 'ready')
  f.toolMap.set('mcp__remote__ping', { name: 'mcp__remote__ping' })
  assert.equal(f.manager.snapshot().servers[0].status, 'tools_registered')
  f.toolMap.clear()
  assert.equal(f.manager.snapshot().servers[0].status, 'ready')
})

test('an inactive awaited fiber is not reported as successful connection', async (t) => {
  const f = fixture([remote()], { autoReady: false })
  t.after(() => f.manager.dispose())
  await f.manager.whenSynced()
  f.mounts[0].succeed(0)
  await f.manager.whenConnectionsSettled()
  assert.equal(f.manager.snapshot().servers[0].status, 'idle')
})

test('readiness rejection exposes a sanitized startup error instead of apparent active success', async (t) => {
  const f = fixture([remote({ headers: { Authorization: 'Bearer credential-secret' } })], { autoReady: false })
  t.after(() => f.manager.dispose())
  await f.manager.whenSynced()
  f.mounts[0].reject(new Error('Startup rejected credential-secret'))
  await f.manager.whenConnectionsSettled()
  const server = f.manager.snapshot().servers[0]
  assert.equal(server.status, 'error')
  assert.match(server.error, /Startup rejected/)
  assert.equal(server.error.includes('credential-secret'), false)
})

test('successful edits return before slow teardown but do not overlap replacement fibers', async (t) => {
  const f = await clean(t, fixture([remote()]))
  f.controls.disposeBarrier = deferred()
  const result = await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { url: 'https://next.test/mcp' } })
  assert.equal(result.persisted, true)
  assert.equal(result.server.status, 'connecting')
  await Promise.resolve()
  assert.equal(f.mounts.length, 1)
  assert.equal(f.mounts[0].disposeCalls, 1)
  f.controls.disposeBarrier.resolve()
  await f.manager.whenConnectionsSettled()
  assert.equal(f.mounts.length, 2)
  assert.equal(f.mounts[1].config.url, 'https://next.test/mcp')
})

test('a remove arriving during slow teardown prevents an obsolete replacement from starting', async (t) => {
  const f = await clean(t, fixture([remote()]))
  f.controls.disposeBarrier = deferred()
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { url: 'https://next.test/mcp' } })
  await f.manager.handleAction({ action: 'remove', id: 'remote-id' })
  f.controls.disposeBarrier.resolve()
  await f.manager.whenConnectionsSettled()
  assert.equal(f.mounts.length, 1)
  assert.equal(f.manager.snapshot().servers.length, 0)
})

test('shutdown during synchronization cannot create a replacement after disposal', async () => {
  const f = fixture([remote()])
  await f.manager.whenConnectionsSettled()
  f.controls.disposeBarrier = deferred()
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { url: 'https://next.test/mcp' } })
  const stopping = f.manager.dispose()
  f.controls.disposeBarrier.resolve()
  await stopping
  assert.equal(f.mounts.length, 1)
  assert.equal((await f.manager.handleAction({ action: 'add', ...remote() })).errorCode, 'plugin_disposed')
})

test('failed teardown blocks a replacement rather than risk duplicate server processes', async (t) => {
  const f = await clean(t, fixture([local()]))
  f.controls.disposeError = 'transport did not stop'
  await f.manager.handleAction({ action: 'update', id: 'local-id', patch: { args: ['new-package'] } })
  await f.manager.whenSynced()
  assert.equal(f.mounts.length, 1)
  assert.equal(f.manager.snapshot().servers[0].status, 'error')
  f.controls.disposeError = ''
})

test('failed teardown of a removed server remains visible as a sanitized lifecycle diagnostic', async (t) => {
  const f = await clean(t, fixture([local({ env: { TOKEN: 'lifecycle-private' }, headers: { 'X-Custom': 'header-private' } })]))
  f.controls.disposeError = 'Transport failed lifecycle-private header-private'
  const result = await f.manager.handleAction({ action: 'remove', id: 'local-id' })
  assert.equal(result.persisted, true)
  await f.manager.whenSynced()
  const snapshot = f.manager.snapshot()
  assert.equal(snapshot.servers.length, 0)
  assert.equal(snapshot.lifecycleErrors.length, 1)
  assert.equal(snapshot.lifecycleErrors[0].errorCode, 'disposal_failed')
  assert.equal(snapshot.lifecycleErrors[0].id, 'local-id')
  assert.equal(snapshot.lifecycleErrors[0].error.includes('lifecycle-private'), false)
  assert.equal(snapshot.lifecycleErrors[0].error.includes('header-private'), false)
  f.controls.disposeError = ''
})

test('late readiness from a disposed generation cannot overwrite replacement status', async (t) => {
  const f = fixture([remote()], { autoReady: false, settleOnDispose: false })
  t.after(() => f.manager.dispose())
  await f.manager.whenSynced()
  const old = f.mounts[0]
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { url: 'https://next.test/mcp' } })
  await f.manager.whenSynced()
  assert.equal(f.mounts.length, 2)
  old.reject(new Error('obsolete generation failed'))
  f.mounts[1].succeed()
  await f.manager.whenConnectionsSettled()
  assert.equal(f.manager.snapshot().servers[0].status, 'ready')
  assert.equal(f.manager.snapshot().servers[0].error, '')
})

test('DSH-native namespaces are reserved even when their server advertises zero tools', async (t) => {
  const native = { options: { name: '@deepseek-ai/dsh-mcp-client', config: { serverName: 'native' } }, fiber: { state: 2, uid: 7, effectiveConfig: { serverName: 'native' } } }
  const f = await clean(t, fixture([remote({ enabled: false })], { nativeEntries: [native] }))
  assert.equal((await f.manager.handleAction({ action: 'add', ...remote({ serverName: 'native' }) })).errorCode, 'duplicate_name')
  assert.equal((await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { serverName: 'native' } })).errorCode, 'duplicate_name')
  assert.equal(f.commits.length, 0)
})

test('import retains private values but rejects DSH-active, disabled and duplicate configurations', async (t) => {
  const entries = [
    { key: 'one', name: 'name.with.dots', source: 'Test', sourcePath: '/config', transport: 'stdio', command: 'node', args: ['one'], env: { TOKEN: 'private' }, headers: {}, cwd: '' },
    { key: 'active', name: 'active', source: 'DSH', sourcePath: 'cordis:active', transport: 'stdio', command: 'node', args: [], env: {}, headers: {}, cwd: '', alreadyActive: true },
    { key: 'disabled', name: 'off', source: 'Test', sourcePath: '/config', transport: 'stdio', command: 'node', args: [], env: {}, headers: {}, cwd: '', disabled: true },
  ]
  const f = await clean(t, fixture([], { discover: () => entries }))
  assert.equal((await f.manager.handleAction({ action: 'import', key: 'active' })).errorCode, 'already_imported')
  assert.equal((await f.manager.handleAction({ action: 'import', key: 'disabled' })).errorCode, 'original_disabled')
  const result = await f.manager.handleAction({ action: 'import', key: 'one' })
  assert.equal(result.ok, true)
  assert.equal(result.server.serverName, 'name_with_dots')
  assert.equal(f.config.servers.get()[0].env.TOKEN, 'private')
  assert.equal((await f.manager.handleAction({ action: 'import', key: 'one' })).errorCode, 'already_imported')
})

test('scan warnings flow to the public snapshot without raw configuration or exception text', async (t) => {
  const f = await clean(t, fixture([], { discover(ctx, { warnings }) { warnings.push({ source: 'Test', sourcePath: '/config', code: 'unsupported-transport', message: 'Transport is unsupported' }); return [] } }))
  const result = await f.manager.handleAction({ action: 'discover' })
  assert.equal(result.scanWarnings.length, 1)
  assert.equal(result.scanWarnings[0].code, 'unsupported-transport')
  assert.ok(result.scannedAt > 0)
})

test('invalid stored records disable mutations rather than silently drop data during save', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false }), remote({ id: 'other-id', serverName: 'remote', enabled: false })]))
  assert.equal(f.manager.snapshot().configurationErrors[0].errorCode, 'duplicate_name')
  assert.equal(f.manager.snapshot().capabilities.canPersist, false)
  assert.equal((await f.manager.handleAction({ action: 'remove', id: 'remote-id' })).errorCode, 'persistence_unavailable')
  assert.equal(f.config.servers.get().length, 2)
})

test('HTTP snapshot and action both require host authentication, even with same-origin markers', async () => {
  let actions = 0
  const f = routes({ snapshot: () => { throw new Error('must not read unauthenticated data') }, handleAction: async () => { actions += 1 } }, false)
  const req = httpRequest('GET', { origin: 'http://127.0.0.1:50260', 'sec-fetch-site': 'same-origin' }), res = response()
  f.registered.get('/dsh-mcp-manager/snapshot')(req, res)
  assert.equal(res.status, 401)
  const action = await invoke(f.registered.get('/dsh-mcp-manager/action'))
  assert.equal(action.status, 401)
  assert.equal(actions, 0)
  assert.equal(f.calls.length, 2)
})

test('HTTP guards fail closed without the auth API and reject authenticated cross-origin actions', async () => {
  const f = routes()
  const handler = f.registered.get('/dsh-mcp-manager/action')
  assert.equal((await invoke(handler, '{}', { origin: 'http://evil.test', 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await invoke(handler, '{}', { 'sec-fetch-site': 'same-site' })).status, 403)
  f.inner.connection.isTrusted = () => false
  assert.equal((await invoke(handler)).status, 403)
  f.inner.connection = {}
  const failure = await invoke(handler)
  assert.equal(failure.status, 503)
  assert.equal(JSON.parse(failure.body).errorCode, 'authentication_unavailable')
})

test('HTTP action enforces JSON, returns 413 for oversize, and maps persistence errors', async () => {
  const f = routes()
  const handler = f.registered.get('/dsh-mcp-manager/action')
  assert.equal((await invoke(handler, '{}', { 'content-type': 'text/plain' })).status, 415)
  const tooBig = await invoke(handler, JSON.stringify({ value: 'x'.repeat(65536) }))
  assert.equal(tooBig.status, 413)
  assert.equal(JSON.parse(tooBig.body).errorCode, 'body_too_large')
  assert.equal((await invoke(handler, '{')).status, 400)
  assert.equal((await invoke(handler, '{}')).status, 200)
  const unavailable = routes({ snapshot: () => ({}), handleAction: async () => ({ ok: false, errorCode: 'persistence_unavailable', error: 'cannot persist' }) })
  assert.equal((await invoke(unavailable.registered.get('/dsh-mcp-manager/action'))).status, 409)
  const failed = routes({ snapshot: () => ({}), handleAction: async () => ({ ok: false, errorCode: 'persistence_failed', error: 'disk failed' }) })
  assert.equal((await invoke(failed.registered.get('/dsh-mcp-manager/action'))).status, 500)
})
