import { validateOwnCar } from '#shared/utils/ownCar'

/** PUT /api/admin/cars/12 (OwnCarData) → { car }. 422 with `data.errors` when a field is wrong. */
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const id = routeId(event, 'id')
  const checked = validateOwnCar(await adminBody(event))
  if (!checked.ok) throw createError({ statusCode: 422, statusMessage: 'INVALID_CAR', data: { errors: checked.errors } })
  if (checked.value.status === 'published' && !adminGetCar(user.dealerId, id).photos.length) {
    throw createError({ statusCode: 422, statusMessage: 'INVALID_CAR', data: { errors: { status: 'Shtoni së paku një foto para publikimit.' } } })
  }
  return { car: adminUpdateCar(user.dealerId, user.id, id, checked.value) }
})
