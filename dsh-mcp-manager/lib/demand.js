// A demand lease belongs to this manager instance. Restarting the host always
// returns an on-demand server to standby, irrespective of its last activity.
export const DEFAULT_IDLE_MS = 5 * 60 * 1000

export function createDemandLeases(onIdle, idleMs = DEFAULT_IDLE_MS, now = Date.now) {
  const leases = new Map()
  function release(id) {
    clearTimeout(leases.get(id)?.timer)
    leases.delete(id)
  }
  function arm(id, lease) {
    clearTimeout(lease.timer)
    if (lease.calls || !idleMs) {
      lease.expiresAt = undefined
      return
    }
    lease.expiresAt = now() + idleMs
    lease.timer = setTimeout(() => {
      if (leases.get(id) !== lease || lease.calls) return
      release(id)
      onIdle()
    }, idleMs)
    lease.timer.unref?.()
  }
  function activate(id) {
    const lease = leases.get(id) || { calls: 0, timer: undefined, expiresAt: undefined }
    leases.set(id, lease)
    arm(id, lease)
    return lease
  }
  function begin(id) {
    const lease = leases.get(id)
    if (!lease) throw new Error('MCP activation has been released')
    clearTimeout(lease.timer)
    lease.expiresAt = undefined
    lease.calls++
    return lease
  }
  function end(id, lease) {
    if (leases.get(id) !== lease) return
    lease.calls--
    arm(id, lease)
  }
  function retain(servers) {
    for (const id of leases.keys()) {
      if (!servers.some(server => server.id === id && server.enabled && server.activationMode === 'on_demand')) release(id)
    }
  }
  return { activate, release, begin, end, retain, get: id => leases.get(id), clear: () => { for (const id of leases.keys()) release(id) } }
}
