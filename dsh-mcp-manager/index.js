import { createManager } from './lib/manager.js'
import { loadHostModule } from './lib/host.js'
import { registerHttpRoutes } from './lib/http.js'
import { redactError } from './lib/servers.js'

export { Config, defineConfig, loadHostModule } from './lib/host.js'
export { createManager, registerHttpRoutes }
export const name = 'local-mcp-manager'
export const inject = ['tools']

export async function apply(ctx, config) {
  const settings = ctx.get?.('settings')
  if (typeof settings?.configure === 'function') ctx.effect(() => settings.configure({ auto: false }), 'mcp-manager.settings')
  let mcpClient = null, mcpError = ''
  try { mcpClient = await loadHostModule('@deepseek-ai/dsh-mcp-client') } catch (error) { mcpError = redactError(error); ctx.logger?.warn?.(`mcp-manager: ${mcpError}`) }
  const manager = createManager(ctx, config, { mcpClient, mcpError })
  ctx.tools.register({
    name: 'mcp_manager',
    description: 'Manage MCP servers for this DeepSeek Harness profile. Use list to find servers. When a needed server is in standby, activate it by id or serverName, then use its returned MCP tool names normally. Release it when finished or let it expire after five idle minutes. Use restart to reconnect an enabled server without altering saved configuration. Use probe for a one-shot handshake and tool listing. To import, discover, preview_import the chosen keys, then import_many with the same keys, activationMode and previewRevision. Use preview_sync and sync_plugin to apply a scanned Codex plugin update. Config changes require profile persistence. Saved credentials are redacted.',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['list', 'discover', 'add', 'add_many', 'parse_paste', 'preview_import', 'import_many', 'preview_sync', 'sync_plugin', 'import', 'update', 'enable', 'disable', 'activate', 'release', 'restart', 'probe', 'remove'] },
        id: { type: 'string' }, key: { type: 'string' }, kind: { type: 'string', enum: ['remote', 'local'] },
        text: { type: 'string', description: 'Raw JSON/JSONC or Codex [mcp_servers.*] TOML snippet for parse_paste.' },
        servers: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'object' }, description: 'Batch of validated server specs for add_many.' },
        serverName: { type: 'string', description: '1–32 letters, digits, underscores or hyphens.' },
        transport: { type: 'string', enum: ['stdio', 'streamable-http'] },
        activationMode: { type: 'string', enum: ['always', 'on_demand'], description: 'On-demand servers wait for activate. Batch imports default to on_demand.' },
        authMode: { type: 'string', enum: ['manual', 'oauth'], description: 'OAuth for a remote server requires owner authorization in the management panel.' },
        oauthClientId: { type: 'string', description: 'Optional pre-registered public OAuth client ID.' },
        enabledTools: { type: ['array', 'null'], items: { type: 'string' }, description: 'Raw MCP tool allowlist. [] permits none; null resets the allowlist on update.' },
        disabledTools: { type: 'array', items: { type: 'string' }, description: 'Raw tool denylist, applied after the allowlist.' },
        keys: { type: 'array', minItems: 1, maxItems: 100, uniqueItems: true, items: { type: 'string' } },
        previewRevision: { type: 'string', description: 'Revision returned by preview_import for the exact selection and activationMode.' },
        url: { type: 'string' }, command: { type: 'string' }, args: { type: 'array', items: { type: 'string' } },
        cwd: { type: 'string' }, enabled: { type: 'boolean' }, label: { type: 'string' },
        env: { type: 'object', additionalProperties: { type: 'string' }, description: 'Omit on update to retain existing values; {} explicitly clears.' },
        headers: { type: 'object', additionalProperties: { type: 'string' }, description: 'Omit on update to retain existing values; {} explicitly clears.' },
      }, required: ['action'],
    },
    output: { schema: { type: 'object' }, render(_args, value) { return [{ type: 'text', text: JSON.stringify(value, null, 2) }] } },
    execute: manager.handleAction,
  })
  registerHttpRoutes(ctx, manager)
}
