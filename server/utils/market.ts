import { catalogueModels } from './modelCatalogue'
import type { CarSummary } from '#shared/utils/car'
import type { MarketSample } from '#shared/utils/priceRating'

/**
 * What the site has seen of the Korean market: every car that passed through a search
 * or a car page, grouped by marketKey(). It costs no Encar calls (the cars were fetched
 * anyway) and it is what price ratings are compared against.
 * Kept in memory and saved to Nitro storage (`.data/kv`), so it survives a restart.
 */
interface Seen { id: string; eur: number; reg: string; km: number; seen: number }

const STORE_KEY = 'market-v1'
const MAX_PER_MODEL = 80
const MAX_AGE_MS = 45 * 24 * 3600 * 1000

const pool = new Map<string, Map<string, Seen>>()
let loading: Promise<void> | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const saved = await useStorage('data').getItem<Record<string, Seen[]>>(STORE_KEY)
      const oldest = Date.now() - MAX_AGE_MS
      for (const [key, list] of Object.entries(saved ?? {})) {
        if (!Array.isArray(list)) continue
        pool.set(key, new Map(list.filter((s) => s && s.seen > oldest).map((s) => [s.id, s])))
      }
    } catch (err) {
      console.error('[market] could not read saved prices', err)
    }
  })()
  return loading
}

function saveSoon() {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    const out: Record<string, Seen[]> = {}
    for (const [key, cars] of pool) out[key] = [...cars.values()]
    useStorage('data').setItem(STORE_KEY, out).catch((err) => console.error('[market] could not save prices', err))
  }, 2000)
}

/**
 * Model names per filter make, as Encar spells them, learned from the same cars (no extra
 * Encar calls). Feeds the model dropdown; grows as visitors search.
 */
const MODELS_KEY = 'models-v1'
const models = new Map<string, Map<string, { name: string; n: number }>>()
let modelsLoading: Promise<void> | null = null
let modelsTimer: ReturnType<typeof setTimeout> | null = null

function loadModels(): Promise<void> {
  modelsLoading ??= (async () => {
    try {
      const saved = await useStorage('data').getItem<Record<string, { name: string; n: number }[]>>(MODELS_KEY)
      for (const [make, list] of Object.entries(saved ?? {})) {
        if (Array.isArray(list)) models.set(make, new Map(list.filter((m) => m?.name).map((m) => [m.name.toLowerCase(), m])))
      }
    } catch (err) {
      console.error('[market] could not read saved models', err)
    }
  })()
  return modelsLoading
}

function saveModelsSoon() {
  if (modelsTimer) return
  modelsTimer = setTimeout(() => {
    modelsTimer = null
    const out: Record<string, { name: string; n: number }[]> = {}
    for (const [make, list] of models) out[make] = [...list.values()]
    useStorage('data').setItem(MODELS_KEY, out).catch((err) => console.error('[market] could not save models', err))
  }, 2000)
}

/** Remembers each car's model name under its filter make. */
async function learnModels(cars: CarSummary[]): Promise<void> {
  await loadModels()
  let changed = false
  for (const c of cars) {
    const make = c.make ? filterMake(c.make) : null
    const name = c.model?.trim()
    if (!make || !name || name.length > 60) continue
    let list = models.get(make)
    if (!list) models.set(make, (list = new Map()))
    const key = name.toLowerCase()
    const old = list.get(key)
    if (old) old.n++
    else { list.set(key, { name, n: 1 }); changed = true }
  }
  if (changed) saveModelsSoon()
}

/** Include the starter catalogue even on a cold server. */
export async function modelsOf(make: string): Promise<string[]> {
  await loadModels()
  return catalogueModels(make, [...(models.get(make)?.values() ?? [])].map(m => m.name))
}

/** Remember these cars' prices. Safe to call with the same cars again. */
export async function learnMarket(cars: CarSummary[]): Promise<void> {
  await load()
  await learnModels(cars)
  const now = Date.now()
  let changed = false
  for (const c of cars) {
    const key = marketKey(c)
    if (!key || !(c.koreaEur > 0) || !Number.isFinite(c.km) || ageYearsFrom(c.firstReg) === null) continue
    let group = pool.get(key)
    if (!group) pool.set(key, (group = new Map()))
    const old = group.get(c.id)
    if (!old || old.eur !== c.koreaEur || old.km !== c.km || now - old.seen > 3600_000) {
      group.set(c.id, { id: c.id, eur: c.koreaEur, reg: c.firstReg, km: c.km, seen: now })
      changed = true
    }
    if (group.size > MAX_PER_MODEL) {
      const oldest = [...group.values()].sort((a, b) => a.seen - b.seen)[0]!
      group.delete(oldest.id)
    }
  }
  if (changed) saveSoon()
}

/** The remembered cars of one group as comparable samples (age from today). */
function samples(group: Map<string, Seen> | undefined, now: Date): MarketSample[] {
  const out: MarketSample[] = []
  for (const s of group?.values() ?? []) {
    const a = ageYearsFrom(s.reg, now)
    if (a !== null && Number.isFinite(s.km) && Number.isFinite(s.eur)) out.push({ id: s.id, eur: s.eur, ageYears: a, km: s.km })
  }
  return out
}

/** The same cars with `rating` filled in where enough similar cars are known. */
export async function withRatings<T extends CarSummary>(cars: T[]): Promise<T[]> {
  await load()
  const now = new Date()
  return cars.map(withCurrentPrice).map((c) => {
    const age = ageYearsFrom(c.firstReg, now)
    // A car without a mileage or price cannot be compared (NaN would be rated as "expensive").
    if (age === null || !Number.isFinite(c.km) || !(c.koreaEur > 0)) return { ...c, rating: null }
    const car = { id: c.id, eur: c.koreaEur, ageYears: age, km: c.km }
    // Same engine first; with too few of those, the same model and fuel with any engine.
    const exact = ratePrice(car, samples(pool.get(marketKey(c)), now), 'engine')
    if (exact) return { ...c, rating: exact }
    const wide = modelKey(c)
    const peers: MarketSample[] = []
    if (wide) for (const [key, group] of pool) if (key.startsWith(wide + '|')) peers.push(...samples(group, now))
    return { ...c, rating: ratePrice(car, peers, 'model') }
  })
}
