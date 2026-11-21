import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseCodexMcp, parseCodexPlugins, parseJsonish } from './discovery-parsers.js'
import { discoverCodexPlugins } from './codex-plugins.js'
import { normalizeDiscovered } from './servers.js'

// One budget for the whole scan, not a fresh allowance for every marketplace.
// Optional caller limits may only lower these bounds (also useful for fixtures).
export const DISCOVERY_LIMITS = Object.freeze({
  maxFileBytes: 2 * 1024 * 1024,
  maxTotalBytes: 16 * 1024 * 1024,
  maxFiles: 256,
  maxPluginFiles: 80,
  maxDirectories: 256,
  maxDirectoryEntries: 8192,
  maxDepth: 6,
  maxWorkspaceRoots: 64,
  maxServers: 1024,
  maxWarnings: 128,
})

const WARNING_MESSAGES = Object.freeze({
  'json-parse': 'Invalid JSON/JSONC configuration; no servers were imported from this file.',
  'toml-parse': 'Invalid or unsupported Codex MCP TOML; no servers were imported from this file.',
  'invalid-server': 'Invalid MCP server configuration; this definition was skipped.',
  'unsupported-transport': 'Unsupported MCP transport; only stdio and Streamable HTTP can be imported.',
  'unsupported-auth': 'Credential or environment references require manual migration; this definition was skipped.',
  'oauth-reauthorize': 'Add the provider’s MCP URL as an OAuth connection in DSH and authorize this profile. The original account grant cannot be imported.',
  'unsupported-policy': 'This host cannot enforce the source tool, approval or execution policy. Configure equivalent controls before adding this server manually.',
  'plugin-path': 'The plugin file or runtime path cannot be resolved inside this installation. Supply a standalone MCP configuration.',
  'plugin-component': 'This plugin component runs inside Codex. Supply a standalone stdio or Streamable HTTP MCP configuration to use it in DSH.',
  'unreadable-file': 'A configuration file or directory could not be read.',
  'changed-file': 'A configuration file changed during the scan; scan again to read it.',
  'not-regular-file': 'A configuration path is not a regular file; it was skipped.',
  'file-too-large': 'A configuration file exceeds the per-file discovery size limit.',
  'scan-limit': 'A discovery resource limit was reached; the scan may be incomplete.',
  'unavailable-service': 'An optional DSH discovery service could not be read.',
})

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const pathIdentity = (path) => process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path)

function scanLimits(overrides = {}) {
  const limits = { ...DISCOVERY_LIMITS }
  for (const key of Object.keys(DISCOVERY_LIMITS)) {
    if (overrides[key] === undefined) continue
    if (!Number.isSafeInteger(overrides[key]) || overrides[key] < 0) throw new TypeError('Discovery limits must be non-negative safe integers')
    limits[key] = Math.min(limits[key], overrides[key])
  }
  return limits
}

function warningReporter(warnings, limit) {
  const seen = new Set()
  return (source, sourcePath, code) => {
    const key = JSON.stringify([source, sourcePath, code])
    if (seen.has(key) || warnings.length >= limit) return
    seen.add(key)
    warnings.push({ source, sourcePath, code, message: WARNING_MESSAGES[code] })
  }
}

class DiscoveryScanner {
  constructor(limits, warn, includeBlocked) {
    this.limits = limits
    this.warn = warn
    this.includeBlocked = includeBlocked
    this.files = 0
    this.pluginFiles = 0
    this.bytes = 0
    this.directories = 0
    this.directoryEntries = 0
    this.serverEntries = 0
    this.fileCache = new Map()
    this.processedJsonPaths = new Set()
    this.visitedDirectories = new Set()
  }

  rejected(source, path, name, code, oauthUrl) {
    this.warn(source, path, code)
    if (!this.includeBlocked || typeof name !== 'string' || !name || /[\u0000-\u001f\u007f]/.test(name)) return null
    let message = WARNING_MESSAGES[code]
    if (code === 'oauth-reauthorize' && typeof oauthUrl === 'string') {
      try {
        const endpoint = new URL(oauthUrl)
        // Keep only the provider origin. Paths, userinfo and query parameters
        // can carry account-specific credentials, including unnamed values.
        if (['http:', 'https:'].includes(endpoint.protocol)) message += ` Provider: ${endpoint.origin}`
      } catch { /* A malformed URL must not be echoed in the preview. */ }
    }
    return { key: `${source}:${path}:${name}`, source, sourcePath: path, name, importBlock: { code, message } }
  }

