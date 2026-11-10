import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import vm from 'node:vm'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = ['index.js', 'client.js', 'lib/http.js', 'lib/servers.js', 'lib/discover.js', 'lib/discovery-parsers.js']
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
for (const file of ['cordis.patch.yml', 'icon.svg', 'README.md']) if (!existsSync(resolve(root, file))) throw new Error(`Missing bundle resource: ${file}`)
console.log(`Validated ${manifest.name}@${manifest.version}: six JavaScript artifacts, client factory, locales and bundle resources`)
