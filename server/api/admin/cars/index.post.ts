import { validateOwnCar } from '#shared/utils/ownCar'

/** POST /api/admin/cars (OwnCarData) → { car }. 422 with `data.errors` (one message per field) when a field is wrong. */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const checked = validateOwnCar(await adminBody(event))
  if (!checked.ok) throw createError({ statusCode: 422, statusMessage: 'INVALID_CAR', data: { errors: checked.errors } })
  // A car cannot be public before it has a photo, and a new car has none yet.
  if (checked.value.status === 'published') {
    throw createError({ statusCode: 422, statusMessage: 'INVALID_CAR', data: { errors: { status: 'Shtoni së paku një foto para publikimit.' } } })
  }
  return { car: adminCreateCar(user.dealerId, user.id, checked.value) }
})
