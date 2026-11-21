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
    window: { __ModuleLoader__: { load(value) { module = value } }, confirm: options.confirm || (() => true), open: options.open },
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
test('polls validate their last snapshot, preserve it on 304 and refresh unconditionally after writes', async () => {
  let tag = '"first"', current = goodSnapshot([server()])
  let parsed304 = false
  const h = harness(current, { fetch: async req => {
    if (req.body) {
      current = goodSnapshot([server({ enabled: false, status: 'disabled' })])
      tag = '"second"'
      return response({ ...current, persisted: true })
    }
    if (req.init.headers?.['If-None-Match'] === tag) {
      return { status: 304, ok: false, json() { parsed304 = true; throw new Error('unexpected body read') } }
    }
    return { ...response(current), headers: new Headers({ ETag: tag }) }
  } })
  await h.flush()
  const poll = [...h.intervals.values()][0]
  poll(); await h.flush()
  assert.equal(h.requests.at(-1).init.headers?.['If-None-Match'], '"first"')
  assert.equal(parsed304, false)
  assert.match(text(h.tree), /Saved MCP/)
  assert.doesNotMatch(text(h.tree), /HTTP 304/)
  tag = '"updated"'
  current = goodSnapshot([server({ label: 'Changed label' })])
  poll(); await h.flush()
  assert.match(text(h.tree), /Changed label/)
  button(h.tree, 'disable').props.onClick({ currentTarget: { closest: () => ({ open: true }) } })
  await h.flush()
  assert.equal(h.requests.filter(req => req.body).length, 1)
  assert.equal(h.requests.at(-1).init.headers?.['If-None-Match'], undefined)
  poll(); await h.flush()
  assert.equal(h.requests.at(-1).init.headers?.['If-None-Match'], '"second"')
  h.dispose()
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

test('scanned Codex plugin servers are grouped by package and show redacted version changes in preview', async () => {
  const group = { pluginId:'notes@fixture', pluginVersion:'2.0.0', source:'Codex plugin', transport:'stdio', command:'node', args:[] }
  const update = { previousVersion:'1.0.0', currentVersion:'2.0.0', changes:[{ field:'args', previous:['old.js'], current:['new.js'] }] }
  const rows = [{...group,key:'one',name:'Note reader',imported:true,pluginUpdate:update},{...group,key:'two',name:'Note indexer'}]
  const snap = goodSnapshot([], {scannedAt:1, discovered:rows})
  const h = harness(snap, { fetch:req => Promise.resolve(response(req.body?.action==='preview_import' ? {
    ...snap, previewRevision:'fixture', preview:[{ ...rows[0], status:'duplicate', reasonCode:'already_imported' }],
  } : snap)) })
  await h.flush(); button(h.tree,'publicTab').props.onClick(); h.render()
  assert.equal(nodes(h.tree,n=>n.type==='h3'&&text(n).includes('notes@fixture')).length,1)
  one(h.tree,n=>n.props['aria-label']==='previewImport Note reader').props.onClick()
  await h.flush()
  const dialog = one(h.tree,n=>n.props.role==='dialog')
  for (const value of ['1.0.0','2.0.0','old.js','new.js']) assert.ok(text(dialog).includes(value))
  h.dispose()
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

test('host reconnect and credential states show their diagnostics and count outstanding credentials', async () => {
  const h = harness(goodSnapshot([
    server({ status: 'reconnecting', error: 'retrying [redacted]' }),
    server({ id: 'waiting', serverName: 'waiting', status: 'waiting_credentials', error: 'authorization required [redacted]' }),
  ])); await h.flush()
  const cards = nodes(h.tree, node => node.type === 'article')
  assert.match(text(cards[0]), /reconnecting.*retrying \[redacted\]/)
  assert.match(text(cards[1]), /waiting_credentials.*authorization required \[redacted\]/)
  assert.match(text(h.tree), /countErrors\s+1/)
  for (const locale of [h.exported.en, h.exported.zh]) {
    assert.ok(locale.reconnecting && locale.waiting_credentials && locale.inventoryUnavailable)
  }
  h.dispose()
})

test('namespace inventory failures have a localized action message', async () => {
  const h = harness(goodSnapshot(), { fetch: request => Promise.resolve(request.body
    ? response({ ok: false, errorCode: 'inventory_unavailable', error: 'backend inventory detail' }, 500)
    : response(goodSnapshot())) }); await h.flush()
  button(h.tree, 'addShort +').props.onClick(); h.render()
  button(h.tree, 'customCloud chooseCloudHint').props.onClick(); h.render()
  change(h.tree, 'name', 'fixture'); change(h.tree, 'url', 'https://fixture.invalid/mcp'); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.match(text(h.tree), /inventoryUnavailable/)
  assert.doesNotMatch(text(h.tree), /backend inventory detail/)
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

test('a committed edit closes the dialog and refreshes without resubmitting when the action snapshot failed', async () => {
  let saved = false
  const h = harness(goodSnapshot([server()]), { fetch: request => {
    if (!request.body) return Promise.resolve(response(goodSnapshot([server(saved ? { label: 'Saved label' } : {})])))
    saved = true
    return Promise.resolve(response({ ok: false, persisted: true, errorCode: 'saved_refresh_failed', error: 'backend refresh failure' }, 500))
  } }); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  change(h.tree, 'label', 'Saved label'); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.equal(nodes(h.tree, node => node.props.role === 'dialog').length, 0)
  assert.equal(h.requests.filter(request => request.body).length, 1)
  assert.ok(h.requests.filter(request => !request.body).length >= 2)
  assert.match(text(h.tree), /Saved label/)
  assert.match(text(h.tree), /savedRefreshFailed/)
  assert.doesNotMatch(text(h.tree), /backend refresh failure/)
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

test('scanning opens unfiltered results above the templates and shows scan progress', async () => {
  let current = goodSnapshot(), finishScan
  const h = harness(current, { fetch: request => request.body
    ? new Promise(resolve => { finishScan = resolve })
    : Promise.resolve(response(current)) }); await h.flush()
  const search = () => one(h.tree, node => node.type === 'input' && node.props.type === 'search')
  search().props.onChange({ target: { value: 'previous filter' } }); h.render()
  button(h.tree, 'scan').props.onClick(); h.render()
  assert.equal(search().props.value, '')
  assert.equal(text(nodes(h.tree, node => node.type === 'h2')[0]), 'scanResultsTitle')
  assert.match(text(nodes(h.tree, node => node.type === 'section')[0]), /scanning/)
  current = goodSnapshot([], { scannedAt: 1700000000000, discovered: [{ key: 'tool', name: 'New MCP', transport: 'stdio', command: 'node', source: 'fixture' }] })
  finishScan(response(current)); await h.flush()
  assert.match(text(nodes(h.tree, node => node.type === 'section')[0]), /scanResultsTitle.*New MCP/)
  assert.equal(nodes(h.tree, node => node.props['aria-label'] === 'import New MCP').length, 1)
  h.dispose()
})

test('editing a redacted label preserves it unless replacement is explicitly selected', async () => {
  const h = harness(goodSnapshot([server({ label: '[redacted]', redactedFields: ['label'] })])); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  const label = one(field(h.tree, 'label'), node => node.type === 'input')
  assert.equal(label.props.value, ''); assert.equal(label.props.disabled, true)
  change(h.tree, 'command', 'updated-command'); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  const action = h.requests.find(request => request.body?.action === 'update')
  assert.equal(Object.hasOwn(action.body.patch, 'label'), false)
  h.dispose()
})

test('saving an edit keeps unrelated changes received from another editor', async () => {
  let current = goodSnapshot([server()])
  const h = harness(current, { fetch: () => Promise.resolve(response(current)) }); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  change(h.tree, 'label', 'My new label'); h.render()
  current = goodSnapshot([server({ serverName: 'renamed', command: 'updated', args: ['changed.js'] }), server({ id: 'other', label: 'Other MCP' })])
  for (const poll of h.intervals.values()) poll(); await h.flush()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(request => request.body?.action === 'update')?.body.patch, { label: 'My new label' })
  h.dispose()
})

test('an unchanged edit closes without persisting, including reformatted JSON arguments', async () => {
  const h = harness(goodSnapshot([server()])); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  change(h.tree, 'args', '["server.js"]'); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.equal(h.requests.filter(request => request.body).length, 0)
  assert.equal(nodes(h.tree, node => node.props.role === 'dialog').length, 0)
  h.dispose()
})

test('clearing credentials asks for confirmation when keys appeared during the edit', async () => {
  let current = goodSnapshot([server({ envKeys: [] })]), confirmed = false
  const h = harness(current, {
    fetch: () => Promise.resolve(response(current)),
    confirm() { confirmed = true; return false },
  }); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  one(h.tree, node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }); h.render()
  current = goodSnapshot([server({ envKeys: ['NEW_KEY'] })])
  for (const poll of h.intervals.values()) poll(); await h.flush()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.equal(confirmed, true)
  assert.equal(h.requests.filter(request => request.body).length, 0)
  h.dispose()
})

test('replacing hidden arguments keeps other hidden fields locked and out of the patch', async () => {
  const h = harness(goodSnapshot([server({ args: ['[redacted]'], cwd: '[redacted]', label: '[redacted]', redactedFields: ['args', 'cwd', 'label'] })])); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  const argsChoice = one(h.tree, node => node.type === 'label' && node.props.className === 'mcp-check' && text(node).trim() === 'args')
  one(argsChoice, node => node.type === 'input').props.onChange({ target: { checked: true } }); h.render()
  assert.equal(one(field(h.tree, 'cwd'), node => node.type === 'input').props.disabled, true)
  assert.equal(one(field(h.tree, 'label'), node => node.type === 'input').props.disabled, true)
  change(h.tree, 'args', '["updated.js"]'); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(request => request.body?.action === 'update')?.body.patch, { args: ['updated.js'] })
  h.dispose()
})

test('configuration and cleanup diagnostics are visible without exposing raw invalid config errors', async () => {
  const h = harness(goodSnapshot([], { configurationErrors: [{ index: 2, field: 'url', errorCode: 'invalid_url', error: 'FAKE_RAW_CONFIG_SECRET' }], lifecycleErrors: [{ id: 'removed', serverName: 'removed_server', error: 'Previous process shutdown could not be confirmed' }], capabilities: { canPersist: false, canConnect: true } })); await h.flush()
  assert.match(text(h.tree), /configurationIssues/); assert.match(text(h.tree), /#3 url: urlError/); assert.ok(!text(h.tree).includes('FAKE_RAW_CONFIG_SECRET'))
  assert.match(text(h.tree), /lifecycleIssues/); assert.match(text(h.tree), /Previous process shutdown could not be confirmed/)
  h.dispose()
})

test('configured pagination, status filters and tool search work across the whole inventory', async () => {
  const rows = Array.from({ length: 27 }, (_, i) => server({
    id: 's' + i, serverName: 'service_' + i, label: 'Service ' + i,
    status: i === 23 ? 'waiting_credentials' : 'ready',
    tools: i === 26 ? ['mcp__service_26__needle'] : [],
  }))
  const h = harness(goodSnapshot(rows)); await h.flush()
  const cards = () => nodes(h.tree, node => node.type === 'article')
  assert.equal(cards().length, 20)
  button(h.tree, 'nextPage').props.onClick(); h.render()
  assert.equal(cards().length, 7)
  assert.match(text(cards()[0]), /Service 20/)
  one(h.tree, node => node.type === 'select').props.onChange({ target: { value: 'attention' } }); h.render()
  assert.equal(cards().length, 1)
  assert.match(text(cards()[0]), /Service 23/)
  one(h.tree, node => node.type === 'select').props.onChange({ target: { value: 'all' } }); h.render()
  assert.match(text(cards()[0]), /Service 0/)
  one(h.tree, node => node.type === 'input' && node.props.type === 'search').props.onChange({ target: { value: 'needle' } }); h.render()
  assert.equal(cards().length, 1)
  assert.match(text(cards()[0]), /Service 26/)
  h.dispose()
})

test('discovery pages results and finds an import on a later page by search', async () => {
  const discovered = Array.from({ length: 26 }, (_, i) => ({ key: 'key-' + i, name: 'Discovered ' + i, source: 'Fixture', transport: 'stdio', command: 'node' }))
  const h = harness(goodSnapshot([], { scannedAt: 1700000000000, discovered })); await h.flush()
  button(h.tree, 'publicTab').props.onClick(); h.render()
  const firstSection = () => nodes(h.tree, node => node.type === 'section')[0]
  assert.equal(nodes(firstSection(), node => node.type === 'article').length, 20)
  button(firstSection(), 'nextPage').props.onClick(); h.render()
  assert.equal(nodes(firstSection(), node => node.type === 'article').length, 6)
  one(h.tree, node => node.type === 'input' && node.props.type === 'search').props.onChange({ target: { value: 'Discovered 25' } }); h.render()
  assert.equal(nodes(firstSection(), node => node.props['aria-label'] === 'import Discovered 25').length, 1)
  h.dispose()
})

test('on-demand actions change runtime activation without persisting an enable switch', async () => {
  let active = false
  const snapshot = () => goodSnapshot([server({ status: active ? 'ready' : 'standby', activationMode: 'on_demand', demandActive: active })], { capabilities: { canPersist: false, canConnect: true } })
  const h = harness(snapshot(), { fetch: request => {
    if (request.body) active = request.body.action === 'activate'
    return Promise.resolve(response(snapshot()))
  } }); await h.flush()
  const menuEvent = { currentTarget: { closest: () => ({ open: true }) } }
  assert.match(text(h.tree), /standby/)
  assert.equal(button(h.tree, 'activate').props.disabled, false)
  button(h.tree, 'activate').props.onClick(menuEvent); await h.flush()
  button(h.tree, 'release').props.onClick(menuEvent); await h.flush()
  assert.deepEqual(h.requests.filter(r => r.body).map(r => r.body), [{ action: 'activate', id: 'saved-id' }, { action: 'release', id: 'saved-id' }])
  h.dispose()
})

test('editing distinguishes unlimited, zero allowed tools and a case-sensitive deny list', async () => {
  const initial = goodSnapshot([server({ enabledTools: ['Read'], disabledTools: ['Write'] })])
  const h = harness(initial); await h.flush()
  const menuEvent = { currentTarget: { closest: () => ({ open: true }) } }
  button(h.tree, 'edit').props.onClick(menuEvent); h.render()
  const pick = (key, value) => one(field(h.tree, key), node => node.type === 'select').props.onChange({ target: { value } })
  pick('activationMode', 'on_demand'); pick('toolScope', 'all'); change(h.tree, 'disabledTools', 'Write\nwrite'); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(r => r.body?.action === 'update').body.patch, { activationMode: 'on_demand', enabledTools: null, disabledTools: ['Write','write'] })
  button(h.tree, 'edit').props.onClick(menuEvent); h.render()
  change(h.tree, 'enabledTools', ''); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.filter(r => r.body?.action === 'update').at(-1).body.patch, { enabledTools: [] })
  h.dispose()
})

test('redacted tool policies stay locked until that exact list is explicitly replaced', async () => {
  const h = harness(goodSnapshot([server({ enabledTools: ['[redacted]'], disabledTools: ['[redacted]'], redactedFields: ['enabledTools','disabledTools'] })])); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  assert.equal(one(field(h.tree, 'toolScope'), node => node.type === 'select').props.disabled, true)
  assert.equal(one(field(h.tree, 'enabledTools'), node => node.type === 'textarea').props.value, '')
  const unlock = one(h.tree, node => node.type === 'label' && node.props.className === 'mcp-check' && text(node).trim() === 'disabledTools')
  one(unlock, node => node.type === 'input').props.onChange({ target: { checked: true } }); h.render()
  change(h.tree, 'disabledTools', ' raw tool '); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(req => req.body?.action === 'update').body.patch, { disabledTools: [' raw tool '] })
  h.dispose()
})

test('a probe reports cleanup trouble and supplies raw tool names in the policy editor', async () => {
  const snapshot = goodSnapshot([server()])
  const probe = { ok: true, durationMs: 24, toolNames: ['Raw_Tool'], serverInfo: { name: 'Test service', version: '1.0' }, closeConfirmed: false, cleanupError: 'close [redacted]' }
  const h = harness(snapshot, { fetch: req => Promise.resolve(response(req.body?.action === 'probe' ? { ...snapshot, probe } : snapshot)) }); await h.flush()
  button(h.tree, 'probe').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); await h.flush()
  const dialog = one(h.tree, node => node.props.role === 'dialog')
  assert.match(text(dialog), /Raw_Tool/); assert.match(text(dialog), /Test service/)
  assert.match(text(one(dialog, node => node.props.role === 'alert')), /cleanupUnconfirmed.*close \[redacted\]/)
  button(dialog, 'editTools').props.onClick(); h.render()
  one(field(h.tree, 'toolScope'), node => node.type === 'select').props.onChange({ target: { value: 'selected' } }); h.render()
  one(field(h.tree, 'availableTool'), node => node.type === 'select').props.onChange({ target: { value: 'Raw_Tool' } }); h.render()
  button(h.tree, 'addAllowedTool').props.onClick(); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(req => req.body?.action === 'update').body.patch, { enabledTools: ['Raw_Tool'] })
  h.dispose()
})

test('mixed bulk import previews the ready subset again and refuses a stale confirmation', async () => {
  const discovered = ['alpha', 'beta'].map(key => ({ key, name: key, source: 'fixture', transport: 'stdio', command: 'node' }))
  const snapshot = goodSnapshot([], { scannedAt: 1700000000000, discovered })
  let previews = 0
  const h = harness(snapshot, { fetch: req => {
    if (req.body?.action === 'preview_import') return Promise.resolve(response({ ...snapshot, previewRevision: 'rev-' + ++previews, preview: req.body.keys.map(key => ({
      key, name: key, serverName: key + '_new', renamed: true, status: key === 'alpha' ? 'ready' : 'duplicate', reason: key === 'beta' ? 'already installed' : '',
    })) }))
    if (req.body?.action === 'import_many' && previews === 3) return Promise.resolve(response({ ok: false, errorCode: 'preview_changed' }, 409))
    return Promise.resolve(response(snapshot))
  } }); await h.flush()
  button(h.tree, 'publicTab').props.onClick(); h.render()
  for (const key of ['alpha', 'beta']) {
    one(h.tree, node => node.props['aria-label'] === 'selectImport ' + key).props.onChange({ target: { checked: true } }); h.render()
  }
  button(h.tree, 'previewSelection (2)').props.onClick(); await h.flush()
  assert.match(text(h.tree), /alpha_new/); assert.match(text(h.tree), /already installed/)
  assert.equal(button(h.tree, 'confirmImport').props.disabled, true)
  button(h.tree, 'previewReadyOnly').props.onClick(); await h.flush()
  one(field(h.tree, 'activationMode'), node => node.type === 'select').props.onChange({ target: { value: 'always' } }); await h.flush()
  button(h.tree, 'confirmImport').props.onClick(); await h.flush()
  assert.match(text(h.tree), /previewChanged/)
  assert.equal(button(h.tree, 'confirmImport').props.disabled, true)
  button(h.tree, 'refreshPreview').props.onClick(); await h.flush()
  button(h.tree, 'confirmImport').props.onClick(); await h.flush()
  const commits = h.requests.filter(r => r.body?.action === 'import_many').map(r => r.body)
  assert.deepEqual(commits.map(r => r.keys), [['alpha'], ['alpha']])
  assert.deepEqual(commits.map(r => r.previewRevision), ['rev-3', 'rev-4'])
  assert.ok(commits.every(r => r.activationMode === 'always'))
  h.dispose()
})

test('single import always previews and can be canceled without writing', async () => {
  const entry = { key: 'one', name: 'Single', source: 'fixture', transport: 'stdio', command: 'node' }
  const snapshot = goodSnapshot([], { scannedAt: 1700000000000, discovered: [entry] })
  const h = harness(snapshot, { fetch: req => Promise.resolve(response(req.body ? { ...snapshot, previewRevision: 'safe', preview: [{ ...entry, serverName: 'single', status: 'ready' }] } : snapshot)) }); await h.flush()
  button(h.tree, 'publicTab').props.onClick(); h.render()
  one(h.tree, node => node.props['aria-label'] === 'import Single').props.onClick(); await h.flush()
  button(one(h.tree, node => node.props.role === 'dialog'), 'cancel').props.onClick(); h.render()
  assert.deepEqual(h.requests.filter(r => r.body).map(r => r.body), [{ action: 'preview_import', keys: ['one'], activationMode: 'on_demand' }])
  h.dispose()
})

test('switching from manual to OAuth explicitly replaces an existing Authorization header', async () => {
  const remote = server({ transport: 'streamable-http', url: 'https://fixture.invalid/mcp', headerKeys: ['Authorization', 'X-Other'] })
  const h = harness(goodSnapshot([remote])); await h.flush()
  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  one(field(h.tree, 'authMode'), node => node.type === 'select').props.onChange({ target: { value: 'oauth' } }); h.render()
  change(h.tree, 'oauthClientId', 'registered-client'); h.render()
  const submit = () => one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  submit(); await h.flush()
  assert.match(text(h.tree), /oauthHeaderConflict/); assert.equal(h.requests.filter(r => r.body).length, 0)
  one(h.tree, node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }); h.render()
  change(h.tree, 'headers', 'X-Other: retained'); h.render()
  submit(); await h.flush()
  assert.deepEqual(h.requests.find(r => r.body?.action === 'update').body.patch, { authMode: 'oauth', oauthClientId: 'registered-client', headers: { 'X-Other': 'retained' } })
  h.dispose()
})

