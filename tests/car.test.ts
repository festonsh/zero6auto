import { describe, expect, it } from 'vitest'
import {
  PRICING, currentPricing, parsePricing, setPricing, estimateDuty, koreaEurFromSelling, sellingPriceEur, withCurrentPrice, formatYearMonth, fuelFromEn, krwToEur, krwUnitsToEur, photoAt, photoSrcset, photoUrl, toCarDetail, toCarSummary,
} from '../shared/utils/car'
import { unitBoundEur, filtersToEncar, filtersToQuery, parseFilters, needsLiveSearch, filterCars } from '../shared/utils/search'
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

  it('adds 20 % to the Korean price; transport is not in the price but in the customs estimate', () => {
    expect(sellingPriceEur(1000)).toBe(1200)
    expect(koreaEurFromSelling(1200)).toBe(1000)
    expect(car.priceEur).toBe(Math.round(car.koreaEur * 1.2))
    expect(car.duty).toEqual(estimateDuty(car.priceEur + 350, 'petrol'))
  })

  it('the dealer can change the formula, and the default comes back', () => {
    setPricing({ marginPct: 10, transportEur: 500, rules: [] })
    expect(sellingPriceEur(1000)).toBe(1100)
    expect(koreaEurFromSelling(1100)).toBe(1000)
    expect(currentPricing()).toEqual({ marginPct: 10, transportEur: 500, rules: [] })
    expect(withCurrentPrice(car).priceEur).toBe(Math.round(car.koreaEur * 1.1))
    expect(withCurrentPrice(car).duty).toEqual(estimateDuty(Math.round(car.koreaEur * 1.1) + 500, 'petrol'))
    setPricing(null)
    expect(currentPricing()).toEqual({ marginPct: 20, transportEur: 350, rules: [] })
    expect(sellingPriceEur(1000)).toBe(1200)
  })

  it('checks the numbers typed in the panel', () => {
    expect(parsePricing({ marginPct: '12,5', transportEur: '400' })).toEqual({ marginPct: 12.5, transportEur: 400, rules: [] })
    expect(parsePricing({ marginPct: 0, transportEur: 0 })).toEqual({ marginPct: 0, transportEur: 0, rules: [] })
    expect(parsePricing({ marginPct: 100, transportEur: 20000 })).toEqual({ marginPct: 100, transportEur: 20000, rules: [] })
    for (const bad of [null, 'x', {}, { marginPct: 20 }, { marginPct: -1, transportEur: 350 }, { marginPct: 101, transportEur: 350 }, { marginPct: '', transportEur: 350 },
      { marginPct: '20%', transportEur: 350 }, { marginPct: 20, transportEur: 350.5 }, { marginPct: 20, transportEur: -5 }, { marginPct: 20, transportEur: 20001 },
      { marginPct: NaN, transportEur: 350 }, { marginPct: Infinity, transportEur: 350 }, { marginPct: '1e2', transportEur: 350 }, { marginPct: [20], transportEur: 350 }]) {
      expect(parsePricing(bad), JSON.stringify(bad)).toBeNull()
    }
  })

  it('reprices a copy stored under an older formula, and leaves own cars alone', () => {
    const old = { ...car, priceEur: car.koreaEur, duty: estimateDuty(car.koreaEur, 'petrol') }
    expect(withCurrentPrice(old)).toEqual(car)
    expect(withCurrentPrice(car)).toBe(car)
    const own = { ...old, own: { origin: 'Gjermani', flag: null, location: 'abroad', locationLabel: '', customsPaid: false, description: '', sold: false } } as typeof car
    expect(withCurrentPrice(own)).toBe(own)
  })

  it('uses the percentage of the model, then of the make, then the default', () => {
    const base = { marginPct: 20, transportEur: 350 }
    setPricing(parsePricing({ ...base, rules: [
      { make: 'BMW', model: '', marginPct: 15 },
      { make: 'bmw', model: 'X6 (G06)', marginPct: '12,5' },
      { make: 'KG Mobility', model: '', marginPct: 0 },
    ] }))
    expect(sellingPriceEur(1000, 'BMW', 'X6 (G06)')).toBe(1125)
    expect(sellingPriceEur(1000, 'BMW', '3 Series (G20)')).toBe(1150)
    expect(sellingPriceEur(1000, 'KG Mobility (SsangYong)', 'Rexton Sports')).toBe(1000)
    expect(sellingPriceEur(1000, 'Audi', 'A4')).toBe(1200)
    expect(sellingPriceEur(1000)).toBe(1200)
    expect(koreaEurFromSelling(1150, 'BMW')).toBe(1000)
    expect(koreaEurFromSelling(1125, 'BMW', 'x6 (g06)')).toBe(1000)
    expect(koreaEurFromSelling(1200)).toBe(1000)
    expect(withCurrentPrice({ ...toCarSummary(ITEM), make: 'BMW', model: 'X5 (G05)' }).priceEur).toBe(Math.round(26_800 * 1.15))
    expect(currentPricing().rules).toHaveLength(3)
    setPricing(null)
    expect(sellingPriceEur(1000, 'BMW', 'X6 (G06)')).toBe(1200)
  })

  it('refuses rules without a make, out of range, or given twice', () => {
    const base = { marginPct: 20, transportEur: 350 }
    expect(parsePricing(base)).toEqual({ ...base, rules: [] })
    for (const rules of [
      'x', [{ make: '', model: '', marginPct: 10 }], [{ make: 'BMW', model: '', marginPct: 101 }], [{ make: 'BMW', model: '', marginPct: 'abc' }],
      [{ make: 'BMW', model: '', marginPct: 10 }, { make: ' bmw ', model: '', marginPct: 12 }], [null],
      Array.from({ length: 301 }, (_, n) => ({ make: 'BMW', model: `m${n}`, marginPct: 10 })),
    ]) expect(parsePricing({ ...base, rules }), JSON.stringify(rules).slice(0, 80)).toBeNull()
  })

  it('builds the price from PRICING and estimates duty from it', () => {
    expect(car.koreaEur).toBe(26_800)
    expect(car.priceEur).toBe(Math.round(26_800 * (1 + PRICING.marginRate) + PRICING.marginEur))
    expect(car.duty).toEqual(estimateDuty(car.priceEur + PRICING.transportEur, 'petrol'))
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

describe('seats, gas and the source filter', () => {
  it('reads only listed seat counts and sources', () => {
    expect(parseFilters({ ulese: '7', burimi: 'own' })).toMatchObject({ seats: '7', source: 'own' })
    expect(parseFilters({ ulese: '6', burimi: 'x' })).toMatchObject({ seats: null, source: null })
    expect(filtersToQuery(parseFilters({ ulese: '7', burimi: 'korea' }))).toEqual({ ulese: '7', burimi: 'korea' })
  })
  it('sends seats and gas to Encar, never the source', () => {
    const q = filtersToEncar(parseFilters({ ulese: '7', karburanti: 'lpg', burimi: 'korea' }), (e) => e)
    expect(q).toMatchObject({ seats: '7', fuel: 'lpg' })
    expect(Object.keys(q)).not.toContain('burimi')
    expect(Object.keys(q)).not.toContain('source')
  })
  it('a seat filter cannot be answered from kept cars', () => {
    expect(needsLiveSearch(parseFilters({ ulese: '5' }))).toBe(true)
    expect(needsLiveSearch(parseFilters({ karburanti: 'lpg' }))).toBe(false)
  })
  it('gas matches gas cars only, not hydrogen', () => {
    const car = (fuel: string, fuelKind: string) => ({ make: 'Kia', model: 'K5', fuel, fuelKind, priceEur: 10_000, firstReg: '03/2021', km: 50_000 })
    const found = filterCars([car('Gaz (LPG)', 'other'), car('Hidrogjen', 'other'), car('Benzinë', 'petrol')], parseFilters({ karburanti: 'lpg' }))
    expect(found.map((c) => c.fuel)).toEqual(['Gaz (LPG)'])
  })
})
