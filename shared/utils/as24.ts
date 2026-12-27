import { toRich } from './richText'
import { emptyOwnCar, optionCodes, ORIGINS, type OwnCarData } from './ownCar'

/**
 * "Kopjo nga AutoScout24": reads ONE listing page that the dealer pasted into the panel and turns it into the fields of
 * the car form. Only the reading lives here (no network), so it can be tested with a saved page.
 *
 * Checked 2026-12-27 on autoscout24.de: the page holds the listing as JSON in `<script id="__NEXT_DATA__">`, under
 * `props.pageProps.listingDetails`; autoscout24.com (English) builds the same page. Labels come in the site's language,
 * so only the German sites and the English one are accepted. autoscout24.ch is another company with another page and
 * is not read.
 */

/** Listing pages the import accepts. */
const LISTING_HOSTS = ['www.autoscout24.de', 'www.autoscout24.at', 'www.autoscout24.com']
/** The only host photos are fetched from. */
const PHOTO_HOST = 'prod.pictures.autoscout24.net'
export const AS24_MAX_PHOTOS = 30

/** The listing address in its canonical form (https, known host, no query), or null when it is not one we read. */
export function as24ListingUrl(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 600) return null
  let url: URL
  try { url = new URL(input.trim()) } catch { return null }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
  if (!LISTING_HOSTS.includes(url.hostname) || !/^\/(?:angebote|offers)\/[A-Za-z0-9%().,_~-]{10,400}$/.test(url.pathname)) return null
  return `https://${url.hostname}${url.pathname}`
}

/** A listing photo in the largest size we store (1280×960 WebP), or null when the address is not an AutoScout24 photo. */
export function as24PhotoUrl(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 400) return null
  let url: URL
  try { url = new URL(input) } catch { return null }
  if (url.protocol !== 'https:' || url.hostname !== PHOTO_HOST || url.username || url.password || url.port) return null
  const m = /^\/listing-images\/([0-9a-f-]{36}_[0-9a-f-]{36}\.jpg)(?:\/\d{2,4}x\d{2,4}\.(?:webp|jpg))?$/.exec(url.pathname)
  return m ? `https://${PHOTO_HOST}/listing-images/${m[1]}/1280x960.webp` : null
}

