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
    if (u.pathname.endsWith('/car')) return res.end(JSON.stringify({ ...car, Id: u.searchParams.get('id') }))
    res.statusCode = 404; res.end('{}')
  }, 250) // a realistic API delay
}).listen(3199)
