import { hash } from 'ohash'
import type { CarSummary } from '#shared/utils/car'

/**
 * The last good Encar answer for every search and car, kept on disk (.data/kv/stale/…). It is served only when a
 * new call cannot be made (the day's quota is spent, a rate limit, Encar down), so the site keeps showing cars
 * until the quota resets instead of an error. Agreed with encar-api.com by the client on 2026-12-25.
 * An answer older than 36 h is not served and is removed: a full day without a reset means something else is wrong.
 */
type Kept<T> = { at: number; value: T }
const KEEP_MS = 36 * 60 * 60 * 1000
const PRUNE_EVERY_MS = 60 * 60 * 1000
let lastPrune = 0

const keyOf = (kind: string, key: string) => `stale:${kind}:${hash(key)}`

/** Removes answers past KEEP_MS, at most once an hour. */
async function prune() {
  const now = Date.now()
  if (now - lastPrune < PRUNE_EVERY_MS) return
  lastPrune = now
  const store = useStorage('data')
  for (const k of await store.getKeys('stale')) {
    const kept = await store.getItem<Kept<unknown>>(k)
    if (!kept || now - kept.at > KEEP_MS) await store.removeItem(k)
  }
}

/** Remembers a fresh answer. A failed write is logged and never breaks the request. */
export async function keepAnswer<T>(kind: 'cars' | 'car' | 'damage', key: string, value: T): Promise<void> {
  try {
    await useStorage('data').setItem(keyOf(kind, key), { at: Date.now(), value } satisfies Kept<T> as any)
    if (kind === 'cars') poolAt = 0 // the pool of kept cars is read again
    await prune()
  } catch (err) {
    console.error('[stale] could not keep an answer', err)
  }
}

/** The remembered answer, or null when there is none or it is older than KEEP_MS. */
export async function lastAnswer<T>(kind: 'cars' | 'car' | 'damage', key: string): Promise<T | null> {
  try {
    const kept = await useStorage('data').getItem<Kept<T>>(keyOf(kind, key))
    return kept && Date.now() - kept.at <= KEEP_MS ? kept.value : null
  } catch {
    return null
  }
}

/** True for failures where an older answer is better than an error: no quota, a rate limit, Encar unreachable. Never a 404. */
export function canUseOlderAnswer(err: { statusCode?: number } | null | undefined): boolean {
  return err?.statusCode === 429 || err?.statusCode === 502
}

let poolAt = 0
let poolCars: CarSummary[] = []
const POOL_FOR_MS = 5 * 60 * 1000

/**
 * Every car in the kept search answers, each once (read again at most every 5 minutes). Used to answer a search
 * that was never made before while no new call is possible: a part of the market, never the whole of it.
 */
export async function keptCars(): Promise<CarSummary[]> {
  const now = Date.now()
  // Priced on the way out, not when the pool is built: the dealer may have changed the formula since.
  if (now - poolAt < POOL_FOR_MS) return poolCars.map(withCurrentPrice)
  const byId = new Map<string, CarSummary>()
  try {
    const store = useStorage('data')
    for (const k of await store.getKeys('stale:cars')) {
      const kept = await store.getItem<Kept<{ cars: CarSummary[] }>>(k)
      if (!kept || now - kept.at > KEEP_MS || !Array.isArray(kept.value?.cars)) continue
      for (const c of kept.value.cars) byId.set(c.id, c)
    }
  } catch (err) {
    console.error('[stale] could not read kept cars', err)
  }
  poolAt = now
  poolCars = [...byId.values()]
  return poolCars.map(withCurrentPrice) // kept with the price of their day; filters compare today's
}
