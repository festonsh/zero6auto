import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'

/**
 * Sign-in for the admin panel. No outside service: users and sessions are rows in the site's database.
 * - Passwords: scrypt with a salt per user (hashPassword). The hash names its own parameters, so they can be raised later.
 * - Session: 32 random bytes in an httpOnly, SameSite=Strict cookie; the database keeps only their SHA-256.
 * - Every route under /api/admin except login calls requireUser(); every request that changes something must come
 *   from this site's own pages (sameOrigin).
 * - Wrong passwords are counted per address and per email: after 5 in 15 minutes, sign-in waits out the 15 minutes.
 */

export const SESSION_COOKIE = 'z6_admin'
const SESSION_DAYS = 14
const SCRYPT = { N: 32768, r: 8, p: 1, keylen: 64 }
/** scrypt needs 128 · N · r bytes; Node's default limit (32 MB) is exactly that, so it is set with room to spare. */
const MAXMEM = 128 * SCRYPT.N * SCRYPT.r * 2
export const MIN_PASSWORD = 10

export interface AdminUser { id: number; email: string; name: string; dealerId: number }

/** "scrypt$N$r$p$salt$hash" (salt and hash in base64). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16)
  const hash = scryptSync(password.normalize('NFKC'), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: MAXMEM })
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), hash.toString('base64')].join('$')
}

/** True when `password` is the one `stored` was made from. A malformed `stored` is simply "no". */
export function verifyPassword(password: string, stored: string): boolean {
  const [kind, n, r, p, salt, hash] = stored.split('$')
  if (kind !== 'scrypt' || !salt || !hash) return false
  const N = Number(n), R = Number(r), P = Number(p)
  if (!Number.isInteger(N) || !Number.isInteger(R) || !Number.isInteger(P) || N < 2 || N > 2 ** 20 || R < 1 || R > 32 || P < 1 || P > 16) return false
  try {
    const want = Buffer.from(hash, 'base64')
    const got = scryptSync(password.normalize('NFKC'), Buffer.from(salt, 'base64'), want.length, { N, r: R, p: P, maxmem: 128 * N * R * 2 })
    return want.length === got.length && timingSafeEqual(want, got)
  } catch {
    return false
  }
}

/** A hash that no password matches, checked when the email is unknown so both answers take the same time. */
const DUMMY_HASH = hashPassword(randomBytes(24).toString('base64'))

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

// --- wrong-password counter (memory: a restart forgets it, which is fine for a 15-minute lock) ---
const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILS = 5
const fails = new Map<string, { n: number; until: number }>()

function locked(key: string): boolean {
  const f = fails.get(key)
  if (!f) return false
  if (f.until < Date.now()) { fails.delete(key); return false }
  return f.n >= MAX_FAILS
}
function failed(key: string) {
  if (fails.size > 10_000) fails.clear() // a flood of made-up emails must not grow this without end
  const f = fails.get(key)
  if (f && f.until > Date.now()) f.n++
  else fails.set(key, { n: 1, until: Date.now() + WINDOW_MS })
}

/**
 * Checks an email and password and opens a session. Throws 429 while locked and 401 for any wrong pair
 * (the same answer for an unknown email and a wrong password).
 */
export function signIn(event: H3Event, emailRaw: unknown, passwordRaw: unknown): AdminUser {
  const db = requireDb()
  const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase().slice(0, 200) : ''
  const password = typeof passwordRaw === 'string' ? passwordRaw.slice(0, 500) : ''
  const ipKey = `ip:${getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'}`
  const mailKey = `mail:${email}`
  if (locked(ipKey) || locked(mailKey)) throw createError({ statusCode: 429, statusMessage: 'TOO_MANY_ATTEMPTS' })

  const row = db.prepare('SELECT id, email, name, dealer_id, password_hash FROM users WHERE email = ?').get(email) as
    { id: number; email: string; name: string; dealer_id: number; password_hash: string } | undefined
  const ok = verifyPassword(password, row?.password_hash ?? DUMMY_HASH) && !!row
  if (!ok) {
    failed(ipKey)
    failed(mailKey)
    throw createError({ statusCode: 401, statusMessage: 'WRONG_LOGIN' })
  }
  fails.delete(mailKey)

  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now)
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), row.id, now, now + SESSION_DAYS * 86_400_000)
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    // Local development runs on http://localhost, where a Secure cookie is not stored by every browser.
    secure: !import.meta.dev,
    path: '/',
    maxAge: SESSION_DAYS * 86_400,
  })
  return { id: row.id, email: row.email, name: row.name, dealerId: row.dealer_id }
}

/** Ends the session of this request (the row and the cookie). */
export function signOut(event: H3Event) {
  const token = getCookie(event, SESSION_COOKIE)
  if (token) ownDb()?.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}

/** The signed-in user of this request, or null. */
export function currentUser(event: H3Event): AdminUser | null {
  const token = getCookie(event, SESSION_COOKIE)
  const db = ownDb()
  if (!token || !db || token.length > 100) return null
  const row = db.prepare(`
    SELECT u.id, u.email, u.name, u.dealer_id FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha256(token), Date.now()) as
    { id: number; email: string; name: string; dealer_id: number } | undefined
  return row ? { id: row.id, email: row.email, name: row.name, dealerId: row.dealer_id } : null
}

/**
 * True when the request was sent by a page of this site. Browsers add `Sec-Fetch-Site` to every request and
 * `Origin` to every POST/PUT/DELETE; a form or script on another site cannot fake either.
 */
export function sameOrigin(event: H3Event): boolean {
  const site = getRequestHeader(event, 'sec-fetch-site')
  if (site) return site === 'same-origin'
  const origin = getRequestHeader(event, 'origin')
  if (!origin) return false
  try {
    return new URL(origin).host === getRequestHost(event, { xForwardedHost: true })
  } catch {
    return false
  }
}

/**
 * Guard for every admin route: 503 without a database, 403 for a changing request from elsewhere, 401 when not
 * signed in. Answers are never cached.
 */
export function requireUser(event: H3Event): AdminUser {
  requireDb()
  setResponseHeader(event, 'cache-control', 'no-store')
  if (event.method !== 'GET' && event.method !== 'HEAD' && !sameOrigin(event)) {
    throw createError({ statusCode: 403, statusMessage: 'FOREIGN_REQUEST' })
  }
  const user = currentUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'NOT_SIGNED_IN' })
  return user
}

/**
 * The JSON body of an admin request. Refuses a body without a stated size or larger than `maxBytes`
 * (a car with every field filled is about 3 KB), so a signed-in browser cannot be used to fill the memory.
 */
export async function adminBody(event: H3Event, maxBytes = 100_000): Promise<unknown> {
  const size = Number(getRequestHeader(event, 'content-length'))
  if (!Number.isFinite(size)) throw createError({ statusCode: 411, statusMessage: 'LENGTH_REQUIRED' })
  if (size > maxBytes) throw createError({ statusCode: 413, statusMessage: 'TOO_LARGE' })
  return readBody(event)
}

/** A positive whole number from the route ("/cars/12"), or 404. */
export function routeId(event: H3Event, name: string): number {
  const raw = getRouterParam(event, name) ?? ''
  if (!/^[1-9]\d{0,8}$/.test(raw)) throw createError({ statusCode: 404, statusMessage: 'NOT_FOUND' })
  return Number(raw)
}
