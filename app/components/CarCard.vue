<script setup lang="ts">
import type { CarSummary } from '#shared/utils/car'

/**
 * One car, as a grid card (default) or a list row. Prices follow PRICING in
 * shared/utils/car.ts: under the price, a row for the transport to Kosovo and one for the estimated customs.
 */
/** eager: in the first screen, load at once. priority: the page's main image (LCP), fetched first. */
// still: no entrance animation (cards inside a slider: they must not rise from below while the row is moved sideways).
const props = withDefaults(defineProps<{ car: CarSummary; eager?: boolean; priority?: boolean; layout?: 'grid' | 'list'; still?: boolean }>(), { layout: 'grid' })
const fav = useFavourites()
const saved = computed(() => fav.has(props.car.id))
const name = computed(() => `${props.car.make} ${props.car.model}`.trim())
const to = computed(() => `/vetura/${props.car.id}`)
const tag = computed(() =>
  props.car.priceDropEur ? { text: `Çmimi u ul ${formatEur(props.car.priceDropEur)}`, hot: true }
  : props.car.badges[0] ? { text: props.car.badges[0], hot: false } : null,
)
const breakdown = PRICING.showBreakdown
/** What Encar marks on the listing (warranty, inspection, history), without the leading "Me": "Garancion". */
const marks = computed(() => props.car.badges.slice(0, 3).map((b) => { const t = b.replace(/^Me /, ''); return t.charAt(0).toUpperCase() + t.slice(1) }))
/** The price before the seller lowered it, when Encar reports a drop. */
// The drop is the Korean one (own cars: the dealer's); the old price on the site moved by the same share as the price.
const wasEur = computed(() => (props.car.priceDropEur ? props.car.priceEur + Math.round(props.car.priceDropEur * (props.car.own ? 1 : 1 + marginRateFor(props.car.make, props.car.model))) : null))

/**
 * Opening a car. The card hands its data to the car page (useState 'car-preview'), which then
 * shows at once and loads the rest behind it. Where the browser supports view transitions, the
 * photo flies from the card into the gallery: we start the transition ourselves (not Nuxt's
 * global option), because a transition freezes the screen until the new page is ready, and only
 * a page opened from a card is ready at once. New tab / new window clicks are left alone.
 * Runs in the capture phase, before the link's own handler navigates.
 */
const preview = useState<CarSummary | null>('car-preview', () => null)
const opening = ref(false)
const route = useRoute()
const nuxtApp = useNuxtApp()
function onOpen(e: MouseEvent) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  if (route.path === to.value) return
  preview.value = props.car
  opening.value = true
  const media = root.value?.querySelector<HTMLElement>('.cc-media')
  if (!document.startViewTransition || !media || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  e.preventDefault()
  // One element per name: this card's photo is the one that moves; a gallery already on screen
  // (opening a similar car from a car page) steps aside.
  document.querySelector<HTMLElement>('.c-gallery')?.style.setProperty('view-transition-name', 'none')
  media.style.viewTransitionName = 'car-photo'
  document.startViewTransition(async () => {
    const shown = new Promise<void>((resolve) => {
      const off = nuxtApp.hook('page:finish', () => { off(); resolve() })
      setTimeout(resolve, 1500) // never hold the frozen screen longer than this
    })
    await navigateTo(to.value)
    await shown
    window.scrollTo({ top: 0, behavior: 'instant' })
    // The gallery shows the card's photo, which is cached: wait for it so the photo lands on a picture.
    await document.querySelector<HTMLImageElement>('.c-gallery img')?.decode().catch(() => {})
  })
}
// The page is replaced on success; only a failed or cancelled move has to reset the card.
const stopError = useRouter().onError(() => { opening.value = false })
const stopFinish = nuxtApp.hook('page:finish', () => { opening.value = false })
onBeforeUnmount(() => { stopError(); stopFinish() })

/**
 * Cards below the fold fade up when they scroll into view. Cards already on screen when
 * the server HTML arrives are left as they are (no flash); without JS nothing is hidden.
 */
const root = ref<HTMLElement | null>(null)

