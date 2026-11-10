import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { answerJson, isJsonRequest, readJsonBody } from './lib/http.js'
import { discoverLocalMcp } from './lib/discover.js'
import {
  newId,
  normalizeStored,
  publicDiscovered,
  publicServer,
  signatureOf,
  toMcpConfig,
} from './lib/servers.js'

export const name = 'mcp-manager'
export const inject = ['tools']

const SNAPSHOT_ROUTE = '/dsh-mcp-manager/snapshot'
const ACTION_ROUTE = '/dsh-mcp-manager/action'
const CONFIG_ROW_ID = 'mcp-manager'

function pickSchemaBuilder(namespace) {
  if (namespace === null || typeof namespace !== 'object') return null
  const candidates = [namespace.Schema, namespace.default?.Schema, namespace.default]
  for (const candidate of candidates) {
    if (candidate && typeof candidate.object === 'function') return candidate
  }
  return null
}

let Schema = null
try {
  Schema = pickSchemaBuilder(await import('@deepseek-ai/schemastery'))
} catch {
  Schema = null
}

function defineConfig(S) {
  const Server = S.object({
    id: S.string().default(''),
    serverName: S.string().default(''),
    kind: S.string().default('remote'),
    enabled: S.boolean().default(true),
    transport: S.string().default('streamable-http'),
    url: S.string().default(''),
    command: S.string().default(''),
    args: S.array(String).default([]),
    env: S.dict(String).default({}),
    headers: S.dict(String).default({}),
    cwd: S.string().default(''),
    source: S.string().default(''),
    sourcePath: S.string().default(''),
    label: S.string().default(''),
  })
  return S.object({
    servers: S.array(Server).default([]).description('MCP servers managed by this plugin.').volatile(),
  })
}

export const Config = (() => {
  if (!Schema) return undefined
  try {
    return defineConfig(Schema)
  } catch (error) {
    console.warn('mcp-manager: Config schema failed', error)
    return undefined
  }
})()

