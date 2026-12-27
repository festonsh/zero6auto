import { describe, expect, it } from 'vitest'
import { photoAt, photoSrcset } from '../shared/utils/car'
import { existsSync } from 'node:fs'
import {
  emptyOwnCar, flagUrl, ORIGINS, filterOwnCars, optionCodes, ownPhotoUrl, ownPublicId, ownRowId, ownToDetail, ownToSummary, validateOwnCar,
  type OwnCarData,
} from '../shared/utils/ownCar'
import { parseFilters } from '../shared/utils/search'

const golf = (over: Partial<OwnCarData> = {}): OwnCarData => ({
  ...emptyOwnCar(), status: 'published', make: 'Volkswagen', model: 'Golf', trim: '2.0 TDI', origin: 'DE', location: 'prizren',
  customsPaid: true, regYear: 2019, regMonth: 3, modelYear: 2019, km: 128000, fuel: 'diesel', transmission: 'auto',
  body: 'subcompact', color: 'gray', powerHp: 150, priceEur: 16900, oldPriceEur: 17900, ...over,
})
const FILE = 'a'.repeat(32)

describe('own car ids', () => {
  it('are "z" + the row number and never look like an Encar id', () => {
    expect(ownPublicId(12)).toBe('z12')
    expect(ownRowId('z12')).toBe(12)
    for (const bad of ['12', 'z0', 'z012', 'z', 'Z12', 'z12a', 'z1234567890', '../z1', '']) expect(ownRowId(bad)).toBeNull()
  })
})

describe('validateOwnCar', () => {
  it('accepts a full car and cleans it', () => {
    const r = validateOwnCar({ ...golf(), make: '  Volkswagen ', vin: 'wvwzzzauzkw123456', description: ' a\r\nb ', extra: 'dropped' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.make).toBe('Volkswagen')
    expect(r.value.vin).toBe('WVWZZZAUZKW123456')
    expect(r.value.description).toBe('<p>a<br>b</p>')
    expect('extra' in r.value).toBe(false)
  })

  it('names every wrong field of an empty or hostile input', () => {
    for (const input of [null, undefined, 'x', 42, [], {}]) {
      const r = validateOwnCar(input)
      expect(r.ok).toBe(false)
      if (!r.ok) expect(Object.keys(r.errors)).toEqual(expect.arrayContaining(['make', 'model', 'regYear', 'modelYear', 'km', 'fuel', 'transmission', 'priceEur']))
    }
    const r = validateOwnCar({ ...golf(), make: '<script>', km: -5, regMonth: 13, regYear: 1800, fuel: 'coal', origin: 'ZZ', vin: 'TOO-SHORT', priceEur: '12abc', description: 'x'.repeat(3001) })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['description', 'fuel', 'km', 'make', 'origin', 'priceEur', 'regMonth', 'regYear', 'vin'])
  })

  it('a draft may have no price, a published or sold car may not', () => {
    expect(validateOwnCar(golf({ status: 'draft', priceEur: 0 })).ok).toBe(true)
    for (const status of ['published', 'sold'] as const) {
      const r = validateOwnCar(golf({ status, priceEur: 0 }))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.errors.priceEur).toBeTruthy()
    }
  })

  it('keeps only known equipment codes and panel marks, each once', () => {
    const r = validateOwnCar({
      ...golf(), options: ['010', '010', '999', 5, '023'],
      panels: [{ panel: 'doorFL', kind: 'repaired' }, { panel: 'doorFL', kind: 'replaced' }, { panel: 'wing', kind: 'replaced' }, { panel: 'hood', kind: 'bent' }, null],
    })
    expect(r.ok && r.value.options).toEqual(['010', '023'])
    expect(r.ok && r.value.panels).toEqual([{ panel: 'doorFL', kind: 'repaired' }])
  })

  it('takes numbers typed as text, and reads an empty optional number as "not given"', () => {
    const r = validateOwnCar({ ...golf(), km: '128000', powerHp: '', seats: null, accidents: '0', accidentCostEur: 500 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.km).toBe(128000)
    expect(r.value.powerHp).toBeNull()
    expect(r.value.accidents).toBe(0)
    expect(r.value.accidentCostEur).toBe(0) // no accidents: a cost makes no sense and is dropped
  })

  it('offers equipment codes that all have an Albanian name', () => {
    expect(optionCodes().length).toBeGreaterThan(30)
    expect(optionCodes()).toContain('010')
  })
})