  read(path, source, plugin = false) {
    const identity = pathIdentity(path)
    if (this.fileCache.has(identity)) return this.fileCache.get(identity)
    let info
    let canonical
    try {
      info = fs.statSync(path)
      canonical = pathIdentity(fs.realpathSync(path))
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') this.warn(source, path, 'unreadable-file')
      this.fileCache.set(identity, null)
      return null
    }
    if (this.fileCache.has(canonical)) {
      const text = this.fileCache.get(canonical)
      this.fileCache.set(identity, text)
      return text
    }
    const cache = (text) => {
      this.fileCache.set(identity, text)
      this.fileCache.set(canonical, text)
      return text
    }
    if (!info.isFile()) {
      this.warn(source, path, 'not-regular-file')
      return cache(null)
    }
    if (this.files >= this.limits.maxFiles || (plugin && this.pluginFiles >= this.limits.maxPluginFiles) || this.serverEntries >= this.limits.maxServers || this.bytes >= this.limits.maxTotalBytes) {
      this.warn(source, path, 'scan-limit')
      return cache(null)
    }
    this.files += 1
    if (plugin) this.pluginFiles += 1
    let fd
    try {
      // NONBLOCK prevents a file replaced by a FIFO from hanging a POSIX scan.
      fd = fs.openSync(path, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0))
      info = fs.fstatSync(fd)
      if (!info.isFile()) {
        this.warn(source, path, 'not-regular-file')
        return cache(null)
      }
      if (info.size > this.limits.maxFileBytes) {
        this.warn(source, path, 'file-too-large')
        return cache(null)
      }
      if (info.size > this.limits.maxTotalBytes - this.bytes) {
        this.warn(source, path, 'scan-limit')
        return cache(null)
      }
      // readFileSync can read indefinitely if a file grows after the size check.
      // Read only the fstat snapshot, and refuse changed/truncated snapshots.
      const buffer = Buffer.alloc(info.size)
      let offset = 0
      while (offset < buffer.length) {
        const count = fs.readSync(fd, buffer, offset, buffer.length - offset, offset)
        if (count === 0) break
        offset += count
        this.bytes += count
      }
      const after = fs.fstatSync(fd)
      if (offset !== buffer.length || after.size !== info.size || after.mtimeMs !== info.mtimeMs || after.ctimeMs !== info.ctimeMs) {
        this.warn(source, path, 'changed-file')
        return cache(null)
      }
      return cache(buffer.toString('utf8'))
    } catch {
      this.warn(source, path, 'unreadable-file')
      return cache(null)
    } finally {
      if (fd !== undefined) {
        try { fs.closeSync(fd) } catch { this.warn(source, path, 'unreadable-file') }
      }
    }
  }

  entry(source, path, name, raw) {
    if (this.serverEntries >= this.limits.maxServers) {
      this.warn(source, path, 'scan-limit')
      return null
    }
    this.serverEntries += 1
    const gemini = source === 'Gemini CLI'
    if (source === 'OpenCode' && isRecord(raw)) {
      const checkOpenCodeRefs = [raw.url, ...(Array.isArray(raw.command) ? raw.command : [raw.command]),
        ...Object.values(isRecord(raw.headers) ? raw.headers : {}),
        ...Object.values(isRecord(raw.environment) ? raw.environment : {}),
        ...Object.values(isRecord(raw.env) ? raw.env : {})]
      if (checkOpenCodeRefs.some(val => typeof val === 'string' && /\{(?:env|file):[^}]+\}/.test(val))) {
        return this.rejected(source, path, name, 'unsupported-auth')
      }
      if (raw.oauth && raw.oauth !== false) {
        return this.rejected(source, path, name, 'oauth-reauthorize', raw.url)
      }
      if (Array.isArray(raw.command)) {
        if (!raw.command.length || raw.command.some(part => typeof part !== 'string')) {
          return this.rejected(source, path, name, 'invalid-server')
        }
        raw = {
          transport: 'stdio', command: raw.command[0], args: raw.command.slice(1),
          cwd: raw.cwd, env: raw.env ?? raw.environment, enabled: raw.enabled, disabled: raw.disabled,
        }
      } else if (raw.type === 'remote' || (typeof raw.url === 'string' && raw.command === undefined)) {
        raw = {
          transport: 'streamable-http', url: raw.url, headers: raw.headers,
          enabled: raw.enabled, disabled: raw.disabled,
        }
      } else if (raw.environment !== undefined && raw.env === undefined) {
        raw = { ...raw, env: raw.environment }
      }
    }
    if (source === 'Zed' && isRecord(raw)) {
      if (raw.source === 'extension' && raw.command === undefined && raw.url === undefined) {
        return this.rejected(source, path, name, 'plugin-component')
      }
      if (isRecord(raw.command) && typeof raw.command.path === 'string') {
        raw = {
          transport: 'stdio', command: raw.command.path, args: raw.command.args,
          env: raw.command.env ?? raw.env, cwd: raw.cwd, enabled: raw.enabled, disabled: raw.disabled,
        }
      }
    }
    if (gemini && isRecord(raw)) {
      if (raw.includeTools !== undefined || raw.excludeTools !== undefined) {
        return this.rejected(source, path, name, 'unsupported-policy')
      }
      // Gemini selects httpUrl before url (SSE), then command (stdio).
      if (raw.httpUrl !== undefined) {
        if (raw.authProviderType && raw.authProviderType !== 'dynamic_discovery') {
          return this.rejected(source, path, name, 'unsupported-auth')
        }
        if (raw.authProviderType === 'dynamic_discovery' || (raw.oauth && raw.oauth.enabled !== false)) {
          return this.rejected(source, path, name, 'oauth-reauthorize', raw.httpUrl)
        }
        raw = {
          url: raw.httpUrl, headers: raw.headers, transport: raw.transport, type: raw.type,
          enabled: raw.enabled, disabled: raw.disabled,
        }
      } else if (raw.url !== undefined) {
        return this.rejected(source, path, name, 'unsupported-transport')
      }
    }
    const variableAwareSource = source === 'Cursor' || source === 'VS Code' || source === 'VS Code Insiders'
      || (source === 'Workspace' && /(?:^|[\\/])\.(?:cursor|vscode)[\\/]mcp\.json$/i.test(path))
    if ((variableAwareSource || gemini) && isRecord(raw)) {
      const variablePattern = gemini
        ? /\$(?:[A-Za-z_]\w*|\{[A-Za-z_]\w*(?::-[^}]*)?\})/
        : /\$\{(?:env|input):[^}]+\}/i
      const environment = Object.values(isRecord(raw.env) ? raw.env : {})
      const connectionValues = [raw.url, raw.command, raw.cwd, raw.workingDirectory,
        ...(Array.isArray(raw.args) ? raw.args : []),
        ...Object.values(isRecord(raw.headers) ? raw.headers : {}),
        ...environment]
      const windowsEnvReference = gemini && process.platform === 'win32'
        && environment.some((value) => typeof value === 'string' && /%[A-Za-z_]\w*%/.test(value))
      if (windowsEnvReference || connectionValues.some((value) => typeof value === 'string' && variablePattern.test(value))) {
        return this.rejected(source, path, name, 'unsupported-auth')
      }
    }
    if ((source === 'Codex' || source === 'Codex plugin') && isRecord(raw)) {
      // These settings cannot be transferred by copying a literal value. Never
      // resolve secrets from process.env or silently discard required auth.
      const hasReference = (value) => Array.isArray(value) ? value.length > 0 : isRecord(value) ? Object.keys(value).length > 0 : typeof value === 'string' ? value.trim() !== '' : value !== undefined && value !== null
      const auth = raw.extensions?.['com.openai']?.auth
      if (raw.auth === 'oauth' || ['oauth', 'mixed'].includes(auth?.type) || ['oauth', 'scopes', 'oauth_resource'].some(key => hasReference(raw[key]))) {
        return this.rejected(source, path, name, 'oauth-reauthorize', raw.url)
      }
      const referenced = ['auth', 'bearer_token', 'bearer_token_env_var', 'env_http_headers', 'http_headers_helper', 'env_vars', 'environment_id']
        .some((key) => Object.hasOwn(raw, key) && hasReference(raw[key]))
      if (referenced || (auth !== undefined && auth?.type !== 'none')) return this.rejected(source, path, name, 'unsupported-auth')
      for (const key of ['enabled_tools', 'disabled_tools']) {
        if (Object.hasOwn(raw, key) && (!Array.isArray(raw[key]) || raw[key].some(tool => typeof tool !== 'string' || !tool.trim()))) {
          return this.rejected(source, path, name, 'unsupported-policy')
        }
      }
      if (['default_tools_approval_mode', 'tools', 'omit_tools_from', 'startup_readiness', 'startup_timeout_sec', 'startup_timeout_ms',
        'tool_timeout_sec', 'supports_parallel_tool_calls', 'tool_input_schema_max_bytes'].some(key => hasReference(raw[key])) || raw.required === true) {
        return this.rejected(source, path, name, 'unsupported-policy')
      }
      raw = { ...raw, headers: raw.http_headers ?? raw.headers,
        ...(Object.hasOwn(raw, 'enabled_tools') && { enabledTools: raw.enabled_tools }),
        ...(Object.hasOwn(raw, 'disabled_tools') && { disabledTools: raw.disabled_tools }) }
    }
    const entry = normalizeDiscovered(source, path, name, raw)
    if (!entry) {
      const declared = [raw?.type, raw?.transport].filter((value) => typeof value === 'string' && value.trim() !== '')
      const supported = ['stdio', 'local', 'streamable-http', 'http', 'remote']
      const unsupported = declared.some((value) => !supported.includes(value.toLowerCase().trim()))
      return this.rejected(source, path, name, unsupported ? 'unsupported-transport' : 'invalid-server')
    }
    if ((source === 'Codex' || source === 'Codex plugin') && raw.disabledTools === undefined) delete entry.disabledTools
    return entry
  }

  json(source, path, plugin = false) {
    const text = this.read(path, source, plugin)
    if (text === null) return []
    // Known source paths take precedence over later workspace/marketplace visits.
    const identity = pathIdentity(path)
    if (this.processedJsonPaths.has(identity)) return []
    this.processedJsonPaths.add(identity)
    const data = parseJsonish(text)
    if (!isRecord(data)) {
      this.warn(source, path, 'json-parse')
      return []
    }
    const found = []
    const buckets = [data.mcpServers, data.servers, data.mcp?.servers, data.mcp?.mcpServers, data.settings?.mcpServers]
    if (source === 'OpenCode' && isRecord(data.mcp) && data.mcp.servers === undefined && data.mcp.mcpServers === undefined) {
      buckets.push(data.mcp)
    }
    if (source === 'Zed' && data.context_servers !== undefined) {
      buckets.push(data.context_servers)
    }
    for (const bucket of buckets) {
      if (bucket === undefined) continue
      if (!isRecord(bucket)) {
        this.warn(source, path, 'invalid-server')
        continue
      }
      for (const [name, raw] of Object.entries(bucket)) {
        if (this.serverEntries >= this.limits.maxServers) {
          this.warn(source, path, 'scan-limit')
          return found
        }
        const entry = this.entry(source, path, name, raw)
        if (entry) found.push(entry)
      }
    }
    return found
  }

  // Inspect only directory names when selecting an installed Codex version.
  // A partial directory listing must never select an older installation.
  directoriesAt(root, source) {
    let handle
    try {
      if (!fs.lstatSync(root).isDirectory()) return []
      if (this.directories >= this.limits.maxDirectories || this.directoryEntries >= this.limits.maxDirectoryEntries
          || this.pluginFiles >= this.limits.maxPluginFiles || this.files >= this.limits.maxFiles
          || this.serverEntries >= this.limits.maxServers || this.bytes >= this.limits.maxTotalBytes) {
        this.warn(source, root, 'scan-limit')
        return []
      }
      handle = fs.opendirSync(root)
      this.directories += 1
      const names = []
      while (this.directoryEntries < this.limits.maxDirectoryEntries) {
        const entry = handle.readSync()
        if (!entry) return names
        this.directoryEntries += 1
        if (entry.isDirectory() && !entry.isSymbolicLink()) names.push(entry.name)
      }
      this.warn(source, root, 'scan-limit')
    } catch (error) {
      if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') this.warn(source, root, 'unreadable-file')
    } finally {
      if (handle) {
        try { handle.closeSync() } catch { this.warn(source, root, 'unreadable-file') }
      }
    }
    return []
  }

  walk(root, source) {
    const found = []
    const stack = [{ dir: root, depth: 0 }]
    const scheduled = new Set([pathIdentity(root)])
    while (stack.length > 0) {
      if (this.directories >= this.limits.maxDirectories || this.directoryEntries >= this.limits.maxDirectoryEntries || this.pluginFiles >= this.limits.maxPluginFiles || this.files >= this.limits.maxFiles || this.serverEntries >= this.limits.maxServers || this.bytes >= this.limits.maxTotalBytes) {
        this.warn(source, root, 'scan-limit')
        break
      }
      const { dir, depth } = stack.pop()
      let handle
      try {
        const info = fs.lstatSync(dir)
        // Dirents plus lstat exclude symlinks/junctions, including a linked root.
        if (!info.isDirectory() || info.isSymbolicLink()) continue
        const identity = pathIdentity(fs.realpathSync(dir))
        if (this.visitedDirectories.has(identity)) continue
        this.visitedDirectories.add(identity)
        this.directories += 1
        handle = fs.opendirSync(dir, { bufferSize: Math.min(32, this.limits.maxDirectoryEntries - this.directoryEntries) })
        while (true) {
          // Enforce budgets inside the directory too, before the next I/O.
          if (this.directoryEntries >= this.limits.maxDirectoryEntries || this.pluginFiles >= this.limits.maxPluginFiles || this.files >= this.limits.maxFiles || this.serverEntries >= this.limits.maxServers || this.bytes >= this.limits.maxTotalBytes) {
            this.warn(source, root, 'scan-limit')
            break
          }
          const item = handle.readSync()
          if (!item) break
          this.directoryEntries += 1
          if (item.name === 'node_modules' || item.name === '.git' || item.name === 'cache' || item.isSymbolicLink()) continue
          const full = join(dir, item.name)
          if (item.isDirectory()) {
            if (depth >= this.limits.maxDepth || scheduled.size >= this.limits.maxDirectories) {
              this.warn(source, root, 'scan-limit')
              continue
            }
            const identity = pathIdentity(full)
            if (!scheduled.has(identity)) {
              scheduled.add(identity)
              stack.push({ dir: full, depth: depth + 1 })
            }
          } else if (item.isFile() && (item.name === '.mcp.json' || item.name === 'mcp.json')) {
            found.push(...this.json(source, full, true))
          }
        }
      } catch (error) {
        if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') this.warn(source, dir, 'unreadable-file')
      } finally {
        if (handle) {
          try { handle.closeSync() } catch { this.warn(source, dir, 'unreadable-file') }
        }
      }
    }
    return found
  }
}