test('OAuth uses an owner HTTP start and a no-referrer link if a popup is blocked', async () => {
  let status = 'signed_out'
  const snapshot = () => goodSnapshot([server({ transport: 'streamable-http', authMode: 'oauth', oauth: { status }, url: 'https://fixture.invalid/mcp' })])
  const destination = 'https://issuer.invalid/authorize?state=fixture-state'
  let opened = 0
  const h = harness(snapshot(), { open() { opened++; return null }, fetch: req => {
    if (req.body?.action === 'oauth_start') { status = 'pending'; return Promise.resolve(response({ ...snapshot(), authorizationUrl: destination })) }
    if (req.body?.action === 'oauth_disconnect') status = 'signed_out'
    return Promise.resolve(response(snapshot()))
  } }); await h.flush()
  const menuEvent = { currentTarget: { closest: () => ({ open: true }) } }
  button(h.tree, 'oauthAuthorize').props.onClick(menuEvent); await h.flush()
  assert.equal(opened, 1)
  const link = one(h.tree, node => node.type === 'a')
  assert.equal(link.props.href, destination); assert.equal(link.props.target, '_blank'); assert.equal(link.props.referrerPolicy, 'no-referrer'); assert.match(link.props.rel, /noopener.*noreferrer/)
  assert.doesNotMatch(text(h.tree), /fixture-state/)
  assert.equal(Object.hasOwn(h.state[0].value, 'authorizationUrl'), false)
  status = 'authorized'; [...h.intervals.values()][0](); await h.flush()
  assert.equal(nodes(h.tree, node => node.type === 'a').length, 0)
  button(one(h.tree, node => node.props.role === 'dialog'), 'close').props.onClick(); h.render()
  button(h.tree, 'oauthDisconnect').props.onClick(menuEvent); h.render()
  assert.equal(h.requests.filter(r => r.body?.action === 'oauth_disconnect').length, 0)
  button(one(h.tree, node => node.props.role === 'dialog'), 'oauthDisconnect').props.onClick(); await h.flush()
  assert.deepEqual(h.requests.filter(r => r.body).map(r => r.body), [{ action: 'oauth_start', id: 'saved-id' }, { action: 'oauth_disconnect', id: 'saved-id' }])
  h.dispose()
})

