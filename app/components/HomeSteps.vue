<script setup lang="ts">
import type { IconName } from './AppIcon.vue'

/**
 * Home, "Katër hapa": the title on the left, the four steps on the right, all on one screen. On wide and tall
 * enough screens the section stays in place while the visitor scrolls through the four steps (the wrapper is taller
 * than the screen and its content is sticky), so the page does not move on before step 04; the rail fills up and
 * the big counter follows. Elsewhere the step that crosses the middle of the screen is the active one.
 * A step can also be chosen by clicking it (its title is a button whose click area covers the whole row).
 * No scroll listener: invisible marks (pinned layout) or the steps themselves are watched with IntersectionObserver.
 *
 * @prop transportInPrice True once the shown prices include transport (changes the note under the title).
 */
const props = defineProps<{ transportInPrice: boolean }>()

const STEPS: { t: string; d: string; icon: IconName }[] = [
  { t: 'Zgjidhni veturën', d: 'Kërkoni sipas markës, modelit, vitit dhe kilometrave, ose na tregoni çfarë ju duhet.', icon: 'search' },
  { t: 'Inspektimi në detaje', d: 'Para porosisë e inspektojmë në Kore dhe ju dërgojmë raportin me foto dhe video.', icon: 'doc' },
  { t: 'Transporti', d: 'Vetura niset nga Korea me anije. Afati zakonisht është 35–50 ditë.', icon: 'nav' },
  { t: 'Dorëzimi', d: 'E merrni në showroom ose jua sjellim te dera, me dokumente dhe garancion.', icon: 'key' },
]

const active = ref(0)
const items = ref<HTMLElement[]>([])
const marks = ref<HTMLElement[]>([])
/** Same condition as the CSS that pins the section. */
const PINNED = '(min-width: 1101px) and (min-height: 760px)'
let io: IntersectionObserver | undefined
let ro: ResizeObserver | undefined
const grid = ref<HTMLElement>()
const gridH = ref(0)
onMounted(() => {
  if (!('IntersectionObserver' in window)) return
  const pinned = window.matchMedia(PINNED)
  // A line across the middle of the screen: what crosses it is the active step. Pinned: the marks, which split the
  // wrapper's height into four stretches of scrolling. Not pinned: the steps themselves.
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement
      if (e.isIntersecting && el.classList.contains('st-mark') === pinned.matches) active.value = Number(el.dataset.i)
    }
  }, { rootMargin: '-50% 0px -50% 0px' })
  for (const el of [...items.value, ...marks.value]) io.observe(el)
  // The content's real height, for the space under the pinned section (see .st-pin): it changes with the window width.
  if (grid.value && 'ResizeObserver' in window) {
    ro = new ResizeObserver(([e]) => { gridH.value = Math.round(e!.borderBoxSize?.[0]?.blockSize ?? e!.contentRect.height) })
    ro.observe(grid.value)
  }
})
onBeforeUnmount(() => { io?.disconnect(); ro?.disconnect() })
</script>

<template>
  <section id="hapat" class="section st" aria-labelledby="st-h">
    <div class="st-pin" :style="gridH ? { '--st-h': `${gridH}px` } : undefined">
      <span v-for="n in 4" :key="n" ref="marks" class="st-mark" :data-i="n - 1" aria-hidden="true" />
      <div class="st-stick">
    <div ref="grid" class="st-grid">
      <div class="st-side">
        <span class="kicker">{{ $tr('Si funksionon') }}</span>
        <h2 id="st-h" class="display h-lg">{{ $tr('Katër hapa,') }}<br><span class="muted">{{ $tr('nga zgjedhja te çelësat.') }}</span></h2>
        <span class="st-note">
          <AppIcon name="tag" :size="18" />{{ $tr(props.transportInPrice ? 'Çmimi përfshin transportin deri në Kosovë' : 'Transportin deri në Kosovë e organizojmë ne') }}
        </span>
        <span class="st-count" aria-hidden="true">
          <span class="st-count-roll"><span class="display num" :style="{ transform: `translateY(${-active}em)` }"><span v-for="n in 4" :key="n">0{{ n }}</span></span></span>
          <span class="st-count-of num">/ 04</span>
        </span>
      </div>
      <ol class="st-list">
        <li
          v-for="(s, i) in STEPS" :key="s.t" ref="items" :data-i="i" class="st-item"
          :class="{ on: i === active, done: i < active, last: i === STEPS.length - 1 }"
        >
          <span class="st-rail" aria-hidden="true"><span class="st-node"><AppIcon :name="s.icon" :size="20" /></span><span class="st-line" /></span>
          <div class="st-body">
            <span class="num st-n">0{{ i + 1 }}</span>
            <h3 class="display st-t"><button type="button" class="st-pick" :aria-pressed="i === active" @click="active = i">{{ $tr(s.t) }}</button></h3>
            <p>{{ $tr(s.d) }}</p>
          </div>
        </li>
      </ol>
    </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.st-pin { position: relative; }
