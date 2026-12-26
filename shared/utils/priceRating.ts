/**
 * Price rating ("Çmim i mirë", "Super çmim"…): how a car's Korean price compares with
 * similar cars on sale in Korea. Same make, model, fuel and engine size; prices are
 * made comparable for age and mileage first.
 *
 * The two slopes were fitted on 2026-12-20 on 203 real Encar listings (regression of
 * log price inside each model group): one year older ≈ 9.6 % cheaper, 10,000 km more
 * ≈ 2.7 % cheaper. Trim level is NOT part of the comparison, so this is an indicator,
 * not a valuation. No rating is given with fewer than MIN_PEERS similar cars.
 */
export const RATING = {
  perYear: -0.096,
  perTenThousandKm: -0.027,
  minPeers: 3,
  /** Peers further apart in age than this are not compared. */
  maxAgeGapYears: 5,
  /** Price vs expected price. Below `super` → level 5, below `good` → 4, … above `high` → 1. */
  cut: { super: -0.12, good: -0.05, fair: 0.05, high: 0.12 },
  /** Further from the expected price than this, the cars are not really alike (other trim, rare version): no rating. */
  maxDelta: 0.35,
} as const

export const RATING_LABELS = ['', 'Çmim i lartë', 'Çmim i drejtë', 'Çmim i drejtë', 'Çmim i mirë', 'Super çmim'] as const

export type RatingLevel = 1 | 2 | 3 | 4 | 5

export interface MarketSample {
  id: string
  /** Korean price in EUR. */
  eur: number
  ageYears: number
  km: number
}

/** What the peers share with the car: engine = make, model, fuel and engine size; model = make, model and fuel. */
export type RatingBasis = 'engine' | 'model'

export interface PriceRating {
  level: RatingLevel
  label: string
  /** Price vs expected price in percent: -8 = 8 % cheaper than similar cars. */
  deltaPct: number
  expectedEur: number
  /** How many similar cars the price was compared with. */
  peers: number
  basis: RatingBasis
}

/**
 * Cars are compared inside this group first (same engine size). '' when the model is unknown.
 * When it has too few cars, the wider modelKey() group is used (any engine size).
 */
export function marketKey(c: { make: string; model: string; fuelKind: string; displacementCc: number | null }): string {
  if (!c.make || !c.model) return ''
  return [c.make, c.model, c.fuelKind, c.displacementCc ?? 0].join('|').toLowerCase()
}

/** The wider group: make, model and fuel. Always a prefix of marketKey(). */
export function modelKey(c: { make: string; model: string; fuelKind: string }): string {
  if (!c.make || !c.model) return ''
  return [c.make, c.model, c.fuelKind].join('|').toLowerCase()
}

/** Age in years from "MM/YYYY" (first registration). Null when the text is not a date. */
export function ageYearsFrom(firstReg: string, now: Date = new Date()): number | null {
  const m = /^(\d{2})\/(\d{4})$/.exec(firstReg)
  if (!m) return null
  const months = (now.getFullYear() - Number(m[2])) * 12 + (now.getMonth() + 1 - Number(m[1]))
  return Math.max(0, months) / 12
}

/** Log price with the effect of age and mileage taken out. */
function baseline(s: MarketSample): number {
  return Math.log(s.eur) - RATING.perYear * s.ageYears - RATING.perTenThousandKm * (s.km / 10_000)
}

function median(values: number[]): number {
  const v = [...values].sort((a, b) => a - b)
  const mid = v.length >> 1
  return v.length % 2 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2
}

export function levelOf(delta: number): RatingLevel {
  const { cut } = RATING
  if (delta <= cut.super) return 5
  if (delta <= cut.good) return 4
  if (delta < cut.fair) return 3
  if (delta < cut.high) return 2
  return 1
}

/** Rating of `car` against `peers` (same marketKey). Null when there is too little to compare with. */
export function ratePrice(car: MarketSample, peers: MarketSample[], basis: RatingBasis = 'engine'): PriceRating | null {
  if (!(car.eur > 0)) return null
  const usable = peers.filter((p) =>
    p.id !== car.id && p.eur > 0 && Math.abs(p.ageYears - car.ageYears) <= RATING.maxAgeGapYears)
  if (usable.length < RATING.minPeers) return null
  const expectedLog = median(usable.map(baseline))
    + RATING.perYear * car.ageYears + RATING.perTenThousandKm * (car.km / 10_000)
  const expectedEur = Math.exp(expectedLog)
  const delta = car.eur / expectedEur - 1
  if (Math.abs(delta) > RATING.maxDelta) return null
  const level = levelOf(delta)
  return {
    level,
    label: RATING_LABELS[level],
    deltaPct: Math.round(delta * 100),
    expectedEur: Math.round(expectedEur / 10) * 10,
    peers: usable.length,
    basis,
  }
}
