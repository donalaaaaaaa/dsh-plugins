import { createHash, randomBytes } from 'node:crypto'
import { redactError } from './servers.js'

export const MAX_JSON_BODY_BYTES = 65536

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
}

export function answerJson(response, code, payload) {
  if (response.destroyed || response.writableEnded) return
  const body = JSON.stringify(payload)
  response.writeHead(code, JSON_HEADERS)
  response.end(body)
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

const SNAPSHOT_ROUTE = '/dsh-mcp-manager/snapshot'
const ACTION_ROUTE = '/dsh-mcp-manager/action'
const CALLBACK_ROUTE = '/dsh-mcp-manager/oauth/callback'
const OWNER_ACTIONS = new Set(['oauth_start', 'oauth_disconnect', 'oauth_complete'])

function callbackUri(inner, request) {
  const advertised = inner.get?.('webApp')?.getAdvertisedUrl?.()
  const scheme = request.socket?.encrypted ? 'https' : 'http'
  const base = new URL(advertised || scheme + '://' + requestHeader(request, 'host'))
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) throw new Error('Invalid callback authority')
  base.search = ''; base.hash = ''
  base.pathname = base.pathname.replace(/\/?$/, '/') + CALLBACK_ROUTE.slice(1)
  return base.href
}

function answerCallbackPage(response) {
  const nonce = randomBytes(18).toString('base64')
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; style-src 'nonce-" + nonce + "'; script-src 'nonce-" + nonce + "'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  })
  // Top-level navigation from an IdP doesn't carry the host's SameSite=Strict
  // cookie. This page is public and static. Only its same-origin owner POST can
  // redeem a code. Another browser can hand its callback to the owner panel.
  response.end(`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MCP OAuth · DeepSeek Harness</title>
<style nonce="${nonce}">
:root{color-scheme:light dark;--bg:#f7f7f8;--card:#ffffff;--ink:#141517;--muted:#5f6368;--line:#e3e5e8;--accent:#141517;--accent-ink:#ffffff;--ok:#16803c;--warn:#b45309}
@media(prefers-color-scheme:dark){:root{--bg:#111214;--card:#1a1c20;--ink:#f1f3f5;--muted:#9aa0a6;--line:#2d3138;--accent:#f1f3f5;--accent-ink:#111214;--ok:#22c55e;--warn:#f59e0b}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--bg);color:var(--ink);font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
main{width:min(100%,440px);padding:28px;border:1px solid var(--line);border-radius:14px;background:var(--card)}
.badge{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:var(--muted);letter-spacing:.01em}
.dot{width:8px;height:8px;border-radius:50%;background:var(--warn)}main[data-state="ok"] .dot{background:var(--ok)}
h1{margin:12px 0 8px;font-size:20px;line-height:1.25;letter-spacing:-.025em}
p{margin:0;color:var(--muted)}
#manual[hidden]{display:none}#manual{margin-top:18px;display:grid;gap:10px}
input{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:13px/1.4 ui-monospace,SFMono-Regular,Consolas,monospace}
button{cursor:pointer;min-height:36px;padding:8px 14px;border:0;border-radius:8px;background:var(--accent);color:var(--accent-ink);font:600 13px/1.2 inherit}
button:hover{opacity:.9}
</style>
<main id="card"><div class="badge"><span class="dot"></span><span>DeepSeek Harness · MCP OAuth</span></div><h1 id="heading">MCP OAuth</h1><p id="msg" role="status"></p>
<div id="manual" hidden><input id="link" type="password" readonly aria-label="OAuth callback"><button id="copy" type="button"></button></div></main>
<script nonce="${nonce}">(async function () {
  const zh = navigator.language.toLowerCase().startsWith('zh');
  const card = document.getElementById('card'), heading = document.getElementById('heading'), msg = document.getElementById('msg');
  let url = location.href;
  history.replaceState(null, '', location.pathname);
  heading.textContent = zh ? '正在验证授权' : 'Verifying authorization';
  msg.textContent = zh ? '正在完成授权…' : 'Completing authorization…';
  try {
    const res = await fetch('../action', {method:'POST', credentials:'same-origin', cache:'no-store', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'oauth_complete',callbackUrl:url})});
    if (res.ok && (await res.json()).ok) {
      url = ''; card.dataset.state = 'ok';
      heading.textContent = zh ? '授权已完成' : 'Authorization complete';
      msg.textContent = zh ? '授权完成，可以关闭此页并返回 MCP 管理。' : 'Authorized. Close this page and return to MCP manager.'; return;
    }
    if (res.status === 401 || res.status === 403) {
      heading.textContent = zh ? '需要返回面板完成授权' : 'Finish in MCP manager';
      msg.textContent = zh ? '请复制回调链接，返回已登录的 MCP 管理面板完成授权。' : 'Copy this callback link into your signed-in MCP manager to finish.';
      const link=document.getElementById('link'), button=document.getElementById('copy');
      link.value=url; document.getElementById('manual').hidden=false;
      const label=zh?'复制回调链接':'Copy callback link', done=zh?'已复制回调链接':'Copied callback link';
      button.textContent=label;
      button.onclick=async () => {try{await navigator.clipboard.writeText(link.value);button.textContent=done}catch{link.type='text';link.select()}}; return;
    }
  } catch {}
  url=''; heading.textContent = zh ? '未能完成授权' : 'Authorization incomplete';
  msg.textContent = zh ? '未完成授权，请返回 MCP 管理面板重新发起。' : 'Authorization did not complete. Restart it from MCP manager.';
})();</script></html>`)
}

