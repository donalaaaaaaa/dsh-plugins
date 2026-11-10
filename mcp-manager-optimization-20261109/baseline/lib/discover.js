import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, normalize } from 'node:path'
import { normalizeDiscovered } from './servers.js'

function home() {
  return homedir()
}

function appData() {
  return process.env.APPDATA || join(home(), 'AppData', 'Roaming')
}

function localAppData() {
  return process.env.LOCALAPPDATA || join(home(), 'AppData', 'Local')
}

function readText(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

function parseJsonish(text) {
  if (typeof text !== 'string' || text.trim() === '') return null
  const stripped = text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
  try {
    return JSON.parse(stripped)
  } catch {
    return null
  }
}

function parseTomlScalar(raw) {
  const text = raw.trim()
  if (text === 'true') return true
  if (text === 'false') return false
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
    return text.slice(1, -1)
  }
  if (text.startsWith('[') && text.endsWith(']')) {
    const inner = text.slice(1, -1).trim()
    if (inner === '') return []
    return inner.split(',').map((part) => parseTomlScalar(part)).filter((item) => item !== undefined)
  }
  const asNumber = Number(text)
  if (text !== '' && Number.isFinite(asNumber)) return asNumber
  return text
}

function parseCodexMcp(text) {
  const servers = {}
  let current = null
  let envMode = false
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '' || line.startsWith('#')) continue
    const envHead = line.match(/^\[mcp_servers\.([^\]]+)\.env\]$/)
    if (envHead) {
      current = envHead[1]
      envMode = true
      servers[current] ??= {}
      servers[current].env ??= {}
      continue
    }
    const head = line.match(/^\[mcp_servers\.([^\]]+)\]$/)
    if (head) {
      current = head[1]
      envMode = false
      servers[current] ??= {}
      continue
    }
    if (!current || !line.includes('=')) continue
    const eq = line.indexOf('=')
    const key = line.slice(0, eq).trim()
    const value = parseTomlScalar(line.slice(eq + 1))
    if (envMode) {
      servers[current].env[key] = value
    } else {
      servers[current][key] = value
    }
  }
  return servers
}

function entriesFromObject(container) {
  if (!container || typeof container !== 'object' || Array.isArray(container)) return []
  return Object.entries(container)
}

function collectFromJson(source, path, data) {
  const found = []
  if (!data || typeof data !== 'object') return found
  const buckets = [
    data.mcpServers,
    data.servers,
    data.mcp?.servers,
    data.mcp?.mcpServers,
    data.settings?.mcpServers,
  ]
  for (const bucket of buckets) {
    for (const [name, raw] of entriesFromObject(bucket)) {
      const entry = normalizeDiscovered(source, path, name, raw)
      if (entry) found.push(entry)
    }
  }
  return found
}

function walkMcpJson(root, source, maxDepth = 6, maxFiles = 80) {
  const found = []
  const stack = [{ dir: root, depth: 0 }]
  let files = 0
  while (stack.length > 0 && files < maxFiles) {
    const { dir, depth } = stack.pop()
    let names
    try {
      names = readdirSync(dir)
    } catch {
      continue
    }
    for (const name of names) {
      if (name === 'node_modules' || name === '.git' || name === 'cache') continue
      const full = join(dir, name)
      let st
      try {
        st = statSync(full)
      } catch {
        continue
      }
      if (st.isDirectory()) {
        if (depth < maxDepth) stack.push({ dir: full, depth: depth + 1 })
        continue
      }
      if (name !== '.mcp.json' && name !== 'mcp.json') continue
      files += 1
      const data = parseJsonish(readText(full))
      found.push(...collectFromJson(source, full, data))
    }
  }
  return found
}

function existingFiles(paths) {
  return paths.filter((path) => typeof path === 'string' && path !== '' && existsSync(path)).map((path) => normalize(path))
}

function workspaceRoots(ctx) {
  const roots = new Set()
  const workingDirectory = ctx.get?.('workingDirectory')
  if (typeof workingDirectory?.defaultDirectory === 'string' && workingDirectory.defaultDirectory !== '') {
    roots.add(workingDirectory.defaultDirectory)
  }
  try {
    const registry = ctx.get?.('workspaceRegistry')
    const list = registry?.list?.()
    if (Array.isArray(list)) {
      for (const workspace of list) {
        if (typeof workspace?.path === 'string' && workspace.path !== '') roots.add(workspace.path)
      }
    }
  } catch {
    // optional
  }
  return [...roots]
}

