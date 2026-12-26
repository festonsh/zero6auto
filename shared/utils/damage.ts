/**
 * Body-panel damage: which outer panel was replaced (N) or repaired/welded (R).
 *
 * Encar-api.com does not return this yet (it only gives inspection.accident and
 * inspection.simpleRepair as yes/no). Providers that sell the Korean performance
 * inspection report (성능점검기록부) return a list of panels with a mark, e.g.
 *   [{ name: '프론트 펜더(우)', mark: 'X' }, { name: 'Rear door (left)', mark: 'W' }]
 * where X = exchanged (replaced) and W = welding / sheet-metal repair.
 * toPanelDamage() turns any such list into our PanelDamage[]; CarDamageMap draws it.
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
