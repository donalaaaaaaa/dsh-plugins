import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter, on } from 'node:events'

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
  const entry = { options: { id: 'local-mcp-manager', name: '@local/dsh-mcp-manager', config: raw }, fiber }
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
    inject: options.inject,
    get(key) { return key === 'configEditor' ? editor : key === 'mcpManager' ? options.nativeFleet : undefined },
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
  const registrations = []
  const manager = createManager(ctx, config, {
    mcpClient: options.mcpUnavailable ? null : options.mcpClient || fakeMcpClient,
    mcpError: options.mcpUnavailable ? 'MCP module unavailable' : '', discover: options.discover || (() => []),
    createPolicyClient(client, server, hooks) { registrations.push({ server, hooks }); return client },
    idleTimeoutMs: options.idleTimeoutMs, createOAuth: options.createOAuth,
  })
  return { manager, ctx, config, entry, editor, toolMap, mounts, registrations, commits, editAttempts, controls, logs, get maxActiveEdits() { return maxActiveEdits } }
}
const fakeMcpClient = { name: 'fake-mcp-client', async apply() {} }
const cleanupFixture = (f) => {
  f.controls.editBarrier?.resolve()
  f.controls.disposeBarrier?.resolve()
  return f.manager.dispose()
}
const clean = async (t, f) => { t.after(() => cleanupFixture(f)); await f.manager.whenConnectionsSettled(); return f }

test('on-demand stays dormant after load, awakens once by name, and releases without a profile write', async (t) => {
  const f = await clean(t, fixture([local({ activationMode: 'on_demand' })]))
  const view = () => f.manager.snapshot().servers[0]
  assert.equal(view().status, 'standby')
  assert.equal(view().demandActive, false)
  assert.equal(f.mounts.length, 0)
  await Promise.all([1, 2].map(() => f.manager.handleAction({ action: 'activate', serverName: 'local' })))
  assert.equal(f.mounts.length, 1)
  assert.equal(view().demandActive, true)
  f.registrations[0].hooks.onCallStart('read')
  assert.equal((await f.manager.handleAction({ action: 'release', id: 'local-id' })).errorCode, 'server_busy')
  f.registrations[0].hooks.onCallEnd('read')
  assert.equal((await f.manager.handleAction({ action: 'release', id: 'local-id' })).ok, true)
  assert.equal(view().status, 'standby')
  assert.equal(f.mounts[0].disposeCalls, 1)
  assert.throws(() => f.registrations[0].hooks.onCallStart('read'))
  assert.equal(f.commits.length, 0)
})

test('disabled connections cannot be awakened and switching an active connection to on-demand leaves it dormant', async (t) => {
  const f = await clean(t, fixture([remote()]))
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { activationMode: 'on_demand' } })
  await f.manager.whenSynced()
  assert.equal(f.mounts[0].disposeCalls, 1)
  assert.equal(f.manager.snapshot().servers[0].status, 'standby')
  await f.manager.handleAction({ action: 'disable', id: 'remote-id' })
  assert.equal((await f.manager.handleAction({ action: 'activate', id: 'remote-id' })).errorCode, 'server_disabled')
})

test('a diagnostic coalesces concurrent probes, preserves a disabled configuration, and redacts its result', async (t) => {
  const run = deferred()
  let probes = 0
  const mcpClient = { Config: raw => ({ ...raw, closeTimeoutMs: 5000 }), async probeServer(_ctx, config, options) {
    probes++
    assert.equal(config.closeTimeoutMs, 5000)
    assert.ok(options.signal instanceof AbortSignal)
    return run.promise
  } }
  const f = await clean(t, fixture([remote({ enabled: false, headers: { Authorization: 'Bearer fixture-private' } })], { mcpClient }))
  const results = [1, 2].map(() => f.manager.handleAction({ action: 'probe', id: 'remote-id' }))
  run.resolve({ ok: false, stage: 'list', message: 'tools/list failed: fixture-private', durationMs: 40, closeConfirmed: true })
  for (const result of await Promise.all(results)) {
    assert.equal(result.ok, true)
    assert.equal(result.probe.ok, false)
    assert.equal(result.probe.stage, 'list')
    assert.equal(result.probe.durationMs, 40)
    assert.ok(!JSON.stringify(result.probe).includes('fixture-private'))
  }
  assert.equal(probes, 1)
  assert.equal(f.mounts.length, 0)
  assert.equal(f.commits.length, 0)
})

