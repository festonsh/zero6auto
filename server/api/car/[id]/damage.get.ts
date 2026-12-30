import type { H3Event } from 'h3'
import type { EncarDamageReport } from '#shared/types/encar'
import type { DamageReport } from '#shared/utils/damage'

/**
 * The damage call (every insurance claim + the inspection report of one car), cached like the car itself
 * (ENCAR_CACHE_S, `swr: false`). An answer with `complete: false` (one of the two records could not be read) is
 * thrown, so it is never cached or kept: the page says "try again" instead of showing a gap as a clean car.
 */
const fetchDamage = defineCachedFunction(
  async (event: H3Event, id: string): Promise<DamageReport> => {
    const raw = await encarFetch<EncarDamageReport>(event, '/car', { id, damage: '1' })
    if (!raw || raw.complete === false) {
      incomplete.set(id, Date.now() + INCOMPLETE_MS)
      throw createError({ statusCode: 502, statusMessage: 'ENCAR_UNAVAILABLE' })
    }
    const report = toDamageReport(raw)
    await keepAnswer('damage', id, report) // for the hours when no new call can be made (server/utils/stale.ts)
    return report
  },
  { maxAge: ENCAR_CACHE_S, swr: false, name: 'encar-damage', getKey: (_event, id) => `damage:v1:${id}` },
)

/** Cars whose report came back incomplete: not asked again for 2 minutes, so reloading does not spend calls. */
const incomplete = new Map<string, number>()
const INCOMPLETE_MS = 2 * 60 * 1000

/**
 * GET /api/car/42644881/damage → DamageReport. Asked by the car page when the visitor reaches the body-check
 * section, never for a list. Crawlers cause no Encar call here: they get the kept answer or 429.
 * 404 for anything that is not an Encar id (own cars carry their panels in /api/car/z…).
 */
export default defineEventHandler(async (event) => {
  const raw = getRouterParam(event, 'id') ?? ''
  if (!/^\d{5,12}$/.test(raw)) {
    throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  }
  const id = String(Number(raw)) // one cache entry per car, as in /api/car/[id]
  if (isBot(event)) {
    const kept = await lastAnswer<DamageReport>('damage', id)
    if (kept) return kept
    setResponseHeader(event, 'retry-after', 3600)
    throw createError({ statusCode: 429, statusMessage: 'QUOTA_RESERVED' })
  }
  const wait = incomplete.get(id)
  if (wait) {
    if (wait > Date.now()) throw createError({ statusCode: 502, statusMessage: 'ENCAR_UNAVAILABLE' })
    incomplete.delete(id)
  }
  if (incomplete.size > 5000) incomplete.clear()
  return fetchDamage(event, id).catch(async (err: { statusCode?: number }) => {
    // No call possible (quota, rate limit, Encar down, incomplete answer): the last full report, if one was kept.
    const older = canUseOlderAnswer(err) ? await lastAnswer<DamageReport>('damage', id) : null
    if (!older) throw err
    setResponseHeader(event, 'x-older-answer', '1')
    return older
  })
})
