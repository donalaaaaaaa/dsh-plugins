import { z } from 'zod'
import { createSessionOverviewDefinition } from './lib/projection.js'

export { SESSION_OVERVIEW_PROJECTION_KEY, SESSION_OVERVIEW_STATE_VERSION } from './lib/projection.js'
export const name = 'session-overview'
export const inject = ['sessionProjections']

/** Only a framework-owned projection: no event subscription, history scan or I/O. */
export async function apply(ctx) {
  const handle = await ctx.sessionProjections.register(createSessionOverviewDefinition(z))
  // The ready handle remains owned by this plugin; register also owns its fiber reference.
  ctx.effect(() => () => handle.dispose())
}
