/** DELETE /api/admin/cars/12/photos/7 → { car }. */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  return { car: await adminDeletePhoto(user.dealerId, routeId(event, 'id'), routeId(event, 'photo')) }
})
