import { connectionIdentity, publicDiscovered, publicServer, redactError, sanitizeServerName, validateServer } from './servers.js'

const origin = (path, name) => JSON.stringify([path, name])

// Older imports saved a file path and a label, without a stable plugin id.
// Only use these when the path has the known cache layout and the saved
// namespace still agrees with the original label. Other rows are ambiguous.
function legacyPlugin(path) {
  const match = typeof path === 'string' && path.replaceAll('\\', '/').match(/(?:^|\/)plugins\/cache\/([A-Za-z0-9_.+-]+)\/([A-Za-z0-9_.+-]+)\/([A-Za-z0-9_.+-]+)\/(.+)$/)
  return match && { id: `${match[2]}@${match[1]}`, version: match[3], component: match[4] }
}

function plausibleLegacyName(server) {
  if (!server.label) return false
  const base = sanitizeServerName(server.label)
  if (base === server.serverName) return true
  const suffix = server.serverName.match(/_([1-9]\d*)$/)
  return Boolean(suffix && Number(suffix[1]) >= 2 && base.slice(0, 32 - suffix[0].length) + suffix[0] === server.serverName)
}

function policyValues(value, field) {
  if (field === 'enabledTools' || field === 'disabledTools') {
    if (field === 'enabledTools' && value === undefined) return null
    return [...new Set(value || [])].sort()
  }
  return value ?? (field === 'args' ? [] : '')
}

/** Compare the new package to the saved configuration; never change the latter. */
export function pluginUpdateMatcher(servers) {
  const stable = new Map(), legacy = new Map()
  for (const server of servers) {
    if (server.source !== 'Codex plugin') continue
    if (server.pluginId && server.sourceServerName) {
      stable.set(origin(server.pluginId, server.sourceServerName), { server, version: server.pluginVersion })
    } else {
      const parsed = legacyPlugin(server.sourcePath)
      if (parsed && plausibleLegacyName(server)) {
        legacy.set(JSON.stringify([parsed.id, parsed.component, server.label]), { server, version: parsed.version })
      }
    }
  }
  return (entry, visible) => {
    if (!entry.pluginId || entry.source !== 'Codex plugin') return null
    const parsed = legacyPlugin(entry.sourcePath)
    const match = stable.get(origin(entry.pluginId, entry.name))
      || (parsed && parsed.id === entry.pluginId && legacy.get(JSON.stringify([entry.pluginId, parsed.component, entry.name])))
    if (!match) return null
    const old = match.server
    const safe = value => {
      const clean = item => typeof item === 'string' ? redactError(item, [old, entry]) : item
      return Array.isArray(value) ? value.map(clean) : clean(value)
    }
    const changes = []
    if (!entry.importBlock) {
      const before = publicServer(old), after = visible ?? publicDiscovered(entry, true)
      for (const field of ['transport', 'command', 'args', 'cwd', 'url', 'enabledTools', 'disabledTools']) {
        const original = policyValues(old[field], field), incoming = policyValues(entry[field], field)
        if (JSON.stringify(original) === JSON.stringify(incoming)) continue
        const previous = safe(policyValues(before[field], field)), current = safe(policyValues(after[field], field))
        const redacted = JSON.stringify(previous) !== JSON.stringify(original) || JSON.stringify(current) !== JSON.stringify(incoming)
        changes.push({ field, previous, current, ...(redacted && { redacted }) })
      }
    }
    return { serverId: old.id, previousVersion: safe(match.version), currentVersion: safe(entry.pluginVersion), comparable: !entry.importBlock, changes }
  }
}

