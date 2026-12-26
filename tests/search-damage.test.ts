import { describe, expect, it } from 'vitest'
import { unitBoundEur, countActive, filtersToEncar, filtersToQuery, parseFilters, filterMake } from '../shared/utils/search'
import { kindOf, panelIdOf, SAMPLE_INSPECTION, toPanelDamage } from '../shared/utils/damage'

const id = (n: number) => n

describe('design filters', () => {
  it('reads every new filter from the URL and sends the Encar names', () => {
    const f = parseFilters({ marka: 'Hyundai', modeli: 'Tucson', lloji: 'suv', ngjyra: 'white', marshi: 'manual', kmNga: '20000', vitiDeri: '2022', rendit: 'mileageAsc' })
    expect(filtersToEncar(f, id)).toMatchObject({
      manufacturer: 'Hyundai', model: 'Tucson', body: 'suv', color: 'white', transmission: 'manual',
      mileageFrom: '20000', yearTo: '2022', sort: 'mileageAsc',
    })
    expect(countActive(f)).toBe(7)
  })

  it('rejects values Encar does not accept', () => {
    const f = parseFilters({ lloji: 'compact', ngjyra: 'pink', marshi: 'cvt', modeli: '<script>' })
    expect([f.body, f.color, f.transmission, f.model]).toEqual([null, null, null, null])
  })

  it('drops a model without a make', () => {
    expect(parseFilters({ modeli: 'Tucson' }).model).toBeNull()
    expect(filtersToQuery({ model: 'Tucson' })).toEqual({})
  })

  it('round-trips through the URL', () => {
    const q = { marka: 'BMW', modeli: '5 Series', lloji: 'sedan', ngjyra: 'black', marshi: 'auto', kmNga: '10000', kmDeri: '80000' }
    expect(filtersToQuery(parseFilters(q))).toEqual(q)
  })
})

describe('price bounds', () => {
  it('sends whole Encar units inside the visitor range', () => {
    // 15,000 € = 2,238.8 units → 2,238 units = 14,994.6 € (2,239 units would be 15,001 €)
    expect(unitBoundEur(15_000, 'to')).toBe(14_994)
    expect(unitBoundEur(15_000, 'from')).toBe(15_002) // 2,239 units = 15,001.3 €
    for (const eur of [1, 999, 15_000, 33_333, 100_000]) {
      const to = unitBoundEur(eur, 'to')
      expect(Math.ceil(to / 6.7) * 6.7).toBeLessThanOrEqual(eur) // even if Encar rounds up
      const from = unitBoundEur(eur, 'from')
      expect(Math.floor(from / 6.7) * 6.7).toBeGreaterThanOrEqual(eur - 6.7)
    }
  })
})

describe('panel damage', () => {
  it('maps Korean and English panel names, with sides', () => {
    expect(panelIdOf('프론트 펜더(우)')).toBe('fenderFR')
    expect(panelIdOf('Front fender (left)')).toBe('fenderFL')
    expect(panelIdOf('Rear door (right)')).toBe('doorRR')
    expect(panelIdOf('Quarter panel (left)')).toBe('quarterRL')
    expect(panelIdOf('후드')).toBe('hood')
    // Spellings of Encar's own inspection form.
    expect(panelIdOf('프론트 휀더(좌)')).toBe('fenderFL')
    expect(panelIdOf('트렁크 리드')).toBe('trunk')
    expect(panelIdOf('쿼터 패널(우)')).toBe('quarterRR')
    expect(panelIdOf('트렁크 플로어')).toBeNull() // inner floor, not the lid
    expect(panelIdOf('Front fender')).toBeNull() // no side: not guessed
    expect(panelIdOf('Radiator support')).toBeNull() // structural, not on the outer-panel map
  })

  it('maps inspection marks', () => {
    expect(['X', '교환', 'replaced'].map(kindOf)).toEqual(['replaced', 'replaced', 'replaced'])
    expect(['W', 'A', '판금', 'welding'].map(kindOf)).toEqual(['repaired', 'repaired', 'repaired', 'repaired'])
    expect(kindOf('C')).toBeNull()
  })

  it('keeps one entry per panel, replaced wins, unknowns reported', () => {
    const { damage, unknown } = toPanelDamage([
      ...SAMPLE_INSPECTION,
      { name: 'Hood', mark: 'X' },
      { name: 'Side sill', mark: 'W' },
    ])
    expect(damage).toEqual([
      { panel: 'hood', kind: 'replaced' },
      { panel: 'fenderFR', kind: 'replaced' },
      { panel: 'doorRL', kind: 'repaired' },
    ])
    expect(unknown.map((u) => u.name)).toEqual(['Side sill'])
  })
})

describe('model names and makes for the model dropdown', () => {
  it('accepts Encar model names with brackets, and rejects anything else', () => {
    expect(parseFilters({ marka: 'BMW', modeli: '5 Series (G30)' }).model).toBe('5 Series (G30)')
    expect(parseFilters({ marka: 'Hyundai', modeli: 'Avante (CN7)' }).model).toBe('Avante (CN7)')
    expect(parseFilters({ marka: 'Kia', modeli: '<script>' }).model).toBeNull()
    expect(parseFilters({ modeli: 'EV6' }).model).toBeNull()
  })

  it('maps Encar manufacturers to the filter make', () => {
    expect(filterMake('KG Mobility (SsangYong)')).toBe('KG Mobility')
    expect(filterMake('Mercedes-Benz')).toBe('Mercedes-Benz')
    expect(filterMake('kia')).toBe('Kia')
    expect(filterMake('Kiaxyz')).toBeNull()
    expect(filterMake('Ferrari')).toBeNull()
  })
})
