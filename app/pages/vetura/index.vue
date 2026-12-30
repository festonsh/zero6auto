<script setup lang="ts">
import type { SearchFilters } from '#shared/utils/search'

const route = useRoute()
const filters = computed(() => parseFilters(route.query as QueryLike))

const variants = computed(() => VARIANT_KEYS.filter(k => selections(filters.value[k]).length > 1))
const selected = computed(() => searchVariant(filters.value, route.query as QueryLike))
const tabs = computed(() => Object.fromEntries(variants.value.map(k => ['tab_' + k, selected.value[k]!])))
const variantOptions = { color: COLORS, body: BODIES, transmission: TRANSMISSIONS }
function switchTab(key: typeof VARIANT_KEYS[number], value: string) {
  navigateTo({ query: { ...filtersToQuery({ ...filters.value, page: 1 }), ...tabs.value, ['tab_' + key]: value } })
}
const group = computed(() => Number(route.query.grupi) || 1)
function changeGroup(n: number) {
  navigateTo({ query: { ...filtersToQuery({ ...filters.value, page: 1 }), ...tabs.value, grupi: n > 1 ? n : undefined } })
}
const { data, status, error } = await useFetch('/api/cars', {
  query: computed(() => ({ ...filtersToQuery(filters.value), ...tabs.value, grupi: group.value > 1 ? group.value : undefined })),
})

const total = computed(() => data.value?.total ?? 0)
const pages = computed(() => Math.min(Math.ceil(total.value / PAGE_SIZE), MAX_PAGE))

useSeoMeta({
  title: () => `${[filters.value.make, filters.value.model].filter(Boolean).join(' ').replaceAll('|', ', ') || 'Vetura'} nga Korea · zero6auto`,
  description: () => `${formatNum(total.value)} vetura në shitje në Kore, për import në Kosovë.`,
})

/** Every filter change goes through the URL. A filter change resets the page. */
function update(patch: Partial<SearchFilters>) {
  const next = { ...filters.value, ...patch }
  if (!('page' in patch)) next.page = 1
  if ('make' in patch && patch.make !== filters.value.make) next.model = null
  const query = filtersToQuery(next)
  for (const k of variants.value) {
    const values = selections(next[k])
    if (values.length > 1 && values.includes(selected.value[k]!)) query['tab_' + k] = selected.value[k]!
  }
  if ('page' in patch && group.value > 1) query.grupi = String(group.value)
  navigateTo({ query })
}

const YEARS = Array.from({ length: 20 }, (_, i) => new Date().getFullYear() - i)
const KMS = [0, 10000, 20000, 30000, 50000, 80000, 100000, 120000, 150000, 200000, 250000, 300000]
const PRICE_MAX = 100_000

function toInt(raw: string, max = 1_000_000): number | null {
  const digits = raw.replace(/[^\d]/g, '')
  return digits ? Math.min(max, Number(digits)) : null
}

// Preview locally while dragging. Only a completed change updates the URL.
const priceLimit = computed(() => Math.max(PRICE_MAX, (filters.value.priceTo ?? 0) + PRICE_STEP, (filters.value.priceFrom ?? 0) + PRICE_STEP))
const lower = ref(0)
const upper = ref(PRICE_MAX)
function syncPrice() {
  lower.value = filters.value.priceFrom ?? 0
  upper.value = filters.value.priceTo ?? priceLimit.value
}
watch(filters, syncPrice, { immediate: true })
function movePrice(event: Event, from: boolean) {
  const input = event.target as HTMLInputElement
  if (from) lower.value = Math.min(input.valueAsNumber, upper.value)
  else upper.value = Math.max(input.valueAsNumber, lower.value)
  input.value = String(from ? lower.value : upper.value)
}
function pickPrice(event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left - 16) / (rect.width - 32)))
  const price = Math.round(ratio * priceLimit.value / PRICE_STEP) * PRICE_STEP
  if (price < (lower.value + upper.value) / 2) lower.value = price
  else upper.value = price
  commitPrice()
}
function commitPrice() {
  const priceFrom = lower.value || null
  const priceTo = upper.value === priceLimit.value ? null : upper.value
  if (priceFrom !== filters.value.priceFrom || priceTo !== filters.value.priceTo) update({ priceFrom, priceTo })
}

// Make → model: the models the site has seen for the chosen make (/api/models, no Encar call).
// A make with none seen yet gets a free text field instead.
const { data: modelList } = await useFetch('/api/models', {
  query: computed(() => ({ marka: filters.value.make ?? undefined })),
  transform: (r) => r.models,
  default: () => [] as string[],
})
const MAKE_OPTIONS = MAKES.map((m) => ({ value: m, label: m }))
const modelOptions = computed(() => {
  const list = [...modelList.value]
  const cur = filters.value.model
  for (const m of selections(cur)) if (!list.includes(m)) list.unshift(m)
  return list.map((m) => ({ value: m, label: m }))
})
const modelDraft = ref(filters.value.model ?? '')
watch(() => filters.value.model, (m) => { modelDraft.value = m ?? '' })
function applyModel() {
  const m = modelDraft.value.trim()
  update({ model: m || null })
}
/** Two-way binding for a FilterSelect: '' clears the filter. */
function pick<K extends 'make' | 'model' | 'fuel' | 'transmission' | 'body' | 'seats' | 'source'>(key: K) {
  return computed({
    get: () => (filters.value[key] ?? '') as string,
    set: (v: string) => update({ [key]: v || null } as Partial<SearchFilters>),
  })
}
const make = pick('make')
const model = pick('model')
const fuel = pick('fuel')
const transmission = pick('transmission')
const body = pick('body')
const seats = pick('seats')
const source = pick('source')
/** Same for the number filters. */
function pickNum<K extends 'yearFrom' | 'yearTo' | 'kmFrom' | 'kmTo'>(key: K) {
  return computed({
    get: () => (filters.value[key] === null ? '' : String(filters.value[key])),
    set: (v: string) => update({ [key]: v === '' ? null : Number(v) } as Partial<SearchFilters>),
  })
}
const yearFrom = pickNum('yearFrom')
const yearTo = pickNum('yearTo')
const kmFrom = pickNum('kmFrom')
const kmTo = pickNum('kmTo')
const YEAR_OPTIONS = YEARS.map((y) => ({ value: String(y), label: String(y) }))
const KM_OPTIONS = KMS.slice(1).map((k) => ({ value: String(k), label: `${formatNum(k)} km` }))

