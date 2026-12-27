import { describe, expect, it } from 'vitest'
import { AS24_MAX_PHOTOS, as24ListingUrl, as24PhotoUrl, parseAs24Listing } from '../shared/utils/as24'
import { validateOwnCar } from '../shared/utils/ownCar'

const A = 'b263c24e-7de2-4aea-bcc5-9930e9db7508'
const B = '2d8bea55-1c93-4d57-81e5-3b8dc99f23ab'
const photo = (n = B) => `https://prod.pictures.autoscout24.net/listing-images/${A}_${n}.jpg/1280x960.webp`

/** A listing page as autoscout24.de builds it (made up; only the fields the reader uses). Like the real page, "<" inside
 *  the JSON is written as \\u003c, so seller text cannot close the script element. */
function page(over: Record<string, unknown> = {}, vehicle: Record<string, unknown> = {}): string {
  const listingDetails = {
    description: 'BMW 335d xDrive | 313 PS<br /><br />T&Uuml;V neu &amp; gepflegt<script>alert(1)</script><p>Zweite Zeile</p>',
    images: [photo(), photo(), photo('00000000-0000-4000-8000-000000000001'), 'https://evil.example/x.jpg'],
    prices: { public: { priceRaw: 12850 } },
    location: { countryCode: 'DE', city: 'Hannover' },
    vehicle: {
      make: 'BMW', model: '335', modelGroup: '3er', variant: 'Gran Turismo', modelVersionInput: '335 GT xDrive M Sport',
      mileageInKmRaw: 244000, firstRegistrationDateRaw: '2015-02-01', productionYear: null, rawPowerInHp: 313, rawDisplacementInCCM: 2993,
      fuelCategory: { raw: 'D', formatted: 'Diesel' }, transmissionType: 'Automatik', transmissionTypeId: 'A', bodyType: 'Limousine',
      bodyColorRaw: 'Black', numberOfSeats: 5, driveTrain: '4x4', noOfPreviousOwners: 4, hadAccident: false,
      equipment: {
        comfortAndConvenience: [{ id: 'Klimaautomatik' }, { id: 'Sitzheizung' }, { id: 'Head-up display' }, { id: 'Armlehne' }],
        safetyAndSecurity: [{ id: 'ESP' }, { id: 'ESP' }, null, { id: 7 }],
      },
      ...vehicle,
    },
    ...over,
  }
  return `<html><head></head><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { listingDetails } } }).replace(/</g, '\\u003c')}</script></body></html>`
}

describe('as24ListingUrl', () => {
  it('accepts a listing on the German-language sites and drops the query', () => {
    expect(as24ListingUrl(` https://www.autoscout24.de/angebote/bmw-3er-335-gt-${A}?sort=x#top `)).toBe(`https://www.autoscout24.de/angebote/bmw-3er-335-gt-${A}`)
    expect(as24ListingUrl(`https://www.autoscout24.at/angebote/vw-golf-${A}`)).toBe(`https://www.autoscout24.at/angebote/vw-golf-${A}`)
    expect(as24ListingUrl(`https://www.autoscout24.com/offers/volkswagen-passat-cc-2-0tdi-${A}?utm_source=web-share&utm_medium=copy`)).toBe(`https://www.autoscout24.com/offers/volkswagen-passat-cc-2-0tdi-${A}`)
  })
  it('refuses everything else', () => {
    for (const bad of [
      '', null, 42, 'not a link', `http://www.autoscout24.de/angebote/bmw-${A}`, 'https://www.autoscout24.de/lst/bmw/3er',
      `https://www.autoscout24.ch/de/d/bmw-${A}`, `https://autoscout24.de.evil.example/angebote/bmw-${A}`,
      `https://www.autoscout24.de@evil.example/angebote/bmw-${A}`, `https://user:pw@www.autoscout24.de/angebote/bmw-${A}`,
      `https://www.autoscout24.de:8443/angebote/bmw-${A}`, `https://www.autoscout24.de/angebote/../lst/bmw-${A}`,
      'http://localhost:3000/api/admin/me', 'http://169.254.169.254/latest/meta-data/', `https://www.autoscout24.de/angebote/${'a'.repeat(700)}`,
    ]) expect(as24ListingUrl(bad), String(bad)).toBeNull()
  })
})

describe('as24PhotoUrl', () => {
  it('accepts a listing photo in any size and asks for the one we store', () => {
    expect(as24PhotoUrl(photo())).toBe(photo())
    expect(as24PhotoUrl(photo().replace('1280x960.webp', '250x188.jpg'))).toBe(photo())
    expect(as24PhotoUrl(photo().replace('/1280x960.webp', ''))).toBe(photo())
  })
  it('refuses other hosts, other paths and tricks', () => {
    for (const bad of [
      '', null, 'https://evil.example/listing-images/x.jpg', photo().replace('https:', 'http:'), photo().replace('prod.pictures.autoscout24.net', 'prod.pictures.autoscout24.net.evil.example'),
      'https://prod.pictures.autoscout24.net/listing-images/../../etc/passwd', 'https://prod.pictures.autoscout24.net/other/x.jpg',
      photo().replace('https://', 'https://a@'), 'http://127.0.0.1/x.jpg', photo() + '/../../x',
    ]) expect(as24PhotoUrl(bad), String(bad)).toBeNull()
  })
})