const FUEL: Record<string, string> = { B: 'gasoline', D: 'diesel', E: 'electric', L: 'lpg', 2: 'hybrid', 3: 'hybrid' }
const BODY: [RegExp, string][] = [
  [/kombi|station wagon/i, 'wagon'], [/suv|geländewagen|off-road/i, 'suv'], [/pick-?up/i, 'pickup'], [/limousine|sedan/i, 'sedan'],
  [/coup[ée]/i, 'coupe'], [/cabrio|roadster|convertible/i, 'cabrio'], [/kleinwagen|compact/i, 'subcompact'], [/van|kleinbus/i, 'minivan'],
]
const COLOR: Record<string, string> = { white: 'white', black: 'black', grey: 'gray', gray: 'gray', silver: 'silver', blue: 'blue', red: 'red', green: 'green' }
const DRIVE: [RegExp, string][] = [[/4x4|allrad|4wd/i, 'awd'], [/front/i, 'fwd'], [/heck|rear/i, 'rwd']]
/** AutoScout24's German and English equipment names → our equipment codes (options.ts). Names without a match are left out. */
const EQUIPMENT: Record<string, string> = {
  'Antiblockiersystem': '001', 'Traktionskontrolle': '019', 'Seitenairbag': '020', 'Fahrerairbag': '026', 'Beifahrerairbag': '027',
  'Reifendruckkontrollsystem': '033', 'ESP': '055', 'Kopfairbag': '056', 'Elektrische Parkbremse': '094',
  'Einparkhilfe Sensoren hinten': '032', 'Einparkhilfe Sensoren vorne': '085', 'Einparkhilfe Rückfahrkamera': '058',
  'Abstandstempomat': '079', 'Totwinkel-Assistent': '086', 'Spurhalteassistent': '088', 'Regensensor': '081', 'Lichtsensor': '097',
  'Elektrische Sitze': '006', 'Sitzheizung': '007', 'Sitzbelüftung': '034', 'Lederausstattung': '014', 'Klimaautomatik': '023',
  '2-Zonen-Klimaautomatik': '023', '3-Zonen-Klimaautomatik': '023', '4-Zonen-Klimaautomatik': '023', 'Beheizbares Lenkrad': '082',
  'Schaltwippen': '084', 'Multifunktionslenkrad': '031', 'Schlüssellose Zentralverriegelung': '057', 'Zentralverriegelung': '015',
  'Elektrische Heckklappe': '059', 'Navigationssystem': '005', 'Touchscreen': '004', 'Head-up display': '095', 'Bluetooth': '096',
  'USB': '072', 'CD': '003', 'Schiebedach': '010', 'Panoramadach': '010', 'Alufelgen': '017', 'Elektrische Seitenspiegel': '024',
  'Innenspiegel automatisch abblendend': '030', 'LED-Scheinwerfer': '075', 'Voll-LED-Scheinwerfer': '075', 'Dachreling': '062',
  '360°-Kamera': '087',
  // autoscout24.com
  'ABS': '001', 'Traction control': '019', 'Side airbag': '020', 'Driver-side airbag': '026', 'Passenger-side airbag': '027',
  'Tire pressure monitoring system': '033', 'Electronic stability control': '055', 'Head airbag': '056', 'Electronic parking brake': '094',
  'Parking assist system sensors rear': '032', 'Parking assist system sensors front': '085', 'Parking assist system camera': '058',
  'Adaptive Cruise Control': '079', 'Blind spot monitor': '086', 'Lane departure warning system': '088', 'Rain sensor': '081',
  'Light sensor': '097', 'Electrically adjustable seats': '006', 'Seat heating': '007', 'Seat ventilation': '034', 'Leather seats': '014',
  'Automatic climate control': '023', 'Automatic climate control, 2 zones': '023', 'Automatic climate control, 3 zones': '023',
  'Automatic climate control, 4 zones': '023', 'Heated steering wheel': '082', 'Shift paddles': '084',
  'Multi-function steering wheel': '031', 'Keyless central door lock': '057', 'Central door lock': '015', 'Electric tailgate': '059',
  'Navigation system': '005', 'Touch screen': '004', 'CD player': '003', 'Sunroof': '010',
  'Panorama roof': '010', 'Alloy wheels': '017', 'Electrical side mirrors': '024', 'Automatically dimming interior mirror': '030',
  'LED Headlights': '075', 'Full-LED headlights': '075', 'Roof rack': '062', '360° camera': '087',
}

export interface As24Import {
  /** The form's fields, filled as far as the listing says. Always a draft; what is unknown keeps the form's empty value. */
  data: OwnCarData
  /** Photo addresses in the listing's order (at most AS24_MAX_PHOTOS), each already checked by `as24PhotoUrl`. */
  photos: string[]
  /** Fields the listing did not give in a form we know: the dealer must fill them by hand. */
  missing: (keyof OwnCarData)[]
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const int = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && Math.round(v) >= min && Math.round(v) <= max ? Math.round(v) : null)
const byText = (table: [RegExp, string][], v: unknown): string | null => (typeof v === 'string' ? table.find(([re]) => re.test(v))?.[1] ?? null : null)

/** Seller text with tags → plain text with line breaks (the car page prints it as text, never as HTML). */
function plainText(html: unknown, max: number): string {
  if (typeof html !== 'string') return ''
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/?(?:p|li|div)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max).trim()
}

