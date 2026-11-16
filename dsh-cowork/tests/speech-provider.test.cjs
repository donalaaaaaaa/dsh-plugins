const assert = require('node:assert/strict')

function wavBytes(seconds = 1) {
  const samples = 16000 * seconds
  const bytes = Buffer.alloc(44 + samples * 2)
  bytes.write('RIFF', 0, 'ascii')
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8, 'ascii')
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(16000, 24)
  bytes.writeUInt32LE(32000, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36, 'ascii')
  bytes.writeUInt32LE(bytes.length - 44, 40)
  return new Uint8Array(bytes)
}

;(async () => {
  const { createDeepSeekSpeechProvider } = await import('../lib/speech.js')
  const audio = wavBytes(1)
  let request
  const provider = createDeepSeekSpeechProvider({
    apiKey: 'deepseek-test-key',
    baseURL: 'https://deepseek.test/v1/tools/asr',
    fetchImpl: async (url, init) => {
      request = { url, init }
      return new Response(JSON.stringify({ text: '上海今天的天气怎么样？', duration_ms: 1000 }), { status: 200 })
    },
  })

  assert.equal(provider.info.id, 'deepseek-api')
  assert.equal(provider.info.location, 'cloud')
  const result = await provider.transcribe({ audio, language: 'auto' }, new AbortController().signal)
  assert.equal(result.text, '上海今天的天气怎么样？')
  assert.equal(result.audioSeconds, 1)
  assert.equal(request.url, 'https://deepseek.test/v1/tools/asr')
  assert.equal(request.init.headers.Authorization, 'Bearer deepseek-test-key')
  assert.equal(request.init.body.get('file').name, 'speech.wav')
  assert.deepEqual(new Uint8Array(await request.init.body.get('file').arrayBuffer()), audio)

  const storedProvider = createDeepSeekSpeechProvider({
    resolveApiKey: async () => 'stored-deepseek-key',
    fetchImpl: async (_url, init) => {
      assert.equal(init.headers.Authorization, 'Bearer stored-deepseek-key')
      return new Response(JSON.stringify({ text: 'stored key works', duration_ms: 1000 }), { status: 200 })
    },
  })
  assert.equal((await storedProvider.transcribe({ audio, language: 'auto' }, new AbortController().signal)).text, 'stored key works')

  const missing = createDeepSeekSpeechProvider({ fetchImpl: async () => new Response('{}') })
  await assert.rejects(
    missing.transcribe({ audio, language: 'auto' }, new AbortController().signal),
    error => error.code === 'SPEECH_NOT_CONFIGURED',
  )

  console.log('speech provider tests passed')
})().catch(error => {
  console.error(error)
  process.exitCode = 1
})
