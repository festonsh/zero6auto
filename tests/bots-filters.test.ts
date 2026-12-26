import { describe, expect, it } from 'vitest'
import { isBotUa } from '../shared/utils/bots'
import { parseFilters } from '../shared/utils/search'

describe('isBotUa', () => {
  it('treats real phones and browsers as visitors', () => {
    for (const ua of [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      // Instagram's in-app browser on a CUBOT phone: "bot" inside the model name is not a crawler
      'Mozilla/5.0 (Linux; Android 13; CUBOT NOTE 50 Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0 Mobile Safari/537.36 Instagram 340.0.0.22.109 Android',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
    ]) expect(isBotUa(ua), ua).toBe(false)
  })
  it('recognises crawlers, link previews and scripts', () => {
    for (const ua of [
      '', undefined, 'node', 'curl/8.7.1', 'axios/1.7.2', 'python-requests/2.32', 'WhatsApp/2.23.20.0',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (compatible; GoogleOther)', 'Mozilla/5.0 (compatible; bingbot/2.0)',
      'facebookexternalhit/1.1', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)',
      'Mozilla/5.0 (compatible; AhrefsBot/7.0)', 'SomeNewBot/1.0', 'Viber/21.0',
    ]) expect(isBotUa(ua), String(ua)).toBe(true)
  })
})

describe('parseFilters: one search for equal questions (each distinct query is an Encar call)', () => {
  it('reads the make in any case', () => {
    expect(parseFilters({ marka: 'bmw' }).make).toBe('BMW')
    expect(parseFilters({ marka: 'mercedes-benz' }).make).toBe('Mercedes-Benz')
    expect(parseFilters({ marka: 'nope' }).make).toBeNull()
  })
  it('rounds price and km to steps and drops a lower bound of 0', () => {
    const f = parseFilters({ kmDeri: '50001', kmNga: '0', cmimiDeri: '25049', cmimiNga: '0' })
    expect([f.kmTo, f.kmFrom, f.priceTo, f.priceFrom]).toEqual([50000, null, 25000, null])
    expect(parseFilters({ kmDeri: '50400' }).kmTo).toBe(parseFilters({ kmDeri: '49600' }).kmTo)
  })
  it('puts an inverted range in order', () => {
    const f = parseFilters({ vitiNga: '2022', vitiDeri: '2018', cmimiNga: '30000', cmimiDeri: '10000' })
    expect([f.yearFrom, f.yearTo, f.priceFrom, f.priceTo]).toEqual([2018, 2022, 10000, 30000])
  })
})
