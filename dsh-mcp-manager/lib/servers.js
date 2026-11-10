import { createHash, randomUUID } from 'node:crypto'

// Keep the manager's public namespace contract identical to dsh-mcp-client.
export const SERVER_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/
const REDACTED = '[redacted]'

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function failure(errorCode, field, error) {
  return { errorCode, field, error }
}

export function newId() {
  return `mcp_${randomUUID().replace(/-/g, '')}`
}

export function storedIdOf(raw) {
  if (typeof raw?.id === 'string' && raw.id !== '') return raw.id
  const namespace = raw?.serverName ?? raw?.name ?? raw?.label ?? ''
  return `mcp_legacy_${createHash('sha256').update(String(namespace)).digest('hex').slice(0, 24)}`
}

// Only discovery imports need a generated namespace. User add/update never rename.
export function sanitizeServerName(raw, used) {
  const names = used instanceof Set ? used : new Set(used || [])
  let base = String(raw || '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32)
  if (!base) base = 'server'
  let name = base
  for (let n = 2; names.has(name); n += 1) {
    const suffix = `_${n}`
    name = `${base.slice(0, 32 - suffix.length)}${suffix}`
  }
  names.add(name)
  return name
}

// Compatibility helpers do not stringify objects or silently filter mixed lists.
export function asStringRecord(value) {
  if (!isRecord(value) || Object.values(value).some((item) => typeof item !== 'string')) return {}
  return Object.fromEntries(Object.entries(value))
}

export function asStringList(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string') ? value.slice() : []
}

function declaredTransport(value) {
  if (typeof value !== 'string' || CONTROL_CHARACTERS.test(value)) return ''
  const type = value.trim().toLowerCase()
  if (type === 'stdio' || type === 'local') return 'stdio'
  if (type === 'streamable-http' || type === 'http' || type === 'remote') return 'streamable-http'
  return ''
}

export function transportOf(raw) {
  if (!isRecord(raw)) return ''
  const declarations = ['transport', 'type'].filter((key) => raw[key] !== undefined)
  if (declarations.length > 0) {
    const types = declarations.map((key) => declaredTransport(raw[key]))
    return types.every((type) => type !== '' && type === types[0]) ? types[0] : ''
  }
  const hasUrl = typeof raw.url === 'string' && raw.url.trim() !== ''
  const hasCommand = typeof raw.command === 'string' && raw.command.trim() !== ''
  if (hasUrl === hasCommand) return ''
  return hasUrl ? 'streamable-http' : 'stdio'
}

function validateRecord(value, field) {
  const errorCode = field === 'headers' ? 'invalid_headers' : 'invalid_env'
  if (value === undefined) return { value: {} }
  if (!isRecord(value)) return failure(errorCode, field, `${field} must be an object of string values`)
  const entries = Object.entries(value)
  const seen = new Set()
  for (const [key, item] of entries) {
    if (typeof item !== 'string') return failure(errorCode, field, `${field} must contain only string values`)
    if (field === 'headers') {
      if (CONTROL_CHARACTERS.test(key) || !HEADER_NAME_PATTERN.test(key) || seen.has(key.toLowerCase())) {
        return failure(errorCode, field, 'Header names must be valid and unique (case-insensitive)')
      }
      // Fetch's Headers uses ByteString; HTAB is valid, CR/LF and DEL are not.
      if (/[^\t\x20-\x7e\x80-\xff]/.test(item)) {
        return failure(errorCode, field, 'Header values contain unsupported characters')
      }
      seen.add(key.toLowerCase())
    } else {
      if (key === '' || key.includes('=') || /\s/.test(key) || CONTROL_CHARACTERS.test(key) || CONTROL_CHARACTERS.test(item)) {
        return failure(errorCode, field, 'Environment names and values must not contain invalid names or control characters')
      }
      const name = process.platform === 'win32' ? key.toUpperCase() : key
      if (seen.has(name)) return failure(errorCode, field, 'Environment names must be unique for this operating system')
      seen.add(name)
    }
  }
  // Object.fromEntries preserves an own __proto__ key without invoking a setter.
  return { value: Object.fromEntries(entries) }
}

/** Validate a managed server without coercing input or changing its namespace. */
export function validateServer(raw, usedNames = new Set()) {
  if (!isRecord(raw)) return failure('invalid_server', 'server', 'MCP server configuration must be an object')
  const serverName = raw.serverName !== undefined ? raw.serverName : raw.name !== undefined ? raw.name : raw.label
  if (typeof serverName !== 'string' || CONTROL_CHARACTERS.test(serverName) || !SERVER_NAME_PATTERN.test(serverName)) {
    return failure('invalid_name', 'serverName', 'serverName must contain 1–32 letters, digits, underscores or hyphens')
  }
  if (usedNames.has(serverName)) return failure('duplicate_name', 'serverName', `serverName "${serverName}" is already in use`)
  const transport = transportOf(raw)
  if (transport === '') {
    return failure('unsupported_transport', 'transport', 'Only stdio and streamable-http transports are supported; specify an unambiguous transport')
  }
  const kind = transport === 'stdio' ? 'local' : 'remote'
  if (raw.kind !== undefined && raw.kind !== kind) {
    return failure('invalid_kind', 'kind', `kind must be "${kind}" for this transport`)
  }
  if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') {
    return failure('invalid_enabled', 'enabled', 'enabled must be a boolean')
  }
  for (const field of ['url', 'command', 'cwd', 'source', 'sourcePath', 'label', 'name', 'id']) {
    if (raw[field] !== undefined && (typeof raw[field] !== 'string' || CONTROL_CHARACTERS.test(raw[field]))) {
      return failure(`invalid_${['url', 'command', 'cwd'].includes(field) ? field : 'field'}`, field, `${field} must be a string without control characters`)
    }
  }
  const url = (raw.url || '').trim()
  const command = (raw.command || '').trim()
  if (transport === 'streamable-http') {
    let parsed
    try {
      if (!/^https?:\/\//i.test(url) || /[\s\\]/.test(url)) throw new Error('Invalid URL')
      parsed = new URL(url)
      if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) throw new Error('Invalid URL')
    } catch {
      return failure('invalid_url', 'url', 'url must be an absolute HTTP or HTTPS URL without whitespace or backslashes')
    }
  } else if (command === '') {
    return failure('invalid_command', 'command', 'A non-empty stdio executable is required')
  }
  if (raw.args !== undefined && (!Array.isArray(raw.args) || raw.args.some((arg) => typeof arg !== 'string' || arg.includes('\0')))) {
    return failure('invalid_args', 'args', 'args must be an array of strings without NUL characters')
  }
  const env = validateRecord(raw.env, 'env')
  if (env.error) return env
  const headers = validateRecord(raw.headers, 'headers')
  if (headers.error) return headers
  return {
    value: {
      id: raw.id || newId(),
      serverName,
      kind,
      enabled: raw.enabled !== false,
      transport,
      url,
      command,
      args: raw.args === undefined ? [] : raw.args.slice(),
      env: env.value,
      headers: headers.value,
      cwd: raw.cwd || '',
      source: raw.source || '',
      sourcePath: raw.sourcePath || '',
      label: raw.label || raw.name || serverName,
    },
  }
}

