import { parseCodexMcp, parseJsonish } from './discovery-parsers.js'
import { publicServer, sanitizeServerName, validateServer } from './servers.js'

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)

function normalizeOpenCodeEntry(raw) {
  if (!isRecord(raw)) return raw
  const out = {}
  const isRemote = raw.type === 'remote' || (typeof raw.url === 'string' && raw.url.trim() !== '' && raw.command === undefined)
  if (isRemote) {
    out.transport = 'streamable-http'
    out.url = raw.url
    if (raw.headers !== undefined) out.headers = raw.headers
  } else if (Array.isArray(raw.command)) {
    if (!raw.command.length || raw.command.some(item => typeof item !== 'string')) return raw
    out.transport = 'stdio'
    out.command = raw.command[0]
    out.args = raw.command.slice(1)
    if (raw.cwd !== undefined || raw.workingDirectory !== undefined) out.cwd = raw.cwd ?? raw.workingDirectory
    if (raw.environment !== undefined || raw.env !== undefined) out.env = raw.env ?? raw.environment
  } else {
    return raw
  }
  if (typeof raw.enabled === 'boolean') out.enabled = raw.enabled
  if (typeof raw.disabled === 'boolean') out.disabled = raw.disabled
  return out
}

export function normalizeExternalServerSpec(raw) {
  if (!isRecord(raw)) return raw
  if (raw.type === 'local' || raw.type === 'remote' || Array.isArray(raw.command) || (isRecord(raw.environment) && raw.env === undefined)) {
    return normalizeOpenCodeEntry(raw)
  }
  if (isRecord(raw.command) && typeof raw.command.path === 'string') {
    // Zed context_servers object shape: { command: { path, args, env }, settings }
    return {
      transport: 'stdio',
      command: raw.command.path,
      ...(Array.isArray(raw.command.args) && { args: raw.command.args }),
      ...(isRecord(raw.command.env) && { env: raw.command.env }),
      ...(typeof raw.enabled === 'boolean' && { enabled: raw.enabled }),
    }
  }
  const normalized = { ...raw }
  if (normalized.type === 'streamableHttp') normalized.type = 'streamable-http'
  if (normalized.transport === 'streamableHttp') normalized.transport = 'streamable-http'
  if (normalized.cwd === undefined && typeof normalized.workingDirectory === 'string') normalized.cwd = normalized.workingDirectory
  if (normalized.headers === undefined && isRecord(normalized.http_headers)) normalized.headers = normalized.http_headers
  delete normalized.workingDirectory
  delete normalized.http_headers
  if (Array.isArray(normalized.enabled_tools) && normalized.enabledTools === undefined) normalized.enabledTools = normalized.enabled_tools
  if (Array.isArray(normalized.disabled_tools) && normalized.disabledTools === undefined) normalized.disabledTools = normalized.disabled_tools
  delete normalized.enabled_tools
  delete normalized.disabled_tools
  return normalized
}

function looksLikeSingleSpec(value) {
  if (!isRecord(value)) return false
  return typeof value.command === 'string'
    || Array.isArray(value.command)
    || (isRecord(value.command) && typeof value.command.path === 'string')
    || typeof value.url === 'string'
    || typeof value.httpUrl === 'string'
}

function extractEntries(parsed) {
  if (!isRecord(parsed)) return null
  const containers = [
    ['mcpServers', parsed.mcpServers],
    ['servers', parsed.servers],
    ['mcp_servers', parsed.mcp_servers],
    ['opencode', parsed.mcp && !looksLikeSingleSpec(parsed.mcp) ? (parsed.mcp.servers ?? parsed.mcp.mcpServers ?? parsed.mcp) : undefined],
    ['zed', parsed.context_servers],
  ]
  for (const [format, bucket] of containers) {
    if (!isRecord(bucket)) continue
    const items = Object.entries(bucket).filter(([, spec]) => isRecord(spec)).map(([name, spec]) => ({ name, raw: spec }))
    if (items.length > 0) return { format, items }
  }
  if (looksLikeSingleSpec(parsed)) {
    const inferred = typeof parsed.serverName === 'string' && parsed.serverName.trim()
      ? parsed.serverName.trim()
      : typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim()
        : ''
    return { format: 'single', items: [{ name: inferred, raw: parsed }] }
  }
  const entries = Object.entries(parsed)
  if (entries.length > 0 && entries.every(([, value]) => looksLikeSingleSpec(value))) {
    return { format: 'named', items: entries.map(([name, spec]) => ({ name, raw: spec })) }
  }
  return null
}

