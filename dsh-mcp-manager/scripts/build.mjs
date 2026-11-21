import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import vm from 'node:vm'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = ['index.js', 'client.js']
for (const [directory, extension] of [['lib', '.js'], ['scripts', '.mjs']]) {
  for (const name of readdirSync(resolve(root, directory))) {
    if (name.endsWith(extension)) files.push(`${directory}/${name}`)
  }
}
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', resolve(root, file)], { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
const client = readFileSync(resolve(root, 'client.js'), 'utf8')
new vm.Script(client, { filename: 'client.js' })
if (!client.includes(`id: '${manifest.name}'`)) throw new Error('Client factory id does not match package name')
for (const language of ['zh', 'en']) {
  const locale = JSON.parse(readFileSync(resolve(root, 'locale', `${language}.json`), 'utf8'))
  if (!locale.meta?.title || !locale.meta?.description) throw new Error(`Missing ${language} package metadata`)
}
const patch = readFileSync(resolve(root, manifest.dsh.bundle.patch), 'utf8')
if (!/^\s*- id: local-mcp-manager\s*$/m.test(patch) || !patch.includes(`name: '${manifest.name}'`)) {
  throw new Error('Local bundle entry must use its own profile ID and package name')
}
for (const file of ['icon.svg', 'README.md']) if (!existsSync(resolve(root, file))) throw new Error(`Missing bundle resource: ${file}`)
console.log(`Validated ${manifest.name}@${manifest.version}: ${files.length} JavaScript files, client factory, locales and bundle resources`)
