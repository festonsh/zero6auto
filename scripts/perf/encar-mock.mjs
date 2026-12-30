/**
 * Fake Encar API for performance measurements, so they cost no Encar quota.
 * Serves one real car (car.json, an Encar /car answer from 2026-12-20) as 24 listings.
 * Usage: node scripts/perf/encar-mock.mjs [scripts/perf/car.json]  → http://localhost:3199/api
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
const car = JSON.parse(readFileSync(process.argv[2] ?? new URL('./car.json', import.meta.url), 'utf8'))
const list = Array.from({ length: 24 }, (_, i) => ({ ...car, Id: String(43196886 + i), Price: car.Price + i * 37 }))
createServer((req, res) => {
  const u = new URL(req.url, 'http://x')
  res.setHeader('content-type', 'application/json')
  setTimeout(() => {
    if (u.pathname.endsWith('/cars')) return res.end(JSON.stringify({ total: 130563, results: list }))
    if (u.pathname.endsWith('/count')) return res.end(JSON.stringify({ total: 208947 }))
    // The damage report of the same call: one replaced fender and one claim, enough to draw the section.
    if (u.pathname.endsWith('/car') && u.searchParams.get('damage') === '1') {
      return res.end(JSON.stringify({
        Id: u.searchParams.get('id'), complete: true, noOwnDamageCover: [],
        accidents: [{ date: '2022-04-09', damagedVehicle: 'own', paidBy: 'own_insurance', amount: 1421680, parts: 1038070, labor: 78300, painting: 305310, insurancePaid: 1248000 }],
        inspection: {
          date: '2026-09-01', mileage: 83792, accident: false, simpleRepair: true, waterDamage: false, structuralDamage: false,
          parts: [{ code: 'P022', nameEn: 'Front fender, right', group: 'outer', findings: ['replaced'] }, { code: 'P011', nameEn: 'Hood', group: 'outer', findings: [] }],
          corrosion: { found: false, parts: [] }, repainting: { found: false, types: [] },
        },
      }))
    }
    if (u.pathname.endsWith('/car')) return res.end(JSON.stringify({ ...car, Id: u.searchParams.get('id') }))
    res.statusCode = 404; res.end('{}')
  }, 250) // a realistic API delay
}).listen(3199)
