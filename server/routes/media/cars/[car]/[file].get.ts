import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * GET /media/cars/12/<32 hex>-960.webp → a photo of an own car (written by adminAddPhoto).
 * Both parts of the path must have exactly the stored form, so nothing outside the uploads folder can be read.
 * A photo never changes under its name: browsers may keep it for a year.
 */
export default defineEventHandler(async (event) => {
  const car = getRouterParam(event, 'car') ?? ''
  const file = getRouterParam(event, 'file') ?? ''
  if (!/^[1-9]\d{0,8}$/.test(car) || !/^[a-f0-9]{32}-(320|640|960|1600)\.webp$/.test(file)) {
    throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  }
  const path = join(uploadsDir(), car, file)
  const info = await stat(path).catch(() => null)
  if (!info?.isFile()) throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  setResponseHeaders(event, {
    'content-type': 'image/webp',
    'content-length': info.size,
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  })
  return sendStream(event, createReadStream(path))
})
