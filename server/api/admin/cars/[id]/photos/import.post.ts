import { as24PhotoUrl } from '#shared/utils/as24'

/**
 * POST /api/admin/cars/12/photos/import { url } → { car }
 * Adds one photo of an imported listing: fetched from AutoScout24's photo host only, then stored like an uploaded photo
 * (decoded, camera data removed, our four sizes). One photo per request, like the upload.
 * 422 IMPORT_BAD_URL, NOT_A_PHOTO, TOO_MANY_PHOTOS; 502 when the photo host does not answer.
 */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const id = routeId(event, 'id')
  const url = as24PhotoUrl((await adminBody(event, 2_000) as { url?: unknown } | null)?.url)
  if (!url) throw createError({ statusCode: 422, statusMessage: 'IMPORT_BAD_URL' })
  adminGetCar(user.dealerId, id) // 404 before any outside call
  return { car: await adminAddPhoto(user.dealerId, id, await fetchAs24Photo(url)) }
})
