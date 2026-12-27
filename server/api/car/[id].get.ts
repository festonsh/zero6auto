import type { H3Event } from 'h3'
import type { EncarDetail } from '#shared/types/encar'

/**
 * The Encar call, cached 2 hours (ENCAR_CACHE_S). `swr: false`: an entry older than that is dropped and the visitor waits for
 * Encar. With Nitro's default (serve the old entry, refresh behind it) an answer of any age was shown as current,
 * and a sold car kept answering 200 because its 404 only reached the log. Bump the version when CarDetail changes shape.
 */
const fetchCar = defineCachedFunction(
  async (event: H3Event, id: string) => {
    const car = toCarDetail(await encarFetch<EncarDetail>(event, '/car', { id }))
    await keepAnswer('car', id, car) // for the hours when no new call can be made (server/utils/stale.ts)
    return car
  },
  { maxAge: ENCAR_CACHE_S, swr: false, name: 'encar-car', getKey: (_event, id) => `car:v3:${id}` },
)

/**
 * Cars Encar answered 404 for, with the answer and when to forget it. Errors are not kept by the cache above, so
 * without this every visit to an old link (a saved car, a shared URL, a search engine) spent one Encar call to hear
 * "sold" again. A sold car does not come back: 6 h. Any other 404 may be a hiccup: 10 min.
 */
const gone = new Map<string, { code: string; until: number }>()
const SOLD_MS = 6 * 60 * 60 * 1000
const OTHER_404_MS = 10 * 60 * 1000
const GONE_MAX = 5000

/**
 * GET /api/car/42845109 → CarDetail. 404 with SOLD_OR_REMOVED when the car is gone.
 * GET /api/car/z12 → one of the dealer's own cars, from the site's database: no Encar call, no price rating.
 */
export default defineEventHandler(async (event) => {
  const raw = getRouterParam(event, 'id') ?? ''
  const ownRow = ownRowId(raw)
  if (ownRow !== null) return ownCarDetail(ownRow)
  if (!/^\d{5,12}$/.test(raw)) {
    throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  }
  const id = String(Number(raw)) // "0042845109" is the same car and must not be a second cache entry
  const known = gone.get(id)
  if (known) {
    if (known.until > Date.now()) throw createError({ statusCode: 404, statusMessage: known.code })
    gone.delete(id)
  }
  const car = await fetchCar(event, id).catch(async (err: { statusCode?: number; statusMessage?: string }) => {
    // No call possible (quota spent, rate limit, Encar down): the last good answer for this car, if we have one.
    const older = canUseOlderAnswer(err) ? await lastAnswer<ReturnType<typeof toCarDetail>>('car', id) : null
    if (older) {
      setResponseHeader(event, 'x-older-answer', '1')
      return older
    }
    // Never opened before, but seen in a search: the error carries the list data, so the page can show the car
    // (photo, name, price, basic facts) and say that the full details come later, instead of an error page.
    if (canUseOlderAnswer(err)) {
      const summary = (await keptCars()).find((c) => c.id === id)
      if (summary) throw createError({ statusCode: err.statusCode, statusMessage: err.statusMessage, data: { summary: withCurrentPrice(summary) } })
    }
    if (err?.statusCode === 404) {
      const code = err.statusMessage ?? 'NOT_FOUND'
      // Full: forget the oldest entry (a Map keeps insertion order), never all of them at once.
      if (gone.size >= GONE_MAX) gone.delete(gone.keys().next().value!)
      gone.set(id, { code, until: Date.now() + (code === 'SOLD_OR_REMOVED' ? SOLD_MS : OTHER_404_MS) })
    }
    throw err
  })
  await learnMarket([car])
  return (await withRatings([car]))[0]!
})
