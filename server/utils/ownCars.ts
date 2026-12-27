import { randomBytes } from 'node:crypto'
import { mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp, { type Sharp } from 'sharp'
import type { CarDetail, CarSummary } from '#shared/utils/car'
import {
  MAX_PHOTOS, PHOTO_WIDTHS, emptyOwnCar, filterOwnCars, ownPhotoUrl, ownToDetail, ownToSummary,
  type AdminCar, type OwnCarData, type OwnPhoto, type OwnStatus,
} from '#shared/utils/ownCar'
import type { SearchFilters } from '#shared/utils/search'

/**
 * The dealer's own cars in the database (server/utils/db.ts) and their photos on disk. The only code that reads or
 * writes them: the admin routes (/api/admin/…) change them, the public routes read the published ones.
 */

interface CarRow { id: number; status: OwnStatus; data: string; created_at: number; updated_at: number }

/** Stored JSON → OwnCarData. Fields added after the car was saved take their empty value. */
function dataOf(row: CarRow): OwnCarData {
  let saved: Partial<OwnCarData> = {}
  try {
    saved = JSON.parse(row.data) as Partial<OwnCarData>
  } catch (err) {
    console.error(`[own-cars] car ${row.id} holds unreadable data`, err)
  }
  return { ...emptyOwnCar(), ...saved, status: row.status }
}

function photosOf(carId: number): OwnPhoto[] {
  return requireDb().prepare('SELECT id, file FROM car_photos WHERE car_id = ? ORDER BY position, id').all(carId) as unknown as OwnPhoto[]
}

function toAdmin(row: CarRow): AdminCar {
  return {
    id: row.id,
    publicId: `z${row.id}`,
    data: dataOf(row),
    photos: photosOf(row.id).map((p) => ({ ...p, url: ownPhotoUrl(row.id, p.file, 960), thumb: ownPhotoUrl(row.id, p.file, 320) })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// --- admin ---

export function adminListCars(dealerId: number): AdminCar[] {
  const rows = requireDb().prepare('SELECT id, status, data, created_at, updated_at FROM cars WHERE dealer_id = ? ORDER BY updated_at DESC')
    .all(dealerId) as unknown as CarRow[]
  return rows.map(toAdmin)
}

/** One car of this dealer; 404 when it does not exist or belongs to another dealer. */
export function adminGetCar(dealerId: number, id: number): AdminCar {
  const row = requireDb().prepare('SELECT id, status, data, created_at, updated_at FROM cars WHERE id = ? AND dealer_id = ?')
    .get(id, dealerId) as unknown as CarRow | undefined
  if (!row) throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  return toAdmin(row)
}

export function adminCreateCar(dealerId: number, userId: number, data: OwnCarData): AdminCar {
  const now = Date.now()
  const { lastInsertRowid } = requireDb()
    .prepare('INSERT INTO cars (dealer_id, status, data, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)')
    .run(dealerId, data.status, JSON.stringify(data), now, now, userId)
  changed()
  return adminGetCar(dealerId, Number(lastInsertRowid))
}

export function adminUpdateCar(dealerId: number, userId: number, id: number, data: OwnCarData): AdminCar {
  adminGetCar(dealerId, id)
  requireDb().prepare('UPDATE cars SET status = ?, data = ?, updated_at = ?, updated_by = ? WHERE id = ? AND dealer_id = ?')
    .run(data.status, JSON.stringify(data), Date.now(), userId, id, dealerId)
  changed()
  return adminGetCar(dealerId, id)
}

/** Removes the car, its photo rows and its photo files. */
export async function adminDeleteCar(dealerId: number, id: number): Promise<void> {
  adminGetCar(dealerId, id)
  requireDb().prepare('DELETE FROM cars WHERE id = ? AND dealer_id = ?').run(id, dealerId)
  changed()
  await rm(join(uploadsDir(), String(id)), { recursive: true, force: true })
}

/**
 * Stores one uploaded photo: the bytes are decoded as an image (anything else is refused), turned upright, stripped
 * of the camera's data (place, device) and saved as WebP in PHOTO_WIDTHS. The file name is made here, never taken
 * from the upload.
 */
export async function adminAddPhoto(dealerId: number, carId: number, bytes: Buffer): Promise<AdminCar> {
  const car = adminGetCar(dealerId, carId)
  if (car.photos.length >= MAX_PHOTOS) throw createError({ statusCode: 422, statusMessage: 'TOO_MANY_PHOTOS' })

  let source: Sharp
  try {
    source = sharp(bytes, { failOn: 'error', limitInputPixels: 80_000_000 }).rotate()
    const meta = await source.metadata()
    if (!meta.width || !meta.height || !['jpeg', 'png', 'webp', 'heif', 'avif'].includes(meta.format ?? '')) throw new Error('not a photo')
  } catch {
    throw createError({ statusCode: 422, statusMessage: 'NOT_A_PHOTO' })
  }

  const file = randomBytes(16).toString('hex')
  const dir = join(uploadsDir(), String(carId))
  await mkdir(dir, { recursive: true })
  const written: string[] = []
  try {
    for (const width of PHOTO_WIDTHS) {
      const out = await source.clone().resize({ width, withoutEnlargement: true }).webp({ quality: width <= 640 ? 74 : 80 }).toBuffer()
      const path = join(dir, `${file}-${width}.webp`)
      await writeFile(path, out)
      written.push(path)
    }
  } catch (err) {
    await Promise.all(written.map((p) => unlink(p).catch(() => {})))
    console.error('[own-cars] a photo could not be stored', err)
    throw createError({ statusCode: 422, statusMessage: 'NOT_A_PHOTO' })
  }
  const db = requireDb()
  const next = (db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM car_photos WHERE car_id = ?').get(carId) as { n: number }).n
  db.prepare('INSERT INTO car_photos (car_id, file, position, created_at) VALUES (?, ?, ?, ?)').run(carId, file, next, Date.now())
  changed()
  return adminGetCar(dealerId, carId)
}

export async function adminDeletePhoto(dealerId: number, carId: number, photoId: number): Promise<AdminCar> {
  const car = adminGetCar(dealerId, carId)
  const photo = car.photos.find((p) => p.id === photoId)
  if (!photo) throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  requireDb().prepare('DELETE FROM car_photos WHERE id = ? AND car_id = ?').run(photoId, carId)
  changed()
  await Promise.all(PHOTO_WIDTHS.map((w) => unlink(join(uploadsDir(), String(carId), `${photo.file}-${w}.webp`)).catch(() => {})))
  return adminGetCar(dealerId, carId)
}

/** Puts the photos in the given order (the first one is the card's photo). `order` must name every photo once. */
export function adminOrderPhotos(dealerId: number, carId: number, order: unknown): AdminCar {
  const car = adminGetCar(dealerId, carId)
  const ids = Array.isArray(order) ? order.filter((n): n is number => Number.isInteger(n)) : []
  const have = new Set(car.photos.map((p) => p.id))
  if (ids.length !== have.size || new Set(ids).size !== ids.length || !ids.every((n) => have.has(n))) {
    throw createError({ statusCode: 422, statusMessage: 'BAD_ORDER' })
  }
  const db = requireDb()
  const set = db.prepare('UPDATE car_photos SET position = ? WHERE id = ? AND car_id = ?')
  db.exec('BEGIN')
  try {
    ids.forEach((id, position) => set.run(position, id, carId))
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  changed()
  return adminGetCar(dealerId, carId)
}

// --- public ---

interface PublicCar { rowId: number; data: OwnCarData; summary: CarSummary; photos: OwnPhoto[] }
let published: PublicCar[] | null = null
/** Called after every change: the next public read loads the list again. */
function changed() { published = null }

/** Every published car, newest first. Kept in memory until an admin changes something. Empty without a database. */
function publishedCars(): PublicCar[] {
  if (published) return published
  const db = ownDb()
  if (!db) return []
  const rows = db.prepare(`SELECT id, status, data, created_at, updated_at FROM cars WHERE status = 'published' ORDER BY updated_at DESC`)
    .all() as unknown as CarRow[]
  published = rows.map((row) => {
    const data = dataOf(row)
    const photos = photosOf(row.id)
    return { rowId: row.id, data, summary: ownToSummary(row.id, data, photos), photos }
  })
  return published
}

/** The published own cars that match a search, in the search's order. */
export function ownCarsFor(filters: SearchFilters): CarSummary[] {
  return filterOwnCars(publishedCars(), filters).map((c) => c.summary)
}

/**
 * The public car page of an own car. A draft does not exist for visitors (404 NOT_FOUND); a sold car answers like a
 * sold Encar car (404 SOLD_OR_REMOVED), so old links and saved cars say "u shit".
 */
export function ownCarDetail(rowId: number): CarDetail {
  const db = ownDb()
  const row = db?.prepare('SELECT id, status, data, created_at, updated_at FROM cars WHERE id = ?').get(rowId) as unknown as CarRow | undefined
  if (!row || row.status === 'draft') throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  if (row.status === 'sold') throw createError({ statusCode: 404, statusMessage: 'SOLD_OR_REMOVED' })
  return ownToDetail(row.id, dataOf(row), photosOf(row.id))
}
