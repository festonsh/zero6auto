import { expect, it } from 'vitest'
import { MAKES } from '../shared/utils/search'
import { catalogueModels } from '../server/utils/modelCatalogue'

it('offers models for every make before the first search', () => {
  for (const make of MAKES) expect(catalogueModels(make, []).length, make).toBeGreaterThan(0)
  expect(catalogueModels('Subaru', [])).toContain('Impreza')
})

it('merges newly seen names without duplicates or leaks between makes', () => {
  const models = catalogueModels('Subaru', ['IMPREZA', 'WRX'])
  expect(models.filter(name => name.toLowerCase() === 'impreza')).toEqual(['IMPREZA'])
  expect(models).toContain('WRX')
  expect(catalogueModels('BMW', [])).not.toContain('WRX')
})