/** Only previews may leave the backend. Candidates retain credentials for the locked save. */
export function planImportBatch({ keys, discovered, servers, reservedNames, activationMode }) {
  const entries = new Map(discovered.map(entry => [entry.key, entry]))
  const names = new Set([...reservedNames, ...servers.map(server => server.serverName)])
  const origins = new Set(servers.filter(server => server.sourcePath).map(server => origin(server.sourcePath, server.label)))
  const connections = new Set(servers.map(connectionIdentity))
  const candidates = []
  const matchPlugin = pluginUpdateMatcher(servers)
  const previews = keys.map(key => {
    const entry = entries.get(key)
    if (!entry) return { key, status: 'blocked', reasonCode: 'not_found', reason: 'Scan again to find this configuration.' }
    const visible = publicDiscovered(entry, false)
    const pluginUpdate = matchPlugin(entry, visible)
    const base = {
      key, name: visible.name, source: visible.source, sourcePath: visible.sourcePath,
      transport: visible.transport, envKeys: visible.envKeys, headerKeys: visible.headerKeys,
      url: visible.url, command: visible.command, args: visible.args, cwd: visible.cwd, redactedFields: visible.redactedFields,
      ...(entry.pluginId && { pluginId: visible.pluginId, pluginVersion: visible.pluginVersion, pluginState: visible.pluginState }),
      ...(pluginUpdate && { pluginUpdate }),
      ...(visible.enabledTools !== undefined && { enabledTools: visible.enabledTools }),
      ...(visible.disabledTools !== undefined && { disabledTools: visible.disabledTools }),
    }
    if (entry.importBlock) return { ...base, status: 'blocked', reasonCode: entry.importBlock.code, reason: visible.importBlock?.message || 'This configuration requires manual migration.' }
    if (entry.disabled) return { ...base, status: 'blocked', reasonCode: 'original_disabled', reason: 'Enable this server in its original configuration and scan again.' }
    const connection = connectionIdentity(entry)
    const source = origin(entry.sourcePath, entry.name)
    if (pluginUpdate || entry.alreadyActive || origins.has(source) || connections.has(connection)) {
      return { ...base, status: 'duplicate', reasonCode: 'already_imported', reason: 'This server is already configured or selected in this batch.' }
    }
    const serverName = sanitizeServerName(entry.name, names)
    const checked = validateServer({
      ...entry, serverName, label: entry.name, enabled: true,
      ...(entry.source === 'Codex plugin' && entry.pluginId && { sourceServerName: entry.name }),
      ...(activationMode !== undefined && { activationMode }),
    })
    if (checked.error) return { ...base, status: 'blocked', reasonCode: checked.errorCode, reason: checked.error }
    candidates.push(checked.value)
    connections.add(connection)
    if (entry.sourcePath) origins.add(source)
    return { ...base, serverName, status: 'ready', renamed: serverName !== entry.name }
  })
  return { previews, candidates: previews.every(row => row.status === 'ready') ? candidates : [] }
}

/** Preview or apply a scanned Codex plugin update to its already-imported server. */
export function planPluginSync({ key, discovered, servers, reservedNames }) {
  const entry = discovered.find(item => item.key === key)
  if (!entry) return { preview: { key, status: 'blocked', reasonCode: 'not_found', reason: 'Scan again to find this configuration.' }, nextServers: null }
  const visible = publicDiscovered(entry, true)
  const pluginUpdate = pluginUpdateMatcher(servers)(entry, visible)
  const base = {
    key, name: visible.name, source: visible.source, sourcePath: visible.sourcePath,
    transport: visible.transport, envKeys: visible.envKeys, headerKeys: visible.headerKeys,
    url: visible.url, command: visible.command, args: visible.args, cwd: visible.cwd, redactedFields: visible.redactedFields,
    ...(entry.pluginId && { pluginId: visible.pluginId, pluginVersion: visible.pluginVersion, pluginState: visible.pluginState }),
    ...(pluginUpdate && { pluginUpdate }),
    ...(visible.enabledTools !== undefined && { enabledTools: visible.enabledTools }),
    ...(visible.disabledTools !== undefined && { disabledTools: visible.disabledTools }),
  }
  if (!pluginUpdate) return { preview: { ...base, status: 'blocked', reasonCode: 'not_found', reason: 'No imported Codex plugin matches this scanned entry.' }, nextServers: null }
  if (entry.importBlock) return { preview: { ...base, status: 'blocked', reasonCode: entry.importBlock.code, reason: visible.importBlock?.message || 'This configuration requires manual migration.' }, nextServers: null }
  if (entry.disabled) return { preview: { ...base, status: 'blocked', reasonCode: 'original_disabled', reason: 'Enable this server in its original configuration and scan again.' }, nextServers: null }
  const index = servers.findIndex(server => server.id === pluginUpdate.serverId)
  if (index < 0) return { preview: { ...base, status: 'blocked', reasonCode: 'unknown_server', reason: 'The imported server no longer exists.' }, nextServers: null }
  const current = servers[index]
  const used = new Set([...reservedNames, ...servers.filter(server => server.id !== current.id).map(server => server.serverName)])
  const candidate = {
    id: current.id,
    serverName: current.serverName,
    label: current.label || entry.name,
    enabled: current.enabled,
    activationMode: current.activationMode ?? 'on_demand',
    authMode: 'manual',
    oauthClientId: '',
    transport: entry.transport,
    kind: entry.transport === 'stdio' ? 'local' : 'remote',
    url: entry.url || '',
    command: entry.command || '',
    args: entry.args || [],
    cwd: entry.cwd || '',
    env: entry.env || {},
    headers: entry.headers || {},
    source: entry.source,
    sourcePath: entry.sourcePath || '',
    pluginId: entry.pluginId,
    pluginVersion: entry.pluginVersion,
    sourceServerName: entry.name,
    ...(entry.enabledTools !== undefined && { enabledTools: entry.enabledTools }),
    disabledTools: entry.disabledTools ?? [],
  }
  const checked = validateServer(candidate, used)
  if (checked.error) return { preview: { ...base, serverName: current.serverName, status: 'blocked', reasonCode: checked.errorCode, reason: checked.error }, nextServers: null }
  const nextServers = servers.slice()
  nextServers[index] = checked.value
  return { preview: { ...base, serverName: current.serverName, status: 'ready' }, nextServers, serverId: current.id }
}
