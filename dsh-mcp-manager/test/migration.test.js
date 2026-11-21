import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadHostYaml, planMigration } from '../scripts/migrate-profile.mjs'

const script = fileURLToPath(new URL('../scripts/migrate-profile.mjs', import.meta.url))
const host = process.env.MCP_MANAGER_MIGRATION_HOST_ROOT || process.env.MCP_MANAGER_TEST_HOST_ROOT
let yaml
try { yaml = loadHostYaml(host) } catch (error) {
  if (process.env.MCP_MANAGER_MIGRATION_HOST_ROOT) throw error
}
const skip = yaml ? false : 'Migration integration requires the DSH YAML parser (MCP_MANAGER_MIGRATION_HOST_ROOT).'

test('renames only local profile ids and preserves every other byte', { skip }, () => {
  const source = '\uFEFF' + [
    '# plugin overrides', '- id: "mcp-manager" # configured', "  name: '@local/dsh-mcp-manager'",
    '  config: { id: mcp-manager, token: dummy-secret }', "  disabled: !!js 'env.TEST'",
    "- {id: 'mcp-manager', name: '@local/dsh-mcp-manager', disabled: true}",
    "- {id: mcp-manager, name: '@deepseek-ai/dsh-mcp-manager'}",
    "- {id: mcp-manager, name: '@other/tool'}", '- insert:',
    '    - id: group', '      group: true', '      config:',
    "        - {id: mcp-manager, name: '@local/dsh-mcp-manager'}", '',
  ].join('\r\n')
  const plan = planMigration(source, yaml)
  assert.equal(plan.changes, 3)
  assert.equal(plan.output, source.replace('"mcp-manager"', '"local-mcp-manager"')
    .replace("id: 'mcp-manager'", "id: 'local-mcp-manager'")
    .replace("id: mcp-manager, name: '@local/", "id: local-mcp-manager, name: '@local/"))
  assert.match(plan.report.join('\n'), /Line 2: local entry/)
  assert.match(plan.report.join('\n'), /Line 7: native entry, retained/)
  assert.doesNotMatch(plan.report.join('\n'), /dummy-secret|env\.TEST|@other/)
  assert.equal(planMigration(plan.output, yaml).changes, 0)
})

test('ambiguous ownership and destination conflicts prevent the entire migration', { skip }, () => {
  const local = "- {id: mcp-manager, name: '@local/dsh-mcp-manager'}\n"
  for (const [row, diagnostic] of [
    ['- {id: mcp-manager, disabled: true}', /without a literal package name/],
    ["- {id: local-mcp-manager, name: '@local/dsh-mcp-manager'}", /coexist/],
    ["- {id: &shared mcp-manager, name: '@local/dsh-mcp-manager'}", /anchor/],
    ["- {id: mcp-manager, name: !!js 'dummy-secret'}", /without a literal package name/],
  ]) {
    const plan = planMigration(local + row, yaml)
    assert.equal(plan.output, null)
    assert.match(plan.report.join('\n'), diagnostic)
    assert.doesNotMatch(plan.report.join('\n'), /dummy-secret/)
  }
  assert.throws(() => planMigration('- secret: [dummy-secret', yaml), /^Error: Invalid YAML at line \d+$/)
})

test('CLI is read-only by default and writes only a new private output file', { skip }, t => {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-profile-migration-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const input = join(dir, 'profile.yml'), output = join(dir, 'new.yml')
  const source = "- id: mcp-manager\n  name: '@local/dsh-mcp-manager'\n  config: {TOKEN: dummy-secret}\n"
  writeFileSync(input, source)
  const run = (...args) => spawnSync(process.execPath, [script, input, ...(host ? ['--host-root', host] : []), ...args], { encoding: 'utf8' })
  const preview = run()
  assert.equal(preview.status, 0, preview.stderr)
  assert.match(preview.stdout, /Dry run: 1/)
  assert.doesNotMatch(preview.stdout, /dummy-secret/)
  assert.deepEqual(readdirSync(dir), ['profile.yml'])
  assert.equal(run('--output', output).status, 0)
  assert.equal(readFileSync(output, 'utf8'), source.replace('id: mcp-manager', 'id: local-mcp-manager'))
  if (process.platform !== 'win32') assert.equal(statSync(output).mode & 0o077, 0)
  assert.equal(run('--output', input).status, 1)
  writeFileSync(output, 'keep existing output')
  assert.equal(run('--output', output).status, 1)
  assert.equal(readFileSync(output, 'utf8'), 'keep existing output')
  assert.equal(readFileSync(input, 'utf8'), source)
  writeFileSync(input, '- {id: mcp-manager, disabled: true}')
  const rejected = run('--output', join(dir, 'rejected.yml'))
  assert.equal(rejected.status, 1)
  assert.match(rejected.stdout, /Line 1: old id/)
  assert.deepEqual(readdirSync(dir).sort(), ['new.yml', 'profile.yml'])
  writeFileSync(input, source)
  const preload = join(dir, 'fail-flush.cjs'), partial = join(dir, 'partial.yml')
  writeFileSync(preload, "require('node:fs').fsyncSync = () => { throw Object.assign(new Error(), { code: 'EIO' }) }\n")
  const failed = spawnSync(process.execPath, ['--require', preload, script, input, ...(host ? ['--host-root', host] : []), '--output', partial], { encoding: 'utf8' })
  assert.equal(failed.status, 1)
  assert.match(failed.stderr, /EIO/)
  assert.ok(!readdirSync(dir).includes('partial.yml'))
  assert.equal(readFileSync(input, 'utf8'), source)
})
