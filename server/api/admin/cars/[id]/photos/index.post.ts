import { MAX_PHOTO_BYTES } from '#shared/utils/ownCar'

/**
 * POST /api/admin/cars/12/photos (multipart, one file in the field "photo") → { car }
 * One photo per request, so the panel can show progress and one bad file does not lose the others.
 * 413 over 20 MB, 422 NOT_A_PHOTO when the bytes are not an image, 422 TOO_MANY_PHOTOS at 40.
 */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const id = routeId(event, 'id')
  const size = Number(getRequestHeader(event, 'content-length'))
  if (!Number.isFinite(size)) throw createError({ statusCode: 411, statusMessage: 'LENGTH_REQUIRED' })
  if (size > MAX_PHOTO_BYTES + 10_000) throw createError({ statusCode: 413, statusMessage: 'TOO_LARGE' })
  const parts = await readMultipartFormData(event).catch(() => null)
  const photo = parts?.find((p) => p.name === 'photo' && p.data?.length)
  if (!photo) throw createError({ statusCode: 422, statusMessage: 'NOT_A_PHOTO' })
  return { car: await adminAddPhoto(user.dealerId, id, photo.data) }
})
