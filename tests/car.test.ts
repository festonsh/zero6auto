import { describe, expect, it } from 'vitest'
import {
  PRICING, estimateDuty, koreaEurFromSelling, sellingPriceEur, formatYearMonth, fuelFromEn, krwToEur, krwUnitsToEur, photoAt, photoSrcset, photoUrl, toCarDetail, toCarSummary,
} from '../shared/utils/car'
import { unitBoundEur, filtersToEncar, filtersToQuery, parseFilters } from '../shared/utils/search'
import type { EncarDetail, EncarListItem } from '../shared/types/encar'

// Trimmed from a real /cars response (2026-12-20).
const ITEM: EncarListItem = {
  Id: '42919959',
  Photo: '/carpicture01/pic4291/42919959_',
  Photos: [
    { location: '/carpicture01/pic4291/42919959_003.jpg', ordering: 3 },
    { location: '/carpicture01/pic4291/42919959_027.jpg', ordering: 1 },
  ],
  Manufacturer: 'BMW',
  Year: 202110,
  FormYear: '2022',
  Mileage: 43829,
  Price: 4000,
  Trust: ['Warranty'],
  ServiceMark: ['DiagnosisP2'],
  Condition: ['Inspection', 'Record'],
  priceDrop: { previousPrice: 4100, droppedAt: '2026-11-01T00:00:00Z' },
  powerPs: 184,
  displacementCc: 1998,
  en: {
    manufacturer: 'BMW', modelGroup: '4 Series', model: '4 Series (G22)', badge: '420i M Sport Convertible',
    badgeDetail: null, title: 'BMW 4 Series (G22) 420i M Sport Convertible', fuelType: 'Gasoline', region: 'Seoul',
  },
  de: {
    manufacturer: 'BMW', modelGroup: '4er', model: '4er (G22)', badge: '420i M Sport Cabrio',
    badgeDetail: null, title: 'BMW 4er', fuelType: 'Benzin', region: 'Seoul',
  },
}

describe('fields Encar says are read wrong by default', () => {
  it('Price is in 10,000 KRW: 4339 is €29,071, not €4,339', () => {
    expect(krwUnitsToEur(4339)).toBe(29071)
  })

  it('accident costs are plain KRW', () => {
    expect(krwToEur(19_886_649)).toBe(13324)
  })

  it('Year is YYYYMM', () => {
    expect(formatYearMonth(201902)).toBe('02/2019')
    expect(formatYearMonth(2019)).toBe('')
    expect(formatYearMonth(201913)).toBe('2019')
  })

  it('Photo is relative; the bare prefix needs 001.jpg', () => {
    expect(photoUrl('/carpicture04/pic4284/42845109_')).toBe('https://ci.encar.com/carpicture04/pic4284/42845109_001.jpg')
    expect(photoUrl('/x/1_027.jpg')).toBe('https://ci.encar.com/x/1_027.jpg')
    expect(photoUrl(null)).toBeNull()
  })

  it('labels come from the en block, not the Korean fields', () => {
    const car = toCarSummary(ITEM)
    expect(car.title).toBe('BMW 4 Series (G22) 420i M Sport Convertible')
    expect(car.fuel).toBe('Benzinë')
  })
})

describe('toCarSummary', () => {
  const car = toCarSummary(ITEM)

  it('uses the photo with the lowest ordering, not Photo + 001', () => {
    expect(car.image).toBe('https://ci.encar.com/carpicture01/pic4291/42919959_027.jpg')
  })

  it('shows the Korean price as is while PRICING adds nothing', () => {
    expect(PRICING.transportEur + PRICING.marginEur + PRICING.marginRate).toBe(0)
    expect(car.priceEur).toBe(car.koreaEur)
  })

  it('builds the price from PRICING and estimates duty from it', () => {
    expect(car.koreaEur).toBe(26_800)
    expect(car.priceEur).toBe(Math.round(26_800 * (1 + PRICING.marginRate) + PRICING.marginEur + PRICING.transportEur))
    expect(car.duty).toEqual(estimateDuty(car.priceEur, 'petrol'))
  })

  it('reports a price drop in EUR only when the price really dropped', () => {
    expect(car.priceDropEur).toBe(670)
    expect(toCarSummary({ ...ITEM, priceDrop: { previousPrice: 3900, droppedAt: '' } }).priceDropEur).toBeNull()
  })

  it('maps known badges and ignores unknown ones', () => {
    expect(car.badges).toEqual(['Me garancion', 'E diagnostikuar', 'Me inspektim', 'Me histori'])
  })
})

