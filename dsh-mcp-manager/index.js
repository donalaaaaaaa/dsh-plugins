import { createRequire } from 'node:module'
import { isAbsolute, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { answerJson, isJsonRequest, isSameOriginRequest, readJsonBody } from './lib/http.js'
import { discoverLocalMcp } from './lib/discover.js'
import {
  newId, publicDiscovered, publicServer, redactError, sanitizeServerName,
  signatureOf, storedIdOf, toMcpConfig, validateServer,
} from './lib/servers.js'

export const name = 'mcp-manager'
export const inject = ['tools']
const SNAPSHOT_ROUTE = '/dsh-mcp-manager/snapshot'
const ACTION_ROUTE = '/dsh-mcp-manager/action'
const VOLATILE_WRITE = Symbol.for('cosmokit.volatile.write')
const INPUT_FIELDS = ['serverName', 'kind', 'enabled', 'transport', 'type', 'url', 'command', 'args', 'env', 'headers', 'cwd', 'label']

/** Resolve host exports, not a guessed lib/index.js (Schemastery exports .mjs/.cjs). */
export async function loadHostModule(specifier) {
  const errors = []
  try { return await import(specifier) } catch (error) { errors.push(error) }
  const anchors = [import.meta.url, join(process.cwd(), 'package.json')]
  if (typeof process.argv[1] === 'string' && isAbsolute(process.argv[1])) anchors.push(process.argv[1])
  if (typeof process.resourcesPath === 'string' && process.resourcesPath !== '') {
    anchors.push(join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'))
    anchors.push(join(process.resourcesPath, 'app.asar.unpacked', 'dsh', 'package.json'))
  }
  for (const anchor of new Set(anchors)) {
    try {
      const require = createRequire(anchor)
      const file = require.resolve(specifier)
      return await import(pathToFileURL(file).href)
    } catch (error) { errors.push(error) }
  }
  throw new Error(`Cannot load ${specifier}: ${redactError(errors.at(-1))}`)
}

function pickSchemaBuilder(namespace) {
  const candidates = [namespace?.Schema, namespace?.default?.Schema, namespace?.default]
  return candidates.find((candidate) => candidate && typeof candidate.object === 'function') || null
}

export function defineConfig(S) {
  const Server = S.object({
    id: S.string().default(''), serverName: S.string().default(''),
    kind: S.string(), enabled: S.boolean().default(true),
    transport: S.string(), url: S.string().default(''),
    command: S.string().default(''), args: S.array(String).default([]),
    env: S.dict(String).default({}), headers: S.dict(String).default({}),
    cwd: S.string().default(''), source: S.string().default(''),
    sourcePath: S.string().default(''), label: S.string().default(''),
  })
  return S.object({ servers: S.array(Server).default([]).description('MCP servers managed by this plugin.').volatile() })
}

let schemaError = ''
export const Config = await (async () => {
  try {
    const S = pickSchemaBuilder(await loadHostModule('@deepseek-ai/schemastery'))
    if (!S) throw new Error('Host schema builder is unavailable')
    return defineConfig(S)
  } catch (error) {
    schemaError = redactError(error)
    return undefined
  }
})()

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function fail(errorCode, error, extra = {}) {
  return { ok: false, errorCode, error, ...extra }
}

class ActionFailure extends Error {
  constructor(result) { super(result.error); this.result = result }
}

function pluginApi(ctx) {
  if (typeof ctx.plugin === 'function') return ctx.plugin.bind(ctx)
  if (typeof ctx.registry?.plugin === 'function') return ctx.registry.plugin.bind(ctx.registry)
  return null
}

function definitionsOf(ctx) {
  try {
    const definitions = ctx.tools?.definitions?.()
    if (definitions && typeof definitions[Symbol.iterator] === 'function') {
      return [...definitions].map((item) => Array.isArray(item) ? item[1] : item)
    }
    return isRecord(definitions) ? Object.values(definitions) : []
  } catch { return [] }
}

function listMcpTools(ctx, serverName) {
  const prefix = `mcp__${serverName}__`
  return [...new Set(definitionsOf(ctx).filter((tool) => typeof tool?.name === 'string' && tool.name.startsWith(prefix)).map((tool) => tool.name))].sort()
}

function rawServers(source) {
  const value = source?.servers
  // Real Schemastery volatile values are immutable {get()} references, not arrays.
  if (value && typeof value === 'object' && VOLATILE_WRITE in value && typeof value.get === 'function') return value.get()
  return value === undefined ? [] : value
}

function connectionIdentity(server) {
  const only = server.transport === 'stdio'
    ? { command: server.command, args: server.args || [], env: server.env || {}, cwd: server.cwd || '' }
    : { url: server.url, headers: server.headers || {} }
  const canonical = (value) => {
    if (Array.isArray(value)) return value.map(canonical)
    if (isRecord(value)) return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]))
    return value
  }
  return JSON.stringify(canonical({ transport: server.transport, ...only }))
}

