export const MAX_JSON_BODY_BYTES = 65536

export function answerJson(response, code, payload) {
  response.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

export function requestHeader(request, name) {
  const headers = request === undefined || request === null ? undefined : request.headers
  if (headers === undefined || headers === null) return ''
  const value = typeof headers.get === 'function' ? headers.get(name) : headers[name.toLowerCase()]
  return typeof value === 'string' ? value : ''
}

export function isJsonRequest(request) {
  return /^application\/json\s*(?:;|$)/i.test(requestHeader(request, 'content-type'))
}

export function readJsonBody(request, limit = MAX_JSON_BODY_BYTES) {
  return new Promise((resolve) => {
    if (request === null || typeof request.on !== 'function') {
      resolve({ error: 'Cannot read request body' })
      return
    }
    const chunks = []
    let size = 0
    let settled = false
    const finish = (result) => {
      if (!settled) {
        settled = true
        resolve(result)
      }
    }
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        finish({ error: `Request body exceeds ${limit} bytes` })
        request.resume()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (text === '') {
        finish({ value: {} })
        return
      }
      let parsed
      try {
        parsed = JSON.parse(text)
      } catch {
        finish({ error: 'Request body is not valid JSON' })
        return
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        finish({ error: 'Request body must be a JSON object' })
        return
      }
      finish({ value: parsed })
    })
    request.on('error', () => finish({ error: 'Failed to read request body' }))
    request.on('aborted', () => finish({ error: 'Failed to read request body' }))
    request.on('close', () => finish({ error: 'Failed to read request body' }))
  })
}
