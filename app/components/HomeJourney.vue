<script setup lang="ts">
/**
 * Home, "Rreth nesh": who we are, and the car's way from Incheon to Prishtinë drawn as a travel ticket.
 * The bar is the 50 days to scale; the marker runs along it once when the section scrolls into view, the day
 * counter follows, the four stages can be pressed, and on wide screens the marker can be dragged along the bar.
 * The stub on the right carries the usual duration.
 */
const STATS = [
  { v: '3,000+', k: 'vetura të dorëzuara' },
  { v: '2019', k: 'viti i parë i importit' },
  { v: '[4.9]', k: 'vlerësimi në Google' },
]
const TOTAL = 50
/** Stages: last day of each, and the day the marker rests on when the stage is pressed. */
const LEGS = [
  { d: 'Dita 1–5', l: 'Inspektimi', note: 'Inspektim në 142 pika në Kore', to: 5, rest: 3 },
  { d: 'Dita 6–10', l: 'Porti Incheon', note: 'Dokumentet e eksportit dhe ngarkimi', to: 10, rest: 8 },
  { d: 'Dita 11–40', l: 'Në det', note: 'Incheon · Suez · Durrës', to: 40, rest: 25 },
  { d: 'Dita 41–50', l: 'Dogana & dorëzimi', note: 'Zhdoganimi, regjistrimi, çelësat', to: 50, rest: 50 },
]

/** Position on the way, 0 (Incheon) to 1 (Prishtinë). Rendered at "at sea" until the animation starts. */
const pos = ref(25 / TOTAL)
const day = computed(() => Math.min(TOTAL, Math.max(1, Math.round(pos.value * TOTAL))))
const leg = computed(() => Math.max(0, LEGS.findIndex((l) => day.value <= l.to)))
/**
 * The same position on a rail where the four stages are equally long (the phone layout lists them as four equal
 * rows): the share inside the current stage, mapped onto that stage's quarter.
 */
const posEven = computed(() => {
  const d = pos.value * TOTAL
  const i = Math.max(0, LEGS.findIndex((l) => d <= l.to))
  const from = LEGS[i - 1]?.to ?? 0
  return (i + Math.min(1, Math.max(0, (d - from) / (LEGS[i]!.to - from)))) / LEGS.length
})
/** Stage changes are announced only after the visitor pressed something, not during the automatic run. */
const acted = ref(false)

let frame = 0
/**
 * Moves the marker to a position. A new move always replaces the running one.
 * @param to Target position, 0–1.
 * @param ms Duration; 0 (or reduced motion) jumps.
 * @param from Start position, default the current one.
 */
function moveTo(to: number, ms: number, from = pos.value) {
  cancelAnimationFrame(frame)
  if (ms <= 0 || prefersLessMotion()) { pos.value = to; return }
  const start = performance.now()
  const run = (t: number) => {
    const k = Math.min(1, (t - start) / ms)
    const eased = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    pos.value = from + (to - from) * eased
    if (k < 1) frame = requestAnimationFrame(run)
  }
  frame = requestAnimationFrame(run)
}
function pick(i: number) {
  acted.value = true
  moveTo(LEGS[i]!.rest / TOTAL, 700)
}
/** The whole way once, 6 s (slowed down at the client's request, 2026-12-25). It runs once and stops; it does not loop. */
function play() {
  moveTo(1, 6000, 0)
}

/**
 * Dragging the marker along the bar with the pointer (wide layout only: on phones the bar is vertical and a drag
 * there is a scroll). The pointer is captured, so the drag continues outside the thin bar. The stage buttons
 * remain the keyboard way to move it.
 */
const track = ref<HTMLElement>()
const dragging = ref(false)
function dragTo(e: PointerEvent) {
  const box = track.value!.getBoundingClientRect()
  pos.value = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
}
function onDragStart(e: PointerEvent) {
  if (e.button !== 0 || window.matchMedia('(max-width: 680px)').matches) return
  cancelAnimationFrame(frame) // a drag replaces the running move
  acted.value = true
  dragging.value = true
  track.value!.setPointerCapture(e.pointerId)
  dragTo(e)
}
function onDragMove(e: PointerEvent) { if (dragging.value) dragTo(e) }
function onDragEnd() { dragging.value = false }

