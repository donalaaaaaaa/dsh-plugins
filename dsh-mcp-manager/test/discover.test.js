import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { discoverLocalMcp, DISCOVERY_LIMITS, nativeNamespaceNames } from '../lib/discover.js'
import { parseCodexMcp, parseJsonish } from '../lib/discovery-parsers.js'
import { publicDiscovered } from '../lib/servers.js'

const plain = (value) => JSON.parse(JSON.stringify(value))
const remote = (extra = {}) => ({ url: 'https://example.test/mcp', ...extra })
const local = (extra = {}) => ({ command: 'node', args: ['server.js'], ...extra })
const json = (servers) => JSON.stringify({ mcpServers: servers })

function fixture(t) {
  const parent = resolve(tmpdir())
  const root = fs.mkdtempSync(join(parent, 'dsh-mcp-discovery-'))
  const home = join(root, 'home')
  const roaming = join(root, 'roaming')
  fs.mkdirSync(home)
  fs.mkdirSync(roaming)
  t.after(() => {
    // Delete only this test's freshly created, verified fixture directory.
    const target = resolve(root)
    assert.equal(dirname(target), parent)
    assert.ok(basename(target).startsWith('dsh-mcp-discovery-'))
    fs.rmSync(target, { recursive: true, force: true })
  })
  const put = (relative, text, base = home) => {
    const path = join(base, relative)
    assert.ok(resolve(path).startsWith(`${resolve(root)}\\`) || resolve(path).startsWith(`${resolve(root)}/`))
    fs.mkdirSync(dirname(path), { recursive: true })
    fs.writeFileSync(path, text)
    return path
  }
  const scan = (services = {}, limits = {}, options = {}) => {
    const warnings = []
    const ctx = { get: (name) => services[name] }
    const mutators = ['writeFileSync', 'appendFileSync', 'mkdirSync', 'rmSync', 'renameSync', 'unlinkSync', 'truncateSync']
    const mocks = mutators.map((name) => t.mock.method(fs, name, () => { throw new Error(`Unexpected discovery mutation: ${name}`) }))
    let entries
    try {
      entries = discoverLocalMcp(ctx, { homeDir: home, appDataDir: roaming, warnings, limits, ...options })
    } finally {
      const calls = mocks.map((mock) => mock.mock.callCount())
      for (const mock of mocks) mock.mock.restore()
      assert.ok(calls.every((count) => count === 0), 'discovery must never attempt a filesystem mutation')
    }
    return { entries, warnings }
  }
  return { root, home, roaming, put, scan }
}

function countCalls(t, name) {
  const original = fs[name]
  const calls = []
  t.mock.method(fs, name, function (...args) {
    calls.push(args)
    return original.apply(this, args)
  })
  return calls
}

test('JSONC accepts comments, BOM, CRLF and nested trailing commas', () => {
  const parsed = parseJsonish('\uFEFF{\r\n // heading\r\n "mcpServers": {"test": {"args": ["a", /* middle */ "b",],},}, // final\r\n}')
  assert.deepEqual(parsed, { mcpServers: { test: { args: ['a', 'b'] } } })
})

test('JSONC preserves comment-like strings, URLs and escaped quotes', () => {
  const expected = { url: 'https://example.test/path/*literal*/?x=//keep#hash', command: 'echo "/*not a comment*/"', path: 'C:\\tools\\mcp', value: ',]} // end' }
  assert.deepEqual(parseJsonish(`${JSON.stringify(expected)} // actual comment`), expected)
})

test('JSONC preserves token boundaries and refuses invalid syntax', () => {
  for (const text of ['{,}', '[,]', '[1,,]', '{"value":,}', '{"value":1/*x*/2}', '{"value":tru/*x*/e}', '{"a":1 /* unterminated', '{"a":"raw\nline"}', '{"a":1,} junk', "{'a':1}", '']) {
    assert.equal(parseJsonish(text), null, text)
  }
  assert.equal(parseJsonish(null), null)
  assert.equal(parseJsonish(17), null)
  assert.deepEqual(parseJsonish('{"empty":[],"object":{},"number":-1.5e2}'), { empty: [], object: {}, number: -150 })
})

test('TOML handles quoted names, literal paths, escapes and comments', () => {
  const parsed = parseCodexMcp(String.raw`
[mcp_servers."quoted.name]#="] # outside
command = 'C:\tools\mcp.exe'
args = ["with,comma", 'hash#inside', "quote\" and \\ slash", "\u4E2D\U0001F600"] # ignored
[mcp_servers."quoted.name]#=".env]
"KEY.WITH.DOT" = "value=#not-a-comment"
`)
  assert.deepEqual(plain(parsed), { 'quoted.name]#=': { command: 'C:\\tools\\mcp.exe', args: ['with,comma', 'hash#inside', 'quote" and \\ slash', '中😀'], env: { 'KEY.WITH.DOT': 'value=#not-a-comment' } } })
})

test('TOML supports multiline arrays with comments and trailing commas', () => {
  const parsed = parseCodexMcp(String.raw`
[mcp_servers.demo]
command = "node"
args = [
 "one,two", # comma is inside the value
 'bracket]#',
 "three", # last element
]
enabled = false
startup_timeout_sec = 1_000
`)
  assert.deepEqual(plain(parsed), { demo: { command: 'node', args: ['one,two', 'bracket]#', 'three'], enabled: false, startup_timeout_sec: 1000 } })
})

