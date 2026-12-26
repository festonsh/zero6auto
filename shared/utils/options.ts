/**
 * Encar option codes → Albanian label, group and (for standouts) an icon.
 * Codes are Encar's own and stable across cars (001 = ABS, 010 = sunroof…).
 * An unknown code keeps its English name and is grouped by keywords, so a new
 * option never disappears; add it here to give it an Albanian name.
 */
/** Icon names from AppIcon used here (kept local so shared/ does not import app/). */
export type IconName = 'shield' | 'radar' | 'seat' | 'screen' | 'wheel' | 'camera' | 'snow' | 'key' | 'nav' | 'sparkle' | 'sun'
  | 'led' | 'sensor' | 'steering' | 'tailgate' | 'eye' | 'fan' | 'cam360' | 'lane' | 'rain' | 'autolight' | 'memory'
  | 'paddles' | 'bluetooth' | 'rails' | 'brakep' | 'shade' | 'tyre' | 'mirror' | 'lock' | 'airbag' | 'usb'

export type OptionGroupId = 'safety' | 'assist' | 'comfort' | 'media' | 'exterior'

export const OPTION_GROUPS: { id: OptionGroupId; label: string; icon: IconName }[] = [
  { id: 'safety', label: 'Siguria', icon: 'shield' },
  { id: 'assist', label: 'Ndihma në vozitje', icon: 'radar' },
  { id: 'comfort', label: 'Komoditeti dhe ulëset', icon: 'seat' },
  { id: 'media', label: 'Multimedia', icon: 'screen' },
  { id: 'exterior', label: 'Jashtë dhe drita', icon: 'wheel' },
]

type Def = [label: string, group: OptionGroupId, highlight?: IconName]

const CODES: Record<string, Def> = {
  '001': ['Frena ABS', 'safety'],
  '019': ['Kontroll i tërheqjes (TCS)', 'safety'],
  '020': ['Airbag anësorë', 'safety'],
  '026': ['Airbag i shoferit', 'safety'],
  '027': ['Airbag i pasagjerit', 'safety'],
  '033': ['Kontroll i presionit të gomave', 'safety'],
  '055': ['Stabilitet elektronik (ESC)', 'safety'],
  '056': ['Airbag perde', 'safety'],
  '094': ['Frenë dore elektrike', 'safety'],
  '032': ['Sensorë parkimi prapa', 'assist'],
  '085': ['Sensorë parkimi përpara', 'assist'],
  '058': ['Kamerë prapa', 'assist', 'camera'],
  '079': ['Tempomat adaptiv', 'assist', 'radar'],
  '086': ['Paralajmërim për pikën e verbër', 'assist'],
  '088': ['Paralajmërim për korsinë', 'assist'],
  '081': ['Sensor shiu', 'assist'],
  '097': ['Drita automatike', 'assist'],
  '006': ['Ulëse elektrike', 'comfort'],
  '021': ['Ulëse elektrike e shoferit', 'comfort'],
  '035': ['Ulëse elektrike e pasagjerit', 'comfort'],
  '007': ['Ulëse me ngrohje', 'comfort', 'snow'],
  '022': ['Ulëse të përparme me ngrohje', 'comfort'],
  '063': ['Ulëse të pasme me ngrohje', 'comfort'],
  '008': ['Ulëse me memorie', 'comfort'],
  '051': ['Ulëse e shoferit me memorie', 'comfort'],
  '014': ['Ulëse lëkure', 'comfort', 'seat'],
  '023': ['Klimë automatike', 'comfort'],
  '082': ['Timon me ngrohje', 'comfort'],
  '083': ['Timon i rregullueshëm elektrik', 'comfort'],
  '084': ['Ndërrim marshi në timon', 'comfort'],
  '031': ['Komanda në timon', 'comfort'],
  '057': ['Çelës smart (pa çelës)', 'comfort', 'key'],
  '015': ['Mbyllje qendrore me telekomandë', 'comfort'],
  '059': ['Bagazh elektrik', 'comfort'],
  '074': ['Pajisje Hi-Pass (pagesë rrugësh në Kore)', 'comfort'],
  '005': ['Navigacion', 'media', 'nav'],
  '004': ['Ekran përpara', 'media'],
  '095': ['Head-up display (HUD)', 'media', 'sparkle'],
  '096': ['Bluetooth', 'media'],
  '072': ['Port USB', 'media'],
  '003': ['CD player', 'media'],
  '010': ['Kulm xhami (sunroof)', 'exterior', 'sun'],
  '017': ['Rrota alumini', 'exterior', 'wheel'],
  '024': ['Pasqyra që palosen elektrikisht', 'exterior'],
  '030': ['Pasqyrë që errësohet vetë', 'exterior'],
  '075': ['Fenerë LED', 'exterior'],
  '034': ['Ulëse e shoferit me ventilim', 'comfort'],
  '077': ['Ulëse e pasagjerit me ventilim', 'comfort'],
  '062': ['Shina në kulm', 'exterior'],
  '087': ['Kamerë 360°', 'assist'],
  '092': ['Perde dielli prapa anash', 'comfort'],
}

