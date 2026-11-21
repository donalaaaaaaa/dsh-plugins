import { createHash } from 'node:crypto'

const resourceTools = new Map([
  ['resources/list', 'list_mcp_resources'],
  ['resources/templates/list', 'list_mcp_resource_templates'],
  ['resources/read', 'read_mcp_resource'],
])

// DSH rc.3 and rc.5 use a 64-character public namespace with a 12-hex
// SHA-256 suffix whenever the original qualified name is normalized.
function publicName(serverName, rawName) {
  const joined = 'mcp__' + serverName + '__' + rawName
  const clean = joined.replace(/[^A-Za-z0-9_-]/g, '_')
  if (joined === clean && joined.length <= 64) return joined
  const hash = createHash('sha256').update(serverName + '\0' + rawName).digest('hex').slice(0, 12)
  return clean.slice(0, 51) + '_' + hash
}

export function rawToolName(serverName, definition) {
  const prefix = 'mcp__' + serverName + '__'
  const name = definition.name
  if (typeof name !== 'string' || !name.startsWith(prefix) || name.length > 64 || !/^[A-Za-z0-9_-]+$/.test(name)) return undefined
  if (!/_[a-f0-9]{12}$/.test(name)) return name.slice(prefix.length)

  // A clean wire name can look exactly like the public hash of another name.
  // These host versions attribute empty MCP results to the raw wire name in
  // their local output renderer. This pure projection makes no tools/call.
  // Refuse an ambiguous identity if either host contract changes.
  try {
    const result = definition.output?.render?.({}, { content: [] })
    const match = result?.[0]?.type === 'text' && /^\((.+) returned no model-visible content\)$/s.exec(result[0].text)
    if (match && publicName(serverName, match[1]) === name) return match[1]
  } catch { /* Unknown projection: never infer a raw name from hash text. */ }
  return undefined
}

export function createPolicyClient(client, server, hooks = {}) {
  const enabled = server.enabledTools === undefined ? undefined : new Set(server.enabledTools)
  const disabled = new Set(server.disabledTools ?? [])
  const restricted = enabled !== undefined || disabled.size > 0
  if (!restricted && !hooks.onCallStart && !hooks.onCallEnd) return client
  const allowed = name => !disabled.has(name) && (!enabled || enabled.has(name))

  async function run(name, execute) {
    hooks.onCallStart?.(name)
    try { return await execute() }
    finally { hooks.onCallEnd?.(name) }
  }

  return {
    name: client.name, inject: client.inject, Config: client.Config,
    async apply(ctx, config) {
      // extend() keeps the effect owner, status cell and transport on this
      // MCP fiber. The actual registry only receives admitted definitions.
      const tools = ctx.tools
      let scoped = ctx.extend({
        tools: {
          register(definition, ...options) {
            const name = restricted ? rawToolName(server.serverName, definition) : definition.name
            if (name === undefined) {
              ctx.logger?.warn?.('mcp-manager: skipped tool with unverifiable MCP identity in ' + server.serverName)
              return () => {}
            }
            if (restricted && !allowed(name)) return () => {}
            let live = true
            const dispose = tools.register({
              ...definition,
              async execute(...args) {
                if (!live) throw new Error('MCP tool registration is no longer active')
                return run(name, () => definition.execute(...args))
              },
            }, ...options)
            return () => { live = false; return dispose() }
          },
        },
        get mcpResources() {
          // This getter runs on the nested, injected resource-provider fiber.
          const resources = this.get('mcpResources')
          return {
            register(name, provider) {
              let live = true
              const dispose = resources.register(name, {
                async request(request, ...args) {
                  const helper = resourceTools.get(request.method)
                  if (!live || !helper || !allowed(helper)) throw new Error('MCP resource operation is not permitted')
                  return run(helper, () => provider.request(request, ...args))
                },
              })
              return () => { live = false; return dispose() }
            },
          }
        },
      })
      if (![...resourceTools.values()].some(allowed)) {
        // Generic resource tools may remain present for other MCPs. This
        // instance contributes no provider, even to a direct resource call.
        scoped = scoped.isolate('mcpResources')
      }
      return client.apply(scoped, config)
    },
  }
}