test('TOML resets non-MCP tables and keeps subtable fields nested', () => {
  const parsed = parseCodexMcp('[mcp_servers.good]\ncommand="node"\n[mcp_servers.good.env]\nTOKEN="fake"\n[features]\ncommand="wrong"\nTOKEN="wrong"\n[mcp_servers.good.extra]\ncommand="nested-not-root"\n[mcp_servers.other]\nurl="https://other.test/mcp"\n')
  assert.deepEqual(plain(parsed), { good: { command: 'node', env: { TOKEN: 'fake' }, extra: { command: 'nested-not-root' } }, other: { url: 'https://other.test/mcp' } })
})

test('TOML supports dotted keys and inline MCP/env/http_headers tables', () => {
  const parsed = parseCodexMcp('mcp_servers.one.command="node"\nmcp_servers.one.args=[]\nmcp_servers.one.env."A.B"=\'a=b#c\'\n[mcp_servers]\ntwo={url=\'https://example.test/mcp\',http_headers={Authorization=\'Bearer fake\',"X-Mode"=\'test\'}}\n')
  assert.deepEqual(plain(parsed), { one: { command: 'node', args: [], env: { 'A.B': 'a=b#c' } }, two: { url: 'https://example.test/mcp', http_headers: { Authorization: 'Bearer fake', 'X-Mode': 'test' } } })
})

test('TOML permits declaring an implicit parent after its env child', () => {
  assert.deepEqual(plain(parseCodexMcp('[mcp_servers.demo.env]\nTOKEN="fake"\n[mcp_servers.demo]\ncommand="node"\n')), { demo: { env: { TOKEN: 'fake' }, command: 'node' } })
})

test('TOML handles multiline basic/literal strings and line continuation', () => {
  const parsed = parseCodexMcp(String.raw`
[mcp_servers.demo]
command = "node"
literal = '''
C:\path#keep
second line'''
basic = """
one\
   two\u4E2D"""
quote = """word""""
`)
  assert.deepEqual(plain(parsed), { demo: { command: 'node', literal: 'C:\\path#keep\nsecond line', basic: 'onetwo中', quote: 'word"' } })
})

test('TOML does not interpret unrelated dates or arrays of tables', () => {
  assert.deepEqual(plain(parseCodexMcp('model="demo"\ncreated=1979-05-27T07:32:00Z\n[[history]]\nvalue=nan\n[mcp_servers.demo]\ncommand="node"\n')), { demo: { command: 'node' } })
})

test('TOML uses prototype-safe maps for quoted env and server keys', () => {
  const parsed = parseCodexMcp('[mcp_servers."__proto__"]\ncommand="node"\n[mcp_servers."__proto__".env]\nconstructor="safe"\n"__proto__"="also safe"\n')
  assert.equal(Object.getPrototypeOf(parsed), null)
  assert.equal(Object.getPrototypeOf(parsed.__proto__), null)
  assert.equal(parsed.__proto__.env.__proto__, 'also safe')
  assert.equal({}.polluted, undefined)
})

test('TOML rejects malformed or unsupported MCP values instead of partial parsing', () => {
  const prefix = '[mcp_servers.demo]\ncommand="node"\n'
  const cases = [
    prefix + 'args=["a" "b"]', prefix + 'args=["a",,]', prefix + 'args=["a",',
    '[mcp_servers.demo]\ncommand="bad\\q"', '[mcp_servers.demo]\ncommand="bad\\uD800"', '[mcp_servers.demo]\ncommand="bad\\U00110000"',
    prefix + 'command="other"', prefix + '[mcp_servers.demo]\nargs=[]',
    prefix + 'env={TOKEN="fake",}', prefix + 'env={TOKEN="fake"}\n[mcp_servers.demo.env]\nOTHER="bad"',
    prefix + 'x=1979-05-27', prefix + 'x=inf', prefix + 'x=nan', prefix + 'x=9007199254740993', prefix + 'x=01',
    '[[mcp_servers.demo]]\ncommand="node"', '[mcp_servers.demo] garbage\ncommand="node"',
    prefix + 'x=' + '['.repeat(65) + '0' + ']'.repeat(65),
  ]
  for (const text of cases) assert.equal(parseCodexMcp(text), null, text)
  assert.equal(parseCodexMcp(null), null)
  assert.deepEqual(plain(parseCodexMcp('')), {})
})

test('discovery reads JSONC without changing source bytes or literal arguments', (t) => {
  const f = fixture(t)
  const content = '{ // config\n "mcpServers": { "docs": { "command":"node", "args":["a,b", "C:\\\\My Project",], "env":{"TOKEN":"FAKE_JSONC_SECRET",}, }, }, }'
  const path = f.put('.cursor/mcp.json', content)
  const { entries, warnings } = f.scan()
  assert.equal(entries.length, 1); assert.deepEqual(entries[0].args, ['a,b', 'C:\\My Project']); assert.equal(entries[0].env.TOKEN, 'FAKE_JSONC_SECRET')
  assert.equal(fs.readFileSync(path, 'utf8'), content); assert.deepEqual(warnings, [])
  assert.ok(!JSON.stringify(publicDiscovered(entries[0], false)).includes('FAKE_JSONC_SECRET'))
})