// Grid / list view is a display preference, not a filter: kept out of the URL.
const columns = useState<1 | 2>('mobile-car-columns', () => 1)
const phone = ref(false)
let mobileQuery: MediaQueryList | undefined
function updateViewport() { phone.value = !!mobileQuery?.matches }
onMounted(() => {
  mobileQuery = window.matchMedia('(max-width: 680px)')
  updateViewport()
  mobileQuery.addEventListener('change', updateViewport)
})
onBeforeUnmount(() => mobileQuery?.removeEventListener('change', updateViewport))
const view = useState<'grid' | 'list'>('search-view', () => 'grid')
const layout = computed(() => phone.value ? 'grid' : view.value)

// "Ruaj kërkimin": the current URL saved in localStorage.
const SAVED_KEY = 'zero6auto:saved-search'
const savedSearch = ref<string | null>(null)
onMounted(() => {
  try { savedSearch.value = localStorage.getItem(SAVED_KEY) } catch { /* storage blocked */ }
})
const isSaved = computed(() => savedSearch.value === route.fullPath)
function saveSearch() {
  const next = isSaved.value ? null : route.fullPath
  savedSearch.value = next
  try {
    if (next) localStorage.setItem(SAVED_KEY, next)
    else localStorage.removeItem(SAVED_KEY)
  } catch { /* keep in memory */ }
}

// The filter panel: a panel under the toolbar on phones (≤ 680 px), a window in the middle of the screen on wider
// screens (the client's wish, 2026-12-27). It stays open while filters change; it closes with "Shfaq N vetura", the
// close button, Escape or a click beside it, or when the visitor leaves the page, never on its own after a choice.
const filtersOpen = ref(false)
watch(() => route.path, () => { filtersOpen.value = false })
// Coming from the home page's "Më shumë filtra": the filters open by themselves.
// The wish is used once, so a later visit or the Back button does not open them again.
const openFiltersWish = useState('open-filters', () => false)
onMounted(() => {
  if (!openFiltersWish.value) return
  openFiltersWish.value = false
  filtersOpen.value = true
})

// The window (wider screens only): focus moves into it and back to the button that opened it, Tab stays inside,
// and the page behind does not scroll.
const panel = ref<HTMLElement>()
let opener: HTMLElement | null = null
const windowOpen = computed(() => filtersOpen.value && !phone.value)
/** Stops the page behind from scrolling; the scrollbar's width is kept as padding so nothing jumps sideways. */
function lockPage(lock: boolean) {
  const root = document.documentElement
  const bar = window.innerWidth - root.clientWidth
  root.style.overflow = lock ? 'hidden' : ''
  root.style.paddingRight = lock && bar > 0 ? `${bar}px` : ''
}
watch(windowOpen, async (open) => {
  if (!import.meta.client) return
  lockPage(open)
  if (open) {
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    await nextTick()
    panel.value?.focus()
  } else if (opener) {
    if (!phone.value) opener.focus()
    opener = null
  }
}, { flush: 'post' })
onBeforeUnmount(() => { if (import.meta.client) lockPage(false) })
/** Escape closes the window; Tab and Shift+Tab go round inside it. */
function onPanelKey(event: KeyboardEvent) {
  if (!windowOpen.value || !panel.value) return
  if (event.key === 'Escape') { filtersOpen.value = false; return }
  if (event.key !== 'Tab') return
  const stops = [...panel.value.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), select:not(:disabled), input:not(:disabled)')]
    .filter((el) => el.offsetParent !== null)
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (!first || !last) return
  const at = document.activeElement
  if (event.shiftKey && (at === first || at === panel.value)) { event.preventDefault(); last.focus() }
  else if (!event.shiftKey && at === last) { event.preventDefault(); first.focus() }
}

const label = (list: readonly { value: string; label: string }[], v: string | null) => list.find((x) => x.value === v)?.label ?? ''

const active = computed(() => {
  const f = filters.value
  const out: { label: string; clear: Partial<SearchFilters> }[] = []
  for (const v of selections(f.make)) out.push({ label: v, clear: { make: toggleSelection(f.make, v) || null } })
  for (const v of selections(f.model)) out.push({ label: v, clear: { model: toggleSelection(f.model, v) || null } })
  if (f.priceFrom !== null) out.push({ label: `nga ${formatEur(f.priceFrom)}`, clear: { priceFrom: null } })
  if (f.priceTo !== null) out.push({ label: `deri ${formatEur(f.priceTo)}`, clear: { priceTo: null } })
  if (f.yearFrom !== null) out.push({ label: `viti nga ${f.yearFrom}`, clear: { yearFrom: null } })
  if (f.yearTo !== null) out.push({ label: `viti deri ${f.yearTo}`, clear: { yearTo: null } })
  if (f.kmFrom !== null) out.push({ label: `nga ${formatNum(f.kmFrom)} km`, clear: { kmFrom: null } })
  if (f.kmTo !== null) out.push({ label: `deri ${formatNum(f.kmTo)} km`, clear: { kmTo: null } })
  for (const v of selections(f.transmission)) out.push({ label: label(TRANSMISSIONS, v), clear: { transmission: toggleSelection(f.transmission, v) || null } })
  for (const v of selections(f.fuel)) out.push({ label: label(FUELS, v), clear: { fuel: toggleSelection(f.fuel, v) || null } })
  for (const v of selections(f.body)) out.push({ label: label(BODIES, v), clear: { body: toggleSelection(f.body, v) || null } })
  if (f.seats !== null) out.push({ label: label(SEATS, f.seats), clear: { seats: null } })
  if (f.source !== null) out.push({ label: label(SOURCES, f.source), clear: { source: null } })
  for (const v of selections(f.color)) out.push({ label: label(COLORS, v), clear: { color: toggleSelection(f.color, v) || null } })
  return out
})

