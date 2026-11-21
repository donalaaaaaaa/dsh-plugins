import test from 'node:test'
import assert from 'node:assert/strict'
import {
  newId, sanitizeServerName, transportOf, validateServer, normalizeStored,
  normalizeDiscovered, toMcpConfig, connectionIdentity, signatureOf, publicServer, publicDiscovered,
  redactUrl, redactError,
} from '../lib/servers.js'

const remote = (patch = {}) => ({ id: 'remote-id', serverName: 'remote', transport: 'streamable-http', url: 'https://example.test/mcp', ...patch })

test('OAuth requires a safe HTTP endpoint and cannot silently consume a manual Authorization header', () => {
  for (const url of ['http://example.test/mcp', 'http://127.attacker.test/mcp', 'http://127.0.0.2/mcp', 'https://name:password@example.test/mcp', 'https://example.test/mcp#token=value']) {
    assert.equal(validateServer(remote({ authMode: 'oauth', url })).errorCode, 'invalid_url')
  }
  assert.equal(validateServer(remote({ authMode: 'oauth', headers: { AuThoRizAtIoN: 'sample' } })).errorCode, 'oauth_header_conflict')
  assert.equal(validateServer({ serverName: 'local', command: 'node', authMode: 'oauth' }).errorCode, 'invalid_auth_mode')
  for (const url of ['http://127.0.0.1:9080/mcp', 'http://[::1]/mcp', 'https://example.test/mcp']) {
    const result = validateServer(remote({ authMode: 'oauth', url, oauthClientId: 'desktop', headers: { 'X-Mode': 'test' } }))
    assert.equal(result.value.authMode, 'oauth')
    assert.equal(publicServer(result.value).oauthClientId, 'desktop')
  }
})
const local = (patch = {}) => ({ id: 'local-id', serverName: 'local', transport: 'stdio', command: 'node', args: ['-y', '@scope/package', 'C:\\work space'], ...patch })
const checked = (raw) => {
  const result = validateServer(raw)
  assert.equal(result.error, undefined, result.error)
  return result.value
}

test('manual namespaces match host contract and are never silently renamed', () => {
  for (const name of ['x', '123', '_private', '-local', 'x'.repeat(32)]) assert.equal(checked(remote({ serverName: name })).serverName, name)
  for (const name of ['', 'a b', 'x'.repeat(33), '你好', '../foo']) assert.equal(validateServer(remote({ serverName: name })).errorCode, 'invalid_name')
  assert.equal(validateServer(remote({ serverName: null, label: 'fallback' })).errorCode, 'invalid_name')
  assert.equal(validateServer(remote({ name: {} })).errorCode, 'invalid_field')
  assert.equal(validateServer(remote(), new Set(['remote'])).errorCode, 'duplicate_name')
  const used = new Set(['remote'])
  assert.equal(normalizeStored(remote(), used), null)
  assert.deepEqual([...used], ['remote'])
})

test('discovery alone generates deterministic available namespaces beyond 99 collisions', () => {
  const used = new Set(['a', ...Array.from({ length: 110 }, (_, i) => `a_${i + 2}`)])
  assert.equal(sanitizeServerName('a', used), 'a_112')
  assert.equal(sanitizeServerName('你好 !', new Set()), 'server')
  const name = sanitizeServerName('a'.repeat(40), new Set(['a'.repeat(32)]))
  assert.equal(name.length, 32)
  assert.match(name, /_2$/)
})

test('transport inference never converts explicit unsupported protocols into HTTP', () => {
  for (const type of ['sse', 'websocket', 'grpc', '', null, 7]) {
    assert.equal(transportOf({ type, url: 'https://example.test/mcp' }), '')
    assert.equal(validateServer(remote({ type })).errorCode, 'unsupported_transport')
    assert.equal(normalizeDiscovered('Test', '/config', 'name', { type, url: 'https://example.test/mcp' }), null)
  }
  assert.equal(transportOf({ command: 'node' }), 'stdio')
  assert.equal(transportOf({ url: 'https://example.test/mcp' }), 'streamable-http')
  assert.equal(transportOf({ command: 'node', url: 'https://example.test/mcp' }), '')
  assert.equal(transportOf({ transport: 'http', type: 'remote', url: 'https://example.test/mcp' }), 'streamable-http')
  assert.equal(transportOf({ transport: 'stdio', type: 'http', command: 'node' }), '')
})

