import { parsePricing, setPricing, type PricingSettings } from '#shared/utils/car'

/**
 * The price formula the dealer set in the panel (table `settings`, key "pricing"). Without a database, without a saved
 * row or with a row that does not pass the check, the numbers written in shared/utils/car.ts stay in use.
 */
const DEALER = 1

/** Reads the saved formula into PRICING. Called once when the server starts (server/plugins/pricing.ts). */
export function loadPricing(): void {
  try {
    const row = ownDb()?.prepare('SELECT value FROM settings WHERE dealer_id = ? AND key = ?').get(DEALER, 'pricing') as { value: string } | undefined
    setPricing(row ? parsePricing(JSON.parse(row.value)) : null)
  } catch (err) {
    console.error('[pricing] could not read the saved formula, the default stays', err)
    setPricing(null)
  }
}

/** Saves the formula and puts it in use at once. Cached cars follow on their next request (withCurrentPrice). */
export function savePricing(dealerId: number, userId: number, settings: PricingSettings): void {
  requireDb().prepare(`
    INSERT INTO settings (dealer_id, key, value, updated_at, updated_by) VALUES (?, 'pricing', ?, ?, ?)
    ON CONFLICT (dealer_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by
  `).run(dealerId, JSON.stringify(settings), Date.now(), userId)
  setPricing(settings)
}
