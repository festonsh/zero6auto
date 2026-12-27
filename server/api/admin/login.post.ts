/**
 * POST /api/admin/login { email, password } → { user }
 * 401 WRONG_LOGIN for any wrong pair, 429 TOO_MANY_ATTEMPTS after 5 wrong tries in 15 minutes, 403 from another site.
 */
export default defineEventHandler(async (event) => {
  requireDb()
  setResponseHeader(event, 'cache-control', 'no-store')
  if (!sameOrigin(event)) throw createError({ statusCode: 403, statusMessage: 'FOREIGN_REQUEST' })
  const body = (await adminBody(event, 2000)) as { email?: unknown; password?: unknown } | null
  return { user: signIn(event, body?.email, body?.password) }
})
