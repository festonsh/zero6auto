<script setup lang="ts">
import type { MarkKind, PanelId } from '#shared/utils/damage'

/**
 * Top view of the car with every outer panel as an SVG shape (geometry from the design).
 * A replaced panel gets an orange "N" marker, a repaired one a black "R", any other finding a brown "!".
 * Clicking a row in the list highlights its panel, and the other way round.
 *
 * `report` = the marks come from the Korean inspection report: it covers `checked` parts (37), has no bumpers
 * (drawn grey, like the glass), "R" means sheet-metal work or welding (the report has no repaint mark per part),
 * and the marked parts the drawing does not have (`more`: sills, radiator support, frame) are listed under it.
 * Without it (own cars, the demo) the marks are the panels the dealer ticked.
 */
const props = defineProps<{
  damage: { panel: PanelId; kind: MarkKind; detail?: string }[]
  report?: boolean
  checked?: number
  more?: { key: string; label: string; kind: MarkKind; detail: string; structural: boolean }[]
}>()

// x, y, w, h, rx in a 260 × 470 viewBox. Glass areas are drawn but never marked.
const SHAPES: Record<PanelId, [number, number, number, number, number]> = {
  frontBumper: [60, 10, 140, 46, 22],
  hood: [60, 60, 140, 90, 12],
  fenderFL: [22, 66, 34, 84, 10],
  fenderFR: [204, 66, 34, 84, 10],
  windshield: [66, 154, 128, 44, 8],
  roof: [60, 202, 140, 96, 12],
  doorFL: [22, 154, 34, 78, 10],
  doorFR: [204, 154, 34, 78, 10],
  doorRL: [22, 236, 34, 78, 10],
  doorRR: [204, 236, 34, 78, 10],
  rearGlass: [66, 302, 128, 36, 8],
  quarterRL: [22, 318, 34, 84, 10],
  quarterRR: [204, 318, 34, 84, 10],
  trunk: [60, 342, 140, 70, 12],
  rearBumper: [60, 416, 140, 44, 22],
}
const GLASS = new Set<PanelId>(['windshield', 'rearGlass'])
/** Shapes the source says nothing about: drawn grey, never white ("original"). */
const outside = computed(() => new Set<PanelId>(props.report ? [...GLASS, 'frontBumper', 'rearBumper'] : GLASS))
const LETTER: Record<MarkKind, string> = { replaced: 'N', repaired: 'R', marked: '!' }
const MARK_FILL: Record<MarkKind, string> = { replaced: '#D4400A', repaired: '#0E1012', marked: '#7A4E00' }
const repairedLabel = computed(() => (props.report ? 'Riparuar (llamarinë ose saldim)' : 'Riparuar ose ngjyrosur'))
const KIND_LABEL = computed<Record<MarkKind, string>>(() => ({ replaced: 'Ndërruar', repaired: repairedLabel.value, marked: 'Shënim tjetër' }))

const selected = ref<PanelId | null>(null)
const kindOfPanel = computed(() => new Map(props.damage.map((d) => [d.panel, d.kind])))

function fill(id: PanelId) {
  const kind = kindOfPanel.value.get(id)
  const on = selected.value === id
  if (kind === 'replaced') return on ? '#FF5A1F' : '#FFD9CB'
  if (kind === 'repaired') return on ? '#5F6468' : '#D4D7DA'
  if (kind === 'marked') return on ? '#C98A00' : '#FFE9B0'
  return outside.value.has(id) ? '#E8EDF0' : '#FFFFFF'
}

const markers = computed(() => props.damage.map((d) => {
  const [x, y, w, h] = SHAPES[d.panel]
  return { ...d, cx: x + w / 2, cy: y + h / 2, letter: LETTER[d.kind] }
}))

// Counted over the drawing and the parts listed under it.
const counts = computed(() => {
  const all = [...props.damage, ...(props.more ?? [])]
  return {
    replaced: all.filter((d) => d.kind === 'replaced').length,
    repaired: all.filter((d) => d.kind === 'repaired').length,
  }
})