test('Codex imports literal env and HTTP headers but does not resolve external references', (t) => {
  const f = fixture(t)
  f.put('.codex/config.toml', '[mcp_servers.local]\ncommand="node"\nargs=["a,b","#inside"]\nenv_vars=[]\nenv={TOKEN="FAKE_CODEX_ENV"}\n[mcp_servers.remote]\nurl="https://example.test/mcp"\nhttp_headers={Authorization="Bearer FAKE_CODEX_HEADER"}\nenv_http_headers={}\n[mcp_servers.reference]\nurl="https://reference.test/mcp"\nbearer_token_env_var="UNRESOLVED_TOKEN"\n')
  const { entries, warnings } = f.scan()
  assert.equal(entries.length, 2)
  const localEntry = entries.find(entry => entry.name === 'local'), remoteEntry = entries.find(entry => entry.name === 'remote')
  assert.deepEqual(localEntry.args, ['a,b', '#inside']); assert.equal(localEntry.env.TOKEN, 'FAKE_CODEX_ENV'); assert.equal(remoteEntry.headers.Authorization, 'Bearer FAKE_CODEX_HEADER')
  assert.ok(warnings.some(warning => warning.code === 'unsupported-auth'))
  const visible = JSON.stringify(entries.map(entry => publicDiscovered(entry, false)))
  assert.ok(!visible.includes('FAKE_CODEX_ENV')); assert.ok(!visible.includes('FAKE_CODEX_HEADER')); assert.ok(!JSON.stringify(warnings).includes('UNRESOLVED_TOKEN'))
})

test('Codex imports explicit tool lists and keeps unsafe policies and authorization out of candidates', t => {
  const f = fixture(t)
  f.put('.codex/config.toml', `
[mcp_servers.open]
command = "node"
[mcp_servers.empty]
command = "node"
enabled_tools = []
disabled_tools = []
[mcp_servers.limited]
command = "node"
enabled_tools = ["read", "write"]
disabled_tools = ["write"]
[mcp_servers.reauth]
url = "https://fixture.test/?token=FAKE_QUERY_TOKEN"
bearer_token_env_var = "FAKE_ENV_TOKEN"
[mcp_servers.chatgpt]
url = "https://fixture.test/mcp"
auth = "chatgpt"
[mcp_servers.helper]
url = "https://fixture.test/mcp"
http_headers_helper = { command = "FAKE_HEADER_HELPER" }
[mcp_servers.policy]
command = "node"
default_tools_approval_mode = "prompt"
[mcp_servers.invalid]
command = "node"
disabled_tools = [3]
`)
  const items = Object.fromEntries(f.scan({}, {}, { includeBlocked: true }).entries.map(item => [item.name, item]))
  assert.equal(Object.hasOwn(items.open, 'enabledTools'), false)
  assert.equal(Object.hasOwn(items.open, 'disabledTools'), false)
  assert.deepEqual(items.empty.enabledTools, [])
  assert.deepEqual(items.empty.disabledTools, [])
  assert.deepEqual(items.limited.enabledTools, ['read', 'write'])
  assert.deepEqual(items.limited.disabledTools, ['write'])
  for (const name of ['reauth', 'chatgpt', 'helper', 'policy', 'invalid']) {
    assert.equal(items[name].importBlock.code, ['reauth', 'chatgpt', 'helper'].includes(name) ? 'unsupported-auth' : 'unsupported-policy')
    assert.equal(items[name].command, undefined); assert.equal(items[name].url, undefined)
    assert.ok(!JSON.stringify(items[name]).includes('FAKE_'))
  }
})

test('Codex selects the active installed copy and preserves plugin-scoped policy without opening history, apps or hooks', t => {
  const f = fixture(t)
  f.put('.codex/config.toml', `
[plugins."files@market"]
enabled = true
[plugins."files@market".mcp_servers.fs]
disabled_tools = ["delete"]
[plugins.files.mcp_servers.fs]
enabled_tools = ["list"]
[plugins."off@market"]
enabled = false
`)
  const putPackage = (id, version, definition, manifest = {}) => {
    const root = '.codex/plugins/cache/market/' + id + '/' + version
    f.put(root + '/.codex-plugin/plugin.json', JSON.stringify({ name: id, mcpServers: './.mcp.json', ...manifest }))
    f.put(root + '/.mcp.json', json(definition))
    return join(f.home, root)
  }
  const marker = id => f.put('.codex/plugins/cache/market/' + id + '/.codex-remote-plugin-install.json', JSON.stringify({ schema_version: 1, remote_plugin_id: 'fixture-' + id }))
  putPackage('files', '1.9.0', { old: local() })
  const active = putPackage('files', '1.10.0', { fs: local({ cwd: '.', args: ['${PLUGIN_ROOT}/run.js'], enabled_tools: ['list', 'delete'] }) }, { hooks: './hooks.json', apps: './.app.json' })
  marker('remote')
  putPackage('remote', 'local', { docs: remote() })
  putPackage('remote', '2.2.0', { badHistory: local() })
  marker('off'); putPackage('off', 'local', { off: local() })
  putPackage('stale', 'local', { stale: local() })
  const opens = countCalls(t, 'openSync')
  const { entries, warnings } = f.scan()
  assert.deepEqual(entries.map(item => item.name).sort(), ['docs', 'fs'])
  const file = entries.find(item => item.name === 'fs'), docs = entries.find(item => item.name === 'docs')
  assert.equal(file.pluginState, 'enabled'); assert.equal(file.pluginId, 'files@market'); assert.equal(file.pluginVersion, '1.10.0')
  assert.equal(file.cwd, active); assert.equal(resolve(file.args[0]), join(active, 'run.js'))
  assert.deepEqual(file.enabledTools, ['list']); assert.deepEqual(file.disabledTools, ['delete'])
  assert.equal(docs.pluginState, 'installed'); assert.equal(docs.pluginVersion, 'local')
  assert.ok(warnings.some(row => row.code === 'plugin-component'))
  assert.ok(opens.every(([path]) => !/[\\/](?:1\.9\.0|2\.2\.0|off|stale)[\\/]|\.app\.json|hooks\.json/.test(path)))
})

