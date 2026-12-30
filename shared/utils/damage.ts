import type { EncarDamageReport, EncarFinding } from '../types/encar'
import { krwToEur } from './car'

/**
 * Body damage: which part was replaced (N), repaired by sheet-metal work or welding (R), or marked otherwise (!).
 *
 * Two sources fill it:
 * - Encar cars: the Korean inspection report and the insurance claims, from encar-api.com's
 *   `GET /car?id=…&damage=1` (since 2026-12-30). toDamageReport() maps that answer; the report names 37 fixed
 *   parts (REPORT_PARTS), of which 11 are on the drawing.
 * - Own cars: the panels the dealer ticks in the admin form (PanelDamage[]).
 * toPanelDamage() reads a free list of panel names and marks (Korean or English), as other providers return it.
 * The Korean report has no repaint mark per part: only one field for the whole car, and the paint cost of each claim.
 */

/** The 15 areas drawn on the top-view diagram, front to back. */
export const PANELS = [
  { id: 'frontBumper', label: 'Parakolpi i përparmë' },
  { id: 'hood', label: 'Kapaku i motorit' },
  { id: 'fenderFL', label: 'Parafangoja e përparme majtas' },
  { id: 'fenderFR', label: 'Parafangoja e përparme djathtas' },
  { id: 'windshield', label: 'Xhami i përparmë' },
  { id: 'roof', label: 'Kulmi' },
  { id: 'doorFL', label: 'Dera e përparme majtas' },
  { id: 'doorFR', label: 'Dera e përparme djathtas' },
  { id: 'doorRL', label: 'Dera e pasme majtas' },
  { id: 'doorRR', label: 'Dera e pasme djathtas' },
  { id: 'rearGlass', label: 'Xhami i pasmë' },
  { id: 'quarterRL', label: 'Parafangoja e pasme majtas' },
  { id: 'quarterRR', label: 'Parafangoja e pasme djathtas' },
  { id: 'trunk', label: 'Kapaku i bagazhit' },
  { id: 'rearBumper', label: 'Parakolpi i pasmë' },
] as const

export type PanelId = (typeof PANELS)[number]['id']
export type DamageKind = 'replaced' | 'repaired'

/** "marked" = another finding of the Korean report: scratch, dent, corrosion, damage. */
export type MarkKind = DamageKind | 'marked'

export interface PanelDamage {
  panel: PanelId
  kind: DamageKind
}

/** A raw entry as an inspection provider returns it. */
export interface RawPanelMark {
  name: string
  /** X / 교환 / exchange / replaced → replaced; W / A / 판금 / 용접 / welding / repaired → repaired. */
  mark: string
}

/**
 * Panel names → our ids. Korean names as written on the inspection form, plus the
 * English names providers translate them to. Encar's own form writes 휀더 for fender and 트렁크 리드
 * for the boot lid; the trunk floor (트렁크 플로어) is an inner part, not on the diagram. Side: 좌 / left = L, 우 / right = R.
 */
