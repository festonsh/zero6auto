/**
 * Search filters live in the page URL (?marka=BMW&vitiNga=2020…), so a search can be
 * shared and Back/Forward work. This file is the only place that reads that URL
 * and the only place that builds the Encar query from it.
 *
 * Every Encar value below was checked against the live API on 2026-12-20
 * (an unknown `body` answers with the list of accepted values).
 */

export const MAKES = [
  'Hyundai', 'Kia', 'Genesis', 'KG Mobility', 'Renault Korea', 'Chevrolet',
  'BMW', 'Mercedes-Benz', 'Audi', 'Volkswagen', 'Porsche', 'Volvo',
  'Land Rover', 'Lexus', 'Toyota', 'Tesla',
  'MINI', 'Jeep', 'Ford', 'Honda', 'Nissan', 'Peugeot', 'BYD', 'Lincoln', 'Subaru', 'Chrysler',
] as const

export const FUELS = [
  { value: 'gasoline', label: 'Benzinë' },
  { value: 'diesel', label: 'Naftë' },
  { value: 'hybrid', label: 'Hibrid' },
  { value: 'electric', label: 'Elektrike' },
  { value: 'lpg', label: 'Gaz (LPG)' },
] as const

/** Seat counts Encar's search knows (`seats`, checked 2026-12-27: 7 → 8,851 of 129,117 cars). */
export const SEATS = [
  { value: '5', label: '5 ulëse' },
  { value: '7', label: '7 ulëse' },
  { value: '9', label: '9 ulëse' },
] as const

/** Where a car comes from: the dealer's own cars (admin panel, no Encar call) or the Korean listings. */
export const SOURCES = [
  { value: 'own', label: 'Veturat tona' },
  { value: 'korea', label: 'Nga Korea' },
] as const

export const TRANSMISSIONS = [
  { value: 'auto', label: 'Automatik' },
  { value: 'manual', label: 'Manual' },
] as const

/** Design labels → Encar `body`. "Elektrike" in the design is a fuel, handled in BODY_CHIPS. */
export const BODIES = [
  { value: 'subcompact', label: 'Kompakte' },
  { value: 'suv', label: 'SUV' },
  { value: 'sedan', label: 'Sedan' },
  { value: 'coupe', label: 'Kupe' },
  { value: 'cabrio', label: 'Kabriolet' },
  { value: 'wagon', label: 'Karavan' },
  { value: 'minivan', label: 'Van' },
  { value: 'sports', label: 'Sportive' },
  { value: 'pickup', label: 'Pickup' },
] as const

export const COLORS = [
  { value: 'white', label: 'E bardhë', hex: '#FFFFFF' },
  { value: 'black', label: 'E zezë', hex: '#0E1012' },
  { value: 'gray', label: 'Gri', hex: '#8E9499' },
  { value: 'silver', label: 'Argjend', hex: '#C9CDD0' },
  { value: 'blue', label: 'Blu', hex: '#2B4A7A' },
  { value: 'red', label: 'E kuqe', hex: '#B3261E' },
  { value: 'green', label: 'E gjelbër', hex: '#3F5F4B' },
] as const

export const SORTS = [
  { value: 'priceAsc', label: 'Çmimi: më i ulët' },
  { value: 'priceDesc', label: 'Çmimi: më i lartë' },
  { value: 'mileageAsc', label: 'Kilometrat: më pak' },
  { value: 'newest', label: 'Më të rejat në listë' },
] as const

/** Encar prices are whole units of 10,000 KRW = €6.7 (see car.ts). */
const EUR_PER_UNIT = 6.7

/**
 * Encar turns a EUR bound into whole price units and rounds it its own way, so
 * "up to €15,000" also returned a car at €15,001 (2,239 units). Send bounds that are
 * already a whole unit inside the visitor's range: the largest unit ≤ the upper bound,
 * the smallest unit ≥ the lower bound.
 */
export function unitBoundEur(eur: number, side: 'from' | 'to'): number {
  const units = side === 'to' ? Math.floor(eur / EUR_PER_UNIT) : Math.ceil(eur / EUR_PER_UNIT)
  const exact = units * EUR_PER_UNIT
  return side === 'to' ? Math.floor(exact) : Math.ceil(exact)
}

export const PAGE_SIZE = 24
export const MAX_PAGE = 10000

