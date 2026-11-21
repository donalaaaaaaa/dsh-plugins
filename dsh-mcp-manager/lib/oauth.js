import { createHash, randomBytes } from 'node:crypto'
import { loadHostModule } from './host.js'

const WAIT_MS = 10 * 60_000
const hash = value => createHash('sha256').update(value).digest('hex')
const nonce = () => randomBytes(32).toString('base64url')
export class OAuthError extends Error {
  constructor(errorCode, message) { super(message); this.name = 'OAuthError'; this.errorCode = errorCode }
}
const safeError = (errorCode, message) => new OAuthError(errorCode, message)

function endpoint(value, resource) {
  let url
  try { url = new URL(value) } catch {}
  const loopback = url && ['localhost', '[::1]', '127.0.0.1'].includes(url.hostname)
  const allowHttp = loopback && (!resource || new URL(resource).protocol !== 'https:')
  if (!url || url.username || url.password || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && allowHttp))) {
    throw safeError('oauth_invalid_endpoint', 'OAuth requires HTTPS or a loopback HTTP endpoint without user information or fragments.')
  }
  return url
}

function binding(server) {
  return JSON.stringify([server.id, endpoint(server.url).href, server.oauthClientId || ''])
}

function expiry(tokens, now) {
  if (!tokens || typeof tokens.access_token !== 'string' || !tokens.access_token ||
      !/^bearer$/i.test(tokens.token_type) || /[\s\x00-\x1f\x7f]/.test(tokens.access_token)) {
    throw safeError('oauth_invalid_token', 'The authorization server did not issue a usable bearer token.')
  }
  if (tokens.expires_in === undefined) return {}
  if (!(Number.isSafeInteger(tokens.expires_in) && tokens.expires_in > 0 && Number.isSafeInteger(now + tokens.expires_in * 1000))) {
    throw safeError('oauth_invalid_token', 'The authorization server issued an expired token.')
  }
  const ttl = tokens.expires_in * 1000
  return { expiresAt: now + ttl, refreshAt: now + ttl - Math.min(30_000, ttl / 5) }
}

function payloadOf(record, key) {
  const payload = record?.kind === 'grant' && record.payload
  return payload?.binding === key && payload.version === 1 ? payload : undefined
}

function blockedGrant(grant) {
  // Keep the registration for a new consent flow, never the rejected tokens.
  const { tokens, expiresAt, refreshAt, ...registration } = grant
  return { kind: 'grant', payload: { ...registration, blocked: true } }
}

