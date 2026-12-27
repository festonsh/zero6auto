/** POST /api/admin/logout → { ok: true }. Ends this browser's session. */
export default defineEventHandler((event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  if (!sameOrigin(event)) throw createError({ statusCode: 403, statusMessage: 'FOREIGN_REQUEST' })
  signOut(event)
  return { ok: true }
})
