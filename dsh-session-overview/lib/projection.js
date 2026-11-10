/**
 * Read-only facts from the committed Session journal. The registry owns replay,
 * caching and publication; this module never receives a Session or reads files.
 * Native token projections and native change-summary routes remain authoritative.
 */
export const SESSION_OVERVIEW_PROJECTION_KEY = 'sessionOverview'
export const SESSION_OVERVIEW_STATE_VERSION = 1

function record(value, field) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`session-overview: ${field} must be an object`)
  }
  return value
}

function text(value, field, allowEmpty = false) {
  if (typeof value !== 'string' || (!allowEmpty && value.trim().length === 0)) {
    throw new TypeError(`session-overview: ${field} must be ${allowEmpty ? 'a string' : 'a nonempty string'}`)
  }
  return value
}

function optionalText(value, field) {
  return value === undefined || value === null ? null : text(value, field)
}

function count(value, field, minimum = 0) {
  if (!Number.isSafeInteger(value) || Object.is(value, -0) || value < minimum) {
    throw new TypeError(`session-overview: ${field} must be a safe integer >= ${minimum}`)
  }
  return value
}

function optionalCount(value, field, minimum = 0) {
  return value === undefined || value === null ? null : count(value, field, minimum)
}

/** All absent source facts are explicit nulls; no machine or profile fallback. */
export function initSessionOverview(header = {}, inheritedEventCount = 0) {
  record(header, 'SessionHeader')
  return {
    inheritedEventCount: count(inheritedEventCount, 'inheritedEventCount'),
    value: {
      environment: {
        sessionId: optionalText(header.id, 'SessionHeader.id'),
        createdAt: optionalCount(header.createdAt, 'SessionHeader.createdAt'),
        cwd: optionalText(header.cwd, 'SessionHeader.cwd'),
        agentPreset: optionalText(header.agentPreset, 'SessionHeader.agentPreset'),
        provider: null,
        model: null,
        title: null,
        parentSession: optionalText(header.parentSession, 'SessionHeader.parentSession'),
        origin: optionalText(header.origin, 'SessionHeader.origin'),
      },
      outputs: { files: [], total: 0 },
      connectors: {
        servers: [], toolCount: 0, mcpToolCount: 0, headerSeq: null,
        source: null, health: 'not-probed',
      },
      context: { contextWindow: null, lastUsage: null },
      changes: { records: [], latest: null },
    },
  }
}

function withValue(state, patch) {
  if (Object.keys(patch).every((key) => state.value[key] === patch[key])) return state
  return { ...state, value: { ...state.value, ...patch } }
}

function withEnvironment(environment, patch) {
  if (Object.keys(patch).every((key) => environment[key] === patch[key])) return environment
  return { ...environment, ...patch }
}

function sameStrings(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

/** Namespace evidence only: a schema name is never a live connection probe. */
function namespaceOf(name) {
  return /^mcp__(.+?)__(.+)$/.exec(name)?.[1] ?? null
}

function connectorsFrom(header, seq) {
  const tools = header.tools
  if (tools !== undefined && !Array.isArray(tools)) {
    throw new TypeError('session-overview: request/header.tools must be an array when present')
  }
  const names = [...new Set((tools ?? []).map((tool) => text(record(tool, 'ToolSchema').name, 'ToolSchema.name')))].sort()
  const namespaces = new Map()
  for (const name of names) {
    const namespace = namespaceOf(name)
    if (namespace === null) continue
    const registered = namespaces.get(namespace) ?? []
    registered.push(name)
    namespaces.set(namespace, registered)
  }
  const servers = [...namespaces].sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([name, tools]) => ({ name, tools, count: tools.length }))
  return {
    servers,
    toolCount: names.length,
    mcpToolCount: servers.reduce((total, server) => total + server.count, 0),
    headerSeq: count(seq, 'request/header.seq'),
    source: 'request/header',
    health: 'not-probed',
  }
}

function sameConnectors(left, right) {
  return left.toolCount === right.toolCount && left.mcpToolCount === right.mcpToolCount
    && left.headerSeq === right.headerSeq && left.source === right.source
    && left.servers.length === right.servers.length && left.servers.every((server, index) => {
      const other = right.servers[index]
      return server.name === other.name && server.count === other.count && sameStrings(server.tools, other.tools)
    })
}

function sameFile(left, right) {
  return left.path === right.path && left.description === right.description
    && left.seq === right.seq && left.index === right.index
    && left.turn === right.turn && left.callId === right.callId
}