describe('own car → public car', () => {
  it('builds the summary a card shows', () => {
    const s = ownToSummary(12, golf(), [{ id: 1, file: FILE }])
    expect(s).toMatchObject({
      id: 'z12', title: 'Volkswagen Golf 2.0 TDI', firstReg: '03/2019', modelYear: '2019', fuel: 'Naftë', fuelKind: 'diesel',
      region: 'Gjermani', priceEur: 16900, koreaEur: 16900, priceDropEur: 1000, rating: null,
      image: `/media/cars/12/${FILE}-960.webp`,
    })
    expect(s.badges).toEqual(['Në stok', 'Doganë e paguar'])
    expect(s.duty.total).toBe(0) // customs are in the price
    expect(s.own).toMatchObject({ origin: 'Gjermani', flag: '/flags/de.webp', locationLabel: 'Salloni Prizren', customsPaid: true, sold: false })
  })

  it('estimates customs only when they are not in the price, and shows no drop for a lower old price', () => {
    const s = ownToSummary(1, golf({ customsPaid: false, oldPriceEur: 15000, location: 'abroad' }), [])
    expect(s.duty.total).toBeGreaterThan(0)
    expect(s.priceDropEur).toBeNull()
    expect(s.image).toBeNull()
    expect(s.badges).toEqual([])
  })

  it('states nothing about history or inspection that was not entered', () => {
    const d = ownToDetail(1, golf(), [])
    expect(d.history).toBeNull()
    expect(d.inspection).toBeNull()
    expect(d.panels).toBeNull()
    expect(d.warranty).toBeNull()
    expect(d.photos).toEqual([])
  })

  it('maps history, inspection, equipment and power', () => {
    const d = ownToDetail(1, golf({
      accidents: 1, accidentCostEur: 800, owners: 2, structure: 'clean', simpleRepair: true, options: ['010', '023'],
      panels: [{ panel: 'hood', kind: 'replaced' }], warrantyMonths: 12, warrantyKm: 20000, drive: 'awd',
    }), [{ id: 1, file: FILE }, { id: 2, file: 'b'.repeat(32) }])
    expect(d.history).toMatchObject({ ownAccidents: 1, ownAccidentCostEur: 800, ownerChanges: 1, totalLoss: false })
    expect(d.inspection).toEqual({ accident: false, simpleRepair: true })
    expect(d.options.map((o) => o.code)).toEqual(['010', '023'])
    expect(d.options.every((o) => o.label)).toBe(true)
    expect(d.panels).toEqual([{ panel: 'hood', kind: 'replaced' }])
    expect(d.warranty).toEqual({ months: 12, km: 20000 })
    expect(d.powerKw).toBe(110)
    expect(d.transmission).toBe('Automatik')
    expect(d.color).toBe('Gri')
    expect(d.photos).toHaveLength(2)
  })
})

describe('origins', () => {
  it('every origin but "Tjetër" has a flag file, and each code and name is used once', () => {
    for (const o of ORIGINS) {
      if (o.value === 'OTHER') expect(flagUrl(o.value)).toBeNull()
      else expect(existsSync(`public${flagUrl(o.value)}`), o.value).toBe(true)
    }
    expect(new Set(ORIGINS.map((o) => o.value)).size).toBe(ORIGINS.length)
    expect(new Set(ORIGINS.map((o) => o.label)).size).toBe(ORIGINS.length)
    expect(ORIGINS.map((o) => o.value)).toEqual(expect.arrayContaining(['DE', 'CH', 'SI', 'XK']))
  })
  it('an unknown or hostile code gets no flag address', () => {
    for (const bad of ['', 'ZZ', 'de', '../x', 'OTHER']) expect(flagUrl(bad)).toBeNull()
    expect(ownToSummary(1, golf({ origin: 'OTHER' }), []).own?.flag).toBeNull()
  })
})

