<script setup lang="ts">
import type { SearchFilters } from '#shared/utils/search'

const route = useRoute()
const filters = computed(() => parseFilters(route.query as QueryLike))

const { data, status, error } = await useFetch('/api/cars', {
  query: computed(() => filtersToQuery(filters.value)),
})

const total = computed(() => data.value?.total ?? 0)
const pages = computed(() => Math.min(Math.ceil(total.value / PAGE_SIZE), MAX_PAGE))

useSeoMeta({
  title: () => `${[filters.value.make, filters.value.model].filter(Boolean).join(' ') || 'Vetura'} nga Korea · zero6auto`,
  description: () => `${formatNum(total.value)} vetura në shitje në Kore, për import në Kosovë.`,
})

/** Every filter change goes through the URL. A filter change resets the page. */
function update(patch: Partial<SearchFilters>) {
  const next = { ...filters.value, ...patch }
  if (!('page' in patch)) next.page = 1
  if ('make' in patch && patch.make !== filters.value.make) next.model = null
  navigateTo({ query: filtersToQuery(next) })
}

const YEARS = Array.from({ length: 20 }, (_, i) => new Date().getFullYear() - i)
const KMS = [0, 10000, 20000, 50000, 80000, 100000, 150000, 200000]
const PRICE_MAX = 100_000

function toInt(raw: string, max = 1_000_000): number | null {
  const digits = raw.replace(/[^\d]/g, '')
  return digits ? Math.min(max, Number(digits)) : null
}

