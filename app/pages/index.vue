<script setup lang="ts">
import type { FuelKind } from "#shared/utils/car"

useSeoMeta({
  title: 'zero6auto · Vetura nga Korea, me transport deri në Kosovë',
  description: 'Zgjidhni veturën në Kore. Ne e inspektojmë, e transportojmë dhe jua dorëzojmë në Kosovë.',
})

// Cached server calls: 9 cars for the active tab + the hero result count.
const tab = ref<'newest' | 'priceAsc'>('newest')
const { data: featured, status: featuredStatus } = await useFetch('/api/cars', {
  query: computed(() => ({ rendit: tab.value === 'newest' ? undefined : tab.value })),
  transform: (r) => r.cars.slice(0, 9), // nine cards, from the same answer (no extra call)
})
/**
 * Hero background: a slow pass by a car's headlight in the dark (public/hero/headlight-*.mp4, 22 s loop, no sound).
 * The still frame paints first; the video is fetched only when the browser is idle, and not at all with reduced
 * motion or data saving. No pause button: the client asked for it to be removed (2026-12-25).
 *
 * Phones (checked 2026-12-27):
 * - The file is downloaded whole and played from memory. iOS Safari plays a video URL only when the server answers
 *   byte-range requests with 206; Nitro's own file server (npm run dev, node .output) answers 200, so the video
 *   never started on iPhones there.
 * - The browser may still refuse to start it (iOS Low Power Mode, a strict autoplay setting): the first tap or key
 *   press anywhere on the page starts it then. Until that moment the still frame is shown.
 * - A phone pauses the video when the page goes to the background; it starts again when the page is back.
 */
const heroVideo = ref<HTMLVideoElement>()
const heroPlaying = ref(false)
onMounted(() => {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  if (prefersLessMotion() || saveData) return
  const stop = new AbortController() // ends the download and removes every listener when the page is left
  const { signal } = stop
  let blobUrl = ''
  let waitingForTap = false

  /** Starts the video; when the browser refuses, waits for the visitor's first tap or key press and tries again. */
  const play = () => {
    const v = heroVideo.value
    if (!v || !v.src || !v.paused) return
    v.play().catch((err: unknown) => {
      if (signal.aborted || waitingForTap || (err as DOMException)?.name !== 'NotAllowedError') return
      waitingForTap = true
      const retry = () => {
        waitingForTap = false
        for (const type of GESTURES) window.removeEventListener(type, retry)
        play()
      }
      for (const type of GESTURES) window.addEventListener(type, retry, { passive: true, signal })
    })
  }

  /** Downloads the file for this screen size and hands it to the video element. */
  const start = async () => {
    const v = heroVideo.value
    if (!v || signal.aborted) return
    // Phones get the 960 px file (about a quarter of the size); the box is small there.
    const file = window.matchMedia('(max-width: 680px)').matches ? '/hero/headlight-960.mp4' : '/hero/headlight-1600.mp4'
    try {
      const res = await fetch(file, { signal })
      if (!res.ok) return
      const blob = await res.blob()
      if (signal.aborted) return
      blobUrl = URL.createObjectURL(blob)
    } catch {
      return // offline or page left: the still frame stays
    }
    // Set as properties too: autoplay without a tap is allowed only for a muted, inline video.
    v.muted = true
    v.defaultMuted = true
    v.playsInline = true
    v.src = blobUrl
    play()
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) play() }, { signal })
  onBeforeUnmount(() => {
    stop.abort()
    heroVideo.value?.removeAttribute('src')
    heroVideo.value?.load()
    if (blobUrl) URL.revokeObjectURL(blobUrl)
  })

  if ('requestIdleCallback' in window) requestIdleCallback(() => { void start() }, { timeout: 2500 })
  else setTimeout(() => { void start() }, 1200)
})
/** Events that count as a user gesture for media playback (a scroll does not). */
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'] as const

