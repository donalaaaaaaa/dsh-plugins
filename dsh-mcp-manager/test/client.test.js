import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const exportMarker = "return {inject:['slots','locale'],apply:apply}"
assert.equal(source.split(exportMarker).length, 2, 'test seam must match the real factory exactly once')
const fixtureSource = source.replace(exportMarker, 'return {Panel,apply,CSS,helpers:{request,parseHeaders,parseEnv,parseArgs,tokenHeaders},zh,en}')
const plain = value => JSON.parse(JSON.stringify(value))
const goodSnapshot = (servers = [], extra = {}) => ({ ok: true, servers, discovered: [], sources: [], scanWarnings: [], mcpClient: true, capabilities: { canPersist: true, canConnect: true }, ...extra })
const server = (extra = {}) => ({ id: 'saved-id', serverName: 'saved', label: 'Saved MCP', enabled: true, transport: 'stdio', command: 'node', args: ['server.js'], cwd: '', envKeys: ['SECRET'], headerKeys: [], redactedFields: [], tools: ['mcp__saved__read'], status: 'tools_registered', ...extra })
function response(value, status = 200) { return { ok: status < 400, status, json: async () => value } }
function nodes(tree, predicate) {
  const result = []
  function walk(value) {
    if (!value || typeof value !== 'object') return
    if (predicate(value)) result.push(value)
    for (const child of value.children || []) walk(child)
  }
  walk(tree)
  return result
}
function text(tree) { return !tree || typeof tree !== 'object' ? String(tree ?? '') : (tree.children || []).map(text).join(' ') }
function one(tree, predicate) { const found = nodes(tree, predicate); assert.equal(found.length, 1, 'expected one matching node'); return found[0] }
function button(tree, label) { return one(tree, node => node.type === 'button' && text(node) === label) }
function field(tree, key) { return one(tree, node => node.type === 'label' && node.props.className === 'mcp-field' && String(node.children[0]).split(' ')[0] === key) }
function change(tree, key, value) { const control = one(field(tree, key), node => node.type === 'input' || node.type === 'textarea'); control.props.onChange({ target: { value } }) }
function harness(snapshot = goodSnapshot(), options = {}) {
  let cursor = 0, module, tree
  const state = [], pendingEffects = [], requests = [], intervals = new Map(), timers = new Map(), listeners = new Map()
  let nextTimer = 1
  const React = {
    createElement(type, props, ...children) { return { type, props: props || {}, children: children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false) } },
    useState(initial) {
      const index = cursor++
      if (!state[index]) state[index] = { kind: 'state', value: typeof initial === 'function' ? initial() : initial }
      return [state[index].value, value => { state[index].value = typeof value === 'function' ? value(state[index].value) : value }]
    },
    useRef(initial) { const index = cursor++; if (!state[index]) state[index] = { kind: 'ref', value: { current: initial } }; return state[index].value },
    useEffect(effect, deps) {
      const index = cursor++, previous = state[index]
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) pendingEffects.push(() => { previous?.cleanup?.(); state[index] = { kind: 'effect', deps, cleanup: effect() } })
    },
  }
  const document = {
    visibilityState: 'visible', activeElement: null, querySelectorAll: () => [],
    addEventListener(type, handler) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(handler) },
    removeEventListener(type, handler) { listeners.get(type)?.delete(handler) },
  }
  const context = vm.createContext({
    window: { __ModuleLoader__: { load(value) { module = value } }, confirm: options.confirm || (() => true) },
    document, URL, TextEncoder, AbortController, DOMException,
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id }, clearTimeout(id) { timers.delete(id) },
    setInterval(fn) { const id = nextTimer++; intervals.set(id, fn); return id }, clearInterval(id) { intervals.delete(id) },
    fetch(path, init) {
      const request = { path, init, body: init.body ? JSON.parse(init.body) : null }; requests.push(request)
      return options.fetch ? options.fetch(request) : Promise.resolve(response(snapshot))
    },
  })
  vm.runInContext(fixtureSource, context, { filename: 'client.js' })
  const exported = module.factory(name => { assert.equal(name, 'react'); return React })
  function render() { cursor = 0; tree = exported.Panel({ t: key => key }); while (pendingEffects.length) pendingEffects.shift()(); return tree }
  async function flush() { await new Promise(resolve => setImmediate(resolve)); return render() }
  render()
  return { exported, requests, timers, intervals, state, render, flush, get tree() { return tree }, dispose() { for (const item of state) item?.cleanup?.() } }
}