/** Lifecycle/persistence seam: tests supply a fake MCP plugin, never a real connection. */
export function createManager(ctx, config, dependencies = {}) {
  const startPlugin = pluginApi(ctx)
  const state = {
    servers: [], configurationErrors: [], mounts: new Map(), statuses: new Map(),
    discovered: [], scanWarnings: [], scannedAt: 0, disposed: false, persisting: false,
    mcpClient: dependencies.mcpClient || null, mcpError: dependencies.mcpError || '',
  }
  const scanLocal = dependencies.discover || discoverLocalMcp
  const readinessJobs = new Set()
  let mutationChain = Promise.resolve()
  let syncChain = Promise.resolve()

  function parseServers(source) {
    const raw = rawServers(source)
    if (!Array.isArray(raw)) return { servers: [], errors: [fail('invalid_server', 'Stored servers must be an array', { field: 'servers' })] }
    const names = new Set(), ids = new Set(), servers = [], errors = []
    raw.forEach((item, index) => {
      const candidate = isRecord(item) && !item.id ? { ...item, id: storedIdOf(item) } : item
      const checked = validateServer(candidate, names)
      if (checked.error) { errors.push({ ...fail(checked.errorCode, checked.error, { field: checked.field }), index }); return }
      const server = checked.value
      if (ids.has(server.id)) { errors.push(fail('invalid_server', 'Stored servers contain duplicate ids', { field: 'id', index })); return }
      names.add(server.serverName)
      ids.add(server.id)
      servers.push(server)
    })
    return { servers, errors }
  }

  function refreshServers() {
    const source = ctx.fiber?.effectiveConfig ?? config
    const parsed = parseServers(source)
    state.servers = parsed.servers
    state.configurationErrors = parsed.errors
  }
  refreshServers()

  function persistenceTarget() {
    if (state.disposed || !Config || state.configurationErrors.length > 0) return null
    const editor = ctx.get?.('configEditor')
    const entry = ctx.fiber?.entry
    if (!editor || typeof editor.edit !== 'function' || typeof editor.entries !== 'function' || !entry || !entry.fiber || entry.fiber.state !== 2 || entry.fiber.uid === null) return null
    try { return editor.entries().includes(entry) ? { editor, entry } : null } catch { return null }
  }

  function capabilities() {
    return { canPersist: persistenceTarget() !== null, canConnect: !state.disposed && !!state.mcpClient && !!startPlugin }
  }

  function statusOf(server) {
    const current = state.statuses.get(server.id) || {}
    const mount = state.mounts.get(server.id)
    if (mount?.disposalFailed) return { status: 'error', tools: [], error: current.error || 'The previous MCP instance could not be stopped' }
    if (!server.enabled) return { status: 'disabled', tools: [], error: '' }
    const matching = mount && mount.signature === signatureOf(server) && !mount.disposing
    if (matching) {
      if (current.error) return { status: 'error', tools: [], error: current.error }
      const tools = listMcpTools(ctx, server.serverName)
      if (mount.ready) return { status: tools.length > 0 ? 'tools_registered' : 'ready', tools, error: '' }
      return { status: current.status || 'connecting', tools, error: '' }
    }
    if (!capabilities().canConnect) return { status: 'error', tools: [], error: state.mcpError || 'MCP client plugin API is unavailable' }
    return { status: 'connecting', tools: [], error: '' }
  }

  function snapshot() {
    const imported = (entry) => state.servers.some((server) => (
      server.sourcePath && server.sourcePath === entry.sourcePath && server.label === entry.name
    ) || connectionIdentity(server) === connectionIdentity(entry))
    return {
      ok: true, mcpClient: !!state.mcpClient, mcpError: redactError(state.mcpError, state.servers),
      schemaError: redactError(schemaError, state.servers), capabilities: capabilities(),
      configurationErrors: state.configurationErrors,
      lifecycleErrors: [...state.mounts.values()].filter((mount) => mount.disposalFailed).map((mount) => ({
        id: mount.server.id, serverName: mount.server.serverName, errorCode: 'disposal_failed',
        error: redactError(state.statuses.get(mount.server.id)?.error || 'The previous MCP instance could not be stopped', mount.server),
      })),
      servers: state.servers.map((server) => publicServer(server, statusOf(server))),
      discovered: state.discovered.map((entry) => publicDiscovered(entry, imported(entry))),
      scannedAt: state.scannedAt, scanWarnings: state.scanWarnings,
      sources: [...new Set(state.discovered.map((entry) => entry.source))],
    }
  }

  function log(level, message, server) {
    ctx.logger?.[level]?.(`mcp-manager: ${redactError(message, server ? [server] : state.servers)}`)
  }

  async function disposeMount(id) {
    const mount = state.mounts.get(id)
    if (!mount) return true
    if (mount.disposalFailed) { mount.disposing = null; mount.disposalFailed = false }
    if (mount.disposing) return mount.disposing
    mount.cancelled = true
    mount.ready = false
    mount.disposing = (async () => {
      try {
        await mount.fiber?.dispose?.()
        if (state.mounts.get(id) === mount) state.mounts.delete(id)
        return true
      } catch (error) {
        mount.disposalFailed = true
        const message = `The previous MCP instance could not be stopped: ${redactError(error, mount.server)}`
        state.statuses.set(id, { status: 'error', error: message })
        log('warn', message, mount.server)
        return false
      }
    })()
    return mount.disposing
  }

  function watchReadiness(mount, fiber = mount.fiber) {
    const task = Promise.resolve(fiber).then((settled) => {
      if (state.disposed || mount.cancelled || state.mounts.get(mount.server.id) !== mount) return
      const actual = settled || fiber
      // Fiber.await() may resolve in an inactive state when required services are absent.
      mount.ready = actual?.state === 2 && actual?.uid !== null
      state.statuses.set(mount.server.id, { status: mount.ready ? 'ready' : 'idle', error: '' })
    }).catch((error) => {
      if (state.disposed || mount.cancelled || state.mounts.get(mount.server.id) !== mount) return
      mount.ready = false
      state.statuses.set(mount.server.id, { status: 'error', error: redactError(error, mount.server) })
    })
    readinessJobs.add(task)
    task.then(() => readinessJobs.delete(task))
  }

  function mountServer(server) {
    if (state.disposed || !server.enabled || state.mounts.has(server.id)) return
    if (!state.mcpClient || !startPlugin) {
      state.statuses.set(server.id, { status: 'error', error: state.mcpError || 'MCP client plugin API is unavailable' })
      return
    }
    // Reserve before invoking Cordis: concurrent/reentrant sync cannot start two fibers.
    const mount = { server, fiber: null, signature: signatureOf(server), ready: false, cancelled: false, disposing: null }
    state.mounts.set(server.id, mount)
    state.statuses.set(server.id, { status: 'connecting', error: '' })
    try {
      mount.fiber = startPlugin(state.mcpClient, toMcpConfig(server))
      watchReadiness(mount)
    } catch (error) {
      state.statuses.set(server.id, { status: 'error', error: redactError(error, server) })
    }
  }

  async function reconcileMounts() {
    if (state.disposed || state.persisting) return
    const desired = () => new Map(state.servers.filter((server) => server.enabled).map((server) => [server.id, server]))
    for (const [id, mount] of [...state.mounts]) {
      const next = desired().get(id)
      if (!next || mount.signature !== signatureOf(next)) await disposeMount(id)
      if (state.disposed || state.persisting) return
    }
    for (const [id, server] of desired()) if (!state.mounts.has(id)) mountServer(server)
    const ids = new Set(state.servers.map((server) => server.id))
    for (const id of state.statuses.keys()) if (!ids.has(id) && !state.mounts.has(id)) state.statuses.delete(id)
    for (const server of state.servers) if (!server.enabled && !state.mounts.get(server.id)?.disposalFailed) state.statuses.set(server.id, { status: 'disabled', error: '' })
  }

  function scheduleSync() {
    const job = syncChain.then(reconcileMounts)
    syncChain = job.catch((error) => log('error', `Live update failed: ${redactError(error, state.servers)}`))
    return syncChain
  }

  function foreignNames(servers) {
    const names = new Set()
    const editor = ctx.get?.('configEditor')
    try {
      for (const entry of editor?.entries?.() || []) {
        if (entry.options?.name !== '@deepseek-ai/dsh-mcp-client') continue
        const current = entry.fiber?.effectiveConfig ?? entry.fiber?.ctx?.fiber?.effectiveConfig
        const serverName = current?.serverName ?? entry.options.config?.serverName
        if (typeof serverName === 'string') names.add(serverName)
      }
    } catch { /* Optional inventory cannot expose secrets or start discovery. */ }
    const managed = new Set(servers.map((server) => server.serverName))
    for (const tool of definitionsOf(ctx)) {
      const match = typeof tool?.name === 'string' && tool.name.match(/^mcp__([A-Za-z0-9_-]{1,32})__/)
      if (match && !managed.has(match[1])) names.add(match[1])
    }
    for (const entry of state.discovered) if (entry.alreadyActive) names.add(entry.name)
    return names
  }

  async function mutate(build) {
    const task = mutationChain.then(async () => {
      if (state.disposed) return fail('plugin_disposed', 'MCP manager has been disposed', { persisted: false })
      const target = persistenceTarget()
      if (!target) return fail('persistence_unavailable', 'Configuration cannot be saved in this profile; no changes were applied', { persisted: false })
      let outcome
      state.persisting = true
      try {
        // ConfigEditor calls change under its profile/HMR lock, after loading the latest raw config.
        await target.editor.edit(target.entry, (current, inherited = {}) => {
          if (state.disposed) throw new ActionFailure(fail('plugin_disposed', 'MCP manager has been disposed', { persisted: false }))
          const parsed = parseServers({ servers: Object.hasOwn(current, 'servers') ? current.servers : inherited.servers })
          if (parsed.errors.length) throw new ActionFailure(parsed.errors[0])
          outcome = build(parsed.servers)
          if (outcome.ok === false) throw new ActionFailure(outcome)
          return { ...current, servers: outcome.servers }
        })
        // The host owns the volatile reference. Never assign config.servers here.
        refreshServers()
        return { ...snapshot(), persisted: true, ...(outcome.serverId ? { server: state.servers.filter((server) => server.id === outcome.serverId).map((server) => publicServer(server, statusOf(server)))[0] } : {}) }
      } catch (error) {
        if (error instanceof ActionFailure) return { ...error.result, persisted: false }
        return fail('persistence_failed', redactError(error, [...state.servers, ...(outcome?.servers || [])]), { persisted: false })
      } finally {
        state.persisting = false
        // Even after host rollback, reconciliation reads only the last committed manager state.
        scheduleSync()
      }
    })
    mutationChain = task.then(() => {}, () => {})
    return task
  }

  function fields(input, allowRouting = false) {
    const routing = allowRouting ? ['action', 'id', 'key', 'server', 'patch'] : []
    const unknown = Object.keys(input).find((field) => !INPUT_FIELDS.includes(field) && !routing.includes(field))
    if (unknown !== undefined) {
      throw new ActionFailure(fail('invalid_field', 'Unsupported MCP server configuration field', { field: /^[A-Za-z0-9_]{1,64}$/.test(unknown) ? unknown : 'server' }))
    }
    return Object.fromEntries(INPUT_FIELDS.filter((field) => Object.hasOwn(input, field)).map((field) => [field, input[field]]))
  }

  function addServer(input, forcedKind, provenance = {}, allowRouting = false) {
    if (!isRecord(input)) return fail('invalid_server', 'MCP server configuration must be an object', { field: 'server' })
    return mutate((servers) => {
      const used = new Set([...servers.map((server) => server.serverName), ...foreignNames(servers)])
      const checked = validateServer({ ...fields(input, allowRouting), ...provenance, id: newId(), ...(forcedKind !== undefined ? { kind: forcedKind } : {}) }, used)
      if (checked.error) return fail(checked.errorCode, checked.error, { field: checked.field })
      return { servers: [...servers, checked.value], serverId: checked.value.id }
    })
  }

  function updateServer(id, patch, allowRouting = false) {
    if (!isRecord(patch)) return fail('invalid_server', 'MCP server patch must be an object', { field: 'patch' })
    return mutate((servers) => {
      const index = servers.findIndex((server) => server.id === id)
      if (index < 0) return fail('unknown_server', 'Unknown MCP server')
      const used = new Set([...servers.filter((server) => server.id !== id).map((server) => server.serverName), ...foreignNames(servers)])
      const checked = validateServer({ ...servers[index], ...fields(patch, allowRouting), id }, used)
      if (checked.error) return fail(checked.errorCode, checked.error, { field: checked.field })
      const next = servers.slice()
      next[index] = checked.value
      return { servers: next, serverId: id }
    })
  }

  function removeServer(id) {
    return mutate((servers) => {
      if (!servers.some((server) => server.id === id)) return fail('unknown_server', 'Unknown MCP server')
      // Dispose only after the editor succeeds, never before persistence.
      return { servers: servers.filter((server) => server.id !== id) }
    })
  }

  function discover() {
    const warnings = []
    state.discovered = scanLocal(ctx, { warnings })
    state.scanWarnings = warnings
    state.scannedAt = Date.now()
    return snapshot()
  }

  function importDiscovered(key) {
    if (!state.discovered.some((entry) => entry.key === key)) discover()
    const found = state.discovered.find((entry) => entry.key === key)
    if (!found) return fail('not_found', 'That MCP was not found. Scan again, then import.')
    if (found.disabled) return fail('original_disabled', 'That MCP is disabled in its original config.')
    if (found.alreadyActive) return fail('already_imported', 'That MCP namespace is already configured in DSH.')
    return mutate((servers) => {
      if (servers.some((server) => (server.sourcePath && server.sourcePath === found.sourcePath && server.label === found.name) || connectionIdentity(server) === connectionIdentity(found))) {
        return fail('already_imported', 'That MCP configuration is already imported.')
      }
      const used = new Set([...servers.map((server) => server.serverName), ...foreignNames(servers)])
      const serverName = sanitizeServerName(found.name, new Set(used))
      const checked = validateServer({ ...found, id: newId(), serverName, kind: found.transport === 'stdio' ? 'local' : 'remote', label: found.name, enabled: true }, used)
      if (checked.error) return fail(checked.errorCode, checked.error, { field: checked.field })
      return { servers: [...servers, checked.value], serverId: checked.value.id }
    })
  }

  async function handleAction(body) {
    if (!isRecord(body)) return fail('invalid_body', 'Request body must be a JSON object')
    if (state.disposed) return fail('plugin_disposed', 'MCP manager has been disposed')
    try {
      const action = body.action
      if (action === 'snapshot' || action === 'list') return snapshot()
      if (action === 'discover') return discover()
      if (action === 'add') return await addServer(Object.hasOwn(body, 'server') ? body.server : body, body.kind, {}, !Object.hasOwn(body, 'server'))
      if (action === 'import') return await importDiscovered(body.key)
      if (action === 'update') return await updateServer(body.id, Object.hasOwn(body, 'patch') ? body.patch : body, !Object.hasOwn(body, 'patch'))
      if (action === 'enable') return await updateServer(body.id, { enabled: true })
      if (action === 'disable') return await updateServer(body.id, { enabled: false })
      if (action === 'remove') return await removeServer(body.id)
      return fail('unknown_action', 'Unknown MCP manager action')
    } catch (error) {
      return fail('internal_error', redactError(error, state.servers))
    }
  }

  if (typeof ctx.on === 'function') {
    ctx.on('loader/volatile-update', () => {
      if (state.disposed || state.persisting) return
      refreshServers()
      scheduleSync()
    })
    ctx.on('internal/status', (fiber) => {
      const mount = [...state.mounts.values()].find((entry) => entry.fiber === fiber || entry.fiber?.ctx?.fiber === fiber)
      if (!mount || mount.cancelled || state.disposed) return
      if (fiber.state === 1 || fiber.state === 5) {
        mount.ready = false
        state.statuses.set(mount.server.id, { status: 'connecting', error: '' })
      } else if (fiber.state === 2) {
        mount.ready = true
        state.statuses.set(mount.server.id, { status: 'ready', error: '' })
      } else {
        mount.ready = false
        if (typeof fiber.await === 'function') watchReadiness(mount, fiber.await())
        else state.statuses.set(mount.server.id, { status: 'idle', error: '' })
      }
    }, { global: true })
  }

  async function dispose() {
    if (state.disposed) return
    state.disposed = true
    await Promise.all([...state.mounts.keys()].map(disposeMount))
    await syncChain
  }
  ctx.effect?.(() => dispose, 'mcp-manager.mounts')
  scheduleSync()
  return {
    snapshot, handleAction, dispose, sync: scheduleSync,
    whenSynced: () => syncChain,
    whenConnectionsSettled: async () => { await syncChain; await Promise.all([...readinessJobs]) },
  }
}