function optionalService(ctx, name, warn) {
  try { return ctx?.get?.(name) } catch {
    warn('DSH', name, 'unavailable-service')
    return undefined
  }
}

// rc.5 returns names for configured servers, plugin registrations and retained
// cleanup records. All three own their namespace even with no registered tools.
export function nativeNamespaceNames(ctx) {
  try {
    const manager = ctx.get?.('mcpManager')
    if (manager == null) return new Set()
    const rows = manager.list()
    if (!Array.isArray(rows) || rows.some(row => typeof row?.name !== 'string' || !row.name)) throw new TypeError()
    return new Set(rows.map(row => row.name))
  } catch {
    // A failed inventory is different from an absent optional service. Hide
    // host diagnostics, which may contain connection or credential details.
    throw new Error('Host MCP namespace inventory is unavailable')
  }
}

function workspaceRoots(ctx, scanner) {
  const roots = new Map()
  const add = (path) => {
    if (typeof path !== 'string' || path.trim() === '') return
    const identity = pathIdentity(path)
    if (roots.has(identity)) return
    if (roots.size >= scanner.limits.maxWorkspaceRoots) {
      scanner.warn('Workspace', path, 'scan-limit')
      return
    }
    roots.set(identity, resolve(path))
  }
  add(optionalService(ctx, 'workingDirectory', scanner.warn)?.defaultDirectory)
  try {
    const registry = optionalService(ctx, 'workspaceRegistry', scanner.warn)
    const list = registry?.list?.()
    if (Array.isArray(list)) {
      for (const workspace of list) {
        add(workspace?.path)
        if (roots.size >= scanner.limits.maxWorkspaceRoots && list.length > roots.size) {
          scanner.warn('Workspace', 'workspaceRegistry', 'scan-limit')
          break
        }
      }
    }
  } catch {
    scanner.warn('DSH', 'workspaceRegistry', 'unavailable-service')
  }
  return [...roots.values()]
}