test('HTTP endpoints reject malformed URL syntax, non-HTTP protocols and unsafe controls', () => {
  for (const url of ['', 'ftp://example.test', 'wss://example.test', '/mcp', 'http:example.test', 'https://', 'https://example.test:99999', 'https://exa mple.test', 'https://example.test/\nfoo', 'https://example.test\\mcp']) {
    assert.equal(validateServer(remote({ url })).errorCode, 'invalid_url', url)
  }
  assert.equal(checked(remote({ url: ' http://[::1]:8000/mcp?a=1 ' })).url, 'http://[::1]:8000/mcp?a=1')
  assert.equal(validateServer(remote({ url: 1 })).errorCode, 'invalid_url')
})

test('type validation preserves valid empty strings but refuses coercion and filtering', () => {
  assert.deepEqual(checked(local({ args: ['', '--flag', 'hello world', '你好'] })).args, ['', '--flag', 'hello world', '你好'])
  for (const args of [null, 'a b', [1], ['good', {}], ['bad\0arg']]) assert.equal(validateServer(local({ args })).errorCode, 'invalid_args')
  for (const env of [null, [], 42, { GOOD: 'yes', BAD: 42 }, { EMPTY: null }, { 'BAD=NAME': 'x' }, { 'BAD\nNAME': 'x' }, { KEY: 'bad\0value' }, { KEY: 'bad\nvalue' }]) {
    assert.equal(validateServer(local({ env })).errorCode, 'invalid_env')
  }
  for (const command of ['', 42, 'node\0evil', 'node\nnext']) assert.equal(validateServer(local({ command })).errorCode, 'invalid_command')
  assert.equal(validateServer(local({ enabled: 'false' })).errorCode, 'invalid_enabled')
  assert.equal(validateServer(local({ kind: 'remote' })).errorCode, 'invalid_kind')
  assert.equal(validateServer(local({ cwd: {} })).errorCode, 'invalid_cwd')
  assert.equal(validateServer(local({ label: {} })).errorCode, 'invalid_field')
  assert.equal(validateServer([]).errorCode, 'invalid_server')
})

test('environment name uniqueness follows the operating system without changing values', () => {
  const result = validateServer(local({ env: { PATH: '/one', Path: '/two' } }))
  if (process.platform === 'win32') assert.equal(result.errorCode, 'invalid_env')
  else assert.deepEqual(result.value.env, { PATH: '/one', Path: '/two' })
})

test('final control characters cannot pass a dollar-anchored namespace or header regex', () => {
  assert.equal(validateServer(remote({ serverName: 'remote\n' })).errorCode, 'invalid_name')
  assert.equal(validateServer(remote({ headers: { 'X-Test\n': 'value' } })).errorCode, 'invalid_headers')
  assert.equal(validateServer(remote({ transport: 'http\n' })).errorCode, 'unsupported_transport')
})

test('headers validate names, case-insensitive uniqueness and Fetch ByteString values', () => {
  for (const headers of [null, [], { Authorization: 123 }, { 'Bad Name': 'x' }, { '': 'x' }, { Authorization: 'x', authorization: 'y' }, { Accept: 'x\r\nInjected: y' }, { Accept: 'x\0' }, { Accept: '你好' }]) {
    assert.equal(validateServer(remote({ headers })).errorCode, 'invalid_headers')
  }
  assert.deepEqual(checked(remote({ headers: { Accept: 'application/json', 'X-Tab': 'one\ttwo', Empty: '' } })).headers, { Accept: 'application/json', 'X-Tab': 'one\ttwo', Empty: '' })
})

test('own prototype-shaped record keys are copied without prototype pollution', () => {
  const env = JSON.parse('{"__proto__":"literal","constructor":"safe","KEY":""}')
  const result = checked(local({ env }))
  assert.equal(Object.getPrototypeOf(result.env), Object.prototype)
  assert.equal(Object.hasOwn(result.env, '__proto__'), true)
  assert.equal(result.env.__proto__, 'literal')
  assert.equal({}.polluted, undefined)
  env.KEY = 'changed'
  assert.equal(result.env.KEY, '')
})

