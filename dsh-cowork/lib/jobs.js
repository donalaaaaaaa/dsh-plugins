import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {readJSON, writeJSON, serialize} from './persistence.js'

const TERMINAL = new Set(['completed', 'failed'])
const WAITING = new Set(['waiting-idle', 'queued', 'retry-wait'])
const STAGES = new Set(['snapshotting', 'uploading', 'downloading', 'verifying', 'migrating', 'starting'])

export async function createJobs({
  root, handlers, now = Date.now, isIdle = () => true, quietMs = 60000, backupInput = () => ({}),
}) {
  const path = join(root, 'jobs.json'), lock = serialize()
  const document = await readJSON(path, {version: 1, jobs: [], triggers: []})
  if (document.version !== 1 || !Array.isArray(document.jobs) || !Array.isArray(document.triggers)) {
    throw new Error('Invalid job journal')
  }
  let active = false, closed = false
  const triggers = new Set(document.triggers)
  for (const job of document.jobs) {
    if (!TERMINAL.has(job.state) && !WAITING.has(job.state)) {
      job.state = 'queued'
      job.updatedAt = now()
    }
  }
  const save = () => writeJSON(path, document)
  const update = (job, fields) => lock(async () => {
    Object.assign(job, fields, {updatedAt: now()})
    await save()
  })
  await save()
  const service = {
    list: () => structuredClone(document.jobs).reverse(),
    get: id => structuredClone(document.jobs.find(job => job.id === id)),
    async create(kind, input = {}) {
      return lock(async () => {
        if (!['backup', 'restore'].includes(kind)) throw new Error('Invalid job kind')
        if (input.requestId) {
          const existing = document.jobs.find(job => job.kind === kind && job.input.requestId === input.requestId)
          if (existing) return structuredClone(existing)
        }
        const job = {
          id: randomUUID(), kind, input: {...(kind === 'backup' ? backupInput() : {}), ...input},
          state: kind === 'backup' ? 'waiting-idle' : 'queued',
          createdAt: now(), updatedAt: now(), notBefore: now() + (kind === 'backup' ? quietMs : 0), attempts: 0,
        }
        document.jobs.push(job)
        await save()
        return structuredClone(job)
      })
    },
    async enqueueBackup(trigger) {
      return lock(async () => {
        const key = `${trigger.sessionId}:${trigger.seq}`
        if (triggers.has(key)) return
        const input = backupInput()
        // Once created, a snapshot fixes the changes this job can acknowledge.
        let job = document.jobs.find(job => job.kind === 'backup' && !job.snapshot &&
          ['waiting-idle', 'queued'].includes(job.state) && job.input.remote === input.remote)
        if (!job) {
          job = {id: randomUUID(), kind: 'backup', input: {...input, triggers: []},
            state: 'waiting-idle', createdAt: now(), updatedAt: now(), attempts: 0}
          document.jobs.push(job)
        }
        job.input.triggers ??= []
        job.input.triggers.push(trigger)
        job.notBefore = now() + quietMs
        job.updatedAt = now()
        document.triggers.push(key)
        triggers.add(key)
        await save()
      })
    },
    async retry(id) {
      return lock(async () => {
        const job = document.jobs.find(job => job.id === id)
        if (!job || !['failed', 'retry-wait'].includes(job.state)) throw new Error('Job cannot be retried')
        Object.assign(job, {state: 'queued', nextAttemptAt: 0, notBefore: now(),
          error: undefined, attempts: 0, updatedAt: now()})
        await save()
        return structuredClone(job)
      })
    },
    async tick() {
      if (active || closed) return
      // Claim before awaiting; a slow idle check must not admit another tick.
      active = true
      try {
        const ready = document.jobs.filter(item => WAITING.has(item.state) &&
          (item.nextAttemptAt || item.notBefore || 0) <= now())
        if (!ready.length) return
        const idle = ready.some(item => item.kind === 'backup') ? await isIdle() : false
        const job = ready.find(item => item.kind !== 'backup' || idle)
        if (!job || closed) return
        await update(job, {state: job.kind === 'backup' ? 'snapshotting' : 'downloading',
          attempts: job.attempts + 1, error: undefined})
        try {
          if (!handlers[job.kind]) throw new Error('Handler unavailable')
          const result = await handlers[job.kind](structuredClone(job), async (state, fields = {}) => {
            if (!STAGES.has(state)) throw new Error('Invalid stage')
            await update(job, {...fields, state})
          })
          await update(job, {state: 'completed', result, completedAt: now()})
        } catch (error) {
          const delays = [60000, 300000, 900000]
          await update(job, {state: job.attempts <= delays.length ? 'retry-wait' : 'failed',
            nextAttemptAt: now() + (delays[job.attempts - 1] || 0), error: error.publicMessage || error.message})
        }
      } finally {
        active = false
      }
    },
    async close() {
      closed = true
      while (active) await new Promise(resolve => setTimeout(resolve, 25))
      await lock(async () => {})
    },
  }
  return service
}