test('the OAuth provider opens with no opener or referrer and invalid destinations are closed', async () => {
  const snapshot = goodSnapshot([server({ transport: 'streamable-http', authMode: 'oauth', oauth: { status: 'pending' }, url: 'https://fixture.invalid/mcp' })])
  for (const destination of ['https://issuer.invalid/authorize', 'http://external.invalid/authorize']) {
    let link
    const popup = { closed: false, opener: {}, location: { href: 'about:blank' }, close() { this.closed = true }, document: {
      body: { appendChild(node) { link = node } }, createElement() { return { click() { this.clicked = true } } },
    } }
    const initial = goodSnapshot([server({ transport: 'streamable-http', authMode: 'oauth', oauth: { status: 'signed_out' }, url: 'https://fixture.invalid/mcp' })])
    let started = false
    const h = harness(initial, { open: () => popup, fetch: req => {
      if (req.body) { assert.equal(popup.opener, null); started = true; return Promise.resolve(response({ ...snapshot, authorizationUrl: destination })) }
      return Promise.resolve(response(started ? snapshot : initial))
    } }); await h.flush()
    button(h.tree, 'oauthAuthorize').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); await h.flush()
    if (destination.startsWith('https:')) {
      assert.equal(link.href, destination); assert.equal(link.referrerPolicy, 'no-referrer'); assert.equal(link.rel, 'noopener noreferrer'); assert.equal(link.clicked, true)
    } else {
      assert.equal(link, undefined); assert.equal(popup.closed, true); assert.match(text(h.tree), /oauthInvalidLink/)
    }
    h.dispose()
  }
})