/** Position of the price range on the design's bar, in % of PRICE_MAX. */
const range = computed(() => {
  const from = Math.min(filters.value.priceFrom ?? 0, PRICE_MAX)
  const to = Math.min(filters.value.priceTo ?? PRICE_MAX, PRICE_MAX)
  return { left: (from / PRICE_MAX) * 100, right: 100 - (Math.max(to, from) / PRICE_MAX) * 100 }
})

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
  if (cur && !list.some((m) => m.toLowerCase() === cur.toLowerCase())) list.unshift(cur)
  return list.map((m) => ({ value: m, label: m }))
})
const modelDraft = ref(filters.value.model ?? '')
watch(() => filters.value.model, (m) => { modelDraft.value = m ?? '' })
function applyModel() {
  const m = modelDraft.value.trim()
  update({ model: m || null })
}
/** Two-way binding for a FilterSelect: '' clears the filter. */
function pick<K extends 'make' | 'model' | 'fuel' | 'transmission' | 'body'>(key: K) {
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
const view = useState<'grid' | 'list'>('search-view', () => 'grid')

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

// The phone filter panel stays open while filters change; it closes with "Shfaq N vetura"
// or when the visitor leaves the page, never on its own after a click.
const filtersOpen = ref(false)
watch(() => route.path, () => { filtersOpen.value = false })

const label = <T extends { value: string; label: string }>(list: readonly T[], v: string | null) => list.find((x) => x.value === v)?.label ?? ''

const active = computed(() => {
  const f = filters.value
  const out: { label: string; clear: Partial<SearchFilters> }[] = []
  if (f.make) out.push({ label: f.make, clear: { make: null } })
  if (f.model) out.push({ label: f.model, clear: { model: null } })
  if (f.priceFrom !== null) out.push({ label: `nga ${formatEur(f.priceFrom)}`, clear: { priceFrom: null } })
  if (f.priceTo !== null) out.push({ label: `deri ${formatEur(f.priceTo)}`, clear: { priceTo: null } })
  if (f.yearFrom !== null) out.push({ label: `viti nga ${f.yearFrom}`, clear: { yearFrom: null } })
  if (f.yearTo !== null) out.push({ label: `viti deri ${f.yearTo}`, clear: { yearTo: null } })
  if (f.kmFrom !== null) out.push({ label: `nga ${formatNum(f.kmFrom)} km`, clear: { kmFrom: null } })
  if (f.kmTo !== null) out.push({ label: `deri ${formatNum(f.kmTo)} km`, clear: { kmTo: null } })
  if (f.transmission) out.push({ label: label(TRANSMISSIONS, f.transmission), clear: { transmission: null } })
  if (f.fuel) out.push({ label: label(FUELS, f.fuel), clear: { fuel: null } })
  if (f.body) out.push({ label: label(BODIES, f.body), clear: { body: null } })
  if (f.color) out.push({ label: label(COLORS, f.color), clear: { color: null } })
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
    <nav class="crumbs" aria-label="Vendndodhja">
      <NuxtLink to="/" class="link">Ballina</NuxtLink><span aria-hidden="true">/</span>
      <NuxtLink to="/vetura" class="link">Vetura</NuxtLink><span aria-hidden="true">/</span>
      <span aria-current="page">Kërko</span>
    </nav>

    <section class="s-head">
      <h1 class="display s-title"><span class="num" data-testid="total">{{ formatNum(total) }}</span> <span class="muted">vetura</span></h1>
      <div class="s-tools">
        <div class="seg" role="group" aria-label="Pamja">
          <button type="button" :aria-pressed="view === 'grid'" @click="view = 'grid'">Rrjetë</button>
          <button type="button" :aria-pressed="view === 'list'" @click="view = 'list'">Listë</button>
        </div>
        <label class="s-sort">
          <span>Rendit sipas</span>
          <select :value="filters.sort" @change="update({ sort: ($event.target as HTMLSelectElement).value as SearchFilters['sort'] })">
            <option v-for="s in SORTS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
      </div>
    </section>

    <section class="s-wrap">
      <button type="button" class="btn btn-ink s-toggle" :aria-expanded="filtersOpen" aria-controls="s-filters" @click="filtersOpen = !filtersOpen">
        <AppIcon name="filter" />{{ filtersOpen ? 'Mbyll filtrat' : `Filtrat${active.length ? ` (${active.length})` : ''}` }}
      </button>

      <aside id="s-filters" class="s-filters card" :data-open="filtersOpen" aria-label="Filtrat">
        <div class="f-head">
          <strong class="display">Filtrat</strong>
          <NuxtLink to="/vetura" class="f-clear">Pastro</NuxtLink>
        </div>

        <div class="f-group f-selects">
          <FilterSelect v-model="make" label="Prodhuesi" placeholder="Të gjithë prodhuesit" :options="MAKE_OPTIONS" />
          <FilterSelect
            v-if="!filters.make || modelOptions.length" v-model="model" label="Modeli" placeholder="Të gjitha modelet"
            :options="modelOptions" :disabled="!filters.make" :hint="filters.make ? undefined : 'Zgjidhni prodhuesin së pari'"
          />
          <form v-else class="fs-free" @submit.prevent="applyModel">
            <label class="fs-free-l" for="f-model">Modeli</label>
            <input id="f-model" v-model="modelDraft" placeholder="p.sh. XC60" maxlength="60" @change="applyModel">
          </form>
          <FilterSelect v-model="fuel" label="Karburanti" placeholder="Çdo karburant" :options="FUELS" />
          <FilterSelect v-model="transmission" label="Transmisioni" placeholder="Çdo transmision" :options="TRANSMISSIONS" />
          <FilterSelect v-model="body" label="Lloji i veturës" placeholder="Çdo lloj" :options="BODIES" />
        </div>

        <div class="f-group f-pair">
          <div class="fs-free">
            <label class="fs-free-l" for="f-pf">Çmimi nga (€)</label>
            <input id="f-pf" :value="filters.priceFrom ?? ''" inputmode="numeric" placeholder="0" @change="update({ priceFrom: toInt(($event.target as HTMLInputElement).value) })">
          </div>
          <div class="fs-free">
            <label class="fs-free-l" for="f-pt">Çmimi deri (€)</label>
            <input id="f-pt" :value="filters.priceTo ?? ''" inputmode="numeric" placeholder="Pa kufi" @change="update({ priceTo: toInt(($event.target as HTMLInputElement).value) })">
          </div>
          <div class="bar f-bar" aria-hidden="true">
            <span class="bar-fill" :style="{ left: `${range.left}%`, right: `${range.right}%` }" />
            <span class="bar-knob" :style="{ left: `${range.left}%` }" />
            <span class="bar-knob" :style="{ left: `${100 - range.right}%` }" />
          </div>
        </div>

        <div class="f-group f-pair">
          <FilterSelect v-model="yearFrom" label="Viti nga" placeholder="Çdo vit" :options="YEAR_OPTIONS" />
          <FilterSelect v-model="yearTo" label="Viti deri" placeholder="Çdo vit" :options="YEAR_OPTIONS" />
        </div>

        <div class="f-group f-pair">
          <FilterSelect v-model="kmFrom" label="Km nga" placeholder="0 km" :options="KM_OPTIONS" />
          <FilterSelect v-model="kmTo" label="Km deri" placeholder="Pa kufi" :options="KM_OPTIONS" />
        </div>




        <fieldset class="f-group">
          <legend>Ngjyra e jashtme</legend>
          <div class="swatches">
            <button
              v-for="c in COLORS" :key="c.value" type="button" class="swatch" :aria-label="c.label" :title="c.label"
              :aria-pressed="filters.color === c.value" :style="{ background: c.hex }"
              @click="update({ color: filters.color === c.value ? null : c.value })"
            />
          </div>
        </fieldset>

        <button type="button" class="btn btn-acc btn-lg s-show" @click="filtersOpen = false">Shfaq {{ formatNum(total) }} vetura</button>
      </aside>

      <div ref="resultsTop" class="s-results">
        <div class="s-active">
          <div class="s-chips">
            <span v-if="!active.length" class="muted">Asnjë filtër aktiv</span>
            <button v-for="a in active" :key="a.label" type="button" class="btn btn-soft s-chip" :aria-label="`Hiq filtrin ${a.label}`" @click="update(a.clear)">
              {{ a.label }} <AppIcon name="close" :size="14" />
            </button>
          </div>
          <ClientOnly>
            <button type="button" class="btn btn-out s-save" :aria-pressed="isSaved" :disabled="!active.length && !isSaved" @click="saveSearch">
              {{ isSaved ? 'Kërkimi u ruajt ✓' : 'Ruaj kërkimin' }}
            </button>
          </ClientOnly>
        </div>

        <p v-if="data?.partial && !error" class="s-part muted" role="status">Lista e plotë nuk është e disponueshme për momentin. Po shfaqen {{ formatNum(total) }} vetura nga kërkimet e fundit.</p>
        <p v-if="error" class="s-msg card" role="alert">{{ errorText }}</p>
        <div v-else-if="data && !data.cars.length" class="s-msg card">
          <strong class="display h-md">Asnjë veturë me këta filtra.</strong>
          <p class="muted">Provoni një çmim më të lartë ose hiqni një filtër.</p>
          <NuxtLink to="/vetura" class="btn btn-out">Pastro filtrat</NuxtLink>
        </div>
        <div v-else :class="view === 'grid' ? 's-grid' : 's-list'" :aria-busy="status === 'pending'" data-testid="results">
          <CarCard v-for="(c, i) in data?.cars ?? []" :key="c.id" :car="c" :eager="i < 3" :priority="i === 0" :layout="view" />
        </div>

        <nav v-if="pages > 1" class="s-pages" aria-label="Faqet">
          <span class="num muted">{{ formatNum(Math.min(filters.page * PAGE_SIZE, total)) }} nga {{ formatNum(total) }} vetura</span>
          <div class="wrap">
            <button type="button" class="pg" :disabled="filters.page <= 1" aria-label="Faqja e mëparshme" @click="goPage(filters.page - 1)">
              <AppIcon name="arrow" style="transform: scaleX(-1)" />
            </button>
            <template v-for="(p, i) in pageList" :key="i">
              <span v-if="p === '…'" class="pg-gap" aria-hidden="true">…</span>
              <button v-else type="button" class="pg num" :aria-current="p === filters.page ? 'page' : undefined" @click="goPage(p)">{{ formatNum(p) }}</button>
            </template>
            <button type="button" class="pg" :disabled="filters.page >= pages" aria-label="Faqja tjetër" @click="goPage(filters.page + 1)">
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
.seg button { height: 44px; padding: 0 20px; border-radius: var(--r-pill); border: 0; background: transparent; cursor: pointer; font-size: 14px; font-weight: 600; }
.seg button[aria-pressed='true'] { background: var(--ink); color: #fff; }
.s-sort {
  height: 54px; padding: 0 20px; border-radius: var(--r-pill); background: var(--surface);
  display: flex; flex-direction: column; justify-content: center; min-width: 220px;
}
.s-sort:focus-within { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
.s-sort span { font-size: 12px; color: var(--muted); }
.s-sort select { border: 0; background: transparent; font-size: 14px; font-weight: 600; outline: none; cursor: pointer; padding: 0; min-height: 28px; }

.s-wrap { padding: 32px var(--pad-x) 0; display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 24px; align-items: start; position: relative; }
.s-toggle, .s-show { display: none; }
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
.bar { height: 4px; border-radius: 999px; background: var(--line); position: relative; margin: 8px 10px 4px; }
.bar-fill { position: absolute; top: 0; bottom: 0; background: var(--ink); border-radius: 999px; }
.bar-knob { position: absolute; top: -8px; width: 20px; height: 20px; margin-left: -10px; border-radius: 999px; background: #fff; border: 2px solid var(--ink); }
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
.s-save[aria-pressed='true'] { background: var(--ink); color: #fff; }
.s-grid { margin-top: 12px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.s-list { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
.s-grid, .s-list { transition: opacity .25s ease; }
.s-grid[aria-busy='true'], .s-list[aria-busy='true'] { opacity: .55; pointer-events: none; animation: s-wait 1s ease-in-out infinite alternate; }
@keyframes s-wait { to { opacity: .8; } }
.s-msg { margin-top: 12px; padding: 40px; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
.s-msg p { margin: 0; }
.s-pages { margin-top: 40px; display: flex; flex-direction: column; align-items: center; gap: 16px; font-size: 14px; }
.pg {
  min-width: 46px; height: 46px; padding: 0 12px; border-radius: var(--r-pill); border: 0; background: var(--surface);
  cursor: pointer; font-size: 14px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center;
}
.pg[aria-current='page'] { background: var(--ink); color: #fff; }
.pg:disabled { opacity: .4; cursor: default; }
.pg-gap { min-width: 24px; display: inline-flex; align-items: center; justify-content: center; }

@media (max-width: 1300px) { .s-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 1100px) {
  .s-wrap { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .s-toggle { display: flex; height: 52px; }
  .s-filters[data-open='false'] { display: none; }
  .s-filters[data-open='true'] {
    position: absolute; left: var(--pad-x); right: var(--pad-x); top: 100px; z-index: 40;
    box-shadow: 0 24px 60px rgba(14,16,18,.22);
  }
  /* The panel is over 1,100 px tall: the button stays at the bottom of the screen while the filters scroll. */
  .s-show { display: flex; width: 100%; margin-top: 16px; position: sticky; bottom: 12px; z-index: 2; box-shadow: 0 0 0 8px var(--surface), 0 -14px 18px 0 var(--surface); }
}
@media (max-width: 380px) { .s-tools .seg button { padding: 0 10px; } .s-sort { padding: 0 14px; } }
@media (max-width: 680px) {
  .s-head { flex-direction: column; align-items: stretch; }
  .s-tools { margin-bottom: 0; }
  .s-tools .seg button { padding: 0 14px; }
  .s-sort { flex: 1; min-width: 0; }
  .s-sort select { width: 100%; min-width: 0; text-overflow: ellipsis; }
  .s-head > * { min-width: 0; }
  .s-wrap { padding-top: 16px; }
  .s-filters[data-open='true'] { top: 76px; padding: 20px; }
  .s-grid { grid-template-columns: minmax(0, 1fr); }
  .s-active { padding-left: 16px; flex-wrap: wrap; border-radius: 12px; }
  .s-msg { padding: 24px; }
}
.s-part { margin: 0 0 14px; font-size: 14px; }
</style>