/** Page buttons: first, last, and two either side of the current one. */
const pageList = computed(() => {
  const cur = filters.value.page
  const last = pages.value
  const set = new Set([1, last, cur - 2, cur - 1, cur, cur + 1, cur + 2].filter((p) => p >= 1 && p <= last))
  const sorted = [...set].sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1]! > 1) out.push('…')
    out.push(p)
  })
  return out
})

const resultsTop = ref<HTMLElement>()
/** A new page of results: glide back to the start of the results, not to the top of the site. */
function goPage(p: number) {
  update({ page: p })
  resultsTop.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const errorText = computed(() =>
  error.value?.statusCode === 429
    ? 'Kufiri ditor i kërkimeve u arrit. Provoni përsëri nesër.'
    : 'Veturat nuk u ngarkuan tani. Provoni përsëri pak më vonë.',
)
</script>

<template>
  <div>
    <nav class="crumbs" :aria-label="$tr('Vendndodhja')">
      <NuxtLink to="/" class="link">{{ $tr('Ballina') }}</NuxtLink><span aria-hidden="true">/</span>
      <NuxtLink to="/vetura" class="link">{{ $tr('Vetura') }}</NuxtLink><span aria-hidden="true">/</span>
      <span aria-current="page">{{ $tr('Kërko') }}</span>
    </nav>

    <section class="s-head">
      <h1 class="display s-title"><span class="num" data-testid="total">{{ formatNum(total) }}</span> <span class="muted">{{ $tr('vetura') }}</span></h1>
      <div class="s-tools">
        <div class="seg mobile-cols" role="group" :aria-label="$tr('Vetura për rresht')">
          <button v-for="n in ([1, 2] as const)" :key="n" type="button" :aria-pressed="columns === n"
            :aria-label="$tr(n === 1 ? 'Një veturë për rresht' : 'Dy vetura për rresht')" @click="columns = n">
            <svg width="24" height="20" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <rect v-if="n === 1" x="1.5" y="2" width="21" height="16" rx="2" />
              <g v-else>
                <rect x="1.5" y="2" width="9" height="16" rx="2" />
                <rect x="13.5" y="2" width="9" height="16" rx="2" />
              </g>
            </svg>
          </button>
        </div>
        <div class="seg desktop-view" role="group" :aria-label="$tr('Pamja')">
          <button type="button" :aria-pressed="view === 'grid'" @click="view = 'grid'">{{ $tr('Rrjetë') }}</button>
          <button type="button" :aria-pressed="view === 'list'" @click="view = 'list'">{{ $tr('Listë') }}</button>
        </div>
        <label class="s-sort">
          <span>{{ $tr('Rendit sipas') }}</span>
          <select :value="filters.sort" @change="update({ sort: ($event.target as HTMLSelectElement).value as SearchFilters['sort'] })">
            <option v-for="s in SORTS" :key="s.value" :value="s.value">{{ $tr(s.label) }}</option>
          </select>
        </label>
        <button type="button" class="btn btn-ink s-filter-btn" :aria-expanded="filtersOpen" aria-controls="s-filters"
          :aria-label="$tr(filtersOpen ? 'Mbyll filtrat' : 'Filtrat')" @click="filtersOpen = !filtersOpen">
          <AppIcon :name="filtersOpen ? 'close' : 'filter'" :size="20" />
          <span>{{ $tr('Filtrat') }}</span><strong v-if="active.length">{{ active.length }}</strong>
        </button>
      </div>
    </section>

    <section class="s-wrap">
      <div v-if="filtersOpen" class="s-shade" @click="filtersOpen = false" />
      <div
        id="s-filters" ref="panel" class="s-filters card" :data-open="filtersOpen" :aria-label="$tr('Filtrat')"
        :role="phone ? 'region' : 'dialog'" :aria-modal="phone ? undefined : 'true'" tabindex="-1" @keydown="onPanelKey"
      >
        <div class="f-head">
          <strong class="display">{{ $tr('Filtrat') }}</strong>
          <NuxtLink to="/vetura" class="f-clear">{{ $tr('Pastro') }}</NuxtLink>
          <button type="button" class="f-close" :aria-label="$tr('Mbyll dritaren e filtrave')" @click="filtersOpen = false">
            <AppIcon name="close" :size="20" />
          </button>
        </div>

        <div class="f-group f-selects">
          <FilterSelect multiple v-model="make" :label="$tr('Prodhuesi')" :placeholder="$tr('Të gjithë prodhuesit')" :options="MAKE_OPTIONS" />
          <FilterSelect multiple
            v-if="!filters.make || modelOptions.length" v-model="model" :label="$tr('Modeli')" :placeholder="$tr('Të gjitha modelet')"
            :options="modelOptions" :disabled="!filters.make" :hint="$tr(filters.make ? undefined : 'Zgjidhni prodhuesin së pari')"
          />
          <form v-else class="fs-free" @submit.prevent="applyModel">
            <label class="fs-free-l" for="f-model">{{ $tr('Modeli') }}</label>
            <input id="f-model" v-model="modelDraft" :placeholder="$tr('p.sh. XC60')" maxlength="60" @change="applyModel">
          </form>
          <FilterSelect multiple v-model="fuel" :label="$tr('Karburanti')" :placeholder="$tr('Çdo karburant')" :options="FUELS" />
          <FilterSelect multiple v-model="transmission" :label="$tr('Transmisioni')" :placeholder="$tr('Çdo transmision')" :options="TRANSMISSIONS" />
          <FilterSelect multiple v-model="body" :label="$tr('Lloji i veturës')" :placeholder="$tr('Çdo lloj')" :options="BODIES" />
          <FilterSelect v-model="seats" :label="$tr('Ulëse')" :placeholder="$tr('Çdo numër')" :options="SEATS" />
          <FilterSelect v-model="source" :label="$tr('Burimi')" :placeholder="$tr('Të gjitha veturat')" :options="SOURCES" />
        </div>

        <div class="f-group f-pair">
          <div class="fs-free">
            <label class="fs-free-l" id="f-min-label" for="f-pf">{{ $tr('Çmimi nga (€)') }}</label>
            <input id="f-pf" :value="lower || ''" inputmode="numeric" placeholder="0" @change="update({ priceFrom: toInt(($event.target as HTMLInputElement).value) })">
          </div>
          <div class="fs-free">
            <label class="fs-free-l" id="f-max-label" for="f-pt">{{ $tr('Çmimi deri (€)') }}</label>
            <input id="f-pt" :value="upper === priceLimit ? '' : upper" inputmode="numeric" :placeholder="$tr('Pa kufi')" @change="update({ priceTo: toInt(($event.target as HTMLInputElement).value) })">
          </div>
          <div class="bar f-bar" @click.self="pickPrice">
            <div class="bar-track">
              <span class="bar-fill" :style="{ left: lower / priceLimit * 100 + '%', right: (1 - upper / priceLimit) * 100 + '%' }" />
            </div>
            <input type="range" min="0" :max="priceLimit" :step="PRICE_STEP" :value="lower"
              aria-labelledby="f-min-label" :aria-valuetext="formatEur(lower)" :style="{ zIndex: lower + upper > priceLimit ? 2 : 0 }"
              @input="movePrice($event, true)" @change="commitPrice" @pointercancel="syncPrice">
            <input type="range" min="0" :max="priceLimit" :step="PRICE_STEP" :value="upper"
              aria-labelledby="f-max-label" :aria-valuetext="upper === priceLimit ? $tr('Pa kufi') : formatEur(upper)"
              @input="movePrice($event, false)" @change="commitPrice" @pointercancel="syncPrice">
          </div>
        </div>

        <div class="f-group f-pair">
          <FilterSelect v-model="yearFrom" :label="$tr('Viti nga')" :placeholder="$tr('Çdo vit')" :options="YEAR_OPTIONS" />
          <FilterSelect v-model="yearTo" :label="$tr('Viti deri')" :placeholder="$tr('Çdo vit')" :options="YEAR_OPTIONS" />
        </div>

        <div class="f-group f-pair">
          <FilterSelect v-model="kmFrom" :label="$tr('Km nga')" placeholder="0 km" :options="KM_OPTIONS" />
          <FilterSelect v-model="kmTo" :label="$tr('Km deri')" :placeholder="$tr('Pa kufi')" :options="KM_OPTIONS" />
        </div>

        <fieldset class="f-group f-colors">
          <legend>{{ $tr('Ngjyra e jashtme') }}</legend>
          <div class="swatches">
            <button
              v-for="c in COLORS" :key="c.value" type="button" class="swatch" :aria-label="$tr(c.label)" :title="$tr(c.label)"
              :aria-pressed="selections(filters.color).includes(c.value)" :style="{ background: c.hex }"
              @click="update({ color: toggleSelection(filters.color, c.value) || null })"
            />
          </div>
        </fieldset>

        <!-- Desktop: a solid bar at the bottom of the window. A fading shadow here washed out the colours scrolling under it. -->
        <div class="f-foot">
          <button type="button" class="btn btn-acc btn-lg s-show" @click="filtersOpen = false">{{ $tr('Shfaq') }} {{ formatNum(total) }} {{ $tr('vetura') }}</button>
        </div>
      </div>

      <div ref="resultsTop" class="s-results">
        <div class="s-active" :class="{ empty: !active.length && !isSaved }">
          <div class="s-chips">
            <span v-if="!active.length" class="muted">{{ $tr('Asnjë filtër aktiv') }}</span>
            <button v-for="a in active" :key="a.label" type="button" class="btn btn-soft s-chip" :aria-label="$tr(`Hiq filtrin ${a.label}`)" @click="update(a.clear)">
              {{ $tr(a.label) }} <AppIcon name="close" :size="14" />
            </button>
          </div>
          <ClientOnly>
            <button type="button" class="btn btn-out s-save" :aria-pressed="isSaved" :disabled="!active.length && !isSaved" @click="saveSearch">
              <svg width="16" height="18" viewBox="0 0 16 18" :fill="isSaved ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M2 16V3a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 14 3v13l-6-4z" stroke-linejoin="round" />
              </svg>
              <span>{{ $tr(isSaved ? 'Kërkimi u ruajt ✓' : 'Ruaj kërkimin') }}</span>
            </button>
          </ClientOnly>
        </div>

        <div v-if="variants.length" class="s-part">
          <p>{{ $tr('Rezultatet sipas zgjedhjes. Zgjidhni grupin që doni të shihni.') }}</p>
          <div v-for="key in variants" :key="key" class="wrap">
            <button v-for="v in selections(filters[key])" :key="v" type="button" class="pill"
              :aria-pressed="selected[key] === v" @click="switchTab(key, v)">{{ label(variantOptions[key], v) }}</button>
          </div>
        </div>
        <div v-if="data?.group && !error" class="s-part">
          <p role="status">{{ $tr('Grupi') }} {{ data.group }} · {{ total }} {{ $tr('përputhje nga') }} {{ data.scanned }} {{ $tr('vetura të kontrolluara.') }}</p>
          <div class="wrap">
            <button v-if="data.group > 1" type="button" class="btn btn-soft" @click="changeGroup(data.group - 1)">{{ $tr('Grupi i kaluar') }}</button>
            <button v-if="data.more" type="button" class="btn btn-ink" @click="changeGroup(data.group + 1)">{{ $tr('Shiko grupin tjetër') }}</button>
          </div>
        </div>
        <p v-if="data?.partial && !error" class="s-part muted" role="status">{{ $tr('Lista e plotë nuk është e disponueshme për momentin. Po shfaqen') }} {{ formatNum(total) }} {{ $tr('vetura nga kërkimet e fundit.') }}</p>
        <p v-if="error" class="s-msg card" role="alert">{{ $tr(errorText) }}</p>
        <div v-else-if="status === 'success' && data && !data.cars.length" class="s-msg card no-matches">
          <div class="car-search" aria-hidden="true">
            <svg class="hills" viewBox="0 0 720 130" preserveAspectRatio="none">
              <circle cx="537" cy="44" r="32" fill="var(--accent-soft)" />
              <path fill="var(--surface-2)" d="M0 109 107 54Q128 42 147 51L207 78 335 21Q358 11 383 26L470 75 516 55Q536 47 557 58L720 113V130H0Z" />
              <path fill="var(--bg)" d="M0 122Q100 79 182 100T390 95Q475 63 558 91T720 96V130H0Z" />
              <path stroke="var(--line)" stroke-width="3" stroke-linecap="round" d="M54 34h46m-18-9h34m314 7h39m149 18h49m-32-9h14" />
            </svg>
            <svg class="road-sign" viewBox="0 0 44 88">
              <path stroke="var(--muted)" stroke-width="4" d="M22 22v66" />
              <path fill="var(--golf-red)" stroke="var(--surface)" stroke-width="2" d="M13 1h18l12 12v18L31 43H13L1 31V13Z" />
              <text x="22" y="27" fill="var(--surface)" text-anchor="middle" font-size="13" font-weight="800">STOP</text>
            </svg>
            <span class="stop-message">{{ $tr('Ndrroje filterin :)') }}</span>
            <svg class="golf" viewBox="0 0 200 84" fill="var(--ink)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round">
              <ellipse cx="101" cy="79" rx="94" ry="4" opacity=".15" stroke="none" />
              <g class="chassis">
                <path fill="var(--golf-red)" d="M9 63V36L20 9Q56 4 105 7L140 34 187 39 192 43V63L177 68H20Z" />
                <path d="M16 7 39 6 35 9 17 11Z" />
                <path fill="var(--golf-shadow)" stroke="none" d="M10 51h181v12H10Z" />
                <path stroke="var(--surface)" opacity=".45" stroke-width="1.4" d="M23 37h112l50 5" />
                <path fill="var(--ink-3)" d="M22 34 31 12H67V34ZM74 12H105L132 34H74Z" />
                <path stroke="var(--on-dark)" stroke-width="1.5" d="M43 15 30 30m20-15L37 30" />
                <clipPath id="golf-window">
                  <path d="M75 13H105L115 22V33H75Z" />
                </clipPath>
                <g clip-path="url(#golf-window)">
                  <g class="window-glass">
                    <rect x="74" y="12" width="42" height="22" fill="var(--muted-dark)" stroke="none" />
                    <path stroke="var(--surface)" stroke-width="1.6" d="M74 13H116M96 15 82 30m22-15L90 30" />
                  </g>
                </g>
                <path fill="none" stroke-width="1.4" d="M70 9v54h61l4-26M116 21v13" />
                <path d="M10 48h180v3H10ZM76 39h10v2H76ZM123 30h10v7h-10ZM5 55h19v11H5ZM175 55h22v11h-22ZM60 63h77v4H60Z" />
                <path fill="var(--surface)" d="M183 42h8v10h-8Z" />
                <path fill="var(--golf-shadow)" d="M9 39h10v13H9Z" />
                <path stroke="var(--golf-red)" stroke-width="1.4" d="M6 58h17m154 0h19" />
                <path stroke="var(--accent)" stroke-width="2" d="M11 42h6m168 18h7" />
                <path fill="none" stroke-width="1" d="M28 40h9v5h-9Z" />
                <path d="M23 67a20 20 0 0 1 40 0h-4a16 16 0 0 0-32 0Zm112 0a20 20 0 0 1 40 0h-4a16 16 0 0 0-32 0Z" />
              </g>
              <g class="driver" stroke-width="1.8" stroke-linecap="round" fill="var(--driver-skin)">
                <path fill="var(--surface)" d="M77 35q2-11 17-11t17 11Z" />
                <path d="M89 22v6q5 6 10 0v-6Z" />
                <path d="M81 12q0-13 14-13t14 13v4q5-1 3 4l-4 2q-3 7-13 7t-13-7q-6-1-5-6l4-1Z" />
                <path fill="var(--ink)" d="M81 17Q73 3 86 0q7-9 22 0l4-1q0 7-6 9l2 8-4-8q-8 4-19 1Z" />
                <path fill="none" d="M87 13l4-1m9 0 4 1" />
                <path stroke-width="3" d="M90 17v.5m11-.5v.5" />
                <ellipse class="talk" cx="96" cy="23" rx="3.5" ry="2.5" fill="var(--ink)" stroke="none" />
                <path d="M79 34q0-5 5-4t5 5v3q-5 3-10 0Zm24 0q0-5 5-4t5 5v3q-5 3-10 0Z" />
              </g>
              <g v-for="x in [43,155]" :key="x" :transform="`translate(${x} 65)`">
                <circle r="15" />
                <g class="rim">
                  <circle r="10" fill="var(--surface)" />
                  <path v-for="n in 8" :key="n" :transform="`rotate(${n * 45})`" stroke-width="1.2" fill="none" d="M-2-8 0-3 2-8" />
                  <circle r="3" fill="var(--surface)" />
                </g>
              </g>
            </svg>
          </div>
          <strong class="display h-md">{{ $tr(data.group ? 'Asnjë përputhje në këtë grup.' : 'Asnjë veturë me këta filtra.') }}</strong>
          <p class="muted">{{ $tr('Provoni një çmim më të lartë ose hiqni një filtër.') }}</p>
          <NuxtLink to="/vetura" class="btn btn-out">{{ $tr('Pastro filtrat') }}</NuxtLink>
        </div>
        <div v-else :class="[layout === 'grid' ? 's-grid' : 's-list', { two: columns === 2 }]" :aria-busy="status === 'pending'" data-testid="results">
          <CarCard v-for="(c, i) in data?.cars ?? []" :key="c.id" :car="c" :eager="i < 3" :priority="i === 0" :layout="layout" />
        </div>

        <nav v-if="pages > 1" class="s-pages" :aria-label="$tr('Faqet')">
          <span class="num muted">{{ formatNum(Math.min(filters.page * PAGE_SIZE, total)) }} {{ $tr('nga') }} {{ formatNum(total) }} {{ $tr('vetura') }}</span>
          <div class="wrap">
            <button type="button" class="pg" :disabled="filters.page <= 1" :aria-label="$tr('Faqja e mëparshme')" @click="goPage(filters.page - 1)">
              <AppIcon name="arrow" style="transform: scaleX(-1)" />
            </button>
            <template v-for="(p, i) in pageList" :key="i">
              <span v-if="p === '…'" class="pg-gap" aria-hidden="true">…</span>
              <button v-else type="button" class="pg num" :aria-current="p === filters.page ? 'page' : undefined" @click="goPage(p)">{{ formatNum(p) }}</button>
            </template>
            <button type="button" class="pg" :disabled="filters.page >= pages" :aria-label="$tr('Faqja tjetër')" @click="goPage(filters.page + 1)">
              <AppIcon name="arrow" />
            </button>
          </div>
        </nav>
      </div>
    </section>
  </div>
</template>

<style scoped>
.s-results { scroll-margin-top: 16px; min-width: 0; }
.wrap { display: flex; flex-wrap: wrap; gap: 6px; }
.crumbs { padding: 28px var(--pad-x) 0; display: flex; gap: 8px; align-items: center; font-size: 14px; color: var(--muted); }
.crumbs .link { font-weight: 400; }
.crumbs [aria-current] { color: var(--ink); }

.s-head { padding: 24px var(--pad-x) 0; display: flex; justify-content: space-between; align-items: flex-end; gap: 14px; flex-wrap: wrap; }
.s-title { font-size: clamp(42px, 6vw, 88px); }
.s-tools { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; }
.seg { display: flex; padding: 5px; border-radius: var(--r-pill); background: var(--surface); }
.mobile-cols { display: none; }
.s-filter-btn { height: 54px; padding: 0 22px; gap: 10px; font-size: 15px; }
.s-filter-btn strong { background: var(--accent-strong); color: var(--surface); border-radius: 6px; padding: 2px 7px; font-size: 12px; }
.seg button { height: 44px; padding: 0 20px; border-radius: var(--r-pill); border: 0; background: transparent; cursor: pointer; font-size: 14px; font-weight: 600; }
.seg button[aria-pressed='true'] { background: var(--ink); color: #fff; }
.s-sort {
  height: 54px; padding: 0 20px; border-radius: var(--r-pill); background: var(--surface);
  display: flex; flex-direction: column; justify-content: center; min-width: 220px;
}
.s-sort:focus-within { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
.s-sort span { font-size: 12px; color: var(--muted); }
.s-sort select { border: 0; background: transparent; font-size: 14px; font-weight: 600; outline: none; cursor: pointer; padding: 0; min-height: 28px; }

.s-wrap { padding: 32px var(--pad-x) 0; position: relative; }
.s-shade, .f-close { display: none; }
.s-filters[data-open='false'] { display: none; }
.s-filters:focus { outline: none; }
/* The button stays at the bottom of the panel while the filters scroll. */
.f-foot { display: contents; }
.s-show { display: flex; width: 100%; margin-top: 16px; position: sticky; bottom: 12px; z-index: 2; box-shadow: 0 0 0 8px var(--surface), 0 -14px 18px 0 var(--surface); }
.s-filters { padding: 24px; }
.f-head { display: flex; justify-content: space-between; align-items: center; padding-bottom: 20px; }
.f-head strong { font-size: 28px; }
.f-clear { font-size: 14px; color: var(--muted); text-decoration: underline; padding: 8px 0; }
.f-clear:hover { color: var(--accent-text); }
.f-selects { gap: 16px; }
.f-group.f-pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.f-bar { grid-column: 1 / -1; }
.fs-free { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.fs-free-l { font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.fs-free input {
  width: 100%; height: 52px; padding: 0 16px; border-radius: 10px; border: 1px solid var(--line);
  background: var(--surface); color: var(--ink); font: inherit; font-size: 15px; font-weight: 500; transition: border-color .15s, box-shadow .15s;
}
.fs-free input::placeholder { color: var(--muted); font-weight: 400; }
.fs-free input:hover { border-color: var(--ink); }
.fs-free input:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px; border-color: var(--ink); }
.f-group { border: 0; margin: 0; padding: 20px 0; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.f-group legend { font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); padding: 0; margin-bottom: 12px; float: left; width: 100%; }
.bar { position: relative; height: 40px; margin: -4px 0; }
.bar-track { pointer-events: none; position: absolute; inset: 18px 16px; background: var(--line); border-radius: 4px; }
.bar-fill { position: absolute; inset-block: 0; background: var(--ink); border-radius: inherit; }
.bar input {
  position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; margin: 0; border: 0;
  appearance: none; background: transparent; pointer-events: none; touch-action: pan-y;
}
.bar input::-webkit-slider-thumb {
  appearance: none; width: 32px; height: 32px; border: 0; border-radius: 50%; pointer-events: auto; cursor: grab;
  background: radial-gradient(circle, var(--surface) 8px, var(--ink) 9px 10px, transparent 11px);
}
.bar input::-moz-range-thumb {
  width: 32px; height: 32px; border: 0; border-radius: 50%; pointer-events: auto; cursor: grab;
  background: radial-gradient(circle, var(--surface) 8px, var(--ink) 9px 10px, transparent 11px);
}
.bar input:focus-visible { outline: 2px solid var(--accent-strong); }
.swatches { display: flex; flex-wrap: wrap; gap: 8px; }
.swatch { width: 36px; height: 36px; border-radius: 999px; border: 1px solid #8A9094; cursor: pointer; padding: 0; }
.swatch[aria-pressed='true'] { outline: 2px solid var(--ink); outline-offset: 2px; }

.s-active {
  display: flex; justify-content: space-between; align-items: center; gap: 8px; background: var(--surface);
  border-radius: var(--r-md); padding: 8px 8px 8px 22px; min-height: 56px; font-size: 14px;
}
.s-chips { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.s-chip { height: 36px; padding: 0 14px; font-size: 13px; font-weight: 500; }
.s-save { height: 40px; padding: 0 18px; flex-shrink: 0; }
.s-save svg { display: none; }
.s-save[aria-pressed='true'] { background: var(--ink); color: #fff; }
.s-grid { margin-top: 12px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.s-list { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
.s-grid, .s-list { transition: opacity .25s ease; }
.s-grid[aria-busy='true'], .s-list[aria-busy='true'] { opacity: .55; pointer-events: none; animation: s-wait 1s ease-in-out infinite alternate; }
@keyframes s-wait { to { opacity: .8; } }
.s-msg { margin-top: 12px; padding: 40px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
.s-msg p { margin: 0; }
.no-matches { align-items: center; text-align: center; }
.no-matches .btn { margin-top: 6px; }
.car-search {
  --golf-red: hsl(356 83% 46%);
  --trip: 10s linear infinite;
  position: relative; width: min(100%, 790px); height: clamp(154px, 16vw, 175px);
  overflow: hidden; container-type: inline-size;
  mask-image: linear-gradient(to right, transparent, black 7% 93%, transparent);
}
.car-search::before, .car-search::after { content: ''; position: absolute; inset-inline: 0; }
.car-search::before { bottom: 0; height: 18px; background: var(--line); border-top: 2px solid var(--muted); }
.car-search::after { bottom: 6px; height: 3px; background: repeating-linear-gradient(90deg, var(--surface) 0 24px, transparent 24px 46px); }
.hills { position: absolute; inset: 0 0 20px; width: 100%; height: calc(100% - 20px); }
.road-sign { position: absolute; bottom: 20px; left: 75%; height: 66%; }
.golf { overflow: visible; --driver-skin: hsl(28 90% 76%); --golf-shadow: hsl(355 85% 32%); position: absolute; width: clamp(110px, 25cqw, 190px); bottom: 13px; left: 0; transform: translateX(calc(73cqw - 100%)); }
.stop-message {
  position: absolute; bottom: clamp(73px, 22cqw, 105px); right: 27%; min-width: clamp(110px, 25cqw, 190px);
  padding: 7px 12px; border-radius: var(--r-pill); background: var(--ink); color: var(--surface);
  font-size: clamp(14px, 3cqw, 17px); font-weight: 700; white-space: nowrap;
}
.stop-message::after {
  content: ''; position: absolute; left: 48%; bottom: -5px; width: 10px; height: 10px;
  background: inherit; transform: translateX(-50%) rotate(45deg);
}
@media (prefers-reduced-motion: no-preference) {
  .golf { animation: golf-drive var(--trip); }
  .window-glass { animation: roll-window var(--trip); }
  .driver { transform-origin: 95px 34px; animation: lean-out var(--trip); }
  .talk { transform-origin: 96px 23px; animation: speak var(--trip); }
  .stop-message { animation: stop-notice var(--trip); }
  .rim { transform-box: fill-box; transform-origin: center; animation: wheel-turn var(--trip); }
}
@keyframes golf-drive {
  from { transform: translateX(-100%); animation-timing-function: ease-out; }
  39%, 81% { transform: translateX(calc(73cqw - 100%)); animation-timing-function: ease-in; }
  to { transform: translateX(100cqw); }
}
@keyframes wheel-turn {
  from { transform: rotate(0); animation-timing-function: ease-out; }
  39%, 81% { transform: rotate(3turn); animation-timing-function: ease-in; }
  to { transform: rotate(5turn); }
}
@keyframes roll-window {
  0%, 40%, 80%, 100% { transform: translateY(0); animation-timing-function: ease-in-out; }
  47%, 74% { transform: translateY(23px); animation-timing-function: ease-in-out; }
}
@keyframes stop-notice {
  0%, 51%, 69%, 100% { opacity: 0; transform: translateY(8px) scale(.85); }
  54% { opacity: 1; transform: translateY(-2px) scale(1.05); }
  56%, 66% { opacity: 1; transform: none; }
}
@keyframes lean-out {
  0%, 48%, 73%, 100% { opacity: 0; transform: scale(.28) translateY(-20px); }
  52%, 68% { opacity: 1; transform: rotate(5deg); }
  60% { opacity: 1; transform: rotate(-5deg); }
}
@keyframes speak {
  0%, 52%, 56%, 60%, 64%, 68%, 100% { transform: scaleY(.33); }
  54%, 58%, 62%, 66% { transform: scaleY(1); }
}
.s-pages { margin-top: 40px; display: flex; flex-direction: column; align-items: center; gap: 16px; font-size: 14px; }
.pg {
  min-width: 46px; height: 46px; padding: 0 12px; border-radius: var(--r-pill); border: 0; background: var(--surface);
  cursor: pointer; font-size: 14px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center;
}
.pg[aria-current='page'] { background: var(--ink); color: #fff; }
.pg:disabled { opacity: .4; cursor: default; }
.pg-gap { min-width: 24px; display: inline-flex; align-items: center; justify-content: center; }

@media (max-width: 1360px) { .s-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1020px) { .s-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* Wider than a phone: the filters are a window in the middle of the screen, over a dimmed page. */
@media (min-width: 681px) {
  .s-shade { display: block; position: fixed; inset: 0; z-index: 90; background: rgba(14,16,18,.58); }
  .s-filters {
    position: fixed; z-index: 91; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: min(1040px, calc(100vw - 48px)); max-height: min(880px, calc(100dvh - 24px)); overflow-y: auto; overscroll-behavior: contain;
    padding: 0 28px; box-shadow: 0 32px 80px rgba(14,16,18,.4);
    display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 28px; align-content: start;
  }
  .f-head { grid-column: 1 / -1; position: sticky; top: 0; z-index: 3; background: var(--surface); padding: 16px 0 12px; gap: 16px; }
  .f-head strong { margin-right: auto; }
  .f-close {
    display: grid; place-items: center; width: 44px; height: 44px; border-radius: 999px; border: 1px solid var(--line);
    background: var(--surface); color: var(--ink); cursor: pointer; transition: background .15s, border-color .15s;
  }
  .f-close:hover { background: var(--bg); border-color: var(--ink); }
  .f-close:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
  .f-group.f-selects { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; align-items: start; }
  .f-colors { grid-column: 1 / -1; padding-bottom: 16px; }
  .f-foot {
    display: block; grid-column: 1 / -1; position: sticky; bottom: 0; z-index: 2; margin: 0 -28px; padding: 12px 28px 16px;
    background: var(--surface); border-top: 1px solid var(--line);
  }
  .s-show { position: static; margin-top: 0; box-shadow: none; }
  .swatches { gap: 12px; }
  .swatch { width: 40px; height: 40px; }
}
@media (min-width: 681px) and (max-width: 900px) {
  .s-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .f-group.f-selects { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 681px) and (prefers-reduced-motion: no-preference) {
  .s-shade { animation: f-fade .18s ease-out; }
  .s-filters[data-open='true'] { animation: f-pop .22s cubic-bezier(.2, .8, .2, 1); }
}
@keyframes f-fade { from { opacity: 0; } }
@keyframes f-pop { from { opacity: 0; transform: translate(-50%, calc(-50% + 14px)) scale(.98); } }
@media (max-width: 380px) { .s-tools .seg button { padding: 0 10px; } .s-sort { padding: 0 14px; } }
@media (max-width: 680px) {
  .s-head { flex-direction: column; align-items: stretch; padding-top: 14px; gap: 12px; }
  .s-title { font-size: clamp(30px, 7.6vw, 38px); }
  .s-filter-btn { padding: 0 12px; height: 48px; gap: 6px; font-size: 14px; }
  .s-filter-btn strong { padding: 2px 6px; }
  .s-filter-btn[aria-expanded=true] { background: var(--accent-strong); }
  .s-wrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .s-filters[data-open='true'] {
    position: absolute; left: var(--pad-x); right: var(--pad-x); top: 100px; z-index: 40;
    box-shadow: 0 24px 60px rgba(14,16,18,.22);
  }
  .s-tools { gap: 6px; }
  .s-tools .s-sort { height: 48px; padding: 0 10px; }
  .s-sort span { font-size: 11px; }
  .s-sort select { font-size: 13px; min-height: 20px; }
  .mobile-cols svg { width: 20px; }
  .s-tools .mobile-cols { padding: 2px; }
  .s-tools { margin-bottom: 0; }
  .s-tools .seg button { padding: 0 14px; }
  .s-sort { flex: 1; min-width: 0; }
  .s-sort select { width: 100%; min-width: 0; text-overflow: ellipsis; }
  .s-head > * { min-width: 0; }
  .s-wrap { padding-top: 8px; }
  .s-filters[data-open='true'] { top: 8px; padding: 20px; }
  .desktop-view { display: none; }
  .mobile-cols { display: flex; }
  .s-tools .mobile-cols button { display: grid; place-items: center; width: 44px; padding: 0; }
  .s-grid { grid-template-columns: minmax(0, 1fr); }
  .s-grid.two { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .two :deep(.cc) { padding: 6px; }
  .two :deep(.cc-body) { padding: 8px 0 2px; gap: 8px; }
  .two :deep(.cc-heart) { top: 9px; right: 9px; width: 36px; height: 36px; }
  .two :deep(.cc-name) { font-size: 17px; line-height: 1.15; }
  .two :deep(.cc-trim), .two :deep(.cc-marks), .two :deep(.cc-tag), .two :deep(.cc-view) { display: none; }
  .two :deep(.cc-facts) { grid-template-columns: minmax(0, 1fr); font-size: 12px; gap: 4px; }
  .two :deep(.cc-price) { padding: 8px; gap: 6px; }
  .two :deep(.cc-price-top) { flex-direction: column; align-items: flex-start; gap: 4px; }
  .two :deep(.cc-price-v) { margin-left: 0; align-items: flex-start; }
  .two :deep(.cc-price-k) { font-size: 12px; white-space: normal; }
  .two :deep(.cc-amount) { font-size: clamp(19px, 5.5vw, 26px); }
  .two :deep(.cc-note) { font-size: 12px; padding-top: 6px; }
  .two :deep(.cc-go) { padding: 0 4px; height: 44px; font-size: 13px; }
  .two :deep(.cc-go svg) { display: none; }
  .s-active { padding: 0; background: transparent; min-height: 40px; }
  .s-active.empty { display: none; }
  .s-chips { gap: 6px; }
  .s-chip { background: var(--surface); font-size: 13px; padding: 0 10px; gap: 8px; }
  .s-save { gap: 6px; border: none; padding: 0 4px; font-size: 13px; }
  .s-save svg { display: block; color: var(--accent-text); }
  .s-save[aria-pressed=true] { background: transparent; color: var(--accent-text); }
  .s-grid { margin-top: 6px; }
  .s-msg { padding: 24px; }
}
@media (max-width: 410px) {
  .s-filter-btn span { display: none; }
  .s-filter-btn { padding: 0 10px; min-width: 44px; }
  .s-save span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .s-save { width: 44px; }
}
.s-part { margin: 0 0 14px; font-size: 14px; }
div.s-part { display: grid; gap: 10px; padding: 16px; border-radius: var(--r-md); background: var(--surface); }
.s-part p { margin: 0; }
</style>
