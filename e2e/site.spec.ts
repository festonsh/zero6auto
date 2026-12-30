import { expect, test, type Page } from '@playwright/test'

const CAR = '42845109' // BMW 530i used during development; if sold, the detail test reports it.
const num = (s: string | null) => Number((s ?? '').replace(/[^\d]/g, ''))

/** A damage report as /api/car/<id>/damage answers it (DamageReport): made up for the tests, not a real car's. */
const REPORT = {
  claims: [
    { date: '2022-04-09', on: 'own', totalEur: 953, split: true, partsEur: 696, laborEur: 52, paintEur: 205 },
    { date: '2020-12-15', on: 'other', totalEur: 399, split: true, partsEur: 153, laborEur: 58, paintEur: 188 },
    { date: '2019-06-25', on: 'own', totalEur: null, split: false, partsEur: 0, laborEur: 0, paintEur: 0 },
  ],
  coverGaps: [{ from: '2019-03', to: '2019-08' }],
  inspection: {
    date: '2026-09-01', km: 83792, accident: true, simpleRepair: true, waterDamage: false,
    structuralDamage: true, repainted: null, corrosion: false, checked: 37,
    parts: [
      { code: 'P011', label: 'Kapaku i motorit', panel: 'hood', structural: false, kind: 'replaced', findings: ['Ndërruar'] },
      { code: 'P051', label: 'Mbajtësi i radiatorit', panel: null, structural: false, kind: 'replaced', findings: ['Ndërruar'] },
      { code: 'P061', label: 'Parafangoja e pasme majtas', panel: 'quarterRL', structural: false, kind: 'repaired', findings: ['Riparuar (llamarinë ose saldim)', 'Korrozion'] },
      { code: 'P071', label: 'Kulmi', panel: 'roof', structural: false, kind: 'marked', findings: ['Gërvishtje'] },
      { code: 'P121', label: 'Lonzheroni i përparmë majtas', panel: null, structural: true, kind: 'repaired', findings: ['Riparuar (llamarinë ose saldim)'] },
    ],
  },
}

/** Opens a page and waits until the app is interactive, so the first click is not lost. */
async function open(page: Page, url: string, options?: Parameters<Page['goto']>[1]) {
  const res = await page.goto(url, options)
  await page.locator('html[data-ready]').waitFor({ state: 'attached' })
  return res
}

async function noHorizontalOverflow(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(over, 'page is wider than the screen').toBeLessThanOrEqual(0)
}