const KEYWORDS: [RegExp, OptionGroupId][] = [
  [/airbag|brake|abs|esc|tcs|stability|tyre|tire|isofix/i, 'safety'],
  [/sensor|camera|cruise|lane|blind|warning|assist|park|360|around/i, 'assist'],
  [/navigation|display|bluetooth|usb|audio|speaker|cd|aux|av |hud|wireless|carplay|android/i, 'media'],
  [/wheel|sunroof|roof|mirror|lamp|light|led|hid|tint|rail/i, 'exterior'],
]

export interface CarOption {
  code: string
  label: string
  group: OptionGroupId
  /** Set for standout options shown as tiles at the top. */
  icon: IconName | null
}

export function toCarOption(code: string, englishName: string): CarOption {
  const def = CODES[code]
  if (def) return { code, label: def[0], group: def[1], icon: def[2] ?? null }
  const group = KEYWORDS.find(([re]) => re.test(englishName))?.[1] ?? 'comfort'
  return { code, label: englishName, group, icon: null }
}

/** Options split into the five groups, in OPTION_GROUPS order; empty groups are left out. */
export function groupOptions(options: CarOption[]) {
  return OPTION_GROUPS
    .map((g) => ({ ...g, items: options.filter((o) => o.group === g.id) }))
    .filter((g) => g.items.length)
}

/** The tile groups on the car page, in order. */
export const KEY_GROUPS = [
  { id: 'comfort', label: 'Komoditeti' },
  { id: 'safety', label: 'Siguria dhe ndihma' },
  { id: 'park', label: 'Parkimi dhe kamerat' },
  { id: 'media', label: 'Multimedia' },
  { id: 'exterior', label: 'Jashtë dhe drita' },
] as const
export type KeyGroupId = (typeof KEY_GROUPS)[number]['id']

/**
 * Equipment shown as icon tiles, always in this order: highlighted when the car's Encar list
 * has any of `codes`, dimmed otherwise ("not in the list": that is all we know, the list is the
 * seller's). Options without a tile are listed under "Të tjera", so nothing is hidden or shown twice.
 */
