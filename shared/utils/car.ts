import type { PriceRating } from './priceRating'
import type { EncarDetail, EncarListItem } from '../types/encar'
import type { PanelDamage } from './damage'
import { toCarOption, type CarOption } from './options'
import type { OwnInfo } from './ownCar'

/**
 * Every Encar field that is "read wrong by default" is converted here, and only here.
 * Components receive CarSummary / CarDetail and never touch raw API values.
 */

/** Encar: EUR = Price × 6.7, where Price is in units of 10,000 KRW. */
export const EUR_PER_PRICE_UNIT = 6.7
export const IMAGE_HOST = 'https://ci.encar.com'
/** Own cars' photos: "/media/cars/<car>/<file>-<width>.webp". The widths are PHOTO_WIDTHS in ownCar.ts. */
const OWN_PHOTO = /^(\/media\/cars\/\d+\/[a-f0-9]{32})-\d+\.webp$/
const OWN_PHOTO_WIDTHS = [320, 640, 960, 1600]

/**
 * What is added to the Korean price before a visitor sees it (the client's formula, 2026-12-27):
 * the price on the site = Korean price + 20 % (€1,000 in Korea → €1,200). The 20 % is never shown as its own line.
 * Transport to Kosovo (€350) is NOT inside the price: cards and the car page show it as a row under the price,
 * followed by the estimated customs (computed on price + transport).
 * The price filter follows automatically through koreaEurFromSelling().
 * These two numbers are the DEFAULT: the dealer changes them at /admin/cmimet (stored in the database, see setPricing).
 */
export const PRICING = {
  transportEur: 350,
  /** Profit per car: a fixed amount plus a share of the Korean price. */
  marginEur: 0,
  marginRate: 0.2,
  /** Makes and models with their own percentage (set in the panel); read them through marginRateFor(). */
  rules: [] as PricingRule[],
  /** Show the transport and customs rows under the price on cards and the car page. Off: the price and one line of text. */
  showBreakdown: true,
}

/**
 * Customs assumptions, from the cost calculator in the design. Estimates, not customs
 * rulings. The calculator on the home page uses its own transport figure below.
 */
export const COSTS = {
  calculatorTransportEur: 950,
  customsRate: 0.1,
  vatRate: 0.18,
  exciseEur: { petrol: 1000, diesel: 1250, hybrid: 500, electric: 0, other: 1000 },
} as const

export type FuelKind = keyof typeof COSTS.exciseEur

export interface CarSummary {
  id: string
  title: string
  make: string
  model: string
  trim: string
  /** "02/2019" */
  firstReg: string
  modelYear: string
  km: number
  fuel: string
  fuelKind: FuelKind
  powerHp: number | null
  displacementCc: number | null
  region: string
  image: string | null
  /** Price on Encar in EUR (Price × 6.7), before margin and transport. */
  koreaEur: number
  /** What the visitor sees as the price: Korean price + 20 % (PRICING). Transport and customs are rows under it. */
  priceEur: number
  duty: DutyEstimate
  priceDropEur: number | null
  badges: string[]
  /** Price vs similar cars in Korea. Filled by the server (server/utils/market.ts); null = too few to compare. */
  rating: PriceRating | null
  /** Set only for the dealer's own cars (admin panel, shared/utils/ownCar.ts). Absent for cars from Encar. */
  own?: OwnInfo | null
}

export interface DutyEstimate {
  customs: number
  excise: number
  vat: number
  total: number
}

export interface CarDetail extends CarSummary {
  photos: string[]
  transmission: string
  color: string | null
  seats: number | null
  drive: string | null
  vin: string | null
  powerKw: number | null
  options: CarOption[]
  history: {
    ownAccidents: number
    ownAccidentCostEur: number
    otherAccidents: number
    otherAccidentCostEur: number
    ownerChanges: number
    plateChanges: number
    totalLoss: boolean
    flood: boolean
    theft: boolean
    rental: boolean
    commercial: boolean
  } | null
  inspection: { accident: boolean; simpleRepair: boolean } | null
  /** Per-panel damage. Null until an inspection-report source is connected (see damage.ts). */
  panels: PanelDamage[] | null
  liens: { seizures: number; pledges: number } | null
  warranty: { months: number; km: number } | null
  reserved: boolean
}

/**
 * A car page built from a list card's data, shown while the full details load. Fields the list
 * does not have are empty, so the page must not present them as facts while `loading` is true.
 */
export function previewDetail(c: CarSummary): CarDetail {
  return {
    ...c,
    photos: c.image ? [c.image] : [],
    transmission: '',
    color: null,
    seats: null,
    drive: null,
    vin: null,
    powerKw: null,
    options: [],
    history: null,
    inspection: null,
    panels: null,
    liens: null,
    warranty: null,
    reserved: false,
  }
}

