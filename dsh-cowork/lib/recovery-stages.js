import {access, mkdir, mkdtemp, rename, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {readJSON, writeJSON} from './persistence.js'

// Publish a stage only after its builder and durable marker complete.
export async function commitStage(root, name, identity, build) {
  if (!/^[a-z-]+$/.test(name)) throw new Error('Invalid recovery stage')
  await mkdir(root, {recursive: true, mode: 0o700})
  const target = join(root, name), marker = await readJSON(join(target, '.complete.json'), null)
  if (marker) {
    if (marker.identity !== identity) throw new Error('Recovery stage identity mismatch')
    return target
  }
  try {
    await access(target)
    // Retain legacy/incomplete output as evidence; never reuse it as verified data.
    await rename(target, join(root, `${name}.incomplete-${randomUUID()}`))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const staging = await mkdtemp(join(root, `${name}.partial-`))
  try {
    await build(staging)
    await writeJSON(join(staging, '.complete.json'), {version: 1, identity})
    await rename(staging, target)
    return target
  } catch (error) {
    // Only the fresh temporary directory created by this invocation is removed.
    await rm(staging, {recursive: true, force: true}).catch(() => {})
    throw error
  }
}