export const KEY_OPTIONS: { id: string; label: string; icon: IconName; group: KeyGroupId; codes: string[] }[] = [
  { id: 'sunroof', label: 'Kulm xhami', icon: 'sun', group: 'comfort', codes: ['010'] },
  { id: 'climate', label: 'Klimë automatike', icon: 'snow', group: 'comfort', codes: ['023'] },
  { id: 'heated', label: 'Ulëse me ngrohje', icon: 'seat', group: 'comfort', codes: ['007', '022', '063'] },
  { id: 'vented', label: 'Ulëse me ventilim', icon: 'fan', group: 'comfort', codes: ['034', '077'] },
  { id: 'leather', label: 'Ulëse lëkure', icon: 'seat', group: 'comfort', codes: ['014'] },
  { id: 'powerseat', label: 'Ulëse elektrike', icon: 'seat', group: 'comfort', codes: ['006', '021', '035'] },
  { id: 'memory', label: 'Ulëse me memorie', icon: 'memory', group: 'comfort', codes: ['008', '051'] },
  { id: 'wheelheat', label: 'Timon me ngrohje', icon: 'steering', group: 'comfort', codes: ['082'] },
  { id: 'paddles', label: 'Ndërrim në timon', icon: 'paddles', group: 'comfort', codes: ['084'] },
  { id: 'smartkey', label: 'Çelës smart', icon: 'key', group: 'comfort', codes: ['057'] },
  { id: 'remote', label: 'Mbyllje qendrore', icon: 'lock', group: 'comfort', codes: ['015'] },
  { id: 'tailgate', label: 'Bagazh elektrik', icon: 'tailgate', group: 'comfort', codes: ['059'] },
  { id: 'shades', label: 'Perde dielli prapa', icon: 'shade', group: 'comfort', codes: ['092'] },

  { id: 'airbags', label: 'Airbag anësorë / perde', icon: 'airbag', group: 'safety', codes: ['020', '056'] },
  { id: 'esc', label: 'Stabilitet (ESC)', icon: 'shield', group: 'safety', codes: ['055'] },
  { id: 'tpms', label: 'Presioni i gomave', icon: 'tyre', group: 'safety', codes: ['033'] },
  { id: 'epb', label: 'Frenë dore elektrike', icon: 'brakep', group: 'safety', codes: ['094'] },
  { id: 'acc', label: 'Tempomat adaptiv', icon: 'radar', group: 'safety', codes: ['079'] },
  { id: 'blind', label: 'Pika e verbër', icon: 'eye', group: 'safety', codes: ['086'] },
  { id: 'lane', label: 'Paralajmërim korsie', icon: 'lane', group: 'safety', codes: ['088'] },

  { id: 'park', label: 'Sensorë parkimi', icon: 'sensor', group: 'park', codes: ['032', '085'] },
  { id: 'camera', label: 'Kamerë prapa', icon: 'camera', group: 'park', codes: ['058'] },
  { id: 'cam360', label: 'Kamerë 360°', icon: 'cam360', group: 'park', codes: ['087'] },

  { id: 'nav', label: 'Navigacion', icon: 'nav', group: 'media', codes: ['005'] },
  { id: 'screen', label: 'Ekran përpara', icon: 'screen', group: 'media', codes: ['004'] },
  { id: 'hud', label: 'Head-up display', icon: 'sparkle', group: 'media', codes: ['095'] },
  { id: 'bluetooth', label: 'Bluetooth', icon: 'bluetooth', group: 'media', codes: ['096'] },
  { id: 'usb', label: 'Port USB', icon: 'usb', group: 'media', codes: ['072'] },

  { id: 'led', label: 'Fenerë LED', icon: 'led', group: 'exterior', codes: ['075'] },
  { id: 'autolight', label: 'Drita automatike', icon: 'autolight', group: 'exterior', codes: ['097'] },
  { id: 'rain', label: 'Sensor shiu', icon: 'rain', group: 'exterior', codes: ['081'] },
  { id: 'alloys', label: 'Rrota alumini', icon: 'wheel', group: 'exterior', codes: ['017'] },
  { id: 'mirrors', label: 'Pasqyra që palosen', icon: 'mirror', group: 'exterior', codes: ['024'] },
  { id: 'rails', label: 'Shina në kulm', icon: 'rails', group: 'exterior', codes: ['062'] },
]

const TILE_CODES = new Set(KEY_OPTIONS.flatMap((k) => k.codes))

/**
 * The car's equipment for the page: tile groups (each tile with `on`, each group with how many
 * are on) and the car's other options that have no tile.
 */
export function equipmentOf(options: CarOption[]) {
  const have = new Set(options.map((o) => o.code))
  const groups = KEY_GROUPS.map((g) => {
    const items = KEY_OPTIONS.filter((k) => k.group === g.id).map((k) => ({ ...k, on: k.codes.some((c) => have.has(c)) }))
    return { ...g, items, on: items.filter((i) => i.on).length }
  })
  const others = options.filter((o) => !TILE_CODES.has(o.code))
  return { groups, others, on: groups.reduce((n, g) => n + g.on, 0), total: KEY_OPTIONS.length }
}