function discoverDsh(ctx, scanner) {
  const found = []
  const seen = new Set()
  const add = (loaderEntry) => {
    if (!loaderEntry || seen.has(loaderEntry)) return
    seen.add(loaderEntry)
    const options = loaderEntry.options || loaderEntry
    if (options.name !== '@deepseek-ai/dsh-mcp-client') return
    const fiber = loaderEntry.fiber
    // effectiveConfig is a public read-only Cordis accessor. Do not call
    // resolveConfig: doing so could evaluate raw expressions during a scan.
    const config = (fiber?.state === 1 || fiber?.state === 2) && isRecord(fiber.effectiveConfig)
      ? fiber.effectiveConfig
      : options.config
    const path = `cordis:${loaderEntry.id || options.id || config?.serverName || 'mcp-client'}`
    if (!isRecord(config) || typeof config.serverName !== 'string' || config.serverName === '') {
      scanner.warn('DSH', path, 'invalid-server')
      return
    }
    const entry = scanner.entry('DSH', path, config.serverName, config)
    if (entry) {
      entry.alreadyActive = fiber?.state === 1 || fiber?.state === 2
      entry.disabled ||= options.disabled === true
      found.push(entry)
    }
  }
  // Both services expose Loader entries. Filter by package before reading
  // config; configuration() would materialize every plugin's profile values.
  for (const service of ['configEditor', 'loader']) {
    try {
      const entries = optionalService(ctx, service, scanner.warn)?.entries?.()
      if (!entries?.[Symbol.iterator]) continue
      for (const entry of entries) {
        if (scanner.serverEntries >= scanner.limits.maxServers) {
          scanner.warn('DSH', service, 'scan-limit')
          break
        }
        add(entry)
      }
    } catch {
      scanner.warn('DSH', service, 'unavailable-service')
    }
  }
  return found
}