test('argument input preserves spaces, Windows backslashes and empty JSON arguments', async () => {
  const h = harness(); await h.flush()
  assert.deepEqual(plain(h.exported.helpers.parseArgs('["-y","C:\\\\Program Files\\\\MCP\\\\server.js", ""]')), ['-y', 'C:\\Program Files\\MCP\\server.js', ''])
  assert.deepEqual(plain(h.exported.helpers.parseArgs('-y\nC:\\Program Files\\MCP\\server.js')), ['-y', 'C:\\Program Files\\MCP\\server.js'])
  assert.deepEqual(plain(h.exported.helpers.parseArgs('')), [])
  for (const value of ['[1]', '[null]', '["unterminated]', '[[]]', 'a\0b']) assert.throws(() => h.exported.helpers.parseArgs(value), /argsError/)
  h.dispose()
})
test('environment values preserve whitespace and equals signs and reject invalid or duplicate keys', async () => {
  const h = harness(); await h.flush()
  const env = h.exported.helpers.parseEnv('TOKEN=  a=b  \nEMPTY=')
  assert.equal(Object.getPrototypeOf(env), null)
  assert.deepEqual(plain(env), { TOKEN: '  a=b  ', EMPTY: '' })
  assert.deepEqual(plain(h.exported.helpers.parseEnv('1TOKEN=a\nA.B=value')), { '1TOKEN': 'a', 'A.B': 'value' })
  for (const value of ['TOKEN=a\nTOKEN=b', 'BAD KEY=a', 'TOKEN', 'KEY=a\0b', 'KEY=a\tb']) assert.throws(() => h.exported.helpers.parseEnv(value), /envError/)
  h.dispose()
})
test('header validation is case-insensitive and token assignment never overwrites an explicit key', async () => {
  const h = harness(); await h.flush()
  assert.deepEqual(plain(h.exported.helpers.parseHeaders('X-Mode: a:b\nAuthorization: Bearer test')), { 'X-Mode': 'a:b', Authorization: 'Bearer test' })
  for (const value of ['Bad Header: a', 'X-Key: a\nx-key: b', 'X-Key: a\0b']) assert.throws(() => h.exported.helpers.parseHeaders(value), /headerError/)
  assert.throws(() => h.exported.helpers.tokenHeaders({ authorization: 'kept' }, 'Authorization', 'new'), /tokenConflict/)
  assert.deepEqual(plain(h.exported.helpers.tokenHeaders({}, 'Authorization', 'test')), { Authorization: 'Bearer test' })
  h.dispose()
})
test('requests enforce body size and map backend error codes without trusting success-shaped invalid snapshots', async () => {
  const h = harness(goodSnapshot(), { fetch: request => Promise.resolve(request.body ? response({ ok: false, errorCode: 'duplicate_name', error: 'backend duplicate' }, 400) : response(goodSnapshot())) }); await h.flush()
  const before = h.requests.length
  await assert.rejects(h.exported.helpers.request('dsh-mcp-manager/action', { action: 'add', value: 'x'.repeat(65536) }), error => error.localKey === 'tooLarge')
  assert.equal(h.requests.length, before)
  await assert.rejects(h.exported.helpers.request('dsh-mcp-manager/action', { action: 'add' }), error => error.localKey === 'duplicate')
  h.dispose()
  const invalid = harness(goodSnapshot(), { fetch: () => Promise.resolve(response({ ok: true })) }); await invalid.flush()
  assert.match(text(invalid.tree), /invalidSnapshot/)
  invalid.dispose()
})
test('request timeout aborts fetch and distinguishes uncertain mutation results', async () => {
  const h = harness(); await h.flush(); h.dispose()
  const waiting = harness(goodSnapshot(), { fetch: request => new Promise((_resolve, reject) => request.init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })) })
  waiting.dispose()
  const promise = waiting.exported.helpers.request('dsh-mcp-manager/action', { action: 'add' })
  const timer = Array.from(waiting.timers.values()).find(value => value.ms === 90000)
  assert.ok(timer); timer.fn()
  await assert.rejects(promise, error => error.localKey === 'actionTimeout')
})
test('configured is the default view and unmatched search has an explicit empty state', async () => {
  const h = harness(goodSnapshot([server()])); await h.flush()
  assert.equal(button(h.tree, 'connectedTab 1').props['aria-selected'], true)
  assert.match(text(h.tree), /Saved MCP/)
  one(h.tree, node => node.type === 'input' && node.props.type === 'search').props.onChange({ target: { value: 'not-present' } }); h.render()
  assert.match(text(h.tree), /noResults/)
  assert.equal(nodes(h.tree, node => node.type === 'article').length, 0)
  h.dispose()
})
test('custom local configuration exposes cwd and does not offer an ignored generic token', async () => {
  const h = harness(); await h.flush()
  button(h.tree, 'addShort +').props.onClick(); h.render()
  button(h.tree, 'customLocal chooseLocalHint').props.onClick(); h.render()
  assert.equal(nodes(h.tree, node => node.type === 'input' && node.props.type === 'password').length, 0)
  change(h.tree, 'name', 'local_path'); change(h.tree, 'command', 'node'); change(h.tree, 'args', '["C:\\\\Program Files\\\\MCP\\\\server.js"]'); change(h.tree, 'cwd', 'C:\\My Project'); change(h.tree, 'env', 'VALUE= keep=spaces '); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  const action = h.requests.find(request => request.body?.action === 'add')
  assert.deepEqual(action.body.args, ['C:\\Program Files\\MCP\\server.js']); assert.equal(action.body.cwd, 'C:\\My Project'); assert.equal(action.body.env.VALUE, ' keep=spaces ')
  assert.equal(action.path, 'dsh-mcp-manager/action')
  h.dispose()
})
test('editing keeps hidden connection arguments and saved environment secrets by omission', async () => {
  const h = harness(goodSnapshot([server({ args: ['••••'], redactedFields: ['args'] })])); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  assert.equal(one(field(h.tree, 'args'), node => node.type === 'textarea').props.disabled, true)
  assert.equal(nodes(h.tree, node => node.type === 'label' && node.children[0] === 'env (optional)').length, 0)
  change(h.tree, 'label', 'New label'); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  const action = h.requests.find(request => request.body?.action === 'update')
  assert.equal(action.body.id, 'saved-id'); assert.equal(action.body.patch.label, 'New label')
  for (const key of ['args', 'env', 'headers', 'enabled']) assert.equal(Object.hasOwn(action.body.patch, key), false, key + ' must not be overwritten')
  h.dispose()
})
test('saved secrets can only be replaced explicitly and clearing them requires confirmation', async () => {
  let confirmed = 0
  const h = harness(goodSnapshot([server()]), { confirm() { confirmed++; return false } }); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  one(h.tree, node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.equal(confirmed, 1); assert.equal(h.requests.filter(request => request.body?.action === 'update').length, 0)
  change(h.tree, 'env', 'SECRET=replacement'); h.render(); one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(request => request.body?.action === 'update').body.patch.env, { SECRET: 'replacement' })
  h.dispose()
})
test('successful background refresh cannot erase an action failure', async () => {
  const snapshot = goodSnapshot([server()])
  const h = harness(snapshot, { fetch: request => Promise.resolve(request.body ? response({ ok: false, errorCode: 'invalid_command', error: 'bad command' }, 400) : response(snapshot)) }); await h.flush()
  button(h.tree, 'disable').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); await h.flush()
  assert.match(text(h.tree), /commandError/)
  for (const poll of h.intervals.values()) poll(); await h.flush()
  assert.match(text(h.tree), /commandError/)
  h.dispose()
})
test('read-only profiles disable mutations but still expose scan and refresh', async () => {
  const h = harness(goodSnapshot([server()], { capabilities: { canPersist: false, canConnect: true } })); await h.flush()
  assert.match(text(h.tree), /persistenceUnavailable/)
  for (const label of ['edit', 'disable', 'remove', 'addShort +']) assert.equal(button(h.tree, label).props.disabled, true)
  assert.equal(button(h.tree, 'scan').props.disabled, false)
  h.dispose()
})
test('remove uses a named modal and tabs have accessible relationships', async () => {
  const h = harness(goodSnapshot([server()])); await h.flush()
  const tab = button(h.tree, 'connectedTab 1')
  assert.equal(tab.props['aria-controls'], 'mcp-panel-connected')
  button(h.tree, 'remove').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  const dialog = one(h.tree, node => node.props.role === 'dialog')
  assert.equal(dialog.props['aria-labelledby'], 'mcp-dialog-title'); assert.equal(dialog.props['aria-modal'], 'true')
  assert.match(text(dialog), /removeHint/)
  assert.equal(h.requests.filter(request => request.body).length, 0, 'opening a remove dialog cannot mutate configuration')
  h.dispose()
})
test('discovery renders disabled provenance and scan warnings rather than an unexplained import control', async () => {
  const h = harness(goodSnapshot([], { scannedAt: 1700000000000, discovered: [{ key: 'source:key', name: 'Disabled local', command: 'node', args: [], transport: 'stdio', source: 'Fixture', sourcePath: 'fixture.json', disabled: true }], scanWarnings: [{ source: 'Fixture', sourcePath: 'fixture.json', code: 'unsupported_transport', message: 'Unsupported transport' }] })); await h.flush()
  button(h.tree, 'publicTab').props.onClick(); h.render()
  assert.match(text(h.tree), /originalDisabled/); assert.match(text(h.tree), /Unsupported transport/)
  assert.equal(nodes(h.tree, node => node.type === 'button' && node.props['aria-label'] === 'import Disabled local').length, 0)
  h.dispose()
})