function presentedFiles(outputs, event) {
  const data = record(event.data, 'deliverables/presented.data')
  const seq = count(event.seq, 'deliverables/presented.seq')
  const turn = count(data.turn, 'deliverables/presented.turn', 1)
  const callId = text(data.callId, 'deliverables/presented.callId')
  if (!Array.isArray(data.files)) throw new TypeError('session-overview: deliverables/presented.files must be an array')
  const declarations = new Map()
  for (const [index, raw] of data.files.entries()) {
    const file = record(raw, 'PresentedFile')
    const next = {
      // Preserve the durable path byte for byte. Native services resolve legacy
      // relative declarations against the original Session workspace, not cwd.
      path: text(file.path, 'PresentedFile.path'),
      description: file.description === undefined ? null : text(file.description, 'PresentedFile.description', true),
      seq, index, turn, callId,
    }
    declarations.set(next.path, next)
  }
  // Collapse this batch before upserting, preserving each last declaration's
  // original index. Replaying duplicate paths must not reorder old entries.
  let files = outputs.files
  for (const next of [...declarations.values()].sort((left, right) => left.index - right.index)) {
    const previous = files.findIndex((entry) => entry.path === next.path)
    if (previous >= 0 && sameFile(files[previous], next)) continue
    if (files === outputs.files) files = files.slice()
    if (previous >= 0) files.splice(previous, 1)
    files.push(next)
  }
  if (files.length === outputs.files.length && files.every((file, index) => sameFile(file, outputs.files[index]))) return outputs
  return { files, total: files.length }
}

function workspaceChanges(changes, event) {
  const data = record(event.data, 'workspace/changes.data')
  const next = {
    seq: count(event.seq, 'workspace/changes.seq'),
    turn: count(data.turn, 'workspace/changes.turn', 1),
  }
  const previous = changes.records.findIndex((entry) => entry.turn === next.turn)
  if (previous >= 0 && changes.records[previous].seq === next.seq) return changes
  const records = changes.records.slice()
  if (previous >= 0) records.splice(previous, 1)
  records.push(next)
  return { records, latest: next }
}

/** Final provider usage wins; otherwise use the last durable embedded sample. */
function usageOf(event) {
  if (event.type === 'assistant/message' && event.data.usage !== undefined) return event.data.usage
  const stream = event.data.stream
  if (!Array.isArray(stream)) throw new TypeError('session-overview: Assistant stream must be an array')
  for (let index = stream.length - 1; index >= 0; index--) {
    const entry = stream[index]
    if (entry?.type === 'chunk' && entry.chunk?.type === 'usage') return entry.chunk.usage
  }
  return undefined
}

