import type { Ref } from 'vue'

/**
 * True once the element has scrolled into view (it stays true). Used to start a section's animation when the
 * visitor reaches it, with an IntersectionObserver: no scroll listener and no layout reads.
 *
 * @param target     Element to watch.
 * @param rootMargin Observer margin; the default waits until a fifth of the screen height is past the element's top.
 * @returns a ref that turns true the first time the element is in view (at once when the browser has no observer).
 */
export function useInView(target: Ref<HTMLElement | undefined>, rootMargin = '0px 0px -20% 0px'): Ref<boolean> {
  const seen = ref(false)
  let io: IntersectionObserver | undefined
  onMounted(() => {
    if (!target.value || !('IntersectionObserver' in window)) {
      seen.value = true
      return
    }
    io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen.value = true
        io?.disconnect()
      }
    }, { rootMargin })
    io.observe(target.value)
  })
  onBeforeUnmount(() => io?.disconnect())
  return seen
}

/** True when the visitor asked the system for less motion: animations then show their end state at once. */
export function prefersLessMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
