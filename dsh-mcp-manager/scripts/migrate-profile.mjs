import { closeSync, existsSync, fstatSync, fsyncSync, lstatSync, openSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const OLD_ID = 'mcp-manager'
const NEW_ID = 'local-mcp-manager'
const LOCAL = '@local/dsh-mcp-manager'
const NATIVE = '@deepseek-ai/dsh-mcp-manager'
const usage = 'node scripts/migrate-profile.mjs <cordis.patch.yml> [--host-root <DSH directory>] [--output <new file>]'

export function loadHostYaml(hostRoot = process.cwd()) {
  // A pnpm host is commonly a symlink into its virtual dependency store.
  const fromRoot = createRequire(resolve(realpathSync(hostRoot), 'package.json'))
  let fromHost = fromRoot
  try { fromHost = createRequire(fromRoot.resolve('@deepseek-ai/dsh/package.json')) } catch {}
  try {
    return createRequire(fromHost.resolve('@deepseek-ai/dsh-config-editor'))('yaml')
  } catch {
    try { return fromHost('yaml') } catch { throw new Error('Host YAML parser unavailable. Pass --host-root pointing to the DSH package directory.') }
  }
}

export function planMigration(source, yaml) {
  const bom = source.startsWith('\uFEFF') ? '\uFEFF' : ''
  const text = source.slice(bom.length)
  const lines = new yaml.LineCounter()
  const doc = yaml.parseDocument(text, {
    lineCounter: lines, prettyErrors: false,
    customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: value => value }],
  })
  const error = doc.errors[0]
  if (error) throw new Error('Invalid YAML at line ' + lines.linePos(error.pos?.[0] ?? 0).line)
  if (!yaml.isSeq(doc.contents)) throw new Error('Expected a YAML sequence of Cordis patches.')
  const report = [], edits = [], occupied = []
  let blocked = false
  const lineOf = node => lines.linePos(node?.range?.[0] ?? 0).line
  const literal = node => yaml.isScalar(node) && (!node.tag || node.tag === 'tag:yaml.org,2002:str') && typeof node.value === 'string'
  function issue(node, message) {
    blocked = true
    report.push('Line ' + lineOf(node) + ': ' + message)
  }
  function inspectId(row, anchored) {
    const id = row.get('id', true)
    if (id === undefined) return
    if (!literal(id)) { issue(id, 'non-literal entry id; ownership is uncertain'); return }
    if (id.value === NEW_ID) {
      occupied.push(id)
      report.push('Line ' + lineOf(id) + ': destination id already present')
      return
    }
    if (id.value !== OLD_ID) return
    const name = row.get('name', true)
    if (!literal(name) || !name.value) { issue(id, 'old id without a literal package name; verify ownership'); return }
    if (name.value !== LOCAL) {
      report.push('Line ' + lineOf(id) + (name.value === NATIVE ? ': native entry, retained' : ': other package, retained'))
      return
    }
    // Only the id token changes. Comments, tags, credentials and line endings
    // anywhere else in the original UTF-8 document are copied verbatim.
    if (anchored || id.anchor || !['PLAIN', 'QUOTE_SINGLE', 'QUOTE_DOUBLE'].includes(id.type)) {
      issue(id, 'local id uses an anchor or block scalar; review manually')
      return
    }
    const quote = id.type === 'QUOTE_DOUBLE' ? '"' : id.type === 'QUOTE_SINGLE' ? "'" : ''
    edits.push({ start: id.range[0], end: id.range[1], value: quote + NEW_ID + quote })
    report.push('Line ' + lineOf(id) + ': local entry, ' + OLD_ID + ' -> ' + NEW_ID)
  }
  // Plugin-owned config is opaque. Only patch rows, inserted entries and
  // nested Cordis group entries can own a plugin id.
  function inspectRows(sequence, patches, anchored) {
    for (const row of sequence.items) {
      if (!yaml.isMap(row) || row.has('<<')) {
        issue(row, 'non-literal or merged entry; verify ownership')
        continue
      }
      const shared = anchored || sequence.anchor || row.anchor
      inspectId(row, shared)
      if (patches && row.has('insert')) {
        const insert = row.get('insert', true)
        if (yaml.isSeq(insert)) inspectRows(insert, false, shared)
        else issue(insert, 'non-literal insert list; verify ownership')
      } else if (row.get('group') === true) {
        const config = row.get('config', true)
        if (yaml.isSeq(config)) inspectRows(config, false, shared)
        else if (yaml.isAlias(config)) issue(config, 'aliased group entries; verify ownership')
      }
    }
  }
  inspectRows(doc.contents, true, false)
  if (edits.length && occupied.length) issue(occupied[0], 'old local id and destination id coexist; resolve the conflict')
  if (blocked) return { report, changes: edits.length, output: null }
  let output = text
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + edit.value + output.slice(edit.end)
  }
  return { report, changes: edits.length, output: bom + output }
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    'host-root': { type: 'string' }, output: { type: 'string' }, help: { type: 'boolean' },
  } })
  if (values.help) { console.log(usage); return }
  if (positionals.length !== 1) throw new Error(usage)
  const input = readFileSync(positionals[0])
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(input)
  const plan = planMigration(text, loadHostYaml(values['host-root']))
  for (const line of plan.report) console.log(line)
  if (plan.output === null) throw new Error('Ownership review required; no output created.')
  if (!values.output) { console.log('Dry run: ' + plan.changes + ' local id(s) to migrate.'); return }
  const fd = openSync(values.output, 'wx', 0o600)
  let created
  try {
    try {
      created = fstatSync(fd, { bigint: true })
      writeFileSync(fd, plan.output)
      fsyncSync(fd)
    } finally { closeSync(fd) }
  } catch (error) {
    const current = lstatSync(values.output, { bigint: true, throwIfNoEntry: false })
    if (created && current?.dev === created.dev && current.ino === created.ino) unlinkSync(values.output)
    throw error
  }
  console.log('Created a new profile copy with ' + plan.changes + ' migrated id(s).')
}

if (process.argv[1] && existsSync(process.argv[1]) && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try { main() } catch (error) {
    console.error(error.code === 'EEXIST' ? 'Output already exists; choose a new file.' : error.code ?? error.message)
    process.exitCode = 1
  }
}
