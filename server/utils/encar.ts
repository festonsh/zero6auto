import type { H3Event } from 'h3'

/**
 * The only place that talks to api.encar-api.com. The key stays on the server.
 * Quota: 5,000 requests/day for all calls together (plan since 2026-12-30). Callers are cached for ENCAR_CACHE_S, so identical searches within that window cost nothing.
 */
/**
 * Calls kept for what only Encar can answer (a car page opened directly). Below this, optional
 * calls (live counts while typing, similar cars) are refused without calling Encar.
 */
/**
 * How long an Encar answer is reused, in seconds: 2 hours. The provider's public terms say 10 minutes; the client
 * was told by encar-api.com on 2026-12-25 that keeping answers longer, until the quota resets, is fine.
 */
export const ENCAR_CACHE_S = 2 * 60 * 60

export const QUOTA_RESERVE = 250

/** Calls left today, from Encar's x-ratelimit-remaining header. Null until a call was made today. */
const quota = { left: null as number | null, day: '' }
const utcDay = () => new Date().toISOString().slice(0, 10)
export function callsLeft(): number | null {
  return quota.day === utcDay() ? quota.left : null
}
function noteCallsLeft(left: number) {
  quota.left = left
  quota.day = utcDay()
}

/** Crawlers, link previews and scripts (shared/utils/bots.ts). A request without a user agent counts as one. */
export function isBot(event: H3Event): boolean {
  return isBotUa(getRequestHeader(event, 'user-agent'))
}
/** New Encar calls made for crawlers today. Cached answers do not count: they cost nothing. */
const botCalls = { n: 0, day: '' }

/**
 * New Encar calls per visitor address in the running hour. A browser user agent is easy to fake, and every
 * new filter value or car id is a new call, so without this one script can spend the whole day's quota.
 */
const ipCalls = new Map<string, { n: number; until: number }>()
const HOUR_MS = 60 * 60 * 1000

/** After a 429 that did not say "0 left" (a burst limit): no calls until this time. */
let pausedUntil = 0
/** With 0 left, one call is still tried this often, so a wrong 0 (plan upgrade, burst limit) corrects itself. */
const PROBE_MS = 15 * 60 * 1000
let lastProbe = 0

/** A positive whole number from the runtime config, else the fallback ('' and "abc" must not mean 0 or "no limit"). */
function limitOf(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback
}

/**
 * @param options.optional The page works without this answer: refused once only the reserve is left.
 */
export async function encarFetch<T>(
  event: H3Event, path: string, query: Record<string, string> = {}, options: { optional?: boolean } = {},
): Promise<T> {
  const { encarApiKey, encarBaseUrl, encarBotCalls, encarIpCalls } = useRuntimeConfig(event)
  if (!encarApiKey) {
    throw createError({ statusCode: 500, statusMessage: 'NUXT_ENCAR_API_KEY is not set' })
  }
  const now = Date.now()
  if (now < pausedUntil) {
    throw createError({ statusCode: 429, statusMessage: 'QUOTA_RESERVED' })
  }
  const left = callsLeft()
  if (left === 0 && now - lastProbe > PROBE_MS && !options.optional) {
    lastProbe = now // let this one call through: its answer says whether 0 is still true
  } else if (left !== null && (left === 0 || (options.optional && left <= QUOTA_RESERVE))) {
    throw createError({ statusCode: 429, statusMessage: left === 0 ? 'DAILY_LIMIT_REACHED' : 'QUOTA_RESERVED' })
  }

  // Crawlers get a small share of the day (NUXT_ENCAR_BOT_CALLS); after it they get 429 = "come back later".
  if (isBot(event)) {
    if (botCalls.day !== utcDay()) { botCalls.n = 0; botCalls.day = utcDay() }
    if (botCalls.n >= limitOf(encarBotCalls, 500)) {
      setResponseHeader(event, 'retry-after', 3600) // tells a crawler to come back, not to drop the page
      throw createError({ statusCode: 429, statusMessage: 'QUOTA_RESERVED' })
    }
    botCalls.n++
  } else {
    // Everyone else: a limit of new calls per address and hour (NUXT_ENCAR_IP_CALLS, 0 = off).
    const cap = limitOf(encarIpCalls, 120)
    const ip = getRequestIP(event, { xForwardedFor: true })
    if (cap > 0 && ip) {
      let seen = ipCalls.get(ip)
      if (!seen || seen.until < now) {
        if (ipCalls.size > 5000) for (const [k, v] of ipCalls) if (v.until < now) ipCalls.delete(k)
        ipCalls.set(ip, (seen = { n: 0, until: now + HOUR_MS }))
      }
      if (seen.n >= cap) {
        setResponseHeader(event, 'retry-after', Math.ceil((seen.until - now) / 1000))
        throw createError({ statusCode: 429, statusMessage: 'TOO_MANY_REQUESTS' })
      }
      seen.n++
    }
  }

  try {
    const res = await $fetch.raw<T>(path, {
      baseURL: encarBaseUrl,
      query,
      headers: { 'x-api-key': encarApiKey },
      timeout: 15_000,
    })
    const remaining = res.headers.get('x-ratelimit-remaining')
    if (remaining !== null && Number.isFinite(Number(remaining))) {
      noteCallsLeft(Number(remaining))
      console.info(`[encar] ${path} ok, ${remaining} calls left today`)
    }
    return res._data as T
  } catch (err: any) {
    const status: number = err?.response?.status ?? 502
    const code: string | undefined = err?.data?.code
    if (status === 404) {
      throw createError({
        statusCode: 404,
        statusMessage: code === 'SOLD_OR_REMOVED' ? 'SOLD_OR_REMOVED' : 'NOT_FOUND',
      })
    }
    if (status === 429) {
      // Only "0 left" means the day is spent. Any other 429 is a short limit: pause a minute, not until midnight.
      const remaining = err?.response?.headers?.get?.('x-ratelimit-remaining')
      if (remaining === null || remaining === undefined || Number(remaining) === 0) {
        noteCallsLeft(0)
        throw createError({ statusCode: 429, statusMessage: 'DAILY_LIMIT_REACHED' })
      }
      noteCallsLeft(Number(remaining))
      pausedUntil = Date.now() + 60_000
      throw createError({ statusCode: 429, statusMessage: 'QUOTA_RESERVED' })
    }
    console.error(`[encar] ${path} failed with ${status}`)
    throw createError({ statusCode: 502, statusMessage: 'ENCAR_UNAVAILABLE' })
  }
}

/** Stable cache key from a query object: same filters in another order = same key. */
export function cacheKey(prefix: string, query: Record<string, string>): string {
  return prefix + ':' + Object.keys(query).sort().map((k) => `${k}=${query[k]}`).join('&')
}
