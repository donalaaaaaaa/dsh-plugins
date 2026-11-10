const SERVER_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/

export function newId() {
  return `mcp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

export function sanitizeServerName(raw, used) {
  const names = used instanceof Set ? used : new Set(used || [])
  let base = String(raw || '')
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32)
  if (!base) base = 'server'
  if (!/^[A-Za-z]/.test(base)) base = `s_${base}`.slice(0, 32)
  let name = base
  let n = 2
  while (names.has(name) || !SERVER_NAME_PATTERN.test(name)) {
    const suffix = `_${n}`
    name = `${base.slice(0, Math.max(1, 32 - suffix.length))}${suffix}`
    n += 1
    if (n > 99) {
      name = `s_${Date.now().toString(36)}`.slice(0, 32)
      break
    }
  }
  names.add(name)
  return name
}

export function asStringRecord(value) {
  if (value === undefined || value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const out = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof key !== 'string' || key === '') continue
    if (item === undefined || item === null) continue
    out[key] = String(item)
  }
  return out
}

export function asStringList(value) {
  if (!Array.isArray(value)) return []
  return value.filter((item) => typeof item === 'string').map((item) => item)
}

export function transportOf(raw) {
  const type = String(raw?.type || raw?.transport || '').toLowerCase()
  if (type === 'stdio' || type === 'local') return 'stdio'
  if (type === 'streamable-http' || type === 'http' || type === 'sse' || type === 'remote') return 'streamable-http'
  if (typeof raw?.url === 'string' && raw.url.trim() !== '') return 'streamable-http'
  if (typeof raw?.command === 'string' && raw.command.trim() !== '') return 'stdio'
  return ''
}

export function normalizeDiscovered(source, sourcePath, name, raw) {
  if (raw === undefined || raw === null || typeof raw !== 'object') return null
  const transport = transportOf(raw)
  if (transport === '') return null
  const url = typeof raw.url === 'string' ? raw.url.trim() : ''
  const command = typeof raw.command === 'string' ? raw.command.trim() : ''
  if (transport === 'streamable-http' && url === '') return null
  if (transport === 'stdio' && command === '') return null
  const headers = asStringRecord(raw.headers)
  const env = asStringRecord(raw.env)
  const args = asStringList(raw.args)
  const cwd = typeof raw.cwd === 'string' ? raw.cwd : (typeof raw.workingDirectory === 'string' ? raw.workingDirectory : '')
  return {
    key: `${source}:${sourcePath}:${name}`,
    name: String(name),
    source,
    sourcePath,
    transport,
    url,
    command,
    args,
    env,
    headers,
    cwd,
    disabled: raw.disabled === true || raw.enabled === false,
  }
}

export function normalizeStored(raw, usedNames) {
  if (raw === undefined || raw === null || typeof raw !== 'object') return null
  const transport = raw.transport === 'stdio' || raw.transport === 'streamable-http'
    ? raw.transport
    : transportOf(raw)
  if (transport === '') return null
  const serverName = sanitizeServerName(raw.serverName || raw.name || raw.label, usedNames)
  const url = typeof raw.url === 'string' ? raw.url.trim() : ''
  const command = typeof raw.command === 'string' ? raw.command.trim() : ''
  if (transport === 'streamable-http' && url === '') return null
  if (transport === 'stdio' && command === '') return null
  return {
    id: typeof raw.id === 'string' && raw.id !== '' ? raw.id : newId(),
    serverName,
    kind: raw.kind === 'local' ? 'local' : 'remote',
    enabled: raw.enabled !== false,
    transport,
    url,
    command,
    args: asStringList(raw.args),
    env: asStringRecord(raw.env),
    headers: asStringRecord(raw.headers),
    cwd: typeof raw.cwd === 'string' ? raw.cwd : '',
    source: typeof raw.source === 'string' ? raw.source : '',
    sourcePath: typeof raw.sourcePath === 'string' ? raw.sourcePath : '',
    label: typeof raw.label === 'string' && raw.label !== '' ? raw.label : String(raw.name || serverName),
  }
}

export function toMcpConfig(server) {
  const shared = {
    serverName: server.serverName,
    failOnStartupError: false,
  }
  if (server.transport === 'stdio') {
    return {
      ...shared,
      transport: 'stdio',
      command: server.command,
      args: server.args || [],
      env: server.env || {},
      cwd: server.cwd || '',
    }
  }
  return {
    ...shared,
    transport: 'streamable-http',
    url: server.url,
    headers: server.headers || {},
  }
}

export function signatureOf(server) {
  return JSON.stringify({
    serverName: server.serverName,
    transport: server.transport,
    url: server.url,
    command: server.command,
    args: server.args,
    env: server.env,
    headers: server.headers,
    cwd: server.cwd,
    enabled: server.enabled,
  })
}

function maskRecord(record) {
  const out = {}
  for (const key of Object.keys(record || {})) out[key] = '••••'
  return out
}

export function publicServer(server, extra = {}) {
  return {
    id: server.id,
    serverName: server.serverName,
    kind: server.kind,
    enabled: server.enabled,
    transport: server.transport,
    url: server.url,
    command: server.command,
    args: server.args,
    cwd: server.cwd,
    source: server.source,
    sourcePath: server.sourcePath,
    label: server.label,
    envKeys: Object.keys(server.env || {}),
    headerKeys: Object.keys(server.headers || {}),
    env: maskRecord(server.env),
    headers: maskRecord(server.headers),
    ...extra,
  }
}

export function publicDiscovered(entry, imported) {
  return {
    key: entry.key,
    name: entry.name,
    source: entry.source,
    sourcePath: entry.sourcePath,
    transport: entry.transport,
    url: entry.url,
    command: entry.command,
    args: entry.args,
    cwd: entry.cwd,
    disabled: entry.disabled === true,
    envKeys: Object.keys(entry.env || {}),
    headerKeys: Object.keys(entry.headers || {}),
    imported,
    alreadyActive: entry.alreadyActive === true,
  }
}