.st-mark { display: none; }
/* Pinned: the wrapper is 2.2 screens tall and its content stays on screen for the 1.2 screens of scrolling in between.
   The marks cut that scrolling into four stretches (first and last longer, so 01 and 04 are not passed in a blink). */
@media (min-width: 1101px) and (min-height: 760px) {
  /* No own padding: the centred content already leaves room above and below on the pinned screen */
  .st { padding-block: 0; }
  /* The centred content leaves (100vh - its height) / 2 empty under it: let the calculator set the gap.
     --st-h is the measured height; 680px until the script has run. */
  .st-pin { height: 220vh; margin-bottom: calc((var(--st-h, 680px) - 100vh) / 2); }
  .st-stick { position: sticky; top: 0; height: 100vh; display: flex; align-items: center; }
  .st-stick > .st-grid { width: 100%; }
  .st-mark { display: block; position: absolute; left: 0; width: 1px; pointer-events: none; }
  .st-mark:nth-child(1) { top: 0; height: 80vh; }
  .st-mark:nth-child(2) { top: 80vh; height: 30vh; }
  .st-mark:nth-child(3) { top: 110vh; height: 30vh; }
  .st-mark:nth-child(4) { top: 140vh; height: 80vh; }
  .st-side { position: static !important; }
}
.st-grid { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: 48px; align-items: start; }
.st-side { position: sticky; top: 112px; display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
/* The whole section fits one screen: a smaller heading than the other sections' */
.st-side h2 { font-size: clamp(38px, 4.2vw, 60px); }
.st-note {
  min-height: 44px; padding: 8px 18px 8px 14px; border-radius: var(--r-pill); background: var(--surface); display: inline-flex;
  align-items: center; gap: 10px; font-size: 14px; color: var(--ink);
}
.st-note :deep(svg) { color: var(--accent-text); }
/* The counter: four numbers in a window one line high; the column slides to the active one. */
.st-count { margin-top: 20px; display: flex; align-items: baseline; gap: 12px; }
.st-count-roll { height: 1em; overflow: hidden; font-size: clamp(84px, 9vw, 136px); line-height: 1; }
.st-count-roll > span { display: flex; flex-direction: column; line-height: 1; color: var(--ink); transition: transform .6s cubic-bezier(.2,.8,.2,1); }
.st-count-roll > span > span { height: 1em; }
.st-count-of { font-size: 16px; font-weight: 600; color: var(--muted); }

.st-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.st-item { display: grid; grid-template-columns: 48px minmax(0, 1fr); gap: 20px; }
.st-rail { display: flex; flex-direction: column; align-items: center; }
.st-node {
  width: 48px; height: 48px; border-radius: var(--r-pill); flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  background: var(--surface); color: var(--muted); transition: background .35s, color .35s, transform .45s cubic-bezier(.3,1.5,.5,1);
}
.st-line { flex: 1; width: 2px; min-height: 16px; margin: 6px 0; border-radius: 2px; background: linear-gradient(var(--ink), var(--ink)) top / 100% 0% no-repeat, var(--line); transition: background-size .6s ease; }
.st-item.last .st-line { visibility: hidden; }
.st-item.done .st-node { background: var(--ink); color: #fff; }
.st-item.done .st-line { background-size: 100% 100%; }
.st-item.on .st-node { background: var(--accent-strong); color: #fff; transform: scale(1.1); }

.st-body {
  margin-bottom: 10px; padding: 22px 28px 24px; border-radius: var(--r-md); display: flex; flex-direction: column; gap: 8px;
  background: transparent; transition: background .35s, box-shadow .35s, transform .45s cubic-bezier(.2,.8,.2,1);
}
/* The title is the button; its click area is stretched over the whole row (rail and text) */
.st-item { position: relative; }
.st-pick { all: unset; cursor: pointer; }
.st-pick::after { content: ''; position: absolute; inset: 0 0 10px; border-radius: var(--r-md); }
.st-pick:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 4px; border-radius: 6px; }
.st-n { font-size: 13px; font-weight: 600; letter-spacing: .08em; color: var(--muted); }
.st-t { font-size: clamp(24px, 2.3vw, 34px); color: var(--muted); transition: color .35s; }
.st-body p { margin: 0; font-size: 17px; max-width: 540px; color: var(--muted); }
.st-item.on .st-body { background: var(--surface); box-shadow: 0 20px 44px rgba(14,16,18,.07); }
.st-item.on .st-t, .st-item.done .st-t { color: var(--ink); }
.st-item.on .st-n { color: var(--accent-text); }

@media (max-width: 1100px) {
  .st-grid { grid-template-columns: 1fr; gap: 28px; }
  .st-side { position: static; }
  .st-count { display: none; }
}
@media (max-width: 680px) {
  .st-item { grid-template-columns: 44px minmax(0, 1fr); gap: 12px; }
  .st-node { width: 44px; height: 44px; }
  .st-body { padding: 18px 18px 20px; margin-bottom: 8px; border-radius: 12px; }
  .st-body p { font-size: 15px; }
}
@media (prefers-reduced-motion: reduce) {
  .st-node, .st-line, .st-body, .st-t, .st-count-roll > span { transition: none; }
}
</style>
