<script setup lang="ts">
import type { IconName } from './AppIcon.vue'

const props = defineProps<{
  label: string
  icon: IconName
  placeholder: string
  options: readonly { value: string; label: string }[]
  disabled?: boolean
  logos?: boolean
  recommended?: string[]
  range?: 'price' | 'year' | 'km'
}>()
const model = defineModel<string>({ required: true })
const bound = defineModel<string>('bound', { required: true })
const dialog = ref<HTMLDialogElement>()
const id = useId()
const term = ref('')
const chosen = ref('')
const low = ref('')
const high = ref('')
const year = new Date().getFullYear()
const byYear = computed(() => props.range === 'year')
const title = computed(() => props.range ? { year: 'Viti', price: 'Çmimi', km: 'Kilometrat' }[props.range] : props.label)
const min = computed(() => byYear.value ? 1990 : 0)
const max = computed(() => byYear.value ? year : 1_000_000)
const step = computed(() => byYear.value ? 1 : props.range === 'price' ? PRICE_STEP : KM_STEP)
const presets = computed(() => {
  if (byYear.value) return props.options.map(o => Number(o.value))
  return props.range === 'price' ? [3000,4000,5000,6000,8000,10000,15000,20000,25000,30000,40000,50000,75000]
    : [10000,25000,50000,75000,100000,150000,200000,300000]
})
function format(n: number) {
  return byYear.value ? String(n) : props.range === 'price' ? formatEur(n) : formatNum(n) + ' km'
}
const summary = computed(() => {
  if (!props.range) return props.options.find(o => o.value === model.value)?.label || props.placeholder
  const [a,b] = byYear.value ? [model.value,bound.value] : [bound.value,model.value]
  if (a && b) return format(+a) + ' – ' + format(+b)
  return a ? 'Nga ' + format(+a) : b ? 'Deri ' + format(+b) : props.placeholder
})
const groups = computed(() => {
  const q = term.value.trim().toLowerCase()
  const all = props.options.filter(o => o.label.toLowerCase().includes(q))
  const top = q ? [] : (props.recommended ?? []).flatMap(name => all.filter(o => o.value === name))
  return [
    { name: 'Më të kërkuarat', rows: top },
    { name: top.length ? 'Markat e tjera' : '', rows: all.filter(o => !top.includes(o)) },
  ].filter(g => g.rows.length)
})
function show() {
  chosen.value = model.value
  low.value = byYear.value ? model.value : bound.value
  high.value = byYear.value ? bound.value : model.value
  term.value = ''
  dialog.value?.showModal()
  dialog.value?.querySelector('.choices')?.scrollTo(0,0)
}
function preset(value = '') {
  low.value = byYear.value ? value : ''
  high.value = byYear.value ? '' : value
}
function clear() {
  preset()
  term.value = chosen.value = ''
}
const invalid = computed(() => [low.value, high.value].some(v => v && (!/^\d+$/.test(v) || +v < min.value || +v > max.value))
  || !!(low.value && high.value && +low.value > +high.value))
function apply() {
  if (invalid.value) return
  if (props.range) {
    const a = low.value && String(Math.floor(+low.value / step.value) * step.value)
    const b = high.value && String(Math.ceil(+high.value / step.value) * step.value)
    model.value = byYear.value ? a : b
    bound.value = byYear.value ? b : a
  } else model.value = chosen.value
  dialog.value?.close()
}
// Reserve most of the price and mileage track for common values.
function position(v: string, end: number) {
  const ratio = Math.min(1, Math.max(0, (Number(v || end) - min.value) / (max.value - min.value)))
  return 1000 * (byYear.value ? ratio : Math.pow(ratio, 1/3))
}
const left = computed(() => position(low.value, min.value))
const right = computed(() => position(high.value, max.value))
function adjust(e: KeyboardEvent, lower: boolean) {
  if (!['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'].includes(e.key)) return
  e.preventDefault()
  const delta = ['ArrowLeft', 'ArrowDown'].includes(e.key) ? -step.value : step.value
  const a = Number(low.value || min.value)
  const b = Number(high.value || max.value)
  if (lower) low.value = a + delta <= min.value ? '' : String(Math.min(b, a + delta))
  else high.value = b + delta >= max.value ? '' : String(Math.max(a, b + delta))
}
function slide(e: Event, lower: boolean) {
  const fraction = Number((e.target as HTMLInputElement).value) / 1000
  const raw = min.value + (max.value - min.value) * (byYear.value ? fraction : fraction ** 3)
  const n = Math.round(raw / step.value) * step.value
  if (lower) low.value = n === min.value ? '' : String(Math.min(n, Number(high.value || max.value)))
  else high.value = n === max.value ? '' : String(Math.max(n, Number(low.value || min.value)))
}
</script>