export function normalizeDiscovered(source, sourcePath, name, raw) {
  if (!isRecord(raw) || typeof name !== 'string' || name === '') return null
  if (raw.disabled !== undefined && typeof raw.disabled !== 'boolean') return null
  const transport = transportOf(raw)
  if (transport === '') return null
  const checked = validateServer({
    ...raw,
    serverName: 'discovered',
    kind: transport === 'stdio' ? 'local' : 'remote',
    cwd: raw.cwd ?? raw.workingDirectory,
    label: name,
    source,
    sourcePath,
  })
  if (checked.error) return null
  const server = checked.value
  return {
    key: `${source}:${sourcePath}:${name}`,
    name,
    source,
    sourcePath,
    transport,
    url: server.url,
    command: server.command,
    args: server.args,
    env: server.env,
    headers: server.headers,
    cwd: server.cwd,
    disabled: raw.disabled === true || raw.enabled === false,
  }
}

export function normalizeStored(raw, usedNames = new Set()) {
  const checked = validateServer(isRecord(raw) && !raw.id ? { ...raw, id: storedIdOf(raw) } : raw, usedNames)
  if (checked.error) return null
  usedNames.add(checked.value.serverName)
  return checked.value
}

export function toMcpConfig(server) {
  const shared = {
    serverName: server.serverName,
    // The host otherwise swallows initial connection failure and activates the fiber.
    failOnStartupError: true,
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

function sortedRecord(record) {
  return Object.fromEntries(Object.entries(record || {}).sort(([a], [b]) => a.localeCompare(b)))
}

export function signatureOf(server) {
  return JSON.stringify({
    serverName: server.serverName,
    transport: server.transport,
    url: server.url,
    command: server.command,
    args: server.args,
    env: sortedRecord(server.env),
    headers: sortedRecord(server.headers),
    cwd: server.cwd,
    enabled: server.enabled,
  })
}

function secretKey(key) {
  const normalized = String(key).replace(/([a-z])([A-Z])/g, '$1_$2').replace(/[-\s]/g, '_').toLowerCase()
  return /^(?:token|access_token|refresh_token|id_token|api_key|apikey|api_token|key|secret|client_secret|password|passwd|pwd|authorization|proxy_authorization|auth|credential|credentials|signature|sig|bearer_token|cookie|set_cookie|x_api_key|x_auth_token|x_amz_signature|x_amz_credential|x_amz_security_token)$/.test(normalized)
    || /(?:^|_)(?:token|password|passwd|secret|api_key|private_key)$/.test(normalized)
}

/** Redact only explicit URL credentials and credential-named query/fragment values. */
export function redactUrl(value) {
  if (typeof value !== 'string' || !/^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(value)) return value
  let parsed
  try { parsed = new URL(value) } catch { return value }
  let changed = false
  if (parsed.username || parsed.password) {
    parsed.username = 'redacted'
    parsed.password = parsed.password ? 'redacted' : ''
    changed = true
  }
  const maskParams = (params) => {
    for (const key of new Set(params.keys())) {
      if (secretKey(key)) {
        // Keep duplicate parameter count and order intact.
        const next = [...params].map(([name, val]) => [name, name === key ? REDACTED : val])
        for (const name of new Set(params.keys())) params.delete(name)
        for (const [name, val] of next) params.append(name, val)
        changed = true
      }
    }
  }
  maskParams(parsed.searchParams)
  if (parsed.hash.includes('=')) {
    const params = new URLSearchParams(parsed.hash.slice(1))
    const before = params.toString()
    maskParams(params)
    if (before !== params.toString()) parsed.hash = params.toString()
  }
  return changed ? parsed.href : value
}

function redactText(value) {
  if (typeof value !== 'string') return value
  let text = value.replace(/\b[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s"'<>]+/g, (url) => redactUrl(url))
  text = text.replace(/(^|\s)(--?)([A-Za-z][A-Za-z0-9_-]*)(=|\s+)("[^"]*"|'[^']*'|[^\s]+)/g, (match, lead, dashes, key, separator, val) => {
    if (!secretKey(key)) return match
    return `${lead}${dashes}${key}${separator}${REDACTED}`
  })
  text = text.replace(/(^|[\s,;])([A-Za-z_][A-Za-z0-9_-]*)=("[^"]*"|'[^']*'|[^\s,;]+)/g, (match, lead, key) => secretKey(key) ? `${lead}${key}=${REDACTED}` : match)
  text = text.replace(/(^|\s)([A-Za-z][A-Za-z0-9_-]*):\s*([^\r\n]+)/g, (match, lead, key) => secretKey(key) ? `${lead}${key}: ${REDACTED}` : match)
  return text
}

function credentialValues(server, allRecords = false) {
  const values = []
  for (const record of [server?.env, server?.headers]) {
    for (const [key, value] of Object.entries(record || {})) {
      if ((!allRecords && !secretKey(key)) || typeof value !== 'string' || value === '') continue
      values.push(value)
      // Authorization errors sometimes echo only the bearer value.
      if (/^(?:Bearer|Basic)\s+\S+$/i.test(value)) values.push(value.replace(/^\S+\s+/, ''))
    }
  }
  const args = server?.args || []
  for (let i = 0; i < args.length; i += 1) {
    const flag = args[i].match(/^--?([A-Za-z][A-Za-z0-9_-]*)(?:=(.*))?$/s)
    if (flag && secretKey(flag[1])) {
      const value = flag[2] ?? args[i + 1]
      if (value) values.push(value)
    }
  }
  for (const field of [server?.url, server?.command, ...args]) {
    if (typeof field !== 'string') continue
    for (const match of field.matchAll(/\b[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s"'<>]+/g)) {
      try {
        const url = new URL(match[0])
        if (url.username) values.push(decodeURIComponent(url.username))
        if (url.password) values.push(decodeURIComponent(url.password))
        for (const [key, value] of url.searchParams) if (secretKey(key) && value) values.push(value)
      } catch { /* malformed URLs are handled by validation */ }
    }
  }
  return [...new Set(values)].sort((a, b) => b.length - a.length)
}

function redactKnown(value, server, allRecords = false) {
  let text = redactText(value)
  if (typeof text !== 'string') return text
  for (const secret of credentialValues(server, allRecords)) {
    // Match complete credential values; a short value must not redact substrings
    // in unrelated package names, hostnames, or normal positional arguments.
    for (const value of new Set([secret, encodeURIComponent(secret)])) {
      const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const before = /^[A-Za-z0-9_]/.test(value) ? '(?<![A-Za-z0-9_])' : ''
      const after = /[A-Za-z0-9_]$/.test(value) ? '(?![A-Za-z0-9_])' : ''
      text = text.replace(new RegExp(`${before}${escaped}${after}`, 'g'), () => REDACTED)
    }
  }
  return text
}

export function redactError(error, servers = []) {
  let current = error
  const parts = []
  const seen = new Set()
  while (current && !seen.has(current) && parts.length < 3) {
    seen.add(current)
    parts.push(typeof current.message === 'string' ? current.message : String(current))
    current = current.cause
  }
  let text = parts.join(': ') || String(error || '')
  text = redactText(text)
  for (const server of Array.isArray(servers) ? servers : [servers]) text = redactKnown(text, server, true)
  return text.slice(0, 4096)
}

function publicConnection(server) {
  const args = (server.args || []).map((arg, i, all) => {
    const previous = i > 0 ? all[i - 1].match(/^--?([A-Za-z][A-Za-z0-9_-]*)$/) : null
    if (previous && secretKey(previous[1]) && !/^--?[A-Za-z]/.test(arg)) return REDACTED
    return redactKnown(arg, server)
  })
  const values = {
    url: redactKnown(server.url || '', server),
    command: redactKnown(server.command || '', server),
    args,
    cwd: redactKnown(server.cwd || '', server),
  }
  const redactedFields = Object.keys(values).filter((field) => field === 'args'
    ? JSON.stringify(values.args) !== JSON.stringify(server.args || [])
    : values[field] !== (server[field] || ''))
  return { ...values, redactedFields }
}

export function publicServer(server, extra = {}) {
  const connection = publicConnection(server)
  const label = redactKnown(server.label, server)
  if (label !== server.label) connection.redactedFields.push('label')
  return {
    id: server.id,
    serverName: server.serverName,
    kind: server.kind,
    enabled: server.enabled,
    transport: server.transport,
    ...connection,
    source: redactKnown(server.source, server),
    sourcePath: redactKnown(server.sourcePath, server),
    label,
    envKeys: Object.keys(server.env || {}),
    headerKeys: Object.keys(server.headers || {}),
    ...(extra.status !== undefined ? { status: extra.status } : {}),
    ...(extra.tools !== undefined ? { tools: [...extra.tools] } : {}),
    ...(extra.error !== undefined ? { error: redactError(extra.error, server) } : {}),
  }
}

export function publicDiscovered(entry, imported) {
  return {
    key: entry.key,
    name: entry.name,
    source: redactKnown(entry.source, entry),
    sourcePath: redactKnown(entry.sourcePath, entry),
    transport: entry.transport,
    ...publicConnection(entry),
    disabled: entry.disabled === true,
    envKeys: Object.keys(entry.env || {}),
    headerKeys: Object.keys(entry.headers || {}),
    imported,
    alreadyActive: entry.alreadyActive === true,
  }
}
