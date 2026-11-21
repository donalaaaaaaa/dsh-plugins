import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createPolicyClient } from '../lib/tool-policy.js'
import { defineConfig } from '../lib/host.js'

const anchor = createRequire(resolve(realpathSync(process.env.MCP_MANAGER_TEST_HOST_ROOT || process.cwd()), 'package.json'))
let fromHost = anchor
try { fromHost = createRequire(anchor.resolve('@deepseek-ai/dsh/package.json')) } catch {}
const mcp = await import(pathToFileURL(fromHost.resolve('@deepseek-ai/dsh-mcp-client')))
const { Context } = await import(pathToFileURL(fromHost.resolve('@deepseek-ai/cordis')))

test('the actual volatile host Schema preserves omitted and explicitly empty policies separately', () => {
  const config = defineConfig(fromHost('@deepseek-ai/schemastery'))
  const [unlimited, none, limited] = config({ servers: [
    { serverName: 'standard' },
    { serverName: 'empty', enabledTools: [] },
    { serverName: 'custom', activationMode: 'on_demand', enabledTools: ['read.files'], disabledTools: ['delete'] },
  ] }).servers.get()
  assert.equal(unlimited.activationMode, 'always')
  assert.equal(Object.hasOwn(unlimited, 'enabledTools'), false)
  assert.deepEqual(none.enabledTools, [])
  assert.equal(limited.activationMode, 'on_demand')
  assert.deepEqual(limited.enabledTools, ['read.files'])
  assert.deepEqual(limited.disabledTools, ['delete'])
})

async function fixture(policy, hooks = {}) {
  const root = new Context()
  const registry = new Map(), resources = new Map(), warnings = []
  const tools = { register(definition) { registry.set(definition.name, definition); return () => registry.delete(definition.name) } }
  const service = { register(name, provider) { resources.set(name, provider); return () => resources.delete(name) } }
  root.provide('tools', tools)
  root.provide('mcpResources', service)
  const ctx = root.extend({ logger: { warn: message => warnings.push(message) } })
  let scope
  const client = { name: 'mcp-client', inject: ['tools'], async apply(child) { scope = child } }
  await createPolicyClient(client, { serverName: 'demo', ...policy }, hooks).apply(ctx, {})
  function register(name, rawName) {
    const definition = mcp.createMcpToolDefinition(scope, {
      name, rawName, inputSchema: { type: 'object' }, description: 'A test tool',
      call: async args => { if (args.fail) throw new Error('fixture failure'); return { content: [{ type: 'text', text: rawName }] } },
    })
    return scope.tools.register(definition)
  }
  return { scope, ctx, tools, registry, resources, warnings, register }
}

test('real MCP output projects the wire name and disambiguates clean names that resemble a normalized name', async () => {
  const raw = 'lookup.details'
  const suffix = createHash('sha256').update('demo\0' + raw).digest('hex').slice(0, 12)
  const cleanRaw = 'lookup_details_' + suffix
  const qualified = 'mcp__demo__' + cleanRaw
  const f = await fixture({ enabledTools: [raw] })
  assert.equal(f.ctx.tools, f.tools)
  f.register(qualified, cleanRaw)
  assert.equal(f.registry.has(qualified), false)
  const dispose = f.register(qualified, raw)
  const active = f.registry.get(qualified)
  assert.equal((await active.execute({}, { signal: new AbortController().signal })).content[0].text, raw)
  dispose()
  await assert.rejects(active.execute({}, {}), /no longer active/)
  assert.equal(f.registry.has(qualified), false)
  f.register(qualified, cleanRaw)
  assert.equal(f.registry.has(qualified), false)

  const deny = await fixture({ disabledTools: [raw] })
  deny.register(qualified, raw)
  assert.equal(deny.registry.has(qualified), false)
  deny.register(qualified, cleanRaw)
  assert.equal(deny.registry.has(qualified), true)
  // Unrecognized host renderers cannot upgrade an unproven hash to a grant.
  f.scope.tools.register({ name: qualified, output: { render: () => [] } })
  assert.equal(f.registry.has(qualified), false)
  assert.equal(f.warnings.length, 1)
})

test('denied and unlisted tools never enter the registry, and unrelated fibers retain their tools', async () => {
  const f = await fixture({ enabledTools: ['read', 'remove'], disabledTools: ['remove'] })
  f.tools.register({ name: 'mcp__other__remove', execute: () => 'other' })
  for (const raw of ['read', 'remove', 'change']) f.register('mcp__demo__' + raw, raw)
  assert.deepEqual([...f.registry.keys()], ['mcp__other__remove', 'mcp__demo__read'])
  assert.equal(f.registry.get('mcp__other__remove').execute(), 'other')
  assert.equal(f.scope.get('mcpResources'), undefined)
  assert.ok(f.ctx.get('mcpResources'))
})

test('resource requests obey their actual helper name without replacing the host provider', async () => {
  const events = []
  const f = await fixture({ enabledTools: ['list_mcp_resources', 'read_mcp_resource'], disabledTools: ['read_mcp_resource'] }, {
    onCallStart: name => events.push('start:' + name), onCallEnd: name => events.push('end:' + name),
  })
  const dispose = f.scope.mcpResources.register('demo', { request: async request => request.method })
  const entry = f.resources.get('demo')
  assert.equal(await entry.request({ method: 'resources/list' }), 'resources/list')
  await assert.rejects(entry.request({ method: 'resources/read' }), /not permitted/)
  await assert.rejects(entry.request({ method: 'resources/templates/list' }), /not permitted/)
  dispose()
  await assert.rejects(entry.request({ method: 'resources/list' }), /not permitted/)
  assert.deepEqual(events, ['start:list_mcp_resources', 'end:list_mcp_resources'])
})

test('call hooks balance all started operations and a retired generation can reject before dispatch', async () => {
  let starts = 0, ends = 0, accept = true
  const f = await fixture({}, { onCallStart() { if (!accept) throw new Error('retired'); starts++ }, onCallEnd() { ends++ } })
  f.register('mcp__demo__ping', 'ping')
  const tool = f.registry.get('mcp__demo__ping')
  const exec = { signal: new AbortController().signal }
  await tool.execute({}, exec)
  await assert.rejects(tool.execute({ fail: true }, exec), /fixture failure/)
  accept = false
  await assert.rejects(tool.execute({}, exec), /retired/)
  assert.deepEqual([starts, ends], [2, 2])
})

test('omission and empty allowlists are distinct at runtime', async () => {
  const client = {}
  assert.equal(createPolicyClient(client, { disabledTools: [] }), client)
  const f = await fixture({ enabledTools: [] })
  f.register('mcp__demo__read', 'read')
  assert.equal(f.registry.size, 0)
  assert.equal(f.scope.get('mcpResources'), undefined)
})
