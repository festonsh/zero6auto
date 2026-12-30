import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import sharp from 'sharp'

/**
 * The admin panel from sign-in to a public car and back: a test user is made in the dev server's database
 * (scripts/admin/user.mjs) and removed at the end, together with the car the test adds. No Encar call is needed for
 * the own car's page; the public search at the end reuses the cached home search.
 */
const email = `e2e-${randomBytes(4).toString('hex')}@zero6auto.test`
const password = randomBytes(12).toString('base64url')
const model = `Testgolf ${randomBytes(3).toString('hex')}`
let dir = ''
let photo = ''
/** The car the test added, so a failed run can still remove it (afterEach). */
let made = ''

const userScript = (...args: string[]) =>
  execFileSync('node', ['scripts/admin/user.mjs', ...args], { env: { ...process.env, ADMIN_PASSWORD: password, NODE_NO_WARNINGS: '1' } })

test.beforeAll(async () => {
  userScript(email, 'E2E')
  dir = mkdtempSync(join(tmpdir(), 'z6-e2e-'))
  photo = join(dir, 'car.jpg')
  await sharp({ create: { width: 1800, height: 1200, channels: 3, background: { r: 30, g: 90, b: 160 } } }).jpeg().toFile(photo)
})
// A run that failed half-way must not leave a published test car on the site.
test.afterEach(async ({ page }) => {
  if (!made) return
  await page.request.delete(`/api/admin/cars/${made}`, { headers: { 'sec-fetch-site': 'same-origin' } }).catch(() => {})
  made = ''
})
test.afterAll(() => {
  userScript(email, '--remove')
  if (dir) rmSync(dir, { recursive: true, force: true })
})

test('admin: a visitor without a session is sent to sign-in, and the API refuses', async ({ page, request }) => {
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/login$/)
  expect((await request.get('/api/admin/cars')).status()).toBe(401)
  // A request that changes something from another site is refused before the password is even looked at.
  const foreign = await request.post('/api/admin/login', { headers: { origin: 'https://example.org' }, data: { email, password } })
  expect(foreign.status()).toBe(403)
})

test('admin: wrong password says so without naming which part was wrong', async ({ page }) => {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Fjalëkalimi').fill('not-the-password')
  await page.getByRole('button', { name: 'Kyçu' }).click()
  await expect(page.getByRole('alert')).toHaveText('Email-i ose fjalëkalimi nuk është i saktë.')
  await expect(page).toHaveURL(/\/admin\/login$/)
})

