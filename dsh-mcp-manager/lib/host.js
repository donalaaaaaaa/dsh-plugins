import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { redactError } from './servers.js'

/** Resolve host exports, not a guessed lib/index.js (Schemastery exports .mjs/.cjs). */
export async function loadHostModule(specifier, fromPackage) {
  const errors = []
  if (!fromPackage) {
    try { return await import(specifier) } catch (error) { errors.push(error) }
  }
  const anchors = [import.meta.url, join(process.cwd(), 'package.json')]
  if (typeof process.argv[1] === 'string' && isAbsolute(process.argv[1])) anchors.push(process.argv[1])
  if (typeof process.resourcesPath === 'string' && process.resourcesPath !== '') {
    anchors.push(join(process.resourcesPath, 'app.asar', 'dsh', 'package.json'))
    anchors.push(join(process.resourcesPath, 'app.asar.unpacked', 'dsh', 'package.json'))
  }
  for (const anchor of new Set(anchors)) {
    try {
      let location = anchor
      if (typeof anchor === 'string' && isAbsolute(anchor)) {
        try { location = realpathSync(anchor) } catch { /* A synthetic package.json still anchors resolution. */ }
      }
      const require = createRequire(location)
      const owner = fromPackage ? createRequire(require.resolve(fromPackage)) : require
      const file = owner.resolve(specifier)
      return await import(pathToFileURL(file).href)
    } catch (error) { errors.push(error) }
  }
  throw new Error(`Cannot load ${specifier}: ${redactError(errors.at(-1))}`)
}

function pickSchemaBuilder(namespace) {
  const candidates = [namespace?.Schema, namespace?.default?.Schema, namespace?.default]
  return candidates.find((candidate) => candidate && typeof candidate.object === 'function') || null
}

export function defineConfig(S) {
  const Server = S.object({
    id: S.string().default(''), serverName: S.string().default(''),
    kind: S.string(), enabled: S.boolean().default(true),
    activationMode: S.union(['always', 'on_demand']).default('always'),
    authMode: S.union(['manual', 'oauth']).default('manual'), oauthClientId: S.string().default(''),
    // Schemastery arrays otherwise default to []; omission means unrestricted.
    enabledTools: S.array(String).default(undefined), disabledTools: S.array(String).default([]),
    transport: S.string(), url: S.string().default(''),
    command: S.string().default(''), args: S.array(String).default([]),
    env: S.dict(String).default({}), headers: S.dict(String).default({}),
    cwd: S.string().default(''), source: S.string().default(''),
    sourcePath: S.string().default(''), label: S.string().default(''),
    pluginId: S.string().default(''), pluginVersion: S.string().default(''), sourceServerName: S.string().default(''),
  })
  return S.object({ servers: S.array(Server).default([]).description('MCP servers managed by this plugin.').volatile() })
}

export let schemaError = ''
export const Config = await (async () => {
  try {
    const S = pickSchemaBuilder(await loadHostModule('@deepseek-ai/schemastery'))
    if (!S) throw new Error('Host schema builder is unavailable')
    return defineConfig(S)
  } catch (error) {
    schemaError = redactError(error)
    return undefined
  }
})()
