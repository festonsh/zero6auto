/**
 * Clicks a car card on /vetura and times: car page on screen, details on screen.
 * Compares two running builds (ports 3102 = before, 3100 = after); edit the list below.
 */
import { chromium } from '@playwright/test'
const b = await chromium.launch()
for (const [label, base] of [['para', 'http://localhost:3102'], ['pas', 'http://localhost:3100']]) {
  const res = []
  for (let i = 0; i < 3; i++) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
    const p = await ctx.newPage()
    await p.goto(base + '/vetura', { waitUntil: 'networkidle' })
    const cdp = await ctx.newCDPSession(p)
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    // Real Encar answers in ~1.2 s; the fake API in 0.25 s. Add the difference to the car request.
    await p.route('**/api/car/*', async (r) => { await new Promise((x) => setTimeout(x, 950)); await r.continue() })
    const card = p.locator('[data-testid="results"] .cc').nth(2)
    await card.scrollIntoViewIfNeeded()
    const t0 = Date.now()
    await card.locator('.cc-name').click()
    await p.locator('.buy-h').waitFor({ state: 'visible' })
    const shown = Date.now() - t0
    await p.locator('#te-dhenat').waitFor({ state: 'visible' })
    const full = Date.now() - t0
    res.push(`faqja e re ${shown} ms, detajet ${full} ms`)
    await ctx.close()
  }
  console.log(label.padEnd(5), res.join(' | '))
}
await b.close()
