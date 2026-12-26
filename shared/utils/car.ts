import type { PriceRating } from './priceRating'
import type { EncarDetail, EncarListItem } from '../types/encar'
import type { PanelDamage } from './damage'
import { toCarOption, type CarOption } from './options'

/**
 * Every Encar field that is "read wrong by default" is converted here, and only here.
 * Components receive CarSummary / CarDetail and never touch raw API values.
 */

/** Encar: EUR = Price × 6.7, where Price is in units of 10,000 KRW. */
export const EUR_PER_PRICE_UNIT = 6.7
export const IMAGE_HOST = 'https://ci.encar.com'

/**
 * What is added to the Korean price before a visitor sees it.
 * For now: nothing. Prices are shown as on Encar (converted to EUR). When the
 * pricing formula is decided, set these and turn on showBreakdown; the price
 * filter follows automatically through koreaEurFromSelling().
 */
export const PRICING = {
  transportEur: 0,
  /** Profit per car: a fixed amount plus a share of the Korean price. */
  marginEur: 0,
  marginRate: 0,
  /** Show transport / customs / turnkey rows on cards and the car page. */
  showBreakdown: false,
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
  /** What the visitor sees: Korean price + PRICING extras (none for now). */
  priceEur: number
  duty: DutyEstimate
  priceDropEur: number | null
  badges: string[]
  /** Price vs similar cars in Korea. Filled by the server (server/utils/market.ts); null = too few to compare. */
  rating: PriceRating | null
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
export function sellingPriceEur(koreaEur: number): number {
  return Math.round(koreaEur * (1 + PRICING.marginRate) + PRICING.marginEur + PRICING.transportEur)
}

/** Inverse of sellingPriceEur(): a visitor's "price up to" filter → Korean EUR for the API. */
export function koreaEurFromSelling(sellingEur: number): number {
  return Math.max(0, Math.round((sellingEur - PRICING.marginEur - PRICING.transportEur) / (1 + PRICING.marginRate)))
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
 * Other hosts are returned unchanged.
 */
export function photoAt(url: string, width: number, height: number): string {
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
  const priceEur = sellingPriceEur(koreaEur)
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
    duty: estimateDuty(priceEur, fuel.kind),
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