test('five idle minutes release a demand lease, and a pending call resets the clock when it finishes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = await clean(t, fixture([local({ activationMode: 'on_demand' })]))
  const activate = () => f.manager.handleAction({ action: 'activate', id: 'local-id' })
  const idle = 300_000
  await activate()
  t.mock.timers.tick(idle - 1)
  const hooks = f.registrations[0].hooks
  hooks.onCallStart('read')
  t.mock.timers.tick(idle * 2)
  await f.manager.whenSynced()
  assert.equal(f.mounts[0].disposeCalls, 0)
  hooks.onCallEnd('read')
  t.mock.timers.tick(idle - 1)
  assert.equal(f.manager.snapshot().servers[0].demandActive, true)
  t.mock.timers.tick(1)
  await f.manager.whenSynced()
  assert.equal(f.mounts[0].disposeCalls, 1)
  assert.equal(f.manager.snapshot().servers[0].status, 'standby')
  await activate()
  assert.equal(f.mounts.length, 2)
  assert.equal(f.commits.length, 0)
})

test('previewed batch imports preserve restrictions, use one edit, and reject blocked or stale selections atomically', async (t) => {
  const entries = [
    { key: 'one', name: 'one', source: 'Codex', sourcePath: '/fixture', transport: 'stdio', command: 'node', args: ['one'], env: { TOKEN: 'private-fixture' }, enabledTools: ['read'], disabledTools: ['delete'] },
    { key: 'two', name: 'two', source: 'Fixture', sourcePath: '/fixture', transport: 'stdio', command: 'node', args: ['two'] },
    { key: 'off', name: 'off', source: 'Fixture', sourcePath: '/fixture', transport: 'stdio', command: 'node', disabled: true },
  ]
  const f = await clean(t, fixture([], { discover: () => entries }))
  await f.manager.handleAction({ action: 'discover' })
  const preview = keys => f.manager.handleAction({ action: 'preview_import', keys })
  const save = (keys, previewRevision) => f.manager.handleAction({ action: 'import_many', keys, previewRevision })
  const blocked = await preview(['one', 'off'])
  assert.deepEqual(blocked.preview.map(row => row.status), ['ready', 'blocked'])
  assert.equal((await save(['one', 'off'], blocked.previewRevision)).errorCode, 'import_blocked')
  const before = await preview(['one', 'two'])
  assert.equal(JSON.stringify(before).includes('private-fixture'), false)
  assert.equal((await save(['two', 'one'], before.previewRevision)).errorCode, 'preview_changed')
  await f.manager.handleAction({ action: 'discover' })
  assert.equal((await save(['one', 'two'], before.previewRevision)).errorCode, 'preview_changed')
  assert.equal(f.commits.length, 0)
  const next = await preview(['one', 'two'])
  const result = await save(['one', 'two'], next.previewRevision)
  assert.equal(result.persisted, true)
  assert.deepEqual(result.servers.map(server => server.status), ['standby', 'standby'])
  assert.equal(f.commits.length, 1)
  assert.deepEqual(f.commits[0].servers[0].enabledTools, ['read'])
  assert.equal(f.commits[0].servers[0].env.TOKEN, 'private-fixture')
  assert.equal(f.mounts.length, 0)
  assert.equal((await preview(['one'])).preview[0].status, 'duplicate')
  assert.equal((await f.manager.handleAction({ action: 'update', id: result.servers[0].id, patch: { enabledTools: null } })).ok, true)
  assert.equal(Object.hasOwn(f.commits.at(-1).servers[0], 'enabledTools'), false)
})

test('unconfirmed probe cleanup prevents further diagnostics and new connections', async (t) => {
  const mcpClient = { Config: x => x, probeServer: async () => ({ ok: true, durationMs: 3, toolNames: ['read'], closeConfirmed: false }) }
  const f = await clean(t, fixture([local({ activationMode: 'on_demand' })], { mcpClient }))
  const first = await f.manager.handleAction({ action: 'probe', id: 'local-id' })
  assert.equal(first.probe.closeConfirmed, false)
  assert.equal(first.lifecycleErrors[0].errorCode, 'probe_cleanup_failed')
  assert.equal((await f.manager.handleAction({ action: 'probe', id: 'local-id' })).errorCode, 'probe_cleanup_failed')
  assert.equal((await f.manager.handleAction({ action: 'activate', id: 'local-id' })).errorCode, 'activation_unavailable')
  assert.equal(f.mounts.length, 0)
})

