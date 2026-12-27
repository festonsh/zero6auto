import { currentPricing, parsePricing, setPricing, type PricingSettings } from '#shared/utils/car'

/**
 * The price formula can be changed in the panel, so neither the page renderer nor the browser may use the numbers built
 * into their code. The server hands the numbers in use to each request (server/plugins/pricing.ts); they are put into
 * this side's PRICING and into the page, and the browser takes them from the page before anything renders.
 */
export default defineNuxtPlugin({
  name: 'pricing',
  enforce: 'pre',
  setup() {
    const pricing = useState<PricingSettings>('pricing', () => parsePricing(useRequestEvent()?.context.pricing) ?? currentPricing())
    setPricing(pricing.value)
  },
})
