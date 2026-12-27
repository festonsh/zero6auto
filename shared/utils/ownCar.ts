import { RICH_MAX_TEXT, richText, toRich } from './richText'
import { COLORS, BODIES, FUELS, TRANSMISSIONS, filterCars, selections, type SearchFilters } from './search'
import { estimateDuty, type CarDetail, type CarSummary, type FuelKind } from './car'
import { PANELS, type DamageKind, type PanelDamage, type PanelId } from './damage'
import { toCarOption } from './options'

/**
 * The dealer's own cars: cars that do not come from Encar (bought in Germany, already in a showroom, …) and are
 * entered by hand in the admin panel (/admin). This file is the only place that
 * - lists what the form may hold and checks it (validateOwnCar: the browser and the server run the same check),
 * - turns a stored car into the CarSummary / CarDetail the public pages already show (ownToDetail).
 * Own cars never cause an Encar call.
 */

/** Public ids of own cars: "z" + the row number ("z12"). Encar ids are 5–12 digits, so the two never meet. */
export const OWN_ID = /^z([1-9]\d{0,8})$/
export const ownPublicId = (rowId: number) => `z${rowId}`
export function ownRowId(publicId: string): number | null {
  const m = OWN_ID.exec(publicId)
  return m ? Number(m[1]) : null
}

export const OWN_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'E publikuar' },
  { value: 'sold', label: 'E shitur' },
] as const
export type OwnStatus = (typeof OWN_STATUSES)[number]['value']

/** Where the car was bought: the three most common first, then by Albanian name. Shown with its flag on cards and on the
 *  car page (`public/flags/<code>.webp`, see `scripts/flags/render.mjs`). "OTHER" has no flag. */
export const ORIGINS = [
  { value: 'DE', label: 'Gjermani' },
  { value: 'CH', label: 'Zvicër' },
  { value: 'AT', label: 'Austri' },
  { value: 'AD', label: 'Andorrë' },
  { value: 'BE', label: 'Belgjikë' },
  { value: 'BA', label: 'Bosnjë dhe Hercegovinë' },
  { value: 'BG', label: 'Bullgari' },
  { value: 'CZ', label: 'Çeki' },
  { value: 'DK', label: 'Danimarkë' },
  { value: 'AE', label: 'Emiratet e Bashkuara Arabe' },
  { value: 'EE', label: 'Estoni' },
  { value: 'FI', label: 'Finlandë' },
  { value: 'FR', label: 'Francë' },
  { value: 'GR', label: 'Greqi' },
  { value: 'NL', label: 'Holandë' },
  { value: 'HU', label: 'Hungari' },
  { value: 'IE', label: 'Irlandë' },
  { value: 'IS', label: 'Islandë' },
  { value: 'IT', label: 'Itali' },
  { value: 'JP', label: 'Japoni' },
  { value: 'CA', label: 'Kanada' },
  { value: 'CN', label: 'Kinë' },
  { value: 'KR', label: 'Kore e Jugut' },
  { value: 'XK', label: 'Kosovë' },
  { value: 'HR', label: 'Kroaci' },
  { value: 'LV', label: 'Letoni' },
  { value: 'LI', label: 'Lihtenshtajn' },
  { value: 'LT', label: 'Lituani' },
  { value: 'LU', label: 'Luksemburg' },
  { value: 'ME', label: 'Mal i Zi' },
  { value: 'MT', label: 'Maltë' },
  { value: 'MK', label: 'Maqedoni e Veriut' },
  { value: 'GB', label: 'Mbretëri e Bashkuar' },
  { value: 'MD', label: 'Moldavi' },
  { value: 'MC', label: 'Monako' },
  { value: 'NO', label: 'Norvegji' },
  { value: 'PL', label: 'Poloni' },
  { value: 'PT', label: 'Portugali' },
  { value: 'CY', label: 'Qipro' },
  { value: 'RO', label: 'Rumani' },
  { value: 'SM', label: 'San Marino' },
  { value: 'RS', label: 'Serbi' },
  { value: 'US', label: 'SHBA' },
  { value: 'AL', label: 'Shqipëri' },
  { value: 'SK', label: 'Sllovaki' },
  { value: 'SI', label: 'Slloveni' },
  { value: 'ES', label: 'Spanjë' },
  { value: 'SE', label: 'Suedi' },
  { value: 'TR', label: 'Turqi' },
  { value: 'UA', label: 'Ukrainë' },
  { value: 'OTHER', label: 'Tjetër' },
] as const

