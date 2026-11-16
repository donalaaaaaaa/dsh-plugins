export const DEEPSEEK_SPEECH_PROVIDER_ID = 'deepseek-api'
export const DEEPSEEK_ASR_DEFAULT_BASE_URL = 'https://api.deepseek.com/v1/tools/asr'

const DEEPSEEK_SPEECH_LANGUAGES = [
  'auto', 'zh', 'yue', 'en', 'ja', 'ko', 'de', 'fr', 'es', 'pt', 'it', 'ru',
  'ar', 'hi', 'id', 'vi', 'th', 'tr', 'ms', 'fil', 'pl', 'hu',
]

function createError(message, code, options) {
  const error = new Error(message, options)
  error.code = code
  return error
}

function wavSeconds(audio) {
  if (audio.length < 44) return 0
  const dataBytes = new DataView(audio.buffer, audio.byteOffset, audio.byteLength).getUint32(40, true)
  return dataBytes / 32000
}

function now() {
  return typeof globalThis.performance?.now === 'function' ? globalThis.performance.now() : Date.now()
}

export function createDeepSeekSpeechProvider({
  apiKey,
  resolveApiKey,
  baseURL = DEEPSEEK_ASR_DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  createError: makeError = createError,
} = {}) {
  const key = typeof apiKey === 'string' ? apiKey.trim() : ''
  const endpoint = typeof baseURL === 'string' ? baseURL : DEEPSEEK_ASR_DEFAULT_BASE_URL

  return {
    info: {
      id: DEEPSEEK_SPEECH_PROVIDER_ID,
      name: 'DeepSeek Speech-to-Text API',
      location: 'cloud',
      languages: DEEPSEEK_SPEECH_LANGUAGES,
    },
    async transcribe(input, signal) {
      if ((key.length === 0 && typeof resolveApiKey !== 'function') || typeof fetchImpl !== 'function') {
        throw makeError('DeepSeek Speech-to-Text is not configured; set DEEPSEEK_API_KEY', 'SPEECH_NOT_CONFIGURED')
      }
      const resolvedKey = key || await resolveApiKey?.() || ''
      if (resolvedKey.length === 0) {
        throw makeError('DeepSeek Speech-to-Text is not configured; set DEEPSEEK_API_KEY', 'SPEECH_NOT_CONFIGURED')
      }
      signal?.throwIfAborted?.()
      const started = now()
      const form = new FormData()
      form.append('file', new Blob([input.audio], { type: 'audio/wav' }), 'speech.wav')
      let response
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          redirect: 'error',
          headers: { Authorization: `Bearer ${resolvedKey}`, accept: 'application/json' },
          body: form,
          ...(signal === undefined ? {} : { signal }),
        })
      } catch (error) {
        if (signal?.aborted) throw makeError('DeepSeek Speech-to-Text request aborted', 'SPEECH_ABORTED', { cause: error })
        throw makeError(`DeepSeek Speech-to-Text request failed: ${String(error)}`, 'SPEECH_PROVIDER_ERROR', { cause: error })
      }
      let payload
      try { payload = await response.json() } catch (error) {
        throw makeError('DeepSeek Speech-to-Text returned an invalid response body', 'SPEECH_PROVIDER_ERROR', { cause: error })
      }
      if (!response.ok) {
        const detail = typeof payload?.error === 'string' ? payload.error : `HTTP ${response.status}`
        throw makeError(`DeepSeek Speech-to-Text failed: ${detail}`, 'SPEECH_PROVIDER_ERROR')
      }
      if (typeof payload?.text !== 'string') {
        throw makeError('DeepSeek Speech-to-Text response did not contain text', 'SPEECH_PROVIDER_ERROR')
      }
      const audioSeconds = Number.isFinite(payload.duration_ms)
        ? Math.max(0, payload.duration_ms / 1000)
        : wavSeconds(input.audio)
      return {
        text: payload.text,
        audioSeconds,
        inferenceSeconds: Math.max(0, (now() - started) / 1000),
      }
    },
  }
}