// Markers appear one by one the first time the map scrolls into view.
const root = ref<HTMLElement>()
const shown = ref(false)
let io: IntersectionObserver | undefined
onMounted(() => {
  if (!('IntersectionObserver' in window)) { shown.value = true; return }
  io = new IntersectionObserver(([e]) => {
    if (e?.isIntersecting) { shown.value = true; io?.disconnect() }
  }, { threshold: 0.3 })
  if (root.value) io.observe(root.value)
})
onBeforeUnmount(() => io?.disconnect())

function toggle(id: PanelId) {
  selected.value = selected.value === id ? null : id
}
</script>

<template>
  <div ref="root" class="dm" :class="{ 'is-shown': shown }">
    <div class="dm-car">
      <span class="dm-end">{{ $tr('Përpara') }}</span>
      <svg viewBox="0 0 260 470" width="260" height="470" role="img" :aria-label="$tr(`Skema e karrocerisë: ${counts.replaced} pjesë të ndërruara, ${counts.repaired} të riparuara`)">
        <rect
          v-for="(s, id) in SHAPES" :key="id" :data-panel="id" :data-kind="kindOfPanel.get(id) ?? 'original'"
          :x="s[0]" :y="s[1]" :width="s[2]" :height="s[3]" :rx="s[4]"
          :fill="fill(id)" stroke="#0E1012" stroke-width="1.5"
          :style="kindOfPanel.has(id) ? 'cursor: pointer' : ''"
          @click="kindOfPanel.has(id) && toggle(id)"
        />
        <g
          v-for="(m, i) in markers" :key="m.panel" :data-marker="m.panel" class="mk" :class="{ on: selected === m.panel }"
          :style="{ '--d': `${200 + i * 140}ms`, transformOrigin: `${m.cx}px ${m.cy}px` }" @click="toggle(m.panel)"
        >
          <circle class="mk-ring" :cx="m.cx" :cy="m.cy" r="13" fill="none" :stroke="m.kind === 'replaced' ? '#FF5A1F' : MARK_FILL[m.kind]" stroke-width="2" />
          <circle :cx="m.cx" :cy="m.cy" r="13" :fill="MARK_FILL[m.kind]" />
          <text :x="m.cx" :y="m.cy + 5" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="Geist, sans-serif">{{ m.letter }}</text>
        </g>
      </svg>
      <span class="dm-end">{{ $tr('Prapa') }}</span>
    </div>

    <div class="dm-side">
      <div class="dm-legend">
        <span><span class="dot n">N</span>{{ $tr('Ndërruar') }}</span>
        <span><span class="dot r">R</span>{{ $tr(repairedLabel) }}</span>
        <span v-if="report"><span class="dot m">!</span>{{ $tr('Shënim tjetër') }}</span>
        <span><span class="dot o" />{{ $tr(report ? 'Pa shënim' : 'Origjinale') }}</span>
        <span v-if="report"><span class="dot x" />{{ $tr('Jashtë raportit') }}</span>
      </div>
      <ul v-if="damage.length" class="dm-list">
        <li v-for="(d, i) in damage" :key="d.panel" class="dm-row" :style="{ '--d': `${260 + i * 140}ms` }">
          <button type="button" :aria-pressed="selected === d.panel" @click="toggle(d.panel)">
            <span class="dot" :class="d.kind === 'replaced' ? 'n' : d.kind === 'repaired' ? 'r' : 'm'">{{ LETTER[d.kind] }}</span>
            <span class="dm-txt">
              <strong>{{ $tr(panelLabel(d.panel)) }}</strong>
              <span class="muted">{{ d.detail ?? $tr(KIND_LABEL[d.kind]) }}</span>
            </span>
          </button>
        </li>
      </ul>
      <p v-else-if="!more?.length" class="muted">{{ $tr(report ? 'Inspektori nuk ka shënuar asnjë pjesë.' : 'Asnjë pjesë e jashtme e ndërruar ose e riparuar.') }}</p>
      <div v-if="more?.length" class="dm-more">
        <h3>{{ $tr('Pjesë të shënuara që nuk janë në skemë') }}</h3>
        <ul class="dm-list">
          <li v-for="m in more" :key="m.key" class="dm-static" :data-part="m.key">
            <span class="dot" :class="m.kind === 'replaced' ? 'n' : m.kind === 'repaired' ? 'r' : 'm'">{{ LETTER[m.kind] }}</span>
            <span class="dm-txt">
              <strong>{{ $tr(m.label) }}</strong>
              <span class="muted">{{ m.detail }}<template v-if="m.structural"> · {{ $tr('pjesë strukturore') }}</template></span>
            </span>
          </li>
        </ul>
      </div>
      <div class="dm-stats">
        <div><strong class="display num">{{ checked ?? PANELS.length - 2 }}</strong><span class="muted">{{ $tr('pjesë të kontrolluara') }}</span></div>
        <div><strong class="display num">{{ counts.replaced }}</strong><span class="muted">{{ $tr('të ndërruara') }}</span></div>
        <div><strong class="display num">{{ counts.repaired }}</strong><span class="muted">{{ $tr('të riparuara') }}</span></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Panels change colour softly; markers pop in once, the selected one pulses. */