describe('estimateDuty', () => {
  it('matches the calculator in the design (€20,000 petrol)', () => {
    const d = estimateDuty(20_000 + 950, 'petrol')
    expect(d.customs).toBe(2095)
    expect(d.vat).toBe(Math.round((20_950 + 2095 + 1000) * 0.18))
  })

  it('electric cars pay no excise', () => {
    expect(estimateDuty(10_000, 'electric').excise).toBe(0)
  })
})

describe('fuelFromEn', () => {
  it.each([
    ['Gasoline', 'Benzinë'], ['Diesel', 'Naftë'], ['Electric', 'Elektrike'],
    ['Gasoline Hybrid', 'Hibrid'], ['Gasoline+Electric', 'Hibrid'], ['LPG', 'Gaz (LPG)'], ['', '–'],
  ])('%s → %s', (en, sq) => expect(fuelFromEn(en).label).toBe(sq))
})

describe('toCarDetail', () => {
  it('handles a detail without history, options or details', () => {
    const d = toCarDetail({ ...ITEM } as EncarDetail)
    expect(d.history).toBeNull()
    expect(d.options).toEqual([])
    expect(d.photos[0]).toContain('_027.jpg')
  })
})

describe('search filters', () => {
  it('rejects values that are not whole numbers in range or not in the list', () => {
    const f = parseFilters({ marka: 'Dacia', vitiNga: '12abc', kmDeri: '-5', cmimiDeri: '1e9', faqja: '0', rendit: 'x' })
    expect(f).toMatchObject({ make: null, yearFrom: null, kmTo: null, priceTo: null, page: 1, sort: 'newest' })
  })

  it('round-trips through the URL and drops defaults', () => {
    const f = parseFilters({ marka: 'BMW', vitiNga: '2020', rendit: 'priceAsc', faqja: '2' })
    expect(filtersToQuery(f)).toEqual({ marka: 'BMW', vitiNga: '2020', rendit: 'priceAsc', faqja: '2' })
    expect(filtersToQuery(parseFilters({}))).toEqual({})
  })

  it('sends a 0-based page and turns the selling price back into the Korean price', () => {
    const q = filtersToEncar(parseFilters({ cmimiDeri: '20000', faqja: '3' }), koreaEurFromSelling)
    expect(q).toMatchObject({ priceTo: String(unitBoundEur(koreaEurFromSelling(20000), 'to')), page: '2', count: '24' })
  })

  it('selling price and its inverse agree', () => {
    for (const eur of [0, 5000, 29071, 120000]) {
      expect(Math.abs(koreaEurFromSelling(sellingPriceEur(eur)) - eur)).toBeLessThanOrEqual(1)
    }
  })
})

describe('photoAt / photoSrcset', () => {
  const url = 'https://ci.encar.com/carpicture09/pic4319/43196886_001.jpg'
  it('asks the Encar CDN for a centre crop at the given size', () => {
    expect(photoAt(url, 640, 400)).toBe(`${url}?impolicy=heightRate&rh=400&cw=640&ch=400&cg=Center`)
    expect(photoAt(`${url}?old=1`, 320, 200)).toBe(`${url}?impolicy=heightRate&rh=200&cw=320&ch=200&cg=Center`)
  })
  it('leaves other hosts alone', () => {
    expect(photoAt('https://example.com/a.jpg', 640, 400)).toBe('https://example.com/a.jpg')
  })
  it('builds a srcset at the given ratio', () => {
    expect(photoSrcset(url, [480, 640])).toBe(`${photoAt(url, 480, 300)} 480w, ${photoAt(url, 640, 400)} 640w`)
    expect(photoSrcset(url, [320], 4 / 3)).toBe(`${photoAt(url, 320, 240)} 320w`)
  })
})