// Hover: a small round mark with the car's brand logo in grey follows the pointer over the photo (mouse only; touch and reduced
// motion get none). The logo is rendered at the first hover, so phones and untouched cards never load it.
// A make we have no logo for gets an arrow instead.
const hovered = ref(false)
const hasLogo = computed(() => !!BRAND_LOGOS[props.car.make])
const media = ref<{ $el: HTMLElement } | null>(null)
let chipFrame = 0
/** Moves the mark to the pointer: one layout read and one style write per frame. */
function onMediaMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  hovered.value = true
  cancelAnimationFrame(chipFrame)
  chipFrame = requestAnimationFrame(() => {
    const el = media.value?.$el
    if (!el) return
    const box = el.getBoundingClientRect()
    el.style.setProperty('--x', `${e.clientX - box.left}px`)
    el.style.setProperty('--y', `${e.clientY - box.top}px`)
  })
}
onBeforeUnmount(() => cancelAnimationFrame(chipFrame))
const reveal = ref<'idle' | 'wait' | 'in'>('idle')
const delay = ref(0)
let seen: IntersectionObserver | null = null
onMounted(() => {
  const el = root.value
  if (props.still || !el || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const box = el.getBoundingClientRect()
  if (useNuxtApp().isHydrating && box.top < window.innerHeight) return
  // Cards of one row come in one after the other, left to right.
  delay.value = Math.min(3, Math.round((box.left / Math.max(1, window.innerWidth)) * 3)) * 80
  reveal.value = 'wait'
  seen = new IntersectionObserver((entries) => {
    if (entries.some((x) => x.isIntersecting)) { reveal.value = 'in'; seen?.disconnect() }
  }, { rootMargin: '0px 0px -8% 0px' })
  seen.observe(el)
})
onBeforeUnmount(() => seen?.disconnect())
</script>

<template>
  <article
    ref="root" class="cc card" :class="[`cc--${layout}`, `is-${reveal}`, { opening }]" :data-car-id="car.id"
    :style="`--d: ${delay}ms`" :aria-busy="opening"
  >
    <NuxtLink ref="media" :to="to" class="cc-media" tabindex="-1" aria-hidden="true" @click.capture="onOpen" @pointermove="onMediaMove">
      <img
        v-if="car.image" :src="photoAt(car.image, 640, 400)" :srcset="photoSrcset(car.image, [480, 640])"
        :sizes="layout === 'list' ? '(max-width: 680px) 92vw, 220px' : '(max-width: 680px) 92vw, (max-width: 1300px) 45vw, 30vw'"
        alt="" referrerpolicy="no-referrer" decoding="async" width="640" height="400"
        :loading="eager ? 'eager' : 'lazy'" :fetchpriority="priority ? 'high' : undefined"
      >
      <span v-if="tag && layout === 'grid'" class="cc-tag" :class="{ hot: tag.hot }">{{ $tr(tag.text) }}</span>
      <span v-if="car.own" class="cc-origin"><OriginFlag :own="car.own" /></span>
      <span v-if="layout === 'grid'" class="cc-view">
        <template v-if="hovered">
          <span v-if="hasLogo" class="cc-view-logo"><BrandLogo :name="car.make" :size="18" /></span>
          <AppIcon v-else name="arrow" :size="16" class="cc-view-arrow" />
        </template>
      </span>
      <span v-if="opening" class="cc-wait"><span class="spin" /></span>
    </NuxtLink>
    <ClientOnly v-if="layout === 'grid'">
      <button
        type="button" class="cc-heart" :aria-pressed="saved" :aria-label="$tr(`Ruaj ${name}`)"
        @click="fav.toggle(car.id)"
      >
        <AppIcon name="heart" />
      </button>
    </ClientOnly>
    <div class="cc-body">
      <div class="cc-head">
        <NuxtLink :to="to" class="cc-name display" @click.capture="onOpen">{{ name }}</NuxtLink>
        <span class="cc-trim muted">{{ car.trim }}</span>
      </div>
      <ul class="cc-facts">
        <li><AppIcon name="road" :size="16" /><span class="num">{{ formatNum(car.km) }} km</span></li>
        <li><AppIcon name="calendar" :size="16" /><span class="num">{{ $tr(car.firstReg || car.modelYear) }}</span></li>
        <li><AppIcon name="fuel" :size="16" />{{ $tr(car.fuel) }}</li>
        <li v-if="car.powerHp"><AppIcon name="gauge" :size="16" /><span class="num">{{ car.powerHp }} {{ $tr('hp') }}</span></li>
      </ul>
      <ul v-if="marks.length && layout === 'grid'" class="cc-marks" :aria-label="$tr(car.own ? 'Të shënuara për këtë veturë' : 'Të shënuara në listimin në Kore')">
        <li v-for="m in marks" :key="m"><AppIcon name="check" :size="14" />{{ $tr(m) }}</li>
      </ul>
      <div class="cc-price">
        <div class="cc-price-top">
          <!-- A rating only when there is one: an empty scale says nothing about the car -->
          <PriceRating v-if="car.rating" :rating="car.rating" />
          <span v-else class="cc-price-k">{{ $tr('Çmimi') }}</span>
          <span class="cc-price-v">
            <s v-if="wasEur" class="num cc-was"><span class="sr-only">{{ $tr('Ishte') }} </span>{{ formatEur(wasEur) }}</s>
            <strong class="num display cc-amount">{{ formatEur(car.priceEur) }}</strong>
          </span>
        </div>
        <!-- Own cars: the same two rows as the others, with what applies to them (where the car is, customs). -->
        <div v-if="car.own" class="cc-rows">
          <span><span>{{ $tr('Ndodhet') }}</span><span class="cc-where">{{ $tr(car.own.locationLabel) }}</span></span>
          <span v-if="car.own.customsPaid"><span>{{ $tr('Dogana') }}</span><span class="ok">{{ $tr('e paguar') }}</span></span>
          <span v-else><span>{{ $tr('+ Dogana (përafërsisht)') }}</span><span class="num">≈ {{ formatEur(car.duty.total) }}</span></span>
        </div>
        <div v-else-if="breakdown" class="cc-rows">
          <span><span>{{ $tr('+ Transporti deri në Kosovë') }}</span><span class="num">{{ formatEur(PRICING.transportEur) }}</span></span>
          <span><span>{{ $tr('+ Dogana (përafërsisht)') }}</span><span class="num">≈ {{ formatEur(car.duty.total) }}</span></span>
        </div>
        <span v-else class="cc-note muted">{{ $tr('Pa transport dhe doganë') }}</span>
      </div>
      <NuxtLink v-if="layout === 'grid'" :to="to" class="btn btn-ink cc-go" @click.capture="onOpen">
        <template v-if="opening"><span class="spin spin--sm" /> {{ $tr('Po hapet…') }}</template>
        <template v-else>{{ $tr('Shiko veturën') }} <AppIcon name="arrow" :size="16" /></template>
      </NuxtLink>
    </div>
  </article>
</template>

<style scoped>
.cc {
  position: relative; padding: 10px; display: flex; flex-direction: column; min-width: 0;
  transition: transform .35s cubic-bezier(.2, .8, .2, 1), box-shadow .35s ease, opacity .5s ease;
}
.cc.is-wait { opacity: 0; transform: translateY(28px) scale(.98); }
.cc.is-in { transition-delay: var(--d, 0ms); }
/* Hover: no lift and no glow. A thin ink frame, the photo eases in a little, and a round mark follows the pointer. */
.cc-view {
  position: absolute; left: 0; top: 0; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: var(--r-pill); background: #fff; color: var(--ink);
  display: flex; align-items: center; justify-content: center; pointer-events: none; opacity: 0;
  transform: translate(var(--x, 50%), var(--y, 50%)) scale(.4);
  transition: opacity .25s, transform .35s cubic-bezier(.2, .8, .2, 1);
}
/* Small and without colour: the mark must not compete with the photo */
.cc-view-logo { width: 24px; height: 18px; filter: grayscale(1) contrast(1.15); display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 600; }
.cc-view-logo :deep(img) { width: 100%; height: 100%; object-fit: contain; }
.cc-view-arrow { transform: rotate(-45deg); }
@media (hover: hover) and (pointer: fine) {
  .cc--grid:hover { box-shadow: 0 0 0 1.5px var(--ink); transition-delay: 0ms; }
  .cc--list:hover { box-shadow: 0 0 0 1.5px var(--ink); transition-delay: 0ms; }
  .cc:hover .cc-media > img { transform: scale(1.035); }
  .cc-media:hover .cc-view { opacity: 1; transform: translate(var(--x, 50%), var(--y, 50%)) scale(1); transition: opacity .25s, transform .12s linear; }
  .cc:hover .cc-go svg { transform: translateX(4px); }
}
@media (prefers-reduced-motion: reduce) {
  .cc-view { display: none; }
  .cc:hover .cc-media > img { transform: none; }
}
.cc.opening { transform: scale(.985); transition-delay: 0ms; }
.cc-go svg { transition: transform .25s ease; }
.cc-wait {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  background: rgba(14, 16, 18, .45); animation: cc-fade .2s ease both;
}
.spin {
  width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, .35); border-top-color: #fff;
  animation: cc-spin .7s linear infinite;
}
.spin--sm { width: 16px; height: 16px; border-width: 2px; }
@keyframes cc-spin { to { transform: rotate(360deg); } }
@keyframes cc-fade { from { opacity: 0; } }
@keyframes cc-pop { 40% { transform: scale(1.25); } }
.cc-media {
  position: relative; display: block; aspect-ratio: 16 / 10; border-radius: var(--r-sm); overflow: hidden; background: var(--bg);
}
.cc-media > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform .9s cubic-bezier(.2, .8, .2, 1); }
.cc-tag {
  position: absolute; left: 12px; top: 12px; height: 28px; padding: 0 12px; border-radius: var(--r-pill);
  background: #fff; display: inline-flex; align-items: center; font-size: 12px; font-weight: 600;
}
.cc-tag.hot { background: var(--accent-strong); color: #fff; }
/* Own cars only: where the car comes from, bottom left of the photo. */
.cc-origin {
  position: absolute; left: 12px; bottom: 12px; max-width: calc(100% - 24px); min-height: 28px; padding: 5px 11px 5px 9px;
  border-radius: var(--r-pill); background: #fff; display: inline-flex; align-items: center;
}
.cc--list .cc-origin { left: 8px; bottom: 8px; max-width: calc(100% - 16px); padding: 4px 9px 4px 7px; }
.cc-heart {
  position: absolute; right: 22px; top: 22px; width: 34px; height: 34px; padding: 0; border-radius: var(--r-sm); border: 0;
  background: #fff; color: var(--ink); display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.cc-heart::before { content: ''; position: absolute; inset: -5px; }
.cc-heart { transition: background .2s, color .2s, transform .2s; }
.cc-heart:hover { transform: scale(1.08); }
.cc-heart[aria-pressed='true'] { background: var(--accent); color: #fff; animation: cc-pop .35s ease; }
.cc-body { padding: 18px 0 0; display: flex; flex-direction: column; gap: 14px; flex: 1; }
.cc-name { font-size: 26px; display: block; overflow-wrap: anywhere; transition: color .15s; padding-block: 2px; }
.cc-trim { font-size: 14px; overflow-wrap: anywhere; }
.cc-facts {
  list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; font-size: 14px;
}
.cc-facts li { display: flex; align-items: center; gap: 8px; min-width: 0; }
.cc-facts svg { color: var(--muted); }
.cc-price { margin-top: auto; border-radius: var(--r-sm); background: var(--surface-2); padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.cc-price-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; flex-wrap: wrap; }
.cc-amount { font-size: 34px; }
.cc-price-k { align-self: flex-start; white-space: nowrap; font-size: 13px; font-weight: 600; line-height: 1.25; color: var(--muted); }
.cc-price-v { display: flex; flex-direction: column; align-items: flex-end; margin-left: auto; }
.cc-was { font-size: 14px; color: var(--muted); }
.cc-marks { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; color: var(--muted); }
.cc-marks li { display: inline-flex; align-items: center; gap: 5px; }
.cc-marks svg { color: var(--ok); }
.cc-note { font-size: 13px; border-top: 1px solid var(--line); padding-top: 10px; }
.cc-rows {
  display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--muted);
  border-top: 1px solid var(--line); padding-top: 10px;
}
.cc-rows > span { display: flex; justify-content: space-between; gap: 8px; }
.cc-rows .ok { color: var(--ok); font-weight: 600; }
.cc-rows > span > :last-child { flex: none; text-align: right; }
.cc-rows .cc-where { flex: 0 1 auto; min-width: 0; overflow-wrap: anywhere; }
.cc-total { color: var(--ink); font-weight: 600; padding-top: 4px; }

/* List row: image · name · facts · price, as in the design's "Listë" view */
.cc--list { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 24px; align-items: center; border-radius: var(--r-sm); }
.cc--list .cc-media { border-radius: var(--r-sm); }
.cc--list .cc-body { padding: 4px 16px 4px 0; display: grid; grid-template-columns: 1.2fr 1fr auto; gap: 24px; align-items: center; }
.cc--list .cc-facts { margin: 0; }
.cc--list .cc-price { background: transparent; padding: 0; align-items: flex-end; text-align: right; }
.cc--list .cc-note { border: 0; padding: 0; }
.cc--list .cc-amount { font-size: 32px; }

@media (max-width: 1100px) {
  .cc--list .cc-body { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .cc--list .cc-price { align-items: flex-start; text-align: left; }
}
@media (max-width: 680px) {
  .cc-body { padding: 14px 0 0; }
  .cc-name { font-size: 22px; }
  .cc-price { padding: 12px; }
  .cc-amount { font-size: 28px; }
  .cc--list { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .cc--list .cc-body { padding: 0; }
}
</style>