const USAGE_FIELDS = ['inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'cacheWriteTokens', 'reasoningTokens']

function usageSample(event, usage) {
  record(usage, 'TokenUsage')
  const sample = {
    seq: count(event.seq, 'Assistant.seq'),
    turn: count(event.data.turn, 'Assistant.turn', 1),
    step: count(event.data.step, 'Assistant.step'),
    inputTokens: count(usage.inputTokens, 'TokenUsage.inputTokens'),
    outputTokens: count(usage.outputTokens, 'TokenUsage.outputTokens'),
  }
  for (const field of USAGE_FIELDS.slice(2)) {
    if (usage[field] !== undefined) sample[field] = count(usage[field], `TokenUsage.${field}`)
  }
  return sample
}

function sameUsage(left, right) {
  return left !== null && left.seq === right.seq && left.turn === right.turn && left.step === right.step
    && USAGE_FIELDS.every((field) => left[field] === right[field])
}

/** Pure incremental fold. Unknown and irrelevant events retain the exact state. */
export function applySessionOverview(state, event) {
  switch (event.type) {
    case 'working-directory/change':
      return withValue(state, {
        environment: withEnvironment(state.value.environment, {
          cwd: text(record(event.data, 'working-directory/change.data').cwd, 'working-directory/change.cwd'),
        }),
      })
    case 'agent-preset/selected':
      return withValue(state, {
        environment: withEnvironment(state.value.environment, {
          agentPreset: text(record(event.data, 'agent-preset/selected.data').agentPreset, 'agent-preset/selected.agentPreset'),
        }),
      })
    case 'session/title':
      return withValue(state, {
        environment: withEnvironment(state.value.environment, {
          title: text(record(event.data, 'session/title.data').title, 'session/title.title'),
        }),
      })
    case 'request/header': {
      const header = record(record(event.data, 'request/header.data').header, 'request/header.header')
      const config = record(header.config, 'request/header.config')
      const candidate = connectorsFrom(header, event.seq)
      return withValue(state, {
        environment: withEnvironment(state.value.environment, {
          provider: text(config.provider, 'request/header.provider'),
          model: text(config.model, 'request/header.model'),
        }),
        connectors: sameConnectors(state.value.connectors, candidate) ? state.value.connectors : candidate,
      })
    }
    case 'request/context': {
      const data = record(event.data, 'request/context.data')
      const contextWindow = optionalCount(data.contextWindow, 'request/context.contextWindow', 1)
      return withValue(state, {
        environment: withEnvironment(state.value.environment, {
          provider: text(data.provider, 'request/context.provider'),
          model: text(data.model, 'request/context.model'),
        }),
        context: contextWindow === state.value.context.contextWindow ? state.value.context : { ...state.value.context, contextWindow },
      })
    }
    case 'deliverables/presented':
      if (count(event.seq, 'deliverables/presented.seq') < state.inheritedEventCount) return state
      return withValue(state, { outputs: presentedFiles(state.value.outputs, event) })
    case 'workspace/changes':
      if (count(event.seq, 'workspace/changes.seq') < state.inheritedEventCount) return state
      return withValue(state, { changes: workspaceChanges(state.value.changes, event) })
    case 'assistant/message':
    case 'assistant/attempt': {
      record(event.data, 'Assistant.data')
      const usage = usageOf(event)
      if (usage === undefined) return state
      const lastUsage = usageSample(event, usage)
      if (sameUsage(state.value.context.lastUsage, lastUsage)) return state
      return withValue(state, { context: { ...state.value.context, lastUsage } })
    }
    default:
      return state
  }
}

/** The raw view has no allocation or runtime dependency and is reference-stable. */
export function viewSessionOverview(state) { return state.value }

/** Real, strict runtime schemas: malformed cache/view facts fail, not default. */
export function createSessionOverviewSchemas(z) {
  const integer = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).refine((value) => !Object.is(value, -0))
  const positive = integer.refine((value) => value > 0)
  const nonempty = z.string().refine((value) => value.trim().length > 0)
  const file = z.object({
    path: nonempty, description: z.string().nullable(), seq: integer, index: integer, turn: positive, callId: nonempty,
  }).strict()
  const change = z.object({ seq: integer, turn: positive }).strict()
  const usage = z.object({
    seq: integer, turn: positive, step: integer,
    inputTokens: integer, outputTokens: integer, totalTokens: integer.optional(),
    cacheReadTokens: integer.optional(), cacheWriteTokens: integer.optional(), reasoningTokens: integer.optional(),
  }).strict()
  const server = z.object({ name: nonempty, tools: z.array(nonempty), count: integer }).strict()
  const viewSchema = z.object({
    environment: z.object({
      sessionId: nonempty.nullable(), createdAt: integer.nullable(), cwd: nonempty.nullable(),
      agentPreset: nonempty.nullable(), provider: nonempty.nullable(), model: nonempty.nullable(),
      title: nonempty.nullable(), parentSession: nonempty.nullable(), origin: nonempty.nullable(),
    }).strict(),
    outputs: z.object({ files: z.array(file), total: integer }).strict(),
    connectors: z.object({
      servers: z.array(server), toolCount: integer, mcpToolCount: integer, headerSeq: integer.nullable(),
      source: z.literal('request/header').nullable(), health: z.literal('not-probed'),
    }).strict(),
    context: z.object({ contextWindow: positive.nullable(), lastUsage: usage.nullable() }).strict(),
    changes: z.object({ records: z.array(change), latest: change.nullable() }).strict(),
  }).strict().superRefine((value, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path, message })
    const files = value.outputs.files
    if (value.outputs.total !== files.length || new Set(files.map((file) => file.path)).size !== files.length) {
      issue(['outputs'], 'Outputs must have one declaration per exact durable path and an honest total')
    }
    const connectors = value.connectors
    if ((connectors.headerSeq === null) !== (connectors.source === null)) {
      issue(['connectors'], 'Connector source and request-header coordinate must be present together')
    }
    const toolNames = connectors.servers.flatMap((server) => server.tools)
    if (connectors.mcpToolCount !== toolNames.length || connectors.toolCount < toolNames.length
      || new Set(toolNames).size !== toolNames.length
      || new Set(connectors.servers.map((server) => server.name)).size !== connectors.servers.length
      || connectors.servers.some((server) => server.count !== server.tools.length || server.tools.some((name) => namespaceOf(name) !== server.name))
      || (connectors.source === null && (connectors.toolCount !== 0 || connectors.servers.length !== 0))) {
      issue(['connectors'], 'Connector counts and namespace evidence must agree')
    }
    const { records, latest } = value.changes
    const last = records.at(-1)
    if (new Set(records.map((entry) => entry.turn)).size !== records.length
      || new Set(records.map((entry) => entry.seq)).size !== records.length
      || (last === undefined ? latest !== null : latest === null || last.seq !== latest.seq || last.turn !== latest.turn)) {
      issue(['changes'], 'Changes must retain the latest announcement per turn and its exact last coordinate')
    }
  })
  const stateSchema = z.object({ inheritedEventCount: integer, value: viewSchema }).strict().superRefine((state, ctx) => {
    if (state.value.outputs.files.some((file) => file.seq < state.inheritedEventCount)
      || state.value.changes.records.some((entry) => entry.seq < state.inheritedEventCount)) {
      ctx.addIssue({ code: 'custom', message: 'Outputs and Changes must belong to the Session own suffix' })
    }
  })
  return { stateSchema, viewSchema }
}

export function createSessionOverviewDefinition(z) {
  const { stateSchema, viewSchema } = createSessionOverviewSchemas(z)
  return {
    key: SESSION_OVERVIEW_PROJECTION_KEY,
    stateVersion: SESSION_OVERVIEW_STATE_VERSION,
    stateSchema,
    init: initSessionOverview,
    apply: applySessionOverview,
    wire: { viewSchema, view: viewSessionOverview, summary: false },
  }
}
