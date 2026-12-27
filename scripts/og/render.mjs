// Renders scripts/og/og.svg to public/og.png (1200 × 630), the picture chat apps and social sites show for a shared link.
// Run: node scripts/og/render.mjs
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync(new URL('./og.svg', import.meta.url), 'utf8')
const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 } })).newPage()
await page.setContent(`<style>html,body{margin:0}svg{display:block}</style>${svg}`)
await page.screenshot({ path: new URL('../../public/og.png', import.meta.url).pathname })
await browser.close()
