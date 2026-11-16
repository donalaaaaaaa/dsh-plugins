const assert = require('node:assert/strict')

;(async () => {
  const { createExaSearchProvider, normalizeExaResponse } = await import('../lib/exa.js')

  const normalized = normalizeExaResponse({
    results: [{
      url: 'https://example.com/article',
      title: 'Example article',
      publishedDate: '2026-11-15T00:00:00Z',
      highlights: ['A useful excerpt'],
      summary: 'A longer summary',
    }],
  })
  assert.deepEqual(normalized, {
    sources: [{
      url: 'https://example.com/article',
      title: 'Example article',
      snippet: 'A useful excerpt',
      summary: 'A longer summary',
      publishedAt: '2026-11-15T00:00:00Z',
    }],
    truncated: false,
  })

  let request
  const provider = createExaSearchProvider({
    apiKey: 'exa-test-key',
    baseURL: 'https://exa.test/search',
    fetchImpl: async (url, init) => {
      request = { url, init }
      return new Response(JSON.stringify({ results: [] }), { status: 200 })
    },
  })
  assert.equal(provider.available(), true)
  assert.deepEqual(await provider.search({ query: 'DSH task processing', maxResults: 3 }), {
    sources: [],
    truncated: false,
  })
  assert.equal(request.url, 'https://exa.test/search')
  assert.equal(request.init.headers['x-api-key'], 'exa-test-key')
  assert.deepEqual(JSON.parse(request.init.body), {
    query: 'DSH task processing',
    type: 'auto',
    numResults: 3,
    contents: { highlights: true, summary: true },
  })

  const unavailable = createExaSearchProvider({ fetchImpl: async () => new Response('{}') })
  assert.equal(unavailable.available(), false)

  const storedProvider = createExaSearchProvider({
    resolveApiKey: async () => 'stored-exa-key',
    fetchImpl: async (_url, init) => {
      assert.equal(init.headers['x-api-key'], 'stored-exa-key')
      return new Response(JSON.stringify({ results: [] }), { status: 200 })
    },
  })
  assert.equal(storedProvider.available(), true)
  assert.deepEqual(await storedProvider.search({ query: 'stored key works' }), { sources: [], truncated: false })

  const failing = createExaSearchProvider({
    apiKey: 'exa-test-key',
    fetchImpl: async () => new Response(JSON.stringify({ error: 'rate limited' }), { status: 429 }),
  })
  await assert.rejects(
    failing.search({ query: 'rate limit' }),
    error => error.code === 'WEB_PROVIDER_ERROR' && /rate limited/.test(error.message),
  )

  console.log('exa provider tests passed')
})().catch(error => {
  console.error(error)
  process.exitCode = 1
})