test('a new endpoint cannot consume an unfinished diagnostic result from the old endpoint', async (t) => {
  const handshake = deferred(), started = deferred()
  const mcpClient = { Config: x => x, async probeServer(_ctx, _config, { signal }) {
    started.resolve(signal); return handshake.promise
  } }
  const f = await clean(t, fixture([remote({ enabled: false })], { mcpClient }))
  const probe = () => f.manager.handleAction({ action: 'probe', id: 'remote-id' })
  const stale = probe()
  const signal = await started.promise
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { url: 'https://new.test/mcp' } })
  assert.equal(signal.aborted, true)
  const retry = probe()
  handshake.resolve({ ok: true, toolNames: ['old_server_tool'], durationMs: 4, closeConfirmed: true })
  assert.equal((await stale).errorCode, 'probe_changed')
  assert.equal((await retry).errorCode, 'probe_changed')
})

test('OAuth account operations are owner-only and a verified 401 refreshes the diagnostic at most once', async t => {
  const rejected = []
  let status = 'authorized', probes = 0
  const unauthorized = 'mcp-client(remote): connect: SdkHttpError: Version negotiation failed: the server requires authorization (HTTP 401)'
  const oauth = { sync() {}, dispose() {}, status: () => ({status}), redact: (_s, text) => text,
    config: (_s, config) => config, context: ctx => ctx, wrapClient: client => client,
    async rejected(_server, options) { rejected.push(options?.refresh ?? true); if (options?.refresh === false) status = 'reauth_required' },
    async start() { return { authorizationUrl: 'https://provider.test/authorize' } },
  }
  const client = { Config: x => x, probeServer: async () => {
    probes++
    return { ok: false, closeConfirmed: true, durationMs: 3, stage: 'connect', message: probes === 1 ? 'connect ECONNREFUSED' : unauthorized }
  } }
  const f = await clean(t, fixture([remote({ authMode: 'oauth', enabled: false })], { mcpClient: client, createOAuth: () => oauth }))
  assert.equal((await f.manager.handleAction({action:'oauth_start',id:'remote-id'})).errorCode, 'unknown_action')
  const owner = await f.manager.handleOwnerAction({action:'oauth_start',id:'remote-id'}, 'https://dsh.test/dsh-mcp-manager/oauth/callback')
  assert.ok(owner.authorizationUrl)
  assert.equal(Object.hasOwn(f.manager.snapshot(),'authorizationUrl'), false)
  const run = () => f.manager.handleAction({action:'probe',id:'remote-id'})
  assert.equal((await run()).probe.ok, false)
  assert.equal(probes,1)
  assert.deepEqual(rejected, [])
  const retry = await run()
  assert.equal(retry.probe.ok, false)
  assert.equal(probes, 3)
  assert.deepEqual(rejected, [true, false])
  assert.equal(retry.servers[0].oauth.status,'reauth_required')
  assert.equal(f.mounts.length, 0)
})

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
  assert.deepEqual(f.manager.snapshot().capabilities, { canPersist: true, canConnect: true, canProbe: false })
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

test('a snapshot failure after a successful editor commit is reported as already persisted', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false })]))
  const edit = f.editor.edit.bind(f.editor)
  const get = f.ctx.get.bind(f.ctx)
  f.editor.edit = async (...args) => {
    await edit(...args)
    f.ctx.get = () => {
      f.ctx.get = get
      throw new Error('temporary service read failure')
    }
  }
  const result = await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { label: 'saved' } })
  assert.equal(result.errorCode, 'saved_refresh_failed')
  assert.equal(result.persisted, true)
  assert.equal(f.commits.length, 1)
  assert.equal(f.manager.snapshot().servers[0].label, 'saved')
})

