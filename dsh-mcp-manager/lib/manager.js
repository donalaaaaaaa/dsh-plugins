import { createHmac, randomBytes } from 'node:crypto'
import { Config, schemaError } from './host.js'
import { discoverLocalMcp, nativeNamespaceNames } from './discover.js'
import { createDemandLeases } from './demand.js'
import { createProbes } from './probes.js'
import { createOAuth, OAuthError } from './oauth.js'
import { createPolicyClient, rawToolName } from './tool-policy.js'
import { planImportBatch, planPluginSync, pluginUpdateMatcher } from './import-preview.js'
import { parsePastedConfigs } from './paste.js'
import {
  connectionIdentity, newId, publicDiscovered, publicServer, publicToolFilter, redactError,
  signatureOf, storedIdOf, toMcpConfig, validateServer,
} from './servers.js'

const VOLATILE_WRITE = Symbol.for('cosmokit.volatile.write')
const INPUT_FIELDS = ['serverName', 'kind', 'enabled', 'transport', 'type', 'url', 'command', 'args', 'env', 'headers', 'cwd', 'label', 'activationMode', 'enabledTools', 'disabledTools', 'authMode', 'oauthClientId']

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function fail(errorCode, error, extra = {}) {
  return { ok: false, errorCode, error, ...extra }
}

