import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createOAuth } from '../lib/oauth.js'

const anchor = createRequire(resolve(realpathSync(process.env.MCP_MANAGER_TEST_HOST_ROOT || process.cwd()), 'package.json'))
let fromHost = anchor
try { fromHost = createRequire(anchor.resolve('@deepseek-ai/dsh/package.json')) } catch {}
const sdk = await import(pathToFileURL(createRequire(fromHost.resolve('@deepseek-ai/dsh-mcp-client')).resolve('@modelcontextprotocol/client')))
const redirect = 'http://127.0.0.1:3000/dsh-mcp-manager/oauth/callback'
const issuer = 'https://auth.example.test'
const resource = 'https://mcp.example.test/tools'

function fixture(t, options = {}) {
  const server = { serverName: 'remote', id: 'mcp_123', url: resource, authMode: 'oauth', transport: 'streamable-http', ...options.server }
  const records = options.records ?? new Map()
  const events = [], requests = []
  let timestamp = 1_000_000
  const store = {
    async readRecord(key) { return records.get(key) },
    async modifyRecord(key, update) { const next = await update(records.get(key)); if (next) records.set(key, structuredClone(next)); return records.get(key) },
    async deleteRecord(key) { records.delete(key) },
  }
  const ctx = {
    emit(event, ref) { events.push([event, ref]) },
    get(name) { if (name === 'credentials') return store },
    extend(meta) { return Object.create(this, Object.getOwnPropertyDescriptors(meta)) },
  }
  let challenge, exchanges = 0, refreshes = 0
  const fetchFn = async (input, init) => {
    const path = new URL(input)
    requests.push([path.href, init.method ?? 'GET'])
    assert.equal(init.redirect, 'error')
    if (path.href === resource) return new Response(null, { status: 401, headers: {
      'WWW-Authenticate': 'Bearer resource_metadata="' + (options.metadataUrl ?? 'https://mcp.example.test/metadata') + '"' + (options.noScope ? '' : ', scope="tools.read"'),
    } })
    if (path.href === 'https://mcp.example.test/metadata') return Response.json({
      resource: options.resource ?? resource, authorization_servers: [issuer], scopes_supported: ['fallback'],
    })
    if (path.origin === issuer && path.pathname.includes('.well-known')) return Response.json({
      issuer, authorization_endpoint: issuer + '/authorize', token_endpoint: options.tokenEndpoint ?? issuer + '/token',
      ...(options.noDcr ? {} : { registration_endpoint: options.registrationEndpoint ?? issuer + '/register' }),
      ...(options.revoke ? { revocation_endpoint: issuer + '/revoke' } : {}),
      response_types_supported: ['code'], code_challenge_methods_supported: ['S256'],
      authorization_response_iss_parameter_supported: true, token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['tools.read', 'offline_access'],
    })
    if (path.href === issuer + '/register') {
      const client = JSON.parse(init.body)
      assert.deepEqual(client.redirect_uris, [redirect])
      assert.equal(client.token_endpoint_auth_method, 'none')
      return Response.json({ ...client, client_id: 'registered' })
    }
    if (path.href === issuer + '/token') {
      const params = new URLSearchParams(init.body)
      assert.equal(params.get('resource'), resource)
      if (params.get('grant_type') === 'refresh_token') {
        refreshes++
        assert.equal(params.get('refresh_token'), 'private-refresh')
        if (options.invalidRefresh) return Response.json({ error: 'invalid_grant', error_description: 'private-refresh' }, { status: 400 })
        return Response.json({ access_token: 'private-rotated', token_type: 'Bearer', expires_in: 400 })
      }
      exchanges++
      assert.equal(params.get('redirect_uri'), redirect)
      assert.equal(params.get('code'), 'private-code')
      assert.equal(createHash('sha256').update(params.get('code_verifier')).digest('base64url'), challenge)
      return Response.json({ access_token: options.accessToken || 'private-access', token_type: 'Bearer',
        ...(!options.noRefresh && { refresh_token: 'private-refresh' }), ...(!options.noExpiry && { expires_in: 400 }) })
    }
    if (path.href === issuer + '/revoke') return new Response(null, { status: options.revoke === 'fails' ? 400 : 200 })
    throw new Error('unexpected fixture endpoint')
  }
  const flow = createOAuth(ctx, { getServer: () => server, profileScope: 'temp-profile', sdk, now: () => timestamp, fetchFn })
  t.after(() => flow.dispose())
  async function begin() {
    const url = new URL((await flow.start(server, redirect)).authorizationUrl)
    assert.equal(url.origin, issuer)
    assert.equal(url.searchParams.get('resource'), resource)
    assert.equal(url.searchParams.get('scope'), options.noScope ? null : 'tools.read offline_access')
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
    assert.ok(!url.searchParams.has('code_verifier'))
    challenge = url.searchParams.get('code_challenge')
    return url.searchParams.get('state')
  }
  const base = { url: resource, transport: 'streamable-http', headers: { Accept: 'application/json' } }
  const token = async () => {
    const config = flow.config(server, base)
    const ref = /^Bearer \$\{credential:([A-Z0-9_]+)\}$/.exec(config.headers.Authorization)[1]
    return (await flow.context(ctx, server).get('credentials').resolve(ref))?.value
  }
  return { server, flow, begin, records, requests, events, ctx, base, token, get exchanges() { return exchanges },
    get refreshes() { return refreshes }, advance: ms => { timestamp += ms } }
}