async function loadMcpClient() {
  const errors = []
  try {
    return await import('@deepseek-ai/dsh-mcp-client')
  } catch (error) {
    errors.push(error)
  }
  try {
    const require = createRequire(import.meta.url)
    return require('@deepseek-ai/dsh-mcp-client')
  } catch (error) {
    errors.push(error)
  }
  const candidates = []
  if (typeof process.resourcesPath === 'string' && process.resourcesPath !== '') {
    candidates.push(join(process.resourcesPath, 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-mcp-client', 'lib', 'index.js'))
    candidates.push(join(process.resourcesPath, 'app.asar.unpacked', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-mcp-client', 'lib', 'index.js'))
  }
  candidates.push(join(process.cwd(), 'node_modules', '@deepseek-ai', 'dsh-mcp-client', 'lib', 'index.js'))
  for (const file of candidates) {
    try {
      return await import(pathToFileURL(file).href)
    } catch (error) {
      errors.push(error)
    }
  }
  const detail = errors.map((error) => String(error?.message || error)).join('; ')
  throw new Error(`Cannot load @deepseek-ai/dsh-mcp-client: ${detail}`)
}

function pluginApi(ctx) {
  if (typeof ctx.plugin === 'function') return ctx.plugin.bind(ctx)
  if (typeof ctx.registry?.plugin === 'function') return ctx.registry.plugin.bind(ctx.registry)
  return null
}

function listMcpTools(ctx, serverName) {
  try {
    const definitions = ctx.tools?.definitions?.()
    const prefix = `mcp__${serverName}__`
    const names = []
    if (Array.isArray(definitions)) {
      for (const tool of definitions) {
        if (typeof tool?.name === 'string' && tool.name.startsWith(prefix)) names.push(tool.name)
      }
    } else if (definitions && typeof definitions === 'object') {
      for (const tool of definitions) {
        if (typeof tool?.name === 'string' && tool.name.startsWith(prefix)) names.push(tool.name)
      }
    }
    return names
  } catch {
    return []
  }
}

function readServers(config) {
  const used = new Set()
  const servers = []
  const raw = Array.isArray(config?.servers) ? config.servers : []
  for (const item of raw) {
    const server = normalizeStored(item, used)
    if (server) servers.push(server)
  }
  return servers
}

export async function apply(ctx, config) {
  const settings = ctx.get('settings')
  if (settings && typeof settings.configure === 'function') {
    try {
      ctx.effect(() => settings.configure({ auto: false }), 'mcp-manager.settings')
    } catch {
      // older hosts
    }
  }

  const state = {
    mcpClient: null,
    mcpError: '',
    mounts: new Map(),
    discovered: [],
    scannedAt: 0,
    statuses: new Map(),
  }

  try {
    state.mcpClient = await loadMcpClient()
  } catch (error) {
    state.mcpError = String(error?.message || error)
    ctx.logger?.warn?.(`mcp-manager: ${state.mcpError}`)
  }

  const startPlugin = pluginApi(ctx)

  function statusOf(server) {
    const current = state.statuses.get(server.id) || {}
    if (server.enabled !== true) {
      return { status: 'disabled', tools: [], error: '' }
    }
    const tools = listMcpTools(ctx, server.serverName)
    if (tools.length > 0) return { status: 'connected', tools, error: '' }
    if (current.error) return { status: 'error', tools: [], error: current.error }
    if (state.mounts.has(server.id)) return { status: current.status || 'connecting', tools: [], error: current.error || '' }
    if (state.mcpError) return { status: 'error', tools: [], error: state.mcpError }
    return { status: 'idle', tools: [], error: '' }
  }

  async function disposeMount(id) {
    const mount = state.mounts.get(id)
    if (!mount) return
    state.mounts.delete(id)
    try {
      await mount.fiber?.dispose?.()
    } catch (error) {
      ctx.logger?.warn?.(`mcp-manager: disposing ${id} failed: ${String(error?.message || error)}`)
    }
  }

  async function mountServer(server) {
    if (server.enabled !== true) {
      state.statuses.set(server.id, { status: 'disabled', error: '' })
      return
    }
    if (!state.mcpClient || !startPlugin) {
      state.statuses.set(server.id, { status: 'error', error: state.mcpError || 'MCP client plugin API is unavailable' })
      return
    }
    state.statuses.set(server.id, { status: 'connecting', error: '' })
    try {
      const fiber = startPlugin(state.mcpClient, toMcpConfig(server))
      state.mounts.set(server.id, { fiber, signature: signatureOf(server), serverName: server.serverName })
      await fiber
      const tools = listMcpTools(ctx, server.serverName)
      state.statuses.set(server.id, {
        status: tools.length > 0 ? 'connected' : 'connected',
        error: '',
      })
    } catch (error) {
      state.statuses.set(server.id, { status: 'error', error: String(error?.message || error) })
    }
  }

  async function syncMounts() {
    const servers = readServers(config)
    const wanted = new Map(servers.filter((server) => server.enabled).map((server) => [server.id, server]))
    for (const [id, mount] of [...state.mounts.entries()]) {
      const next = wanted.get(id)
      if (!next || mount.signature !== signatureOf(next)) {
        await disposeMount(id)
      }
    }
    for (const [id, server] of wanted) {
      if (!state.mounts.has(id)) await mountServer(server)
    }
    for (const server of servers) {
      if (server.enabled !== true) state.statuses.set(server.id, { status: 'disabled', error: '' })
    }
  }

  ctx.effect(() => () => {
    const jobs = [...state.mounts.keys()].map((id) => disposeMount(id))
    return Promise.all(jobs)
  }, 'mcp-manager.mounts')

  await syncMounts()

  if (typeof ctx.on === 'function') {
    ctx.on('loader/volatile-update', () => {
      syncMounts().catch((error) => {
        ctx.logger?.error?.(`mcp-manager: live update failed: ${String(error?.message || error)}`)
      })
    })
    ctx.on('tools/change', () => {
      for (const server of readServers(config)) {
        const tools = listMcpTools(ctx, server.serverName)
        const prev = state.statuses.get(server.id) || {}
        if (tools.length > 0) state.statuses.set(server.id, { ...prev, status: 'connected', error: '' })
      }
    })
  }

  async function persist(nextServers) {
    const editor = ctx.get('configEditor')
    const entry = ctx.fiber?.entry
    if (entry === undefined || editor === undefined) {
      config.servers = nextServers
      await syncMounts()
      return { persisted: false, reason: 'Configuration cannot be saved in this profile' }
    }
    await editor.edit(entry, (current) => ({ ...current, servers: nextServers }))
    config.servers = nextServers
    await syncMounts()
    return { persisted: true }
  }

  function snapshot() {
    const servers = readServers(config)
    const imported = (entry) => servers.some((server) => (
      server.sourcePath === entry.sourcePath && (server.label === entry.name || server.serverName === entry.name)
    ) || (
      server.transport === entry.transport
      && server.url === entry.url
      && server.command === entry.command
      && JSON.stringify(server.args || []) === JSON.stringify(entry.args || [])
    ))
    return {
      ok: true,
      mcpClient: state.mcpError === '',
      mcpError: state.mcpError,
      servers: servers.map((server) => publicServer(server, statusOf(server))),
      discovered: state.discovered.map((entry) => publicDiscovered(entry, imported(entry))),
      scannedAt: state.scannedAt,
      sources: [...new Set(state.discovered.map((entry) => entry.source))],
    }
  }

  function discover() {
    state.discovered = discoverLocalMcp(ctx)
    state.scannedAt = Date.now()
    return snapshot()
  }

  async function addServer(input, kind) {
    const servers = readServers(config)
    const used = new Set(servers.map((server) => server.serverName))
    const draft = normalizeStored({
      ...input,
      id: newId(),
      kind: kind || input.kind || 'remote',
      enabled: input.enabled !== false,
      label: input.label || input.name || input.serverName,
    }, used)
    if (!draft) return { ok: false, error: 'Incomplete MCP server configuration' }
    if (servers.some((server) => server.serverName === draft.serverName)) {
      return { ok: false, error: `serverName "${draft.serverName}" is already in use` }
    }
    const next = [...servers, draft]
    const saved = await persist(next)
    return { ...snapshot(), ...saved, server: publicServer(draft, statusOf(draft)) }
  }

  async function importDiscovered(key) {
    const entry = state.discovered.find((item) => item.key === key)
    if (!entry) {
      discover()
    }
    const found = state.discovered.find((item) => item.key === key)
    if (!found) return { ok: false, error: 'That MCP was not found. Scan again, then import.' }
    if (found.disabled) return { ok: false, error: 'That MCP is disabled in its original config.' }
    return addServer({
      serverName: found.name,
      kind: found.transport === 'streamable-http' ? 'remote' : 'local',
      transport: found.transport,
      url: found.url,
      command: found.command,
      args: found.args,
      env: found.env,
      headers: found.headers,
      cwd: found.cwd,
      source: found.source,
      sourcePath: found.sourcePath,
      label: found.name,
      enabled: true,
    }, found.transport === 'streamable-http' ? 'remote' : 'local')
  }

  async function updateServer(id, patch) {
    const servers = readServers(config)
    const index = servers.findIndex((server) => server.id === id)
    if (index < 0) return { ok: false, error: 'Unknown MCP server' }
    const used = new Set(servers.filter((server) => server.id !== id).map((server) => server.serverName))
    const nextItem = normalizeStored({ ...servers[index], ...patch, id }, used)
    if (!nextItem) return { ok: false, error: 'Incomplete MCP server configuration' }
    const next = servers.slice()
    next[index] = nextItem
    const saved = await persist(next)
    return { ...snapshot(), ...saved, server: publicServer(nextItem, statusOf(nextItem)) }
  }

  async function removeServer(id) {
    const servers = readServers(config)
    if (!servers.some((server) => server.id === id)) return { ok: false, error: 'Unknown MCP server' }
    await disposeMount(id)
    state.statuses.delete(id)
    const saved = await persist(servers.filter((server) => server.id !== id))
    return { ...snapshot(), ...saved }
  }

  async function handleAction(body) {
    const action = String(body?.action || '')
    if (action === 'snapshot' || action === 'list') return snapshot()
    if (action === 'discover') return discover()
    if (action === 'add') return addServer(body.server || body, body.kind || body.server?.kind)
    if (action === 'import') return importDiscovered(String(body.key || ''))
    if (action === 'update') return updateServer(String(body.id || ''), body.patch || body)
    if (action === 'enable') return updateServer(String(body.id || ''), { enabled: true })
    if (action === 'disable') return updateServer(String(body.id || ''), { enabled: false })
    if (action === 'remove') return removeServer(String(body.id || ''))
    return { ok: false, error: `Unknown action "${action}"` }
  }

  ctx.tools.register({
    name: 'mcp_manager',
    description:
      'Manage MCP servers for this DeepSeek Harness profile. '
      + 'Use action=list to see configured servers, action=discover to scan local MCP configs '
      + '(Claude Code, Claude Desktop, Cursor, VS Code, Codex, Gemini, Continue, Cline, Roo, Windsurf, Trae, workspace .mcp.json), '
      + 'action=add for a remote streamable-http MCP, action=import to enable a discovered local MCP, '
      + 'and enable/disable/remove to change saved servers. Secrets in env/headers are not returned.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'discover', 'add', 'import', 'update', 'enable', 'disable', 'remove'],
          description: 'Operation to perform.',
        },
        id: { type: 'string', description: 'Saved server id for update/enable/disable/remove.' },
        key: { type: 'string', description: 'Discovered MCP key for import.' },
        kind: { type: 'string', enum: ['remote', 'local'] },
        serverName: { type: 'string', description: 'Public MCP namespace, letters/digits/_/- up to 32 chars.' },
        url: { type: 'string', description: 'Remote streamable-http endpoint.' },
        command: { type: 'string', description: 'Local stdio executable.' },
        args: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string' },
        enabled: { type: 'boolean' },
      },
      required: ['action'],
    },
    output: {
      schema: { type: 'object' },
      render(_args, value) {
        return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
      },
    },
    async execute(args) {
      const payload = { ...args, server: args }
      return handleAction(payload)
    },
  })

  const publish = (path, handler, label) => {
    const webServer = ctx.get('webServer')
    if (!webServer || typeof webServer.register !== 'function') return
    const disposer = webServer.register({ kind: 'exact', path, handler })
    ctx.effect(() => disposer, label)
  }

  try {
    ctx.inject?.(['webServer'], (inner) => {
      const webServer = inner.webServer
      if (!webServer || typeof webServer.register !== 'function') return
      const register = (path, handler, label) => {
        const disposer = webServer.register({ kind: 'exact', path, handler })
        if (typeof inner.effect === 'function') inner.effect(() => disposer, label)
      }
      register(SNAPSHOT_ROUTE, (request, response) => {
        if (request.method !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        answerJson(response, 200, snapshot())
      }, 'mcp-manager: snapshot')
      register(ACTION_ROUTE, async (request, response) => {
        if (request.method !== 'POST') {
          response.writeHead(405, { allow: 'POST' })
          response.end()
          return
        }
        if (!isJsonRequest(request)) {
          answerJson(response, 415, { ok: false, error: 'application/json required' })
          return
        }
        const body = await readJsonBody(request)
        if (body.error) {
          answerJson(response, 400, { ok: false, error: body.error })
          return
        }
        try {
          const result = await handleAction(body.value)
          answerJson(response, result?.ok === false ? 400 : 200, result)
        } catch (error) {
          answerJson(response, 500, { ok: false, error: String(error?.message || error) })
        }
      }, 'mcp-manager: action')
    })
  } catch (error) {
    ctx.logger?.warn?.(`mcp-manager: routes unavailable: ${String(error?.message || error)}`)
  }

  void CONFIG_ROW_ID
  void publish
}