test('portable Codex manifests use root mcp.json; authorization, unresolved plugin data and escaping paths are reported', t => {
  const f = fixture(t)
  const plugin = '.codex/plugins/cache/market/demo/local/'
  f.put('.codex/config.toml', '[plugins."demo@market"]\nenabled=true\n[plugins."escape@market"]\nenabled=true\n')
  f.put(plugin+'plugin.json', JSON.stringify({ name: 'demo', $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json' }))
  f.put(plugin+'.codex-plugin/plugin.json', JSON.stringify({ name: 'demo', mcpServers: { unrelated: local() } }))
  f.put(plugin+'mcp.json', json({ docs: remote(), secured: remote({ url: 'https://FAKE_ACCOUNT@example.test/FAKE_LINK?once=FAKE_TOKEN', extensions: { 'com.openai': { auth: { type: 'oauth' } } } }), data: local({ cwd: '${PLUGIN_DATA}' }) }))
  f.put('.codex/plugins/cache/market/escape/local/.codex-plugin/plugin.json', JSON.stringify({ name: 'escape', mcpServers: '../shared.json' }))
  const { entries, warnings } = f.scan({}, {}, { includeBlocked: true })
  assert.deepEqual(entries.map(item => item.name).sort(), ['data', 'docs', 'secured'])
  assert.equal(entries.find(item => item.name === 'data').importBlock.code, 'plugin-path')
  const secured = entries.find(item => item.name === 'secured')
  assert.equal(secured.importBlock.code, 'oauth-reauthorize')
  assert.ok(secured.importBlock.message.includes('https://example.test')); assert.ok(!JSON.stringify(secured).includes('FAKE_'))
  assert.ok(warnings.some(row => row.code === 'plugin-path'))
})

test('Gemini discovery imports the HTTP endpoint, honors transport precedence and skips SSE', (t) => {
  const f = fixture(t)
  const httpUrl = 'https://gemini.test/http'
  f.put('.gemini/settings.json', json({
    http: { httpUrl, headers: { Authorization: 'Bearer FAKE_GEMINI_HEADER' } },
    mixed: { httpUrl, url: 'https://gemini.test/sse', command: 'unused' },
    sseOnly: { url: 'https://gemini.test/sse' },
    sse: { url: 'https://gemini.test/sse', command: 'unused' },
    local: local(),
  }))
  const { entries, warnings } = f.scan()
  assert.deepEqual(entries.map(entry => entry.name).sort(), ['http', 'local', 'mixed'])
  for (const entry of entries.filter(entry => entry.name !== 'local')) {
    assert.equal(entry.transport, 'streamable-http')
    assert.equal(entry.url, httpUrl)
    assert.equal(entry.command, '')
  }
  assert.equal(entries.find(entry => entry.name === 'http').headers.Authorization, 'Bearer FAKE_GEMINI_HEADER')
  assert.deepEqual(warnings.map(warning => warning.code), ['unsupported-transport'])
})

test('Gemini discovery diagnoses host-dependent connections without importing unresolved credentials', (t) => {
  const f = fixture(t)
  const httpUrl = 'https://gemini.test/http'
  f.put('.gemini/settings.json', json({
    reference: { httpUrl, headers: { Authorization: 'Bearer $FAKE_GEMINI_TOKEN' } },
    oauth: { httpUrl, oauth: { enabled: true, clientId: 'FAKE_OAUTH_ID' } },
    adc: { httpUrl, authProviderType: 'google_credentials' },
    stdio: local({ env: { VALUE: '${FAKE_VAR:-fallback}' } }),
    windows: local({ env: { VALUE: '%FAKE_VAR%' } }),
    literal: local({ args: ['cost=$5'] }),
  }))
  const { entries, warnings } = f.scan()
  const expected = process.platform === 'win32' ? ['literal'] : ['literal', 'windows']
  assert.deepEqual(entries.map(entry => entry.name).sort(), expected)
  assert.deepEqual(warnings.map(warning => warning.code).sort(), ['oauth-reauthorize', 'unsupported-auth'])
  assert.ok(!JSON.stringify(warnings).includes('FAKE_'))
})

test('unsupported transports, malformed inputs and environment placeholders are diagnosed safely', (t) => {
  const f = fixture(t)
  f.put('.cursor/mcp.json', json({ good: local(), sse: remote({ type: 'sse' }), ws: { type: 'websocket', url: 'wss://example.test' }, badEnv: local({ env: { TOKEN: { value: 'FAKE_BAD_ENV_SECRET' } } }), badArgs: local({ args: ['okay', 1] }), reference: remote({ headers: { Authorization: '${env:UNRESOLVED_TOKEN}' } }) }))
  f.put('.claude.json', '{"TOKEN":"FAKE_PARSE_SECRET", invalid')
  f.put('.codex/config.toml', '[mcp_servers.bad]\ncommand="node"\nargs=["FAKE_TOML_SECRET",')
  const { entries, warnings } = f.scan()
  assert.deepEqual(entries.map(entry => entry.name), ['good'])
  for (const code of ['unsupported-transport', 'invalid-server', 'unsupported-auth', 'json-parse', 'toml-parse']) assert.ok(warnings.some(warning => warning.code === code), code)
  for (const value of ['FAKE_BAD_ENV_SECRET', 'FAKE_PARSE_SECRET', 'FAKE_TOML_SECRET', 'UNRESOLVED_TOKEN']) assert.ok(!JSON.stringify(warnings).includes(value))
})

test('DSH discovery reads effective configuration and full Entry ids without evaluating disabled expressions', (t) => {
  const f = fixture(t)
  const actual = { serverName: 'native', transport: 'streamable-http', url: 'https://actual.test/mcp', headers: {} }
  const entry = { id: 'include:native', options: { id: 'same-id', name: '@deepseek-ai/dsh-mcp-client', config: { ...actual, url: 'https://raw.test/mcp' } }, fiber: { state: 2, effectiveConfig: actual, resolveConfig() { throw new Error('Must not evaluate raw expressions') } } }
  Object.defineProperty(entry, 'disabled', { get() { throw new Error('Must not evaluate disabled') } })
  const official = { options: { name: '@deepseek-ai/dsh-mcp-manager', get config() { assert.fail('Reading the native fleet configuration is unnecessary') } } }
  const editor = { entries: () => [entry, official], configuration() { assert.fail('Do not materialize inherited profile credentials') } }
  const { entries, warnings } = f.scan({ configEditor: editor, loader: { *entries() { yield entry } } })
  assert.equal(entries.length, 1); assert.equal(entries[0].sourcePath, 'cordis:include:native'); assert.equal(entries[0].url, actual.url); assert.deepEqual(entries[0].headers, {}); assert.equal(entries[0].alreadyActive, true); assert.deepEqual(warnings, [])
})

test('equivalent external connections never erase distinct DSH namespace ownership', (t) => {
  const f = fixture(t)
  f.put('.cursor/mcp.json', json({ native: remote() }))
  const entries = ['include:one', 'include:two'].map(id => ({ id, options: { id: 'shared', name: '@deepseek-ai/dsh-mcp-client', config: { serverName: 'native', transport: 'streamable-http', url: 'https://example.test/mcp' } }, fiber: { state: 2, effectiveConfig: { serverName: 'native', transport: 'streamable-http', url: 'https://example.test/mcp' } } }))
  const result = f.scan({ configEditor: { entries: () => entries } })
  assert.equal(result.entries.length, 3)
  assert.deepEqual(result.entries.filter(entry => entry.source === 'DSH').map(entry => entry.sourcePath).sort(), ['cordis:include:one', 'cordis:include:two'])
})

test('deduplication ignores record ordering but preserves credentials, cwd and disabled variants', (t) => {
  const f = fixture(t)
  const base = local({ env: { FIRST: '1', SECOND: '2' }, headers: { 'X-Mode': 'a' }, cwd: 'workspace' })
  f.put('.cursor/mcp.json', json({ same: base }))
  f.put('.mcp.json', json({ same: { ...base, env: { SECOND: '2', FIRST: '1' } } }))
  f.put('.claude.json', json({ same: { ...base, env: { FIRST: 'changed', SECOND: '2' } } }))
  f.put('.gemini/settings.json', json({ same: { ...base, cwd: 'other-workspace' } }))
  f.put('mcp.json', json({ same: { ...base, disabled: true } }))
  f.put('.continue/config.json', json({ same: { ...base, headers: { 'X-Mode': 'b' } } }))
  const { entries } = f.scan()
  assert.equal(entries.length, 5); assert.equal(entries.filter(entry => entry.disabled).length, 1)
})

test('known and workspace paths are normalized and a physical configuration is read only once', (t) => {
  const f = fixture(t)
  f.put('.mcp.json', json({ workspace: local() }))
  const reads = countCalls(t, 'readSync')
  const { entries } = f.scan({ workingDirectory: { defaultDirectory: f.home }, workspaceRegistry: { list: () => [{ path: join(f.home, '.') }, { path: f.home }, { path: f.home + '/' }] } })
  assert.equal(entries.length, 1); assert.equal(reads.length, 1)
})

test('a configuration shared by the user and workspace consumes its server budget once', (t) => {
  const f = fixture(t)
  f.put('.mcp.json', json({ shared: local() }))
  f.put('other/.mcp.json', json({ other: local() }))
  const { entries } = f.scan({
    workingDirectory: { defaultDirectory: f.home },
    workspaceRegistry: { list: () => [{ path: join(f.home, 'other') }] },
  }, { maxServers: 2 })
  assert.deepEqual(entries.map(entry => entry.name).sort(), ['other', 'shared'])
  assert.equal(entries.find(entry => entry.name === 'shared').source, 'User')
})

test('file size, file count and total UTF-8 byte budgets prevent excess content reads', (t) => {
  const f = fixture(t)
  const first = json({ first: local() }), second = json({ second: local() })
  f.put('.cursor/mcp.json', first); f.put('.mcp.json', second)
  const reads = countCalls(t, 'readSync'), opens = countCalls(t, 'openSync')
  let result = f.scan({}, { maxFileBytes: 8 })
  assert.equal(result.entries.length, 0); assert.equal(reads.length, 0); assert.ok(result.warnings.some(warning => warning.code === 'file-too-large'))
  const before = opens.length
  result = f.scan({}, { maxFiles: 1 })
  assert.equal(result.entries.length, 1); assert.equal(opens.length - before, 1); assert.ok(result.warnings.some(warning => warning.code === 'scan-limit'))
  const readBefore = reads.length
  result = f.scan({}, { maxTotalBytes: Buffer.byteLength(first) })
  assert.equal(result.entries.length, 1); assert.equal(reads.length - readBefore, 1); assert.ok(result.warnings.some(warning => warning.code === 'scan-limit'))
})

test('plugin file limits apply inside one directory and across marketplace roots', (t) => {
  const f = fixture(t)
  f.put('.claude/plugins/local-marketplaces/.mcp.json', json({ first: local() }))
  f.put('.claude/plugins/local-marketplaces/mcp.json', json({ second: local() }))
  f.put('.claude/plugins/marketplaces/mcp.json', json({ third: local() }))
  const reads = countCalls(t, 'readSync')
  const { entries, warnings } = f.scan({}, { maxPluginFiles: 1 })
  assert.equal(entries.length, 1); assert.equal(reads.length, 1); assert.ok(warnings.some(warning => warning.code === 'scan-limit'))
})

test('recursive directory and depth budgets are enforced before opening more directories', (t) => {
  const f = fixture(t)
  f.put('.claude/plugins/marketplaces/.mcp.json', json({ root: local() }))
  f.put('.claude/plugins/marketplaces/one/mcp.json', json({ child: local() }))
  f.put('.claude/plugins/marketplaces/two/mcp.json', json({ other: local() }))
  const opens = countCalls(t, 'opendirSync')
  let result = f.scan({}, { maxDepth: 0 })
  assert.deepEqual(result.entries.map(entry => entry.name), ['root']); assert.equal(opens.length, 1); assert.ok(result.warnings.some(warning => warning.code === 'scan-limit'))
  const before = opens.length
  result = f.scan({}, { maxDirectories: 2 })
  assert.equal(opens.length - before, 2); assert.equal(result.entries.length, 2); assert.ok(result.warnings.some(warning => warning.code === 'scan-limit'))
})

test('wide directories respect the entry budget and close their directory handle', (t) => {
  const f = fixture(t)
  for (let i = 0; i < 8; i++) f.put(`.claude/plugins/marketplaces/unrelated-${i}.txt`, 'fixture')
  const original = fs.opendirSync
  let reads = 0, closes = 0
  t.mock.method(fs, 'opendirSync', function (...args) {
    const handle = original.apply(this, args), read = handle.readSync.bind(handle), close = handle.closeSync.bind(handle)
    handle.readSync = () => { reads++; return read() }
    handle.closeSync = () => { closes++; return close() }
    return handle
  })
  const { entries, warnings } = f.scan({}, { maxDirectoryEntries: 3 })
  assert.equal(entries.length, 0); assert.equal(reads, 3); assert.equal(closes, 1); assert.ok(warnings.some(warning => warning.code === 'scan-limit'))
})

test('recursive discovery never follows junctions or ignored heavy directories', (t) => {
  const f = fixture(t)
  const target = join(f.root, 'linked-target'), pluginRoot = join(f.home, '.claude', 'plugins', 'marketplaces')
  f.put('mcp.json', json({ outside: local() }), target)
  f.put('.claude/plugins/marketplaces/real/mcp.json', json({ real: local() }))
  for (const name of ['node_modules', '.git', 'cache']) f.put(`.claude/plugins/marketplaces/${name}/mcp.json`, json({ ignored: local() }))
  fs.symlinkSync(target, join(pluginRoot, 'linked'), 'junction')
  fs.symlinkSync(pluginRoot, join(pluginRoot, 'cycle'), 'junction')
  const opens = countCalls(t, 'opendirSync')
  const { entries } = f.scan()
  assert.deepEqual(entries.map(entry => entry.name), ['real'])
  assert.equal(opens.length, 2)
})

test('same-size content races and non-regular config paths are rejected without mutations', (t) => {
  const f = fixture(t)
  f.put('.cursor/mcp.json', json({ changing: local() }))
  const read = fs.readSync, stat = fs.fstatSync
  let readOccurred = false
  t.mock.method(fs, 'readSync', function (...args) { const count = read.apply(this, args); readOccurred = true; return count })
  t.mock.method(fs, 'fstatSync', function (...args) { const info = stat.apply(this, args); if (readOccurred) info.mtimeMs += 1; return info })
  const { entries, warnings } = f.scan()
  assert.equal(entries.length, 0); assert.ok(warnings.some(warning => warning.code === 'changed-file'))
  const directory = join(f.home, '.mcp.json')
  fs.mkdirSync(directory)
  const opens = countCalls(t, 'openSync')
  readOccurred = false
  const second = f.scan()
  assert.ok(second.warnings.some(warning => warning.code === 'not-regular-file'))
  assert.ok(opens.every(call => call[0] !== directory), 'non-regular files must never be opened for content')
})

test('server, workspace and warning budgets stay global and optional service errors are sanitized', (t) => {
  const f = fixture(t)
  f.put('.cursor/mcp.json', json({ one: local(), two: local(), three: local() }))
  f.put('.claude.json', '{ malformed "FAKE_WARNING_SECRET"')
  const services = { workingDirectory: { defaultDirectory: f.home }, workspaceRegistry: { list: () => [{ path: f.home }, { path: join(f.root, 'other') }] }, configEditor: { entries() { throw new Error('FAKE_SERVICE_SECRET') } } }
  const { entries, warnings } = f.scan(services, { maxServers: 1, maxWorkspaceRoots: 1, maxWarnings: 2 })
  assert.equal(entries.length, 1); assert.equal(warnings.length, 2); assert.ok(!JSON.stringify(warnings).includes('FAKE_SERVICE_SECRET')); assert.ok(!JSON.stringify(warnings).includes('FAKE_WARNING_SECRET'))
  assert.ok(warnings.some(warning => warning.code === 'unavailable-service'))
})

test('DSH and Codex literal template strings do not lose existing namespaces or values', (t) => {
  const f = fixture(t)
  const native = { serverName: 'native_literal', transport: 'stdio', command: 'node', args: ['${env:LITERAL_ARG}'], env: { PROMPT_TEMPLATE: '${input:USER_TEXT}' } }
  const entry = { id: 'include:literal', options: { name: '@deepseek-ai/dsh-mcp-client', config: native }, fiber: { state: 2, effectiveConfig: native } }
  f.put('.codex/config.toml', '[mcp_servers.codex_literal]\ncommand="node"\nargs=["${input:LITERAL_ARG}"]\nenv={PROMPT_TEMPLATE="${env:LITERAL_ENV}"}\nheaders={"X-Literal"="${env:HEADER_LITERAL}"}\n')
  const { entries, warnings } = f.scan({ configEditor: { entries: () => [entry] } })
  assert.equal(entries.length, 2); assert.deepEqual(warnings, [])
  assert.equal(entries.find(value => value.source === 'DSH').env.PROMPT_TEMPLATE, '${input:USER_TEXT}')
  assert.equal(entries.find(value => value.source === 'DSH').alreadyActive, true)
  assert.deepEqual(entries.find(value => value.source === 'Codex').args, ['${input:LITERAL_ARG}'])
  assert.equal(entries.find(value => value.source === 'Codex').env.PROMPT_TEMPLATE, '${env:LITERAL_ENV}')
})

test('rc.5 native inventory reserves zero-tool, disabled and retained namespaces without reading credentials', () => {
  const disabled = { name: 'off', configured: true, status: { state: 'disabled' } }
  const pending = { name: 'zero_tools', configured: true }
  Object.defineProperty(pending, 'status', { get() { assert.fail('Namespace lookups do not require runtime diagnostics') } })
  const native = {
    list: () => [disabled, pending, { name: 'retained', configured: false, status: { state: 'failed', reason: 'cleanup' } }],
    get config() { assert.fail('Do not inspect native server configuration') },
  }
  const ctx = { get(name) { assert.equal(name, 'mcpManager'); return native } }
  assert.deepEqual([...nativeNamespaceNames(ctx)].sort(), ['off', 'retained', 'zero_tools'])
  assert.equal(nativeNamespaceNames({ get: () => undefined }).size, 0)
})

test('a failed native inventory cannot be mistaken for an empty fleet', () => {
  for (const native of [{ list() { throw new Error('FAKE_HOST_SECRET') } }, { list: () => ({}) }, { list: () => [{}] }]) {
    assert.throws(() => nativeNamespaceNames({ get: () => native }), { message: 'Host MCP namespace inventory is unavailable' })
  }
})

test('each zero scan budget is exercised independently without hiding content or directory I/O', (t) => {
  const f = fixture(t), workspace = join(f.root, 'workspace')
  f.put('.cursor/mcp.json', json({ known: local() }))
  f.put('.claude/plugins/marketplaces/mcp.json', json({ plugin: local() }))
  f.put('.mcp.json', json({ workspace: local() }), workspace)
  const services = { workingDirectory: { defaultDirectory: workspace } }
  const contentOpens = countCalls(t, 'openSync'), reads = countCalls(t, 'readSync'), directoryOpens = countCalls(t, 'opendirSync')
  for (const key of ['maxFiles', 'maxTotalBytes', 'maxServers']) {
    const beforeOpen = contentOpens.length, beforeRead = reads.length
    const { entries } = f.scan(services, { [key]: 0 })
    assert.equal(entries.length, 0, key); assert.equal(contentOpens.length - beforeOpen, 0, key); assert.equal(reads.length - beforeRead, 0, key)
  }
  for (const key of ['maxPluginFiles', 'maxDirectories', 'maxDirectoryEntries']) {
    const before = directoryOpens.length
    const { entries } = f.scan(services, { [key]: 0 })
    assert.equal(directoryOpens.length - before, 0, key); assert.ok(entries.some(entry => entry.name === 'known'), key)
  }
  let before = reads.length
  let result = f.scan(services, { maxFileBytes: 0 })
  assert.equal(result.entries.length, 0); assert.equal(reads.length - before, 0)
  result = f.scan(services, { maxWorkspaceRoots: 0 })
  assert.equal(result.entries.some(entry => entry.source === 'Workspace'), false)
  f.put('.claude.json', '{ invalid fixture')
  result = f.scan(services, { maxWarnings: 0 })
  assert.deepEqual(result.warnings, []); assert.ok(result.entries.length > 0)
  const writeFlags = fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_APPEND
  assert.ok(contentOpens.every(call => typeof call[1] === 'number' && (call[1] & writeFlags) === 0), 'all file opens must be read-only')
})

test('empty APPDATA falls back to Roaming without any real home filesystem I/O', (t) => {
  const seen = [], previous = process.env.APPDATA
  const missing = () => Object.assign(new Error('fixture missing'), { code: 'ENOENT' })
  t.mock.method(fs, 'statSync', path => { seen.push(path); throw missing() })
  t.mock.method(fs, 'lstatSync', () => { throw missing() })
  const protectedCalls = ['realpathSync', 'openSync', 'opendirSync', 'readSync'].map(name => t.mock.method(fs, name, () => { throw new Error('Unexpected real home I/O') }))
  try {
    process.env.APPDATA = ''
    discoverLocalMcp({ get: () => undefined }, { warnings: [] })
  } finally { if (previous === undefined) delete process.env.APPDATA; else process.env.APPDATA = previous }
  assert.ok(seen.some(path => /[\\/]AppData[\\/]Roaming[\\/]Code[\\/]User[\\/]mcp\.json$/.test(path)))
  assert.ok(protectedCalls.every(mock => mock.mock.callCount() === 0))
})

test('discovers Antigravity, OpenCode, GitHub Copilot, Pi and Zed configs while blocking variable expansions', (t) => {
  const f = fixture(t)
  f.put('.gemini/config/mcp_config.json', json({ agy_docs: remote() }))
  f.put('.config/opencode/opencode.jsonc', `{
    // OpenCode native schema
    "mcp": {
      "oc_local": { "type": "local", "command": ["npx", "-y", "@playwright/mcp"], "environment": { "PW_KEY": "secret" }, "enabled": true },
      "oc_remote": { "type": "remote", "url": "https://mcp.exa.ai/mcp", "headers": { "Authorization": "Bearer secret" } },
      "oc_env_ref": { "type": "local", "command": ["node"], "environment": { "KEY": "{env:SECRET_VAR}" } }
    }
  }`)
  f.put('.copilot/mcp-config.json', json({ copilot_git: local() }))
  f.put('.pi/agent/mcp.json', json({ pi_mem: local({ args: ['mem.js'] }) }))
  f.put('.config/zed/settings.json', JSON.stringify({
    context_servers: {
      zed_pg: { command: { path: 'npx', args: ['-y', '@modelcontextprotocol/server-postgres'], env: { PGPASSWORD: 'pw' } } },
      zed_ext: { source: 'extension', enabled: true },
    },
  }))
  const { entries, warnings } = f.scan({}, {}, { includeBlocked: true })
  const byName = new Map(entries.map(e => [e.name, e]))
  assert.equal(byName.get('agy_docs')?.source, 'Antigravity')
  assert.equal(byName.get('oc_local')?.command, 'npx')
  assert.deepEqual(byName.get('oc_local')?.args, ['-y', '@playwright/mcp'])
  assert.equal(byName.get('oc_local')?.env.PW_KEY, 'secret')
  assert.equal(byName.get('oc_remote')?.transport, 'streamable-http')
  assert.equal(byName.get('oc_env_ref')?.importBlock?.code, 'unsupported-auth')
  assert.equal(byName.get('copilot_git')?.source, 'GitHub Copilot')
  assert.equal(byName.get('pi_mem')?.source, 'Pi')
  assert.equal(byName.get('zed_pg')?.command, 'npx')
  assert.equal(byName.get('zed_ext')?.importBlock?.code, 'plugin-component')
  assert.ok(warnings.some(w => w.code === 'unsupported-auth' && w.source === 'OpenCode'))
  assert.ok(warnings.some(w => w.code === 'plugin-component' && w.source === 'Zed'))
})