test('SDK DCR, PKCE, resource indicator, issuer and scoped template make a refreshable DSH grant', async t => {
  const f = fixture(t)
  await f.flow.sync([f.server])
  const state = await f.begin()
  assert.equal(f.flow.status(f.server).status, 'pending')
  assert.deepEqual(await f.flow.callback({ state, code: 'private-code', iss: issuer }), { serverId: f.server.id })
  assert.equal(f.flow.status(f.server).status, 'authorized')
  assert.equal(await f.token(), 'private-access')
  assert.equal((await f.flow.context(f.ctx, f.server).get('credentials').resolve('OTHER_USER_SECRET')), undefined)
  const publicData = JSON.stringify([f.flow.status(f.server), f.flow.config(f.server, f.base), f.server])
  assert.ok(!/private-access|private-refresh|private-code/.test(publicData))
  assert.equal([...f.records.values()][0].kind, 'grant')
  assert.ok(!JSON.stringify([...f.records.values()]).includes('code_verifier'))
  f.advance(390_000)
  assert.deepEqual(await Promise.all([f.token(), f.token()]), ['private-rotated', 'private-rotated'])
  assert.equal(f.refreshes, 1)
  f.advance(390_000)
  assert.equal(await f.token(), 'private-rotated')
  assert.equal(f.refreshes, 2, 'the omitted refresh token was retained for the next rotation')
  await assert.rejects(f.flow.callback({ state, code: 'private-code', iss: issuer }), { errorCode: 'oauth_invalid_state' })
  assert.equal(f.exchanges, 1)
  const restarted = fixture(t, { records: f.records })
  await restarted.flow.sync([restarted.server])
  assert.equal(await restarted.token(), 'private-rotated')
  await restarted.flow.disconnect(restarted.server)
  assert.equal(restarted.records.size, 0)
  assert.equal(await restarted.token(), undefined)
})

test('public facts redact encoded, unencoded and previous OAuth credentials and explicit disconnect revokes when advertised', async t => {
  for (const revoke of ['succeeds', 'fails']) {
    const f = fixture(t, { revoke, accessToken: 'private/+access' })
    await f.flow.callback({ state: await f.begin(), code: 'private-code', iss: issuer })
    assert.equal(f.flow.redact(f.server, 'private%2F%2Baccess|private/+access|private-refresh'), '[redacted]|[redacted]|[redacted]')
    f.advance(390_000)
    assert.equal(await f.token(), 'private-rotated')
    assert.equal(f.flow.redact(f.server, 'private/+access private-rotated'), '[redacted] [redacted]')
    const result = await f.flow.disconnect(f.server)
    assert.equal(result.revocation, revoke === 'succeeds' ? 'revoked' : 'unconfirmed')
    assert.equal(f.flow.status(f.server).status, 'signed_out')
    assert.equal(f.records.size, 0)
  }
})

test('replaced or mismatched authorization callbacks neither exchange nor publish a token', async t => {
  const f = fixture(t)
  const old = await f.begin(), state = await f.begin()
  await assert.rejects(f.flow.callback({ state: old, code: 'private-code', iss: issuer }), { errorCode: 'oauth_invalid_state' })
  await assert.rejects(f.flow.callback({ state, code: 'private-code', iss: 'https://other.example.test' }), { errorCode: 'oauth_callback_failed' })
  const again = await f.begin()
  await assert.rejects(f.flow.callback({ state: again, code: 'private-code' }), { errorCode: 'oauth_callback_failed' })
  assert.equal(f.exchanges, 0)
  assert.equal(f.records.size, 0)
  assert.equal(f.flow.status(f.server).status, 'signed_out')
})

test('a stale operation cannot retire the grant belonging to the current endpoint', async t => {
  const f = fixture(t)
  await f.flow.callback({ state: await f.begin(), code:'private-code', iss:issuer })
  const stale = { ...f.server, url: 'https://previous.example.test' }
  await assert.rejects(f.flow.disconnect(stale), { errorCode: 'oauth_changed' })
  assert.equal(f.flow.status(f.server).status, 'authorized')
  assert.equal(f.records.size, 1)
})

test('a stored grant recovers after a cold boot where the optional credentials service starts late', async t => {
  const initial = fixture(t)
  await initial.flow.callback({ state: await initial.begin(), code:'private-code', iss:issuer })
  const restored = fixture(t, { records: initial.records })
  const get = restored.ctx.get.bind(restored.ctx)
  let present = false, attach, cleanup
  restored.ctx.get = name => name === 'credentials' && !present ? undefined : get(name)
  restored.ctx.inject = (requirements, activate) => {
    assert.deepEqual(requirements, ['credentials'])
    attach = () => activate({ effect(run) { cleanup = run() } })
    return { dispose: () => cleanup?.() }
  }
  await restored.flow.sync([restored.server])
  assert.equal(restored.flow.status(restored.server).status, 'unavailable')
  present = true
  attach()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(restored.flow.status(restored.server).status, 'authorized')
})

