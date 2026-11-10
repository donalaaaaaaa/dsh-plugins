import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const [base, source] = process.argv.slice(2)
if (!base || !source) throw new Error('Usage: probe-client-artifact.mjs URL client-source')
const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 10000)
let graph
try {
  const response = await fetch(new URL('plugins/events', base), { signal: controller.signal })
  if (!response.ok || !response.body) throw new Error(`HMR graph returned HTTP ${response.status}`)
  const reader = response.body.getReader(), decoder = new TextDecoder()
  let buffer = '', bytes = 0
  while (!graph) {
    const chunk = await reader.read()
    if (chunk.done) break
    bytes += chunk.value.byteLength
    if (bytes > 1024 * 1024) throw new Error('HMR graph exceeds probe limit')
    buffer += decoder.decode(chunk.value, { stream: true })
    let delimiter
    while ((delimiter = buffer.indexOf('\n\n')) >= 0) {
      const frame = buffer.slice(0, delimiter); buffer = buffer.slice(delimiter + 2)
      const line = frame.split('\n').find(value => value.startsWith('data: '))
      if (!line) continue
      const value = JSON.parse(line.slice(6))
      if (value.type === 'graph') graph = value.graph
    }
  }
  await reader.cancel()
} finally { clearTimeout(timer); controller.abort() }
const entry = graph?.entries?.find(row => row.id === '@local/dsh-mcp-manager')
if (!entry) throw new Error('MCP client entry is not present in the running graph')
function framedHash(domain, parts) {
  const hash = createHash('sha1').update(domain).update('\0')
  for (const part of parts) hash.update(`${Buffer.byteLength(part)}:`).update(part)
  return hash.digest('hex').slice(0, 12)
}
const revision = entry.rev
const path = `plugins/??${entry.id}/client.js&rev=${revision}`
const artifact = await fetch(new URL(path, base), { signal: AbortSignal.timeout(10000) })
const code = await artifact.text(), local = readFileSync(source, 'utf8').trim()
console.log(JSON.stringify({ package: entry.id, versionInGraph: entry.version, graphRevision: entry.rev, artifactStatus: artifact.status, artifactBytes: Buffer.byteLength(code), sourceBytes: Buffer.byteLength(local), servesCurrentClient: artifact.ok && code.includes(local), checksOwnerAuthentication: false }, null, 2))
if (!artifact.ok) process.exitCode = 1