test('a rejected edit still reconciles an external change committed while it waited for the editor', async (t) => {
  const f = await clean(t, fixture([remote()]))
  f.controls.editBarrier = deferred()
  const action = f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { label: 'stale edit' } })
  // Wait until the editor is blocked on the profile lock.
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.editAttempts.length, 1)
  const external = { servers: [local({ enabled: false })] }
  f.entry.options.config = external
  updateVolatile(f.config.servers, resolveConfig(external).servers)
  f.ctx.events.emit('loader/volatile-update', [['servers']])
  f.controls.editBarrier.resolve()

  assert.equal((await action).errorCode, 'unknown_server')
  await f.manager.whenSynced()
  assert.deepEqual(f.manager.snapshot().servers.map(server => server.id), ['local-id'])
  assert.equal(f.mounts[0].disposeCalls, 1)
  assert.equal(f.commits.length, 0)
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
  assert.deepEqual(f.manager.snapshot().capabilities, { canPersist: true, canConnect: false, canProbe: false })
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

test('one snapshot enumerates the host tool registry at most once across mounts', async (t) => {
  const f = await clean(t, fixture([remote(), local({ serverName: 'local__tools' })]))
  let reads = 0
  f.ctx.tools.definitions = () => {
    reads += 1
    return ['mcp__local__tools__run', 'mcp__remote__z', 'other', 'mcp__remote__a', 'mcp__remote__a',
      'mcp__local__tools2__unused', 'mcp__local__tools__run__late', 'mcp__remote_extra__unused'].map(name => ({ name }))
  }
  const snapshot = f.manager.snapshot()
  assert.deepEqual(snapshot.servers.map(server => server.tools), [
    ['mcp__remote__a', 'mcp__remote__z'], ['mcp__local__tools__run', 'mcp__local__tools__run__late'],
  ])
  assert.equal(reads, 1)
})

test('public snapshots detach every row from subsequent reads and refresh scan and import state', async (t) => {
  let name = 'one'
  const f = await clean(t, fixture([local({ enabled: false })], {
    discover(ctx, { warnings }) {
      warnings.push({ source: 'Fixture', code: 'scan-limit', message: 'fixture diagnostic' })
      return [{ key: name, name, source: 'Fixture', sourcePath: '/fixture', transport: 'stdio',
        command: 'fixture', args: ['--token', 'fixture-secret'], env: { TOKEN: 'fixture-secret' } }]
    },
  }))
  const first = await f.manager.handleAction({ action: 'discover' })
  first.servers[0].args.length = 0
  first.discovered[0].envKeys.push('modified')
  first.discovered[0].args[1] = 'modified'
  first.discovered[0].redactedFields.length = 0
  first.scanWarnings[0].code = 'modified'
  first.sources.length = 0
  const next = f.manager.snapshot()
  assert.deepEqual(next.servers[0].args, ['@scope/package'])
  assert.deepEqual(next.discovered[0].envKeys, ['TOKEN'])
  assert.deepEqual(next.discovered[0].redactedFields, ['args'])
  assert.equal(next.discovered[0].args[1], '[redacted]')
  assert.equal(next.scanWarnings[0].code, 'scan-limit')
  assert.deepEqual(next.sources, ['Fixture'])
  assert.equal(next.discovered[0].imported, false)
  const imported = await f.manager.handleAction({ action: 'import', key: name })
  assert.equal(imported.discovered[0].imported, true)
  name = 'two'
  const rescanned = await f.manager.handleAction({ action: 'discover' })
  assert.deepEqual(rescanned.discovered.map(item => item.name), ['two'])
  assert.equal((await f.manager.handleAction({ action: 'remove', id: imported.server.id })).discovered[0].imported, false)
})

test('an inactive awaited fiber is not reported as successful connection', async (t) => {
  const f = fixture([remote()], { autoReady: false })
  t.after(() => f.manager.dispose())
  await f.manager.whenSynced()
  f.mounts[0].succeed(0)
  await f.manager.whenConnectionsSettled()
  assert.equal(f.manager.snapshot().servers[0].status, 'idle')
})

test('host transport status supersedes startup readiness and hides stale tools during an outage', async (t) => {
  let live = { state: 'connected' }
  const mcpClient = { connectionStatusOf: () => ({ current: () => live, closure: () => ({ closeConfirmed: true }) }) }
  const f = await clean(t, fixture([remote({ headers: { Authorization: 'Bearer sample-private' } })], { mcpClient }))
  f.toolMap.set('mcp__remote__read', { name: 'mcp__remote__read' })
  const current = () => f.manager.snapshot().servers[0]
  assert.equal(current().status, 'tools_registered')
  for (const [state, expected] of [['reconnecting', 'reconnecting'], ['waiting-credentials', 'waiting_credentials'], ['failed', 'error'], ['closed', 'idle']]) {
    live = { state, lastError: 'network error: sample-private' }
    assert.equal(current().status, expected)
    assert.deepEqual(current().tools, [])
    assert.ok(!current().error.includes('sample-private'))
  }
  live = { state: 'connected' }
  assert.equal(current().status, 'tools_registered')
})

