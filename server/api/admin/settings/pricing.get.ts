import { currentPricing } from '#shared/utils/car'

/** GET /api/admin/settings/pricing → { marginPct, transportEur }: the formula for Encar cars that is in use now. */
export default defineEventHandler((event) => {
  requireUser(event)
  return currentPricing()
})
