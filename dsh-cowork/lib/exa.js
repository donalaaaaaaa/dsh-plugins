export const EXA_PROVIDER_ID = 'exa'
export const EXA_DEFAULT_BASE_URL = 'https://api.exa.ai/search'

function defaultError(message, code, options) {
  const error = new Error(message, options)
  error.code = code
  return error
}

function firstText(value) {
  if (typeof value === 'string' && value.length > 0) return value
  if (Array.isArray(value)) {
    const text = value.filter(item => typeof item === 'string' && item.length > 0).join(' ')
    return text || undefined
  }
  return undefined
}

function validUrl(value) {
  if (typeof value !== 'string' || value.length === 0) return false
  try { return new URL(value).protocol === 'http:' || new URL(value).protocol === 'https:' } catch { return false }
}

export function normalizeExaResponse(payload) {
  const sources = []
  const seen = new Set()
  const results = Array.isArray(payload?.results) ? payload.results : []
  for (const item of results) {
    if (!validUrl(item?.url) || seen.has(item.url)) continue
    seen.add(item.url)
    const snippet = firstText(item.highlights) || firstText(item.text)
    sources.push({
      url: item.url,
      ...(typeof item.title === 'string' && item.title.length > 0 ? { title: item.title } : {}),
      ...(snippet === undefined ? {} : { snippet }),
      ...(typeof item.summary === 'string' && item.summary.length > 0 ? { summary: item.summary } : {}),
      ...(typeof item.publishedDate === 'string' && item.publishedDate.length > 0 ? { publishedAt: item.publishedDate } : {}),
    })
  }
  return { sources, truncated: false }
}

export function createExaSearchProvider({
  apiKey,
  resolveApiKey,
  baseURL = EXA_DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  createError = defaultError,
} = {}) {
  const key = typeof apiKey === 'string' ? apiKey.trim() : ''
  const endpoint = typeof baseURL === 'string' ? baseURL : EXA_DEFAULT_BASE_URL

  return {
    id: EXA_PROVIDER_ID,
    title: 'Exa',
    description: {
      en: 'Exa web search with citeable titles, excerpts, summaries, and publication dates. Requires EXA_API_KEY.',
      zh: '使用 Exa 网页搜索，并返回可引用的标题、摘录、摘要和发布日期。需要 EXA_API_KEY。',
    },
    available() {
      return (key.length > 0 || typeof resolveApiKey === 'function')
        && typeof fetchImpl === 'function' && validUrl(endpoint)
    },
    async ready() {
      if (!this.available()) return false
      if (key.length > 0) return true
      return Boolean(await resolveApiKey())
    },
    async search(request, signal) {
      if (!this.available()) throw createError('Exa search is not configured; set EXA_API_KEY', 'WEB_PROVIDER_UNAVAILABLE')
      if (signal?.aborted) throw createError('Exa search aborted', 'WEB_ABORTED')
      const resolvedKey = key || await resolveApiKey?.() || ''
      if (resolvedKey.length === 0) throw createError('Exa search is not configured; set EXA_API_KEY', 'WEB_PROVIDER_UNAVAILABLE')
      const count = Math.max(1, Math.min(100, Math.trunc(request.maxResults ?? 10)))
      let response
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          redirect: 'error',
          headers: {
            'x-api-key': resolvedKey,
            'content-type': 'application/json',
            accept: 'application/json',
          },
          body: JSON.stringify({
            query: request.query,
            type: 'auto',
            numResults: count,
            contents: { highlights: true, summary: true },
          }),
          ...(signal === undefined ? {} : { signal }),
        })
      } catch (error) {
        if (signal?.aborted) throw createError('Exa search aborted', 'WEB_ABORTED', { cause: error })
        throw createError(`Exa search request failed: ${String(error)}`, 'WEB_PROVIDER_ERROR', { cause: error })
      }
      let payload
      try { payload = await response.json() } catch (error) {
        throw createError('Exa returned an invalid response body', 'WEB_PROVIDER_ERROR', { cause: error })
      }
      if (!response.ok) {
        const detail = typeof payload?.error === 'string' ? payload.error : `HTTP ${response.status}`
        throw createError(`Exa search failed: ${detail}`, 'WEB_PROVIDER_ERROR')
      }
      return normalizeExaResponse(payload)
    },
  }
}