export function createOAuth(ctx, { getServer, onChange = () => {}, sdk: suppliedSdk, fetchFn = fetch, now = Date.now, profileScope } = {}) {
  const entries = new Map()
  const pending = new Map()
  const removing = new Map()
  const knownSecrets = new Map()
  const lifetime = new AbortController()
  let sdkJob
  let credentialScope
  const sdk = () => suppliedSdk || (sdkJob ??= loadHostModule('@modelcontextprotocol/client', '@deepseek-ai/dsh-mcp-client'))
  const store = () => ctx.get?.('credentials')
  const available = () => {
    const storage = store()
    return ['readRecord', 'modifyRecord', 'deleteRecord'].every(method => typeof storage?.[method] === 'function')
  }
  const fetchFor = resource => (url, init = {}) => fetchFn(endpoint(url, resource).href, {
    ...init, redirect: 'error', signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(15_000), ...(init.signal ? [init.signal] : [])]),
  })
  const active = state => {
    if (lifetime.signal.aborted || entries.get(state.id) !== state) return false
    if (!getServer) return true
    const server = getServer(state.id)
    return server?.authMode === 'oauth' && binding(server) === state.binding
  }
  const assertCurrent = state => {
    if (!active(state)) throw safeError('oauth_changed', 'This OAuth configuration changed. Start authorization again.')
  }
  const notify = (state, value) => {
    if (state.status === value) return
    state.status = value
    onChange(state.id)
  }
  const signalToken = state => ctx.emit?.('credentials/reference-updated', state.ref)
  function cancelPending(state) {
    if (!state.attempt) return
    clearTimeout(state.attempt.timer)
    pending.delete(state.attempt.state)
    state.attempt = undefined
  }
  function drop(state) {
    cancelPending(state)
    clearTimeout(state.timer)
    clearTimeout(state.loadRetry)
    entries.delete(state.id)
  }
  function removeGrant(state) {
    drop(state)
    // The key includes the endpoint/client binding, so cleanup of an old
    // address cannot delete a grant for a newly edited address. Reopening
    // the exact same address also waits for its outstanding deletion.
    const key = state.recordKey
    if (removing.has(key)) return removing.get(key)
    if (!available()) return Promise.reject(safeError('oauth_unavailable', 'The host credential store is unavailable.'))
    const done = store().deleteRecord(key).catch(() => {
      throw safeError('oauth_disconnect_failed', 'The host could not remove the old OAuth grant.')
    }).finally(() => removing.delete(key))
    removing.set(key, done)
    return done
  }
  function schedule(state, delay) {
    clearTimeout(state.timer)
    if (delay === undefined || !active(state)) return
    state.timer = setTimeout(() => {
      if (active(state)) void refresh(state).catch(() => {})
    }, Math.min(2_147_483_647, Math.max(1, delay)))
    state.timer.unref?.()
  }
  function adopt(state, grant) {
    if (!active(state)) return
    const old = state.grant?.tokens?.access_token
    state.grant = grant
    if (grant?.tokens) {
      const secrets = knownSecrets.get(state.id) ?? new Set()
      for (const token of [grant.tokens.access_token, grant.tokens.refresh_token, grant.client?.client_secret]) {
        if (typeof token === 'string' && token) { secrets.add(token); secrets.add(encodeURIComponent(token.toWellFormed())) }
      }
      knownSecrets.set(state.id, secrets)
    }
    const expired = grant?.expiresAt !== undefined && grant.expiresAt <= now()
    notify(state, state.attempt ? 'pending' : !grant ? 'signed_out' : grant.blocked || expired ? 'reauth_required' : 'authorized')
    const due = grant?.tokens?.refresh_token ? grant.refreshAt : grant?.expiresAt
    schedule(state, due === undefined ? undefined : due - now())
    if (old !== grant?.tokens?.access_token) signalToken(state)
  }
  function track(server) {
    const key = binding(server)
    const current = getServer?.(server.id)
    if (lifetime.signal.aborted || (getServer && (current?.authMode !== 'oauth' || binding(current) !== key))) {
      throw safeError('oauth_changed', 'The saved OAuth configuration has changed.')
    }
    let state = entries.get(server.id)
    if (state?.binding === key) return state
    if (state) void removeGrant(state).catch(() => {})
    const profile = profileScope ?? ctx.get?.('profileContext')?.dir
    if (!profile) throw safeError('oauth_unavailable', 'The host cannot identify the profile for this OAuth grant.')
    state = { id: server.id, binding: key, status: 'signed_out',
      recordKey: 'local-mcp-manager/grant-' + hash(JSON.stringify([profile, key])),
      ref: 'DSH_LOCAL_MCP_OAUTH_' + hash(JSON.stringify([profile, key])).toUpperCase(),
    }
    entries.set(server.id, state)
    return state
  }
  async function load(state) {
    await removing.get(state.recordKey)
    if (state.load) return state.load
    if (!available()) { notify(state, 'unavailable'); return }
    const provider = store()
    const job = Promise.resolve().then(() => provider.readRecord(state.recordKey)).then(record => {
      if (state.load === job) adopt(state, payloadOf(record, state.binding))
    }).catch(() => {
      if (state.load !== job || !active(state)) return
      state.load = undefined
      notify(state, 'unavailable')
      clearTimeout(state.loadRetry)
      state.loadRetry = setTimeout(() => { if (active(state)) void load(state) }, 5_000)
      state.loadRetry.unref?.()
    })
    state.load = job
    await job
  }
  function watchCredentials() {
    if (credentialScope || !ctx.inject) return
    // On cold startup the manager can activate before the host vault. Reload
    // the saved grants when the service attaches or is replaced, without
    // requiring a user edit or renewing consent.
    credentialScope = ctx.inject(['credentials'], scope => {
      scope.effect(() => {
        for (const state of entries.values()) { state.load = undefined; void load(state) }
        return () => {
          if (lifetime.signal.aborted) return
          for (const state of entries.values()) {
            state.load = undefined
            clearTimeout(state.loadRetry); clearTimeout(state.timer)
            notify(state, 'unavailable')
          }
        }
      }, 'local-mcp-manager: OAuth vault')
    })
  }
  const stopWatching = ctx.on?.('credentials/record-updated', async key => {
    // A second host or the owner's native credential UI can rotate/remove
    // a grant without running this manager's authorization flow.
    const state = [...entries.values()].find(item => item.recordKey === key)
    if (!state || !active(state)) return
    try { adopt(state, payloadOf(await store().readRecord(key), state.binding)) }
    catch { if (active(state)) notify(state, 'unavailable') }
  })
  async function sync(servers) {
    const wanted = new Map(servers.filter(s => s.authMode === 'oauth').map(s => [s.id, s]))
    if (wanted.size) watchCredentials()
    const cleanup = []
    for (const state of entries.values()) {
      const next = wanted.get(state.id)
      if (!next || binding(next) !== state.binding) cleanup.push(removeGrant(state))
    }
    for (const id of knownSecrets.keys()) if (!servers.some(server => server.id === id)) knownSecrets.delete(id)
    await Promise.all([...cleanup, ...[...wanted.values()].map(server => load(track(server)))])
  }
  function status(server) {
    if (!available()) return { status: 'unavailable' }
    const state = entries.get(server.id)
    return { status: state?.binding === binding(server) ? state.status : 'signed_out' }
  }
  async function start(server, redirectUri) {
    if (server.authMode !== 'oauth' || server.transport !== 'streamable-http' || !available()) {
      throw safeError('oauth_unavailable', 'This HTTP server or its profile is unavailable for OAuth.')
    }
    const state = track(server)
    await load(state)
    assertCurrent(state)
    cancelPending(state)
    const attempt = { state: nonce(), redirectUri: endpoint(redirectUri).href, owner: state }
    state.attempt = attempt
    notify(state, 'pending')
    attempt.timer = setTimeout(() => {
      if (state.attempt === attempt) { cancelPending(state); adopt(state, state.grant) }
    }, WAIT_MS)
    attempt.timer.unref?.()
    try {
      const oauth = await sdk()
      const request = fetchFor(server.url)
      const challenge = await request(server.url, {
        method: 'POST', headers: { Accept: 'application/json, text/event-stream', 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {
          protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'dsh-mcp-manager', version: '1' },
        } }),
      })
      const guidance = [401, 403].includes(challenge.status) ? oauth.extractWWWAuthenticateParams(challenge) : {}
      await challenge.body?.cancel()
      if (guidance.resourceMetadataUrl) endpoint(guidance.resourceMetadataUrl, server.url)
      const discovered = await oauth.discoverOAuthServerInfo(server.url, { resourceMetadataUrl: guidance.resourceMetadataUrl, fetchFn: request })
      const metadata = discovered.authorizationServerMetadata
      if (!metadata?.issuer || !discovered.resourceMetadata) throw safeError('oauth_discovery_failed', 'Required OAuth discovery metadata is unavailable.')
      for (const url of [metadata.issuer, metadata.authorization_endpoint, metadata.token_endpoint]) endpoint(url, server.url)
      // Check the SDK's token-endpoint TLS rules before opening the browser
      // or registering a client (its HTTP exception does not span all 127/8).
      try { oauth.assertSecureTokenEndpoint(metadata.token_endpoint) }
      catch { throw safeError('oauth_invalid_endpoint', 'The provider needs HTTPS for token exchange. For local development use localhost, 127.0.0.1 or [::1].') }
      await oauth.selectResourceURL(server.url, {}, discovered.resourceMetadata)
      const resource = discovered.resourceMetadata.resource
      const issuer = metadata.issuer
      const prior = state.grant
      let client = server.oauthClientId ? { client_id: server.oauthClientId } :
        prior?.issuer === issuer && prior.redirectUri === attempt.redirectUri ? prior.client : undefined
      // Discovery can advertise every permission the provider supports.
      // Ask for the challenge scope, otherwise let the provider choose its default.
      let scope = guidance.scope
      if (scope && metadata.scopes_supported?.includes('offline_access') && !scope.split(' ').includes('offline_access')) {
        scope = [scope, 'offline_access'].filter(Boolean).join(' ')
      }
      if (!client) {
        if (!metadata.registration_endpoint) throw safeError('oauth_client_id_required', 'This provider requires a pre-registered OAuth client ID.')
        endpoint(metadata.registration_endpoint, server.url)
        client = await oauth.registerClient(issuer, { metadata, scope, fetchFn: request, clientMetadata: {
          client_name: 'DSH MCP manager', redirect_uris: [attempt.redirectUri], token_endpoint_auth_method: 'none',
          grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'],
        } })
      }
      const flow = await oauth.startAuthorization(issuer, { metadata, clientInformation: client, redirectUrl: attempt.redirectUri,
        scope, state: attempt.state, resource })
      assertCurrent(state)
      if (state.attempt !== attempt) throw safeError('oauth_changed', 'A newer OAuth authorization attempt replaced this one.')
      Object.assign(attempt, { client, issuer, metadata, resource, verifier: flow.codeVerifier })
      pending.set(attempt.state, attempt)
      return { authorizationUrl: endpoint(flow.authorizationUrl, server.url).href }
    } catch (error) {
      if (state.attempt === attempt) { cancelPending(state); adopt(state, state.grant) }
      if (error instanceof OAuthError) throw error
      throw safeError('oauth_discovery_failed', 'OAuth discovery or registration failed. Check the provider and its registered redirect URI.')
    }
  }
  async function callback({ state: token, code, iss, error }) {
    const attempt = pending.get(token)
    if (!attempt) throw safeError('oauth_invalid_state', 'This OAuth authorization request expired or was already used.')
    const state = attempt.owner
    // Consume the nonce before any awaited exchange, including failure paths.
    pending.delete(token)
    try {
      assertCurrent(state)
      const oauth = await sdk()
      oauth.validateAuthorizationResponseIssuer({ iss, expectedIssuer: attempt.issuer,
        issParameterSupported: attempt.metadata.authorization_response_iss_parameter_supported === true })
      if (error || typeof code !== 'string' || !code) throw safeError('oauth_denied', 'The provider did not authorize this connection.')
      const tokens = await oauth.exchangeAuthorization(attempt.issuer, {
        metadata: attempt.metadata, clientInformation: attempt.client, authorizationCode: code, iss,
        codeVerifier: attempt.verifier, redirectUri: attempt.redirectUri, resource: attempt.resource, fetchFn: fetchFor(attempt.resource),
      })
      const grant = { version: 1, binding: state.binding, issuer: attempt.issuer, client: attempt.client,
        metadata: attempt.metadata, resource: attempt.resource, redirectUri: attempt.redirectUri, tokens, ...expiry(tokens, now()) }
      const saved = await store().modifyRecord(state.recordKey, async () => {
        assertCurrent(state)
        if (state.attempt !== attempt) throw safeError('oauth_changed', 'This authorization attempt was canceled.')
        return { kind: 'grant', payload: grant }
      })
      assertCurrent(state)
      if (state.attempt !== attempt) throw safeError('oauth_changed', 'This authorization attempt was canceled.')
      cancelPending(state)
      adopt(state, payloadOf(saved, state.binding))
      return { serverId: state.id }
    } catch (cause) {
      if (state.attempt === attempt) { cancelPending(state); adopt(state, state.grant) }
      if (cause instanceof OAuthError) throw cause
      throw safeError('oauth_callback_failed', 'The OAuth response could not be verified or exchanged.')
    }
  }
  async function refresh(state, force = false, allowRefresh = true) {
    if (state.refreshing) return state.refreshing
    state.refreshing = (async () => {
      const oauth = await sdk()
      const saved = await store().modifyRecord(state.recordKey, async record => {
        assertCurrent(state)
        const grant = payloadOf(record, state.binding)
        if (!grant || grant.blocked) return undefined
        if (force && (!allowRefresh || !grant.tokens.refresh_token)) return blockedGrant(grant)
        if (!force && (grant.refreshAt === undefined || now() < grant.refreshAt)) return undefined
        if (!grant.tokens.refresh_token) return undefined
        let tokens
        try {
          tokens = await oauth.refreshAuthorization(grant.issuer, { metadata: grant.metadata, clientInformation: grant.client,
            refreshToken: grant.tokens.refresh_token, resource: grant.resource, fetchFn: fetchFor(grant.resource) })
        } catch (error) {
          if (!['invalid_grant', 'invalid_client', 'unauthorized_client'].includes(error?.code)) throw error
          // Preserve the client registration for reauthorization, never the
          // rejected token. A host restart must not revive a revoked grant.
          return blockedGrant(grant)
        }
        assertCurrent(state)
        const next = { ...grant, tokens }
        delete next.expiresAt
        delete next.refreshAt
        return { kind: 'grant', payload: { ...next, ...expiry(tokens, now()) } }
      })
      if (!active(state)) return
      const grant = payloadOf(saved, state.binding)
      if (grant?.blocked) {
        adopt(state, grant)
        if (allowRefresh && !force) throw safeError('oauth_refresh_failed', 'The authorization server requires a new OAuth grant.')
      } else if (grant && !grant.tokens.refresh_token && (force || grant.expiresAt <= now())) {
        notify(state, 'reauth_required'); schedule(state); signalToken(state)
      } else adopt(state, grant)
    })().catch(error => {
      if (!active(state)) return
      const invalid = state.grant?.blocked === true
      if (force || invalid || !state.grant?.expiresAt || state.grant.expiresAt <= now()) {
        notify(state, 'reauth_required'); signalToken(state)
      }
      schedule(state, invalid ? undefined : 30_000)
      throw safeError('oauth_refresh_failed', 'The OAuth grant could not be refreshed.')
    }).finally(() => { state.refreshing = undefined })
    return state.refreshing
  }
  async function rejected(server, { refresh: allowRefresh = true } = {}) {
    const state = track(server)
    await load(state)
    if (!allowRefresh && state.refreshing) await state.refreshing.catch(() => {})
    if (state.status === 'authorized') await refresh(state, true, allowRefresh)
  }
  async function disconnect(server) {
    const state = track(server)
    if (!available()) throw safeError('oauth_unavailable', 'The host credential store is unavailable.')
    await load(state)
    const grant = state.grant
    const done = removeGrant(state)
    onChange(state.id)
    signalToken(state)
    await done
    // RFC 7009 is optional. Disconnect locally even when the authorization
    // server is unavailable, and report whether remote revocation succeeded.
    let revocation = 'local_only'
    if (grant?.tokens && grant.metadata.revocation_endpoint) {
      try {
        const tokens = [[grant.tokens.refresh_token, 'refresh_token'], [grant.tokens.access_token, 'access_token']]
        for (const [token, hint] of tokens) {
          if (!token) continue
          const body = new URLSearchParams({ token, token_type_hint: hint, client_id: grant.client.client_id })
          const result = await fetchFor(grant.resource)(grant.metadata.revocation_endpoint, { method: 'POST', body })
          await result.body?.cancel()
          if (!result.ok) throw new Error()
        }
        revocation = 'revoked'
      } catch { revocation = 'unconfirmed' }
    }
    return { serverId: state.id, revocation }
  }
  function config(server, base) {
    if (server.authMode !== 'oauth') return base
    const state = track(server)
    if (base.transport !== 'streamable-http' || endpoint(base.url).href !== endpoint(server.url).href ||
        Object.keys(base.headers || {}).some(name => name.toLowerCase() === 'authorization') ||
        [base.url, ...Object.values(base.headers || {})].some(value => value.includes('${'))) {
      throw safeError('oauth_invalid_endpoint', 'OAuth requires the configured HTTP endpoint without other authentication templates.')
    }
    return { ...base, expandTemplates: true, headers: { ...base.headers, Authorization: 'Bearer ' + '${credential:' + state.ref + '}' } }
  }
  function context(child, server) {
    if (server.authMode !== 'oauth') return child
    const state = track(server)
    const credentials = { async resolve(ref) {
      if (ref !== state.ref || !active(state) || !available()) return undefined
      await load(state)
      if (state.status !== 'authorized') return undefined
      if (state.grant?.refreshAt !== undefined && state.grant.refreshAt <= now()) await refresh(state)
      if (!active(state) || state.status !== 'authorized' || !state.grant) return undefined
      return { source: 'file', value: state.grant.tokens.access_token }
    } }
    return child.extend({ get(name, ...args) {
      return name === 'credentials' ? credentials : this.reflect?.get ? this.reflect.get(name, ...args) : child.get(name, ...args)
    } })
  }
  function wrapClient(client, server) {
    if (server.authMode !== 'oauth') return client
    return { name: client.name, Config: client.Config, inject: client.inject,
      async apply(child, resolved) { return client.apply(context(child, server), resolved) } }
  }
  async function dispose() {
    lifetime.abort()
    if (typeof stopWatching === 'function') stopWatching()
    for (const state of entries.values()) drop(state)
    knownSecrets.clear()
    await credentialScope?.dispose?.()
  }
  function redact(server, text) {
    const secrets = knownSecrets.get(server.id)
    if (!secrets || typeof text !== 'string' || !text) return text
    for (const secret of [...secrets].sort((a, b) => b.length - a.length)) text = text.replaceAll(secret, '[redacted]')
    return text
  }
  return { sync, status, start, callback, disconnect, rejected, config, context, wrapClient, redact, dispose }
}