export type FuelValue = (typeof FUELS)[number]['value']
export type SortValue = (typeof SORTS)[number]['value']
export type BodyValue = (typeof BODIES)[number]['value']
/** Encar's English colour name in Albanian ("Grey" → "Gri"); a colour we have no word for stays as it is. */
export function colorLabel(name: string | null): string | null {
  if (!name) return name
  const key = name.trim().toLowerCase().replace('grey', 'gray')
  return COLORS.find((c) => c.value === key)?.label ?? name
}
export type ColorValue = (typeof COLORS)[number]['value']
export type TransmissionValue = (typeof TRANSMISSIONS)[number]['value']

export interface SearchFilters {
  make: string | null
  model: string | null
  fuel: string | null
  body: string | null
  color: string | null
  transmission: string | null
  seats: string | null
  source: string | null
  priceFrom: number | null
  priceTo: number | null
  yearFrom: number | null
  yearTo: number | null
  kmFrom: number | null
  kmTo: number | null
  sort: SortValue
  page: number
}

/** URL keys, in Albanian because the URL is visible to visitors. */
const KEYS = {
  make: 'marka',
  model: 'modeli',
  fuel: 'karburanti',
  body: 'lloji',
  color: 'ngjyra',
  transmission: 'marshi',
  seats: 'ulese',
  source: 'burimi',
  priceFrom: 'cmimiNga',
  priceTo: 'cmimiDeri',
  yearFrom: 'vitiNga',
  yearTo: 'vitiDeri',
  kmFrom: 'kmNga',
  kmTo: 'kmDeri',
  sort: 'rendit',
  page: 'faqja',
} as const satisfies Record<keyof SearchFilters, string>

type QueryValue = string | null | undefined | (string | null)[]
export type QueryLike = Record<string, QueryValue>

function first(v: QueryValue): string | null {
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' && s.trim() !== '' ? s.trim() : null
}

/** A whole number within [min, max], else null. "12abc", "-1" and "1e9" are rejected. */
function intIn(v: QueryValue, min: number, max: number): number | null {
  const s = first(v)
  if (s === null || !/^\d{1,9}$/.test(s)) return null
  const n = Number(s)
  return n >= min && n <= max ? n : null
}

function oneOf<T extends string>(v: QueryValue, allowed: readonly T[]): T | null {
  const s = first(v)
  return s !== null && (allowed as readonly string[]).includes(s) ? (s as T) : null
}

/** Same, ignoring case, and returning the listed spelling: "bmw" → "BMW" (it used to drop the filter silently). */
function oneOfAnyCase<T extends string>(v: QueryValue, allowed: readonly T[]): T | null {
  const s = first(v)?.toLowerCase()
  return (s !== undefined && allowed.find((a) => a.toLowerCase() === s)) || null
}

/**
 * A number filter rounded to `step`, so "km up to 50,001" and "50,002" are one search and one Encar call
 * (every distinct value was a new call). 0 as a lower bound is no bound.
 */
function stepped(n: number | null, step: number, side: 'from' | 'to'): number | null {
  if (n === null) return null
  const r = Math.round(n / step) * step
  return side === 'from' && r === 0 ? null : r
}
/** Lower bound first: an inverted range ("from 2022 to 2018") is read as the range between the two. */
function ordered(from: number | null, to: number | null): [number | null, number | null] {
  return from !== null && to !== null && from > to ? [to, from] : [from, to]
}
export const PRICE_STEP = 100
export const KM_STEP = 1000