/** 4339 → 29071 (EUR). Price is in units of 10,000 KRW. */
export function krwUnitsToEur(price: number): number {
  return Math.round(price * EUR_PER_PRICE_UNIT)
}

/**
 * The price a visitor sees, built from the Korean price in EUR:
 * Korean price + margin (fixed + %) + transport. Customs/VAT are shown separately.
 */
export function sellingPriceEur(koreaEur: number, make?: string, model?: string): number {
  return Math.round(koreaEur * (1 + marginRateFor(make, model)) + PRICING.marginEur)
}

/** One exception to the default percentage: a make, or one model of it (model '' = every model of the make). */
export interface PricingRule { make: string; model: string; marginPct: number }

/** "KG Mobility (SsangYong)" and "kg mobility" are one make; a model keeps its generation: "x6 (g06)". */
const ruleKey = (make: string, model: string) => `${make.replace(/\([^)]*\)/g, '').trim().toLowerCase()}|${model.trim().toLowerCase()}`
let ruleRates = new Map<string, number>()

/**
 * The share added to a car's Korean price: the rule for its model, else the rule for its make, else the default.
 * Without a make (a price filter over every make) it is the default.
 */
export function marginRateFor(make?: string | null, model?: string | null): number {
  if (make && ruleRates.size) {
    const exact = model ? ruleRates.get(ruleKey(make, model)) : undefined
    if (exact !== undefined) return exact
    const whole = ruleRates.get(ruleKey(make, ''))
    if (whole !== undefined) return whole
  }
  return PRICING.marginRate
}

/** Estimated customs of an Encar car: counted on the price plus the transport to Kosovo, which is charged on top. */
export function encarDuty(priceEur: number, fuel: FuelKind): DutyEstimate {
  return estimateDuty(priceEur + PRICING.transportEur, fuel)
}

/**
 * A car from the cache or from the kept answers, with today's price. Those copies hold the price that was valid when
 * they were stored; recomputing it here means a change of PRICING shows at once and costs no Encar call.
 */
export function withCurrentPrice<T extends CarSummary>(car: T): T {
  if (car.own) return car
  const priceEur = sellingPriceEur(car.koreaEur, car.make, car.model)
  const duty = encarDuty(priceEur, car.fuelKind)
  return priceEur === car.priceEur && duty.total === car.duty.total ? car : { ...car, priceEur, duty }
}

/** The limits of the two numbers the dealer can change in the panel (/admin/cmimet). */
export const PRICING_LIMITS = { marginPctMax: 100, transportEurMax: 20_000, rulesMax: 300 }
const PRICING_DEFAULT = { marginRate: PRICING.marginRate, transportEur: PRICING.transportEur }

/**
 * What the panel shows and saves: the default margin in percent (20, or 12.5), the transport in whole euros, and the
 * makes and models with a percentage of their own.
 */
export interface PricingSettings { marginPct: number; transportEur: number; rules: PricingRule[] }

/**
 * Checks the numbers. Text from a form is accepted ("12,5" too); anything else, or out of range → null.
 * Rules: at most PRICING_LIMITS.rulesMax, each with a make; two rules for the same make and model → null.
 * Settings saved before rules existed have none.
 */
export function parsePricing(input: unknown): PricingSettings | null {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && /^\d{1,6}([.,]\d{1,2})?$/.test(v.trim()) ? Number(v.trim().replace(',', '.')) : NaN)
  const pct = (v: unknown) => { const n = Math.round(num(v) * 10) / 10; return Number.isFinite(n) && n >= 0 && n <= PRICING_LIMITS.marginPctMax ? n : null }
  const marginPct = Math.round(num(src.marginPct) * 10) / 10
  const transportEur = num(src.transportEur)
  if (!Number.isFinite(marginPct) || marginPct < 0 || marginPct > PRICING_LIMITS.marginPctMax) return null
  if (!Number.isInteger(transportEur) || transportEur < 0 || transportEur > PRICING_LIMITS.transportEurMax) return null
  const list = src.rules === undefined || src.rules === null ? [] : src.rules
  if (!Array.isArray(list) || list.length > PRICING_LIMITS.rulesMax) return null
  const rules: PricingRule[] = []
  const seen = new Set<string>()
  for (const item of list) {
    const r = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>
    const make = typeof r.make === 'string' ? r.make.trim() : ''
    const model = typeof r.model === 'string' ? r.model.trim() : ''
    const rulePct = pct(r.marginPct)
    const key = ruleKey(make, model)
    if (!make || make.length > 40 || model.length > 60 || rulePct === null || seen.has(key)) return null
    seen.add(key)
    rules.push({ make, model, marginPct: rulePct })
  }
  return { marginPct, transportEur, rules }
}