const PANEL_WORDS: { id: PanelId; words: RegExp; side?: 'L' | 'R' }[] = [
  { id: 'frontBumper', words: /front\s*bumper|프론트\s*범퍼|앞\s*범퍼/i },
  { id: 'rearBumper', words: /rear\s*bumper|리어\s*범퍼|뒤\s*범퍼/i },
  { id: 'hood', words: /hood|bonnet|후드|본넷/i },
  { id: 'trunk', words: /trunk(?!\s*floor)|tailgate|boot\s*lid|트렁크(?!\s*플로어)|테일게이트/i },
  { id: 'roof', words: /roof|루프/i },
  { id: 'windshield', words: /windshield|front\s*glass|앞\s*유리/i },
  { id: 'rearGlass', words: /rear\s*(window|glass)|뒤\s*유리/i },
  { id: 'fenderFL', words: /front\s*fender|프론트\s*[펜휀]더|앞\s*[펜휀]더/i, side: 'L' },
  { id: 'fenderFR', words: /front\s*fender|프론트\s*[펜휀]더|앞\s*[펜휀]더/i, side: 'R' },
  { id: 'doorFL', words: /front\s*door|프론트\s*도어|앞\s*도어/i, side: 'L' },
  { id: 'doorFR', words: /front\s*door|프론트\s*도어|앞\s*도어/i, side: 'R' },
  { id: 'doorRL', words: /rear\s*door|리어\s*도어|뒤\s*도어/i, side: 'L' },
  { id: 'doorRR', words: /rear\s*door|리어\s*도어|뒤\s*도어/i, side: 'R' },
  { id: 'quarterRL', words: /quarter|rear\s*fender|쿼터|리어\s*[펜휀]더/i, side: 'L' },
  { id: 'quarterRR', words: /quarter|rear\s*fender|쿼터|리어\s*[펜휀]더/i, side: 'R' },
]

function sideOf(name: string): 'L' | 'R' | null {
  if (/\(\s*좌\s*\)|\bleft\b|\bLH\b|좌측/i.test(name)) return 'L'
  if (/\(\s*우\s*\)|\bright\b|\bRH\b|우측/i.test(name)) return 'R'
  return null
}

export function panelIdOf(name: string): PanelId | null {
  const side = sideOf(name)
  const hit = PANEL_WORDS.find((p) => p.words.test(name) && (!p.side || p.side === side))
  return hit?.id ?? null
}

export function kindOf(mark: string): DamageKind | null {
  const m = mark.trim().toLowerCase()
  if (/^(x|교환|exchange[d]?|replace[d]?)$/.test(m)) return 'replaced'
  if (/^(w|a|판금|용접|weld(ing|ed)?|repair(ed)?|sheet\s*metal)$/.test(m)) return 'repaired'
  return null
}

/**
 * Raw provider list → one entry per panel. Unknown names or marks are skipped (and
 * returned in `unknown` so they can be logged), "replaced" wins over "repaired".
 */
export function toPanelDamage(raw: RawPanelMark[]): { damage: PanelDamage[]; unknown: RawPanelMark[] } {
  const byPanel = new Map<PanelId, DamageKind>()
  const unknown: RawPanelMark[] = []
  for (const r of raw) {
    const panel = panelIdOf(r.name)
    const kind = kindOf(r.mark)
    if (!panel || !kind) {
      unknown.push(r)
      continue
    }
    if (byPanel.get(panel) !== 'replaced') byPanel.set(panel, kind)
  }
  const order = PANELS.map((p) => p.id)
  const damage = [...byPanel].map(([panel, kind]) => ({ panel, kind }))
    .sort((a, b) => order.indexOf(a.panel) - order.indexOf(b.panel))
  return { damage, unknown }
}

export function panelLabel(id: PanelId): string {
  return PANELS.find((p) => p.id === id)!.label
}

/** Clearly labelled sample for the demo page and tests. Not a real car. */
export const SAMPLE_INSPECTION: RawPanelMark[] = [
  { name: '프론트 펜더(우)', mark: 'X' },
  { name: 'Rear door (left)', mark: 'W' },
  { name: 'Hood', mark: '판금' },
]

/**
 * The 37 parts of the Korean inspection form, by encar-api.com's fixed code. `panel` = its shape on the drawing;
 * parts without one (radiator support, sills, the frame) are listed under the drawing. Structural = group "frame".
 */
