/** Admin pages: only for a signed-in user. Everyone else lands on the sign-in page. */
export default defineNuxtRouteMiddleware(async () => {
  const { load } = useAdmin()
  if (!(await load())) return navigateTo('/admin/login')
})