test('a pasted callback uses the HTTP owner endpoint and clears the password input even on failure', async () => {
  const snapshot = goodSnapshot([server({ transport: 'streamable-http', authMode: 'oauth', oauth: { status: 'pending' }, url: 'https://fixture.invalid/mcp' })])
  const secretUrl = 'https://fixture.invalid/dsh-mcp-manager/oauth/callback?code=private-code&state=private-state'
  const h = harness(snapshot, { fetch: req => Promise.resolve(req.body
    ? response({ ok: false, errorCode: 'oauth_callback_invalid', error: secretUrl }, 400)
    : response(snapshot)) }); await h.flush()
  button(h.tree, 'pasteCallback').props.onClick(); h.render()
  const input = () => one(h.tree, node => node.type === 'input' && node.props.type === 'password')
  input().props.onChange({ target: { value: secretUrl } }); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(r => r.body).body, { action: 'oauth_complete', callbackUrl: secretUrl })
  assert.equal(input().props.value, '')
  assert.match(text(h.tree), /callbackInvalid/); assert.doesNotMatch(text(h.tree), /private-code|private-state/)
  h.dispose()
})

test('inline card switch toggles enabled state and interactive KPI cells filter configured servers', async () => {
  const rows = [
    server({ id: 'ready-1', serverName: 'ready_srv', label: 'Ready Server', status: 'tools_registered', enabled: true }),
    server({ id: 'err-1', serverName: 'err_srv', label: 'Errored Server', status: 'error', error: 'failed handshake', enabled: true }),
    server({ id: 'off-1', serverName: 'off_srv', label: 'Disabled Server', status: 'disabled', enabled: false }),
  ]
  const h = harness(goodSnapshot(rows)); await h.flush()
  const switches = nodes(h.tree, node => node.props.role === 'switch')
  assert.equal(switches.length, 3)
  assert.equal(switches[0].props['aria-checked'], true)
  assert.equal(switches[2].props['aria-checked'], false)
  switches[0].props.onClick(); await h.flush()
  assert.deepEqual(h.requests.find(r => r.body)?.body, { action: 'disable', id: 'ready-1' })

  const errorKpi = () => one(h.tree, node => node.props.role === 'button' && text(node).includes('countErrors'))
  errorKpi().props.onClick(); h.render()
  assert.equal(errorKpi().props['aria-pressed'], true)
  const visible = nodes(h.tree, node => node.type === 'article')
  assert.equal(visible.length, 1)
  assert.match(text(visible[0]), /Errored Server/)
  errorKpi().props.onClick(); h.render()
  assert.equal(errorKpi().props['aria-pressed'], false)
  assert.equal(nodes(h.tree, node => node.type === 'article').length, 3)
  h.dispose()
})

