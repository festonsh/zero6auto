/** DELETE /api/admin/cars/12 → { ok: true }. Removes the car and its photos for good. */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  await adminDeleteCar(user.dealerId, routeId(event, 'id'))
  return { ok: true }
})