test.describe('Ballina', () => {
  test('hero shows count, the search card, brand shortcuts and facts @mobile', async ({ page }) => {
    await open(page, '/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ju e zgjidhni.')
    await expect(page.locator('.hx-count .num')).toHaveText(/\d{2,3},\d{3}/)
    // Phones (≤ 680 px): each field is a button that opens a sheet (MobileFilter); wider screens: a combobox.
    const phone = page.viewportSize()!.width <= 680
    const fields = phone
      ? ['Marka', 'Modeli', 'Karburanti', 'Marshi', 'Lloji', 'Viti', 'Çmimi', 'Kilometrat']
      : ['Marka', 'Modeli', 'Karburanti', 'Marshi', 'Lloji', 'Viti nga', 'Çmimi deri', 'Km deri']
    for (const l of fields) {
      const name = new RegExp(`^${l}(\\s|,|$)`)
      await expect(page.locator('.hx-fields').getByRole(phone ? 'button' : 'combobox', { name })).toBeVisible()
    }
    await expect(page.getByTestId('hero-results')).toHaveText(/Kërko/)
    await expect(page.locator('.hx-chips').getByRole('link', { name: 'BMW' })).toHaveAttribute('href', '/vetura?marka=BMW')
    await expect(page.locator('.hx').getByText('Garancion 12 muaj').locator('visible=true')).toHaveCount(1)
    await noHorizontalOverflow(page)
  })

  test('mobile hero order: text (over the video) → search → button → brands → facts @mobile', async ({ page }) => {
    test.skip(page.viewportSize()!.width > 680, 'phone layout only')
    await open(page, '/')
    const top = async (sel: string) => (await page.locator(sel).first().boundingBox())!.y
    const order = [
      await top('.hx-count'), await top('.hx h1'), await top('.hx-lead'),
      await top('.hx-fields'), await top('.hx-go'), await top('.hx-chips'),
      await top('.hx-facts--mob'),
    ]
    expect(order).toEqual([...order].sort((a, b) => a - b))
    // The video is the background of the heading: it starts above the first line of text.
    expect(await top('.hx-photo')).toBeLessThan(order[0]!)
  })

  test('choosing filters asks the server for no cars until the search is opened', async ({ page }) => {
    await open(page, '/')
    const calls: string[] = []
    page.on('request', (r) => { if (r.url().includes('/api/cars')) calls.push(r.url()) })
    // Mouse: open the list and press an option.
    const make = page.getByRole('combobox', { name: /^Marka(\s|$)/ })
    await make.click()
    await expect(make).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('option', { name: 'BMW' }).click()
    await expect(make).toHaveAttribute('aria-expanded', 'false')
    await expect(make).toContainText('BMW')
    // Keyboard: Arrow Down opens on "any", two more reach the second fuel; Enter chooses it.
    const fuel = page.getByRole('combobox', { name: /^Karburanti(\s|$)/ })
    await fuel.focus()
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter']) await page.keyboard.press(k)
    await expect(fuel).toContainText('Naftë')
    // Escape closes without changing the value; opening another list closes the first.
    const year = page.getByRole('combobox', { name: /^Viti nga(\s|$)/ })
    await year.click()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(year).toContainText('Çdo vit')
    await year.click()
    await page.getByRole('combobox', { name: /^Lloji(\s|$)/ }).click()
    await expect(year).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Escape')
    await year.click()
    await page.getByRole('option').nth(3).click()
    await page.waitForTimeout(900)
    expect(calls, 'no car search while choosing').toEqual([])
    await expect(page.getByTestId('hero-advanced')).toHaveAttribute('href', /\/vetura\?marka=BMW&karburanti=diesel&vitiNga=\d{4}$/)
    await page.getByTestId('hero-results').click()
    await expect(page).toHaveURL(/\/vetura\?marka=BMW&karburanti=diesel&vitiNga=\d{4}$/)
    await expect(page.getByTestId('total')).toHaveText(/\d/)
  })

  test('calculator adds transport, customs, excise and VAT', async ({ page }) => {
    await open(page, '/#llogaritesi')
    const calc = page.locator('#llogaritesi')
    await expect(calc).toContainText('Transporti dhe sigurimi')
    await expect(calc).toContainText('€950')
  })
})