function fingerprintOf(entry) {
  const record = (value, headers = false) => Object.entries(value || {})
    .map(([key, item]) => [headers ? key.toLowerCase() : key, item])
    .sort(([a], [b]) => a.localeCompare(b))
  // Keep credential/cwd/disabled variants distinct. DSH rows always retain
  // their namespace ownership, even when an external config is equivalent.
  const value = [entry.name, entry.transport, entry.url, entry.command, entry.args, record(entry.env), record(entry.headers, true), entry.cwd, entry.disabled,
    entry.enabledTools, entry.disabledTools, entry.importBlock?.code, entry.source === 'DSH' || entry.pluginId || entry.importBlock ? entry.sourcePath : null]
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export function discoverLocalMcp(ctx, options = {}) {
  const h = options.homeDir ?? homedir()
  const roaming = options.appDataDir ?? (options.homeDir === undefined ? process.env.APPDATA || undefined : undefined) ?? join(h, 'AppData', 'Roaming')
  const limits = scanLimits(options.limits)
  const warnings = Array.isArray(options.warnings) ? options.warnings : []
  const warn = warningReporter(warnings, limits.maxWarnings)
  const scanner = new DiscoveryScanner(limits, warn, options.includeBlocked === true)
  const found = []
  const seen = new Set()
  const pushAll = (entries) => {
    for (const entry of entries) {
      if (!entry || seen.has(entry.key)) continue
      seen.add(entry.key)
      found.push(entry)
    }
  }
  // Preserve native DSH namespaces even if filesystem budgets are exhausted.
  pushAll(discoverDsh(ctx, scanner))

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
    ['Antigravity', join(h, '.gemini', 'config', 'mcp_config.json')],
    ['Antigravity', join(h, '.gemini', 'antigravity', 'mcp_config.json')],
    ['OpenCode', join(h, '.config', 'opencode', 'opencode.json')],
    ['OpenCode', join(h, '.config', 'opencode', 'opencode.jsonc')],
    ['OpenCode', join(h, '.opencode', 'opencode.json')],
    ['OpenCode', join(h, '.opencode', 'mcp.json')],
    ['GitHub Copilot', join(h, '.copilot', 'mcp-config.json')],
    ['Kimi', join(h, '.kimi-code', 'mcp.json')],
    ['Kimi', join(roaming, 'kimi-code-app', 'User', 'mcp.json')],
    ['Pi', join(h, '.pi', 'agent', 'mcp.json')],
    ['Zed', join(h, '.config', 'zed', 'settings.json')],
    ['Zed', join(roaming, 'Zed', 'settings.json')],
    ['User', join(h, '.mcp.json')],
    ['User', join(h, 'mcp.json')],
  ]

  for (const [source, path] of jsonSources) {
    pushAll(scanner.json(source, path))
  }

  const codexRoot = options.codexHome ?? (options.homeDir === undefined && process.env.CODEX_HOME || join(h, '.codex'))
  const codexPath = join(codexRoot, 'config.toml')
  const codexText = scanner.read(codexPath, 'Codex')
  if (codexText !== null) {
    const servers = parseCodexMcp(codexText)
    if (servers === null) warn('Codex', codexPath, 'toml-parse')
    else {
      for (const [name, raw] of Object.entries(servers)) {
        if (scanner.serverEntries >= limits.maxServers) {
          warn('Codex', codexPath, 'scan-limit')
          break
        }
        const entry = scanner.entry('Codex', codexPath, name, raw)
        if (entry) pushAll([entry])
      }
    }
  }
  const plugins = codexText === null ? {} : parseCodexPlugins(codexText)
  if (plugins === null) warn('Codex plugin', codexPath, 'toml-parse')
  else pushAll(discoverCodexPlugins(codexRoot, plugins, scanner))

  for (const root of workspaceRoots(ctx, scanner)) {
    const files = [
      join(root, '.mcp.json'),
      join(root, 'mcp.json'),
      join(root, '.cursor', 'mcp.json'),
      join(root, '.vscode', 'mcp.json'),
      join(root, '.claude', 'settings.local.json'),
      join(root, '.claude.json'),
    ]
    for (const path of files) {
      pushAll(scanner.json('Workspace', path))
    }
  }

  for (const root of [
    join(h, '.claude', 'plugins', 'local-marketplaces'),
    join(h, '.claude', 'plugins', 'cache'),
    join(h, '.claude', 'plugins', 'marketplaces'),
  ]) {
    pushAll(scanner.walk(root, 'Claude plugin'))
  }

  const unique = []
  const fingerprints = new Set()
  for (const entry of found) {
    const fingerprint = fingerprintOf(entry)
    if (fingerprints.has(fingerprint)) continue
    fingerprints.add(fingerprint)
    unique.push(entry)
  }
  unique.sort((a, b) => {
    const source = String(a.source).localeCompare(String(b.source))
    if (source !== 0) return source
    const plugin = (a.pluginId || '').localeCompare(b.pluginId || '')
    if (plugin !== 0) return plugin
    return String(a.name).localeCompare(String(b.name))
  })
  return unique
}
