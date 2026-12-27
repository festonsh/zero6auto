/**
 * GET /api/admin/me → { user: AdminUser | null, available: boolean }
 * `available: false`: this host has no database (see server/utils/db.ts), so the panel cannot be used here.
 */
export default defineEventHandler((event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  return { user: currentUser(event), available: ownDb() !== null }
})