const root = ref<HTMLElement>()
const seen = useInView(root)
watch(seen, (now) => { if (now && !prefersLessMotion()) play() })
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <section id="rreth-nesh" class="section jr" aria-labelledby="jr-h">
    <div class="jr-top">
      <div class="jr-title">
        <span class="kicker">{{ $tr('Rreth nesh') }}</span>
        <h2 id="jr-h" class="display jr-h">{{ $tr('Nga Korea, deri') }}<br>{{ $tr('te dera') }} <span class="jr-acc">{{ $tr('juaj.') }}</span></h2>
      </div>
      <div class="jr-copy">
        <p>{{ $tr('Ju zgjidhni veturën. Ne e inspektojmë në Kore para porosisë, e transportojmë dhe jua dorëzojmë me garancion.') }}</p>
        <p>{{ $tr('Që nga viti 2019 importojmë vetura në Kosovë, Shqipëri dhe Maqedoni të Veriut: vetëm me histori të qartë, kilometra realë dhe dokumente në rregull.') }}</p>
        <dl class="jr-stats">
          <div v-for="s in STATS" :key="s.k">
            <dt>{{ $tr(s.k) }}</dt>
            <dd class="display num">{{ $tr(s.v) }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <div ref="root" class="jr-pass">
      <div class="jr-main">
        <div class="jr-ends">
          <div class="jr-end">
            <span class="jr-end-k">{{ $tr('Nisja') }}</span>
            <strong class="display">Incheon</strong>
            <span class="jr-end-s">{{ $tr('Kore e Jugut · inspektimi dhe ngarkimi') }}</span>
          </div>
          <div class="jr-day" aria-hidden="true">
            <span>{{ $tr('Dita') }}</span><strong class="display num">{{ day }}</strong><span>{{ $tr('nga') }} {{ TOTAL }}</span>
          </div>
          <div class="jr-end jr-end--to">
            <span class="jr-end-k">{{ $tr('Dorëzimi') }}</span>
            <strong class="display">Prishtinë</strong>
            <span class="jr-end-s">{{ $tr('Kosovë · showroom ose te dera') }}</span>
          </div>
        </div>

        <!-- --p: position with the days to scale (wide screens); --pe: with four equal stages (phones, vertical). -->
        <div
          ref="track" class="jr-track" :class="{ dragging }" aria-hidden="true" :style="{ '--p': pos, '--pe': posEven }"
          @pointerdown="onDragStart" @pointermove="onDragMove" @pointerup="onDragEnd" @pointercancel="onDragEnd"
        >
          <span v-for="(l, i) in LEGS" :key="l.l" class="jr-seg" :style="{ '--g': l.to - (LEGS[i - 1]?.to ?? 0) }" />
          <span class="jr-fill" />
          <span class="jr-ship"><AppIcon name="car" :size="18" /></span>
        </div>

        <div class="jr-legs" role="group" :aria-label="$tr('Etapat e rrugës')">
          <button v-for="(l, i) in LEGS" :key="l.l" type="button" :aria-pressed="leg === i" @click="pick(i)">
            <span class="num jr-leg-d">{{ $tr(l.d) }}</span><span class="jr-leg-l">{{ $tr(l.l) }}</span>
          </button>
        </div>
      </div>

      <div class="jr-stub">
        <span class="jr-stub-k">{{ $tr('Afati zakonisht') }}</span>
        <strong class="display num jr-stub-v">35–50 <span>{{ $tr('ditë') }}</span></strong>
        <p class="jr-note" :aria-live="acted ? 'polite' : 'off'">{{ $tr(LEGS[leg]!.note) }}</p>
        <button type="button" class="jr-replay" @click="play"><AppIcon name="arrow" :size="16" /> {{ $tr('Shiko rrugën përsëri') }}</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.jr-top { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 48px; align-items: end; margin-bottom: 40px; }
.jr-title { display: flex; flex-direction: column; gap: 18px; }
.jr-h { font-size: clamp(40px, 6vw, 92px); }
.jr-acc { color: var(--accent-text); }
.jr-copy { display: flex; flex-direction: column; gap: 14px; }
.jr-copy p { margin: 0; font-size: 18px; line-height: 1.5; color: var(--muted); max-width: 560px; }
.jr-stats { margin: 14px 0 0; display: flex; flex-wrap: wrap; gap: 12px 40px; }
.jr-stats div { display: flex; flex-direction: column-reverse; gap: 6px; }
.jr-stats dt { font-size: 14px; color: var(--muted); }
.jr-stats dd { margin: 0; font-size: clamp(34px, 3.4vw, 52px); }

/* The ticket */
.jr-pass {
  /* overflow: the notches are circles half outside the ticket; only their inner half must show. */
  position: relative; overflow: hidden; display: grid; grid-template-columns: minmax(0, 1fr) 300px; border-radius: var(--r-lg); color: #fff;
  background: radial-gradient(circle at 1px 1px, rgba(255,255,255,.07) 1.2px, transparent 1.6px) 0 0 / 22px 22px, var(--ink);
}
.jr-main { padding: 40px 44px 36px; display: flex; flex-direction: column; gap: 34px; min-width: 0; }
.jr-ends { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: end; gap: 20px; }
.jr-end { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.jr-end--to { text-align: right; align-items: flex-end; }
.jr-end-k { font-size: 12px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--accent); }
.jr-end strong { font-size: clamp(30px, 3.6vw, 56px); overflow-wrap: anywhere; }
.jr-end-s { font-size: 14px; color: var(--on-dark); }
.jr-day { display: flex; align-items: baseline; gap: 8px; padding: 10px 18px; border-radius: var(--r-pill); background: var(--ink-2); font-size: 13px; color: var(--on-dark); white-space: nowrap; }
.jr-day strong { font-size: 30px; color: #fff; min-width: 1.3em; text-align: center; }

/* 50 days to scale: 5 + 5 + 30 + 10 */
.jr-track { position: relative; display: flex; gap: 4px; height: 10px; margin: 14px 14px 0; cursor: grab; touch-action: pan-y; user-select: none; }
/* A taller invisible grip, so the thin bar is easy to catch */
.jr-track::before { content: ''; position: absolute; inset: -20px -14px; }
.jr-track.dragging { cursor: grabbing; }
.jr-track.dragging .jr-ship { transform: scale(1.12); }
.jr-seg { height: 100%; border-radius: var(--r-pill); background: var(--ink-3); flex: var(--g) 1 0; }
.jr-fill { position: absolute; left: 0; top: 0; height: 100%; width: calc(var(--p) * 100%); border-radius: var(--r-pill); background: linear-gradient(90deg, var(--accent-strong), var(--accent)); }
.jr-ship {
  position: absolute; top: 50%; left: calc(var(--p) * 100%); width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: var(--r-pill); background: #fff; color: var(--ink);
  display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 6px rgba(255,90,31,.28), 0 8px 18px rgba(0,0,0,.4);
}
.jr-legs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.jr-legs button {
  min-height: 64px; padding: 10px 14px; border: 0; border-radius: 12px; background: var(--ink-2); color: #fff; cursor: pointer; text-align: left;
  display: flex; flex-direction: column; justify-content: center; gap: 4px; transition: background .2s, color .2s, transform .2s;
}
.jr-legs button:hover { background: var(--ink-3); }
.jr-legs button[aria-pressed='true'] { background: #fff; color: var(--ink); transform: translateY(-3px); }
.jr-leg-d { font-size: 12px; color: var(--on-dark); }
.jr-legs button[aria-pressed='true'] .jr-leg-d { color: var(--muted); }
.jr-leg-l { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }

/* The stub, torn off along a dashed line with a notch at each end */
.jr-stub { position: relative; padding: 40px 32px 36px; border-left: 2px dashed rgba(255,255,255,.22); display: flex; flex-direction: column; gap: 10px; }
.jr-stub::before, .jr-stub::after { content: ''; position: absolute; left: -15px; width: 28px; height: 28px; border-radius: var(--r-pill); background: var(--bg); }
.jr-stub::before { top: -14px; }
.jr-stub::after { bottom: -14px; }
.jr-stub-k { font-size: 12px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: var(--on-dark); }
.jr-stub-v { font-size: 56px; }
.jr-stub-v span { font-size: 24px; color: var(--on-dark); }
.jr-note { margin: 0; font-size: 15px; color: var(--on-dark); min-height: 3em; }
.jr-replay {
  margin-top: auto; align-self: flex-start; min-height: 40px; padding: 0 16px 0 12px; border-radius: var(--r-pill); border: 1px solid rgba(255,255,255,.4);
  background: transparent; color: #fff; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 500; transition: background .2s, color .2s;
}
.jr-replay:hover { background: #fff; color: var(--ink); }

@media (max-width: 1100px) {
  .jr-top { grid-template-columns: 1fr; gap: 24px; align-items: start; margin-bottom: 28px; }
  .jr-pass { grid-template-columns: 1fr; }
  .jr-stub { border-left: 0; border-top: 2px dashed rgba(255,255,255,.22); padding: 28px 32px 32px; }
  .jr-stub::before, .jr-stub::after { top: -15px; bottom: auto; }
  .jr-stub::before { left: -14px; }
  .jr-stub::after { left: auto; right: -14px; }
  .jr-note { min-height: 0; }
  .jr-replay { margin-top: 10px; }
}
/* Phones: the way runs top to bottom. Incheon, a rail with the four stages as rows beside it, Prishtinë. */
@media (max-width: 680px) {
  .jr-copy p { font-size: 16px; }
  .jr-pass { border-radius: 12px; }
  .jr-main { padding: 26px 20px 26px; display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 0 14px; }
  .jr-ends { display: contents; }
  .jr-end { grid-column: 1 / -1; grid-row: 1; padding-bottom: 18px; }
  .jr-end--to { grid-row: 3; padding: 18px 0 0; text-align: left; align-items: flex-start; }
  .jr-end strong { font-size: 34px; }
  .jr-end-s { font-size: 13px; }
  .jr-day { grid-column: 1 / -1; grid-row: 1; justify-self: end; align-self: start; padding: 8px 14px; }
  .jr-day strong { font-size: 24px; }

  .jr-track { grid-column: 1; grid-row: 2; flex-direction: column; width: 6px; height: auto; margin: 0; justify-self: center; gap: 4px; cursor: default; touch-action: auto; }
  .jr-track::before { content: none; }
  .jr-seg { width: 100%; height: auto; flex: 1 1 0; }
  .jr-fill { width: 100%; height: calc(var(--pe) * 100%); background: linear-gradient(180deg, var(--accent-strong), var(--accent)); }
  .jr-ship { left: 50%; top: calc(var(--pe) * 100%); width: 34px; height: 34px; margin: -17px 0 0 -17px; box-shadow: 0 0 0 5px rgba(255,90,31,.28), 0 6px 14px rgba(0,0,0,.4); }
  .jr-ship :deep(svg) { width: 16px; height: 16px; }

  .jr-legs { grid-column: 2; grid-row: 2; grid-template-columns: 1fr; grid-auto-rows: 1fr; gap: 4px; }
  .jr-legs button { min-height: 68px; padding: 10px 14px; background: transparent; border-radius: 10px; flex-direction: column; }
  /* Not on the chosen row: after a tap the hover state stays on a phone and would hide the white row */
  .jr-legs button:not([aria-pressed='true']):hover { background: var(--ink-2); }
  .jr-legs button[aria-pressed='true'] { transform: none; }
  .jr-legs button:not([aria-pressed='true']) .jr-leg-l { color: var(--on-dark); font-weight: 500; }

  .jr-stub { padding: 22px 20px 24px; gap: 6px; }
  .jr-stub-v { font-size: 40px; white-space: nowrap; }
  .jr-stub-v span { font-size: 20px; }
  /* Room for two lines, so the ticket keeps its height when the note changes with the stage */
  .jr-note { min-height: 2.9em; }
  .jr-replay { margin-top: 4px; align-self: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .jr-legs button { transition: none; }
}
</style>
