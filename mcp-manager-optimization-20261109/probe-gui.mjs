const base = process.argv[2]
if (!base) throw new Error('Usage: probe-gui.cjs URL')
const result = []
for (const pathname of ['/', '/dsh-mcp-manager/snapshot']) {
  const response = await fetch(new URL(pathname, base), { signal: AbortSignal.timeout(10000), redirect: 'manual' })
  const text = await response.text()
  const item = { path: pathname, status: response.status, contentType: response.headers.get('content-type') }
  if (pathname === '/') {
    item.bootInjected = text.includes('__DSH_BOOT__')
    item.scripts = Array.from(text.matchAll(/<script[^>]+src=["']([^"']+)/g), m => m[1])
  } else {
    try {
      const snapshot = JSON.parse(text)
      item.ok = snapshot.ok
      item.servers = Array.isArray(snapshot.servers) ? snapshot.servers.length : null
      item.discovered = Array.isArray(snapshot.discovered) ? snapshot.discovered.length : null
      item.mcpClient = snapshot.mcpClient
      item.capabilities = snapshot.capabilities
    } catch { item.json = false }
  }
  result.push(item)
}
console.log(JSON.stringify(result, null, 2))