test('transport segmented pills and discovery source pills filter results cleanly', async () => {
  const rows = [
    server({ id: 'http-1', serverName: 'http_srv', label: 'Cloud HTTP', transport: 'streamable-http', url: 'https://example.test/mcp' }),
    server({ id: 'stdio-1', serverName: 'stdio_srv', label: 'Local Stdio', transport: 'stdio', command: 'node' }),
  ]
  const discovered = [
    { key: 'c1', name: 'Cursor One', source: 'Cursor', transport: 'stdio', command: 'node' },
    { key: 'a1', name: 'Agy One', source: 'Antigravity', transport: 'streamable-http', url: 'https://agy.test/mcp' },
  ]
  const h = harness(goodSnapshot(rows, { scannedAt: 1700000000000, discovered })); await h.flush()
  button(h.tree, 'httpTransport').props.onClick(); h.render()
  assert.equal(nodes(h.tree, node => node.type === 'article').length, 1)
  assert.match(text(nodes(h.tree, node => node.type === 'article')[0]), /Cloud HTTP/)

  button(h.tree, 'publicTab').props.onClick(); h.render()
  button(h.tree, 'Antigravity (1)').props.onClick(); h.render()
  const scanSection = nodes(h.tree, node => node.type === 'section')[0]
  assert.equal(nodes(scanSection, node => node.type === 'article').length, 1)
  assert.match(text(scanSection), /Agy One/)
  h.dispose()
})

