import { currentPricing } from '#shared/utils/car'

/**
 * The dealer's price formula is read from the database before the first request is answered, and every request carries
 * the numbers in use (`event.context.pricing`). The pages need that: the code that renders a page on the server can hold
 * its own copy of shared/utils/car.ts, which a change saved in the panel would not reach (app/plugins/pricing.ts).
 */
export default defineNitroPlugin((nitro) => {
  loadPricing()
  nitro.hooks.hook('request', (event) => { event.context.pricing = currentPricing() })
})