<template>
  <button type="button" class="field" :disabled="disabled" :aria-label="$tr(title) + ', ' + $tr(summary)" aria-haspopup="dialog" @click="show">
    <span>{{ $tr(title) }}</span>
    <span class="value" :class="{ selected: model || bound }">
      <AppIcon :name="icon" :size="17" /><span>{{ $tr(summary) }}</span><AppIcon name="chevron" :size="14" />
    </span>
  </button>
  <dialog ref="dialog" :aria-labelledby="id" @click.self="dialog?.close()">
    <div class="sheet" @keydown.enter.stop>
      <header>
        <AppIcon :name="icon" :size="22" /><h2 :id="id" class="display">{{ $tr(title) }}</h2>
        <button type="button" class="btn btn-soft" :aria-label="$tr('Mbyll')" autofocus @click="dialog?.close()"><AppIcon name="close" /></button>
      </header>
      <div class="choices">
        <template v-if="range">
          <div class="limits">
            <span>{{ format(Number(low || min)) }}</span>
            <span>{{ $tr(high || byYear ? format(Number(high || max)) : 'Pa kufi') }}</span>
          </div>
          <div class="rail">
            <div><i :style="{ left: left / 10 + '%', right: 100 - right / 10 + '%' }" /></div>
            <input type="range" :aria-label="$tr('Kufiri i poshtëm')" :aria-valuetext="format(Number(low || min))" max="1000" :value="left" :style="{ zIndex: left > 990 ? 2 : 1 }" @keydown="adjust($event, true)" @input="slide($event, true)">
            <input type="range" :aria-label="$tr('Kufiri i sipërm')" :aria-valuetext="high || byYear ? format(Number(high || max)) : 'Pa kufi'" max="1000" :value="right" @keydown="adjust($event, false)" @input="slide($event, false)">
          </div>
          <div class="inputs">
            <label>{{ $tr('Minimumi') }}<input :value="low" inputmode="numeric" maxlength="7" :placeholder="String(min)" @input="low = ($event.target as HTMLInputElement).value.replace(/\D/g, '')" @keydown.enter.prevent="apply"></label>
            <label>{{ $tr('Maksimumi') }}<input :value="high" inputmode="numeric" maxlength="7" :placeholder="$tr(byYear ? String(max) : 'Pa kufi')" @input="high = ($event.target as HTMLInputElement).value.replace(/\D/g, '')" @keydown.enter.prevent="apply"></label>
          </div>
          <p v-if="invalid" role="alert">{{ $tr('Vendos kufijtë nga') }} {{ format(min) }} {{ $tr('deri në') }} {{ format(max) }}{{ $tr(', në rend rritës.') }}</p>
          <h3>{{ $tr('Zgjedhje të shpejta') }}</h3>
          <button type="button" class="row" :aria-pressed="!low && !high" @click="preset()">{{ $tr(placeholder) }}</button>
          <button v-for="n in presets" :key="n" type="button" class="row"
            :aria-pressed="byYear ? low === String(n) && !high : high === String(n) && !low" @click="preset(String(n))">
            {{ $tr(byYear ? 'Nga' : 'Deri') }} {{ format(n) }}
          </button>
        </template>
        <template v-else>
          <input v-if="logos || options.length > 8" v-model="term" type="search" :placeholder="$tr(logos ? 'Kërko markën' : 'Kërko…')" :aria-label="$tr('Kërko · ' + title)" @keydown.enter.prevent>
          <button v-if="!term" type="button" class="row" :aria-pressed="!chosen" @click="chosen = ''">{{ $tr(placeholder) }}</button>
          <template v-for="group in groups" :key="group.name">
            <h3 v-if="group.name">{{ $tr(group.name) }}</h3>
            <button v-for="o in group.rows" :key="o.value" type="button" class="row" :aria-pressed="chosen === o.value" @click="chosen = o.value">
              <span v-if="logos" class="brand-icon"><BrandLogo :name="o.value" :size="26" /></span>
              {{ $tr(o.label) }}
            </button>
          </template>
          <p v-if="!groups.length">{{ $tr('Nuk u gjet asnjë rezultat.') }}</p>
        </template>
      </div>
      <footer>
        <button type="button" class="btn btn-soft" @click="clear">{{ $tr('Pastro') }}</button>
        <button type="button" class="btn btn-acc" :disabled="invalid" @click="apply">{{ $tr('Apliko') }} <AppIcon name="check" /></button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