// The deployed SDK emits this diagnostic for an HTTP 401 during protocol
// negotiation, before it has accepted MCP data. Do not interpret arbitrary
// business-tool messages or a generic network failure as rejected OAuth.
function unauthorizedHandshake(error) {
  return /(?:^|: )(?:SdkHttpError: )?Version negotiation failed: the server requires authorization \(HTTP 401\)$/.test(redactError(error))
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

// All tools for a namespace occupy one contiguous range in the sorted list.
// Keep literal prefix matching: both server names and tool names can contain "__".
function toolsForNamespace(sortedNames, serverName) {
  const prefix = `mcp__${serverName}__`
  let left = 0, right = sortedNames.length
  while (left < right) {
    const middle = Math.floor((left + right) / 2)
    if (sortedNames[middle] < prefix) left = middle + 1
    else right = middle
  }
  let end = left
  while (end < sortedNames.length && sortedNames[end].startsWith(prefix)) end += 1
  return sortedNames.slice(left, end)
}

function rawServers(source) {
  const value = source?.servers
  // Real Schemastery volatile values are immutable {get()} references, not arrays.
  if (value && typeof value === 'object' && VOLATILE_WRITE in value && typeof value.get === 'function') return value.get()
  return value === undefined ? [] : value
}

function importedMatcher(servers) {
  const connections = new Set(servers.map(connectionIdentity))
  const origins = new Set(servers.filter(server => server.sourcePath).map(server => JSON.stringify([server.sourcePath, server.label])))
  return entry => origins.has(JSON.stringify([entry.sourcePath, entry.name])) || connections.has(connectionIdentity(entry))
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
  let publicConfig
  let toolFilters = new Map()
  const demand = createDemandLeases(scheduleSync, dependencies.idleTimeoutMs)
  const oauth = (dependencies.createOAuth ?? createOAuth)(ctx, {
    getServer: id => state.servers.find(server => server.id === id),
    onChange: () => { if (!state.disposed) scheduleSync() },
  })
  let oauthReady = Promise.resolve()
  const probes = createProbes(ctx, state.mcpClient, oauth)
  const authRecovery = new Set()
  const clientFor = dependencies.createPolicyClient ?? createPolicyClient
  const previewSecret = randomBytes(32)
  let scanGeneration = 0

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
    for (const id of authRecovery) {
      const previous = state.servers.find(item => item.id === id), next = parsed.servers.find(item => item.id === id)
      if (!next || next.authMode !== 'oauth' || !previous || signatureOf(next) !== signatureOf(previous)) authRecovery.delete(id)
    }
    state.servers = parsed.servers
    state.configurationErrors = parsed.errors
    demand.retain(state.servers)
    probes.cancelChanged(state.servers)
    oauthReady = Promise.resolve(oauth.sync(state.servers)).catch(() => log('warn', 'OAuth credentials could not be loaded'))
    publicConfig = undefined
    toolFilters.clear()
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
    return { canPersist: persistenceTarget() !== null, canConnect: !state.disposed && !!state.mcpClient && !!startPlugin,
      canProbe: !state.disposed && probes.available }
  }

  function transportStatus(mount) {
    return mount.fiber && state.mcpClient?.connectionStatusOf?.(mount.fiber)
  }

  function statusOf(server, toolNames, canConnect) {
    const current = state.statuses.get(server.id) || {}
    const mount = state.mounts.get(server.id)
    if (mount?.disposalFailed) return { status: 'error', tools: [], error: current.error || 'The previous MCP instance could not be stopped' }
    if (probes.failures.has(server.serverName)) return { status: 'error', tools: [], error: probes.failures.get(server.serverName).error }
    if (!server.enabled) return { status: 'disabled', tools: [], error: '' }
    if (server.activationMode === 'on_demand' && !demand.get(server.id)) return { status: 'standby', tools: [], error: '' }
    if (server.authMode === 'oauth' && oauth.status(server).status !== 'authorized') return { status: 'waiting_credentials', tools: [], error: '' }
    const matching = mount && !mount.disposing && (mount.server === server || mount.signature === signatureOf(server))
    if (matching) {
      if (current.error) return { status: 'error', tools: [], error: current.error }
      const live = transportStatus(mount)?.current()
      if (live && live.state !== 'connected') {
        const statuses = { connecting: 'connecting', reconnecting: 'reconnecting', 'waiting-credentials': 'waiting_credentials', failed: 'error', closed: 'idle' }
        const error = live.lastError || (live.state === 'failed' ? live.reason || 'MCP connection failed' : '')
        return { status: statuses[live.state] || 'idle', tools: [], error }
      }
      const tools = toolsForNamespace(toolNames, server.serverName)
      if (live || mount.ready) return { status: tools.length > 0 ? 'tools_registered' : 'ready', tools, error: '' }
      return { status: current.status || 'connecting', tools, error: '' }
    }
    if (!canConnect) return { status: 'error', tools: [], error: state.mcpError || 'MCP client plugin API is unavailable' }
    if (!mount && current.error) return { status: 'error', tools: [], error: current.error }
    return { status: 'connecting', tools: [], error: '' }
  }

  function snapshot() {
    if (!publicConfig) {
      const imported = state.discovered.length ? importedMatcher(state.servers) : null
      const comparePlugin = pluginUpdateMatcher(state.servers)
      publicConfig = {
        mcpError: redactError(state.mcpError, state.servers), schemaError: redactError(schemaError, state.servers),
        configurationErrors: state.configurationErrors, scanWarnings: state.scanWarnings,
        servers: state.servers.map(server => publicServer(server)),
        discovered: state.discovered.map(entry => {
          const row = publicDiscovered(entry, imported(entry))
          const update = comparePlugin(entry, row)
          if (update) { row.imported = true; row.pluginUpdate = update }
          return row
        }),
        sources: [...new Set(state.discovered.map(entry => entry.source))],
      }
    }
    // Callers receive detached rows and arrays. Only configuration-derived
    // values are cached; capabilities, transport errors and tools stay live.
    const view = structuredClone(publicConfig)
    const available = capabilities()
    const definitions = state.mounts.size ? definitionsOf(ctx) : []
    const defMap = state.mounts.size
      ? new Map(definitions.filter(tool => typeof tool?.name === 'string' && tool.name.startsWith('mcp__')).map(tool => [tool.name, tool]))
      : new Map()
    const toolNames = [...defMap.keys()].sort()
    state.servers.forEach((server, index) => {
      const live = statusOf(server, toolNames, available.canConnect)
      if (live.tools.length) {
        if (!toolFilters.has(server.id)) toolFilters.set(server.id, publicToolFilter(server))
        live.tools = live.tools.filter(toolFilters.get(server.id))
      }
      const lease = demand.get(server.id)
      const rawTools = live.tools.length
        ? live.tools.map(name => {
            const def = defMap.get(name)
            return def ? rawToolName(server.serverName, def) : undefined
          }).filter(name => typeof name === 'string')
        : undefined
      Object.assign(
        view.servers[index],
        live,
        {
          demandActive: !!lease,
          ...(lease ? { demandCalls: lease.calls || 0, ...(lease.expiresAt ? { demandExpiresAt: lease.expiresAt } : {}) } : {}),
          ...(rawTools?.length ? { rawTools } : {}),
          error: redactError(live.error, server),
        },
      )
      if (server.authMode === 'oauth') {
        const row = view.servers[index]
        row.oauth = oauth.status(server)
        row.error = oauth.redact(server, row.error)
        row.tools = row.tools.filter(name => name === oauth.redact(server, name))
        if (row.rawTools) row.rawTools = row.rawTools.filter(name => name === oauth.redact(server, name))
      }
    })
    return {
      ok: true, mcpClient: !!state.mcpClient, ...view, capabilities: available,
      lifecycleErrors: [...state.mounts.values()].filter((mount) => mount.disposalFailed).map((mount) => ({
        id: mount.server.id, serverName: mount.server.serverName, errorCode: 'disposal_failed',
        error: redactError(state.statuses.get(mount.server.id)?.error || 'The previous MCP instance could not be stopped', mount.server),
      })).concat(Array.from(probes.failures.values(), row => ({ ...row }))),
      scannedAt: state.scannedAt,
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
        const closure = transportStatus(mount)?.closure()
        if (closure && (!closure.closeConfirmed || closure.cleanupError !== undefined)) {
          throw new Error(closure.cleanupError || 'MCP transport closure could not be confirmed')
        }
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
      if (mount.ready) authRecovery.delete(mount.server.id)
      state.statuses.set(mount.server.id, { status: mount.ready ? 'ready' : 'idle', error: '' })
    }).catch(async (error) => {
      if (state.disposed || mount.cancelled || state.mounts.get(mount.server.id) !== mount) return
      mount.ready = false
      state.statuses.set(mount.server.id, { status: 'error', error: redactError(error, mount.server) })
      if (mount.server.authMode === 'oauth' && unauthorizedHandshake(error)) {
        const first = !authRecovery.has(mount.server.id)
        authRecovery.add(mount.server.id)
        try { await oauth.rejected(mount.server, { refresh: first }) }
        catch { /* The OAuth state indicates whether the owner must reauthorize. */ }
        if (first && !mount.cancelled && !state.disposed && oauth.status(mount.server).status === 'authorized') {
          mount.restartForAuth = true
          scheduleSync()
        }
      }
    })
    readinessJobs.add(task)
    mount.readiness = task
    task.then(() => readinessJobs.delete(task))
  }

  function mountServer(server) {
    if (state.disposed || !server.enabled || state.mounts.has(server.id)) return
    if (!state.mcpClient || !startPlugin) {
      state.statuses.set(server.id, { status: 'error', error: state.mcpError || 'MCP client plugin API is unavailable' })
      return
    }
    // Reserve before invoking Cordis: concurrent/reentrant sync cannot start two fibers.
    const mount = { server, fiber: null, lease: demand.get(server.id), signature: signatureOf(server), ready: false, cancelled: false, disposing: null }
    state.mounts.set(server.id, mount)
    state.statuses.set(server.id, { status: 'connecting', error: '' })
    try {
      const lease = mount.lease
      const sourceClient = server.authMode === 'oauth' ? oauth.wrapClient(state.mcpClient, server) : state.mcpClient
      const client = clientFor(sourceClient, server, {
        onCallStart() {
          const current = state.servers.find(item => item.id === server.id)
          if (state.disposed || mount.cancelled || !current?.enabled || state.mounts.get(server.id) !== mount ||
              (current !== server && signatureOf(current) !== mount.signature)) throw new Error('This MCP configuration is no longer active')
          if (current.authMode === 'oauth' && oauth.status(current).status !== 'authorized') throw new Error('MCP authorization is no longer active')
          if (lease) {
            if (demand.get(server.id) !== lease) throw new Error('This MCP activation has been released')
            demand.begin(server.id)
          }
        },
        onCallEnd() { if (lease) demand.end(server.id, lease) },
      })
      const config = toMcpConfig(server)
      mount.fiber = startPlugin(client, server.authMode === 'oauth' ? oauth.config(server, config) : config)
      watchReadiness(mount)
    } catch (error) {
      state.statuses.set(server.id, { status: 'error', error: redactError(error, server) })
    }
  }

  async function reconcileMounts() {
    if (state.disposed || state.persisting) return
    if (state.servers.some(server => server.authMode === 'oauth')) await oauthReady
    if (state.disposed || state.persisting) return
    const desired = () => new Map(state.servers.filter(server => server.enabled &&
      (server.authMode !== 'oauth' || oauth.status(server).status === 'authorized') &&
      (server.activationMode !== 'on_demand' || demand.get(server.id))).map(server => [server.id, server]))
    // Build the desired set once per synchronous pass. Re-read it after an
    // awaited teardown so a concurrent config update cannot start an obsolete
    // replacement fiber.
    let desiredServers = desired()
    const readNative = () => {
      try { return nativeNamespaceNames(ctx) } catch { return null }
    }
    let nativeNames = readNative()
    for (const [id, mount] of [...state.mounts]) {
      const next = desiredServers.get(id)
      if (!next || mount.restartForAuth || mount.signature !== signatureOf(next) || mount.lease !== demand.get(id) || nativeNames?.has(mount.server.serverName)) {
        await disposeMount(id)
        desiredServers = desired()
        nativeNames = readNative()
      }
      if (state.disposed || state.persisting) return
    }
    // An external profile edit can replace a stored id while keeping the host
    // namespace. Keep that namespace occupied until the old fiber is gone.
    const occupied = new Map([...state.mounts.values()].map(mount => [mount.server.serverName, mount]))
    for (const [id, server] of desiredServers) {
      if (state.mounts.has(id)) continue
      if (probes.failures.has(server.serverName)) continue
      if (!nativeNames || nativeNames.has(server.serverName)) {
        const error = nativeNames ? 'This namespace is already owned by the DSH MCP manager' : 'Host MCP namespace inventory is unavailable'
        state.statuses.set(id, { status: 'error', error })
        continue
      }
      const previous = occupied.get(server.serverName)
      if (!previous) mountServer(server)
      else if (previous.disposalFailed) state.statuses.set(id, { status: 'error', error: 'The previous MCP instance with this name could not be stopped' })
    }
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
    let names
    try { names = nativeNamespaceNames(ctx) }
    catch { throw new ActionFailure(fail('inventory_unavailable', 'Host MCP namespace inventory is unavailable')) }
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
      } catch (error) {
        // Volatile signals were deferred during the edit. The host may already
        // have committed another writer's change or rolled back our own.
        refreshServers()
        if (error instanceof ActionFailure) return { ...error.result, persisted: false }
        return fail('persistence_failed', redactError(error, [...state.servers, ...(outcome?.servers || [])]), { persisted: false })
      } finally {
        state.persisting = false
        // Even after host rollback, reconciliation reads only the last committed manager state.
        scheduleSync()
      }
      // At this point the host has committed the edit. A renderer or host
      // service read failure must not invite clients to replay the mutation.
      try {
        refreshServers()
        const result = snapshot()
        return { ...result, persisted: true, ...(outcome.serverId ? { server: result.servers.find(server => server.id === outcome.serverId) } : {}) }
      } catch {
        return fail('saved_refresh_failed', 'Configuration was saved, but the manager could not refresh it', { persisted: true })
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
      const current = servers[index]
      const candidate = { ...current, ...fields(patch, allowRouting), id }
      if (candidate.enabledTools === null) delete candidate.enabledTools
      const used = new Set(servers.filter((server) => server.id !== id).map((server) => server.serverName))
      if (candidate.serverName !== current.serverName || (candidate.enabled && !current.enabled)) {
        for (const name of foreignNames(servers)) used.add(name)
      }
      const checked = validateServer(candidate, used)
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

  function findTarget(body) {
    return state.servers.find(server => body.id !== undefined ? server.id === body.id : server.serverName === body.serverName)
  }

  async function setDemand(body, activate) {
    await mutationChain
    const server = findTarget(body)
    if (!server) return fail('unknown_server', 'Unknown MCP server')
    if (!server.enabled) return fail('server_disabled', 'Enable this configuration before requesting its tools')
    if (server.activationMode !== 'on_demand') return fail('not_on_demand', 'This server uses always-on activation')
    if (activate && server.authMode === 'oauth' && oauth.status(server).status !== 'authorized') return fail('oauth_required', 'Authorize this MCP in the panel first')
    if (activate && (!capabilities().canConnect || probes.failures.has(server.serverName))) return fail('activation_unavailable', 'The MCP cannot be started')
    if (!activate && demand.get(server.id)?.calls) return fail('server_busy', 'This MCP has an active call; release it after the call finishes')
    if (activate) demand.activate(server.id)
    else demand.release(server.id)
    await scheduleSync()
    const mount = state.mounts.get(server.id)
    if (activate && mount?.readiness && !mount.cancelled) {
      // Returning promptly on slow startup leaves the status visible and gives
      // the model a chance to inspect it later. Never repeat the initial mount.
      let timer
      try { await Promise.race([mount.readiness, new Promise(resolve => { timer = setTimeout(resolve, 10_000); timer.unref?.() })]) }
      finally { clearTimeout(timer) }
    }
    const result = snapshot(), visible = result.servers.find(item => item.id === server.id)
    if (!visible) return fail('unknown_server', 'The MCP configuration was removed')
    if (visible.status === 'error') return fail(activate ? 'activation_failed' : 'release_failed', visible.error)
    return { ...result, server: visible }
  }

  async function probe(body) {
    const server = findTarget(body)
    if (!server) return fail('unknown_server', 'Unknown MCP server')
    if (server.authMode === 'oauth' && oauth.status(server).status !== 'authorized') return fail('oauth_required', 'Authorize this MCP in the panel first')
    if (!probes.available) return fail('probe_unavailable', 'The installed host does not provide MCP diagnostics')
    if (probes.failures.has(server.serverName) || state.mounts.get(server.id)?.disposalFailed) {
      return fail('probe_cleanup_failed', 'Previous MCP cleanup is unconfirmed. Restart the host before testing again.')
    }
    let result
    try {
      result = await probes.run(server)
      if (server.authMode === 'oauth' && !result.ok && result.closeConfirmed && !result.cleanupError && unauthorizedHandshake(result.error)) {
        await oauth.rejected(server)
        if (oauth.status(server).status === 'authorized' && findTarget({ id: server.id }) === server) {
          result = await probes.run(server)
          if (!result.ok && unauthorizedHandshake(result.error)) await oauth.rejected(server, { refresh: false })
        }
      }
    }
    catch (error) {
      if (error.errorCode === 'probe_changed') return fail('probe_changed', 'The previous diagnostic was canceled or is still closing')
      return fail('probe_failed', server.authMode === 'oauth' ? 'The OAuth diagnostic could not complete' : redactError(error, server))
    }
    if (state.disposed) return fail('plugin_disposed', 'MCP manager has been disposed')
    const current = findTarget({ id: server.id })
    if (!current || signatureOf(current) !== signatureOf(server)) return fail('probe_changed', 'Configuration changed during the diagnostic')
    return { ...snapshot(), probe: result }
  }

  // The model-facing mcp_manager is wired exclusively to handleAction.
  // Authorization actions are dispatched by the authenticated web route.
  async function handleOwnerAction(body, redirectUri) {
    if (state.disposed) return fail('plugin_disposed', 'MCP manager has been disposed')
    try {
      await oauthReady
      if (body.action === 'oauth_complete') {
        const url = new URL(body.callbackUrl)
        const expected = new URL(redirectUri)
        if (url.origin !== expected.origin || url.pathname !== expected.pathname || url.username || url.password || url.hash) {
          return fail('oauth_callback_invalid', 'The OAuth callback address does not match this host')
        }
        const values = {}
        for (const key of ['state', 'code', 'iss', 'error']) {
          if (url.searchParams.getAll(key).length > 1) return fail('oauth_callback_invalid', 'Ambiguous OAuth callback')
          if (url.searchParams.has(key)) values[key] = url.searchParams.get(key)
        }
        const completed = await oauth.callback(values)
        authRecovery.delete(completed.serverId)
        await scheduleSync()
        return snapshot()
      }
      const server = findTarget(body)
      if (!server || server.authMode !== 'oauth') return fail('oauth_required', 'Choose a saved remote OAuth configuration')
      if (body.action === 'oauth_start') {
        probes.cancel(server.id)
        const { authorizationUrl } = await oauth.start(server, redirectUri)
        return { ...snapshot(), authorizationUrl: String(authorizationUrl) }
      }
      if (body.action === 'oauth_disconnect') {
        probes.cancel(server.id)
        const { revocation } = await oauth.disconnect(server)
        demand.release(server.id)
        await scheduleSync()
        return { ...snapshot(), revocation }
      }
      return fail('unknown_action', 'Unknown authorization action')
    } catch (error) {
      // OAuth errors can carry callback URLs, tokens, client registration and
      // upstream response bodies. Only expose stable public diagnostics.
      if (error instanceof OAuthError) return fail(error.errorCode, error.message)
      return fail('oauth_failed', 'Authorization could not be completed. Check the server and public client registration, then retry.')
    }
  }

  function discover() {
    const warnings = []
    state.discovered = scanLocal(ctx, { warnings, includeBlocked: true })
    state.scanWarnings = warnings
    state.scannedAt = Date.now()
    scanGeneration++
    publicConfig = undefined
    return snapshot()
  }

  function planImport(keys, servers, activationMode) {
    const plan = planImportBatch({ keys, discovered: state.discovered, servers, reservedNames: foreignNames(servers), activationMode })
    // Each scan is a distinct private input version, even when credentials
    // change without affecting the redacted preview. Nothing private is hashed.
    const revision = createHmac('sha256', previewSecret)
      .update(JSON.stringify([scanGeneration, activationMode, plan.previews])).digest('base64url')
    return { ...plan, revision }
  }

  function importBatch(body, commit) {
    const { keys, activationMode = 'on_demand' } = body
    if (!Array.isArray(keys) || !keys.length || keys.length > 100 ||
        keys.some(key => typeof key !== 'string' || !key) || new Set(keys).size !== keys.length) {
      return fail('invalid_selection', 'Select 1 to 100 distinct scanned configurations')
    }
    if (activationMode !== 'always' && activationMode !== 'on_demand') return fail('invalid_activation_mode', 'Unknown activation mode')
    if (!commit) {
      const plan = planImport(keys, state.servers, activationMode)
      return { ...snapshot(), preview: plan.previews, previewRevision: plan.revision }
    }
    return mutate(servers => {
      const plan = planImport(keys, servers, activationMode)
      if (body.previewRevision !== plan.revision) return fail('preview_changed', 'The selection or its import results changed. Preview it again.')
      if (!plan.candidates.length) return fail('import_blocked', 'All selected configurations must be ready before importing')
      return { servers: [...servers, ...plan.candidates], serverId: plan.candidates[0].id }
    })
  }

  async function restartServer(body) {
    await mutationChain
    const server = findTarget(body)
    if (!server) return fail('unknown_server', 'Unknown MCP server')
    if (!server.enabled) return fail('server_disabled', 'Enable this configuration before restarting it')
    if (server.authMode === 'oauth' && oauth.status(server).status !== 'authorized') return fail('oauth_required', 'Authorize this MCP in the panel first')
    if (!capabilities().canConnect || probes.failures.has(server.serverName)) return fail('activation_unavailable', 'The MCP cannot be started')
    if (demand.get(server.id)?.calls) return fail('server_busy', 'This MCP has an active call; restart it after the call finishes')
    const stopped = await disposeMount(server.id)
    if (!stopped) return fail('disposal_failed', state.statuses.get(server.id)?.error || 'The previous MCP instance could not be stopped')
    state.statuses.delete(server.id)
    if (server.activationMode === 'on_demand') demand.activate(server.id)
    await scheduleSync()
    const mount = state.mounts.get(server.id)
    if (mount?.readiness && !mount.cancelled) {
      let timer
      try { await Promise.race([mount.readiness, new Promise(resolve => { timer = setTimeout(resolve, 10_000); timer.unref?.() })]) }
      finally { clearTimeout(timer) }
    }
    const result = snapshot(), visible = result.servers.find(item => item.id === server.id)
    if (!visible) return fail('unknown_server', 'The MCP configuration was removed')
    if (visible.status === 'error') return fail('activation_failed', visible.error)
    return { ...result, server: visible }
  }

  function planSync(key, servers) {
    const plan = planPluginSync({ key, discovered: state.discovered, servers, reservedNames: foreignNames(servers) })
    const revision = createHmac('sha256', previewSecret)
      .update(JSON.stringify(['sync', scanGeneration, plan.preview])).digest('base64url')
    return { ...plan, revision }
  }

  function syncPlugin(body, commit) {
    const { key } = body
    if (typeof key !== 'string' || !key) return fail('invalid_selection', 'Select a scanned Codex plugin entry')
    if (!commit) {
      const plan = planSync(key, state.servers)
      return { ...snapshot(), preview: [plan.preview], previewRevision: plan.revision }
    }
    return mutate(servers => {
      const plan = planSync(key, servers)
      if (body.previewRevision !== plan.revision) return fail('preview_changed', 'The scanned plugin or saved server changed. Preview it again.')
      if (!plan.nextServers) return fail(plan.preview.reasonCode || 'import_blocked', plan.preview.reason || 'This plugin cannot be synced')
      return { servers: plan.nextServers, serverId: plan.serverId }
    })
  }

  function parsePaste(body) {
    if (typeof body.text !== 'string') return fail('invalid_paste', 'Paste a JSON or Codex TOML MCP configuration')
    const activationMode = body.activationMode ?? 'on_demand'
    if (activationMode !== 'always' && activationMode !== 'on_demand') return fail('invalid_activation_mode', 'Unknown activation mode')
    const reserved = new Set([...state.servers.map(s => s.serverName), ...foreignNames(state.servers)])
    const parsed = parsePastedConfigs(body.text, { existingNames: reserved, activationMode })
    if (!parsed.ok) return fail(parsed.errorCode, parsed.error)
    return {
      ...snapshot(),
      paste: {
        format: parsed.format,
        items: parsed.items.map(({ candidate, ...publicItem }) => publicItem),
      },
    }
  }

  function addMany(body) {
    const list = body.servers
    if (!Array.isArray(list) || !list.length || list.length > 50) {
      return fail('invalid_selection', 'Provide 1 to 50 MCP server configurations')
    }
    const defaultActivation = body.activationMode
    if (defaultActivation !== undefined && defaultActivation !== 'always' && defaultActivation !== 'on_demand') {
      return fail('invalid_activation_mode', 'Unknown activation mode')
    }
    return mutate(servers => {
      const used = new Set([...servers.map(server => server.serverName), ...foreignNames(servers)])
      const additions = []
      for (const raw of list) {
        if (!isRecord(raw)) return fail('invalid_server', 'Each MCP server configuration must be an object', { field: 'servers' })
        const entryFields = fields(raw, false)
        if (defaultActivation !== undefined && entryFields.activationMode === undefined) {
          entryFields.activationMode = defaultActivation
        }
        const checked = validateServer({ ...entryFields, id: newId() }, used)
        if (checked.error) return fail(checked.errorCode, checked.error, { field: checked.field })
        used.add(checked.value.serverName)
        additions.push(checked.value)
      }
      return { servers: [...servers, ...additions], serverId: additions[0].id }
    })
  }

  function importDiscovered(key) {
    if (!state.discovered.some((entry) => entry.key === key)) discover()
    return mutate((servers) => {
      const plan = planImport([key], servers, 'always')
      if (!plan.candidates.length) return fail(plan.previews[0].reasonCode, plan.previews[0].reason)
      return { servers: [...servers, ...plan.candidates], serverId: plan.candidates[0].id }
    })
  }

  async function handleAction(body) {
    if (!isRecord(body)) return fail('invalid_body', 'Request body must be a JSON object')
    if (state.disposed) return fail('plugin_disposed', 'MCP manager has been disposed')
    try {
      const action = body.action
      if (action === 'snapshot' || action === 'list') return snapshot()
      if (action === 'discover') return discover()
      if (action === 'activate' || action === 'release') return await setDemand(body, action === 'activate')
      if (action === 'restart') return await restartServer(body)
      if (action === 'probe') return await probe(body)
      if (action === 'preview_import' || action === 'import_many') return await importBatch(body, action === 'import_many')
      if (action === 'preview_sync' || action === 'sync_plugin') return await syncPlugin(body, action === 'sync_plugin')
      if (action === 'parse_paste') return parsePaste(body)
      if (action === 'add_many') return await addMany(body)
      if (action === 'add') return await addServer(Object.hasOwn(body, 'server') ? body.server : body, body.kind, {}, !Object.hasOwn(body, 'server'))
      if (action === 'import') return await importDiscovered(body.key)
      if (action === 'update') return await updateServer(body.id, Object.hasOwn(body, 'patch') ? body.patch : body, !Object.hasOwn(body, 'patch'))
      if (action === 'enable') return await updateServer(body.id, { enabled: true })
      if (action === 'disable') return await updateServer(body.id, { enabled: false })
      if (action === 'remove') return await removeServer(body.id)
      return fail('unknown_action', 'Unknown MCP manager action')
    } catch (error) {
      if (error instanceof ActionFailure) return error.result
      return fail('internal_error', redactError(error, state.servers))
    }
  }

  let fleetWatch
  const fleetScope = ctx.inject?.(['mcpManager'], (scope) => {
    const fleet = scope.mcpManager
    if (typeof fleet?.watch !== 'function') return
    scope.effect(() => {
      const controller = new AbortController()
      fleetWatch = controller
      const finished = (async () => {
        let previous
        try {
          for await (const rows of fleet.watch(controller.signal)) {
            if (state.disposed || controller.signal.aborted) break
            const names = new Set(rows.map(row => row.name))
            // watch publishes whole lists for status changes too. A retained
            // cleanup record still owns its name until it disappears entirely.
            const changed = state.servers.some(server => server.enabled
              && (!previous || previous.has(server.serverName) !== names.has(server.serverName)))
            previous = names
            if (changed) await scheduleSync()
          }
        } catch {
          if (!controller.signal.aborted && !state.disposed) log('warn', 'Host MCP namespace subscription ended')
        } finally {
          if (fleetWatch === controller) {
            fleetWatch = undefined
            if (!state.disposed) scheduleSync()
          }
        }
      })()
      return () => { controller.abort(); return finished }
    }, 'mcp-manager.native-fleet')
  })

  if (typeof ctx.on === 'function') {
    ctx.on('mcp-manager/status', (name) => {
      if (!fleetWatch && !state.disposed && state.servers.some(server => server.enabled && server.serverName === name)) scheduleSync()
    }, { global: true })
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
    demand.clear()
    const stoppingMounts = [...state.mounts.keys()].map(disposeMount)
    await Promise.all([fleetScope?.dispose?.(), probes.dispose(), oauth.dispose(), ...stoppingMounts])
    await syncChain
  }
  ctx.effect?.(() => dispose, 'mcp-manager.mounts')
  scheduleSync()
  return {
    snapshot, handleAction, handleOwnerAction, dispose, sync: scheduleSync,
    whenSynced: () => syncChain,
    whenConnectionsSettled: async () => { await syncChain; await Promise.all([...readinessJobs]) },
  }
}