test('discovered configurations use the same validation and retain only supported values', () => {
  const entry = normalizeDiscovered('Test', '/config', 'with.dots', { command: 'node', args: [''], env: { TOKEN: '${env:TOKEN}' }, workingDirectory: '/work', enabled: false })
  assert.equal(entry.name, 'with.dots')
  assert.equal(entry.cwd, '/work')
  assert.equal(entry.disabled, true)
  assert.deepEqual(entry.env, { TOKEN: '${env:TOKEN}' })
  assert.equal(normalizeDiscovered('Test', '/config', 'name', { command: 'node', args: ['valid', 9] }), null)
  assert.equal(normalizeDiscovered('Test', '/config', 'name', { command: 'node', env: { KEY: {} } }), null)
  assert.equal(normalizeDiscovered('Test', '/config', 'name', []), null)
})

test('managed MCP child config requires initial startup success and isolates transport fields', () => {
  const http = toMcpConfig(checked(remote({ headers: { Authorization: 'Bearer secret' } })))
  assert.equal(http.failOnStartupError, true)
  assert.equal(Object.hasOwn(http, 'command'), false)
  const stdio = toMcpConfig(checked(local({ env: { TOKEN: 'secret' } })))
  assert.equal(stdio.failOnStartupError, true)
  assert.equal(Object.hasOwn(stdio, 'url'), false)
  assert.equal(stdio.env.TOKEN, 'secret')
})

test('connection signatures ignore dictionary insertion order but retain values and cwd', () => {
  assert.equal(signatureOf(checked(local({ env: { A: '1', B: '2' } }))), signatureOf(checked(local({ env: { B: '2', A: '1' } }))))
  assert.notEqual(signatureOf(checked(local({ cwd: '/one' }))), signatureOf(checked(local({ cwd: '/two' }))))
})

test('activation and raw tool policies survive validation, discovery, and public views', () => {
  const legacy = checked(remote())
  assert.equal(legacy.activationMode, 'always')
  assert.equal(Object.hasOwn(legacy, 'enabledTools'), false)
  assert.deepEqual(legacy.disabledTools, [])
  for (const field of ['enabledTools', 'disabledTools']) {
    for (const value of [null, 'read', [1], [''], ['cmd\n'], Array(1)]) {
      assert.equal(validateServer(remote({ [field]: value })).field, field)
    }
  }
  assert.equal(validateServer(remote({ activationMode: null })).errorCode, 'invalid_activation_mode')
  const policy = { activationMode: 'on_demand', enabledTools: [], disabledTools: ['unsafe.method'] }
  const server = checked(remote(policy))
  const discovered = normalizeDiscovered('Test', '/config', 'remote', remote(policy))
  for (const entry of [server, discovered, publicServer(server), publicDiscovered(discovered, false)]) {
    assert.equal(entry.activationMode, 'on_demand')
    assert.deepEqual(entry.enabledTools, [])
    assert.deepEqual(entry.disabledTools, ['unsafe.method'])
    assert.notEqual(entry.disabledTools, policy.disabledTools)
  }
  assert.notEqual(connectionIdentity(legacy), connectionIdentity(server))
  assert.notEqual(signatureOf(legacy), signatureOf(server))
  const ordered = checked(remote({ enabledTools: ['a.b', 'a_b'], disabledTools: ['test'] }))
  const reversed = checked(remote({ enabledTools: ['a_b', 'a.b', 'a.b'], disabledTools: ['test'] }))
  assert.equal(signatureOf(ordered), signatureOf(reversed))
  assert.equal(connectionIdentity(ordered), connectionIdentity(reversed))
  assert.deepEqual(ordered.enabledTools, ['a.b', 'a_b'])
  assert.equal(Object.hasOwn(toMcpConfig(server), 'enabledTools'), false)
})

