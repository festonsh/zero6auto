/** GET /api/admin/cars → { cars: AdminCar[] }, last changed first. Every status, drafts included. */
export default defineEventHandler((event) => {
  const user = requireUser(event)
  return { cars: adminListCars(user.dealerId) }
})
