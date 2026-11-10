export const MAX_JSON_BODY_BYTES = 65536

export function answerJson(response, code, payload) {
  if (response.destroyed || response.writableEnded) return
  response.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  response.end(JSON.stringify(payload))
}

export function requestHeader(request, name) {
  const headers = request?.headers
  if (headers === undefined || headers === null) return ''
  const value = typeof headers.get === 'function'
    ? headers.get(name)
    : headers[name.toLowerCase()] ?? Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1]
  return typeof value === 'string' ? value : ''
}

export function isJsonRequest(request) {
  const type = requestHeader(request, 'content-type')
  return !/[\u0000-\u0008\u000a-\u001f\u007f]/.test(type) && /^application\/json[ \t]*(?:;[^\r\n]*)?$/i.test(type)
}

/** This is CSRF defense, not authentication; the route must also enforce host access. */
export function isSameOriginRequest(request, advertisedUrl) {
  const site = requestHeader(request, 'sec-fetch-site').toLowerCase()
  if (site && site !== 'same-origin' && site !== 'none') return false
  const origin = requestHeader(request, 'origin')
  if (!origin) return true // Native clients need the same host authentication.
  if (origin === 'null' || /[\s\\]/.test(origin)) return false
  const host = requestHeader(request, 'host')
  if (!host || /[\s\\/@]/.test(host)) return false
  try {
    const parsed = new URL(origin)
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) return false
    const protocol = request.socket?.encrypted ? 'https:' : 'http:'
    const expected = new URL(advertisedUrl || `${protocol}//${host}`)
    return ['http:', 'https:'].includes(expected.protocol) && parsed.origin === expected.origin
  } catch {
    return false
  }
}

export function readJsonBody(request, limit = MAX_JSON_BODY_BYTES) {
  return new Promise((resolve) => {
    const failed = (error, errorCode = 'body_read_error', httpStatus = 400) => ({ error, errorCode, httpStatus })
    if (!request || typeof request.on !== 'function') {
      resolve(failed('Cannot read request body'))
      return
    }
    if (!Number.isSafeInteger(limit) || limit < 1) {
      resolve(failed('Invalid request body limit'))
      return
    }
    const chunks = []
    let size = 0
    let settled = false
    const cleanup = (preserveFailureGuard = false) => {
      if (typeof request.removeListener !== 'function') return
      for (const [event, listener] of listeners) {
        if (preserveFailureGuard && (event === 'error' || event === 'close')) continue
        request.removeListener(event, listener)
      }
    }
    const finish = (result, terminal = true) => {
      if (!settled) {
        settled = true
        chunks.length = 0
        resolve(result)
      }
      cleanup(!terminal)
    }
    const onData = (chunk) => {
      if (settled) return
      let bytes
      try {
        bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      } catch {
        finish(failed('Failed to read request body'), false)
        request.resume?.()
        return
      }
      size += bytes.length
      if (size > limit) {
        // Stop retaining bytes, but keep a harmless error listener while draining.
        finish(failed(`Request body exceeds ${limit} bytes`, 'body_too_large', 413), false)
        request.resume?.()
        return
      }
      chunks.push(bytes)
    }
    const onEnd = () => {
      if (settled) { cleanup(); return }
      let text
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)).trim()
      } catch {
        finish(failed('Request body must be valid UTF-8 JSON', 'invalid_json'))
        return
      }
      if (text === '') { finish({ value: {} }); return }
      let parsed
      try {
        parsed = JSON.parse(text)
      } catch {
        finish(failed('Request body is not valid JSON', 'invalid_json'))
        return
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        finish(failed('Request body must be a JSON object', 'invalid_body'))
        return
      }
      finish({ value: parsed })
    }
    const onFailure = () => finish(failed('Failed to read request body'))
    const onAborted = () => finish(failed('Failed to read request body'), false)
    const listeners = [['data', onData], ['end', onEnd], ['error', onFailure], ['aborted', onAborted], ['close', onFailure]]
    for (const [event, listener] of listeners) request.on(event, listener)
    if (request.destroyed || request.readableEnded) onFailure()
  })
}