/**
 * Parse a pasted JSON/JSONC, named JSON fragment, OpenCode config, Zed config,
 * or Codex `[mcp_servers.*]` TOML snippet into validated candidate servers and
 * redacted preview rows. Never echoes raw secret values in error messages.
 */
export function parsePastedConfigs(text, { existingNames = [], activationMode = 'on_demand' } = {}) {
  if (typeof text !== 'string' || !text.trim()) {
    return { ok: false, errorCode: 'invalid_paste', error: 'Paste a JSON or Codex TOML MCP configuration' }
  }
  const trimmed = text.trim()
  let extracted = null

  if (/^\s*\[mcp_servers(?:\.|\s*\])/m.test(trimmed)) {
    const tomlServers = parseCodexMcp(trimmed)
    if (!tomlServers || !Object.keys(tomlServers).length) {
      return { ok: false, errorCode: 'invalid_paste', error: 'Invalid or unsupported Codex MCP TOML snippet' }
    }
    extracted = {
      format: 'codexToml',
      items: Object.entries(tomlServers).filter(([, spec]) => isRecord(spec)).map(([name, raw]) => ({ name, raw })),
    }
  } else {
    let parsed = parseJsonish(trimmed)
    if (!isRecord(parsed) && /^["'][A-Za-z0-9_.-]+["']\s*:/.test(trimmed)) {
      parsed = parseJsonish(`{${trimmed.replace(/,\s*$/, '')}}`)
    }
    if (!isRecord(parsed)) {
      return { ok: false, errorCode: 'invalid_paste', error: 'Paste a valid JSON/JSONC object or Codex [mcp_servers.*] TOML snippet' }
    }
    extracted = extractEntries(parsed)
  }

  if (!extracted || !extracted.items.length) {
    return { ok: false, errorCode: 'invalid_paste', error: 'No MCP server definitions were found in the pasted snippet' }
  }
  if (extracted.items.length > 50) {
    return { ok: false, errorCode: 'invalid_selection', error: 'Paste at most 50 MCP server definitions per batch' }
  }

  const used = new Set(existingNames)
  const items = extracted.items.map(({ name, raw }, index) => {
    const normalized = normalizeExternalServerSpec(raw)
    if (!isRecord(normalized)) {
      return { index, name: name || `server_${index + 1}`, status: 'blocked', errorCode: 'invalid_server', reason: 'Server definition must be an object' }
    }
    if (normalized.httpUrl !== undefined && normalized.url === undefined) {
      normalized.url = normalized.httpUrl
      delete normalized.httpUrl
    }
    const baseName = name || normalized.serverName || normalized.label || (typeof normalized.command === 'string' ? normalized.command : 'mcp_server')
    const serverName = sanitizeServerName(baseName, used)
    const candidateInput = {
      serverName,
      label: name || normalized.label || serverName,
      enabled: normalized.disabled === true ? false : normalized.enabled !== false,
      activationMode: ['always', 'on_demand'].includes(normalized.activationMode) ? normalized.activationMode : activationMode,
      ...(normalized.transport !== undefined && { transport: normalized.transport }),
      ...(normalized.type !== undefined && { type: normalized.type }),
      ...(normalized.url !== undefined && { url: normalized.url }),
      ...(normalized.command !== undefined && { command: normalized.command }),
      ...(normalized.args !== undefined && { args: normalized.args }),
      ...(normalized.cwd !== undefined && { cwd: normalized.cwd }),
      ...(normalized.env !== undefined && { env: normalized.env }),
      ...(normalized.headers !== undefined && { headers: normalized.headers }),
      ...(normalized.authMode !== undefined && { authMode: normalized.authMode }),
      ...(normalized.oauthClientId !== undefined && { oauthClientId: normalized.oauthClientId }),
      ...(normalized.enabledTools !== undefined && { enabledTools: normalized.enabledTools }),
      ...(normalized.disabledTools !== undefined && { disabledTools: normalized.disabledTools }),
    }
    const checked = validateServer(candidateInput, new Set())
    if (checked.error) {
      used.delete(serverName)
      return {
        index,
        name: name || serverName,
        serverName,
        status: 'blocked',
        errorCode: checked.errorCode,
        field: checked.field,
        reason: checked.error,
      }
    }
    const safeView = publicServer(checked.value)
    return {
      index,
      name: name || serverName,
      serverName,
      renamed: Boolean(name && serverName !== name),
      status: 'ready',
      preview: safeView,
      candidate: checked.value,
    }
  })

  return {
    ok: true,
    format: extracted.format,
    items,
  }
}