/** The numbers in use now, in the panel's form. */
export function currentPricing(): PricingSettings {
  return { marginPct: Math.round(PRICING.marginRate * 1000) / 10, transportEur: PRICING.transportEur, rules: PRICING.rules.map((r) => ({ ...r })) }
}

/**
 * Puts saved numbers into PRICING (null = back to the numbers written in this file). Called when the server starts and
 * when the dealer saves (server/utils/pricing.ts), and once in the browser with the server's numbers
 * (app/plugins/pricing.ts), so both sides compute the same price.
 */
export function setPricing(settings: PricingSettings | null): void {
  PRICING.marginRate = settings ? settings.marginPct / 100 : PRICING_DEFAULT.marginRate
  PRICING.transportEur = settings ? settings.transportEur : PRICING_DEFAULT.transportEur
  PRICING.rules = settings ? settings.rules.map((r) => ({ ...r })) : []
  ruleRates = new Map(PRICING.rules.map((r) => [ruleKey(r.make, r.model), r.marginPct / 100]))
}

/**
 * Inverse of sellingPriceEur(): a visitor's "price up to" filter → Korean EUR for the API. Give the make (and model)
 * when the search is for exactly one, so its own percentage is used; a search over several makes uses the default.
 */
export function koreaEurFromSelling(sellingEur: number, make?: string | null, model?: string | null): number {
  return Math.max(0, Math.round((sellingEur - PRICING.marginEur) / (1 + marginRateFor(make, model))))
}

/** Plain KRW → EUR (used for accident costs, which are not in 10,000-KRW units). */
export function krwToEur(krw: number): number {
  return Math.round((krw / 10_000) * EUR_PER_PRICE_UNIT)
}

/** 201902 → "02/2019". Returns '' for anything that is not YYYYMM. */
export function formatYearMonth(yyyymm: number | string): string {
  const s = String(yyyymm)
  if (!/^\d{6}$/.test(s)) return ''
  const month = Number(s.slice(4))
  if (month < 1 || month > 12) return s.slice(0, 4)
  return `${s.slice(4)}/${s.slice(0, 4)}`
}

/**
 * Photo paths are relative. A full path ("…_001.jpg") gets the host;
 * the bare prefix in `Photo` ("…/42845109_") also gets "001.jpg".
 */
export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null
  const full = path.endsWith('_') ? `${path}001.jpg` : path
  return full.startsWith('http') ? full : `${IMAGE_HOST}${full.startsWith('/') ? '' : '/'}${full}`
}

/**
 * The same Encar photo at another size. Encar's image CDN scales the photo to the height and
 * crops the centre to width × height (checked 2026-12-20). Without parameters it serves
 * 640 × 360, which is blurry in the car gallery and too heavy for thumbnails.
 * Sizes measured for one photo: 320×200 12 KB, 640×400 35 KB, 960×600 71 KB, 1280×800 121 KB.
 * A photo of an own car (/media/cars/…-960.webp) is stored in fixed widths: the smallest one that covers `width`
 * is returned (the page crops it with object-fit). Other hosts are returned unchanged.
 */
export function photoAt(url: string, width: number, height: number): string {
  const own = OWN_PHOTO.exec(url)
  if (own) return `${own[1]}-${OWN_PHOTO_WIDTHS.find((w) => w >= width) ?? OWN_PHOTO_WIDTHS.at(-1)}.webp`
  if (!url.startsWith(IMAGE_HOST)) return url
  const clean = url.split('?')[0]
  return `${clean}?impolicy=heightRate&rh=${height}&cw=${width}&ch=${height}&cg=Center`
}

/** srcset for a photo at a fixed aspect ratio (width / height), one entry per width. */
export function photoSrcset(url: string, widths: number[], ratio = 16 / 10): string {
  return widths.map((w) => `${photoAt(url, w, Math.round(w / ratio))} ${w}w`).join(', ')
}

const FUEL_SQ: Record<string, [string, FuelKind]> = {
  gasoline: ['Benzinë', 'petrol'],
  diesel: ['Naftë', 'diesel'],
  electric: ['Elektrike', 'electric'],
  lpg: ['Gaz (LPG)', 'other'],
  hydrogen: ['Hidrogjen', 'other'],
}

/** Maps the English fuel label from the `en` block to an Albanian label and a cost class. */
export function fuelFromEn(en: string | null | undefined): { label: string; kind: FuelKind } {
  const v = (en ?? '').toLowerCase()
  if (v.includes('hybrid') || v.includes('+')) return { label: 'Hibrid', kind: 'hybrid' }
  for (const [key, [label, kind]] of Object.entries(FUEL_SQ)) {
    if (v.includes(key)) return { label, kind }
  }
  return { label: en || '–', kind: 'other' }
}

export function transmissionFromEn(en: string | null | undefined): string {
  const v = (en ?? '').toLowerCase()
  if (v.startsWith('auto')) return 'Automatik'
  if (v.startsWith('manual')) return 'Manual'
  return en || '–'
}