/** Model names as Encar knows them in English ("Tucson", "5 Series (G30)", "Avante (CN7)"). */
function modelName(v: QueryValue): string | null {
  const s = first(v)
  return s !== null && /^[\p{L}\p{N}][\p{L}\p{N} .\-()/+&']{0,59}$/u.test(s) ? s : null
}

/** The filter make (one of MAKES) a listing's manufacturer belongs to: "KG Mobility (SsangYong)" → "KG Mobility". */
export function filterMake(manufacturer: string): string | null {
  const m = manufacturer.trim().toLowerCase()
  return MAKES.find((x) => m === x.toLowerCase() || m.startsWith(x.toLowerCase() + ' ')) ?? null
}

// A pipe cannot occur in an allowed model or catalogue value.
export function selections(value?: string | null): string[] {
  return value ? value.split('|').filter(Boolean) : []
}
export function toggleSelection(value: string | null, item: string) {
  const values = new Set(selections(value))
  if (!item) return ''
  if (!values.delete(item)) values.add(item)
  return [...values].join('|')
}
function many(raw: QueryValue, validate: (s: string) => string | null) {
  return [...new Set(selections(first(raw)).map(validate).filter(Boolean))].join('|') || null
}
export function parseFilters(q: QueryLike): SearchFilters {
  const nextYear = new Date().getFullYear() + 1
  const make = many(q[KEYS.make], s => oneOfAnyCase(s, MAKES))
  const [priceFrom, priceTo] = ordered(
    stepped(intIn(q[KEYS.priceFrom], 0, 1_000_000), PRICE_STEP, 'from'), stepped(intIn(q[KEYS.priceTo], 0, 1_000_000), PRICE_STEP, 'to'),
  )
  const [yearFrom, yearTo] = ordered(intIn(q[KEYS.yearFrom], 1990, nextYear), intIn(q[KEYS.yearTo], 1990, nextYear))
  const [kmFrom, kmTo] = ordered(
    stepped(intIn(q[KEYS.kmFrom], 0, 1_000_000), KM_STEP, 'from'), stepped(intIn(q[KEYS.kmTo], 0, 1_000_000), KM_STEP, 'to'),
  )
  return {
    make,
    // A model only means something within a make.
    model: make ? many(q[KEYS.model], modelName) : null,
    fuel: many(q[KEYS.fuel], s => oneOf(s, FUELS.map((f) => f.value))),
    body: many(q[KEYS.body], s => oneOf(s, BODIES.map((b) => b.value))),
    color: many(q[KEYS.color], s => oneOf(s, COLORS.map((c) => c.value))),
    transmission: many(q[KEYS.transmission], s => oneOf(s, TRANSMISSIONS.map((t) => t.value))),
    seats: oneOf(q[KEYS.seats], SEATS.map((s) => s.value)),
    source: oneOf(q[KEYS.source], SOURCES.map((s) => s.value)),
    priceFrom,
    priceTo,
    yearFrom,
    yearTo,
    kmFrom,
    kmTo,
    sort: oneOf(q[KEYS.sort], SORTS.map((s) => s.value)) ?? 'newest',
    page: intIn(q[KEYS.page], 1, MAX_PAGE) ?? 1,
  }
}

/** Filters → URL query. Defaults are left out so URLs stay short. */
export function filtersToQuery(f: Partial<SearchFilters>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const k of Object.keys(KEYS) as (keyof SearchFilters)[]) {
    const v = f[k]
    if (v === null || v === undefined || v === '') continue
    if (k === 'sort' && v === 'newest') continue
    if (k === 'page' && v === 1) continue
    if (k === 'model' && !f.make) continue
    out[KEYS[k]] = String(v)
  }
  return out
}

/** Number of filters the visitor set (sort and page are not filters). */
export function countActive(f: SearchFilters): number {
  return (Object.keys(f) as (keyof SearchFilters)[])
    .filter((k) => k !== 'sort' && k !== 'page' && f[k] !== null).length
}

/**
 * Filters → Encar /cars query. Prices are sent in EUR (priceFrom/priceTo are EUR on
 * Encar's side). The site may show prices with extras added, so toKoreaEur turns a
 * visitor's price back into the Korean price before sending.
 */
export function filtersToEncar(f: SearchFilters, toKoreaEur: (sellingEur: number) => number): Record<string, string> {
  const q: Record<string, string> = { count: String(PAGE_SIZE), page: String(f.page - 1) }
  if (f.make && !f.make.includes('|')) q.manufacturer = f.make
  if (q.manufacturer && f.model && !f.model.includes('|')) q.model = f.model
  if (f.fuel && !f.fuel.includes('|')) q.fuel = f.fuel
  if (f.body && !f.body.includes('|')) q.body = f.body
  if (f.color && !f.color.includes('|')) q.color = f.color
  if (f.transmission && !f.transmission.includes('|')) q.transmission = f.transmission
  if (f.seats) q.seats = f.seats
  if (f.priceFrom !== null) q.priceFrom = String(unitBoundEur(toKoreaEur(f.priceFrom), 'from'))
  if (f.priceTo !== null) q.priceTo = String(unitBoundEur(toKoreaEur(f.priceTo), 'to'))
  if (f.yearFrom !== null) q.yearFrom = String(f.yearFrom)
  if (f.yearTo !== null) q.yearTo = String(f.yearTo)
  if (f.kmFrom !== null) q.mileageFrom = String(f.kmFrom)
  if (f.kmTo !== null) q.mileageTo = String(f.kmTo)
  if (f.sort !== 'newest') q.sort = f.sort
  return q
}

