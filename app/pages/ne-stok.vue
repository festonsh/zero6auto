<script lang="ts">
import type { CarSummary } from '#shared/utils/car'

/** Showrooms from the design. `arriving` is the "Në ardhje" group (on the way, not in a showroom yet). */
export const SHOWROOMS = [
  { value: 'prishtine-ferizaj', label: 'Prishtinë–Ferizaj' },
  { value: 'prizren', label: 'Prizren' },
  { value: 'arriving', label: 'Në ardhje' },
] as const
export type ShowroomValue = (typeof SHOWROOMS)[number]['value']

/** A car that is already in Kosovo (or on its way), customs cleared. */
export interface StockCar extends Pick<CarSummary, 'id' | 'make' | 'model' | 'trim' | 'km' | 'firstReg' | 'modelYear' | 'fuel' | 'image'> {
  showroom: ShowroomValue
  /** Price in Kosovo, customs cleared, as the client sets it. */
  priceEur: number
  /** Previous price, when the client lowered it. */
  oldPriceEur?: number
  transmission: string
  /** Up to three equipment chips. */
  features: string[]
  /** "19 dhjetor": shown on cars that are still arriving. */
  arrives?: string
  /** Car page; without one the buttons lead to the contact form. */
  url?: string
}

/**
 * The client's stock. Empty until the first cars arrive: the page then shows the
 * empty state. Add cars here and the grid, counts and filters fill on their own.
 */
export const STOCK_CARS: StockCar[] = []

/** Brands from the design, plus any brand that is in stock. */
const DESIGN_BRANDS = ['Genesis', 'BMW', 'Kia', 'Hyundai', 'Mercedes-Benz']
</script>

<script setup lang="ts">
useSeoMeta({
  title: 'Vetura në stok · zero6auto',
  description: 'Vetura të zhdoganuara në Kosovë, gati për regjistrim. Çdo veturë tjetër nga Korea e porosisni sot.',
})

// Korea total for the banner: the same cached, unfiltered /api/cars response as the home page.
const { data: korea } = await useFetch('/api/cars', { transform: (r) => r.total })

const cars = STOCK_CARS
const hasStock = cars.length > 0

const room = ref<ShowroomValue | null>(null)
const brand = ref<string | null>(null)
const SORTS = ['Më të rejat në stok', 'Çmimi: më i ulët', 'Kilometrat: më pak'] as const
const sort = ref(0)

const rooms = computed(() => [
  { value: null, label: 'Të gjitha', n: cars.length },
  ...SHOWROOMS.map((r) => ({ value: r.value, label: r.label, n: cars.filter((c) => c.showroom === r.value).length })),
])
const brands = computed(() => {
  const names = [...new Set([...DESIGN_BRANDS, ...cars.map((c) => c.make)])]
  return [
    { value: null, label: 'Të gjitha', n: cars.length },
    ...names.map((b) => ({ value: b, label: b, n: cars.filter((c) => c.make === b).length })),
  ]
})

const shown = computed(() => {
  const list = cars.filter((c) => (!room.value || c.showroom === room.value) && (!brand.value || c.make === brand.value))
  if (sort.value === 1) return [...list].sort((a, b) => a.priceEur - b.priceEur)
  if (sort.value === 2) return [...list].sort((a, b) => a.km - b.km)
  return list
})
const total = computed(() => (room.value || brand.value ? shown.value.length : cars.length))

const roomLabel = (v: ShowroomValue) => SHOWROOMS.find((r) => r.value === v)?.label ?? ''
const fav = useFavourites()
</script>