test.describe('Kërko vetura', () => {
  test('every design filter group is there', async ({ page }) => {
    await open(page, '/vetura')
    await page.getByRole('button', { name: /^Filtrat/ }).click()
    for (const f of ['Prodhuesi', 'Modeli', 'Karburanti', 'Transmisioni', 'Lloji i veturës', 'Ulëse', 'Burimi', 'Viti nga', 'Viti deri', 'Km nga', 'Km deri']) {
      await expect(page.getByRole('combobox', { name: f, exact: true })).toBeVisible()
    }
    for (const f of ['Çmimi nga (€)', 'Çmimi deri (€)']) await expect(page.getByRole('textbox', { name: f })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Ngjyra e jashtme' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Modeli', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'E bardhë', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Rrjetë' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('make + fuel filter the results and the URL', async ({ page }) => {
    await open(page, '/vetura')
    await page.getByRole('button', { name: /^Filtrat/ }).click()
    await page.getByRole('combobox', { name: 'Prodhuesi' }).selectOption('BMW')
    await expect(page).toHaveURL(/marka=BMW/)
    // The model list is the make's own (no Encar call), and picking one filters by it.
    const model = page.getByRole('combobox', { name: 'Modeli', exact: true })
    await expect(model).toBeEnabled()
    await expect.poll(async () => (await model.locator('option').allTextContents()).some((o) => /Series|^X\d/.test(o))).toBe(true)
    await page.getByRole('combobox', { name: 'Karburanti' }).selectOption('diesel')
    await expect(page).toHaveURL(/marka=BMW&karburanti=diesel/)
    // The previous list stays on screen (dimmed, aria-busy) until the new answer is there: wait for that.
    await expect(page.getByTestId('results')).toHaveAttribute('aria-busy', 'false')
    const cards = page.getByTestId('results').locator('article')
    await expect(cards.first()).toContainText('BMW')
    for (const t of await cards.allTextContents()) expect(t).toContain('Naftë')
  })

  test('body, transmission and colour change the total', async ({ page }) => {
    await open(page, '/vetura')
    const total = async () => num(await page.getByTestId('total').textContent())
    const all = await total()
    await page.getByRole('button', { name: /^Filtrat/ }).click()
    await page.getByRole('combobox', { name: 'Lloji i veturës' }).selectOption('suv')
    await expect(page).toHaveURL(/lloji=suv/)
    await expect.poll(total).toBeLessThan(all)
    await open(page, '/vetura?marshi=manual')
    await expect.poll(total).toBeLessThan(5000)
    await page.getByRole('button', { name: /^Filtrat/ }).click()
    await expect(page.getByRole('combobox', { name: 'Transmisioni' })).toHaveValue('manual')
    await open(page, '/vetura?ngjyra=white')
    await page.getByRole('button', { name: /^Filtrat/ }).click()
    await expect(page.getByRole('button', { name: 'E bardhë', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(total).toBeLessThan(all)
  })

  test('price filter keeps every price under the limit', async ({ page }) => {
    await open(page, '/vetura?cmimiDeri=15000&rendit=priceDesc')
    const prices = await page.locator('.cc-amount').allTextContents()
    expect(prices.length).toBeGreaterThan(0)
    for (const p of prices) expect(num(p)).toBeLessThanOrEqual(15000)
  })

  test('desktop: the filters are a window in the middle; Escape closes it and focus returns', async ({ page }) => {
    test.skip(page.viewportSize()!.width <= 680, 'wider screens only')
    await open(page, '/vetura')
    const panel = page.getByRole('dialog', { name: 'Filtrat' })
    await expect(panel).toBeHidden()
    const opener = page.getByRole('button', { name: /^Filtrat/ })
    await opener.click()
    await expect(panel).toBeVisible()
    const view = page.viewportSize()!
    // Polled: the window slides 14 px into place when it opens.
    await expect.poll(async () => {
      const box = (await panel.boundingBox())!
      return Math.max(Math.abs(box.x + box.width / 2 - view.width / 2), Math.abs(box.y + box.height / 2 - view.height / 2))
    }).toBeLessThan(4)
    expect(await panel.evaluate((el) => el.contains(document.activeElement))).toBe(true)
    // Shift+Tab from the window itself goes to its last control, not to the page behind.
    await page.keyboard.press('Shift+Tab')
    expect(await panel.evaluate((el) => el.contains(document.activeElement) && el !== document.activeElement)).toBe(true)
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(opener).toBeFocused()
    // "Veturat tona" lists the dealer's own cars only: the site's database, no Encar call.
    await opener.click()
    await page.getByRole('combobox', { name: 'Burimi' }).selectOption('own')
    await expect(page).toHaveURL(/burimi=own/)
    await expect(page.getByTestId('results')).toHaveAttribute('aria-busy', 'false')
    await page.getByRole('button', { name: /^Shfaq / }).click()
    await expect(panel).toBeHidden()
    for (const href of await page.getByTestId('results').locator('article a[href^="/vetura/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')!))) {
      expect(href).toMatch(/^\/vetura\/z\d+/)
    }
  })

  test('active chip removes its filter', async ({ page }) => {
    await open(page, '/vetura?marka=BMW&karburanti=diesel')
    await page.getByRole('button', { name: 'Hiq filtrin Naftë' }).click()
    await expect(page).toHaveURL(/\/vetura\?marka=BMW$/)
  })

  test('pagination goes to page 2 with other cars', async ({ page }) => {
    await open(page, '/vetura?marka=BMW')
    const first = await page.getByTestId('results').locator('article').first().getAttribute('data-car-id')
    await page.getByRole('button', { name: 'Faqja tjetër' }).click()
    await expect(page).toHaveURL(/faqja=2/)
    await expect(page.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByTestId('results').locator('article').first()).not.toHaveAttribute('data-car-id', first!)
  })

  test('list view and saved search', async ({ page }) => {
    await open(page, '/vetura?marka=BMW')
    await page.getByRole('button', { name: 'Listë' }).click()
    await expect(page.locator('.s-list article').first()).toBeVisible()
    await page.getByRole('button', { name: 'Ruaj kërkimin' }).click()
    await expect(page.getByRole('button', { name: /Kërkimi u ruajt/ })).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => localStorage.getItem('zero6auto:saved-search'))).toBe('/vetura?marka=BMW')
  })

  test('invalid URL values are ignored, not sent', async ({ page }) => {
    await open(page, '/vetura?lloji=compact&ngjyra=pink&faqja=-3')
    await expect(page.getByText('Asnjë filtër aktiv')).toBeVisible()
  })

  test('"Kërkim i detajuar" on the home page opens the filter panel on phones, once @mobile', async ({ page }) => {
    test.skip(page.viewportSize()!.width > 680, 'phone layout only')
    await open(page, '/')
    await page.getByTestId('hero-advanced').click()
    await expect(page).toHaveURL(/\/vetura$/)
    await expect(page.getByRole('group', { name: 'Ngjyra e jashtme' })).toBeVisible()
    await noHorizontalOverflow(page)
    // A plain visit afterwards starts with the panel closed.
    await open(page, '/vetura')
    await expect(page.getByRole('group', { name: 'Ngjyra e jashtme' })).toBeHidden()
  })

  test('filters panel opens on phones without overflow @mobile', async ({ page }) => {
    test.skip(page.viewportSize()!.width > 680, 'phone layout only')
    await open(page, '/vetura')
    await noHorizontalOverflow(page)
    await page.getByRole('button', { name: /^Filtrat/ }).click()
    await expect(page.getByRole('group', { name: 'Ngjyra e jashtme' })).toBeVisible()
    await noHorizontalOverflow(page)
  })
})