function discoverDsh(ctx) {
  const found = []
  try {
    const editor = ctx.get?.('configEditor')
    const rows = editor?.configuration?.()
    if (!Array.isArray(rows)) return found
    for (const row of rows) {
      const name = row?.entry?.name || row?.entry?.plugin?.name
      if (name !== '@deepseek-ai/dsh-mcp-client') continue
      const config = { ...(row.inherited || {}), ...(row.override || {}) }
      const serverName = config.serverName || row.entry?.id || 'dsh'
      const entry = normalizeDiscovered('DSH', `cordis:${row.entry?.id || serverName}`, serverName, config)
      if (entry) {
        entry.alreadyActive = true
        found.push(entry)
      }
    }
  } catch {
    // optional
  }
  try {
    const manager = ctx.get?.('pluginManager')
    const plugins = manager?.listPlugins ? undefined : undefined
    void plugins
  } catch {
    // optional
  }
  return found
}

export function discoverLocalMcp(ctx) {
  const h = home()
  const roaming = appData()
  const local = localAppData()
  const found = []
  const seen = new Set()
  const pushAll = (entries) => {
    for (const entry of entries) {
      if (!entry || seen.has(entry.key)) continue
      seen.add(entry.key)
      found.push(entry)
    }
  }

  const jsonSources = [
    ['Claude Code', join(h, '.claude.json')],
    ['Claude Code', join(h, '.claude', 'settings.json')],
    ['Claude Desktop', join(roaming, 'Claude', 'claude_desktop_config.json')],
    ['Claude Desktop', join(h, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')],
    ['Cursor', join(h, '.cursor', 'mcp.json')],
    ['Cursor', join(roaming, 'Cursor', 'User', 'mcp.json')],
    ['Cursor', join(roaming, 'Cursor', 'User', 'globalStorage', 'cursor.mcp', 'mcp.json')],
    ['VS Code', join(roaming, 'Code', 'User', 'mcp.json')],
    ['VS Code', join(roaming, 'Code', 'User', 'settings.json')],
    ['VS Code Insiders', join(roaming, 'Code - Insiders', 'User', 'mcp.json')],
    ['Continue', join(h, '.continue', 'config.json')],
    ['Continue', join(h, '.continue', 'mcpServers.json')],
    ['Cline', join(roaming, 'Code', 'User', 'globalStorage', 'saoudrizwan.claude-dev', 'settings', 'cline_mcp_settings.json')],
    ['Roo Code', join(roaming, 'Code', 'User', 'globalStorage', 'rooveterinaryinc.roo-cline', 'settings', 'mcp_settings.json')],
    ['Windsurf', join(h, '.codeium', 'windsurf', 'mcp_config.json')],
    ['Windsurf', join(roaming, 'Windsurf', 'User', 'mcp.json')],
    ['Trae', join(roaming, 'Trae', 'User', 'mcp.json')],
    ['Gemini CLI', join(h, '.gemini', 'settings.json')],
    ['OpenCode', join(h, '.opencode', 'mcp.json')],
    ['Kimi', join(roaming, 'kimi-code-app', 'User', 'mcp.json')],
    ['User', join(h, '.mcp.json')],
    ['User', join(h, 'mcp.json')],
  ]

  for (const [source, path] of jsonSources) {
    if (!existsSync(path)) continue
    pushAll(collectFromJson(source, path, parseJsonish(readText(path))))
  }

  const codexPath = join(h, '.codex', 'config.toml')
  if (existsSync(codexPath)) {
    const servers = parseCodexMcp(readText(codexPath) || '')
    for (const [name, raw] of Object.entries(servers)) {
      const entry = normalizeDiscovered('Codex', codexPath, name, raw)
      if (entry) pushAll([entry])
    }
  }

  const claudePluginRoots = existingFiles([
    join(h, '.claude', 'plugins', 'local-marketplaces'),
    join(h, '.claude', 'plugins', 'cache'),
    join(h, '.claude', 'plugins', 'marketplaces'),
  ])
  for (const root of claudePluginRoots) {
    pushAll(walkMcpJson(root, 'Claude plugin'))
  }

  for (const root of workspaceRoots(ctx)) {
    const files = [
      join(root, '.mcp.json'),
      join(root, 'mcp.json'),
      join(root, '.cursor', 'mcp.json'),
      join(root, '.vscode', 'mcp.json'),
      join(root, '.claude', 'settings.local.json'),
      join(root, '.claude.json'),
    ]
    for (const path of files) {
      if (!existsSync(path)) continue
      pushAll(collectFromJson('Workspace', path, parseJsonish(readText(path))))
    }
  }

  pushAll(discoverDsh(ctx))
  void local
  const unique = []
  const fingerprints = new Set()
  for (const entry of found) {
    const fingerprint = `${entry.name}|${entry.transport}|${entry.url}|${entry.command}|${(entry.args || []).join('\0')}`
    if (fingerprints.has(fingerprint)) continue
    fingerprints.add(fingerprint)
    unique.push(entry)
  }
  unique.sort((a, b) => {
    const source = String(a.source).localeCompare(String(b.source))
    if (source !== 0) return source
    return String(a.name).localeCompare(String(b.name))
  })
  return unique
}
