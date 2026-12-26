import type { RouterConfig } from '@nuxt/schema'

/**
 * Smooth scrolling for links to a section (#hapat, #kontrolli…), also when the link
 * comes from another page. Reduced motion → jump, as the OS setting asks.
 * Back/Forward restore the old position without animation.
 * A new page starts at the top, without animation, once it has replaced the old one.
 */
/** Allow space for the mobile header and sticky car tabs above the heading. */
function stickyOffset(): number {
  if (!import.meta.client) return 0
  const bar = document.querySelector<HTMLElement>('.c-tabs')
  const header = document.querySelector<HTMLElement>('.h-root')
  const inset = header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0
  return inset + (bar ? bar.offsetHeight + 12 : 0)
}

export default {
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.hash) {
      const reduce = import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      // On another page, wait one frame so the target section exists before scrolling.
      const go = () => ({ el: decodeURIComponent(to.hash), top: 16 + stickyOffset(), behavior: reduce ? 'auto' : 'smooth' } as const)
      return to.path === from.path ? go() : new Promise((r) => requestAnimationFrame(() => r(go())))
    }
    if (to.path !== from.path) {
      // Go to the top only when the new page is on screen. Returning { top: 0 } right away
      // scrolled the OLD page up while the new one was still loading its data.
      const nuxtApp = useNuxtApp()
      return new Promise((resolve) => {
        nuxtApp.hooks.hookOnce('page:finish', () => resolve({ top: 0, behavior: 'instant' }))
      })
    }
  },
} satisfies RouterConfig
