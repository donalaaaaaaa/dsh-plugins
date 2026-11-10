import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Script } from 'node:vm'

// Static contracts only. These tests do not emulate React/DOM or claim a visual preview.
const client = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const dictionary = (language) => new Script('(' + client.match(new RegExp('const ' + language + ' = (\\{[\\s\\S]*?\\n    \\});'))[1] + ')').runInNewContext()
const zh = dictionary('zh'), en = dictionary('en')

test('client artifact, new sidebar id and main key agree with the manifest', () => {
  assert.doesNotThrow(() => new Script(client))
  assert.ok(client.includes("id: '" + manifest.name + "'"))
  assert.ok(client.includes("const ID = 'session-overview'"))
  assert.ok(client.includes("name: 'sidebar.panellist', id: ID"))
  assert.ok(client.includes("name: 'main', key: ID"))
  assert.equal(manifest.exports['./client'], './client.js')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
})

test('both languages contain all five modules and every literal translation key', () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const module of ['environment', 'outputs', 'connectors', 'context', 'changes']) {
    assert.ok(zh[module])
    assert.ok(en[module])
    assert.ok(client.includes("id: '" + module + "'"))
  }
  for (const [, key] of client.matchAll(/\bt\('([^']+)'\)/g)) {
    assert.equal(typeof zh[key], 'string', 'Missing translation: ' + key)
    assert.equal(typeof en[key], 'string', 'Missing translation: ' + key)
  }
  for (const [, key] of client.matchAll(/\bprops\.t\('([^']+)'\)/g)) assert.equal(typeof zh[key], 'string', 'Missing translation: ' + key)
})

test('plugin styling uses only inspected host palette tokens and remains scoped', () => {
  const css = client.match(/const CSS = `([\s\S]*?)`;/)[1]
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
  const tokens = new Set([
    '--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2',
    '--dsw-alias-border-l1', '--dsw-alias-label-primary', '--dsw-alias-label-secondary',
    '--dsw-alias-brand-primary', '--dsw-alias-state-error-primary',
    '--dsw-alias-state-idle-primary', '--dsw-alias-state-success-primary',
  ])
  for (const [, token] of css.matchAll(/var\((--[a-z0-9-]+)/g)) assert.ok(tokens.has(token), 'Uninspected token: ' + token)
  assert.doesNotMatch(css, /(?:^|\n)(?:body|html|:root)\s*[{,]/)
  assert.match(css, /prefers-reduced-motion/)
  assert.match(css, /max-width:600px/)
  assert.match(css, /:focus-visible/)
})

test('UI reads full framework projections rather than folding or polling session history', () => {
  assert.match(client, /projectionsBySession\[selected\]/)
  assert.match(client, /refreshProjections\(selected\)/)
  assert.match(client, /values\.contextPressure/)
  assert.match(client, /values\.tokenUsage/)
  assert.doesNotMatch(client, /setInterval\(|\.snapshotEvents\(|\.eventSource|document\.body|innerHTML|dangerouslySetInnerHTML/)
  assert.deepEqual([...client.matchAll(/require\('([^']+)'\)/g)].map((match) => match[1]), ['react'])
})

test('file actions and comparisons preserve recorded coordinates and host authentication', () => {
  assert.match(client, /credentials: 'same-origin'/)
  assert.match(client, /\/api\/present\.open\?/)
  assert.match(client, /\/api\/changes\.summary\?/)
  assert.match(client, /\/api\/changes\.diff\?/)
  assert.match(client, /coordinates\(sessionId, file, file\.index\)/)
  assert.match(client, /controller\.abort/)
  assert.match(zh.expired, /不能/)
  assert.match(en.connectorHint, /not a live health check/)
  assert.doesNotMatch(client, /(?:4DGS_transformer|45%)/)
})

test('host replacement invalidates ephemeral comparisons and large diffs have an explicit bound', () => {
  assert.match(client, /ctx\.on\('connection\/reset'/)
  assert.match(client, /key: selected \+ ':' \+ hostGeneration/)
  assert.match(client, /\[refresh, hostGeneration\]/)
  assert.match(client, /lines\.length >= 5000/)
  assert.match(client, /notes\.push\(t\('diffTruncated'\)\)/)
  assert.ok(zh.diffTruncated)
  assert.ok(en.diffTruncated)
})
