import { describe, expect, it } from 'vitest'
import { RATING, ageYearsFrom, levelOf, marketKey, modelKey, ratePrice, type MarketSample } from '../shared/utils/priceRating'

const peer = (id: string, eur: number, ageYears = 4, km = 60_000): MarketSample => ({ id, eur, ageYears, km })
const peers = [peer('a', 20_000), peer('b', 20_000), peer('c', 20_000), peer('d', 20_000)]

describe('ratePrice', () => {
  it('rates the same price as similar cars as fair', () => {
    const r = ratePrice(peer('x', 20_000), peers)!
    expect(r.level).toBe(3)
    expect(r.label).toBe('Çmim i drejtë')
    expect(r.deltaPct).toBe(0)
    expect(r.expectedEur).toBe(20_000)
    expect(r.peers).toBe(4)
    expect(r.basis).toBe('engine')
    expect(ratePrice(peer('x', 20_000), peers, 'model')!.basis).toBe('model')
  })

  it('gives each level at its cut', () => {
    expect(ratePrice(peer('x', 17_000), peers)!.label).toBe('Super çmim') // -15 %
    expect(ratePrice(peer('x', 18_600), peers)!.label).toBe('Çmim i mirë') // -7 %
    expect(ratePrice(peer('x', 21_600), peers)!.level).toBe(2) // +8 %
    expect(ratePrice(peer('x', 23_000), peers)!.label).toBe('Çmim i lartë') // +15 %
    expect([levelOf(-0.12), levelOf(-0.05), levelOf(0.0499), levelOf(0.05), levelOf(0.12)]).toEqual([5, 4, 3, 2, 1])
  })

  it('expects an older car with more kilometres to cost less', () => {
    // 2 years older and 40,000 km more than the peers: the same price is no longer fair.
    const older = ratePrice(peer('x', 20_000, 6, 100_000), peers)!
    const expected = 20_000 * Math.exp(RATING.perYear * 2 + RATING.perTenThousandKm * 4)
    expect(older.expectedEur).toBe(Math.round(expected / 10) * 10)
    expect(older.level).toBe(1)
    // …and at the expected price it is fair again.
    expect(ratePrice(peer('x', expected, 6, 100_000), peers)!.level).toBe(3)
  })

  it('never compares a car with itself and needs enough peers', () => {
    expect(ratePrice(peer('a', 20_000), peers.slice(0, 3))).toBeNull() // a is one of the three
    expect(ratePrice(peer('x', 20_000), peers.slice(0, 2))).toBeNull()
    expect(ratePrice(peer('x', 20_000), [])).toBeNull()
    expect(ratePrice(peer('x', 0), peers)).toBeNull()
  })

  it('ignores peers that are too far apart in age or have no price', () => {
    const far = [peer('a', 20_000, 12), peer('b', 20_000, 12), peer('c', 20_000, 12), peer('d', 0)]
    expect(ratePrice(peer('x', 20_000, 2), far)).toBeNull()
  })

  it('gives no rating when the price is too far off to be the same kind of car', () => {
    expect(ratePrice(peer('x', 30_000), peers)).toBeNull() // +50 %
    expect(ratePrice(peer('x', 12_000), peers)).toBeNull() // -40 %
    expect(ratePrice(peer('x', 14_000), peers)!.level).toBe(5) // -30 %
  })

  it('uses the median, so one odd price does not move the result', () => {
    const r = ratePrice(peer('x', 20_000), [...peers, peer('e', 90_000)])!
    expect(r.level).toBe(3)
  })
})

describe('marketKey and ageYearsFrom', () => {
  it('groups by make, model, fuel and engine size', () => {
    const car = { make: 'BMW', model: '5 Series (G30)', fuelKind: 'diesel', displacementCc: 1995 }
    expect(marketKey(car)).toBe('bmw|5 series (g30)|diesel|1995')
    expect(marketKey({ ...car, displacementCc: 2993 })).not.toBe(marketKey(car))
    expect(marketKey({ ...car, displacementCc: null })).toBe('bmw|5 series (g30)|diesel|0')
    expect(marketKey({ ...car, model: '' })).toBe('')
  })

  it('has a wider model group that every engine group starts with', () => {
    const car = { make: 'BMW', model: '5 Series (G30)', fuelKind: 'diesel', displacementCc: 1995 }
    expect(modelKey(car)).toBe('bmw|5 series (g30)|diesel')
    expect(marketKey(car).startsWith(modelKey(car) + '|')).toBe(true)
    expect(marketKey({ ...car, displacementCc: 2993 }).startsWith(modelKey(car) + '|')).toBe(true)
    expect(modelKey({ ...car, model: '' })).toBe('')
  })

  it('reads the age from MM/YYYY', () => {
    const now = new Date(2026, 11, 20)
    expect(ageYearsFrom('12/2024', now)).toBe(2)
    expect(ageYearsFrom('06/2026', now)).toBe(0.5)
    expect(ageYearsFrom('03/2027', now)).toBe(0)
    expect(ageYearsFrom('', now)).toBeNull()
    expect(ageYearsFrom('2019', now)).toBeNull()
  })
})
