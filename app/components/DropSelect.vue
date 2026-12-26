<script setup lang="ts">
import type { IconName } from './AppIcon.vue'

/**
 * A search filter with a native picker on touch devices and a custom desktop dropdown: a field with a small icon, the label
 * above it and a list that opens below. Built as a select-only combobox, so it works with the keyboard
 * (arrows, Home/End, Enter/Space, Escape, typing the first letters) and with screen readers.
 * '' in the model means "any" (the placeholder, always the first option).
 *
 * @prop label       Visible label, also the field's accessible name.
 * @prop icon        Icon shown in the field.
 * @prop options     Values and labels to pick from.
 * @prop placeholder Text of the "any" option.
 * @prop disabled    Greys the field out (e.g. model before a make is chosen).
 * @prop logos       The options are car makes: show each make's logo, and the chosen one in the field.
 */
const props = defineProps<{
  label: string
  icon: IconName
  options: readonly { value: string; label: string }[]
  placeholder: string
  disabled?: boolean
  logos?: boolean
}>()
const model = defineModel<string>({ default: '' })
const id = useId()
const nativePicker = ref(false)
let touchQuery: MediaQueryList | undefined
function syncPicker() {
  hide()
  nativePicker.value = !!touchQuery?.matches
}

const items = computed(() => [{ value: '', label: props.placeholder }, ...props.options])
const current = computed(() => props.options.find((o) => o.value === model.value) ?? null)
let typed = ''
let typedTimer: ReturnType<typeof setTimeout> | undefined
const open = ref(false)
/** Index in `items` of the option the keyboard or pointer is on. */
const active = ref(0)
/** True while the active option was reached with the keyboard: only then it gets the ring (a pointer shows where it is itself). */
const byKeys = ref(false)
/** The list opens above the field when there is too little room below it. */
const up = ref(false)
const root = ref<HTMLElement>()
const btn = ref<HTMLElement>()
const list = ref<HTMLElement>()

/** Keeps the active option inside the list's own scroll area. */
function reveal() {
  const box = list.value
  const el = box?.children[active.value] as HTMLElement | undefined
  if (!box || !el) return
  if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop
  else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight
}
/**
 * Runs once the list is on screen: opens it upwards when it does not fit below and there is more room above,
 * and scrolls the page just enough when it still reaches past the screen edge (a keyboard user must see the options).
 */
function place() {
  const box = list.value
  const field = btn.value
  if (!box || !field) return
  up.value = false
  const f = field.getBoundingClientRect()
  const below = window.innerHeight - f.bottom
  if (box.offsetHeight + 12 > below && f.top > below) up.value = true
  nextTick(() => {
    reveal()
    const r = box.getBoundingClientRect()
    if (r.top < 0 || r.bottom > window.innerHeight) box.scrollIntoView({ block: 'nearest' })
  })
}
function show() {
  if (props.disabled || open.value) return
  active.value = Math.max(0, items.value.findIndex((o) => o.value === model.value))
  open.value = true
  nextTick(place)
}
function hide() {
  open.value = false
  typed = '' // letters typed for one choice do not carry over to the next
}
function choose(i: number) {
  const item = items.value[i]
  if (item) model.value = item.value
  hide()
}
function move(to: number) {
  byKeys.value = true
  active.value = Math.min(items.value.length - 1, Math.max(0, to))
  nextTick(reveal)
}
/** A press on the field. Safari does not focus a button on click, and the keyboard handling needs the focus. */
function onPress() {
  btn.value?.focus()
  if (open.value) hide()
  else show()
}