test('scoped OAuth credentials cannot follow an edited endpoint, arbitrary template or supplied auth header', async t => {
  const f = fixture(t, { server: { oauthClientId: 'registered' }, noDcr: true })
  await f.flow.callback({ state: await f.begin(), code: 'private-code', iss: issuer })
  assert.equal(f.requests.filter(([url]) => url.endsWith('/register')).length, 0)
  for (const candidate of [{ url: 'https://other.example.test' }, { headers: { Authorization: 'malformed' } }, { headers: { X: '\${credential:OTHER_KEY}' } }]) {
    assert.throws(() => f.flow.config(f.server, { ...f.base, ...candidate }), { errorCode: 'oauth_invalid_endpoint' })
  }
  const originalRef = f.flow.config(f.server, f.base).headers.Authorization.slice('Bearer \${credential:'.length,-1)
  const originalCtx = f.flow.context(f.ctx, f.server)
  f.server.url = 'https://other.example.test'
  assert.equal(await originalCtx.get('credentials').resolve(originalRef), undefined)
  await f.flow.sync([f.server])
  assert.equal(f.flow.status(f.server).status, 'signed_out')
  assert.equal(f.records.size, 0)
})

test('discovery refuses an unrelated audience and reports servers requiring a pre-registered client', async t => {
  const bad = fixture(t, { resource: 'https://other.example.test' })
  await assert.rejects(bad.begin(), { errorCode: 'oauth_discovery_failed' })
  assert.ok(!bad.requests.some(([url]) => url.endsWith('/register')))
  const fixed = fixture(t, { noDcr: true })
  await assert.rejects(fixed.begin(), { errorCode: 'oauth_client_id_required' })
  const unsupported = fixture(t, { tokenEndpoint: 'http://127.0.0.2/token' })
  await assert.rejects(unsupported.begin(), { errorCode: 'oauth_invalid_endpoint' })
  assert.ok(!unsupported.requests.some(([url]) => url.endsWith('/register')))
  for (const options of [{ metadataUrl: 'http://localhost/metadata' }, { registrationEndpoint: 'http://127.0.0.1/register' }, { tokenEndpoint: 'http://[::1]/token' }]) {
    const downgraded = fixture(t, options)
    await assert.rejects(downgraded.begin(), { errorCode: 'oauth_invalid_endpoint' })
    assert.ok(downgraded.requests.every(([url]) => url.startsWith('https:')))
  }
})

test('failed refresh requires reauthorization and never returns server-supplied secret text', async t => {
  const f = fixture(t, { invalidRefresh: true })
  await f.flow.callback({ state: await f.begin(), code: 'private-code', iss: issuer })
  f.advance(395_000)
  await assert.rejects(f.token(), e => e.errorCode === 'oauth_refresh_failed' && !e.message.includes('private-refresh'))
  assert.equal(f.flow.status(f.server).status, 'reauth_required')
  assert.equal(await f.token(), undefined)
  const restarted = fixture(t, { records: f.records })
  await restarted.flow.sync([restarted.server])
  assert.equal(restarted.flow.status(restarted.server).status, 'reauth_required')
  assert.ok(!JSON.stringify([...f.records.values()]).includes('private-refresh'))
})

test('provider default scope stays omitted and removing or changing a configuration retires only its grant', async t => {
  for (const operation of ['remove', 'manual']) {
    const f = fixture(t, { noScope: true })
    const state = await f.begin()
    await f.flow.callback({ state, iss: issuer, code: 'private-code' })
    f.records.set('other-plugin/grant', { kind: 'grant', payload: { example: true } })
    if (operation === 'manual') f.server.authMode = 'manual'
    await f.flow.sync(operation === 'remove' ? [] : [f.server])
    assert.deepEqual([...f.records.keys()], ['other-plugin/grant'])
  }
})

test('a confirmed 401 without a refresh token or after one unsuccessful retry survives restart', async t => {
  for (const noRefresh of [true, false]) {
    const f = fixture(t, { noRefresh, noExpiry: true })
    await f.flow.callback({ state: await f.begin(), code: 'private-code', iss: issuer })
    await f.flow.rejected(f.server)
    if (!noRefresh) {
      assert.equal(f.flow.status(f.server).status, 'authorized')
      assert.equal(f.refreshes, 1)
      await f.flow.rejected(f.server, { refresh: false })
      assert.equal(f.refreshes, 1)
    }
    assert.equal(f.flow.status(f.server).status, 'reauth_required')
    assert.equal(await f.token(), undefined)
    const restarted = fixture(t, { records: f.records })
    await restarted.flow.sync([restarted.server])
    assert.equal(restarted.flow.status(restarted.server).status, 'reauth_required')
  }
})