/** The flag picture of an origin ("DE" → "/flags/de.webp"); null for "OTHER" and for a code the list does not hold. */
export function flagUrl(origin: string): string | null {
  return origin !== 'OTHER' && ORIGINS.some((o) => o.value === origin) ? `/flags/${origin.toLowerCase()}.webp` : null
}

/** Where the car is now. The showroom values are the ones of /ne-stok. */
export const LOCATIONS = [
  { value: 'abroad', label: 'Jashtë vendit (me porosi)' },
  { value: 'arriving', label: 'Në ardhje' },
  { value: 'prishtine-ferizaj', label: 'Salloni Prishtinë–Ferizaj' },
  { value: 'prizren', label: 'Salloni Prizren' },
] as const
export type OwnLocation = (typeof LOCATIONS)[number]['value']

export const OWN_FUELS = FUELS
export const DRIVES = [
  { value: 'fwd', label: 'Para (FWD)' },
  { value: 'rwd', label: 'Prapa (RWD)' },
  { value: 'awd', label: '4x4 (AWD)' },
] as const

/** What the inspection says about the car's structure. "unknown" = no inspection: the page then says "pa të dhëna". */
export const STRUCTURES = [
  { value: 'unknown', label: 'Pa të dhëna' },
  { value: 'clean', label: 'Pa dëm strukturor' },
  { value: 'damaged', label: 'Ka dëm strukturor' },
] as const

export const MAX_PHOTOS = 40
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024
/** Widths every uploaded photo is stored in (WebP). photoAt() picks from these. */
export const PHOTO_WIDTHS = [320, 640, 960, 1600] as const

/** A car as the admin form holds it and the database stores it. */
export interface OwnCarData {
  status: OwnStatus
  make: string
  model: string
  trim: string
  origin: string
  location: OwnLocation
  /** True: the price includes customs, excise and VAT (the car is cleared, or will be delivered cleared). */
  customsPaid: boolean
  regYear: number
  /** 1–12. */
  regMonth: number
  modelYear: number
  km: number
  fuel: string
  transmission: string
  body: string | null
  color: string | null
  powerHp: number | null
  displacementCc: number | null
  seats: number | null
  drive: string | null
  vin: string | null
  priceEur: number
  /** The price before it was lowered; shown struck through when it is higher than priceEur. */
  oldPriceEur: number | null
  description: string
  /** Equipment codes from shared/utils/options.ts. */
  options: string[]
  structure: (typeof STRUCTURES)[number]['value']
  simpleRepair: boolean
  /** Null = the history is not known (nothing is shown). 0 = known and clean. */
  accidents: number | null
  accidentCostEur: number
  owners: number | null
  totalLoss: boolean
  flood: boolean
  rental: boolean
  panels: PanelDamage[]
  warrantyMonths: number | null
  warrantyKm: number | null
  reserved: boolean
}

/** A new car in the form. */
export function emptyOwnCar(): OwnCarData {
  const year = new Date().getFullYear()
  return {
    status: 'draft', make: '', model: '', trim: '', origin: 'DE', location: 'abroad', customsPaid: false,
    regYear: year - 3, regMonth: 1, modelYear: year - 3, km: 0, fuel: 'diesel', transmission: 'auto',
    body: null, color: null, powerHp: null, displacementCc: null, seats: null, drive: null, vin: null,
    priceEur: 0, oldPriceEur: null, description: '', options: [],
    structure: 'unknown', simpleRepair: false, accidents: null, accidentCostEur: 0, owners: null,
    totalLoss: false, flood: false, rental: false, panels: [], warrantyMonths: null, warrantyKm: null, reserved: false,
  }
}

export type OwnCarErrors = Partial<Record<keyof OwnCarData, string>>

const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .\-()/+&']*$/u
/** A VIN has 17 characters and never I, O or Q. */
const VIN = /^[A-HJ-NPR-Z0-9]{17}$/

const values = (list: readonly { value: string }[]) => list.map((x) => x.value)