/** Exact routes are not authenticated by webServer; use the host's existing guard. */
export function registerHttpRoutes(ctx, manager) {
  ctx.inject?.(['webServer', 'connection'], (inner) => {
    const webServer = inner.webServer
    if (!webServer || typeof webServer.register !== 'function') return
    const authorized = (request, response) => {
      try {
        const connection = inner.connection
        if (!connection || typeof connection.authorizeIndex !== 'function' || typeof connection.isTrusted !== 'function') {
          answerJson(response, 503, fail('authentication_unavailable', 'Host request authentication is unavailable'))
          return false
        }
        if (connection.isTrusted(request) !== true) {
          answerJson(response, 403, fail('cross_origin_denied', 'Host or origin is not trusted'))
          return false
        }
        // Only the authority-bound, signed owner browser cookie is accepted here.
        // Launch tokens exchange at GET /; API/operator cookies are not index cookies.
        return connection.authorizeIndex(request, response) === true
      } catch {
        answerJson(response, 503, fail('authentication_unavailable', 'Host request authentication is unavailable'))
        return false
      }
    }
    const sameOrigin = (request) => isSameOriginRequest(request, inner.get?.('webApp')?.getAdvertisedUrl?.())
    const register = (path, handler, label) => {
      const disposer = webServer.register({ kind: 'exact', path, handler })
      inner.effect?.(() => disposer, label)
    }
    register(SNAPSHOT_ROUTE, (request, response) => {
      if (!authorized(request, response)) return
      if (request.method !== 'GET') { response.writeHead(405, { allow: 'GET' }); response.end(); return }
      if (!sameOrigin(request)) { answerJson(response, 403, fail('cross_origin_denied', 'Cross-origin MCP manager requests are not allowed')); return }
      answerJson(response, 200, manager.snapshot())
    }, 'mcp-manager: snapshot')
    register(ACTION_ROUTE, async (request, response) => {
      if (!authorized(request, response)) return
      if (request.method !== 'POST') { response.writeHead(405, { allow: 'POST' }); response.end(); return }
      if (!sameOrigin(request)) { answerJson(response, 403, fail('cross_origin_denied', 'Cross-origin MCP manager actions are not allowed')); return }
      if (!isJsonRequest(request)) { answerJson(response, 415, fail('json_required', 'application/json required')); return }
      const body = await readJsonBody(request)
      if (body.error) { answerJson(response, body.httpStatus || 400, fail(body.errorCode, body.error)); return }
      try {
        const result = await manager.handleAction(body.value)
        const status = result?.ok === false ? (result.errorCode === 'persistence_failed' ? 500 : result.errorCode === 'persistence_unavailable' ? 409 : 400) : 200
        answerJson(response, status, result)
      } catch (error) {
        answerJson(response, 500, fail('internal_error', redactError(error)))
      }
    }, 'mcp-manager: action')
  })
}

