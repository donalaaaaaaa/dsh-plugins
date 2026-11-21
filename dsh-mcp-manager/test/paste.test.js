import assert from 'node:assert/strict'
import test from 'node:test'
import { parsePastedConfigs } from '../lib/paste.js'

test('parsePastedConfigs recognizes mcpServers JSONC, Codex TOML, OpenCode, Zed, named fragments and single objects', () => {
  const jsonc = parsePastedConfigs(`{
    // Standard Claude / Cursor / Antigravity config
    "mcpServers": {
      "github": {
        "command": "npx",
        "args": ["-y", "@modelcontextprotocol/server-github"],
        "env": { "GITHUB_PERSONAL_ACCESS_TOKEN": "ghp_secret_value" },
      },
      "remote-docs": {
        "url": "https://mcp.context7.com/mcp/",
        "headers": { "Authorization": "Bearer secret_bearer_token" },
      },
    },
  }`, { existingNames: ['github'], activationMode: 'on_demand' })

  assert.equal(jsonc.ok, true)
  assert.equal(jsonc.format, 'mcpServers')
  assert.equal(jsonc.items.length, 2)
  assert.equal(jsonc.items[0].serverName, 'github_2')
  assert.equal(jsonc.items[0].renamed, true)
  assert.equal(jsonc.items[0].status, 'ready')
  assert.deepEqual(jsonc.items[0].preview.envKeys, ['GITHUB_PERSONAL_ACCESS_TOKEN'])
  assert.ok(!JSON.stringify(jsonc.items[0].preview).includes('ghp_secret_value'))
  assert.equal(jsonc.items[1].preview.transport, 'streamable-http')
  assert.ok(!JSON.stringify(jsonc.items[1].preview).includes('secret_bearer_token'))

  const codex = parsePastedConfigs(`
[mcp_servers.exa]
command = "npx"
args = ["-y", "exa-mcp-server"]
enabled_tools = ["web_search"]
[mcp_servers.exa.env]
EXA_API_KEY = "exa_secret_123"
`)
  assert.equal(codex.ok, true)
  assert.equal(codex.format, 'codexToml')
  assert.equal(codex.items[0].serverName, 'exa')
  assert.deepEqual(codex.items[0].candidate.enabledTools, ['web_search'])
  assert.equal(codex.items[0].candidate.env.EXA_API_KEY, 'exa_secret_123')
  assert.ok(!JSON.stringify(codex.items[0].preview).includes('exa_secret_123'))

  const opencode = parsePastedConfigs(JSON.stringify({
    mcp: {
      playwright: {
        type: 'local',
        command: ['npx', '-y', '@playwright/mcp@latest'],
        environment: { PW_TOKEN: 'pw_secret' },
        enabled: true,
      },
    },
  }))
  assert.equal(opencode.ok, true)
  assert.equal(opencode.format, 'opencode')
  assert.equal(opencode.items[0].candidate.command, 'npx')
  assert.deepEqual(opencode.items[0].candidate.args, ['-y', '@playwright/mcp@latest'])
  assert.equal(opencode.items[0].candidate.env.PW_TOKEN, 'pw_secret')

  const zed = parsePastedConfigs(JSON.stringify({
    context_servers: {
      postgres: {
        command: { path: 'npx', args: ['-y', '@modelcontextprotocol/server-postgres'], env: { PGPASSWORD: 'pg_secret' } },
      },
    },
  }))
  assert.equal(zed.ok, true)
  assert.equal(zed.format, 'zed')
  assert.equal(zed.items[0].candidate.command, 'npx')
  assert.equal(zed.items[0].candidate.env.PGPASSWORD, 'pg_secret')

  const fragment = parsePastedConfigs('"memory": { "command": "npx", "args": ["-y", "@modelcontextprotocol/server-memory"] },')
  assert.equal(fragment.ok, true)
  assert.equal(fragment.format, 'named')
  assert.equal(fragment.items[0].serverName, 'memory')

  const single = parsePastedConfigs('{ "url": "https://mcp.linear.app/mcp/" }')
  assert.equal(single.ok, true)
  assert.equal(single.format, 'single')
  assert.equal(single.items[0].candidate.transport, 'streamable-http')
})

test('parsePastedConfigs rejects malformed, empty or oversized batches without echoing secrets', () => {
  for (const bad of ['', '   ', 'not json', '{"unrelated": 123}', '[mcp_servers.broken]\ncommand = ']) {
    const res = parsePastedConfigs(bad)
    assert.equal(res.ok, false)
  }
  const withBlocked = parsePastedConfigs(JSON.stringify({
    mcpServers: {
      bad_sse: { type: 'sse', url: 'https://secret-token.test/sse?api_key=TOP_SECRET' },
      good_local: { command: 'node', args: ['index.js'] },
    },
  }))
  assert.equal(withBlocked.ok, true)
  assert.equal(withBlocked.items[0].status, 'blocked')
  assert.equal(withBlocked.items[0].errorCode, 'unsupported_transport')
  assert.equal(withBlocked.items[1].status, 'ready')

  const huge = Object.fromEntries(Array.from({ length: 51 }, (_, i) => ['s_' + i, { command: 'node' }]))
  const overLimit = parsePastedConfigs(JSON.stringify({ mcpServers: huge }))
  assert.equal(overLimit.ok, false)
  assert.equal(overLimit.errorCode, 'invalid_selection')
})
