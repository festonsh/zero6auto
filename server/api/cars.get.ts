import type { H3Event } from 'h3'
import type { EncarSearchResponse } from '#shared/types/encar'

/**
 * The Encar call, cached 2 hours (allowed by encar-api.com, as the client was told on 2026-12-25). Same filters = no new call.
 * `swr: false`: an older entry is dropped, never shown as current (see server/api/car/[id].get.ts).
 * Every fresh answer is also kept on disk (server/utils/stale.ts) for the hours when no new call can be made.
 */
const searchEncar = defineCachedFunction(
  async (event: H3Event, query: Record<string, string>, optional: boolean) => {
    const data = await encarFetch<EncarSearchResponse>(event, '/cars', query, { optional })
    const answer = { total: data.total, cars: (data.results ?? []).map(toCarSummary) }
    await keepAnswer('cars', cacheKey('cars:v3', query), answer)
    return answer
  },
  { maxAge: ENCAR_CACHE_S, swr: false, name: 'encar-cars', getKey: (_event, query) => cacheKey('cars:v3', query) },
)

/**
 * GET /api/cars?marka=BMW&vitiNga=2020… → { total, page, pageSize, cars: CarSummary[], partial }
 * Price ratings are added after the cache, from the prices the site has seen so far.
 * `_opt=1`: the page works without this answer (live count, similar cars); a cached answer is
 * still served, but no new Encar call is made once only the quota reserve is left.
 *
 * The dealer's own cars (admin panel) that match the same filters come first on page 1, at most OWN_FIRST of them:
 * they are read from the site's database and cost no Encar call. They get no price rating and do not enter the
 * Korean market prices. If Encar cannot answer at all, they are still shown (`partial`).
 * `burimi=own` lists only them (every match, paged, no Encar call); `burimi=korea` leaves them out.
 */
const OWN_FIRST = 12
export default defineEventHandler(async (event) => {
  const raw = getQuery(event) as QueryLike
  const filters = searchVariant(parseFilters(raw), raw)
  const optional = getQuery(event)._opt === '1'
  // "tucson" and "Tucson" are one search: use the spelling the site has seen, so they share one cache entry.
  if (!hasMultiple(filters) && filters.make && filters.model) {
    const typed = filters.model.toLowerCase()
    filters.model = (await modelsOf(filters.make)).find((m) => m.toLowerCase() === typed) ?? filters.model
  }
  // One make (and one model) in the search → its own percentage turns the price filter into Korean euros.
  const oneMake = filters.make && !filters.make.includes('|') ? filters.make : null
  const oneModel = oneMake && filters.model && !filters.model.includes('|') ? filters.model : null
  const query = filtersToEncar(filters, (eur) => koreaEurFromSelling(eur, oneMake, oneModel))
  // "Veturat tona": the site's own database is the whole answer, no Encar call. "Nga Korea": no own cars in the list.
  if (filters.source === 'own') {
    const all = ownCarsFor(filters)
    return {
      group: 0, scanned: 0, more: false, total: all.length, page: filters.page, pageSize: PAGE_SIZE,
      cars: all.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), partial: false,
    }
  }
  const ownAll = filters.source === 'korea' ? [] : ownCarsFor(filters).slice(0, OWN_FIRST)
  /** Counted on every page, so the total does not change while paging; shown on the first page only. */
  const ownCount = ownAll.length
  if (hasMultiple(filters)) {
    const batch = Number(getQuery(event).grupi)
    const group = Number.isInteger(batch) && batch > 0 && batch <= MAX_PAGE ? batch : 1
    query.count = '50'
    query.page = String(group - 1)
    const result = await searchEncar(event, query, optional)
    const found = result.cars.filter(car => matchesSelection(car, filters))
    const start = (filters.page - 1) * PAGE_SIZE
    const cars = found.slice(start, start + PAGE_SIZE)
    await learnMarket(cars)
    const own = filters.page === 1 && group === 1 ? ownAll : []
    return {
      total: found.length + ownCount, page: filters.page, pageSize: PAGE_SIZE, cars: [...own, ...await withRatings(cars)],
      partial: false, group, scanned: result.cars.length, more: group < MAX_PAGE && group * 50 < result.total,
    }
  }
  const data = await searchEncar(event, query, optional).catch((err: { statusMessage?: string }) => {
    // Requests for the same search share one call. If that call was refused because its first requester was a
    // crawler over its budget or an optional request, a visitor who really needs the answer asks once more.
    if (err?.statusMessage === 'QUOTA_RESERVED' && !optional && !isBot(event)) return searchEncar(event, query, optional)
    throw err
  }).catch(async (err: { statusCode?: number }) => {
    // No call possible (quota spent, rate limit, Encar down): the last good answer for this search, if we have one.
    const older = canUseOlderAnswer(err) ? await lastAnswer<{ total: number; cars: ReturnType<typeof toCarSummary>[]; partial?: boolean }>('cars', cacheKey('cars:v3', query)) : null
    setResponseHeader(event, 'x-older-answer', '1')
    if (older) return older
    // A search never made before: the same filters on the cars the site has kept. A part of the market only,
    // so the answer says `partial` and the page tells the visitor. Not possible for filters a car summary lacks.
    if (!canUseOlderAnswer(err) || needsLiveSearch(filters)) throw err
    const found = filterCars(await keptCars(), filters)
    if (!found.length) throw err
    return { total: found.length, cars: found.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE), partial: true }
  }).catch((err) => {
    // Nothing from Encar and nothing kept: the own cars alone are still an answer, marked as a part of the list.
    if (!ownCount || filters.page !== 1) throw err
    return { total: 0, cars: [] as ReturnType<typeof toCarSummary>[], partial: true }
  })
  await learnMarket(data.cars)
  return {
    group: 0, scanned: 0, more: false,
    total: data.total + ownCount,
    page: filters.page,
    pageSize: PAGE_SIZE,
    cars: [...(filters.page === 1 ? ownAll : []), ...await withRatings(data.cars)],
    /** True when the list is only what the site had kept (Encar could not be asked): not the whole market. */
    partial: 'partial' in data && data.partial === true,
  }
})