test.describe('Faqja e veturës', () => {
  test('shows the price with transport, specs, body check and history @mobile', async ({ page }) => {
    const res = await open(page, `/vetura/${CAR}`)
    test.skip(res?.status() === 404, `car ${CAR} was sold, pick another id`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const buy = page.locator('aside .buy')
    await expect(buy.getByText('Çmimi i veturës, pa transport dhe doganë')).toBeVisible()
    await expect(buy.getByText('+ Transporti deri në Kosovë')).toBeVisible() // its own row with the amount, not inside the price
    await expect(buy.getByText('€350', { exact: true })).toBeVisible()
    await expect(buy.getByText('+ Dogana (përafërsisht)')).toBeVisible()
    await expect(page.locator('#kontrolli')).toContainText('Kontrolli i karrocerisë')
    await expect(page.locator('#aksidentet')).toBeVisible()
    await noHorizontalOverflow(page)
  })

  test('favourite is remembered after reload', async ({ page }) => {
    await open(page, '/vetura?marka=BMW')
    const card = page.getByTestId('results').locator('article').first()
    const heart = card.getByRole('button', { name: /^Ruaj / })
    await heart.click()
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(page.getByTestId('results').locator('article').first().getByRole('button', { name: /^Ruaj / })).toHaveAttribute('aria-pressed', 'true')
  })

  test('unknown car shows the error page', async ({ page }) => {
    const res = await open(page, '/vetura/1')
    expect(res?.status()).toBe(404)
    await expect(page.locator('body')).toContainText(/nuk u gjet|u shit/i)
  })
})

test.describe('Skema e dëmtimeve (shembull)', () => {
  test('marks the sample panels and highlights from the list @mobile', async ({ page }) => {
    await open(page, '/demo/karroceria')
    await expect(page.getByText('Shembull, jo veturë reale')).toBeVisible()
    await expect(page.locator('rect[data-panel="fenderFR"]')).toHaveAttribute('data-kind', 'replaced')
    await expect(page.locator('rect[data-panel="doorRL"]')).toHaveAttribute('data-kind', 'repaired')
    await expect(page.locator('rect[data-panel="hood"]')).toHaveAttribute('data-kind', 'repaired')
    await expect(page.locator('rect[data-panel="roof"]')).toHaveAttribute('data-kind', 'original')
    await expect(page.locator('[data-marker]')).toHaveCount(3)
    const row = page.getByRole('button', { name: /Parafangoja e përparme djathtas/ })
    await row.click()
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('rect[data-panel="fenderFR"]')).toHaveAttribute('fill', '#FF5A1F')
    await noHorizontalOverflow(page)
  })
})