test('admin: add a car with a photo, publish it, see it on the site, mark it sold, delete it', async ({ page }) => {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Fjalëkalimi').fill(password)
  await page.getByRole('button', { name: 'Kyçu' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Veturat tuaja' })).toBeVisible()

  // New car: an empty form is refused with a message at the field, and the focus goes there.
  await page.getByRole('link', { name: 'Shto veturë', exact: true }).click()
  await page.getByRole('button', { name: 'Ruaj si draft' }).click()
  await expect(page.locator('#e-make')).toHaveText('Kjo fushë duhet plotësuar.')
  await expect(page.locator('#f-make')).toBeFocused()

  // The make comes from the list; its models are offered, and a name the list lacks is typed under "Tjetër".
  await expect(page.locator('#f-model-other')).toBeDisabled()
  await page.locator('#f-make').selectOption('Volkswagen')
  await expect(page.locator('#f-model option', { hasText: 'Golf' }).first()).toBeAttached()
  await page.locator('#f-model').selectOption({ label: 'Tjetër (shkruaje vetë)' })
  await expect(page.locator('#f-model-other')).toBeFocused()
  await page.locator('#f-model-other').fill(model)
  await page.locator('#f-trim').fill('2.0 TDI')
  await page.locator('#f-priceEur').fill('16900')
  await page.locator('#f-oldPriceEur').fill('17900')
  await page.getByLabel('Çmimi përfshin doganën, akcizën dhe TVSH-në').check()
  await page.locator('#f-location').selectOption('prizren')
  await page.locator('#f-regYear').fill('2019')
  await page.locator('#f-modelYear').fill('2019')
  await page.locator('#f-km').fill('128000')
  await page.locator('#f-vin').fill('wvwzzzauzkw123456')
  await page.getByLabel('Klimë automatike').check()
  await page.locator('#p-doorFL').selectOption('repaired')
  await page.locator('#f-description').fill('Servis i rregullt.\nDy çelësa.')
  await page.getByRole('button', { name: 'Ruaj si draft' }).click()
  await expect(page).toHaveURL(/\/admin\/vetura\/\d+\?krijuar=1$/)
  await expect(page.getByRole('status').filter({ hasText: 'Vetura u ruajt si draft' })).toBeVisible()
  const rowId = page.url().match(/vetura\/(\d+)/)![1]
  made = rowId!

  // A draft is not public, and cannot be published without a photo.
  expect((await page.request.get(`/api/car/z${rowId}`)).status()).toBe(404)
  await page.locator('#f-status').selectOption('published')
  await page.getByRole('button', { name: 'Ruaj', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Vetura nuk mund të publikohet pa foto.')

  // A file that is not a photo is refused; a real one is stored.
  await page.locator('#f-photos').setInputFiles({ name: 'fake.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') })
  await expect(page.locator('.af-ups')).toContainText('fake.jpg: Ky skedar nuk është foto')
  await page.locator('#f-photos').setInputFiles([photo, photo])
  await expect(page.locator('.af-photos li')).toHaveCount(2)
  await expect(page.locator('.af-ups')).toContainText('U ngarkuan 2 nga 2 foto.')
  // Reorder: the second photo becomes the main one.
  const second = await page.locator('.af-photos li').nth(1).getAttribute('data-photo')
  await page.getByRole('button', { name: 'Bëje foton 2 kryesore' }).click()
  await expect(page.locator('.af-photos li').first()).toHaveAttribute('data-photo', second!)

  await page.getByRole('button', { name: 'Ruaj', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Vetura është publike në faqe.' })).toBeVisible()

  // The public car page: the dealer's wording, not the Korean one.
  await page.goto(`/vetura/z${rowId}`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(model)
  await expect(page.locator('.buy-price')).toHaveText('€16,900')
  await expect(page.getByText('Çmimi me doganë të paguar')).toBeVisible()
  await expect(page.getByText('Servis i rregullt.')).toBeVisible()
  await expect(page.getByText('Salloni Prizren').first()).toBeVisible()
  // Nothing in the car's own blocks speaks of Korea (the similar cars below are Encar cars and do).
  for (const block of ['aside', '#te-dhenat', '#aksidentet']) await expect(page.locator(block).first()).not.toContainText(/Kore|Encar/)
  const img = page.locator('.g-main img, picture img').first()
  await expect(img).toHaveAttribute('src', new RegExp(`^/media/cars/${rowId}/[a-f0-9]{32}-\\d+\\.webp$`))
  expect((await page.request.get((await img.getAttribute('src'))!)).headers()['content-type']).toBe('image/webp')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

  // The search finds it first, with the same filters a visitor would use.
  const found = await (await page.request.get('/api/cars?_opt=1')).json()
  expect(found.cars[0].id).toBe(`z${rowId}`)

  // Sold: the page answers like any sold car.
  await page.goto(`/admin/vetura/${rowId}`)
  await page.locator('#f-status').selectOption('sold')
  await page.getByRole('button', { name: 'Ruaj', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'shënuar e shitur' })).toBeVisible()
  const sold = await page.request.get(`/api/car/z${rowId}`)
  expect(sold.status()).toBe(404)
  expect(sold.statusText()).toBe('SOLD_OR_REMOVED')

  // Delete: two presses, then the car and its photos are gone.
  const src = `/media/cars/${rowId}/${(await page.locator('.af-photos img').first().getAttribute('src'))!.split('/').pop()}`
  await page.getByRole('button', { name: 'Fshije veturën' }).click()
  await page.getByRole('button', { name: 'Po, fshije përgjithmonë' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByText(model)).toHaveCount(0)
  expect((await page.request.get(src)).status()).toBe(404)

  // Sign out ends the session on the server too.
  await page.getByRole('button', { name: 'Dil' }).click()
  await expect(page).toHaveURL(/\/admin\/login$/)
  expect((await page.request.get('/api/admin/cars')).status()).toBe(401)
})
