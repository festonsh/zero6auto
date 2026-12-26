import { describe, expect, it } from 'vitest'
import { groupOptions, toCarOption, equipmentOf, KEY_OPTIONS } from '../shared/utils/options'

describe('car options', () => {
  it('known codes get an Albanian label, a group and standout icons', () => {
    expect(toCarOption('001', 'Anti-lock brakes (ABS)')).toEqual({ code: '001', label: 'Frena ABS', group: 'safety', icon: null })
    expect(toCarOption('010', 'Sunroof')).toMatchObject({ group: 'exterior', icon: 'sun' })
  })

  it('unknown codes keep the English name and are grouped by keywords', () => {
    expect(toCarOption('999', 'Around view monitor (360)')).toMatchObject({ label: 'Around view monitor (360)', group: 'assist', icon: null })
    expect(toCarOption('998', 'Something new')).toMatchObject({ group: 'comfort' })
  })

  it('groups in a fixed order and drops empty groups', () => {
    const g = groupOptions([toCarOption('005', ''), toCarOption('001', '')])
    expect(g.map((x) => x.id)).toEqual(['safety', 'media'])
  })
})

describe('equipment tiles', () => {
  const opt = (code: string) => toCarOption(code, 'x')
  it('marks a tile on when any of its codes is listed, and keeps every tile in order', () => {
    const e = equipmentOf([opt('022'), opt('058'), opt('074')])
    const all = e.groups.flatMap((g) => g.items)
    expect(all).toHaveLength(KEY_OPTIONS.length)
    expect(all.find((i) => i.id === 'heated')!.on).toBe(true)
    expect(all.find((i) => i.id === 'camera')!.on).toBe(true)
    expect(all.find((i) => i.id === 'sunroof')!.on).toBe(false)
    expect(e.on).toBe(2)
  })
  it('lists options without a tile under others, never twice', () => {
    const e = equipmentOf([opt('022'), opt('074'), opt('001')])
    expect(e.others.map((o) => o.code)).toEqual(['074', '001'])
  })
  it('no code belongs to two tiles', () => {
    const codes = KEY_OPTIONS.flatMap((k) => k.codes)
    expect(new Set(codes).size).toBe(codes.length)
  })
})
