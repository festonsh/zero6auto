import { MAX_PHOTO_BYTES } from '#shared/utils/ownCar'

/**
 * The two calls the panel makes to AutoScout24, each only when a signed-in dealer asks for one listing.
 * Rules (2026-12-27, the client's decision): one listing per click, never a search page, a list or a timer; the request
 * names itself honestly (no browser identity); only the hosts checked in shared/utils/as24.ts; redirects are not followed.
 * AutoScout24's terms forbid automated reading, and the photos belong to the seller: the panel says so next to the button.
 */
const HEADERS = { 'user-agent': 'zero6auto-panel/1.0 (one listing, on the dealer\'s click)', accept: 'text/html,image/webp,image/jpeg' }

async function get(url: string, maxBytes: number, timeoutMs: number): Promise<Buffer> {
  let res: Response
  try {
    res = await fetch(url, { headers: HEADERS, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'IMPORT_UNREACHABLE' })
  }
  if (res.status === 404 || res.status === 410) throw createError({ statusCode: 422, statusMessage: 'IMPORT_NOT_FOUND' })
  // 3xx = a removed ad sent to a list; 403/429 = the site refuses programs. Neither is worked around.
  if (res.status !== 200) throw createError({ statusCode: 502, statusMessage: res.status === 403 || res.status === 429 ? 'IMPORT_REFUSED' : 'IMPORT_NOT_FOUND' })
  if (Number(res.headers.get('content-length') ?? 0) > maxBytes) throw createError({ statusCode: 422, statusMessage: 'TOO_LARGE' })
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength
    if (size > maxBytes) throw createError({ statusCode: 422, statusMessage: 'TOO_LARGE' })
    chunks.push(Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

/** The HTML of one listing page (address already checked by `as24ListingUrl`). */
export async function fetchAs24Listing(url: string): Promise<string> {
  return (await get(url, 3_000_000, 12_000)).toString('utf8')
}

/** The bytes of one listing photo (address already checked by `as24PhotoUrl`). */
export function fetchAs24Photo(url: string): Promise<Buffer> {
  return get(url, MAX_PHOTO_BYTES, 20_000)
}