test('an unconfirmed host transport closure blocks startup of its replacement', async (t) => {
  let closeConfirmed = false
  const mcpClient = { connectionStatusOf: () => ({ current: () => ({ state: 'connected' }), closure: () => ({ closeConfirmed }) }) }
  const f = await clean(t, fixture([remote()], { mcpClient }))
  await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { url: 'https://changed.test/mcp' } })
  await f.manager.whenSynced()
  assert.equal(f.mounts.length, 1)
  assert.equal(f.manager.snapshot().lifecycleErrors[0].errorCode, 'disposal_failed')
  closeConfirmed = true
  await f.manager.sync()
  await f.manager.whenConnectionsSettled()
  assert.equal(f.mounts.length, 2)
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

test('a failed teardown reserves its namespace even if the replacement has a new stored id', async (t) => {
  const f = await clean(t, fixture([remote()]))
  f.controls.disposeError = 'could not stop'
  const external = { servers: [remote({ id: 'replacement' }), local()] }
  f.entry.options.config = external
  updateVolatile(f.config.servers, resolveConfig(external).servers)
  f.ctx.events.emit('loader/volatile-update', [['servers']])
  await f.manager.whenConnectionsSettled()
  assert.deepEqual(f.mounts.map(mount => mount.config.serverName), ['remote', 'local'])
  assert.equal(f.manager.snapshot().servers.find(server => server.id === 'replacement').status, 'error')
  f.controls.disposeError = ''
  await f.manager.sync()
  await f.manager.whenConnectionsSettled()
  assert.deepEqual(f.mounts.map(mount => mount.config.serverName), ['remote', 'local', 'remote'])
  assert.equal(f.manager.snapshot().servers.find(server => server.id === 'replacement').status, 'ready')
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

test('native fleet ownership blocks a stored connection and still permits disabling and renaming it', async (t) => {
  const nativeFleet = { list: () => [{ name: 'remote', configured: true, status: { state: 'disabled' } }] }
  const f = await clean(t, fixture([remote()], { nativeFleet }))
  assert.equal(f.mounts.length, 0)
  assert.equal(f.manager.snapshot().servers[0].status, 'error')
  assert.equal((await f.manager.handleAction({ action: 'disable', id: 'remote-id' })).persisted, true)
  assert.equal((await f.manager.handleAction({ action: 'enable', id: 'remote-id' })).errorCode, 'duplicate_name')
  assert.equal((await f.manager.handleAction({ action: 'update', id: 'remote-id', patch: { serverName: 'new_name', enabled: true } })).persisted, true)
  await f.manager.whenConnectionsSettled()
  assert.equal(f.mounts[0].config.serverName, 'new_name')
})

test('rc.5 injected fleet watch recovers released namespaces, ignores status-only updates and closes on disposal', async (t) => {
  const changes = new EventEmitter()
  let rows = [{ name: 'remote', configured: true, status: { state: 'disabled' } }]
  let listings = 0, signal, attach, stopWatch
  const nativeFleet = {
    list() { listings++; return rows },
    async *watch(watchSignal) {
      signal = watchSignal
      const updates = on(changes, 'change', { signal })
      try {
        yield rows
        for await (const [next] of updates) yield next
      } finally { await updates.return() }
    },
  }
  const options = {
    inject(deps, activate) {
      assert.deepEqual(deps, ['mcpManager'])
      attach = () => {
        options.nativeFleet = nativeFleet
        activate({ mcpManager: nativeFleet, effect(run) { stopWatch = run() } })
      }
      return { dispose() { return stopWatch?.() } }
    },
  }
  const f = await clean(t, fixture([remote()], options))
  assert.equal(f.mounts.length, 1)
  attach()
  const settled = async () => { await new Promise(resolve => setImmediate(resolve)); await f.manager.whenConnectionsSettled() }
  await settled()
  assert.equal(f.mounts[0].disposeCalls, 1)
  assert.equal(f.manager.snapshot().servers[0].status, 'error')
  assert.equal(changes.listenerCount('change'), 1)
  const before = listings
  rows = [{ name: 'remote', configured: false, status: { state: 'failed', reason: 'cleanup' } }]
  changes.emit('change', rows)
  f.ctx.events.emit('mcp-manager/status', 'remote', rows[0].status)
  await settled()
  assert.equal(listings, before)
  assert.equal(f.mounts.length, 1)
  rows = []
  changes.emit('change', rows)
  await settled()
  assert.equal(f.mounts.length, 2)
  assert.equal(f.manager.snapshot().servers[0].status, 'ready')
  await f.manager.dispose()
  assert.equal(signal.aborted, true)
  assert.equal(changes.listenerCount('change'), 0)
  assert.equal(f.mounts[1].disposeCalls, 1)
  changes.emit('change', rows)
  assert.equal(f.mounts.length, 2)
})

test('a new native ownership signal retires a running local mount and a failed inventory prevents fresh starts', async (t) => {
  let inventory = []
  const nativeFleet = { list() { if (!inventory) throw new Error('private host detail'); return inventory } }
  const f = await clean(t, fixture([local()], { nativeFleet }))
  assert.equal(f.mounts.length, 1)
  inventory = [{ name: 'local', configured: false, status: { state: 'failed' } }]
  f.ctx.events.emit('mcp-manager/status', 'local', { state: 'failed' })
  await f.manager.whenSynced()
  assert.equal(f.mounts[0].disposeCalls, 1)
  assert.equal(f.manager.snapshot().servers[0].status, 'error')
  inventory = null
  await f.manager.sync()
  assert.equal(f.mounts.length, 1)
  assert.ok(!f.manager.snapshot().servers[0].error.includes('private host detail'))
  assert.equal((await f.manager.handleAction({ action: 'disable', id: 'local-id' })).persisted, true)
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

test('scan and import agree on equivalent HTTP headers and on the original source of an edited connection', async (t) => {
  const candidate = { name: 'candidate', sourcePath: '/c', source: 'Fixture', transport: 'streamable-http', url: 'https://example.test/mcp', headers: { authorization: 'Bearer abc' } }
  const entries = [
    { ...candidate, key: 'same-http' },
    { ...candidate, key: 'same-source', name: 'original', sourcePath: '/saved', url: 'https://changed.test' },
    { ...candidate, key: 'different-auth', headers: { Authorization: 'Bearer xyz' } },
  ]
  const f = await clean(t, fixture([remote({ label: 'original', sourcePath: '/saved', headers: { Authorization: 'Bearer abc' }, enabled: false })], { discover: () => entries }))
  const scan = await f.manager.handleAction({ action: 'discover' })
  assert.deepEqual(scan.discovered.map(entry => entry.imported), [true, true, false])
  for (const key of ['same-http', 'same-source']) {
    assert.equal((await f.manager.handleAction({ action: 'import', key })).errorCode, 'already_imported')
  }
  assert.equal(f.commits.length, 0)
})

test('invalid stored records disable mutations rather than silently drop data during save', async (t) => {
  const f = await clean(t, fixture([remote({ enabled: false }), remote({ id: 'other-id', serverName: 'remote', enabled: false })]))
  const result = f.manager.snapshot()
  assert.equal(result.configurationErrors[0].errorCode, 'duplicate_name')
  result.configurationErrors.length = 0
  assert.equal(f.manager.snapshot().configurationErrors.length, 1)
  assert.equal(f.manager.snapshot().capabilities.canPersist, false)
  assert.equal((await f.manager.handleAction({ action: 'remove', id: 'remote-id' })).errorCode, 'persistence_unavailable')
  assert.equal(f.config.servers.get().length, 2)
})

test('conditional snapshot GET sends no body for unchanged public state and invalidates on live updates', () => {
  let status = 'ready'
  const manager = { snapshot: () => ({ ok: true, servers: [{ id: 'fixture', status }] }) }
  const read = (f, headers = {}) => {
    const res = response()
    f.registered.get('/dsh-mcp-manager/snapshot')(httpRequest('GET', headers), res)
    return res
  }
  const f = routes(manager)
  const first = read(f)
  assert.equal(first.status, 200)
  const tag = first.headers.etag
  assert.match(tag, /^"[^"]+"$/)
  const unchanged = read(f, { 'if-none-match': '"unrelated", W/' + tag })
  assert.equal(unchanged.status, 304)
  assert.equal(unchanged.headers.etag, tag)
  assert.equal(unchanged.headers['cache-control'], 'no-store')
  assert.equal(unchanged.body, '')
  status = 'reconnecting'
  const changed = read(f, { 'if-none-match': tag })
  assert.equal(changed.status, 200)
  assert.notEqual(changed.headers.etag, tag)
  assert.equal(JSON.parse(changed.body).servers[0].status, 'reconnecting')
  assert.equal(read(f, { 'if-none-match': changed.headers.etag, 'sec-fetch-site': 'cross-site' }).status, 403)
  assert.equal(read(routes(manager, false), { 'if-none-match': changed.headers.etag }).status, 401)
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

test('cross-site OAuth landing is static; redemption and start require an authenticated owner POST', async () => {
  const calls = []
  const f = routes({ handleAction: async () => { throw new Error('OAuth must not use the model entry point') },
    handleOwnerAction: async (body, uri) => { calls.push([body.action, uri]); return { ok: true, servers: [] } } })
  f.inner.get = () => ({ getAdvertisedUrl: () => 'https://dsh.example.test/panel/?token=private-launch' })
  const callback = f.registered.get('/dsh-mcp-manager/oauth/callback')
  const res = response()
  const req = httpRequest('GET', { 'sec-fetch-site': 'cross-site' })
  req.url = '/dsh-mcp-manager/oauth/callback?code=private-code'
  callback(req, res)
  assert.equal(res.status, 200)
  assert.equal(res.headers['referrer-policy'], 'no-referrer')
  assert.ok(res.headers['content-security-policy'].includes("frame-ancestors 'none'"))
  assert.ok(!res.body.includes('private-code'))
  assert.equal(calls.length, 0)
  const action = f.registered.get('/dsh-mcp-manager/action')
  assert.equal((await invoke(action, '{"action":"oauth_start"}', { origin: 'https://dsh.example.test' })).status, 200)
  assert.deepEqual(calls, [['oauth_start', 'https://dsh.example.test/panel/dsh-mcp-manager/oauth/callback']])
  assert.equal((await invoke(action, '{"action":"oauth_complete"}', { 'sec-fetch-site': 'cross-site' })).status, 403)
  const anonymous = routes({ handleOwnerAction: () => { throw new Error('must not redeem') } }, false)
  assert.equal((await invoke(anonymous.registered.get('/dsh-mcp-manager/action'), '{"action":"oauth_complete"}')).status, 401)
  assert.equal(calls.length, 1)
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

test('restart reconnects an enabled server without persisting, wakes standby leases, and refuses disabled or busy servers', async (t) => {
  const f = await clean(t, fixture([
    local({ id: 'always-id', serverName: 'always_srv' }),
    local({ id: 'demand-id', serverName: 'demand_srv', activationMode: 'on_demand' }),
    local({ id: 'off-id', serverName: 'off_srv', enabled: false }),
  ]))
  assert.equal(f.mounts.length, 1)
  const restarted = await f.manager.handleAction({ action: 'restart', id: 'always-id' })
  assert.equal(restarted.ok, true)
  assert.equal(f.commits.length, 0, 'restart must not write to profile config')
  assert.equal(f.mounts[0].disposeCalls, 1)
  assert.equal(f.mounts.length, 2)

  const demandRestart = await f.manager.handleAction({ action: 'restart', serverName: 'demand_srv' })
  assert.equal(demandRestart.ok, true)
  assert.equal(demandRestart.server.demandActive, true)
  assert.equal(typeof demandRestart.server.demandExpiresAt, 'number')

  const demandReg = f.registrations.find(r => r.server.id === 'demand-id')
  demandReg.hooks.onCallStart()
  const busyRes = await f.manager.handleAction({ action: 'restart', id: 'demand-id' })
  assert.equal(busyRes.ok, false)
  assert.equal(busyRes.errorCode, 'server_busy')
  demandReg.hooks.onCallEnd()

  const disabledRes = await f.manager.handleAction({ action: 'restart', id: 'off-id' })
  assert.equal(disabledRes.ok, false)
  assert.equal(disabledRes.errorCode, 'server_disabled')
})

test('preview_sync and sync_plugin update an imported Codex plugin in place with revision verification', async (t) => {
  let version = '1.0.0'
  const f = await clean(t, fixture([
    local({
      id: 'plugin-srv', serverName: 'notes', label: 'Note reader', activationMode: 'on_demand', enabled: false,
      source: 'Codex plugin', sourcePath: 'C:/cache/notes/1.0.0/.mcp.json',
      pluginId: 'notes@market', pluginVersion: '1.0.0', sourceServerName: 'Note reader',
      command: 'node', args: ['v1.js'],
    }),
  ], {
    discover: () => [{
      key: 'Codex plugin:path:Note reader', name: 'Note reader', source: 'Codex plugin',
      sourcePath: `C:/cache/notes/${version}/.mcp.json`, pluginId: 'notes@market', pluginVersion: version,
      transport: 'stdio', command: 'node', args: [`v_${version}.js`], env: { SECRET: 'new_secret' },
    }],
  }))

  version = '2.0.0'
  await f.manager.handleAction({ action: 'discover' })
  const preview = await f.manager.handleAction({ action: 'preview_sync', key: 'Codex plugin:path:Note reader' })
  assert.equal(preview.ok, true)
  assert.equal(preview.preview[0].status, 'ready')
  assert.equal(preview.preview[0].pluginUpdate.previousVersion, '1.0.0')
  assert.equal(preview.preview[0].pluginUpdate.currentVersion, '2.0.0')

  const stale = await f.manager.handleAction({ action: 'sync_plugin', key: 'Codex plugin:path:Note reader', previewRevision: 'wrong' })
  assert.equal(stale.ok, false)
  assert.equal(stale.errorCode, 'preview_changed')

  const synced = await f.manager.handleAction({ action: 'sync_plugin', key: 'Codex plugin:path:Note reader', previewRevision: preview.previewRevision })
  assert.equal(synced.ok, true)
  const stored = f.config.servers.get()[0]
  assert.equal(stored.id, 'plugin-srv')
  assert.equal(stored.serverName, 'notes')
  assert.equal(stored.enabled, false, 'user enabled state must be preserved')
  assert.equal(stored.activationMode, 'on_demand', 'user activation mode must be preserved')
  assert.equal(stored.pluginVersion, '2.0.0')
  assert.deepEqual(stored.args, ['v_2.0.0.js'])
  assert.equal(stored.env.SECRET, 'new_secret')
})

test('parse_paste and add_many validate and persist batch configurations atomically', async (t) => {
  const f = await clean(t, fixture([remote({ serverName: 'existing' })]))
  const parsed = await f.manager.handleAction({
    action: 'parse_paste',
    text: JSON.stringify({
      mcpServers: {
        existing: { command: 'node', args: ['one.js'], env: { KEY: 'secret_val' } },
        second: { url: 'https://mcp.context7.com/mcp/' },
      },
    }),
  })
  assert.equal(parsed.ok, true)
  assert.equal(parsed.paste.items[0].serverName, 'existing_2')
  assert.ok(!JSON.stringify(parsed.paste).includes('secret_val'))

  const atomicFail = await f.manager.handleAction({
    action: 'add_many',
    servers: [
      { serverName: 'good_one', transport: 'stdio', command: 'node', args: ['a.js'] },
      { serverName: 'existing', transport: 'stdio', command: 'node', args: ['dup.js'] },
    ],
  })
  assert.equal(atomicFail.ok, false)
  assert.equal(atomicFail.errorCode, 'duplicate_name')
  assert.equal(f.config.servers.get().length, 1, 'failed batch must not partially persist')

  const batchOk = await f.manager.handleAction({
    action: 'add_many',
    activationMode: 'on_demand',
    servers: [
      { serverName: 'batch_one', transport: 'stdio', command: 'node', args: ['a.js'] },
      { serverName: 'batch_two', transport: 'streamable-http', url: 'https://mcp.context7.com/mcp/' },
    ],
  })
  assert.equal(batchOk.ok, true)
  assert.deepEqual(f.config.servers.get().map(s => s.serverName), ['existing', 'batch_one', 'batch_two'])
  assert.equal(f.config.servers.get()[1].activationMode, 'on_demand')
})
