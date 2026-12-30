/**
 * Raw shapes returned by api.encar-api.com, as observed on 2026-12-20 (damage report: 2026-12-30).
 * Only the fields the site uses are typed. Never render these directly:
 * map them with toCarSummary() / toCarDetail() from shared/utils/car.ts.
 */

export interface EncarLocalized {
  manufacturer: string
  modelGroup: string
  model: string
  badge: string
  badgeDetail: string | null
  title: string
  fuelType: string
  region: string
  color?: string
  transmission?: string
  body?: string
  seatColor?: string
}

export interface EncarPhoto {
  location: string
  ordering?: number
}

export interface EncarPriceDrop {
  previousPrice: number
  droppedAt: string
}

export interface EncarListItem {
  Id: string
  Photo: string
  Photos?: EncarPhoto[]
  Manufacturer: string
  /** YYYYMM, e.g. 201902 = February 2019. */
  Year: number
  FormYear: string
  Mileage: number
  /** Units of 10,000 KRW. Convert with krwUnitsToEur(). */
  Price: number
  Trust: string[]
  ServiceMark: string[]
  Condition: string[]
  priceDrop?: EncarPriceDrop | null
  powerPs?: number | null
  powerKw?: number | null
  displacementCc?: number | null
  en: EncarLocalized
  de: EncarLocalized
}

export interface EncarOption {
  code: string
  name: string
  nameEn: string
  nameDe: string
}

export interface EncarDetail extends EncarListItem {
  postedAt?: string
  reserved?: boolean
  status?: string
  details?: {
    color?: string
    transmission?: string
    fuel?: string
    displacement?: number
    seats?: number
    drive?: string
    modelYear?: number
    firstRegistration?: string
    vin?: string
    newPrice?: number
    warranty?: {
      bodyMonths?: number
      bodyKm?: number
      powertrainMonths?: number
      powertrainKm?: number
    }
  }
  liens?: { seizures: number; pledges: number }
  options?: EncarOption[]
  history?: {
    ownAccidents: number
    /** Plain KRW (not 10,000-KRW units). */
    ownAccidentCost: number
    otherAccidents: number
    otherAccidentCost: number
    ownerChanges: number
    plateChanges: number
    totalLoss: number
    floodTotalLoss: number
    floodPartialLoss: number
    theft: number
    usedAsRental: boolean
    usedCommercially: boolean
  }
  inspection?: { accident: boolean; simpleRepair: boolean }
}

export interface EncarSearchResponse {
  total: number
  page: number
  count: number
  results: EncarListItem[]
}

/** One insurance claim of GET /car?id=…&damage=1. Amounts are plain KRW. */
export interface EncarClaim {
  date: string | null
  /** own = this car was damaged; other = this car damaged someone else's. */
  damagedVehicle: 'own' | 'other' | null
  paidBy: 'own_insurance' | 'other_insurance' | null
  /** parts + labor + painting, or the insurer's payout when no breakdown is on file. Null = not settled yet. */
  amount: number | null
  parts: number
  labor: number
  painting: number
  insurancePaid: number
}

export type EncarFinding = 'replaced' | 'repaired' | 'corrosion' | 'scratch' | 'dent' | 'damaged' | 'other'

export interface EncarReportPart {
  /** Fixed code, P011 to P191 (REPORT_PARTS in shared/utils/damage.ts). */
  code: string
  nameEn: string | null
  group: 'outer' | 'frame' | null
  findings: EncarFinding[]
}

/**
 * Answer of GET /car?id=…&damage=1 (added by encar-api.com on 2026-12-30, schema at /damage-report-schema.json).
 * Map it with toDamageReport() from shared/utils/damage.ts.
 */
export interface EncarDamageReport {
  Id: string
  /** null = no insurance record on file; [] = a record without claims. */
  accidents: EncarClaim[] | null
  noOwnDamageCover: { from: string; to: string }[] | null
  /** null = no inspection report on file. */
  inspection: {
    date: string | null
    mileage: number | null
    accident: boolean
    simpleRepair: boolean
    waterDamage: boolean
    /** All 37 parts of the form. null = the report is only a scanned picture: nothing is known per part. */
    parts: EncarReportPart[] | null
    structuralDamage: boolean | null
    corrosion: { found: boolean; parts: string[] } | null
    /** For the whole car only: the Korean form has no repaint field per part. */
    repainting: { found: boolean } | null
  } | null
  /** false = one of the two records could not be read this time; ask again a little later. */
  complete: boolean
}