test('smart paste populates single server form, clears raw paste buffer, and handles batch paste via add_many', async () => {
  const h = harness(goodSnapshot([server({ serverName: 'github' })])); await h.flush()
  button(h.tree, 'addShort +').props.onClick(); h.render()
  const pasteArea = () => one(h.tree, node => node.type === 'textarea' && node.props['aria-label'] === 'smartPasteTitle')
  pasteArea().props.onChange({ target: { value: '[mcp_servers.github]\ncommand = "npx"\nargs = [\n  "-y",\n  "@modelcontextprotocol/server-github",\n]\n[mcp_servers.github.env]\nGITHUB_TOKEN = "ghp_live_secret"' } })
  h.render()
  button(h.tree, 'smartPasteParse').props.onClick(); h.render()
  assert.equal(one(field(h.tree, 'name'), node => node.type === 'input').props.value, 'github_2')
  assert.match(text(h.tree), /smartPasteRecognized/)
  assert.doesNotMatch(text(h.tree), /ghp_live_secret/)
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  const singleAdd = h.requests.find(r => r.body?.action === 'add')
  assert.equal(singleAdd.body.serverName, 'github_2')
  assert.equal(singleAdd.body.env.GITHUB_TOKEN, 'ghp_live_secret')

  button(h.tree, 'addShort +').props.onClick(); h.render()
  pasteArea().props.onChange({ target: { value: JSON.stringify({
    mcpServers: {
      one: { command: 'node', args: ['1.js'] },
      two: { url: 'https://mcp.context7.com/mcp/' },
    },
  }) } })
  h.render()
  button(h.tree, 'smartPasteParse').props.onClick(); h.render()
  button(h.tree, 'confirmPasteImport (2)').props.onClick(); await h.flush()
  const batchAdd = h.requests.find(r => r.body?.action === 'add_many')
  assert.equal(batchAdd.body.servers.length, 2)
  assert.equal(batchAdd.body.activationMode, 'on_demand')
  h.dispose()
})