// Hero search. Same URL keys as /vetura, so "Kërko" opens the search page with these filters.
// No Encar call while the visitor is still choosing: one search = one call, made by /vetura.
const search = reactive({ marka: '', modeli: '', karburanti: '', marshi: '', lloji: '', vitiNga: '', vitiDeri: '', cmimiNga: '', kmNga: '', cmimiDeri: '', kmDeri: '' })
// Models of the chosen make, from the site's catalogue (/api/models, no Encar call).
const { data: heroModels, status: heroModelsStatus } = useLazyFetch('/api/models', {
  query: computed(() => ({ marka: search.marka || undefined })),
  transform: (r) => r.models, default: () => [] as string[], server: false,
})
watch(() => search.marka, () => { search.modeli = '' })
// The list answers a moment after the make changes: until then the field is off, and a model that is not in the
// new list is dropped (it would be sent as a filter the visitor cannot see).
const heroModelsReady = computed(() => !!search.marka && heroModelsStatus.value === 'success' && heroModels.value.length > 0)
watch(heroModels, (list) => { if (search.modeli && !list.includes(search.modeli)) search.modeli = '' })
const opt = (value: string | number, label = String(value)) => ({ value: String(value), label })
const HERO_MAKES = MAKES.map((m) => opt(m))
const heroModelOptions = computed(() => heroModels.value.map((m) => opt(m)))
const HERO_YEARS = Array.from({ length: 15 }, (_, i) => opt(new Date().getFullYear() - i))
const HERO_PRICES = [10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000].map((p) => opt(p, formatEur(p)))
const HERO_KMS = [30000, 50000, 80000, 100000, 150000, 200000].map((k) => opt(k, `${formatNum(k)} km`))
const featuredRail = ref<HTMLElement>()
function scrollFeatured(direction: -1 | 1) {
  const rail = featuredRail.value
  const card = rail?.firstElementChild
  if (!rail || !card) return
  const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap)
  const index = direction > 0 ? Math.floor((rail.scrollLeft + 1) / step) : Math.ceil((rail.scrollLeft - 1) / step)
  rail.scrollTo({ left: (index + direction) * step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
const searchQuery = computed(() => filtersToQuery(parseFilters(search)))
// "Më shumë filtra": the search page then shows its filters at once (a panel on phones, a window on wider screens).
// Kept in app state and not in the URL: the URL holds only the filters, so equal searches stay one address.
const openFilters = useState('open-filters', () => false)
function submitSearch() {
  navigateTo({ path: '/vetura', query: searchQuery.value })
}
/** Shortcuts under the search: the makes asked for most. */
const HERO_BRANDS = ['BMW', 'Mercedes-Benz', 'Audi', 'Volkswagen', 'Hyundai', 'Kia', 'Porsche', 'Toyota']

// "N vetura të disponueshme": the unfiltered total, from the same cached answer as the other pages.
const { data: available } = await useFetch('/api/cars', {
  // _opt: the page works without the number; it never spends the calls kept for car pages.
  query: { _opt: '1' },
  transform: (r) => r.total,
})

const HERO_FACTS = ['3,000+ vetura të dorëzuara', 'Besim i ndërtuar që nga 2019', 'Garancion 12 muaj']

const BRANDS = [
  ['Hyundai', 'Kore'], ['Kia', 'Kore'], ['Genesis', 'Kore'], ['KG Mobility', 'Kore'],
  ['Mercedes-Benz', 'Gjermani'], ['BMW', 'Gjermani'], ['Audi', 'Gjermani'], ['Porsche', 'Gjermani'],
  ['Chevrolet', 'SHBA'], ['Renault Korea', 'Kore'], ['Land Rover', 'Britani'], ['Tesla', 'SHBA'],
].map(([name]) => ({ name: name!, mono: name!.split(/[ -]/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() }))

// Cost calculator from the design: Korean price + transport + customs, excise, VAT.
const calc = reactive({ korea: 20_000, fuel: 'petrol' as FuelKind })
const CALC_FUELS: { kind: FuelKind; label: string }[] = [
  { kind: 'petrol', label: 'Benzinë' }, { kind: 'diesel', label: 'Naftë' },
  { kind: 'hybrid', label: 'Hibrid' }, { kind: 'electric', label: 'Elektrike' },
]
const calcSelling = computed(() => calc.korea + COSTS.calculatorTransportEur)
const calcDuty = computed(() => estimateDuty(calcSelling.value, calc.fuel))
const calcRows = computed(() => [
  { k: 'Çmimi i veturës', d: 'në Kore, me faturë', v: calc.korea },
  { k: 'Transporti dhe sigurimi', d: 'Incheon deri në Prishtinë', v: COSTS.calculatorTransportEur },
  { k: 'Dogana 10 %', d: 'mbi vlerën me transport', v: calcDuty.value.customs },
  { k: 'Akciza', d: calc.fuel === 'electric' ? 'veturat elektrike lirohen' : 'sipas karburantit', v: calcDuty.value.excise },
  { k: 'TVSH 18 %', d: 'mbi vlerën e zhdoganuar', v: calcDuty.value.vat },
])
function step(delta: number) { calc.korea = Math.min(150_000, Math.max(3_000, calc.korea + delta)) }

/** True once PRICING adds transport to every shown price; until then no copy may claim it. */
const transportInPrice = PRICING.transportEur > 0

const FAQ = [
  ['Si bëhet porosia?', 'Zgjidhni veturën në faqe, na kontaktoni dhe na dërgoni linkun. Ne e inspektojmë në Kore dhe ju dërgojmë raportin. Pasi ta konfirmoni, e porosisim dhe nisim transportin.'],
  ['A inspektohen veturat para porosisë?', 'Po. Çdo veturë kalon inspektim në 142 pika nga partneri ynë në Kore, me foto, video dhe matje të bojës. Raportin e merrni para se të paguani.'],
  ['Sa zgjat transporti?', 'Zakonisht 35–50 ditë nga porti Incheon deri në Kosovë, varësisht nga anija dhe sezoni. Veturën mund ta gjurmoni gjatë gjithë rrugës.'],
  ['Si bëhet pagesa?', '[KUSHTET E PAGESËS]'],
  ['Çfarë mbulon garancioni?', 'Garancion 12 muaj ose 20,000 km për motor dhe transmision, në servisin tonë në Prishtinë.'],
  ['Kush merret me dokumentet dhe regjistrimin në Kosovë?', 'Ne. Zhdoganimi, homologimi dhe përgatitja për regjistrim janë pjesë e shërbimit.'],
  ['A dorëzoni edhe në Shqipëri dhe vende të tjera?', 'Po, dorëzojmë në Shqipëri dhe Maqedoni të Veriut. Për vende të tjera të Evropës na shkruani për ofertë.'],
] as const

</script>


<template>
  <div>
    <!-- Hero: text, then the search card (the facts sit in its header on wide screens). On phones: text → search → facts → photo. -->
    <section class="hx-sec">
      <div class="hx">
        <div class="hx-txt">
          <span class="hx-count">
            <span class="num">{{ available != null ? formatNum(available) : '…' }}</span>{{ $tr('vetura të disponueshme sot në Kore') }}
          </span>
          <h1 class="display h-xl">{{ $tr('Ju e zgjidhni.') }}<br>{{ $tr('Ne e') }} <span class="acc">{{ $tr('sjellim.') }}</span></h1>
          <p class="hx-lead">{{ $tr('Vetura nga Korea dhe Evropa. Ne kujdesemi për inspektimin, transportin dhe dorëzimin në Kosovë.') }}</p>
        </div>

        <form class="hx-search" role="search" aria-labelledby="hx-search-h" @submit.prevent="submitSearch">
          <div class="hx-head">
            <span class="hx-head-ico" aria-hidden="true"><AppIcon name="car" :size="20" /></span>
            <h2 id="hx-search-h" class="hx-head-t">{{ $tr('Gjej veturën tënde') }}</h2>
            <ul class="hx-facts hx-facts--desk">
              <li v-for="f in HERO_FACTS" :key="f"><AppIcon name="check" :size="16" />{{ $tr(f) }}</li>
            </ul>
          </div>
          <div class="hx-fields">
            <DropSelect v-model="search.marka" :label="$tr('Marka')" icon="car" :options="HERO_MAKES" :placeholder="$tr('Të gjitha')" :recommended="HERO_BRANDS" logos />
            <DropSelect
              v-model="search.modeli" :label="$tr('Modeli')" icon="steering" :options="heroModelOptions"
              :placeholder="$tr(search.marka ? 'Të gjitha' : 'Zgjidh markën')" :disabled="!heroModelsReady"
            />
            <DropSelect v-model="search.karburanti" :label="$tr('Karburanti')" icon="fuel" :options="FUELS" :placeholder="$tr('Çdo karburant')" />
            <DropSelect v-model="search.marshi" :label="$tr('Marshi')" icon="gear" :options="TRANSMISSIONS" :placeholder="$tr('Çdo marsh')" />
            <DropSelect v-model="search.lloji" :label="$tr('Lloji')" icon="rails" :options="BODIES" :placeholder="$tr('Çdo lloj')" />
            <DropSelect v-model="search.vitiNga" v-model:bound="search.vitiDeri" range="year" :label="$tr('Viti nga')" icon="calendar" :options="HERO_YEARS" :placeholder="$tr('Çdo vit')" />
            <DropSelect v-model="search.cmimiDeri" v-model:bound="search.cmimiNga" range="price" :label="$tr('Çmimi deri')" icon="tag" :options="HERO_PRICES" :placeholder="$tr('Çdo çmim')" />
            <DropSelect v-model="search.kmDeri" v-model:bound="search.kmNga" range="km" :label="$tr('Km deri')" icon="gauge" :options="HERO_KMS" :placeholder="$tr('Çdo km')" />
            <NuxtLink :to="{ path: '/vetura', query: searchQuery }" class="btn hx-more" data-testid="hero-advanced" @click="openFilters = true">
              <AppIcon name="filter" :size="18" />{{ $tr('Më shumë filtra') }}
            </NuxtLink>
            <button type="submit" class="btn btn-acc hx-go" data-testid="hero-results">
              {{ $tr('Kërko') }}<AppIcon name="arrow" :size="20" />
            </button>
          </div>
          <div class="hx-chips">
            <span class="hx-chips-label">{{ $tr('Më të kërkuarat tani') }}</span>
            <ul>
              <li v-for="b in HERO_BRANDS" :key="b">
                <NuxtLink :to="{ path: '/vetura', query: { marka: b } }" class="hx-chip" :title="$tr(b)">
                  <span class="hx-chip-logo"><BrandLogo :name="b" :size="18" /></span><span class="visually-hidden">{{ $tr(b) }}</span>
                </NuxtLink>
              </li>
            </ul>
          </div>
        </form>

        <ul class="hx-facts hx-facts--mob">
          <li v-for="f in HERO_FACTS" :key="f"><AppIcon name="check" :size="16" />{{ $tr(f) }}</li>
        </ul>

        <div class="hx-photo">
          <!-- The still frame is the page's main image; the video (same first frame) fades in over it once it plays. -->
          <img
            src="/hero/headlight-1280.webp" srcset="/hero/headlight-800.webp 800w, /hero/headlight-1280.webp 1280w"
            sizes="(max-width: 1100px) 100vw, 66vw" alt="" class="hx-img" fetchpriority="high" width="1280" height="720"
          >
          <video
            ref="heroVideo" class="hx-img hx-video" :class="{ on: heroPlaying }" muted loop playsinline preload="none"
            aria-hidden="true" tabindex="-1" disablepictureinpicture @playing="heroPlaying = true"
          />
          <div class="hx-grad" aria-hidden="true" />
        </div>
      </div>
    </section>

    <!-- Brands: a slider of logos. Per-brand counts would need one API call per brand (quota). -->
    <HomeBrands :brands="BRANDS.map((b) => b.name)" />

    <!-- Featured cars -->
    <section class="section hz-after-brands">
      <div class="section-head">
        <h2 class="display h-lg">{{ $tr('Zgjidhni ju.') }}<br><span class="muted">{{ $tr('Pjesën tjetër, ne.') }}</span></h2>
        <div class="hz-tools">
          <span class="muted hz-note">{{ $tr('Nga tregu në Kore') }}</span>
          <div class="seg" role="group" :aria-label="$tr('Rendit veturat')">
            <button type="button" :aria-pressed="tab === 'newest'" @click="tab = 'newest'">{{ $tr('Të rejat në listë') }}</button>
            <button type="button" :aria-pressed="tab === 'priceAsc'" @click="tab = 'priceAsc'">{{ $tr('Më të lirat') }}</button>
          </div>
        </div>
      </div>
      <div :key="tab" ref="featuredRail" class="grid3" role="region" :aria-label="$tr('Veturat e zgjedhura')" :aria-busy="featuredStatus === 'pending'">
        <CarCard v-for="(c, i) in featured ?? []" :key="c.id" :car="c" :eager="i < 3" still />
      </div>
      <p v-if="featuredStatus === 'error'" class="muted">{{ $tr('Veturat nuk u ngarkuan tani. Provoni përsëri pak më vonë.') }}</p>
      <div class="featured-actions">
        <div class="center"><NuxtLink to="/vetura" class="btn btn-out btn-lg">{{ $tr('Shiko të gjitha veturat') }} <AppIcon name="arrow" /></NuxtLink></div>
        <div v-if="(featured?.length ?? 0) > 1" class="featured-arrows" role="group" :aria-label="$tr('Lëviz veturat')">
          <button type="button" :aria-label="$tr('Mbrapa')" @click="scrollFeatured(-1)"><AppIcon name="arrow" /></button>
          <button type="button" :aria-label="$tr('Para')" @click="scrollFeatured(1)"><AppIcon name="arrow" /></button>
        </div>
      </div>
    </section>

    <!-- Why us: the three promises, right after the cars -->
    <HomeTrust :transport-in-price="transportInPrice" />

    <!-- How it works -->
    <HomeSteps :transport-in-price="transportInPrice" />

    <!-- Calculator -->
    <section id="llogaritesi" class="section section-wide">
      <div class="calc card">
        <div class="calc-in">
          <h2 class="display h-lg">{{ $tr('Sa kushton importi?') }}</h2>
          <p class="muted lead">{{ $tr('Zgjidhni çmimin dhe karburantin për të parë koston deri në Kosovë.') }}</p>
          <div class="calc-group calc-group--first">
            <span id="calc-price-l" class="muted small">{{ $tr('Çmimi i veturës në Kore') }}</span>
            <div class="stepper" role="group" aria-labelledby="calc-price-l">
              <button type="button" class="btn btn-soft btn-icon stepper-btn" :aria-label="$tr('Ul çmimin')" @click="step(-1000)"><AppIcon name="minus" /></button>
              <output class="display num stepper-v" aria-live="polite">{{ formatEur(calc.korea) }}</output>
              <button type="button" class="btn btn-soft btn-icon stepper-btn" :aria-label="$tr('Rrit çmimin')" @click="step(1000)"><AppIcon name="plus" /></button>
            </div>
            <input v-model.number="calc.korea" class="calc-range" type="range" min="3000" max="150000" step="1000"
              aria-labelledby="calc-price-l" :aria-valuetext="formatEur(calc.korea)">
            <div class="wrap">
              <button v-for="p in [10000, 20000, 30000, 50000, 80000]" :key="p" type="button" class="pill" :aria-pressed="calc.korea === p" @click="calc.korea = p">
                {{ formatEur(p) }}
              </button>
            </div>
          </div>
          <div class="calc-group">
            <span class="muted small">{{ $tr('Karburanti') }}</span>
            <div class="wrap">
              <button v-for="f in CALC_FUELS" :key="f.kind" type="button" class="pill calc-fuel" :aria-pressed="calc.fuel === f.kind" @click="calc.fuel = f.kind">
                <AppIcon v-if="calc.fuel === f.kind" name="check" :size="16" />{{ $tr(f.label) }}
              </button>
            </div>
          </div>
        </div>
        <div class="calc-out">
          <div class="calc-total">
            <span>{{ $tr('Totali i përafërt në Kosovë') }}</span>
            <strong class="display num" aria-live="polite">≈ {{ $tr(formatEur(calcSelling + calcDuty.total)) }}</strong>
          </div>
          <div v-for="r in calcRows" :key="r.k" class="calc-row">
            <span>{{ $tr(r.k) }}<small class="muted">{{ $tr(r.d) }}</small></span>
            <strong class="num">{{ formatEur(r.v) }}</strong>
          </div>
          <NuxtLink to="#kontakt" class="btn btn-acc btn-lg calc-cta">{{ $tr('Kërko ofertë të saktë') }} <AppIcon name="arrow" /></NuxtLink>
        </div>
      </div>
    </section>

    <!-- About: who we are and the way from Incheon to Prishtinë -->
    <HomeJourney />

    <!-- FAQ -->
    <section id="pyetjet" class="section">
      <div class="faq">
        <div class="faq-intro">
          <h2 class="display h-lg">{{ $tr('Përgjigje,') }}<br><span class="muted">{{ $tr('para se të pyesni.') }}</span></h2>
          <p class="muted lead">{{ $tr('Porosia, pagesa, transporti, garancioni dhe dokumentet. Nëse s’e gjeni pyetjen, na shkruani.') }}</p>
          <NuxtLink to="#kontakt" class="btn btn-out">{{ $tr('Bëni një pyetje') }}</NuxtLink>
        </div>
        <div class="faq-list">
          <details v-for="([q, a], i) in FAQ" :key="q" :open="i === 0" name="pyetjet" class="faq-item">
            <summary><span class="num muted small">0{{ i + 1 }}</span><strong>{{ $tr(q) }}</strong><span class="faq-ico" aria-hidden="true" /></summary>
            <p class="muted">{{ $tr(a) }}</p>
          </details>
        </div>
      </div>
    </section>

    <!-- Contact -->
    <HomeContact />
  </div>
</template>

<style scoped>
.acc { color: var(--accent-text); }
.hx .acc { color: var(--accent); }
.small { font-size: 13px; }
.out-muted { color: var(--muted-dark); }
.lead { font-size: 17px; max-width: 460px; margin: 0; }
.wrap { display: flex; flex-wrap: wrap; gap: 6px; }
.center { display: flex; justify-content: center; margin-top: 32px; }
.on-dark { color: var(--on-dark); }
.section-wide { padding-left: 16px; padding-right: 16px; }

/* Hero. Desktop: photo right (66 %) behind, text left, search card below the text (in flow, so the
   card can never cover the text). ≤1100 px: one column in the order text → search → facts → photo. */
.hx-sec { padding: 16px 16px 0; }
/* No overflow: hidden here: the search dropdowns open past the hero's bottom edge. The photo clips itself. */
.hx { position: relative; display: flex; flex-direction: column; padding: 56px 0 24px; background: var(--ink); border-radius: var(--r-lg); color: #fff; }
.hx-photo { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; transform: translateZ(0); }
/* The video fills the part above the search box (the box would hide its lower half) and fades into the hero below. */
.hx-img { position: absolute; right: 0; top: 0; width: 66%; height: 68%; object-fit: cover; }
.hx-grad { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, rgba(14,16,18,0) 44%, var(--ink) 68%), linear-gradient(90deg, var(--ink) 38%, rgba(14,16,18,.88) 58%, rgba(14,16,18,0) 82%); }
/* The heading's second line reaches over the photo: the dark part of the gradient covers it for any photo colour. */
/* The text starts on the same line as the search card's left edge (the card's margin). */
.hx-txt { position: relative; z-index: 1; margin: 0 24px; width: min(980px, calc(100% - 48px)); display: flex; flex-direction: column; gap: 26px; }
.hx-count {
  align-self: flex-start; min-height: 36px; padding: 0 14px 0 6px; border-radius: var(--r-pill); background: var(--ink-2);
  display: inline-flex; align-items: center; gap: 10px; font-size: 13px;
}
.hx-count .num { height: 24px; padding: 0 10px; border-radius: var(--r-pill); background: var(--accent-strong); display: inline-flex; align-items: center; font-weight: 600; }
.hx-lead { margin: 0; font-size: 18px; color: var(--on-dark); max-width: 520px; }
.hx-facts { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px 28px; font-size: 14px; color: var(--on-dark); }
.hx-facts li { display: flex; align-items: center; gap: 8px; }
.hx-facts svg { color: var(--accent); }
.hx-facts--mob { display: none; }
.hx-video { opacity: 0; transition: opacity .8s ease; }
.hx-video.on { opacity: 1; }
.hx-search {
  position: relative; z-index: 1; margin: 40px 24px 0; background: var(--surface); color: var(--ink);
  border-radius: var(--r-md); padding: 20px 22px 18px; display: flex; flex-direction: column; gap: 16px;
  box-shadow: 0 24px 60px rgba(14,16,18,.28);
}
.hx-head { display: flex; align-items: center; gap: 12px; }
/* The title's mark: a car in a dark circle. */
.hx-head-ico { width: 40px; height: 40px; flex-shrink: 0; border-radius: 50%; background: var(--ink); color: #fff; display: flex; align-items: center; justify-content: center; }
.hx-head-t { margin: 0; font-family: var(--display); font-size: 24px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.2; }
.hx-head .hx-facts { margin-left: auto; color: var(--ink); font-size: 13px; gap: 8px 22px; justify-content: flex-end; }
/* Five labelled fields per row; the two buttons close the second row. */
.hx-fields { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 14px 12px; align-items: end; }
.hx-more, .hx-go { height: 52px; border-radius: 10px; font-size: 15px; padding: 0 16px; min-width: 0; white-space: nowrap; }
.hx-more { background: var(--surface-2); border: 1px solid var(--line); color: var(--ink); }
.hx-more:hover { border-color: var(--ink); }
.hx-chips { display: flex; align-items: center; gap: 12px; min-width: 0; }
.hx-chips-label { font-size: 13.5px; font-weight: 600; color: var(--ink); white-space: nowrap; }
.hx-chips ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; }
/* A popular make: its logo alone in a round button (the name is there for screen readers and as a tooltip). */
.hx-chip {
  position: relative; width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface);
  display: inline-flex; align-items: center; justify-content: center; transition: border-color .15s, background .15s, transform .15s;
}
.hx-chip-logo { width: 28px; height: 20px; display: flex; align-items: center; justify-content: center; }
.hx-chip:hover { border-color: var(--ink); background: var(--surface-2); transform: translateY(-1px); }

/* Brands */
/* Holds the screen-reader-only name: without this it is placed against the page and widens it on phones. */

/* Featured cars */
.hz-tools { display: flex; align-items: center; gap: 16px; margin-bottom: 8px; }
.hz-note { font-size: 14px; }
.seg { display: flex; padding: 5px; border-radius: var(--r-pill); background: var(--surface); }
.seg button {
  height: 44px; padding: 0 22px; border-radius: var(--r-pill); border: 0; background: transparent; cursor: pointer;
  font-size: 14px; font-weight: 600; white-space: nowrap;
}
.seg button[aria-pressed='true'] { background: var(--ink); color: #fff; }
/* The slim brand line sits right above: a smaller gap than between full sections */
.hz-after-brands { padding-top: calc(var(--sec-y) * .6); }
/* Below the cars: the link to all cars on the left, the slider's two arrows on the right. */
.featured-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 28px; }
.featured-actions .center { margin: 0; min-width: 0; }
.featured-arrows { display: flex; flex: none; gap: 8px; }
.featured-arrows button {
  display: grid; place-items: center; width: 46px; height: 46px;
  border: 1px solid var(--ink); border-radius: var(--r-md); color: var(--ink); background: transparent; cursor: pointer;
  transition: background .2s, color .2s, transform .2s;
}
.featured-arrows button:hover { color: var(--surface); background: var(--ink); }
.featured-arrows button:active { transform: scale(.94); }
.featured-arrows button:first-child svg { transform: rotate(180deg); }
/* Featured cars: one row that slides sideways at every width (three cards on screen, two on tablets, one and a
   part of the next on phones). The cards have no entrance animation here (CarCard "still"): only the row moves. */
.grid3 {
  --per: 3; display: flex; gap: 12px; min-width: 0;
  overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory; scrollbar-width: none;
}
.grid3::-webkit-scrollbar { display: none; }
.grid3 > * { flex: 0 0 calc((100% - 12px * (var(--per) - 1)) / var(--per)); min-width: 0; scroll-snap-align: start; }
/* The row clips what lies outside it, so the hover frame is drawn inside the card. */
.grid3 > .cc:hover { box-shadow: inset 0 0 0 1.5px var(--ink); }
.grid3[aria-busy='true'] { opacity: .6; }

/* Calculator */
#llogaritesi { padding-top: 20px; }
.calc {
  display: grid; grid-template-columns: 1.1fr 1fr; align-items: center; gap: 5%;
  padding: clamp(24px, 3vw, 48px); max-width: 1380px; margin-inline: auto;
}
.calc-in, .calc-out, .calc-group { display: flex; flex-direction: column; min-width: 0; }
.calc-in { gap: 18px; }
.calc-in h2 { font-size: clamp(32px, 3.4vw, 52px); }
.calc-in .lead { margin: -6px 0 4px; font-size: 16px; }
.calc-group { gap: 8px; }
.calc-group .small { font-weight: 600; font-size: 14px; }
.stepper { display: flex; align-items: center; justify-content: space-between; }
.stepper-btn { width: 44px; height: 44px; }
.stepper-v { font-size: clamp(32px, 3vw, 46px); }
.calc-range { width: 100%; margin: 0; height: 32px; accent-color: var(--accent-strong); cursor: pointer; }
.calc-group .wrap { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.calc-group--first .wrap { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.calc-group .pill { justify-content: center; font-weight: 600; padding: 0 4px; font-size: 14px; height: 44px; }
.calc-group .calc-fuel {
  background: var(--surface); border: 1px solid var(--line); gap: 6px;
}
.calc-fuel:hover { border-color: var(--accent-text); }
.calc-fuel[aria-pressed='true'] {
  color: var(--accent-text); background: var(--accent-soft); border-color: var(--accent-strong);
}
.calc-out { padding: 24px 28px; background: var(--surface-2); border-radius: var(--r-md); }
.calc-total { display: flex; flex-direction: column; gap: 4px; padding-bottom: 16px; border-bottom: 1px dashed var(--muted-dark); font-size: 15px; font-weight: 600; }
.calc-total strong { font-size: clamp(36px, 4vw, 56px); color: var(--accent-text); }
.calc-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 9px 0; font-size: 15px; }
.calc-row + .calc-row { border-top: 1px solid var(--line); }
.calc-row small { display: block; font-size: 12px; }
.calc-cta { margin-top: 12px; }

/* Steps */
.note {
  height: 44px; padding: 0 18px; border-radius: var(--r-pill); background: var(--surface); margin-bottom: 8px;
  display: inline-flex; align-items: center; gap: 10px; font-size: 14px;
}
.note svg { color: var(--accent); flex-shrink: 0; }


/* FAQ */
.faq { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.4fr); gap: 64px; align-items: start; }
.faq-intro { display: flex; flex-direction: column; gap: 20px; align-items: flex-start; }
.faq-intro .lead { max-width: 360px; }
.faq-list { display: flex; flex-direction: column; gap: 6px; }
.faq-item { background: var(--surface); border-radius: 12px; padding: 0 24px; }
.faq-item summary {
  min-height: 72px; list-style: none; cursor: pointer; display: grid; grid-template-columns: 40px minmax(0, 1fr) 40px;
  align-items: center; gap: 8px; padding: 12px 0;
}
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item summary strong { font-size: 18px; font-weight: 600; }
.faq-ico {
  width: 40px; height: 40px; border-radius: var(--r-pill); background: var(--bg); position: relative;
}
.faq-ico::before, .faq-ico::after {
  content: ''; position: absolute; left: 50%; top: 50%; width: 14px; height: 1.7px; background: currentColor; transform: translate(-50%, -50%);
}
.faq-ico::after { transform: translate(-50%, -50%) rotate(90deg); }
.faq-item[open] .faq-ico { background: var(--accent); color: #fff; }
.faq-item[open] .faq-ico::after { transform: translate(-50%, -50%) rotate(0deg); }
.faq-item p { margin: 0; padding: 0 40px 24px 48px; font-size: 16px; }
/* Smooth open/close (Chrome 131+, Safari 18.4+); other browsers simply open as before. */
.faq-item { interpolate-size: allow-keywords; }
.faq-item::details-content { height: 0; overflow: clip; transition: height .3s ease, content-visibility .3s allow-discrete; }
.faq-item[open]::details-content { height: auto; }
.faq-ico, .faq-ico::after { transition: background .2s ease, transform .25s ease; }

/* Contact */

@media (max-width: 1100px) {
  .grid3 { --per: 2; }
  .calc { grid-template-columns: minmax(0, 1fr); gap: 40px; padding: 40px; }
  .faq { grid-template-columns: minmax(0, 1fr); gap: 40px; }
}
@media (max-width: 680px) {
  .hz-tools { width: 100%; flex-direction: column; align-items: stretch; gap: 10px; margin-bottom: 0; }
  .seg button { flex: 1; padding: 0 10px; }
  .featured-actions { gap: 8px; margin-top: 20px; }
  .featured-actions .btn { min-height: 46px; height: auto; padding: 8px 12px; gap: 6px; white-space: normal; text-align: center; font-size: 14px; }
  .grid3 { gap: 10px; }
  .grid3 > * { flex-basis: calc(80% - 10px); scroll-snap-stop: always; }
  .grid3 > :last-child { scroll-snap-align: end; }
  .grid3 > :only-child { flex-basis: 100%; }
  .lead { font-size: 16px; }
  .calc { padding: 16px; gap: 20px; }
  .calc-in { gap: 14px; }
  .calc-group .wrap { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .calc-group--first .wrap { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .calc-group .pill { font-size: 13px; }
  .calc-out { padding: 16px; }
  .calc-total { align-items: center; text-align: center; gap: 8px; padding: 4px 0 16px; }
  .calc-total strong { font-size: clamp(30px, 9vw, 40px); }
  .calc-row { font-size: 14px; }
  .calc-cta { font-size: 14px; padding: 0 8px; }
  .note { height: auto; min-height: 44px; padding: 8px 16px; margin-bottom: 0; }
  .faq { gap: 32px; }
  .faq-item { padding: 0 16px; }
  .faq-item summary { grid-template-columns: 32px minmax(0, 1fr) 40px; }
  .faq-item summary strong { font-size: 16px; }
  .faq-item p { padding: 0 0 20px 40px; }
}
/* Hero only (kept as rebuilt for the client). */
@media (max-width: 1100px) {
  .hx { padding: 40px 0 0; }
  .hx-txt { margin: 0; width: auto; padding: 0 16px; gap: 18px; }
  .hx-facts--desk { display: none; }
  .hx-search { margin: 28px 16px 0; }
  .hx-facts--mob { display: flex; flex-direction: column; padding: 24px 16px 28px; }
  /* Tablets and phones: the video lies behind the heading, across the top of the hero, and fades into it below. */
  .hx-photo { inset: 0 0 auto 0; height: 460px; border-radius: var(--r-lg) var(--r-lg) 0 0; }
  .hx-img { width: 100%; height: 100%; }
  .hx-grad { background: linear-gradient(180deg, rgba(14,16,18,.7) 0%, rgba(14,16,18,.62) 45%, var(--ink) 100%); }
  .hx-search { box-shadow: none; }
  .hx-fields { grid-template-columns: 1fr 1fr; }
  /* Right column: the list opens towards the left, so it stays inside the screen. */
  .hx-fields > .ds:nth-child(even) :deep(.ds-list) { left: auto; right: 0; }
  .hx-chips { flex-direction: column; align-items: flex-start; gap: 8px; }
}
@media (max-width: 680px) {
  .hx-sec { padding: 12px 12px 0; }
  .hx { border-radius: var(--r-md); padding-top: 22px; }
  .hx-txt { padding: 0 8px; gap: 14px; }
  .hx-lead { font-size: 16px; }
  .hx-search { margin: 22px 8px 0; border-radius: 12px; padding: 16px 14px 14px; }
  .hx-fields { gap: 12px 8px; }
  .hx-more, .hx-go { grid-column: 1 / -1; }
  /* One row that scrolls sideways; the links inside are the tab stops. */
  .hx-chips ul { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; max-width: 100%; }
  .hx-chips ul::-webkit-scrollbar { display: none; }
  .hx-chips { align-items: stretch; }
  .hx-facts--mob { padding: 20px 8px 22px; font-size: 14px; }
  .hx-photo { height: 400px; }
}
/* Low laptop screens (1366×768): a smaller title and less padding, so the whole search with "Kërko" fits on the first screen. */
@media (min-width: 1101px) and (max-height: 840px) {
  .hx { padding-top: 32px; }
  .hx-txt { gap: 16px; }
  .hx-txt .h-xl { font-size: clamp(46px, 5vw, 68px); }
  .hx-search { margin-top: 22px; }
}
</style>