/**
 * Checks and cleans whatever the form (or anyone calling the API) sent. Returns the cleaned car or one Albanian
 * message per wrong field. Unknown keys are dropped; nothing from the input is trusted.
 * A draft may be incomplete only in its price and photos: every other field is needed to save it.
 */
export function validateOwnCar(input: unknown): { ok: true; value: OwnCarData } | { ok: false; errors: OwnCarErrors } {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const errors: OwnCarErrors = {}
  const nextYear = new Date().getFullYear() + 1

  const text = (key: keyof OwnCarData, max: number, required: boolean, pattern?: RegExp): string => {
    const v = typeof src[key] === 'string' ? (src[key] as string).trim().replace(/\s+/g, ' ') : ''
    if (!v) { if (required) errors[key] = 'Kjo fushë duhet plotësuar.'; return '' }
    if (v.length > max) errors[key] = `Më së shumti ${max} shkronja.`
    else if (pattern && !pattern.test(v)) errors[key] = 'Ka shenja që nuk lejohen.'
    return v
  }
  /** A whole number in [min, max]; null when empty and not required. */
  const int = (key: keyof OwnCarData, min: number, max: number, required: boolean): number | null => {
    const raw = src[key]
    if (raw === null || raw === undefined || raw === '') {
      if (required) errors[key] = 'Kjo fushë duhet plotësuar.'
      return null
    }
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,9}$/.test(raw.trim()) ? Number(raw.trim()) : NaN
    if (!Number.isInteger(n) || n < min || n > max) { errors[key] = `Numër i plotë nga ${min} deri ${max}.`; return null }
    return n
  }
  const pick = (key: keyof OwnCarData, allowed: readonly string[], required: boolean): string | null => {
    const v = typeof src[key] === 'string' ? (src[key] as string) : ''
    if (!v) { if (required) errors[key] = 'Zgjidhni një vlerë.'; return null }
    if (!allowed.includes(v)) { errors[key] = 'Vlerë e panjohur.'; return null }
    return v
  }
  const flag = (key: keyof OwnCarData) => src[key] === true

  const status = (pick('status', values(OWN_STATUSES), true) ?? 'draft') as OwnStatus
  const priceEur = int('priceEur', 0, 5_000_000, true) ?? 0
  if (status !== 'draft' && priceEur <= 0 && !errors.priceEur) errors.priceEur = 'Një veturë e publikuar duhet të ketë çmim.'
  const oldPriceEur = int('oldPriceEur', 1, 5_000_000, false)

  const vinRaw = typeof src.vin === 'string' ? src.vin.trim().toUpperCase().replace(/\s+/g, '') : ''
  if (vinRaw && !VIN.test(vinRaw)) errors.vin = 'VIN ka 17 shenja (shkronja dhe numra, pa I, O, Q).'

  // Formatted text from the panel's editor: only the tags of richText.ts are kept; plain text becomes paragraphs.
  const descriptionRaw = toRich(src.description)
  if (richText(descriptionRaw).length > RICH_MAX_TEXT || descriptionRaw.length > 20_000) errors.description = 'Më së shumti 3000 shkronja.'

  const known = new Set<string>(optionCodes())
  const options = Array.isArray(src.options)
    ? [...new Set(src.options.filter((c): c is string => typeof c === 'string' && known.has(c)))]
    : []

  const panelIds = new Set<string>(PANELS.map((p) => p.id))
  const seen = new Set<string>()
  const panels: PanelDamage[] = []
  for (const p of Array.isArray(src.panels) ? src.panels : []) {
    const panel = (p as { panel?: unknown })?.panel
    const kind = (p as { kind?: unknown })?.kind
    if (typeof panel !== 'string' || !panelIds.has(panel) || seen.has(panel)) continue
    if (kind !== 'replaced' && kind !== 'repaired') continue
    seen.add(panel)
    panels.push({ panel: panel as PanelId, kind: kind as DamageKind })
  }

  const accidents = int('accidents', 0, 50, false)
  const value: OwnCarData = {
    status,
    make: text('make', 40, true, NAME),
    model: text('model', 60, true, NAME),
    trim: text('trim', 80, false),
    origin: pick('origin', values(ORIGINS), true) ?? 'OTHER',
    location: (pick('location', values(LOCATIONS), true) ?? 'abroad') as OwnLocation,
    customsPaid: flag('customsPaid'),
    regYear: int('regYear', 1950, nextYear, true) ?? 0,
    regMonth: int('regMonth', 1, 12, true) ?? 1,
    modelYear: int('modelYear', 1950, nextYear, true) ?? 0,
    km: int('km', 0, 2_000_000, true) ?? 0,
    fuel: pick('fuel', values(OWN_FUELS), true) ?? '',
    transmission: pick('transmission', values(TRANSMISSIONS), true) ?? '',
    body: pick('body', values(BODIES), false),
    color: pick('color', values(COLORS), false),
    powerHp: int('powerHp', 1, 2500, false),
    displacementCc: int('displacementCc', 1, 12_000, false),
    seats: int('seats', 1, 60, false),
    drive: pick('drive', values(DRIVES), false),
    vin: vinRaw || null,
    priceEur,
    oldPriceEur,
    description: descriptionRaw,
    options,
    structure: (pick('structure', values(STRUCTURES), true) ?? 'unknown') as OwnCarData['structure'],
    simpleRepair: flag('simpleRepair'),
    accidents,
    accidentCostEur: accidents ? int('accidentCostEur', 0, 5_000_000, false) ?? 0 : 0,
    owners: int('owners', 1, 50, false),
    totalLoss: flag('totalLoss'),
    flood: flag('flood'),
    rental: flag('rental'),
    panels,
    warrantyMonths: int('warrantyMonths', 1, 120, false),
    warrantyKm: int('warrantyKm', 1, 1_000_000, false),
    reserved: flag('reserved'),
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value }
}