test('Form-JSON dual view and Key-Value secret rows sync bidirectionally', async () => {
  const h = harness(); await h.flush()
  button(h.tree, 'addShort +').props.onClick(); h.render()
  button(h.tree, 'customLocal chooseLocalHint').props.onClick(); h.render()
  change(h.tree, 'name', 'dual_srv')
  button(h.tree, 'kvMode').props.onClick(); h.render()
  const kvInputs = () => nodes(h.tree, node => node.type === 'input' && (node.props.placeholder === 'kvKeyPlaceholder' || node.props.placeholder === 'kvValPlaceholder'))
  assert.equal(kvInputs()[1].props.type, 'password')
  kvInputs()[0].props.onChange({ target: { value: 'API_KEY' } })
  kvInputs()[1].props.onChange({ target: { value: 'val_123' } }); h.render()
  one(h.tree, node => node.type === 'button' && node.props['aria-label'] === 'showSecret').props.onClick(); h.render()
  assert.equal(kvInputs()[1].props.type, 'text')

  button(h.tree, 'jsonMode').props.onClick(); h.render()
  const jsonBox = one(field(h.tree, 'JSON'), node => node.type === 'textarea')
  assert.ok(jsonBox.props.value.includes('"API_KEY": "val_123"'))
  jsonBox.props.onChange({ target: { value: JSON.stringify({ transport: 'stdio', command: 'uvx', args: ['mcp-git'], env: { API_KEY: 'updated_456' } }) } }); h.render()
  button(h.tree, 'formMode').props.onClick(); h.render()
  assert.equal(one(field(h.tree, 'command'), node => node.type === 'input').props.value, 'uvx')
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  const saved = h.requests.find(r => r.body?.action === 'add')
  assert.equal(saved.body.command, 'uvx')
  assert.deepEqual(saved.body.env, { API_KEY: 'updated_456' })
  h.dispose()
})