export const REPORT_PARTS: Record<string, { label: string; panel?: PanelId; structural?: true }> = {
  P011: { label: 'Kapaku i motorit', panel: 'hood' },
  P021: { label: 'Parafangoja e përparme majtas', panel: 'fenderFL' },
  P022: { label: 'Parafangoja e përparme djathtas', panel: 'fenderFR' },
  P031: { label: 'Dera e përparme majtas', panel: 'doorFL' },
  P032: { label: 'Dera e përparme djathtas', panel: 'doorFR' },
  P033: { label: 'Dera e pasme majtas', panel: 'doorRL' },
  P034: { label: 'Dera e pasme djathtas', panel: 'doorRR' },
  P041: { label: 'Kapaku i bagazhit', panel: 'trunk' },
  P051: { label: 'Mbajtësi i radiatorit' },
  P061: { label: 'Parafangoja e pasme majtas', panel: 'quarterRL' },
  P062: { label: 'Parafangoja e pasme djathtas', panel: 'quarterRR' },
  P071: { label: 'Kulmi', panel: 'roof' },
  P081: { label: 'Pragu majtas' },
  P082: { label: 'Pragu djathtas' },
  P091: { label: 'Paneli i përparmë', structural: true },
  P101: { label: 'Trau tërthor', structural: true },
  P111: { label: 'Paneli i brendshëm majtas', structural: true },
  P112: { label: 'Paneli i brendshëm djathtas', structural: true },
  P121: { label: 'Lonzheroni i përparmë majtas', structural: true },
  P122: { label: 'Lonzheroni i përparmë djathtas', structural: true },
  P123: { label: 'Lonzheroni i pasmë majtas', structural: true },
  P124: { label: 'Lonzheroni i pasmë djathtas', structural: true },
  P131: { label: 'Harku i rrotës së përparme majtas', structural: true },
  P132: { label: 'Harku i rrotës së përparme djathtas', structural: true },
  P133: { label: 'Harku i rrotës së pasme majtas', structural: true },
  P134: { label: 'Harku i rrotës së pasme djathtas', structural: true },
  P141: { label: 'Shtylla A majtas', structural: true },
  P142: { label: 'Shtylla B majtas', structural: true },
  P143: { label: 'Shtylla C majtas', structural: true },
  P144: { label: 'Shtylla A djathtas', structural: true },
  P145: { label: 'Shtylla B djathtas', structural: true },
  P146: { label: 'Shtylla C djathtas', structural: true },
  P151: { label: 'Paneli ndarës i motorit', structural: true },
  P161: { label: 'Dyshemeja', structural: true },
  P171: { label: 'Dyshemeja e bagazhit', structural: true },
  P181: { label: 'Paneli i pasmë', structural: true },
  P191: { label: 'Rafti i pasmë', structural: true },
}

/** Albanian wording of a finding. An unknown word reads as "another mark", never as "nothing". */
const FINDING_LABEL: Record<EncarFinding, string> = {
  replaced: 'Ndërruar',
  repaired: 'Riparuar (llamarinë ose saldim)',
  corrosion: 'Korrozion',
  scratch: 'Gërvishtje',
  dent: 'Gropëz',
  damaged: 'Dëmtim',
  other: 'Shënim tjetër',
}

/** One insurance claim, amounts in EUR. */
export interface DamageClaim {
  /** YYYY-MM-DD, null when the record has no date. */
  date: string | null
  /** own = this car was damaged; other = this car damaged another one (says nothing about this car). */
  on: 'own' | 'other' | null
  /** Null = not settled yet: shown as "e pambyllur", never as €0. */
  totalEur: number | null
  /** False = no parts / labour / paint split on file; totalEur is then the insurer's payout. */
  split: boolean
  partsEur: number
  laborEur: number
  paintEur: number
}

/** A part the inspector marked. */
export interface ReportPart {
  code: string
  label: string
  /** Its shape on the drawing, null for parts the drawing does not have. */
  panel: PanelId | null
  structural: boolean
  kind: MarkKind
  /** Every finding on the part, in Albanian. */
  findings: string[]
}

