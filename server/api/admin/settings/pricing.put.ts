import { currentPricing, parsePricing } from '#shared/utils/car'

/**
 * PUT /api/admin/settings/pricing { marginPct, transportEur } → the saved numbers.
 * Changes the price of every Encar car on the site at once. 422 INVALID_PRICING when a number is missing or out of range.
 */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const settings = parsePricing(await adminBody(event, 60_000))
  if (!settings) throw createError({ statusCode: 422, statusMessage: 'INVALID_PRICING' })
  savePricing(user.dealerId, user.id, settings)
  return currentPricing()
})
