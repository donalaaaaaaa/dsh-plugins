import fs from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

const SOURCE = 'Codex plugin'
const segment = value => /^[A-Za-z0-9_.+-]+$/.test(value) && value !== '.' && value !== '..'
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?(?:\+([\da-zA-Z.-]+))?$/

// Codex's active_plugin_version prefers "local", then compares semantic
// versions. Non-semver cache labels use lexical ordering.
function compareVersions(a, b) {
  const left = a.match(versionPattern), right = b.match(versionPattern)
  if (!left || !right) return compare(a, b)
  for (const i of [1, 2, 3]) {
    const result = compare(BigInt(left[i]), BigInt(right[i]))
    if (result) return result
  }
  if (!left[4] || !right[4]) return compare(Boolean(right[4]), Boolean(left[4])) || compare(a, b)
  const l = left[4].split('.'), r = right[4].split('.')
  for (let i = 0; i < Math.min(l.length, r.length); i++) {
    const ln = /^\d+$/.test(l[i]), rn = /^\d+$/.test(r[i])
    const result = ln && rn ? compare(BigInt(l[i]), BigInt(r[i])) : ln !== rn ? (ln ? -1 : 1) : compare(l[i], r[i])
    if (result) return result
  }
  return compare(l.length, r.length) || compare(a, b)
}

function inside(root, path) {
  const tail = relative(root, path)
  return tail !== '..' && !tail.startsWith('..' + sep) && !isAbsolute(tail)
}

// A manifest can point only at a local component inside the installed copy.
function component(root, spec, scanner) {
  if (typeof spec !== 'string' || !spec.startsWith('./') || /[\\\x00-\x1f:]/.test(spec) || spec.split('/').includes('..')) {
    scanner.warn(SOURCE, root, 'plugin-path')
    return null
  }
  const path = resolve(root, spec)
  try {
    if (!inside(fs.realpathSync(root), fs.realpathSync(path))) {
      scanner.warn(SOURCE, root, 'plugin-path')
      return null
    }
  } catch (error) {
    if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') scanner.warn(SOURCE, root, 'unreadable-file')
    return null
  }
  return path
}

function document(path, scanner) {
  if (!path) return null
  const text = scanner.read(path, SOURCE, true)
  if (text === null) return null
  let data
  try { data = JSON.parse(text) } catch { /* Show the same sanitized diagnostic for malformed metadata. */ }
  if (!record(data)) scanner.warn(SOURCE, path, 'json-parse')
  return record(data) ? data : null
}

function pluginLaunch(raw, root) {
  if (!record(raw)) return raw
  const expand = value => typeof value === 'string' ? value.replace(/\$\{(?:PLUGIN_ROOT|CLAUDE_PLUGIN_ROOT)\}/g, () => root) : value
  const values = { ...raw, command: expand(raw.command), cwd: expand(raw.cwd) }
  if (Array.isArray(raw.args)) values.args = raw.args.map(expand)
  if (record(raw.env)) values.env = Object.fromEntries(Object.entries(raw.env).map(([k, v]) => [k, expand(v)]))
  const connection = [values.command, values.cwd, values.url, ...(Array.isArray(values.args) ? values.args : []),
    ...Object.values(values.headers || {}), ...Object.values(values.http_headers || {}), ...Object.values(values.env || {})]
  if (connection.some(value => typeof value === 'string' && /\$\{[^}]+\}|\$(?:CLAUDE_)?PLUGIN_(?:ROOT|DATA)\b|%(?:CLAUDE_)?PLUGIN_(?:ROOT|DATA)%/.test(value))) return null
  if (typeof values.command === 'string' && (values.cwd === undefined || typeof values.cwd === 'string')) {
    const cwd = resolve(root, values.cwd || '.')
    if (!inside(root, cwd)) return null
    values.cwd = cwd
    if (/^\.\.?[\\/]/.test(values.command)) {
      values.command = resolve(cwd, values.command)
      if (!inside(root, values.command)) return null
    }
  }
  return values
}

