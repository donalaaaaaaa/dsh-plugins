import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { answerJson, requestHeader, isJsonRequest, isSameOriginRequest, readJsonBody } from '../lib/http.js'

function request(headers = {}) {
  const stream = new EventEmitter()
  stream.headers = headers
  stream.resumes = 0
  stream.resume = () => { stream.resumes += 1 }
  return stream
}

async function parse(text, limit = undefined) {
  const stream = request()
  const result = readJsonBody(stream, limit)
  stream.emit('data', text)
  stream.emit('end')
  return result
}

test('JSON body reader handles Buffer, string and byte array chunks', async () => {
  assert.deepEqual(await parse(Buffer.from('{"key":"value"}')), { value: { key: 'value' } })
  assert.deepEqual(await parse('{"key":"你好"}'), { value: { key: '你好' } })
  assert.deepEqual(await parse(new Uint8Array(Buffer.from('{"key":1}'))), { value: { key: 1 } })
  assert.deepEqual(await parse('   '), { value: {} })
})

test('body limits count UTF-8 bytes rather than string character length', async () => {
  const body = '{"x":"你好"}'
  assert.ok(body.length < Buffer.byteLength(body))
  const result = await parse(body, body.length)
  assert.equal(result.errorCode, 'body_too_large')
  assert.equal(result.httpStatus, 413)
  assert.deepEqual(await parse(body, Buffer.byteLength(body)), { value: { x: '你好' } })
})

test('oversized requests settle once, discard later chunks and drain safely', async () => {
  const stream = request()
  const result = readJsonBody(stream, 8)
  stream.emit('data', Buffer.alloc(20))
  stream.emit('data', Buffer.alloc(1000))
  stream.emit('data', {}) // Must not attempt to parse chunks after settlement.
  stream.emit('error', new Error('later stream error'))
  stream.emit('end')
  assert.equal((await result).errorCode, 'body_too_large')
  assert.equal(stream.resumes, 1)
  assert.equal(stream.listenerCount('data'), 0)
})

test('invalid JSON and non-object JSON get stable typed failures', async () => {
  assert.equal((await parse('{')).errorCode, 'invalid_json')
  const invalidUtf8 = Buffer.concat([Buffer.from('{"x":"'), Buffer.from([0xff]), Buffer.from('"}')])
  assert.equal((await parse(invalidUtf8)).errorCode, 'invalid_json')
  for (const text of ['null', '[]', '1', 'true', '"string"']) assert.equal((await parse(text)).errorCode, 'invalid_body')
})

test('unreadable, aborted and closed streams settle without escaping exceptions', async () => {
  for (const value of [undefined, null, {}]) assert.equal((await readJsonBody(value)).errorCode, 'body_read_error')
  for (const event of ['aborted', 'close', 'error']) {
    const stream = request()
    const result = readJsonBody(stream)
    stream.emit(event, new Error('private detail'))
    assert.equal((await result).errorCode, 'body_read_error')
    assert.equal(stream.listenerCount('data'), 0)
  }
  const aborted = request()
  const abortedResult = readJsonBody(aborted)
  aborted.emit('aborted')
  assert.doesNotThrow(() => aborted.emit('error', new Error('ECONNRESET')))
  aborted.emit('close')
  assert.equal((await abortedResult).errorCode, 'body_read_error')
  assert.equal(aborted.listenerCount('error'), 0)
  const stream = request()
  const result = readJsonBody(stream)
  stream.emit('data', {})
  stream.emit('end')
  assert.equal((await result).errorCode, 'body_read_error')
})

test('request header adapters support Node and Fetch shapes but reject arrays', () => {
  assert.equal(requestHeader({ headers: { 'Content-Type': 'application/json' } }, 'content-type'), 'application/json')
  assert.equal(requestHeader({ headers: new Headers({ 'Content-Type': 'application/json' }) }, 'content-type'), 'application/json')
  assert.equal(requestHeader({ headers: { 'content-type': ['application/json'] } }, 'content-type'), '')
  assert.equal(requestHeader(undefined, 'content-type'), '')
  for (const type of ['application/json', 'application/json; charset=utf-8', 'Application/JSON ; charset=utf-8']) assert.equal(isJsonRequest({ headers: { 'content-type': type } }), true)
  for (const type of ['application/jsonp', 'text/plain', 'application/json\n; charset=utf-8', 'application/json extra', 'application/json\n', 'application/json; charset=utf-8\0']) assert.equal(isJsonRequest({ headers: { 'content-type': type } }), false)
})

test('CSRF defense compares scheme, host and port and does not claim authentication', () => {
  const same = { headers: { origin: 'http://127.0.0.1:50260', host: '127.0.0.1:50260', 'sec-fetch-site': 'same-origin' } }
  assert.equal(isSameOriginRequest(same), true)
  assert.equal(isSameOriginRequest({ headers: { host: '127.0.0.1:50260' } }), true)
  for (const headers of [
    { ...same.headers, origin: 'http://evil.test' },
    { ...same.headers, origin: 'https://127.0.0.1:50260' },
    { ...same.headers, origin: 'http://127.0.0.1:50261' },
    { ...same.headers, origin: 'null' },
    { ...same.headers, origin: 'http://user:pass@127.0.0.1:50260' },
    { ...same.headers, origin: 'http://127.0.0.1:50260/path' },
    { ...same.headers, 'sec-fetch-site': 'cross-site' },
    { ...same.headers, 'sec-fetch-site': 'same-site' },
  ]) assert.equal(isSameOriginRequest({ headers }), false)
  assert.equal(isSameOriginRequest({ headers: { origin: 'https://example.test', host: 'example.test' }, socket: { encrypted: true } }), true)
  const proxyRequest = { headers: { origin: 'https://public.test', host: 'public.test', 'sec-fetch-site': 'same-origin' }, socket: { encrypted: false } }
  assert.equal(isSameOriginRequest(proxyRequest, 'https://public.test/prefix/'), true)
  assert.equal(isSameOriginRequest(proxyRequest, 'https://other.test/prefix/'), false)
  assert.equal(isSameOriginRequest({ headers: { origin: 'https://public.test', host: 'public.test', 'x-forwarded-proto': 'https' } }), false)
})

test('JSON responses are no-store, nosniff and do not write to closed responses', () => {
  const response = { writeHead(code, headers) { this.code = code; this.headers = headers }, end(body) { this.body = body } }
  answerJson(response, 413, { ok: false })
  assert.equal(response.code, 413)
  assert.equal(response.headers['cache-control'], 'no-store')
  assert.equal(response.headers['x-content-type-options'], 'nosniff')
  assert.deepEqual(JSON.parse(response.body), { ok: false })
  response.destroyed = true
  answerJson(response, 200, { ok: true })
  assert.equal(response.code, 413)
})