// Typing letters jumps to the option that starts with them; the same letter again goes to the next such option.
/** Label as typed on a keyboard: lower case, without a leading sign ("€10,000" is found by typing "1"). */
const plain = (label: string) => label.toLowerCase().replace(/^[^\p{L}\p{N}]+/u, '')
function typeAhead(char: string) {
  clearTimeout(typedTimer)
  typed += char.toLowerCase()
  typedTimer = setTimeout(() => { typed = '' }, 600)
  const same = [...typed].every((c) => c === typed[0])
  const needle = same ? typed[0]! : typed
  const n = items.value.length
  // One repeated letter cycles from the option after the active one; a longer text searches from the top.
  const from = same && open.value ? active.value + 1 : 1
  for (let step = 0; step < n; step++) {
    const i = (from + step) % n
    if (i > 0 && plain(items.value[i]!.label).startsWith(needle)) {
      show()
      move(i)
      return
    }
  }
}

function onKey(e: KeyboardEvent) {
  if (props.disabled) return
  const last = items.value.length - 1
  if (e.key === 'Escape') {
    if (open.value) { e.preventDefault(); hide() }
  } else if (e.key === 'ArrowUp' && e.altKey) {
    if (open.value) { e.preventDefault(); choose(active.value) }
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) show()
    else move(active.value + (e.key === 'ArrowDown' ? 1 : -1))
  } else if (e.key === 'PageDown' || e.key === 'PageUp') {
    if (open.value) { e.preventDefault(); move(active.value + (e.key === 'PageDown' ? 6 : -6)) }
  } else if (e.key === 'Home' || e.key === 'End') {
    if (open.value) { e.preventDefault(); move(e.key === 'Home' ? 0 : last) }
  } else if (e.key === ' ' && typed !== '') {
    e.preventDefault() // a space inside typed text ("land r"), not a choice
    typeAhead(' ')
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    if (open.value) choose(active.value)
    else show()
  } else if (e.key === 'Tab') {
    if (open.value) choose(active.value) // like a native select: leaving with Tab keeps the highlighted option
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    typeAhead(e.key)
  }
}

/** A press anywhere outside closes the list (so only one dropdown is open at a time). */
function onOutside(e: PointerEvent) {
  if (open.value && !root.value?.contains(e.target as Node)) hide()
}
onMounted(() => {
  touchQuery = window.matchMedia('(pointer: coarse), (max-width: 680px)')
  syncPicker()
  touchQuery.addEventListener('change', syncPicker)
  document.addEventListener('pointerdown', onOutside)
})
onBeforeUnmount(() => {
  touchQuery?.removeEventListener('change', syncPicker)
  document.removeEventListener('pointerdown', onOutside)
  clearTimeout(typedTimer)
})
watch(() => props.disabled, (off) => { if (off) hide() })
// The options can change while the list is open (models arrive after the make): go back to the chosen option.
watch(() => props.options, () => {
  if (open.value) move(Math.max(0, items.value.findIndex((o) => o.value === model.value)))
})
</script>