function answerError(response, status, errorCode, error) {
  answerJson(response, status, { ok: false, errorCode, error })
}

function answerSnapshot(request, response, snapshot) {
  if (response.destroyed || response.writableEnded) return
  const body = JSON.stringify(snapshot)
  // Validate only the public representation. Host secrets never enter a tag.
  const etag = '"' + createHash('sha256').update(body).digest('base64url') + '"'
  const condition = requestHeader(request, 'if-none-match').trim()
  const unchanged = condition === '*' || condition.split(',').some(tag => tag.trim().replace(/^W\//, '') === etag)
  response.writeHead(unchanged ? 304 : 200, { ...JSON_HEADERS, etag })
  response.end(unchanged ? undefined : body)
}

/** Exact routes are not authenticated by webServer; use the host's existing guard. */
export function registerHttpRoutes(ctx, manager) {
  ctx.inject?.(['webServer', 'connection'], (inner) => {
    const webServer = inner.webServer
    if (!webServer || typeof webServer.register !== 'function') return
    const authorized = (request, response) => {
      try {
        const connection = inner.connection
        if (!connection || typeof connection.authorizeIndex !== 'function' || typeof connection.isTrusted !== 'function') {
          answerError(response, 503, 'authentication_unavailable', 'Host request authentication is unavailable')
          return false
        }
        if (connection.isTrusted(request) !== true) {
          answerError(response, 403, 'cross_origin_denied', 'Host or origin is not trusted')
          return false
        }
        // Only the authority-bound, signed owner browser cookie is accepted here.
        // Launch tokens exchange at GET /; API/operator cookies are not index cookies.
        return connection.authorizeIndex(request, response) === true
      } catch {
        answerError(response, 503, 'authentication_unavailable', 'Host request authentication is unavailable')
        return false
      }
    }
    const sameOrigin = (request) => isSameOriginRequest(request, inner.get?.('webApp')?.getAdvertisedUrl?.())
    const register = (path, handler, label) => {
      const disposer = webServer.register({ kind: 'exact', path, handler })
      inner.effect?.(() => disposer, label)
    }
    register(CALLBACK_ROUTE, (request, response) => {
      if (request.method !== 'GET') { response.writeHead(405, { allow: 'GET' }); response.end(); return }
      answerCallbackPage(response)
    }, 'mcp-manager: OAuth return page')
    register(SNAPSHOT_ROUTE, (request, response) => {
      if (!authorized(request, response)) return
      if (request.method !== 'GET') { response.writeHead(405, { allow: 'GET' }); response.end(); return }
      if (!sameOrigin(request)) { answerError(response, 403, 'cross_origin_denied', 'Cross-origin MCP manager requests are not allowed'); return }
      try { answerSnapshot(request, response, manager.snapshot()) }
      catch { answerError(response, 500, 'internal_error', 'MCP manager snapshot is unavailable') }
    }, 'mcp-manager: snapshot')
    register(ACTION_ROUTE, async (request, response) => {
      if (!authorized(request, response)) return
      if (request.method !== 'POST') { response.writeHead(405, { allow: 'POST' }); response.end(); return }
      if (!sameOrigin(request)) { answerError(response, 403, 'cross_origin_denied', 'Cross-origin MCP manager actions are not allowed'); return }
      if (!isJsonRequest(request)) { answerError(response, 415, 'json_required', 'application/json required'); return }
      const body = await readJsonBody(request)
      if (body.error) { answerError(response, body.httpStatus || 400, body.errorCode, body.error); return }
      try {
        const result = OWNER_ACTIONS.has(body.value.action)
          ? await manager.handleOwnerAction(body.value, callbackUri(inner, request))
          : await manager.handleAction(body.value)
        const statuses = { persistence_failed: 500, saved_refresh_failed: 500, internal_error: 500, inventory_unavailable: 503, persistence_unavailable: 409 }
        const status = result?.ok === false ? (statuses[result.errorCode] ?? 400) : 200
        answerJson(response, status, result)
      } catch (error) {
        answerError(response, 500, 'internal_error', redactError(error))
      }
    }, 'mcp-manager: action')
  })
}
