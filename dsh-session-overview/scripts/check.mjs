import { readFile, stat } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import assert from 'node:assert/strict'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const json = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'))
const manifest = await json('package.json')
assert.equal(manifest.name, '@local/dsh-session-overview')
assert.equal(manifest.type, 'module')
assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
assert.equal(manifest.dsh.client.platform, 'web')
assert.equal(manifest.exports['./client'], './client.js')
assert.equal(manifest.exports['./icon'], './icon.svg')
assert.equal(manifest.exports['./locale/*.json'], './locale/*.json')
for (const lifecycle of ['preinstall', 'install', 'postinstall', 'prepare']) assert.equal(manifest.scripts[lifecycle], undefined)
const patch = await readFile(resolve(root, 'cordis.patch.yml'), 'utf8')
assert.match(patch, /id: session-overview/)
assert.match(patch, /name: '@local\/dsh-session-overview'/)
assert.doesNotMatch(patch, /override:|disabled: true/)
for (const language of ['zh', 'en']) {
  const locale = await json('locale/' + language + '.json')
  assert.ok(locale.meta.title.trim())
  assert.ok(locale.meta.description.trim())
}
const icon = await readFile(resolve(root, 'icon.svg'), 'utf8')
assert.ok((await stat(resolve(root, 'icon.svg'))).size <= 256 * 1024)
assert.match(icon, /<svg[^>]+xmlns="http:\/\/www.w3.org\/2000\/svg"/)
assert.match(icon, /viewBox="0 0 64 64"/)
assert.doesNotMatch(icon, /<script|<foreignObject|(?:href|src)=/i)
for (const source of ['index.js', 'client.js', 'lib/projection.js', 'scripts/check.mjs', 'test/projection.test.js', 'test/client-contract.test.js']) {
  const result = spawnSync(process.execPath, ['--check', resolve(root, source)], { stdio: 'inherit' })
  assert.equal(result.status, 0, 'Syntax check failed: ' + source)
}
console.log('Manifest, linked distribution resources, SVG structure and JavaScript syntax: OK')
