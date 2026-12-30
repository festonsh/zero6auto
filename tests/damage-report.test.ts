import { describe, expect, it } from 'vitest'
import type { EncarDamageReport } from '../shared/types/encar'
import { formatDay, REPORT_PARTS, toDamageReport } from '../shared/utils/damage'

const part = (code: string, findings: string[] = [], group = 'outer') => ({ code, nameEn: code, group, findings })
/** The 37 parts of the form, all unmarked except the ones given. */
const parts = (marked: Record<string, string[]>) => Object.keys(REPORT_PARTS)
  .map((code) => part(code, marked[code] ?? [], REPORT_PARTS[code]!.structural ? 'frame' : 'outer'))

/** Shortened real answer for car 42644881 (2026-12-30). */
const REAL = {
  Id: '42644881',
  accidents: [
    { date: '2022-04-09', damagedVehicle: 'own', paidBy: 'own_insurance', amount: 1421680, parts: 1038070, labor: 78300, painting: 305310, insurancePaid: 1248000 },
    { date: '2020-12-15', damagedVehicle: 'other', paidBy: 'own_insurance', amount: 594860, parts: 228320, labor: 86310, painting: 280230, insurancePaid: 776830 },
  ],
  noOwnDamageCover: [],
  inspection: {
    date: '2026-09-01', mileage: 83792, accident: false, simpleRepair: true, waterDamage: false,
    parts: parts({ P011: ['replaced'], P021: ['replaced'], P022: ['replaced'], P031: ['replaced'], P051: ['replaced'] }),
    structuralDamage: false, corrosion: { found: false, parts: [] }, repainting: { found: false },
  },
  complete: true,
} as unknown as EncarDamageReport

describe('damage report', () => {
  it('knows all 37 parts of the form, 11 of them on the drawing', () => {
    expect(Object.keys(REPORT_PARTS)).toHaveLength(37)
    const drawn = Object.values(REPORT_PARTS).filter((p) => p.panel).map((p) => p.panel)
    expect(drawn).toHaveLength(11)
    expect(new Set(drawn).size).toBe(11)
    expect(Object.values(REPORT_PARTS).filter((p) => p.structural)).toHaveLength(23)
  })

  it('maps the real answer: claims in EUR, marked parts with their place on the drawing', () => {
    const r = toDamageReport(REAL)
    expect(r.claims).toEqual([
      { date: '2022-04-09', on: 'own', totalEur: 953, split: true, partsEur: 696, laborEur: 52, paintEur: 205 },
      { date: '2020-12-15', on: 'other', totalEur: 399, split: true, partsEur: 153, laborEur: 58, paintEur: 188 },
    ])
    expect(r.inspection?.checked).toBe(37)
    expect(r.inspection?.parts?.map((p) => [p.code, p.panel, p.kind])).toEqual([
      ['P011', 'hood', 'replaced'], ['P021', 'fenderFL', 'replaced'], ['P022', 'fenderFR', 'replaced'],
      ['P031', 'doorFL', 'replaced'], ['P051', null, 'replaced'],
    ])
    expect(r.inspection).toMatchObject({ date: '2026-09-01', km: 83792, structuralDamage: false, repainted: false, corrosion: false, simpleRepair: true })
  })

  it('keeps "not known" apart from "nothing found"', () => {
    const none = toDamageReport({ ...REAL, accidents: null, noOwnDamageCover: null, inspection: null })
    expect(none).toEqual({ claims: null, coverGaps: [], inspection: null })
    const empty = toDamageReport({ ...REAL, accidents: [] })
    expect(empty.claims).toEqual([])
    // A report that is only a scanned picture: nothing per part, and the whole-car answers unknown.
    const scan = toDamageReport({ ...REAL, inspection: { ...REAL.inspection!, parts: null, structuralDamage: null, corrosion: null, repainting: null } })
    expect(scan.inspection).toMatchObject({ parts: null, checked: 0, structuralDamage: null, corrosion: null, repainted: null })
    // No part marked is an empty list, not null.
    expect(toDamageReport({ ...REAL, inspection: { ...REAL.inspection!, parts: parts({}) as any } }).inspection?.parts).toEqual([])
  })

  it('never shows an unsettled claim as €0, and says when there is no cost split', () => {
    const r = toDamageReport({
      ...REAL,
      accidents: [
        { date: '2025-01-02', damagedVehicle: 'own', paidBy: 'own_insurance', amount: null, parts: 0, labor: 0, painting: 0, insurancePaid: 0 },
        { date: null, damagedVehicle: null, paidBy: null, amount: 2000000, parts: 0, labor: 0, painting: 0, insurancePaid: 2000000 },
      ],
      noOwnDamageCover: [{ from: '2019-03', to: '2019-08' }, { from: 'x', to: 'y' }],
    })
    expect(r.claims![0]).toMatchObject({ totalEur: null, split: false })
    expect(r.claims![1]).toMatchObject({ date: null, on: null, totalEur: 1340, split: false })
    expect(r.coverGaps).toEqual([{ from: '2019-03', to: '2019-08' }])
  })

  it('ranks the findings of a part and names structural parts', () => {
    const r = toDamageReport({
      ...REAL,
      inspection: {
        ...REAL.inspection!,
        parts: parts({ P061: ['repaired', 'corrosion'], P071: ['scratch', 'dent'], P121: ['repaired', 'replaced'], P081: ['something-new'] }) as any,
      },
    })
    const by = Object.fromEntries(r.inspection!.parts!.map((p) => [p.code, p]))
    expect(by.P061).toMatchObject({ panel: 'quarterRL', kind: 'repaired', findings: ['Riparuar (llamarinë ose saldim)', 'Korrozion'] })
    expect(by.P071).toMatchObject({ kind: 'marked', findings: ['Gërvishtje', 'Gropëz'] })
    expect(by.P121).toMatchObject({ panel: null, structural: true, kind: 'replaced' })
    expect(by.P081).toMatchObject({ panel: null, structural: false, kind: 'marked', findings: ['Shënim tjetër'] })
  })

  it('survives a part code it has never seen and broken input', () => {
    const r = toDamageReport({ ...REAL, inspection: { ...REAL.inspection!, parts: [part('P999', ['replaced'], 'frame'), { code: 5 }, null] as any } })
    expect(r.inspection!.parts).toEqual([{ code: 'P999', label: 'P999', panel: null, structural: true, kind: 'replaced', findings: ['Ndërruar'] }])
    expect(toDamageReport({} as any)).toEqual({ claims: null, coverGaps: [], inspection: null })
  })

  it('formats days and months', () => {
    expect(formatDay('2022-04-09')).toBe('09.04.2022')
    expect(formatDay('2019-03')).toBe('03/2019')
    expect(formatDay('soon')).toBe('soon')
  })
})
