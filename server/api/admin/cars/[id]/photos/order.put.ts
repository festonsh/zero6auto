/** PUT /api/admin/cars/12/photos/order { order: number[] } → { car }. The first photo is the one on the card. */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const body = (await adminBody(event, 5000)) as { order?: unknown } | null
  return { car: adminOrderPhotos(user.dealerId, routeId(event, 'id'), body?.order) }
})