test('identity and restart signatures use the active transport and case-insensitive HTTP header names', () => {
  const http = checked(remote({ headers: { 'X-Mode': 'test', Authorization: 'value' } }))
  const equivalent = checked(remote({ command: 'unused', env: { UNUSED: '1' }, headers: { authorization: 'value', 'x-mode': 'test' } }))
  assert.equal(connectionIdentity(http), connectionIdentity(equivalent))
  assert.equal(signatureOf(http), signatureOf(equivalent))
  assert.deepEqual(toMcpConfig(http).headers, { 'X-Mode': 'test', Authorization: 'value' })
  assert.notEqual(connectionIdentity(http), connectionIdentity(checked(remote({ headers: { 'X-Mode': 'prod', Authorization: 'value' } }))))

  const stdio = checked(local())
  const other = checked(local({ serverName: 'another', enabled: false, url: 'https://unused.test', headers: { Ignored: 'yes' } }))
  assert.equal(connectionIdentity(stdio), connectionIdentity(other))
  assert.notEqual(signatureOf(stdio), signatureOf(other))
  assert.equal(signatureOf(stdio), signatureOf({ ...other, serverName: stdio.serverName, enabled: stdio.enabled }))
  assert.notEqual(connectionIdentity(stdio), connectionIdentity({ ...stdio, args: stdio.args.slice().reverse() }))
})

test('public snapshots expose key names, never record values or credential-shaped args/URLs', () => {
  const server = checked(local({
    url: 'https://alice:password@example.test/mcp?token=query-secret&page=2',
    args: ['-y', '@scope/package', '--token', 'arg-secret', '--password=pass-secret', 'postgres://dbuser:dbpass@db.test/db', '--port', '8000', 'API_KEY=assigned-secret'],
    env: { PRIVATE_TOKEN: 'private-secret', NODE_ENV: 'production' },
    headers: { Authorization: 'Bearer header-secret' },
  }))
  const value = publicServer(server, { status: 'ready', tools: [], error: 'failed using private-secret and header-secret', env: { TOKEN: 'leak' }, headers: { X: 'leak' } })
  const json = JSON.stringify(value)
  for (const secret of ['alice', 'password@', 'query-secret', 'arg-secret', 'pass-secret', 'dbuser', 'dbpass', 'assigned-secret', 'private-secret', 'header-secret']) assert.equal(json.includes(secret), false, secret)
  assert.equal(Object.hasOwn(value, 'env'), false)
  assert.equal(Object.hasOwn(value, 'headers'), false)
  assert.deepEqual(value.envKeys, ['PRIVATE_TOKEN', 'NODE_ENV'])
  assert.deepEqual(value.headerKeys, ['Authorization'])
  assert.deepEqual(value.redactedFields, ['url', 'args'])
  assert.equal(value.args[0], '-y')
  assert.equal(value.args[1], '@scope/package')
  assert.equal(value.args[7], '8000')
  assert.match(value.url, /page=2/)
  assert.equal(server.args[3], 'arg-secret')
})

test('ordinary URLs, packages, file paths and flags are not obscured', () => {
  const url = 'https://example.test/mcp?path=%2Fwork%20space&page=2&mode=fast'
  assert.equal(redactUrl(url), url)
  const server = checked(local({ url, env: { TOKEN: 'x', NODE_ENV: 'production' }, args: ['example', '--max-tokens', '8000', 'C:\\work space', '@scope/package', 'production'] }))
  const value = publicServer(server)
  assert.equal(value.url, url)
  assert.deepEqual(value.args, server.args)
  assert.deepEqual(value.redactedFields, [])
})

test('inline command flags, URL credentials and sensitive headers are redacted explicitly', () => {
  const server = checked(local({ command: 'shell --password=command-secret', args: ['-c', 'run --api-key inline-secret --port 8000', '-H', 'Authorization: Bearer header-secret', '-H', 'Accept: application/json'] }))
  const value = publicServer(server)
  assert.deepEqual(value.redactedFields, ['command', 'args'])
  assert.equal(JSON.stringify(value).includes('command-secret'), false)
  assert.equal(JSON.stringify(value).includes('inline-secret'), false)
  assert.equal(JSON.stringify(value).includes('header-secret'), false)
  assert.match(value.args[1], /--port 8000/)
  assert.equal(value.args[5], 'Accept: application/json')
})

test('explicit credential values beginning with hyphens are not mistaken for safe option names', () => {
  const server = checked(local({ args: ['--token', '-arg-private', '--port', '8000', '-c', 'run --password -inline-private --path /work'] }))
  const value = publicServer(server)
  assert.equal(JSON.stringify(value).includes('-arg-private'), false)
  assert.equal(JSON.stringify(value).includes('-inline-private'), false)
  assert.equal(value.args[2], '--port')
  assert.equal(value.args[3], '8000')
  assert.match(value.args[5], /--path \/work/)
})

