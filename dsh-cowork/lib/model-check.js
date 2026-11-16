function failureCategory(error) {
  const text = String(error?.message || error?.code || error || '')
  if (/401|403|auth|credential|api.?key/i.test(text)) return 'authentication'
  if (/429|rate.?limit/i.test(text)) return 'rate-limit'
  if (/timeout|timed.?out|524|aborted/i.test(text)) return 'timeout'
  if (/ECONN|ENOTFOUND|fetch failed|network/i.test(text)) return 'network'
  return 'provider'
}

export async function checkModel(ctx, sessionId) {
  const started = Date.now()
  const selection = (sessionId && ctx.agents.get(sessionId)?.model.current()) ||
    ctx.agentDefaultModel.currentSelection()
  try {
    if (!selection?.provider || !selection.model) throw new Error('Model is not configured')
    const signal = AbortSignal.timeout(60000)
    // DSH 0.2.2-rc.3 LlmRuntime.prepareCall binds the selected adapter and validates controls.
    const prepared = await ctx.llm.prepareCall({...selection, maxTokens: 256}, signal)
    let text = '', finish
    for await (const chunk of prepared.stream({...prepared.config, signal,
      messages: [{role: 'user', content: [{type: 'text', text: 'Reply only OK.'}]}]})) {
      if (chunk.type === 'text-delta') text += chunk.text
      if (chunk.type === 'finish') finish = chunk.reason
    }
    if (finish?.kind === 'error' || finish?.kind === 'aborted') {
      throw new Error(finish.failure?.message || finish.failure?.code || finish.kind)
    }
    if (!text.trim() || !finish) throw new Error('Model returned no complete text response')
    return {provider: 'model', selection, ok: true, durationMs: Date.now() - started}
  } catch (error) {
    const category = failureCategory(error)
    const messages = {authentication: '认证失败，请检查该模型的凭据。', timeout: '模型请求超时，请稍后重试。',
      'rate-limit': '模型限流，请稍后重试。', network: '无法连接模型服务，请检查网络。',
      provider: '模型请求失败，请查看该模型的配置与服务状态。'}
    return {provider: 'model', selection, ok: false, category, error: messages[category],
      durationMs: Date.now() - started}
  }
}