rect { transition: fill .35s ease; }
.mk { cursor: pointer; opacity: 0; transform: scale(.3); transition: opacity .35s ease var(--d), transform .45s cubic-bezier(.34, 1.56, .64, 1) var(--d); }
.is-shown .mk { opacity: 1; transform: scale(1); }
.mk:hover { transform: scale(1.12); transition-delay: 0s; }
.mk-ring { opacity: 0; }
.mk.on .mk-ring { animation: ring 1.2s ease-out infinite; transform-origin: inherit; transform-box: fill-box; }
@keyframes ring { 0% { opacity: .8; transform: scale(1); } 100% { opacity: 0; transform: scale(2); } }
.dm-row { opacity: 0; transform: translateX(-8px); transition: opacity .35s ease var(--d), transform .35s ease var(--d); }
.is-shown .dm-row { opacity: 1; transform: none; }
.dm-list button { transition: background .2s ease; }
@media (prefers-reduced-motion: reduce) {
  .mk, .dm-row { opacity: 1; transform: none; }
}

.dm { width: 100%; display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 40px; align-items: center; }
.dm-car { background: var(--surface-2); border-radius: 12px; padding: 24px 20px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.dm-car svg { max-width: 100%; height: auto; }
.dm-end { font-size: 12px; color: var(--muted); }
.dm-side { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.dm-legend { display: flex; flex-wrap: wrap; gap: 10px 20px; font-size: 14px; }
.dm-legend > span { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.dot {
  width: 24px; height: 24px; border-radius: 999px; color: #fff; display: inline-flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 700; flex-shrink: 0;
}
.dot.n { background: var(--accent-strong); }
.dot.r { background: var(--ink); }
.dot.m { background: #7A4E00; }
.dot.o { background: #fff; border: 1.5px solid var(--ink); border-radius: 8px; }
.dot.x { background: #E8EDF0; border: 1.5px solid var(--ink); border-radius: 8px; }
.dm-more { display: flex; flex-direction: column; gap: 4px; }
.dm-more h3 { margin: 0; font-size: 14px; font-weight: 600; color: var(--muted); }
.dm-static { display: flex; align-items: center; gap: 14px; padding: 10px 16px; }
.dm-txt { min-width: 0; overflow-wrap: anywhere; }
.dm-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.dm-list button {
  width: 100%; display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: var(--r-sm); border: 0;
  background: transparent; cursor: pointer; text-align: left;
}
.dm-list button:hover, .dm-list button[aria-pressed='true'] { background: var(--surface-2); }
.dm-list .dot { width: 32px; height: 32px; font-size: 13px; }
.dm-txt { display: flex; flex-direction: column; }
.dm-txt strong { font-size: 16px; font-weight: 600; }
.dm-txt .muted { font-size: 14px; }
.dm-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.dm-stats > div { background: var(--surface-2); border-radius: var(--r-sm); padding: 16px; display: flex; flex-direction: column; font-size: 13px; }
.dm-stats strong { font-size: 30px; }
@media (max-width: 1100px) {
  .dm { grid-template-columns: minmax(0, 1fr); gap: 24px; }
}
</style>