export async function apply(ctx, config) {
  const settings = ctx.get?.('settings')
  if (typeof settings?.configure === 'function') ctx.effect(() => settings.configure({ auto: false }), 'mcp-manager.settings')
  let mcpClient = null, mcpError = ''
  try { mcpClient = await loadHostModule('@deepseek-ai/dsh-mcp-client') } catch (error) { mcpError = redactError(error); ctx.logger?.warn?.(`mcp-manager: ${mcpError}`) }
  const manager = createManager(ctx, config, { mcpClient, mcpError })
  ctx.tools.register({
    name: 'mcp_manager',
    description: 'Manage MCP servers for this DeepSeek Harness profile. Use list/discover before add/import/update/enable/disable/remove. Only stdio and streamable-http are supported. Mutations require profile persistence. Credentials in env/headers and recognizable URL/argument credentials are not returned; tools_registered is registration evidence, not a live connection probe.',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['list', 'discover', 'add', 'import', 'update', 'enable', 'disable', 'remove'] },
        id: { type: 'string' }, key: { type: 'string' }, kind: { type: 'string', enum: ['remote', 'local'] },
        serverName: { type: 'string', description: '1–32 letters, digits, underscores or hyphens.' },
        transport: { type: 'string', enum: ['stdio', 'streamable-http'] },
        url: { type: 'string' }, command: { type: 'string' }, args: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string' }, enabled: { type: 'boolean' }, label: { type: 'string' },
        env: { type: 'object', additionalProperties: { type: 'string' }, description: 'Omit on update to retain existing values; {} explicitly clears.' },
        headers: { type: 'object', additionalProperties: { type: 'string' }, description: 'Omit on update to retain existing values; {} explicitly clears.' },
      }, required: ['action'],
    },
    output: { schema: { type: 'object' }, render(_args, value) { return [{ type: 'text', text: JSON.stringify(value, null, 2) }] } },
    execute: manager.handleAction,
  })
  registerHttpRoutes(ctx, manager)
}
