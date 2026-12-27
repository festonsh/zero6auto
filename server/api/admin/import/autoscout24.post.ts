import { as24ListingUrl, parseAs24Listing } from '#shared/utils/as24'

/**
 * POST /api/admin/import/autoscout24 { url } → { data, photos, missing }
 * Reads one AutoScout24 listing for the car form. Nothing is saved: the dealer checks the form and saves it.
 * 422 IMPORT_BAD_URL (not a listing address we read), 422 IMPORT_NOT_FOUND (ad removed or page without a listing),
 * 502 IMPORT_REFUSED / IMPORT_UNREACHABLE.
 */
export default defineEventHandler(async (event) => {
  requireUser(event)
  const url = as24ListingUrl((await adminBody(event, 2_000) as { url?: unknown } | null)?.url)
  if (!url) throw createError({ statusCode: 422, statusMessage: 'IMPORT_BAD_URL' })
  const found = parseAs24Listing(await fetchAs24Listing(url))
  if (!found) throw createError({ statusCode: 422, statusMessage: 'IMPORT_NOT_FOUND' })
  return found
})