/** Customs 10 % on (price + transport), excise by fuel, VAT 18 % on everything before it. */
export function estimateDuty(priceWithTransportEur: number, fuel: FuelKind): DutyEstimate {
  const customs = Math.round(priceWithTransportEur * COSTS.customsRate)
  const excise = COSTS.exciseEur[fuel]
  const vat = Math.round((priceWithTransportEur + customs + excise) * COSTS.vatRate)
  return { customs, excise, vat, total: customs + excise + vat }
}

const BADGES: Record<string, string> = {
  Warranty: 'Me garancion',
  DiagnosisP2: 'E diagnostikuar',
  Inspection: 'Me inspektim',
  Record: 'Me histori',
}

function badgesOf(item: EncarListItem): string[] {
  const out = new Set<string>()
  for (const k of [...(item.Trust ?? []), ...(item.ServiceMark ?? []), ...(item.Condition ?? [])]) {
    if (BADGES[k]) out.add(BADGES[k])
  }
  return [...out]
}

export function toCarSummary(item: EncarListItem): CarSummary {
  const fuel = fuelFromEn(item.en?.fuelType)
  const koreaEur = krwUnitsToEur(item.Price)
  const priceEur = sellingPriceEur(koreaEur, item.en?.manufacturer ?? item.Manufacturer, item.en?.model ?? '')
  const firstPhoto = item.Photos?.slice().sort((a, b) => (a.ordering ?? 0) - (b.ordering ?? 0))[0]?.location
  const drop = item.priceDrop && item.priceDrop.previousPrice > item.Price
    ? krwUnitsToEur(item.priceDrop.previousPrice - item.Price)
    : null
  return {
    id: String(item.Id),
    title: item.en?.title ?? `${item.Manufacturer} ${item.Id}`,
    make: item.en?.manufacturer ?? item.Manufacturer,
    model: item.en?.model ?? '',
    trim: [item.en?.badge, item.en?.badgeDetail].filter(Boolean).join(' '),
    firstReg: formatYearMonth(item.Year),
    modelYear: item.FormYear ?? '',
    km: item.Mileage,
    fuel: fuel.label,
    fuelKind: fuel.kind,
    powerHp: item.powerPs ?? null,
    displacementCc: item.displacementCc ?? null,
    region: item.en?.region ?? '',
    image: photoUrl(firstPhoto ?? item.Photo),
    koreaEur,
    priceEur,
    duty: encarDuty(priceEur, fuel.kind),
    priceDropEur: drop,
    badges: badgesOf(item),
    rating: null,
  }
}

export function toCarDetail(item: EncarDetail): CarDetail {
  const base = toCarSummary(item)
  const photos = (item.Photos ?? [])
    .slice()
    .sort((a, b) => (a.ordering ?? 0) - (b.ordering ?? 0))
    .map((p) => photoUrl(p.location))
    .filter((u): u is string => !!u)
  const h = item.history
  const w = item.details?.warranty
  return {
    ...base,
    photos: photos.length ? photos : base.image ? [base.image] : [],
    transmission: transmissionFromEn(item.en?.transmission),
    color: item.en?.color ?? null,
    seats: item.details?.seats ?? null,
    drive: item.details?.drive ?? null,
    vin: item.details?.vin ?? null,
    powerKw: item.powerKw ?? null,
    // Some codes (manufacturer extras, 10001…) come without any name: nothing to show, so they are dropped.
    options: (item.options ?? [])
      .map((o) => toCarOption(o.code, (o.nameEn || o.nameDe || o.name || '').trim()))
      .filter((o) => o.label.trim() !== ''),
    history: h
      ? {
          ownAccidents: h.ownAccidents,
          ownAccidentCostEur: krwToEur(h.ownAccidentCost),
          otherAccidents: h.otherAccidents,
          otherAccidentCostEur: krwToEur(h.otherAccidentCost),
          ownerChanges: h.ownerChanges,
          plateChanges: h.plateChanges,
          totalLoss: h.totalLoss > 0,
          flood: h.floodTotalLoss > 0 || h.floodPartialLoss > 0,
          theft: h.theft > 0,
          rental: !!h.usedAsRental,
          commercial: !!h.usedCommercially,
        }
      : null,
    inspection: item.inspection ?? null,
    panels: null,
    liens: item.liens ?? null,
    warranty: w?.powertrainMonths ? { months: w.powertrainMonths, km: w.powertrainKm ?? 0 } : null,
    reserved: !!item.reserved,
  }
}

export function formatEur(n: number): string {
  return '€' + Math.round(n).toLocaleString('en-US')
}

export function formatNum(n: number): string {
  return Math.round(n).toLocaleString('en-US')
}
