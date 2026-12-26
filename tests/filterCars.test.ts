import { describe, expect, it } from 'vitest'
import { filterCars, needsLiveSearch, parseFilters } from '../shared/utils/search'

const car = (id: string, make: string, model: string, fuelKind: string, priceEur: number, firstReg: string, km: number) =>
  ({ id, make, model, fuelKind, priceEur, firstReg, km })
const CARS = [
  car('1', 'BMW', 'X5', 'diesel', 30000, '03/2021', 50000),
  car('2', 'BMW', '3 Series', 'petrol', 20000, '11/2019', 80000),
  car('3', 'Audi', 'A6', 'diesel', 25000, '06/2022', 20000),
  car('4', 'Kia', 'EV6', 'electric', 40000, '01/2023', 10000),
]
const ids = (q: Record<string, string>) => filterCars(CARS, parseFilters(q)).map((c) => c.id)

describe('filterCars', () => {
  it('no filters keeps every car in the given order', () => expect(ids({})).toEqual(['1', '2', '3', '4']))
  it('make in any case, and model', () => {
    expect(ids({ marka: 'bmw' })).toEqual(['1', '2'])
    expect(ids({ marka: 'BMW', modeli: 'x5' })).toEqual(['1'])
  })
  it('fuel maps gasoline to petrol', () => {
    expect(ids({ karburanti: 'gasoline' })).toEqual(['2'])
    expect(ids({ karburanti: 'electric' })).toEqual(['4'])
  })
  it('price, year and km bounds are inclusive', () => {
    expect(ids({ cmimiNga: '25000', cmimiDeri: '30000' })).toEqual(['1', '3'])
    expect(ids({ vitiNga: '2022' })).toEqual(['3', '4'])
    expect(ids({ kmDeri: '20000' })).toEqual(['3', '4'])
  })
  it('sorts', () => {
    expect(ids({ rendit: 'priceAsc' })).toEqual(['2', '3', '1', '4'])
    expect(ids({ rendit: 'mileageAsc' })).toEqual(['4', '3', '1', '2'])
  })
  it('nothing matches → empty', () => expect(ids({ marka: 'Volvo' })).toEqual([]))
  it('body, colour and transmission need a live search', () => {
    expect(needsLiveSearch(parseFilters({ marka: 'BMW' }))).toBe(false)
    expect(needsLiveSearch(parseFilters({ lloji: 'suv' }))).toBe(true)
  })
})