/** Filters a list of cars cannot be checked against: CarSummary has no body, colour, transmission or seat count. */
export function needsLiveSearch(f: SearchFilters): boolean {
  return f.body !== null || f.color !== null || f.transmission !== null || f.seats !== null
}

const FUEL_KIND: Record<FuelValue, string> = { gasoline: 'petrol', diesel: 'diesel', hybrid: 'hybrid', electric: 'electric', lpg: 'other' }
const LPG_LABEL = FUELS.find((f) => f.value === 'lpg')!.label
/** Is the car's fuel one of the chosen filter values? Gas shares its kind ("other") with hydrogen, so its label decides. */
function fuelIn(car: { fuelKind: string; fuel?: string }, values: string[]): boolean {
  return values.some((v) => car.fuelKind === FUEL_KIND[v as FuelValue] && (v !== 'lpg' || car.fuel === undefined || car.fuel === LPG_LABEL))
}

/**
 * The same search run on a list of cars the site already has (used when Encar cannot be asked). Applies make, model,
 * fuel, price (the shown price), first-registration year, km and the sort; returns every match, not one page.
 * Call only when `needsLiveSearch(f)` is false.
 */
export function filterCars<T extends { make: string; model: string; fuelKind: string; fuel?: string; priceEur: number; firstReg: string; km: number }>(cars: T[], f: SearchFilters): T[] {
  const makes = selections(f.make)
  const models = selections(f.model).map(m => m.toLowerCase())
  const fuels = selections(f.fuel)

  const out = cars.filter((c) => {
    const year = Number(c.firstReg.split('/')[1])
    return (!makes.length || makes.includes(filterMake(c.make) ?? c.make))
      && (!models.length || models.includes(c.model.toLowerCase()))
      && (!fuels.length || fuelIn(c, fuels))
      && (f.priceFrom === null || c.priceEur >= f.priceFrom)
      && (f.priceTo === null || c.priceEur <= f.priceTo)
      && (f.yearFrom === null || year >= f.yearFrom)
      && (f.yearTo === null || year <= f.yearTo)
      && (f.kmFrom === null || c.km >= f.kmFrom)
      && (f.kmTo === null || c.km <= f.kmTo)
  })
  if (f.sort === 'priceAsc') out.sort((a, b) => a.priceEur - b.priceEur)
  else if (f.sort === 'priceDesc') out.sort((a, b) => b.priceEur - a.priceEur)
  else if (f.sort === 'mileageAsc') out.sort((a, b) => a.km - b.km)
  return out
}

export function hasMultiple(f: SearchFilters) {
  return [f.make, f.model, f.fuel].some(v => v?.includes('|'))
}

// Encar already applied the single-value constraints to this batch.
export function matchesSelection(car: { make: string; model: string; fuelKind: string; fuel?: string }, f: SearchFilters) {
  const matches = (values: string | null, value: string) => !values?.includes('|') || selections(values).includes(value)
  return matches(f.make, filterMake(car.make) ?? car.make)
    && (!(f.make?.includes('|') || f.model?.includes('|')) || !f.model || selections(f.model).some(m => car.model.toLowerCase().includes(m.toLowerCase())))
    && (!f.fuel?.includes('|') || fuelIn(car, selections(f.fuel)))
}

// These attributes are not supplied on list items. Query one selected variant
// at a time, keeping the remaining selections in the URL for switching tabs.
export const VARIANT_KEYS = ['body', 'color', 'transmission'] as const
export function searchVariant(filters: SearchFilters, query: QueryLike) {
  const active = { ...filters }
  for (const key of VARIANT_KEYS) {
    const values = selections(filters[key])
    const requested = first(query['tab_' + key])
    if (values.length > 1) active[key] = requested && values.includes(requested) ? requested : values[0]!
  }
  return active
}