test('reconnect action, interactive tool chips and Codex plugin sync work from UI controls', async () => {
  const pluginRow = {
    key: 'Codex plugin:p:Reader', name: 'Reader', source: 'Codex plugin', pluginId: 'notes@mkt', pluginVersion: '2.0.0',
    transport: 'stdio', command: 'node', args: ['v2.js'], imported: true,
    pluginUpdate: { serverId: 'saved-id', previousVersion: '1.0.0', currentVersion: '2.0.0', changes: [{ field: 'args', previous: ['v1.js'], current: ['v2.js'] }] },
  }
  const snap = goodSnapshot([server({ rawTools: ['alpha_tool', 'beta_tool'] })], { scannedAt: 1700000000000, discovered: [pluginRow] })
  const h = harness(snap, { fetch: req => {
    if (req.body?.action === 'preview_import') return Promise.resolve(response({ ...snap, previewRevision: 'imp-rev', preview: [{ ...pluginRow, status: 'duplicate', reasonCode: 'already_imported' }] }))
    if (req.body?.action === 'preview_sync') return Promise.resolve(response({ ...snap, previewRevision: 'sync-rev', preview: [{ ...pluginRow, serverName: 'saved', status: 'ready' }] }))
    return Promise.resolve(response({ ...snap, persisted: true }))
  } }); await h.flush()

  button(h.tree, 'restart').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); await h.flush()
  assert.deepEqual(h.requests.find(r => r.body?.action === 'restart')?.body, { action: 'restart', id: 'saved-id' })

  button(h.tree, 'edit').props.onClick({ currentTarget: { closest: () => ({ open: true }) } }); h.render()
  one(field(h.tree, 'toolScope'), node => node.type === 'select').props.onChange({ target: { value: 'selected' } }); h.render()
  button(h.tree, 'alpha_tool').props.onClick(); h.render()
  one(h.tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await h.flush()
  assert.deepEqual(h.requests.find(r => r.body?.action === 'update')?.body.patch, { enabledTools: ['alpha_tool'] })

  button(h.tree, 'publicTab').props.onClick(); h.render()
  one(h.tree, node => node.props['aria-label'] === 'previewImport Reader').props.onClick(); await h.flush()
  button(h.tree, 'syncPlugin').props.onClick(); await h.flush()
  button(h.tree, 'syncReady').props.onClick(); await h.flush()
  assert.deepEqual(h.requests.find(r => r.body?.action === 'sync_plugin')?.body, { action: 'sync_plugin', key: 'Codex plugin:p:Reader', previewRevision: 'sync-rev' })
  h.dispose()
})