/** Reads a listing page. Null when the page holds no listing (removed ad, another kind of page, changed site). */
export function parseAs24Listing(html: string): As24Import | null {
  const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html)
  if (!m) return null
  let root: unknown
  try { root = JSON.parse(m[1]!) } catch { return null }
  const listing = obj(obj(obj(obj(root).props).pageProps).listingDetails)
  const v = obj(listing.vehicle)
  const make = str(v.make, 40)
  if (!make) return null

  const data = emptyOwnCar()
  data.status = 'draft'
  data.make = make
  data.model = str(v.model, 60) || str(v.modelGroup, 60)
  data.trim = str(v.modelVersionInput, 80) || str(v.variant, 80)

  const reg = /^(\d{4})-(\d{2})/.exec(typeof v.firstRegistrationDateRaw === 'string' ? v.firstRegistrationDateRaw : '')
  const regYear = reg ? int(Number(reg[1]), 1950, 2100) : null
  data.regYear = regYear ?? data.regYear
  data.regMonth = reg ? int(Number(reg[2]), 1, 12) ?? data.regMonth : data.regMonth
  data.modelYear = int(v.productionYear, 1950, 2100) ?? regYear ?? data.modelYear
  const km = int(v.mileageInKmRaw, 0, 2_000_000)
  data.km = km ?? data.km
  const fuel = FUEL[String(obj(v.fuelCategory).raw ?? '')] ?? ''
  data.fuel = fuel as OwnCarData['fuel']
  const transmission = v.transmissionTypeId === 'M' ? 'manual' : v.transmissionTypeId === 'A' || v.transmissionTypeId === 'S' ? 'auto' : /schalt|manual/i.test(String(v.transmissionType ?? '')) ? 'manual' : /automati/i.test(String(v.transmissionType ?? '')) ? 'auto' : ''
  data.transmission = transmission as OwnCarData['transmission']
  data.body = byText(BODY, v.bodyType) as OwnCarData['body']
  data.color = (COLOR[String(v.bodyColorRaw ?? '').toLowerCase()] ?? null) as OwnCarData['color']
  data.drive = byText(DRIVE, v.driveTrain) as OwnCarData['drive']
  data.powerHp = int(v.rawPowerInHp, 1, 2500)
  data.displacementCc = int(v.rawDisplacementInCCM, 50, 12000)
  data.seats = int(v.numberOfSeats, 1, 12)
  data.owners = int(v.noOfPreviousOwners, 0, 30)
  if (v.hadAccident === false) data.accidents = 0
  const price = int(obj(obj(listing.prices).public).priceRaw, 1, 10_000_000)
  data.priceEur = price ?? data.priceEur
  const country = str(obj(listing.location).countryCode, 2).toUpperCase()
  data.origin = (ORIGINS.some((o) => o.value === country && o.value !== 'OTHER') ? country : 'OTHER') as OwnCarData['origin']
  data.location = 'abroad'
  data.customsPaid = false
  data.description = toRich(plainText(listing.description, 3000))

  const known = new Set(optionCodes())
  const codes = new Set<string>()
  for (const group of Object.values(obj(v.equipment))) {
    if (!Array.isArray(group)) continue
    for (const item of group) {
      const code = EQUIPMENT[str(obj(item).id, 80)]
      if (code && known.has(code)) codes.add(code)
    }
  }
  data.options = [...codes].sort()

  const photos: string[] = []
  for (const raw of Array.isArray(listing.images) ? listing.images : []) {
    const url = as24PhotoUrl(raw)
    if (url && !photos.includes(url)) photos.push(url)
    if (photos.length >= AS24_MAX_PHOTOS) break
  }

  const missing: (keyof OwnCarData)[] = []
  if (!data.model) missing.push('model')
  if (!reg || regYear === null) missing.push('regYear')
  if (km === null) missing.push('km')
  if (!fuel) missing.push('fuel')
  if (!transmission) missing.push('transmission')
  if (price === null) missing.push('priceEur')
  return { data, photos, missing }
}
