/**
 * Lighthouse-style lab numbers (FCP, LCP, CLS, blocking time, bytes by type) for three pages,
 * on a phone with slow 4G (1.6 Mbit/s, 150 ms) and a 4× slower CPU. See scripts/perf/README in CLAUDE.md.
 * Usage: node scripts/perf/lab.mjs [base url, default http://localhost:3100]
 */
import { chromium } from '@playwright/test'
const base = process.argv[2] ?? 'http://localhost:3100'
const pages = ['/', '/vetura', '/vetura/43196890']
const b = await chromium.launch()
const out = []
for (const path of pages) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  const p = await ctx.newPage()
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const bytes = {}
  cdp.on('Network.loadingFinished', (e) => { bytes[e.requestId] = { ...(bytes[e.requestId] ?? {}), size: e.encodedDataLength } })
  cdp.on('Network.responseReceived', (e) => { bytes[e.requestId] = { ...(bytes[e.requestId] ?? {}), type: e.type, url: e.response.url } })
  await p.addInitScript(() => {
    window.__m = { lcp: 0, cls: 0, lcpEl: '', tbt: 0 }
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__m.lcp = e.startTime; window.__m.lcpEl = (e.element?.tagName ?? '') + '.' + (e.element?.className?.baseVal ?? e.element?.className ?? '') } }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.tbt += Math.max(0, e.duration - 50) }).observe({ type: 'longtask', buffered: true })
  })
  const t0 = Date.now()
  await p.goto(base + path, { waitUntil: 'load', timeout: 120000 })
  const load = Date.now() - t0
  await p.waitForTimeout(3000)
  const m = await p.evaluate(() => ({ ...window.__m, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0 }))
  const by = {}
  for (const r of Object.values(bytes)) { if (!r.size) continue; const k = r.type ?? '?'; by[k] = (by[k] ?? 0) + r.size }
  const kb = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v / 1024)]))
  out.push({ path, FCP: Math.round(m.fcp), LCP: Math.round(m.lcp), lcpEl: m.lcpEl.slice(0, 30), CLS: +m.cls.toFixed(3), TBT: Math.round(m.tbt), load, KB: kb })
  await ctx.close()
}
for (const r of out) console.log(JSON.stringify(r))
await b.close()
