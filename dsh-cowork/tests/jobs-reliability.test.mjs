import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createJobs} from '../lib/jobs.js'

async function fixture(t, options) {
  const root = await mkdtemp(join(tmpdir(), 'cowork-job-reliability-'))
  const jobs = await createJobs({root, quietMs: 0, ...options})
  t.after(async () => { await jobs.close(); await rm(root, {recursive: true, force: true}) })
  return {root, jobs}
}

test('overlapping ticks claim a backup once, including an asynchronous idle check', async t => {
  let executions = 0
  const {jobs} = await fixture(t, {
    isIdle: async () => { await new Promise(resolve => setTimeout(resolve, 20)); return true },
    handlers: {backup: async () => { executions++; await new Promise(resolve => setTimeout(resolve, 30)) }},
  })
  await jobs.create('backup')
  await Promise.all([jobs.tick(), jobs.tick(), jobs.tick()])
  assert.equal(executions, 1)
})

test('a retried snapshot never absorbs a later task trigger', async t => {
  let fail = true
  const uploads = []
  const {jobs} = await fixture(t, {handlers: {backup: async (job, stage) => {
    const snapshot = job.snapshot || {id: `sequence-${job.input.triggers[0].seq}`}
    await stage('uploading', {snapshot})
    if (fail) { fail = false; throw new Error('offline') }
    uploads.push({snapshot: snapshot.id, seqs: job.input.triggers.map(trigger => trigger.seq)})
  }}})
  await jobs.enqueueBackup({sessionId: 's', seq: 1})
  await jobs.tick()
  await jobs.retry(jobs.list()[0].id)
  await jobs.enqueueBackup({sessionId: 's', seq: 2})
  assert.equal(jobs.list().length, 2)
  await jobs.tick()
  await jobs.tick()
  assert.deepEqual(uploads, [
    {snapshot: 'sequence-1', seqs: [1]},
    {snapshot: 'sequence-2', seqs: [2]},
  ])
})

test('a waiting backup does not prevent a ready restore', async t => {
  const executions = []
  const {jobs} = await fixture(t, {isIdle: async () => false, handlers: {
    backup: async () => executions.push('backup'),
    restore: async () => executions.push('restore'),
  }})
  await jobs.create('backup')
  await jobs.create('restore', {snapshotId: 'sample'})
  await jobs.tick()
  assert.deepEqual(executions, ['restore'])
})

test('an idle-check error releases the scheduler', async t => {
  let first = true, executions = 0
  const {jobs} = await fixture(t, {
    isIdle: async () => { if (first) { first = false; throw new Error('temporary') } return true },
    handlers: {backup: async () => { executions++ }},
  })
  await jobs.create('backup')
  await jobs.tick().catch(() => {})
  await jobs.tick()
  assert.equal(executions, 1)
})