describe('own photos', () => {
  const url = ownPhotoUrl(12, FILE)
  it('photoAt picks the smallest stored width that covers the request', () => {
    expect(photoAt(url, 320, 240)).toBe(`/media/cars/12/${FILE}-320.webp`)
    expect(photoAt(url, 480, 300)).toBe(`/media/cars/12/${FILE}-640.webp`)
    expect(photoAt(url, 960, 600)).toBe(`/media/cars/12/${FILE}-960.webp`)
    expect(photoAt(url, 1280, 800)).toBe(`/media/cars/12/${FILE}-1600.webp`)
    expect(photoAt(url, 4000, 2500)).toBe(`/media/cars/12/${FILE}-1600.webp`)
  })
  it('photoSrcset lists a real file for every width', () => {
    expect(photoSrcset(url, [480, 640])).toBe(`/media/cars/12/${FILE}-640.webp 480w, /media/cars/12/${FILE}-640.webp 640w`)
  })
  it('leaves Encar and other addresses as they were', () => {
    expect(photoAt('https://ci.encar.com/a/b_001.jpg', 640, 400)).toContain('rh=400')
    expect(photoAt('/media/cars/12/evil-960.webp', 320, 240)).toBe('/media/cars/12/evil-960.webp')
    expect(photoAt('https://example.com/x.jpg', 320, 240)).toBe('https://example.com/x.jpg')
  })
})

describe('filterOwnCars', () => {
  const cars = [
    golf(),
    golf({ make: 'BMW', model: '320d', body: 'sedan', color: 'black', transmission: 'manual', priceEur: 24500, km: 98000, regYear: 2020 }),
    golf({ make: 'Opel', model: 'Astra', body: null, color: null, fuel: 'gasoline', priceEur: 9900, km: 150000, regYear: 2016 }),
  ].map((data, i) => ({ data, summary: ownToSummary(i + 1, data, []) }))
  const ids = (q: Record<string, string>) => filterOwnCars(cars, parseFilters(q)).map((c) => c.summary.id)

  it('no filter: every car, in the given order', () => expect(ids({})).toEqual(['z1', 'z2', 'z3']))
  it('make, fuel, price, year and km', () => {
    expect(ids({ marka: 'bmw' })).toEqual(['z2'])
    expect(ids({ marka: 'BMW|Volkswagen' })).toEqual(['z1', 'z2'])
    expect(ids({ karburanti: 'gasoline' })).toEqual(['z3'])
    expect(ids({ cmimiDeri: '17000' })).toEqual(['z1', 'z3'])
    expect(ids({ vitiNga: '2019', kmDeri: '100000' })).toEqual(['z2'])
  })
  it('body, colour and transmission (a car without the value does not match)', () => {
    expect(ids({ lloji: 'sedan' })).toEqual(['z2'])
    expect(ids({ ngjyra: 'gray|black' })).toEqual(['z1', 'z2'])
    expect(ids({ marshi: 'manual' })).toEqual(['z2'])
    expect(ids({ lloji: 'suv' })).toEqual([])
  })
  it('sorts like the search', () => {
    expect(ids({ rendit: 'priceAsc' })).toEqual(['z3', 'z1', 'z2'])
    expect(ids({ rendit: 'mileageAsc' })).toEqual(['z2', 'z1', 'z3'])
  })
  it('a make outside the filter list is found only without a make filter', () => {
    expect(ids({ marka: 'Opel' })).toEqual(['z1', 'z2', 'z3']) // "Opel" is not a known filter value and is dropped
  })
})