<template>
  <div class="stk">
    <nav class="crumbs" :aria-label="$tr('Vendndodhja')">
      <NuxtLink to="/" class="link">{{ $tr('Ballina') }}</NuxtLink><span aria-hidden="true">/</span>
      <span aria-current="page">{{ $tr('Në stok') }}</span>
    </nav>

    <section class="stk-head">
      <div class="pg-title">
        <span class="kicker">{{ $tr('Në stok në Kosovë') }}</span>
        <h1 class="display stk-title"><span class="num">{{ formatNum(total) }}</span> <span class="muted">{{ $tr('vetura në stok') }}</span></h1>
      </div>
      <p v-if="hasStock" class="muted stk-intro">{{ $tr('Të zhdoganuara, të regjistrueshme sot. Ejani, shihni dhe provojeni para se të vendosni.') }}</p>
      <p v-else class="muted stk-intro">{{ $tr('Veturat që i kemi sjellë tashmë në Kosovë, të zhdoganuara dhe gati për regjistrim, do të shfaqen këtu.') }}</p>
    </section>

    <section class="stk-bar-wrap">
      <div class="stk-bar card">
        <div class="stk-group" role="group" aria-labelledby="stk-room">
          <span id="stk-room" class="stk-label">{{ $tr('Showroomi') }}</span>
          <div class="stk-pills">
            <button
              v-for="r in rooms" :key="r.label" type="button" class="pill"
              :aria-pressed="room === r.value" :disabled="!hasStock || (r.value !== null && r.n === 0)"
              @click="room = r.value"
            >
              {{ $tr(r.label) }}<span class="num stk-n">{{ r.n }}</span>
            </button>
          </div>
        </div>
        <div class="stk-group" role="group" aria-labelledby="stk-brand">
          <span id="stk-brand" class="stk-label">{{ $tr('Marka') }}</span>
          <div class="stk-pills">
            <button
              v-for="b in brands" :key="b.label" type="button" class="pill"
              :aria-pressed="brand === b.value" :disabled="!hasStock || (b.value !== null && b.n === 0)"
              @click="brand = b.value"
            >
              {{ $tr(b.label) }}
            </button>
          </div>
        </div>
        <div class="stk-group stk-sort">
          <span id="stk-sort" class="stk-label">{{ $tr('Rendit') }}</span>
          <button
            type="button" class="btn-soft stk-sort-btn" aria-describedby="stk-sort" :disabled="!hasStock"
            @click="sort = (sort + 1) % SORTS.length"
          >
            {{ SORTS[sort] }} <AppIcon name="chevron" :size="14" />
          </button>
        </div>
      </div>
    </section>

    <section class="stk-grid-wrap">
      <div v-if="!hasStock" class="stk-empty card">
        <span class="stk-empty-ico" aria-hidden="true"><AppIcon name="key" :size="26" /></span>
        <h2 class="display stk-empty-title">{{ $tr('Ende nuk kemi vetura në stok.') }}</h2>
        <p class="muted stk-empty-text">
          {{ $tr('Veturat e para mbërrijnë së shpejti. Deri atëherë, çdo veturë që është në shitje në Kore mund ta porosisni që sot.') }}
        </p>
        <NuxtLink to="/vetura" class="btn btn-ink btn-lg">{{ $tr('Shiko veturat në Kore') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
      </div>

      <template v-else>
        <div v-if="shown.length" class="stk-grid">
          <article v-for="c in shown" :key="c.id" class="sc card">
            <NuxtLink :to="c.url ?? '/#kontakt'" class="sc-media" tabindex="-1" aria-hidden="true">
              <img v-if="c.image" :src="photoAt(c.image, 640, 400)" alt="" decoding="async" referrerpolicy="no-referrer" loading="lazy" width="640" height="400">
              <span v-if="c.showroom === 'arriving'" class="sc-tag sc-tag--ink">{{ $tr(c.arrives ? `Mbërrin ${c.arrives}` : 'Në ardhje') }}</span>
              <span v-else class="sc-tag sc-tag--ok">{{ $tr('Në showroom ·') }} {{ roomLabel(c.showroom) }}</span>
            </NuxtLink>
            <ClientOnly>
              <button
                type="button" class="sc-heart" :aria-pressed="fav.has(c.id)" :aria-label="$tr(`Ruaj ${c.make} ${c.model}`)"
                @click="fav.toggle(c.id)"
              >
                <AppIcon name="heart" />
              </button>
            </ClientOnly>
            <div class="sc-body">
              <div>
                <NuxtLink :to="c.url ?? '/#kontakt'" class="display sc-name">{{ c.make }} {{ c.model }}</NuxtLink>
                <span class="muted sc-trim">{{ c.trim }}</span>
              </div>
              <ul class="sc-facts">
                <li><AppIcon name="road" :size="16" /><span class="num">{{ formatNum(c.km) }} km</span></li>
                <li><AppIcon name="calendar" :size="16" /><span class="num">{{ $tr(c.firstReg || c.modelYear) }}</span></li>
                <li><AppIcon name="gear" :size="16" />{{ c.transmission }}</li>
                <li><AppIcon name="fuel" :size="16" />{{ $tr(c.fuel) }}</li>
              </ul>
              <div class="sc-chips">
                <span v-for="f in c.features.slice(0, 3)" :key="f" class="chip">{{ $tr(f) }}</span>
              </div>
              <div class="sc-price">
                <span class="muted sc-price-label">{{ $tr('Çmimi në Kosovë, i zhdoganuar') }}</span>
                <span class="sc-price-val">
                  <s v-if="c.oldPriceEur" class="num muted">{{ formatEur(c.oldPriceEur) }}</s>
                  <strong class="num display">{{ formatEur(c.priceEur) }}</strong>
                </span>
              </div>
              <div class="sc-actions">
                <NuxtLink to="/#kontakt" class="btn btn-out">{{ $tr('Provë drejtimi') }}</NuxtLink>
                <NuxtLink :to="c.url ?? '/#kontakt'" class="btn btn-ink">{{ $tr('Shiko') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
              </div>
            </div>
          </article>
        </div>
        <div v-else class="stk-empty card">
          <h2 class="display stk-empty-title">{{ $tr('Asnjë veturë me këta filtra.') }}</h2>
        </div>
      </template>
    </section>

    <section class="stk-cta-wrap">
      <div class="stk-cta">
        <div>
          <h2 class="display stk-cta-title">
            {{ $tr('Nuk është në stok?') }}<br>
            <span v-if="korea" class="stk-acc">{{ $tr('Në Kore janë') }} <span class="num">{{ formatNum(korea) }}</span> {{ $tr(hasStock ? 'të tjera' : 'vetura') }}.</span>
            <span v-else class="stk-acc">{{ $tr('Në Kore ka me mijëra të tjera.') }}</span>
          </h2>
          <p class="stk-cta-text">{{ $tr('Këtu janë vetëm veturat që ndodhen tashmë në Kosovë. Të tjerat i porosisim për ju; zakonisht mbërrijnë për 35–50 ditë.') }}</p>
        </div>
        <NuxtLink to="/vetura" class="btn btn-acc stk-cta-btn">{{ $tr('Kërko në Kore') }} <AppIcon name="arrow" :size="18" /></NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.crumbs { padding: 28px var(--pad-x) 0; display: flex; gap: 8px; align-items: center; font-size: 14px; color: var(--muted); flex-wrap: wrap; }
.crumbs .link { font-weight: 400; }
.crumbs [aria-current] { color: var(--ink); }

.stk-head { padding: 24px var(--pad-x) 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 40px; align-items: end; }
.stk-title { font-size: clamp(36px, 5.6vw, 80px); overflow-wrap: anywhere; }
.stk-intro { margin: 0 0 12px; max-width: 380px; }

.stk-bar-wrap { padding: 32px var(--pad-x) 0; }
.stk-bar { padding: 20px 24px; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 32px; align-items: center; }
.stk-group { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.stk-label { font-size: 13px; color: var(--muted); }
.stk-pills { display: flex; gap: 6px; flex-wrap: wrap; }
.stk-n { opacity: .75; font-size: 13px; }
.pill:disabled { cursor: not-allowed; }
.pill:disabled:not([aria-pressed='true']) { color: var(--muted); }
.stk-sort { align-items: flex-end; }
.stk-sort-btn {
  height: 40px; padding: 0 16px; border-radius: var(--r-pill); border: 0; cursor: pointer;
  font-size: 14px; font-weight: 500; display: flex; align-items: center; gap: 8px; transition: background .15s;
}
.stk-sort-btn:disabled { cursor: not-allowed; color: var(--muted); }

.stk-grid-wrap { padding: 12px var(--pad-x) 0; }
.stk-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }

.stk-empty { padding: 64px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 18px; }
.stk-empty-ico {
  width: 64px; height: 64px; border-radius: 12px; background: var(--bg); color: var(--ink);
  display: flex; align-items: center; justify-content: center;
}
.stk-empty-title { font-size: 36px; overflow-wrap: anywhere; }
.stk-empty-text { margin: 0; max-width: 520px; font-size: 16px; }

/* Stock card (design: Në stok) */
.sc { position: relative; padding: 10px; display: flex; flex-direction: column; min-width: 0; transition: box-shadow .2s ease; }
/* Same hover as the car cards on the home page: a thin ink frame, no colour change */
.sc:hover { box-shadow: 0 0 0 1.5px var(--ink); }
.sc-media { position: relative; display: block; aspect-ratio: 16 / 10; border-radius: 12px; overflow: hidden; background: var(--bg); }
.sc-media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.sc-tag {
  position: absolute; left: 12px; top: 12px; height: 28px; padding: 0 12px; border-radius: var(--r-pill);
  display: inline-flex; align-items: center; font-size: 12px; font-weight: 600;
}
.sc-tag--ok { background: var(--ok-soft); color: var(--ok); }
.sc-tag--ink { background: var(--ink); color: #fff; }
.sc-heart {
  position: absolute; right: 22px; top: 22px; width: 44px; height: 44px; border-radius: var(--r-pill); border: 0;
  background: #fff; color: var(--ink); display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.sc-heart[aria-pressed='true'] { background: var(--accent); color: #fff; }
.sc-body { padding: 18px 12px 10px; display: flex; flex-direction: column; gap: 14px; flex: 1; }
.sc-name { font-size: 26px; display: block; overflow-wrap: anywhere; transition: color .15s; }
.sc-trim { font-size: 14px; overflow-wrap: anywhere; }
.sc-facts { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; font-size: 14px; }
.sc-facts li { display: flex; align-items: center; gap: 8px; min-width: 0; overflow-wrap: anywhere; }
.sc-facts svg { color: var(--muted); }
.sc-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: auto; }
.sc-price { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; border-top: 1px solid var(--line); padding-top: 14px; }
.sc-price-label { font-size: 13px; max-width: 130px; }
.sc-price-val { display: flex; flex-direction: column; align-items: flex-end; }
.sc-price-val s { font-size: 14px; }
.sc-price-val strong { font-size: 34px; }
.sc-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }

/* Banner: Korea search */
.stk-cta-wrap { padding: 12px var(--pad-edge) 0; }
.stk-cta {
  background: var(--ink); color: #fff; border-radius: var(--r-lg); padding: 48px 56px;
  display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 40px; align-items: center;
}
.stk-cta-title { font-size: 56px; color: #fff; overflow-wrap: anywhere; }
.stk-acc { color: var(--accent); }
.stk-cta-text { margin: 14px 0 0; color: var(--muted-dark); max-width: 520px; }
.stk-cta-btn { height: 60px; padding: 0 28px; font-size: 16px; }

@media (max-width: 1100px) {
  .stk-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stk-cta-title { font-size: 46px; }
}
@media (max-width: 680px) {
  .stk-head { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .stk-bar { grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .stk-sort { align-items: flex-start; }
  .stk-grid { grid-template-columns: minmax(0, 1fr); }
  .stk-empty { padding: 40px 22px; }
  .stk-empty-title { font-size: 26px; }
  .sc-name { font-size: 20px; }
  .sc-price-val strong { font-size: 24px; }
  .sc-actions .btn { white-space: normal; text-align: center; padding: 0 12px; }
  .stk-cta { grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 28px 22px; }
  .stk-cta-title { font-size: 32px; }
  .stk-cta-btn { white-space: normal; text-align: center; justify-self: stretch; }
}
</style>