test('API key never reaches the browser', async ({ page }) => {
  const bodies: string[] = []
  page.on('response', async (r) => { if (/\.(js|html)|\/api\//.test(r.url())) bodies.push(await r.text().catch(() => '')) })
  await open(page, '/')
  await page.waitForLoadState('networkidle')
  expect(bodies.join('\n')).not.toMatch(/avg_free_|x-api-key/)
})

test.describe('Lëvizja e butë dhe faqja e veturës', () => {
  test('tab link scrolls smoothly, marks the tab and leaves the heading visible', async ({ page }) => {
    const res = await open(page, `/vetura/${CAR}`)
    test.skip(res?.status() === 404, 'car sold')
    await page.locator('.c-tabs a[href="#kontrolli"]').click()
    await page.waitForTimeout(250)
    const during = await page.evaluate(() => scrollY)
    await expect.poll(() => page.evaluate(() => scrollY), { timeout: 3000 }).toBeGreaterThan(during) // still moving = animated
    await expect(page.locator('.c-tabs a[aria-current]')).toHaveAttribute('href', '#kontrolli')
    await page.waitForTimeout(1200)
    const bar = (await page.locator('.c-tabs').boundingBox())!
    const h2 = (await page.locator('#h-body').boundingBox())!
    expect(h2.y, 'heading is below the sticky tabs').toBeGreaterThanOrEqual(bar.y + bar.height)
  })

  test('damage report: marked parts on the drawing, the rest under it, and every claim @mobile', async ({ page }) => {
    // The report is asked by the browser when the section comes near: answered here, so the test spends no Encar call.
    let asked = 0
    await page.route('**/api/car/*/damage', (route) => { asked++; return route.fulfill({ json: REPORT }) })
    const res = await open(page, `/vetura/${CAR}`)
    test.skip(res?.status() === 404, 'car sold')
    await page.locator('#kontrolli').scrollIntoViewIfNeeded()
    const body = page.locator('#kontrolli')
    await expect(body.locator('.dm')).toBeVisible()
    await expect(body.locator('rect[data-panel="hood"]')).toHaveAttribute('data-kind', 'replaced')
    await expect(body.locator('rect[data-panel="quarterRL"]')).toHaveAttribute('data-kind', 'repaired')
    await expect(body.locator('rect[data-panel="roof"]')).toHaveAttribute('data-kind', 'marked')
    await expect(body.locator('rect[data-panel="doorRR"]')).toHaveAttribute('data-kind', 'original')
    await expect(body.locator('[data-part="P051"]')).toContainText('Mbajtësi i radiatorit')
    await expect(body.locator('[data-part="P121"]')).toContainText('pjesë strukturore')
    await expect(body.locator('.dm-stats')).toContainText('37')
    await expect(body.locator('.status')).toContainText('Me dëmtim strukturor')
    await expect(body.locator('.insp')).toContainText('01.09.2026')
    await expect(body.locator('.insp')).toContainText('E panjohur') // repaint: not known is never shown as "Jo"
    await expect(body).not.toContainText('Inspektimi në Kore:')

    const claims = page.locator('#aksidentet .claim')
    await expect(claims).toHaveCount(3)
    await expect(claims.nth(0)).toContainText('09.04.2022')
    await expect(claims.nth(0)).toContainText('€953')
    await expect(claims.nth(0).locator('.claim-split')).toContainText('€205')
    await expect(claims.nth(1)).toContainText('ia ka shkaktuar një tjetre')
    await expect(claims.nth(2)).toContainText('E pambyllur')
    await expect(claims.nth(2)).not.toContainText('€0')
    await expect(page.locator('#aksidentet')).toContainText('03/2019')
    expect(asked, 'one call for both sections').toBe(1)
    await noHorizontalOverflow(page)
  })

  test('damage report that cannot be read: the page keeps the short answer and offers another try', async ({ page }) => {
    let fail = true
    await page.route('**/api/car/*/damage', (route) => fail
      ? route.fulfill({ status: 502, json: { statusCode: 502, statusMessage: 'ENCAR_UNAVAILABLE' } })
      : route.fulfill({ json: { claims: null, coverGaps: [], inspection: null } }))
    const res = await open(page, `/vetura/${CAR}`)
    test.skip(res?.status() === 404, 'car sold')
    await page.locator('#kontrolli').scrollIntoViewIfNeeded()
    const again = page.getByRole('button', { name: 'Provo përsëri' })
    await expect(again).toBeVisible()
    await expect(page.locator('#kontrolli')).toContainText('Inspektimi në Kore')
    await expect(page.locator('#kontrolli .dm')).toHaveCount(0)
    await expect(page.locator('#aksidentet .claims')).toHaveCount(0)
    fail = false
    await again.click()
    // No report and no insurance record on file: said as "not known", with no drawing of a clean car.
    await expect(page.locator('#kontrolli')).toContainText('nuk ka raport inspektimi')
    await expect(page.locator('#kontrolli .dm')).toHaveCount(0)
    await expect(page.locator('#aksidentet .claims')).toContainText('nuk ka regjistër sigurimi')
  })

  test('options are grouped', async ({ page }) => {
    await page.route('**/api/car/*/damage', (route) => route.fulfill({ json: REPORT }))
    const res = await open(page, `/vetura/${CAR}`)
    test.skip(res?.status() === 404, 'car sold')
    await expect(page.getByRole('heading', { name: /^Siguria dhe ndihma/ })).toBeVisible()
    // All 15 key items are always shown; the ones the car lists are marked, the rest say so to screen readers.
    const key = page.locator('.ke-t')
    const total = await key.count()
    expect(total).toBeGreaterThan(30)
    const on = await page.locator('.ke-t.on').count()
    await expect(page.locator('.eq-sum')).toContainText(`${on} nga ${total}`)
    if (on < total) {
      await expect(page.locator('.ke-t:not(.on)').first()).toContainText('nuk është në listë')
      await page.getByRole('button', { name: 'Vetëm ato që i ka' }).click()
      await expect(key).toHaveCount(on)
    }
    await expect(page.locator('.eq-others li').filter({ hasText: /^\s*$/ })).toHaveCount(0)
    const more = page.getByRole('button', { name: /të tjera/ }).first()
    if (await more.count()) {
      await more.click()
      await expect(page.getByRole('button', { name: /Më pak/ }).first()).toHaveAttribute('aria-expanded', 'true')
    }
  })

  test('price column is at least a third of the layout on desktop', async ({ page }) => {
    test.skip(page.viewportSize()!.width < 1100, 'desktop layout only')
    const res = await open(page, `/vetura/${CAR}`)
    test.skip(res?.status() === 404, 'car sold')
    const aside = (await page.locator('.c-aside').boundingBox())!
    const wrap = (await page.locator('.c-wrap').boundingBox())!
    expect(aside.width / wrap.width).toBeGreaterThan(0.36)
  })
})

test('a filter click keeps the scroll position and the filters open @mobile', async ({ page }) => {
  await open(page, '/vetura')
  const phone = page.viewportSize()!.width <= 680
  await page.getByRole('button', { name: /^Filtrat/ }).click()
  // The colour swatches sit at the bottom of the panel, far from the top of the page.
  const white = page.getByRole('button', { name: 'E bardhë', exact: true })
  await white.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  await white.click()
  await expect(page).toHaveURL(/ngjyra=white/)
  await page.waitForTimeout(600)
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(5)
  await expect(page.locator('#s-filters')).toHaveAttribute('data-open', 'true')
})

test('opening a car shows it at once from the card, then fills in the details @mobile', async ({ page }) => {
  await open(page, '/vetura')
  // Hold the car's details back, as on a slow connection, and give them a rating to show.
  let release!: () => void
  const held = new Promise<void>((r) => { release = r })
  await page.route('**/api/car/*', async (route) => {
    const res = await route.fetch()
    const car = await res.json()
    car.rating = { level: 5, label: 'Super çmim', deltaPct: -14, expectedEur: car.koreaEur + 1000, peers: 6, basis: 'model' }
    await held
    await route.fulfill({ response: res, json: car })
  })
  // A card of the second row on every screen (four cars in a row on wide screens).
  const card = page.locator('[data-testid="results"] .cc').nth(5)
  const name = (await card.locator('.cc-name').innerText()).trim()
  await card.scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
  await card.locator('.cc-name').click()
  // The car page is there while the details are still on their way: name, photo, top of the page.
  await expect(page).toHaveURL(/\/vetura\/\d+/)
  await expect(page.locator('.buy-h')).toHaveText(name)
  await expect(page.locator('.c-gallery img')).toBeVisible()
  await expect(page.locator('.panel-wait')).toBeVisible()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  release()
  await expect(page.locator('.panel-wait')).toHaveCount(0)
  await expect(page.locator('#te-dhenat')).toBeVisible()
  const rating = page.getByTestId('price-rating')
  await expect(rating).toContainText('Super çmim')
  await expect(rating.locator('.pr-bar.on')).toHaveCount(5)
  await expect(page.locator('.rate-note')).toContainText('6 vetura të ngjashme')
})

test('the car page renders the same on the server and in the browser', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (m) => { if (/hydration/i.test(m.text())) warnings.push(m.text()) })
  const res = await open(page, `/vetura/${CAR}`)
  test.skip(res?.status() === 404, 'car sold')
  await page.waitForTimeout(1500)
  expect(warnings).toEqual([])
})
