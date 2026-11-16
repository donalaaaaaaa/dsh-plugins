import test from 'node:test'
import assert from 'node:assert/strict'
import {checkModel} from '../lib/model-check.js'

test('connection checks use the requested native session model and classify provider failure', async () => {
  let sent
  const ctx = {
    agentDefaultModel: {currentSelection: () => ({provider: 'default', model: 'default-model'})},
    agents: {get: () => ({model: {current: () => ({provider: 'chosen', model: 'chosen-model'})}})},
    llm: {prepareCall: async config => ({config, stream: async function* (request) {
      sent = request
      yield {type: 'text-delta', text: 'OK'}
      yield {type: 'finish', reason: {kind: 'stop'}}
    }})},
  }
  assert.equal((await checkModel(ctx, 'session-test')).ok, true)
  assert.equal(sent.provider, 'chosen')
  assert.equal(sent.model, 'chosen-model')
  ctx.llm.prepareCall = async config => ({config, stream: async function* () {
    yield {type: 'finish', reason: {kind: 'error', failure: {message: 'HTTP 524', code: 'upstream'}}}
  }})
  const result = await checkModel(ctx)
  assert.equal(result.ok, false)
  assert.equal(result.category, 'timeout')
  assert.equal(result.selection.provider, 'default')
})
