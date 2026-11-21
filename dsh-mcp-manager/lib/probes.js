import { redactError, signatureOf, toMcpConfig } from './servers.js'

function publicResult(result, server, oauth) {
  const clean = value => {
    const text = redactError(value, server)
    return server.authMode === 'oauth' ? oauth.redact(server, text) : text
  }
  const facts = { ok: result.ok === true, durationMs: result.durationMs, closeConfirmed: result.closeConfirmed === true }
  if (result.cleanupError !== undefined) facts.cleanupError = clean(result.cleanupError)
  if (!facts.ok) return { ...facts, stage: result.stage, error: clean(result.message) }
  // Tool names are selectable policy values. Omit a secret-bearing name instead
  // of ever letting a user save a redaction placeholder as an allowlist entry.
  const names = (result.toolNames || []).filter(name => typeof name === 'string' && clean(name) === name)
  const info = result.serverInfo
  return {
    ...facts, toolNames: names, truncated: result.truncated || names.length !== result.toolNames?.length,
    ...(info ? { serverInfo: { name: clean(info.name), version: clean(info.version) } } : {}),
  }
}

export function createProbes(ctx, client, oauth) {
  const pending = new Map(), failures = new Map()
  const available = typeof client?.probeServer === 'function' && typeof client.Config === 'function'
  function run(server) {
    const old = pending.get(server.id)
    if (old) {
      if (old.controller.signal.aborted || old.signature !== signatureOf(server)) {
        throw Object.assign(new Error('The previous diagnostic is still closing'), { errorCode: 'probe_changed' })
      }
      return old.done
    }
    const controller = new AbortController()
    const job = { controller, signature: signatureOf(server) }
    // Fill close/tool timeouts using the deployed client's own Config schema.
    const done = Promise.resolve().then(() => {
      const config = toMcpConfig(server)
      const authorized = server.authMode === 'oauth'
      return client.probeServer(authorized ? oauth.context(ctx, server) : ctx,
        client.Config(authorized ? oauth.config(server, config) : config), { signal: controller.signal })
    })
      .then(raw => {
        const result = publicResult(raw, server, oauth)
        if (!result.closeConfirmed || result.cleanupError !== undefined) {
          failures.set(server.serverName, { id: server.id, serverName: server.serverName, errorCode: 'probe_cleanup_failed',
            error: result.cleanupError || 'Diagnostic transport closure could not be confirmed' })
        }
        if (controller.signal.aborted) throw Object.assign(new Error('The diagnostic was canceled'), { errorCode: 'probe_changed' })
        return result
      }).finally(() => pending.delete(server.id))
    job.done = done
    pending.set(server.id, job)
    return done
  }
  function cancelChanged(servers) {
    for (const [id, job] of pending) {
      const current = servers.find(server => server.id === id)
      if (!current || signatureOf(current) !== job.signature) job.controller.abort()
    }
  }
  async function dispose() {
    for (const job of pending.values()) job.controller.abort()
    await Promise.allSettled(Array.from(pending.values(), job => job.done))
  }
  return { run, available, failures, cancelChanged, dispose, cancel: id => pending.get(id)?.controller.abort() }
}