button, input { font: inherit; color: inherit; }
button { border: 0; cursor: pointer; }
.field { background: transparent; text-align: left; padding: 0; display: grid; grid-template-columns: minmax(0,1fr); gap: 8px; }
.field > span:first-child, h3 { text-transform: uppercase; font-size: 12px; letter-spacing: .08em; font-weight: 600; color: var(--muted); }
.value, .row, header, footer, .limits { display: flex; align-items: center; gap: 10px; }
.value, .inputs input, input[type=search] { border-radius: var(--r-sm); border: 1px solid var(--line); padding: 0 10px; height: 52px; background: var(--surface); }
.value { font-size: 14px; color: var(--muted); gap: 6px; }
.value span { flex: 1; overflow-wrap: anywhere; line-height: 1.15; }
.value svg { flex: none; }
.selected { font-size: 13px; color: var(--ink); font-weight: 600; }
.field:disabled .value { background: var(--bg); }
dialog { position: fixed; inset: auto 0 0; width: 100%; max-width: 100%; max-height: none; margin: 0; padding: 0; border: 0; border-radius: 18px 18px 0 0; background: var(--surface); color: var(--ink); }
dialog::backdrop { background: color-mix(in srgb, var(--ink) 52%, transparent); backdrop-filter: blur(4px); }
.sheet { display: flex; flex-direction: column; max-height: 88dvh; }
header, footer { padding: 12px 18px; flex: none; }
header { border-bottom: 1px solid var(--line); color: var(--accent-text); }
h2 { font-size: 24px; color: var(--ink); }
header button { margin-left: auto; height: 44px; width: 44px; padding: 0; }
.choices { overflow-y: auto; overscroll-behavior: contain; padding: 16px 18px; }
.limits { justify-content: space-between; color: var(--accent-text); font-weight: 600; }
.rail { position: relative; height: 48px; }
.rail div, .rail i { position: absolute; border-radius: 4px; inset: 22px 14px; background: var(--line); }
.rail i { inset: 0; background: var(--accent-strong); }
.rail input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; appearance: none; background: transparent; pointer-events: none; }
.rail input::-webkit-slider-thumb { appearance: none; width: 28px; height: 28px; border-radius: 50%; background: var(--surface); border: 4px solid var(--accent-strong); pointer-events: auto; }
.rail input::-moz-range-thumb { width: 22px; height: 22px; border-radius: 50%; background: var(--surface); border: 4px solid var(--accent-strong); pointer-events: auto; }
.inputs { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
label { font-size: 14px; font-weight: 600; }
.inputs input, input[type=search] { width: 100%; font-size: 16px; background: var(--surface-2); margin-top: 6px; }
h3 { margin: 22px 0 6px; }
.row { width: 100%; min-height: 52px; padding: 8px 0; text-align: left; background: transparent; border-bottom: 1px solid var(--line); }
.brand-icon { display: grid; place-items: center; flex: 0 0 39px; width: 39px; height: 26px; grid-template: 26px / 39px; }
.row::after { content: ''; margin-left: auto; border: 1px solid var(--muted); border-radius: 50%; width: 19px; height: 19px; flex: none; }
.row[aria-pressed=true] { color: var(--accent-text); font-weight: 600; }
.row[aria-pressed=true]::after { border: 6px solid var(--accent-strong); }
footer { border-top: 1px solid var(--line); padding-bottom: calc(12px + env(safe-area-inset-bottom)); }
footer .btn-acc { flex: 1; color: var(--surface); font-weight: 600; }
@media (prefers-reduced-motion: no-preference) {
  dialog[open] { animation: sheet-in 220ms cubic-bezier(.2,.8,.2,1); }
  dialog[open]::backdrop { animation: shade-in 180ms ease-out; }
}
@keyframes sheet-in { from { transform: translateY(36px); opacity: 0; } }
@keyframes shade-in { from { opacity: 0; } }
</style>
