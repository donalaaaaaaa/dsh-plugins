import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadHostYaml, planMigration } from './migrate-profile.mjs'

// Exercise ConfigEditor's ID lookup with the actual web bundle and composer.
const hostRoot = process.env.MCP_MANAGER_TEST_HOST_ROOT || process.cwd()
const fromRoot = createRequire(resolve(realpathSync(hostRoot), 'package.json'))
const fromHost = createRequire(fromRoot.resolve('@deepseek-ai/dsh/package.json'))
const { composeEntries, loadOverlayPatches } = await import(pathToFileURL(fromHost.resolve('@deepseek-ai/dsh-app-boot')).href)
const official = loadOverlayPatches('dsh', fromHost.resolve('@deepseek-ai/dsh-web-app/cordis.patch.yml'))
const local = loadOverlayPatches('dsh', fileURLToPath(new URL('../cordis.patch.yml', import.meta.url)))
const yaml = loadHostYaml(hostRoot)
const original = `
- id: mcp-manager
  name: '@local/dsh-mcp-manager'
  config:
    servers: [{ serverName: example, command: node, enabled: false }]
- id: mcp-manager
  name: '@deepseek-ai/dsh-mcp-manager'
  config:
    servers: {}
`
const migrated = planMigration(original, yaml)
assert.equal(migrated.changes, 1)
assert.ok(migrated.output)
const rows = composeEntries([official, local, yaml.parse(migrated.output)])
function flatten(entries) {
  return entries.flatMap(entry => entry.group && Array.isArray(entry.config) ? [entry, ...flatten(entry.config)] : [entry])
}
const entries = flatten(rows)
const lookup = id => {
  const matches = entries.filter(entry => entry.id === id)
  assert.equal(matches.length, 1, `Expected a unique profile entry for ${id}`)
  return matches[0]
}
const plugin = lookup('local-mcp-manager')
assert.equal(plugin.name, '@local/dsh-mcp-manager')
assert.deepEqual(plugin.config.servers, [{ serverName: 'example', command: 'node', enabled: false }])
const native = lookup('mcp-manager')
assert.equal(native.name, '@deepseek-ai/dsh-mcp-manager')
assert.deepEqual(native.config.servers, {})
console.log(`DSH ${fromHost('@deepseek-ai/dsh/package.json').version}: native and migrated local profile entries resolve independently`)