describe('parseAs24Listing', () => {
  it('fills the car form from a listing', () => {
    const r = parseAs24Listing(page())!
    expect(r.data).toMatchObject({
      status: 'draft', make: 'BMW', model: '335', trim: '335 GT xDrive M Sport', origin: 'DE', location: 'abroad', customsPaid: false,
      regYear: 2015, regMonth: 2, modelYear: 2015, km: 244000, fuel: 'diesel', transmission: 'auto', body: 'sedan', color: 'black',
      powerHp: 313, displacementCc: 2993, seats: 5, drive: 'awd', priceEur: 12850, owners: 4, accidents: 0,
    })
    expect(r.data.options).toEqual(['007', '023', '055', '095'])
    expect(r.missing).toEqual([])
  })
  it('the result passes the same check the form and the server run', () => {
    expect(validateOwnCar(parseAs24Listing(page())!.data).ok).toBe(true)
  })
  it('turns the seller text into plain text', () => {
    expect(parseAs24Listing(page())!.data.description).toBe('<p>BMW 335d xDrive | 313 PS</p><p>T&Uuml;V neu &amp; gepflegt<br>Zweite Zeile</p>')
    expect(parseAs24Listing(page({ description: 'x'.repeat(5000) }))!.data.description).toBe(`<p>${'x'.repeat(3000)}</p>`)
    expect(parseAs24Listing(page({ description: null }))!.data.description).toBe('')
  })
  it('keeps only AutoScout24 photos, each once, up to the limit', () => {
    expect(parseAs24Listing(page())!.photos).toEqual([photo(), photo('00000000-0000-4000-8000-000000000001')])
    const many = Array.from({ length: 60 }, (_, i) => photo(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`))
    expect(parseAs24Listing(page({ images: many }))!.photos).toHaveLength(AS24_MAX_PHOTOS)
    expect(parseAs24Listing(page({ images: null }))!.photos).toEqual([])
  })
  it('names what the listing does not say, and never guesses it', () => {
    const r = parseAs24Listing(page({ prices: {}, location: { countryCode: 'ZZ' } }, {
      model: '', modelGroup: '', mileageInKmRaw: '244000', firstRegistrationDateRaw: null, fuelCategory: { raw: 'H' },
      transmissionType: null, transmissionTypeId: null, bodyType: 'Sonstige', bodyColorRaw: 'Beige', driveTrain: null, hadAccident: true, equipment: null,
    }))!
    expect(r.missing).toEqual(['model', 'regYear', 'km', 'fuel', 'transmission', 'priceEur'])
    expect(r.data).toMatchObject({ origin: 'OTHER', fuel: '', transmission: '', body: null, color: null, drive: null, accidents: null, options: [] })
  })
  it('reads fuel, gearbox and body kinds', () => {
    const one = (v: Record<string, unknown>) => parseAs24Listing(page({}, v))!.data
    expect(one({ fuelCategory: { raw: 'B' } }).fuel).toBe('gasoline')
    expect(one({ fuelCategory: { raw: '2' } }).fuel).toBe('hybrid')
    expect(one({ fuelCategory: { raw: 'E' } }).fuel).toBe('electric')
    expect(one({ transmissionTypeId: 'M', transmissionType: 'Schaltgetriebe' }).transmission).toBe('manual')
    expect(one({ transmissionTypeId: undefined, transmissionType: 'Schaltgetriebe' }).transmission).toBe('manual')
    expect(one({ bodyType: 'Kombi' }).body).toBe('wagon')
    expect(one({ bodyType: 'SUV/Geländewagen/Pickup' }).body).toBe('suv')
    expect(one({ driveTrain: 'Front' }).drive).toBe('fwd')
    expect(one({ productionYear: 2014 }).modelYear).toBe(2014)
  })
  it('reads the English site the same way', () => {
    const d = parseAs24Listing(page({}, {
      transmissionTypeId: undefined, transmissionType: 'Automatic', bodyType: 'Sedan', bodyColorRaw: 'Brown', driveTrain: 'Front Wheel Drive',
      equipment: { a: [{ id: 'Seat heating' }, { id: 'Automatic climate control, 2 zones' }, { id: 'Electronic stability control' }, { id: 'Armrest' }] },
    }))!.data
    expect(d).toMatchObject({ transmission: 'auto', body: 'sedan', color: null, drive: 'fwd', options: ['007', '023', '055'] })
    const one = (v: Record<string, unknown>) => parseAs24Listing(page({}, v))!.data
    expect(one({ transmissionTypeId: undefined, transmissionType: 'Manual' }).transmission).toBe('manual')
    expect(one({ bodyType: 'Station wagon' }).body).toBe('wagon')
    expect(one({ bodyType: 'Convertible' }).body).toBe('cabrio')
    expect(one({ driveTrain: 'Rear Wheel Drive' }).drive).toBe('rwd')
    expect(one({ driveTrain: '4WD' }).drive).toBe('awd')
  })
  it('a page without a listing gives null', () => {
    for (const html of ['', '<html></html>', '<script id="__NEXT_DATA__">not json</script>', '<script id="__NEXT_DATA__">{"props":{"pageProps":{}}}</script>',
      '<script id="__NEXT_DATA__">[]</script>', page({}, { make: '' })]) expect(parseAs24Listing(html)).toBeNull()
  })
})