/** Every equipment code the form offers (the codes that have an Albanian name in options.ts). */
export function optionCodes(): string[] {
  const out: string[] = []
  for (let n = 1; n <= 99; n++) {
    const code = String(n).padStart(3, '0')
    if (toCarOption(code, '').label) out.push(code)
  }
  return out
}

/** A stored photo: `file` is the name without size and extension; the files are `<file>-<width>.webp`. */
export interface OwnPhoto { id: number; file: string }

/** A car as the admin panel gets it from /api/admin/cars. */
export interface AdminCar {
  id: number
  /** The id of the public page (/vetura/z12). */
  publicId: string
  data: OwnCarData
  photos: (OwnPhoto & { url: string; thumb: string })[]
  createdAt: number
  updatedAt: number
}

/** Public address of a photo in one of PHOTO_WIDTHS. Served by server/routes/media/cars. */
export function ownPhotoUrl(carRowId: number, file: string, width: number = 960): string {
  return `/media/cars/${carRowId}/${file}-${width}.webp`
}

const FUEL_KIND: Record<string, FuelKind> = { gasoline: 'petrol', diesel: 'diesel', hybrid: 'hybrid', electric: 'electric', lpg: 'other' }
const labelOf = (list: readonly { value: string; label: string }[], v: string | null) => list.find((x) => x.value === v)?.label ?? ''
const isShowroom = (l: string) => l === 'prishtine-ferizaj' || l === 'prizren'

/** What the public pages need to know about an own car beyond the fields every car has. */
export interface OwnInfo {
  /** "Gjermani" */
  origin: string
  /** "/flags/de.webp", null when the origin is "Tjetër" */
  flag: string | null
  location: OwnLocation
  /** "Salloni Prizren" */
  locationLabel: string
  customsPaid: boolean
  /** Safe HTML (richText.ts: a few tags, no attributes), '' when there is none. Print it with v-html. */
  description: string
  sold: boolean
}

/** The line under an own car's price on cards and on the car page. */
export function ownPriceNote(own: OwnInfo): string {
  return own.customsPaid ? 'Çmimi me doganë të paguar' : 'Çmimi pa doganë'
}