<template>
  <div ref="root" class="ds" :class="{ off: disabled, open, up }">
    <label v-if="nativePicker" class="ds-native">
      <span class="ds-label">{{ label }}</span>
      <span class="ds-btn" aria-hidden="true">
        <span class="ds-ico" :class="{ logo: logos && current }">
          <BrandLogo v-if="logos && current" :name="current.value" :size="18" />
          <AppIcon v-else :name="icon" :size="18" />
        </span>
        <span class="ds-val" :class="{ empty: !current }">{{ current?.label ?? placeholder }}</span>
        <AppIcon name="chevron" :size="16" class="ds-chev" />
      </span>
      <select v-model="model" :disabled="disabled" :aria-label="label">
        <option v-for="o in items" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
    </label>
    <template v-else>
      <span :id="`${id}-l`" class="ds-label" @click="disabled || btn?.focus()">{{ label }}</span>
      <!-- keyup.space: Firefox clicks a button on Space keyup, which would close the list that keydown just opened. -->
      <button
        ref="btn" type="button" class="ds-btn" role="combobox" aria-haspopup="listbox" :aria-expanded="open"
        :aria-controls="`${id}-list`" :aria-labelledby="`${id}-l`" :disabled="disabled"
        :aria-activedescendant="open ? `${id}-o${active}` : undefined"
        @click="onPress" @keydown="onKey" @keyup.space.prevent @blur="hide"
      >
        <span class="ds-ico" :class="{ logo: logos && current }">
          <BrandLogo v-if="logos && current" :name="current.value" :size="18" />
          <AppIcon v-else :name="icon" :size="18" />
        </span>
        <span class="ds-val" :class="{ empty: !current }">{{ current?.label ?? placeholder }}</span>
        <AppIcon name="chevron" :size="16" class="ds-chev" />
      </button>
      <!-- pointerdown is cancelled on the whole list (options, padding, scrollbar), so the field keeps the focus and
           its keyboard while the list is pressed or scrolled. -->
      <ul v-show="open" :id="`${id}-list`" ref="list" class="ds-list" role="listbox" :aria-labelledby="`${id}-l`" @pointerdown.prevent>
        <li
          v-for="(o, i) in items" :id="`${id}-o${i}`" :key="o.value" role="option" class="ds-opt"
          :class="{ on: i === active, keys: byKeys && i === active }" :aria-selected="o.value === model"
          @pointermove="active = i; byKeys = false" @click="choose(i)"
        >
          <span v-if="logos" class="ds-ico logo"><BrandLogo v-if="o.value" :name="o.value" :size="18" /></span>
          <span class="ds-opt-t">{{ o.label }}</span>
          <AppIcon v-if="o.value === model" name="check" :size="16" class="ds-check" />
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.ds { position: relative; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.ds-native { position: relative; display: flex; flex-direction: column; gap: 8px; }
.ds-native select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; font-size: 16px; }
.ds-native:focus-within .ds-btn { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
.ds.off .ds-native .ds-btn { background: var(--bg); }
.ds-label { font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.ds-btn {
  width: 100%; height: 52px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface);
  color: var(--ink); font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; text-align: left;
  display: flex; align-items: center; gap: 10px; min-width: 0; transition: border-color .15s, box-shadow .15s, background .15s;
}
.ds-btn:hover:not(:disabled), .ds.open .ds-btn { border-color: var(--ink); }
.ds-btn:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px; border-color: var(--ink); }
.ds-btn:disabled { cursor: not-allowed; background: var(--bg); }
.ds-ico { width: 20px; height: 20px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: var(--muted); }
.ds-ico.logo { width: 30px; color: var(--ink); }
.ds-val { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ds-val.empty { color: var(--muted); font-weight: 400; }
.ds-chev { color: var(--muted); transition: transform .15s; }
.ds.open .ds-chev { transform: rotate(180deg); }

.ds-list {
  position: absolute; z-index: 30; left: 0; top: calc(100% + 6px); min-width: 100%; width: max-content; max-width: min(320px, 86vw);
  max-height: 296px; overflow-y: auto; overscroll-behavior: contain; list-style: none; margin: 0; padding: 6px;
  background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 18px 44px rgba(14,16,18,.18);
}
.ds-opt {
  min-height: 40px; padding: 8px 10px; border-radius: 8px; display: flex; align-items: center; gap: 10px;
  font-size: 15px; cursor: pointer; overflow-wrap: anywhere;
}
/* Pointer: a soft grey row. Keyboard: the same plus a ring, because the grey alone is 1.1:1 on white. */
.ds-opt { transition: background .12s ease; }
.ds-opt.on { background: var(--surface-2); }
.ds-opt.keys { box-shadow: inset 0 0 0 2px var(--ink); }
.ds.up .ds-list { top: auto; bottom: calc(52px + 6px); }
.ds-opt[aria-selected='true'] { font-weight: 600; }
.ds-opt-t { flex: 1; min-width: 0; }
.ds-check { color: var(--ink); }
/* Phones: two narrow columns. Tighter spacing, so the value is not cut after a few letters. */
@media (max-width: 680px) {
  .ds-btn { padding: 0 10px; gap: 7px; font-size: 14px; }
  .ds-ico:not(.logo) { width: 18px; }
  .ds-ico.logo { width: 26px; }
}
@media (prefers-reduced-motion: reduce) {
  .ds-chev { transition: none; }
}
</style>