/** What the car page shows of a damage report. Null always means "not known", never "no damage". */
export interface DamageReport {
  /** Newest first. Null = no insurance record on file; [] = a record without claims. */
  claims: DamageClaim[] | null
  /** Months (YYYY-MM) without own-damage insurance: damage in them may be missing from the claims. */
  coverGaps: { from: string; to: string }[]
  /** Null = no inspection report on file. */
  inspection: {
    date: string | null
    km: number | null
    accident: boolean
    simpleRepair: boolean
    waterDamage: boolean
    structuralDamage: boolean | null
    /** Whole car (full repaint or colour change); the report has nothing per part. */
    repainted: boolean | null
    corrosion: boolean | null
    /** Only the marked parts, in the form's order. Null = the report is a scanned picture: nothing known per part. */
    parts: ReportPart[] | null
    /** How many parts the report covers (37). */
    checked: number
  } | null
}

const amount = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
const dayOf = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
const flagOf = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)

/**
 * encar-api.com's damage answer → DamageReport. Reads every field defensively: a missing or oddly typed value
 * becomes "not known" (null), so a gap is never shown as a clean car.
 *
 * @param raw The answer of GET /car?id=…&damage=1.
 * @returns the claims in EUR and the marked parts with Albanian names.
 */
export function toDamageReport(raw: EncarDamageReport): DamageReport {
  const claims = Array.isArray(raw?.accidents)
    ? raw.accidents.map((a): DamageClaim => {
        const split = amount(a?.parts) + amount(a?.labor) + amount(a?.painting) > 0
        return {
          date: dayOf(a?.date),
          on: a?.damagedVehicle === 'own' || a?.damagedVehicle === 'other' ? a.damagedVehicle : null,
          totalEur: typeof a?.amount === 'number' && Number.isFinite(a.amount) ? krwToEur(a.amount) : null,
          split,
          partsEur: krwToEur(amount(a?.parts)),
          laborEur: krwToEur(amount(a?.labor)),
          paintEur: krwToEur(amount(a?.painting)),
        }
      })
    : null
  const coverGaps = (Array.isArray(raw?.noOwnDamageCover) ? raw.noOwnDamageCover : [])
    .filter((g) => /^\d{4}-\d{2}$/.test(String(g?.from)) && /^\d{4}-\d{2}$/.test(String(g?.to)))
    .map((g) => ({ from: g.from, to: g.to }))

  const i = raw?.inspection
  if (!i || typeof i !== 'object') return { claims, coverGaps, inspection: null }
  const parts = Array.isArray(i.parts)
    ? i.parts.flatMap((p): ReportPart[] => {
        const found = Array.isArray(p?.findings) ? p.findings : []
        if (typeof p?.code !== 'string' || !found.length) return []
        const known = REPORT_PARTS[p.code]
        return [{
          code: p.code,
          label: known?.label ?? p.nameEn ?? p.code,
          panel: known?.panel ?? null,
          structural: known ? !!known.structural : p.group === 'frame',
          kind: found.includes('replaced') ? 'replaced' : found.includes('repaired') ? 'repaired' : 'marked',
          findings: [...new Set(found.map((f) => FINDING_LABEL[f] ?? FINDING_LABEL.other))],
        }]
      })
    : null
  return {
    claims,
    coverGaps,
    inspection: {
      date: dayOf(i.date),
      km: typeof i.mileage === 'number' && i.mileage >= 0 ? i.mileage : null,
      accident: i.accident === true,
      simpleRepair: i.simpleRepair === true,
      waterDamage: i.waterDamage === true,
      structuralDamage: flagOf(i.structuralDamage),
      repainted: flagOf(i.repainting?.found),
      corrosion: flagOf(i.corrosion?.found),
      parts,
      checked: Array.isArray(i.parts) ? i.parts.length : 0,
    },
  }
}

/** "2022-04-09" → "09.04.2022"; "2019-03" → "03/2019". Anything else is returned as it is. */
export function formatDay(value: string): string {
  const d = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value)
  return d ? (d[3] ? `${d[3]}.${d[2]}.${d[1]}` : `${d[2]}/${d[1]}`) : value
}
