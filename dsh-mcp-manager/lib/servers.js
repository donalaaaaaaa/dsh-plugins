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

function policyFields(server) {
  return {
    activationMode: server.activationMode ?? 'always',
    authMode: server.authMode ?? 'manual',
    oauthClientId: server.oauthClientId ?? '',
    ...(server.enabledTools === undefined ? {} : { enabledTools: [...new Set(server.enabledTools)] }),
    disabledTools: [...new Set(server.disabledTools ?? [])],
  }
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
  if (raw.activationMode !== undefined && !['always', 'on_demand'].includes(raw.activationMode)) {
    return failure('invalid_activation_mode', 'activationMode', 'activationMode must be always or on_demand')
  }
  if (raw.authMode !== undefined && !['manual', 'oauth'].includes(raw.authMode)) {
    return failure('invalid_auth_mode', 'authMode', 'Unknown MCP authentication mode')
  }
  if (raw.oauthClientId !== undefined && (typeof raw.oauthClientId !== 'string' || CONTROL_CHARACTERS.test(raw.oauthClientId) || raw.oauthClientId.length > 2048)) {
    return failure('invalid_oauth_client', 'oauthClientId', 'Enter a valid public OAuth client ID')
  }
  for (const field of ['enabledTools', 'disabledTools']) {
    if (raw[field] === undefined) continue
    if (!Array.isArray(raw[field]) || Array.from(raw[field]).some(item => typeof item !== 'string' || !item.trim() || CONTROL_CHARACTERS.test(item))) {
      return failure('invalid_tool_policy', field, field + ' must be an array of non-empty MCP tool names')
    }
  }
  for (const field of ['url', 'command', 'cwd', 'source', 'sourcePath', 'label', 'name', 'id', 'pluginId', 'pluginVersion', 'sourceServerName']) {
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
  if (raw.authMode === 'oauth') {
    if (transport !== 'streamable-http') return failure('invalid_auth_mode', 'authMode', 'OAuth requires Streamable HTTP')
    const endpoint = new URL(url)
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
    if (endpoint.username || endpoint.password || endpoint.hash || (endpoint.protocol !== 'https:' && !loopback)) {
      return failure('invalid_url', 'url', 'OAuth requires an HTTPS endpoint or a loopback HTTP endpoint without user info or a fragment')
    }
    if (Object.keys(headers.value).some(key => key.toLowerCase() === 'authorization')) {
      return failure('oauth_header_conflict', 'headers', 'Remove the saved Authorization header before using OAuth')
    }
  }
  return {
    value: {
      id: raw.id || newId(),
      serverName,
      kind,
      enabled: raw.enabled !== false,
      ...policyFields(raw),
      transport,
      url,
      command,
      args: raw.args === undefined ? [] : raw.args.slice(),
      env: env.value,
      headers: headers.value,
      cwd: raw.cwd || '',
      source: raw.source || '',
      sourcePath: raw.sourcePath || '',
      ...(raw.source === 'Codex plugin' && raw.pluginId && raw.pluginVersion && raw.sourceServerName
        ? { pluginId: raw.pluginId, pluginVersion: raw.pluginVersion, sourceServerName: raw.sourceServerName } : {}),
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
    ...policyFields(server),
  }
}

export function normalizeStored(raw, usedNames = new Set()) {
  const checked = validateServer(isRecord(raw) && !raw.id ? { ...raw, id: storedIdOf(raw) } : raw, usedNames)
  if (checked.error) return null
  usedNames.add(checked.value.serverName)
  return checked.value
}

function transportConfig(server) {
  if (server.transport === 'stdio') {
    return {
      transport: 'stdio',
      command: server.command,
      args: server.args || [],
      env: server.env || {},
      cwd: server.cwd || '',
    }
  }
  return {
    transport: 'streamable-http',
    url: server.url,
    headers: server.headers || {},
  }
}

export function toMcpConfig(server) {
  return {
    serverName: server.serverName,
    // The host otherwise swallows initial connection failure and activates the fiber.
    failOnStartupError: true,
    ...transportConfig(server),
  }
}

function sortedRecord(entries) {
  // Connection signatures must be stable across host locale settings.
  return Object.fromEntries(entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
}

function canonicalConnection(server) {
  const config = transportConfig(server)
  if (config.transport === 'stdio') {
    config.env = sortedRecord(Object.entries(config.env))
  } else {
    config.headers = sortedRecord(Object.entries(config.headers).map(([key, value]) => [key.toLowerCase(), value]))
  }
  const policy = policyFields(server)
  delete policy.activationMode
  policy.enabledTools?.sort()
  policy.disabledTools.sort()
  return { ...config, ...policy }
}

export function connectionIdentity(server) {
  return JSON.stringify(canonicalConnection(server))
}

export function signatureOf(server) {
  return JSON.stringify({
    serverName: server.serverName,
    enabled: server.enabled,
    activationMode: server.activationMode ?? 'always',
    ...canonicalConnection(server),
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

function createRedactor(server, includeErrorValues = false) {
  // Error messages may echo any header or env value. Public fields mask only
  // explicit credentials, so ordinary values remain readable in commands.
  const values = new Map()
  const add = (value, credential = true) => values.set(value, credential || values.get(value) === true)
  for (const record of [server?.env, server?.headers]) {
    for (const [key, value] of Object.entries(record || {})) {
      const credential = secretKey(key)
      if ((!includeErrorValues && !credential) || typeof value !== 'string' || value === '') continue
      add(value, credential)
      // Authorization errors sometimes echo only the bearer value.
      if (/^(?:Bearer|Basic)\s+\S+$/i.test(value)) add(value.replace(/^\S+\s+/, ''), credential)
    }
  }
  const args = server?.args || []
  for (let i = 0; i < args.length; i += 1) {
    const flag = args[i].match(/^--?([A-Za-z][A-Za-z0-9_-]*)(?:=(.*))?$/s)
    if (flag && secretKey(flag[1])) {
      const value = flag[2] ?? args[i + 1]
      if (value) add(value)
    }
  }
  for (const field of [server?.url, server?.command, ...args]) {
    if (typeof field !== 'string') continue
    for (const match of field.matchAll(/\b[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s"'<>]+/g)) {
      try {
        const url = new URL(match[0])
        if (url.username) add(decodeURIComponent(url.username))
        if (url.password) add(decodeURIComponent(url.password))
        for (const [key, value] of url.searchParams) if (secretKey(key) && value) add(value)
        if (url.hash.includes('=')) {
          for (const [key, value] of new URLSearchParams(url.hash.slice(1))) if (secretKey(key) && value) add(value)
        }
      } catch { /* malformed URLs are handled by validation */ }
    }
  }
  const rules = []
  for (const [secret, credential] of [...values].sort(([a], [b]) => b.length - a.length)) {
    // Match complete credential values; a short value must not redact substrings
    // in unrelated package names, hostnames, or normal positional arguments.
    for (const value of new Set([secret, encodeURIComponent(secret.toWellFormed())])) {
      const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const before = /^[A-Za-z0-9_]/.test(value) ? '(?<![A-Za-z0-9_])' : ''
      const after = /[A-Za-z0-9_]$/.test(value) ? '(?![A-Za-z0-9_])' : ''
      rules.push({ pattern: new RegExp(`${before}${escaped}${after}`, 'g'), credential })
    }
  }
  return (value, isError = false) => {
    let text = redactText(value)
    if (!text || typeof text !== 'string') return text
    for (const { pattern, credential } of rules) {
      if (isError || credential) text = text.replace(pattern, REDACTED)
    }
    return text
  }
}

function errorMessage(error) {
  let current = error
  const parts = []
  const seen = new Set()
  while (current && !seen.has(current) && parts.length < 3) {
    seen.add(current)
    parts.push(typeof current.message === 'string' ? current.message : String(current))
    current = current.cause
  }
  return parts.join(': ') || String(error || '')
}

export function redactError(error, servers = []) {
  let text = redactText(errorMessage(error))
  if (!text) return ''
  for (const server of Array.isArray(servers) ? servers : [servers]) text = createRedactor(server, true)(text, true)
  return text.slice(0, 4096)
}

// Public names can themselves repeat credentials (including a custom header
// value). They must remain callable identifiers, so omit instead of rewriting.
export function publicToolFilter(server) {
  const redact = createRedactor(server, true)
  const prefix = 'mcp__' + server.serverName + '__'
  return name => {
    const raw = name.slice(prefix.length)
    return redact(raw, true) === raw
  }
}

function publicConnection(server, redact) {
  const args = (server.args || []).map((arg, i, all) => {
    const previous = i > 0 ? all[i - 1].match(/^--?([A-Za-z][A-Za-z0-9_-]*)$/) : null
    if (previous && secretKey(previous[1]) && !/^--?[A-Za-z]/.test(arg)) return REDACTED
    return redact(arg)
  })
  const values = {
    url: redact(server.url || ''),
    command: redact(server.command || ''),
    args,
    cwd: redact(server.cwd || ''),
  }
  const redactedFields = Object.keys(values).filter((field) => field === 'args'
    ? JSON.stringify(values.args) !== JSON.stringify(server.args || [])
    : values[field] !== (server[field] || ''))
  return { ...values, redactedFields }
}

function publicPolicy(server, redact, redactedFields) {
  const fields = policyFields(server)
  const clientId = redact(fields.oauthClientId)
  if (clientId !== fields.oauthClientId) { fields.oauthClientId = clientId; redactedFields.push('oauthClientId') }
  for (const key of ['enabledTools', 'disabledTools']) {
    if (fields[key] === undefined) continue
    const names = fields[key]
    fields[key] = names.map(name => redact(name, true))
    if (fields[key].some((name, index) => name !== names[index])) redactedFields.push(key)
  }
  return fields
}

export function publicServer(server, extra = {}) {
  const error = extra.error === undefined ? undefined : errorMessage(extra.error)
  const redact = createRedactor(server, Boolean(error || server.enabledTools?.length || server.disabledTools?.length))
  const connection = publicConnection(server, redact)
  const policy = publicPolicy(server, redact, connection.redactedFields)
  const label = redact(server.label)
  if (label !== server.label) connection.redactedFields.push('label')
  return {
    id: server.id,
    serverName: server.serverName,
    kind: server.kind,
    enabled: server.enabled,
    transport: server.transport,
    ...policy,
    ...connection,
    source: redact(server.source),
    sourcePath: redact(server.sourcePath),
    ...(server.pluginId ? { pluginId: redact(server.pluginId), pluginVersion: redact(server.pluginVersion), sourceServerName: redact(server.sourceServerName) } : {}),
    label,
    envKeys: Object.keys(server.env || {}),
    headerKeys: Object.keys(server.headers || {}),
    ...(extra.status !== undefined ? { status: extra.status } : {}),
    ...(extra.tools !== undefined ? { tools: [...extra.tools] } : {}),
    ...(error !== undefined ? { error: redact(error, true).slice(0, 4096) } : {}),
  }
}

export function publicDiscovered(entry, imported) {
  const redact = createRedactor(entry, Boolean(entry.enabledTools?.length || entry.disabledTools?.length))
  const connection = publicConnection(entry, redact)
  const policy = publicPolicy(entry, redact, connection.redactedFields)
  if (entry.disabledTools === undefined) delete policy.disabledTools
  return {
    key: entry.key,
    name: entry.name,
    source: redact(entry.source),
    sourcePath: redact(entry.sourcePath),
    transport: entry.transport,
    ...connection,
    disabled: entry.disabled === true,
    ...policy,
    ...(entry.pluginId !== undefined ? { pluginId: redact(entry.pluginId) } : {}),
    ...(entry.pluginVersion !== undefined ? { pluginVersion: redact(entry.pluginVersion) } : {}),
    ...(entry.pluginState !== undefined ? { pluginState: entry.pluginState } : {}),
    ...(entry.importBlock ? { importBlock: { code: entry.importBlock.code, message: redact(entry.importBlock.message) } } : {}),
    envKeys: Object.keys(entry.env || {}),
    headerKeys: Object.keys(entry.headers || {}),
    imported,
    alreadyActive: entry.alreadyActive === true,
  }
}
