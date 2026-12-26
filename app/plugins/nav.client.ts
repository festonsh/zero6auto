/**
 * Marks the document once the visitor has moved to another page inside the site, so the
 * page fade (main.css, `html.has-nav main > *`) runs on those moves only and never delays
 * the first paint of the server-rendered page. Also marks when the app is interactive.
 */
export default defineNuxtPlugin((nuxtApp) => {
  // `data-ready` = the app is interactive (buttons and links are wired). The e2e tests wait
  // for it, so a click is never sent to server HTML that is not hydrated yet.
  nuxtApp.hook('app:suspense:resolve', () => { document.documentElement.dataset.ready = '1' })
  useRouter().afterEach((to, from) => {
    if (from.matched.length && to.path !== from.path) document.documentElement.classList.add('has-nav')
  })
})