function readInstalled(root, id, version, config, scanner) {
  const portablePath = component(root, './plugin.json', scanner)
  const portable = document(portablePath, scanner)
  const portableFormat = portable?.$schema === 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json'
  if (!portableFormat && typeof portable?.$schema === 'string' && portable.$schema.startsWith('https://agent-plugins.org/schemas/')) {
    scanner.warn(SOURCE, portablePath, 'plugin-component')
    return []
  }
  const manifestPath = portableFormat ? portablePath : component(root, './.codex-plugin/plugin.json', scanner)
  const manifest = portableFormat ? portable : document(manifestPath, scanner)
  const name = id.split('@')[0]
  if (!manifest || manifest.name !== name) {
    scanner.warn(SOURCE, root, 'plugin-component')
    return []
  }
  const declaration = portableFormat ? './mcp.json' : (manifest.mcpServers ?? './.mcp.json')
  const inline = record(declaration)
  const path = inline ? manifestPath : component(root, declaration, scanner)
  const data = inline ? declaration : document(path, scanner)
  if (!data) {
    if (manifest.apps || manifest.hooks || manifest.skills || manifest.mcpServers || portableFormat) scanner.warn(SOURCE, root, 'plugin-component')
    return []
  }
  const servers = data.mcpServers ?? (inline ? data : undefined)
  if (!record(servers)) {
    scanner.warn(SOURCE, path, 'invalid-server')
    return []
  }
  const found = []
  for (const [name, raw] of Object.entries(servers)) {
    if (scanner.serverEntries >= scanner.limits.maxServers) { scanner.warn(SOURCE, path, 'scan-limit'); break }
    const sharedPolicy = config.sharedPolicy?.[name], specificPolicy = config.mcp_servers?.[name]
    const policy = record(sharedPolicy) && record(specificPolicy) ? { ...sharedPolicy, ...specificPolicy } : specificPolicy ?? sharedPolicy
    const connection = pluginLaunch(raw, root)
    let entry
    if (connection === null) {
      scanner.serverEntries++
      entry = scanner.rejected(SOURCE, path, name, 'plugin-path')
    } else if (policy !== undefined && (!record(policy) || Object.keys(policy).some(key => !['enabled', 'enabled_tools', 'disabled_tools', 'default_tools_approval_mode', 'tools'].includes(key)))) {
      scanner.serverEntries++
      entry = scanner.rejected(SOURCE, path, name, 'unsupported-policy')
    } else {
      entry = scanner.entry(SOURCE, path, name, record(connection) ? { ...connection, ...policy } : connection)
    }
    if (entry) found.push({ ...entry, pluginId: id, pluginVersion: version, pluginState: config?.enabled === true ? 'enabled' : 'installed' })
  }
  if (manifest.apps || manifest.hooks) scanner.warn(SOURCE, root, 'plugin-component')
  return found
}

/** Enumerate installation metadata and version names; open only the active copy. */
export function discoverCodexPlugins(codexRoot, config, scanner) {
  const cache = join(codexRoot, 'plugins', 'cache')
  const found = []
  for (const market of scanner.directoriesAt(cache, SOURCE)) {
    if (!segment(market)) continue
    const marketPath = join(cache, market)
    for (const name of scanner.directoriesAt(marketPath, SOURCE)) {
      if (!segment(name)) continue
      const id = `${name}@${market}`, base = join(marketPath, name)
      const settings = config[id]
      if (settings?.enabled === false) continue
      if (settings?.enabled !== true) {
        const marker = document(component(base, './.codex-remote-plugin-install.json', scanner), scanner)
        if (marker?.schema_version !== 1 || typeof marker.remote_plugin_id !== 'string' || !marker.remote_plugin_id.trim()) continue
      }
      const versions = scanner.directoriesAt(base, SOURCE).filter(segment)
      const active = versions.includes('local') ? 'local' : versions.sort(compareVersions).at(-1)
      if (active) {
        found.push(...readInstalled(join(base, active), id, active, { ...settings, sharedPolicy: config[name]?.mcp_servers }, scanner))
      }
    }
  }
  return found
}