test('editing a redacted label preserves it unless replacement is explicitly selected', async () => {
  const h = harness(goodSnapshot([server({ label: '[redacted]', redactedFields: ['label'] })])); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  const label = one(field(h.tree, 'label'), node => node.type === 'input')
  assert.equal(label.props.value, ''); assert.equal(label.props.disabled, true)
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  const action = h.requests.find(request => request.body?.action === 'update')
  assert.equal(Object.hasOwn(action.body.patch, 'label'), false)
  h.dispose()
})

test('configuration and cleanup diagnostics are visible without exposing raw invalid config errors', async () => {
  const h = harness(goodSnapshot([], { configurationErrors: [{ index: 2, field: 'url', errorCode: 'invalid_url', error: 'FAKE_RAW_CONFIG_SECRET' }], lifecycleErrors: [{ id: 'removed', serverName: 'removed_server', error: 'Previous process shutdown could not be confirmed' }], capabilities: { canPersist: false, canConnect: true } })); await h.flush()
  assert.match(text(h.tree), /configurationIssues/); assert.match(text(h.tree), /#3 url: urlError/); assert.ok(!text(h.tree).includes('FAKE_RAW_CONFIG_SECRET'))
  assert.match(text(h.tree), /lifecycleIssues/); assert.match(text(h.tree), /Previous process shutdown could not be confirmed/)
  h.dispose()
})