/** A stored car → the summary the cards show. `koreaEur` is the car's own price: there is no Korean price to add to. */
export function ownToSummary(rowId: number, c: OwnCarData, photos: OwnPhoto[]): CarSummary {
  const fuelKind = FUEL_KIND[c.fuel] ?? 'other'
  const badges: string[] = []
  if (isShowroom(c.location)) badges.push('Në stok')
  else if (c.location === 'arriving') badges.push('Në ardhje')
  if (c.customsPaid) badges.push('Doganë e paguar')
  if (c.warrantyMonths) badges.push('Me garancion')
  return {
    id: ownPublicId(rowId),
    title: [c.make, c.model, c.trim].filter(Boolean).join(' '),
    make: c.make,
    model: c.model,
    trim: c.trim,
    firstReg: `${String(c.regMonth).padStart(2, '0')}/${c.regYear}`,
    modelYear: String(c.modelYear),
    km: c.km,
    fuel: labelOf(OWN_FUELS, c.fuel),
    fuelKind,
    powerHp: c.powerHp,
    displacementCc: c.displacementCc,
    region: labelOf(ORIGINS, c.origin),
    image: photos[0] ? ownPhotoUrl(rowId, photos[0].file) : null,
    koreaEur: c.priceEur,
    priceEur: c.priceEur,
    duty: c.customsPaid ? { customs: 0, excise: 0, vat: 0, total: 0 } : estimateDuty(c.priceEur, fuelKind),
    priceDropEur: c.oldPriceEur && c.oldPriceEur > c.priceEur ? c.oldPriceEur - c.priceEur : null,
    badges,
    rating: null, // ratings compare Korean prices; an own car has none
    own: {
      origin: labelOf(ORIGINS, c.origin),
      flag: flagUrl(c.origin),
      location: c.location,
      locationLabel: labelOf(LOCATIONS, c.location),
      customsPaid: c.customsPaid,
      description: toRich(c.description), // cleaned again on the way out: rows saved before the editor hold plain text
      sold: c.status === 'sold',
    },
  }
}

/** A stored car → the full car page. */
export function ownToDetail(rowId: number, c: OwnCarData, photos: OwnPhoto[]): CarDetail {
  return {
    ...ownToSummary(rowId, c, photos),
    photos: photos.map((p) => ownPhotoUrl(rowId, p.file)),
    transmission: labelOf(TRANSMISSIONS, c.transmission),
    color: labelOf(COLORS, c.color) || null,
    seats: c.seats,
    drive: labelOf(DRIVES, c.drive) || null,
    vin: c.vin,
    powerKw: c.powerHp ? Math.round(c.powerHp * 0.7355) : null,
    options: c.options.map((code) => toCarOption(code, '')).filter((o) => o.label !== ''),
    history: c.accidents === null && c.owners === null
      ? null
      : {
          ownAccidents: c.accidents ?? 0,
          ownAccidentCostEur: c.accidentCostEur,
          otherAccidents: 0,
          otherAccidentCostEur: 0,
          ownerChanges: Math.max(0, (c.owners ?? 1) - 1),
          plateChanges: 0,
          totalLoss: c.totalLoss,
          flood: c.flood,
          theft: false,
          rental: c.rental,
          commercial: false,
        },
    inspection: c.structure === 'unknown' ? null : { accident: c.structure === 'damaged', simpleRepair: c.simpleRepair },
    panels: c.panels.length ? c.panels : null,
    liens: null,
    warranty: c.warrantyMonths ? { months: c.warrantyMonths, km: c.warrantyKm ?? 0 } : null,
    reserved: c.reserved,
  }
}

/**
 * The visitor's search run on the own cars. Unlike the kept Encar cars, an own car knows its body, colour and
 * transmission and seats, so every filter applies. Returns every match in the order of the chosen sort (newest first otherwise).
 */
export function filterOwnCars<T extends { data: OwnCarData; summary: CarSummary }>(cars: T[], f: SearchFilters): T[] {
  const bodies = selections(f.body)
  const colors = selections(f.color)
  const gears = selections(f.transmission)
  const kept = new Set(filterCars(cars.map((c) => c.summary), f).map((s) => s.id))
  const out = cars.filter((c) => kept.has(c.summary.id)
    && (!bodies.length || (c.data.body !== null && bodies.includes(c.data.body)))
    && (!colors.length || (c.data.color !== null && colors.includes(c.data.color)))
    && (!gears.length || gears.includes(c.data.transmission))
    && (f.seats === null || c.data.seats === Number(f.seats)))
  if (f.sort === 'priceAsc') out.sort((a, b) => a.summary.priceEur - b.summary.priceEur)
  else if (f.sort === 'priceDesc') out.sort((a, b) => b.summary.priceEur - a.summary.priceEur)
  else if (f.sort === 'mileageAsc') out.sort((a, b) => a.summary.km - b.summary.km)
  return out
}
