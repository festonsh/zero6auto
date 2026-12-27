/** GET /api/admin/cars/12 → { car }. */
export default defineEventHandler((event) => {
  const user = requireUser(event)
  return { car: adminGetCar(user.dealerId, routeId(event, 'id')) }
})