test('public discovery is redacted independently and keeps import identity stable', () => {
  const entry = normalizeDiscovered('Test', '/config', 'remote', { url: 'https://example.test?api_key=secret', headers: { Authorization: 'Bearer secret' } })
  const value = publicDiscovered(entry, false)
  assert.equal(value.key, entry.key)
  assert.deepEqual(value.redactedFields, ['url'])
  assert.equal(JSON.stringify(value).includes('Bearer secret'), false)
  assert.equal(Object.hasOwn(value, 'headers'), false)
})

test('error causes are useful but credential-bearing text is sanitized', () => {
  const server = checked(remote({ url: 'https://example.test?token=url-secret', headers: { Authorization: 'Bearer header-secret' } }))
  const error = new Error('Startup failed', { cause: new Error('URL https://example.test?token=url-secret rejected header-secret') })
  const message = redactError(error, [server])
  assert.match(message, /Startup failed/)
  assert.equal(message.includes('url-secret'), false)
  assert.equal(message.includes('header-secret'), false)
})

test('redacted labels are marked for safe editing and private error records never leak', () => {
  const server = checked(local({ label: 'Credential label-private', env: { TOKEN: 'label-private', NODE_ENV: 'production' }, headers: { 'X-Custom': 'custom-private' } }))
  const value = publicServer(server, { error: 'Rejected custom-private' })
  assert.equal(value.label.includes('label-private'), false)
  assert.deepEqual(value.redactedFields, ['label'])
  assert.equal(value.error.includes('custom-private'), false)
  assert.deepEqual(value.args, server.args)
})

test('legal JSON strings with unpaired surrogates can be listed and redacted in errors', () => {
  const token = 'private\ud800value'
  const server = checked(local({ label: token, env: { TOKEN: token } }))
  assert.equal(publicServer(server).label, '[redacted]')
  assert.equal(redactError(new Error('failed with ' + token), server), 'failed with [redacted]')
})

test('snapshots read each credential once and skip credential extraction for empty diagnostics', () => {
  const server = checked(local({ args: Array.from({ length: 100 }, (_, i) => 'plain-' + i) }))
  let reads = 0
  Object.defineProperty(server.env, 'TOKEN', { enumerable: true, get() { reads++; return 'fixture-value' } })
  assert.equal(publicServer(server, { error: 'failed fixture-value' }).error, 'failed [redacted]')
  assert.equal(reads, 1)
  reads = 0
  assert.deepEqual(publicDiscovered(server, false).args, server.args)
  assert.equal(reads, 1)
  reads = 0
  assert.equal(redactError('', [server]), '')
  assert.equal(reads, 0)
})

test('URL fragment credentials are hidden when a diagnostic echoes only their value', () => {
  const server = checked(remote({ url: 'https://example.test/#mode=test&access_token=private%20fragment' }))
  const snapshot = publicServer(server, { error: 'Rejected private fragment' })
  assert.equal(snapshot.error, 'Rejected [redacted]')
  assert.equal(redactError('Rejected private%20fragment', server), 'Rejected [redacted]')
  assert.match(snapshot.url, /mode=test/)
})

test('public tool policies shield matching credential values and mark their originals for safe editing', () => {
  const raw = remote({ enabledTools: ['inspect', 'private-read'], disabledTools: ['private-write'], headers: { Custom: 'private-read' }, env: { TOKEN: 'private-write' } })
  const stored = checked(raw)
  const discovered = normalizeDiscovered('Test', '/config', 'remote', raw)
  for (const row of [publicServer(stored), publicDiscovered(discovered, false)]) {
    assert.deepEqual(row.enabledTools, ['inspect', '[redacted]'])
    assert.deepEqual(row.disabledTools, ['[redacted]'])
    assert.deepEqual(row.redactedFields, ['enabledTools', 'disabledTools'])
    assert.equal(JSON.stringify(row).includes('private-'), false)
  }
  assert.deepEqual(stored.enabledTools, raw.enabledTools)
  assert.deepEqual(discovered.disabledTools, raw.disabledTools)
})

test('new ids are unique across a burst of additions', () => {
  const ids = Array.from({ length: 500 }, () => newId())
  assert.equal(new Set(ids).size, ids.length)
})
