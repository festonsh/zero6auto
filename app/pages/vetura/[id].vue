<script setup lang="ts">
import type { CarDetail, CarSummary } from '#shared/utils/car'
import type { DamageReport } from '#shared/utils/damage'
import type { IconName } from '~/components/AppIcon.vue'

const route = useRoute()
const id = computed(() => String(route.params.id))

/**
 * Opened from a car card: the card's data (photo, name, price, rating) is on screen at once and
 * the details load behind it, so the page changes on the click instead of after the Encar call
 * (1–1.5 s). No extra Encar call: the card data is already in the browser. A direct visit or a
 * reload renders the full page on the server as before.
 */
const preview = useState<CarSummary | null>('car-preview', () => null)
const fromCard = import.meta.client && preview.value?.id === id.value
const request = useFetch(() => `/api/car/${id.value}`, { lazy: fromCard })
const { data: detail, error } = request
if (!fromCard) await request

function pageError(e: NonNullable<typeof error.value>) {
  const sold = e.statusMessage === 'SOLD_OR_REMOVED'
  return {
    statusCode: e.statusCode ?? 502,
    statusMessage: e.statusMessage,
    message: sold ? 'Kjo veturë është shitur ose është hequr nga lista.' : undefined,
    fatal: true,
  }
}
/**
 * Encar cannot be asked right now (daily limit, rate limit, unreachable) and no full answer was kept: what the site
 * knows about the car from a search (sent with the error) or from the card that was clicked. The page then shows
 * that and says the full details come later. A sold car (404) never takes this path.
 */
const basics = computed<CarSummary | null>(() => {
  const e = error.value
  if (!e || (e.statusCode !== 429 && e.statusCode !== 502)) return null
  const sent = (e.data as { data?: { summary?: CarSummary } } | undefined)?.data?.summary
  return sent ?? (fromCard ? preview.value : null)
})
if (error.value && !basics.value) throw createError(pageError(error.value))
watch(error, (e) => { if (e && !basics.value) showError(pageError(e)) })

const car = computed<CarDetail | null>(() => detail.value
  ?? (basics.value ? previewDetail(basics.value) : fromCard && preview.value ? previewDetail(preview.value) : null))
/** True while only the card's data is known. */
const loading = computed(() => !detail.value)

const similarMake = computed(() => MAKES.find((m) => m === car.value?.make) ?? null)
// Similar cars: one cached call, loaded after the page so it never blocks it.
const { data: similar, status: similarStatus } = useLazyFetch('/api/cars', {
  // _opt: the page works without these; no Encar call for them once only the quota reserve is left.
  query: computed(() => ({ marka: similarMake.value ?? undefined, _opt: '1' })),
  // A make the search cannot filter by (Mini, BYD…) has no "similar" list: the unfiltered one would be random cars.
  transform: (r) => (similarMake.value ? r.cars.filter((c) => c.id !== id.value).slice(0, 3) : []),
  server: false,
})

const name = computed(() => (car.value ? `${car.value.make} ${car.value.model}` : ''))
const siteUrl = String(useRuntimeConfig().public.siteUrl).replace(/\/+$/, '')
useSeoMeta({
  title: () => `${name.value} ${car.value?.modelYear ?? ''} · ${car.value ? formatEur(car.value.priceEur) : ''} · zero6auto`,
  description: () => car.value ? `${car.value.title}, ${formatNum(car.value.km)} km, ${car.value.fuel}. ${car.value.own ? 'Veturë nga stoku ynë.' : 'Vetura nga Korea për Kosovë.'}` : '',
  // An own car's photo is an address on this site: share pictures need the full URL.
  ogImage: () => { const p = car.value?.photos[0]; return p?.startsWith('/') ? `${siteUrl}${p}` : p },
}, { tagPriority: 15 }) // early in the head, like the site's own share picture (app.vue)

// Gallery
const img = ref(0)
const photos = computed(() => car.value?.photos ?? [])
const photo = computed(() => photos.value[img.value])
const viewer = ref(false)

/**
 * Thumbnails wait for the main photo: on a phone connection the 13 thumbnails in reach
 * (≈130 KB) otherwise share the bandwidth with the photo the visitor is looking at.
 * The photo may finish before the app is running, so mounting checks it as well.
 */
const mainReady = ref(false)
const mainImg = ref<HTMLImageElement | null>(null)
onMounted(() => { if (mainImg.value?.complete) mainReady.value = true })
/** Fetches a photo in the size the gallery will ask for, so that showing it later needs no wait. */
const GALLERY_SIZES = '(max-width: 1100px) 100vw, 60vw'
const warmed = new Set<string>()
function warm(index: number) {
  const n = photos.value.length
  const p = n ? photos.value[(index + n) % n] : undefined
  if (!p || warmed.has(p)) return
  warmed.add(p)
  const phone = window.matchMedia('(max-width: 680px)').matches
  const im = new Image()
  im.referrerPolicy = 'no-referrer'
  im.sizes = phone ? '100vw' : GALLERY_SIZES
  im.srcset = photoSrcset(p, phone ? [640, 960] : [640, 960, 1280, 1600])
  im.src = photoAt(p, 960, 600)
}
// The next and the previous photo, once the one on screen has arrived (never before it: they would share its bandwidth).
watch([img, mainReady, () => photos.value.length], () => { if (import.meta.client && mainReady.value && !loading.value) { warm(img.value + 1); warm(img.value - 1) } })
/** A newly picked photo is on its way: the old one stays on screen with a spinner over it until the new one has loaded. */
const swapping = ref(false)
watch(img, async () => {
  swapping.value = true
  await nextTick()
  if (mainImg.value?.complete) swapping.value = false // already in the browser cache
})
function go(delta: number) {
  const n = photos.value.length
  if (n) img.value = (img.value + delta + n) % n
}

const fav = useFavourites()
const saved = computed(() => fav.has(id.value))
const unit = ref<'hp' | 'kW'>('hp')

const specs = computed(() => {
  const c = car.value
  if (!c) return []
  const power = unit.value === 'hp' ? (c.powerHp ? `${c.powerHp} hp` : null) : (c.powerKw ? `${c.powerKw} kW` : null)
  // [label, value, icon]; VIN gets a cell twice as wide, with a copy button.
  const rows: [string, string | null | undefined, IconName][] = [
    ['Kilometrazhi', `${formatNum(c.km)} km`, 'road'],
    ['Karburanti', c.fuel, 'fuel'],
    ['Transmisioni', c.transmission, 'gear'],
    ['Motori', c.displacementCc ? `${formatNum(c.displacementCc)} cc` : null, 'engine'],
    ['Fuqia', power, 'bolt'],
    ['Tërheqja', c.drive, 'axle'],
    ['Regjistrimi i parë', c.firstReg, 'calendar'],
    ['Viti i modelit', c.modelYear, 'clock'],
    ['Ngjyra', colorLabel(c.color), 'palette'],
    ['Ulëset', c.seats ? String(c.seats) : null, 'users'],
    [c.own ? 'Vjen nga' : 'Lokacioni në Kore', c.region, 'pin'],
    ['Ndodhet', c.own?.locationLabel ?? null, 'pin'],
  ]
  return rows.filter((x): x is [string, string, IconName] => !!x[1])
})

const historyRows = computed(() => {
  const h = car.value?.history
  if (!h) return []
  const yesNo = (bad: boolean) => ({ v: bad ? 'Po' : 'Jo', bad })
  return [
    { k: 'Totalisht e dëmtuar', ...yesNo(h.totalLoss) },
    { k: 'Dëmtim nga vërshimi', ...yesNo(h.flood) },
    { k: 'E raportuar e vjedhur', ...yesNo(h.theft) },
    { k: 'Përdorur si rent-a-car', ...yesNo(h.rental) },
    { k: 'Përdorur për biznes', ...yesNo(h.commercial) },
    { k: 'Ndërrime targash', v: String(h.plateChanges), bad: false },
  ]
})

/**
 * Encar cars: every insurance claim and the inspection report (which part was replaced or repaired). One more Encar
 * call per car (cached 2 h on the server), so it is asked only when the visitor comes near the body-check section,
 * never while only the card's data is on screen and never for own cars (their panels come with the car).
 * The server renders the page without it; until it arrives the sections show what the car call already says.
 */
const report = ref<DamageReport | null>(null)
const reportState = ref<'idle' | 'loading' | 'done' | 'failed'>('idle')
const bodySection = ref<HTMLElement>()
const nearBody = useInView(bodySection, '600px 0px')
/** Asks for the report; a failure leaves the page as it was, with a "try again" button. */
async function loadReport() {
  if (reportState.value === 'loading' || !/^\d{5,12}$/.test(id.value)) return
  reportState.value = 'loading'
  try {
    report.value = await $fetch<DamageReport>(`/api/car/${id.value}/damage`)
    reportState.value = 'done'
  } catch {
    reportState.value = 'failed'
  }
}
watch([nearBody, loading], ([near, wait]) => {
  if (near && !wait && !basics.value && reportState.value === 'idle') loadReport()
}, { immediate: true })

const { $tr: tr } = useNuxtApp()
const insp = computed(() => report.value?.inspection ?? null)
/** Marked parts split into those on the drawing and those listed under it. */
const reportMarks = computed(() => {
  const parts = insp.value?.parts ?? []
  return {
    drawn: parts.flatMap((p) => (p.panel ? [{ panel: p.panel, kind: p.kind, detail: p.findings.map((f) => tr(f)).join(', ') }] : [])),
    more: parts.filter((p) => !p.panel)
      .map((p) => ({ key: p.code, label: p.label, kind: p.kind, detail: p.findings.map((f) => tr(f)).join(', '), structural: p.structural })),
  }
})
const yesNoUnknown = (v: boolean | null) => (v === null ? 'E panjohur' : v ? 'Po' : 'Jo')
/** Structural damage as the fuller report says it, else the car call's answer. Null = nothing known. */
const structural = computed<boolean | null>(() => insp.value
  ? (insp.value.structuralDamage ?? insp.value.accident)
  : car.value?.inspection ? car.value.inspection.accident : null)

const tabs = [
  { id: 'te-dhenat', l: 'Të dhënat' },
  { id: 'kontrolli', l: 'Kontrolli' },
  { id: 'aksidentet', l: 'Historia' },
  { id: 'opsionet', l: 'Opsionet' },
]

const showDuty = ref(false)

// Options: standouts as tiles, the rest in five groups, each group opened to 6 items.
const equipment = computed(() => equipmentOf(car.value?.options ?? []))
// "Vetëm ato që i ka": hides the dimmed tiles (and groups left empty). Off by default, so a
// buyer sees what is missing too.
const onlyHave = ref(false)
const shownGroups = computed(() => equipment.value.groups
  .map((g) => ({ ...g, shown: onlyHave.value ? g.items.filter((i) => i.on) : g.items }))
  .filter((g) => g.shown.length))
const othersOpen = ref(false)

// VIN copy: the button says "U kopjua" for 2 s; a blocked clipboard leaves the VIN selectable.
const vinCopied = ref(false)
let vinTimer: ReturnType<typeof setTimeout> | undefined
async function copyVin() {
  if (!car.value?.vin) return
  try {
    await navigator.clipboard.writeText(car.value.vin)
    vinCopied.value = true
    clearTimeout(vinTimer)
    vinTimer = setTimeout(() => { vinCopied.value = false }, 2000)
  } catch { /* clipboard blocked: the VIN stays visible to copy by hand */ }
}
onBeforeUnmount(() => clearTimeout(vinTimer))

// The tab of the section in view is marked active (aria-current), and the pill slides to it.
const activeTab = ref(tabs[0]!.id)
const sectionNav = ref<HTMLElement>()
watch([sectionNav, activeTab], ([nav]) => {
  const link = nav?.querySelector<HTMLElement>('[aria-current]')
  if (!nav || !link || nav.scrollWidth <= nav.clientWidth) return
  const bounds = nav.getBoundingClientRect()
  const item = link.getBoundingClientRect()
  const delta = item.right > bounds.right - 6 ? item.right - bounds.right + 6
    : item.left < bounds.left + 6 ? item.left - bounds.left - 6 : 0
  if (delta) nav.scrollBy({ left: delta, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}, { flush: 'post' })
let spy: IntersectionObserver | undefined
onMounted(() => {
  // A callback only reports the sections that changed, so remember all that are in view
  // and mark the first of them: a short section must not lose its tab to the next one.
  const inView = new Set<string>()
  spy = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? inView.add(e.target.id) : inView.delete(e.target.id)
    const first = tabs.find((t) => inView.has(t.id))
    if (first) activeTab.value = first.id
  }, { rootMargin: '-90px 0px -55% 0px' })
  watchSections()
})
/** (Re)observes the tab sections. Opened from a card, they are not in the page until the details have loaded. */
function watchSections() {
  if (!spy) return
  spy.disconnect()
  tabs.forEach((t) => { const el = document.getElementById(t.id); if (el) spy!.observe(el) })
}
watch(loading, (still) => { if (!still) nextTick(watchSections) })
onBeforeUnmount(() => spy?.disconnect())
const breakdown = PRICING.showBreakdown
const contactText = computed(() => `Përshëndetje, më intereson vetura me kod ${id.value} (${name.value}).`)
</script>

<template>
  <div v-if="car">
    <section class="c-top">
      <nav class="crumbs" :aria-label="$tr('Vendndodhja')">
        <NuxtLink to="/" class="link">{{ $tr('Ballina') }}</NuxtLink><span aria-hidden="true">/</span>
        <NuxtLink to="/vetura" class="link">{{ $tr('Vetura') }}</NuxtLink><span aria-hidden="true">/</span>
        <NuxtLink :to="{ path: '/vetura', query: { marka: car.make } }" class="link">{{ car.make }}</NuxtLink><span aria-hidden="true">/</span>
        <span aria-current="page">{{ car.model }}</span>
      </nav>
      <span class="muted code">{{ $tr('Kodi i veturës') }} <strong class="num">{{ car.id }}</strong></span>
    </section>

    <section class="c-wrap">
      <!-- DOM order = phone order (photos, price, details), so a slow connection paints top to bottom. -->
      <div class="c-media">
        <!-- Gallery -->
        <div class="c-gallery" aria-roledescription="galeri" :aria-label="$tr(`Fotot e ${name}`)">
          <!--
            The sharp sizes are asked for at once, also while only the card is known (waiting for the
            details first left the stretched card photo on screen for a second). Until the sharp one
            arrives the card's photo, already in the browser cache, shows behind it. Picking another
            photo keeps this same <img> (no key): the browser leaves the photo on screen until the new one
            has loaded, so a stretched thumbnail is never shown; the neighbours are fetched ahead (warm).
          -->
          <picture v-if="photo">
            <source media="(max-width: 680px)" :srcset="photoSrcset(photo, [640, 960])" sizes="100vw">
            <img
              ref="mainImg" :src="photoAt(photo, 960, 600)"
              :srcset="photoSrcset(photo, [640, 960, 1280, 1600])" :sizes="GALLERY_SIZES"
              :alt="`${name}, foto ${img + 1} nga ${photos.length}`" :style="!img && fromCard ? `background-image: url('${photoAt(photo, 640, 400)}')` : undefined"
              referrerpolicy="no-referrer" fetchpriority="high" width="1280" height="800"
              @load="mainReady = true; swapping = false" @error="mainReady = true; swapping = false"
            >
          </picture>
          <span v-if="swapping" class="g-wait" aria-hidden="true" />
          <!-- The whole photo opens the full-screen viewer; the buttons after it stay on top. -->
          <button v-if="photo" type="button" class="g-open" aria-haspopup="dialog" :aria-label="$tr(`Hap fotot e ${name} në ekran të plotë`)" @click="viewer = true">
            <span class="g-zoom" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" /></svg>
              {{ $tr('Zmadho') }}
            </span>
          </button>
          <span v-if="!loading" class="num g-count" aria-live="polite">{{ img + 1 }} / {{ photos.length }}</span>
          <ClientOnly>
            <button type="button" class="g-fav" :aria-pressed="saved" :aria-label="$tr(`Ruaj ${name}`)" @click="fav.toggle(car.id)">
              <AppIcon name="heart" />
            </button>
          </ClientOnly>
          <template v-if="photos.length > 1">
            <button type="button" class="btn btn-soft btn-icon g-nav g-prev" :aria-label="$tr('Foto e mëparshme')" @click="go(-1)">
              <AppIcon name="arrow" style="transform: scaleX(-1)" />
            </button>
            <button type="button" class="btn btn-soft btn-icon g-nav g-next" :aria-label="$tr('Foto tjetër')" @click="go(1)">
              <AppIcon name="arrow" />
            </button>
          </template>
        </div>
        <div v-if="photos.length > 1" class="c-thumbs" role="group" :aria-label="$tr('Zgjidh foton')">
          <button
            v-for="(p, i) in photos" :key="p" type="button" class="thumb" :aria-pressed="i === img"
            :aria-label="$tr(`Foto ${i + 1}`)" @click="img = i"
          >
            <img :src="mainReady ? photoAt(p, 320, 240) : undefined" alt="" loading="lazy" decoding="async" fetchpriority="low" referrerpolicy="no-referrer" width="160" height="120">
          </button>
        </div>
        <ClientOnly>
          <PhotoLightbox v-model:index="img" v-model:open="viewer" :photos="photos" :name="name" />
        </ClientOnly>
      </div>

      <!-- Price aside -->
      <aside class="c-aside" :aria-label="$tr('Çmimi dhe blerja')">
        <div class="card buy">
          <div>
            <span class="buy-over"><span class="muted">{{ car.make }} · {{ car.modelYear }}</span><OriginFlag v-if="car.own" :own="car.own" class="buy-origin" /></span>
            <h1 class="display buy-h">{{ car.make }} {{ car.model }}</h1>
            <span class="muted buy-trim">{{ car.trim }}</span>
          </div>
          <ul class="facts">
            <li><AppIcon name="calendar" :size="16" /><span class="num">{{ car.firstReg }}</span></li>
            <li><AppIcon name="road" :size="16" /><span class="num">{{ formatNum(car.km) }} km</span></li>
            <li v-if="car.transmission"><AppIcon name="gear" :size="16" />{{ car.transmission }}</li>
            <li><AppIcon name="fuel" :size="16" />{{ $tr(car.fuel) }}</li>
          </ul>
          <div>
            <div class="buy-top">
              <strong class="display num buy-price">{{ formatEur(car.priceEur) }}</strong>
              <!-- Ratings compare Korean prices: an own car has none, and "not compared yet" would be a wrong promise. -->
              <PriceRating v-if="!car.own" :rating="car.rating" align="end" size="sm" data-testid="price-rating" />
            </div>
            <span class="muted small">{{ car.own ? $tr(ownPriceNote(car.own)) : $tr('Çmimi i veturës, pa transport dhe doganë') }}</span>
            <span v-if="car.rating" class="muted small rate-note">
              {{ $tr('Krahasuar me') }} {{ car.rating.peers }} {{ $tr('vetura të ngjashme në Kore (') }}{{ $tr(car.rating.basis === 'engine' ? 'model, karburant dhe motor i njëjtë' : 'model dhe karburant i njëjtë, çdo motor') }}{{ $tr(', sipas vitit dhe kilometrave).') }}
            </span>
            <span v-if="car.priceDropEur" class="drop small">{{ $tr('Çmimi u ul për') }} {{ formatEur(car.priceDropEur) }}<template v-if="!car.own"> {{ $tr('në Kore') }}</template></span>
          </div>
          <div v-if="breakdown && !car.own" class="rows">
            <span><span>{{ $tr('+ Transporti deri në Kosovë') }}</span><strong class="num">{{ formatEur(PRICING.transportEur) }}</strong></span>
            <button type="button" class="duty-btn" :aria-expanded="showDuty" aria-controls="duty" @click="showDuty = !showDuty">
              <span>{{ $tr('+ Dogana (përafërsisht)') }} <AppIcon name="chevron" :size="14" :style="showDuty ? 'transform: rotate(180deg)' : ''" /></span>
              <strong class="num">≈ {{ formatEur(car.duty.total) }}</strong>
            </button>
            <Transition name="open">
            <div v-show="showDuty" id="duty" class="duty">
              <span><span>{{ $tr('Dogana 10 %') }}</span><span class="num">{{ formatEur(car.duty.customs) }}</span></span>
              <span><span>{{ $tr('Akciza') }}</span><span class="num">{{ formatEur(car.duty.excise) }}</span></span>
              <span><span>{{ $tr('TVSH 18 %') }}</span><span class="num">{{ formatEur(car.duty.vat) }}</span></span>
            </div>
            </Transition>
            <span class="total"><span>{{ $tr('Me çelësa në dorë') }} <span class="total-about">{{ $tr('(përafërsisht)') }}</span></span><span class="num">≈ {{ $tr(formatEur(car.priceEur + PRICING.transportEur + car.duty.total)) }}</span></span>
            <span class="muted tiny">{{ $tr('Dogana është e përafërt; shumën e saktë e cakton dogana.') }}</span>
          </div>
          <NuxtLink v-else-if="!car.own?.customsPaid" to="/#llogaritesi" class="calc-link">
            <span><strong>{{ $tr('Sa kushton deri në Kosovë?') }}</strong><span class="muted small">{{ $tr('Llogarisni doganën') }}</span></span>
            <AppIcon name="arrow" />
          </NuxtLink>
          <p v-if="car.reserved" class="reserved">{{ $tr(car.own ? 'Kjo veturë është e rezervuar.' : 'Kjo veturë është e rezervuar në Kore.') }}</p>
          <a :href="whatsappHref(contactText)" class="btn btn-acc btn-lg buy-cta" rel="noopener">{{ $tr('Dua këtë veturë') }}</a>
          <div class="buy-2">
            <a :href="phoneHref()" class="btn btn-out"><AppIcon name="phone" :size="16" /> {{ $tr('Telefono') }}</a>
            <a :href="whatsappHref(contactText)" class="btn btn-out" rel="noopener"><AppIcon name="chat" :size="16" /> WhatsApp</a>
          </div>
        </div>
        <div v-if="car.warranty" class="card warranty">
          <AppIcon name="shield" :size="20" />
          <span v-if="car.own">{{ $tr('Garancion:') }} <strong>{{ car.warranty.months }} {{ $tr('muaj') }}</strong><template v-if="car.warranty.km"> / {{ formatNum(car.warranty.km) }} km</template>.</span>
          <span v-else>{{ $tr('Garancion i prodhuesit në Kore:') }} <strong>{{ car.warranty.months }} {{ $tr('muaj') }}</strong> / {{ formatNum(car.warranty.km) }} {{ $tr('km nga regjistrimi i parë.') }}</span>
        </div>
        <div class="code-box">
          <span>{{ $tr('Përmendni këtë kod kur na kontaktoni') }}</span>
          <strong class="display num">{{ car.id }}</strong>
          <span v-if="!loading && !car.own">{{ $tr('Disponueshmëria u kontrollua tani në Encar.') }}</span>
        </div>
      </aside>

      <div class="c-main">
        <nav ref="sectionNav" class="c-tabs" :aria-label="$tr('Seksionet e veturës')">
          <a
            v-for="t in tabs" :key="t.id" :href="`#${t.id}`"
            :aria-current="activeTab === t.id ? 'location' : undefined" @click="activeTab = t.id"
          >{{ $tr(t.l) }}</a>
        </nav>

        <div v-if="loading && basics" class="card panel panel-later" role="status">
          <strong class="display h-md">{{ $tr('Detajet e plota nuk janë të disponueshme për momentin.') }}</strong>
          <p class="muted">{{ $tr('Historia, kontrolli dhe pajisjet e kësaj veture shfaqen sapo të jenë të qasshme. Provoni përsëri më vonë ose na shkruani për këtë veturë.') }}</p>
          <NuxtLink to="/kontakt" class="btn btn-out">{{ $tr('Na kontaktoni') }}</NuxtLink>
        </div>
        <div v-else-if="loading" class="panel-wait" role="status" aria-live="polite">
          <span class="sr-only">{{ $tr('Po ngarkohen të dhënat e veturës…') }}</span>
          <div v-for="n in 3" :key="n" class="card panel sk-panel" aria-hidden="true">
            <span class="sk-line sk-h" /><span class="sk-line" /><span class="sk-line" /><span class="sk-line sk-short" />
          </div>
        </div>
        <template v-else>

        <!-- An own car's description from the panel's editor. v-html is safe here: `own.description` has passed toRich()
             (shared/utils/richText.ts), which keeps nine tags without attributes and nothing else. -->
        <section v-if="car.own?.description" class="panel card" aria-labelledby="h-desc">
          <h2 id="h-desc" class="display h-md">{{ $tr('Përshkrimi') }}</h2>
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div class="own-desc" v-html="car.own.description" />
        </section>

        <section id="te-dhenat" class="panel card" aria-labelledby="h-specs">
          <div class="panel-head">
            <h2 id="h-specs" class="display h-md">{{ $tr('Të dhënat teknike') }}</h2>
            <div v-if="car.powerHp || car.powerKw" class="seg-sm" role="group" :aria-label="$tr('Njësia e fuqisë')">
              <button type="button" :aria-pressed="unit === 'hp'" @click="unit = 'hp'">{{ $tr('hp') }}</button>
              <button type="button" :aria-pressed="unit === 'kW'" @click="unit = 'kW'">kW</button>
            </div>
          </div>
          <dl class="sp">
            <div v-for="[k, v, ic] in specs" :key="k">
              <span class="sp-ic" aria-hidden="true"><AppIcon :name="ic" :size="18" /></span>
              <dt>{{ $tr(k) }}</dt><dd class="num">{{ $tr(v) }}</dd>
            </div>
            <div v-if="car.vin" class="sp-vin">
              <span class="sp-ic" aria-hidden="true"><AppIcon name="hash" :size="18" /></span>
              <dt>{{ $tr('Numri VIN') }}</dt>
              <dd class="num"><span class="sp-vin-v">{{ car.vin }}</span>
                <button type="button" class="sp-copy" @click="copyVin">
                  <AppIcon :name="vinCopied ? 'check' : 'copy'" :size="14" />{{ $tr(vinCopied ? 'U kopjua' : 'Kopjo') }}
                </button>
                <span class="sr-only" aria-live="polite">{{ $tr(vinCopied ? 'VIN u kopjua' : '') }}</span>
              </dd>
            </div>
          </dl>
        </section>

        <section id="kontrolli" ref="bodySection" class="panel card" aria-labelledby="h-body">
          <div class="panel-head">
            <h2 id="h-body" class="display h-md">{{ $tr('Kontrolli i karrocerisë') }}</h2>
            <span v-if="structural !== null" class="status" :class="structural ? 'warn' : 'good'">
              <AppIcon name="shield" :size="16" />{{ $tr(structural ? 'Me dëmtim strukturor' : 'Pa dëmtim strukturor') }}
            </span>
          </div>
          <!-- Own cars: the panels the dealer ticked. Encar cars: the inspection report, once it has arrived. -->
          <CarDamageMap v-if="car.panels?.length" :damage="car.panels" />
          <template v-else-if="report">
            <template v-if="insp">
              <CarDamageMap v-if="insp.parts" report :damage="reportMarks.drawn" :more="reportMarks.more" :checked="insp.checked" />
              <p v-else class="note muted">
                <AppIcon name="doc" />
                <span>{{ $tr('Raporti i inspektimit për këtë veturë ekziston vetëm si fotografi e skanuar, prandaj gjendja e secilës pjesë nuk dihet. Na kontaktoni dhe e shikojmë ne.') }}</span>
              </p>
              <dl class="specs hist insp">
                <div v-if="insp.date"><dt class="muted">{{ $tr('Data e inspektimit') }}</dt><dd class="num">{{ formatDay(insp.date) }}</dd></div>
                <div v-if="insp.km !== null"><dt class="muted">{{ $tr('Kilometrazhi në inspektim') }}</dt><dd class="num">{{ formatNum(insp.km) }} km</dd></div>
                <div><dt class="muted">{{ $tr('Dëm strukturor') }}</dt><dd :class="structural ? 'bad' : 'good'">{{ $tr(structural ? 'Po' : 'Jo') }}</dd></div>
                <div><dt class="muted">{{ $tr('Riparim i thjeshtë') }}</dt><dd>{{ $tr(insp.simpleRepair ? 'Po' : 'Jo') }}</dd></div>
                <div><dt class="muted">{{ $tr('Dëmtim nga uji') }}</dt><dd :class="insp.waterDamage ? 'bad' : 'good'">{{ $tr(insp.waterDamage ? 'Po' : 'Jo') }}</dd></div>
                <div><dt class="muted">{{ $tr('Korrozion') }}</dt><dd :class="{ bad: insp.corrosion === true, good: insp.corrosion === false }">{{ $tr(yesNoUnknown(insp.corrosion)) }}</dd></div>
                <div><dt class="muted">{{ $tr('Ngjyrosje e krejt veturës') }}</dt><dd :class="{ bad: insp.repainted === true, good: insp.repainted === false }">{{ $tr(yesNoUnknown(insp.repainted)) }}</dd></div>
              </dl>
              <p class="note muted">
                <AppIcon name="doc" />
                <span>{{ $tr('Të dhënat vijnë nga raporti zyrtar i inspektimit në Kore. Raporti nuk e shënon ngjyrosjen për secilën pjesë, vetëm për krejt veturën; koston e ngjyrosjes së secilit dëm e gjeni te historia më poshtë.') }}</span>
              </p>
            </template>
            <p v-else class="note muted">
              <AppIcon name="doc" />
              <span>{{ $tr('Për këtë veturë nuk ka raport inspektimi, prandaj gjendja e karrocerisë nuk dihet. Na kontaktoni dhe e kërkojmë ne.') }}</span>
            </p>
          </template>
          <p v-else class="note muted">
            <AppIcon name="doc" />
            <span>
              {{ $tr(car.own ? 'Inspektimi:' : 'Inspektimi në Kore:') }} {{ $tr(car.inspection ? (car.inspection.accident ? 'ka dëm strukturor' : 'pa dëm strukturor') : 'pa të dhëna') }}<template v-if="car.inspection">, {{ $tr(car.inspection.simpleRepair ? 'me riparime të thjeshta' : 'pa riparime të thjeshta') }}</template>.
            </span>
          </p>
          <p v-if="reportState === 'loading'" class="rp-wait muted" role="status">{{ $tr('Po ngarkohet raporti i pjesëve…') }}</p>
          <p v-else-if="reportState === 'failed'" class="rp-wait muted" role="status">
            {{ $tr('Raporti i pjesëve nuk u lexua këtë herë.') }}
            <button type="button" class="rp-again" @click="loadReport">{{ $tr('Provo përsëri') }}</button>
          </p>
        </section>

        <section id="aksidentet" class="panel card" aria-labelledby="h-hist">
          <div class="panel-head">
            <h2 id="h-hist" class="display h-md">{{ $tr('Historia e veturës') }}</h2>
            <span
              v-if="car.history" class="status"
              :class="car.history.ownAccidents + car.history.otherAccidents ? 'warn' : 'good'"
            >
              <AppIcon name="shield" :size="16" />
              {{ $tr(car.history.ownAccidents + car.history.otherAccidents
                ? `${car.history.ownAccidents + car.history.otherAccidents} ngjarje të regjistruara`
                : 'Pa aksidente të regjistruara') }}
            </span>
          </div>
          <template v-if="car.history">
            <div class="stats">
              <div><span class="muted">{{ $tr('Dëme në këtë veturë') }}</span><strong class="display num">{{ car.history.ownAccidents }}</strong><span class="muted num">≈ {{ formatEur(car.history.ownAccidentCostEur) }} {{ $tr('riparime') }}</span></div>
              <div><span class="muted">{{ $tr('Dëme ndaj të tjerëve') }}</span><strong class="display num">{{ car.history.otherAccidents }}</strong><span class="muted num">≈ {{ formatEur(car.history.otherAccidentCostEur) }}</span></div>
              <div><span class="muted">{{ $tr('Ndërrime pronari') }}</span><strong class="display num">{{ car.history.ownerChanges }}</strong><span class="muted">{{ $tr('sipas regjistrit') }}</span></div>
              <div><span class="muted">{{ $tr('Regjistrimi i parë') }}</span><strong class="display num">{{ car.firstReg }}</strong><span class="muted">{{ $tr(car.own ? car.own.origin : 'në Kore') }}</span></div>
            </div>
            <dl class="specs hist">
              <div v-for="r in historyRows" :key="r.k"><dt class="muted">{{ $tr(r.k) }}</dt><dd :class="{ bad: r.bad, good: !r.bad && r.v === 'Jo' }">{{ $tr(r.v) }}</dd></div>
              <div v-if="car.inspection"><dt class="muted">{{ $tr('Inspektimi: dëm strukturor') }}</dt><dd :class="car.inspection.accident ? 'bad' : 'good'">{{ car.inspection.accident ? 'Po' : 'Jo' }}</dd></div>
              <div v-if="car.inspection"><dt class="muted">{{ $tr('Inspektimi: riparim i thjeshtë') }}</dt><dd>{{ $tr(car.inspection.simpleRepair ? 'Po' : 'Jo') }}</dd></div>
              <div v-if="car.liens"><dt class="muted">{{ $tr('Sekuestrime / pengje') }}</dt><dd :class="car.liens.seizures + car.liens.pledges ? 'bad' : 'good'">{{ car.liens.seizures }} / {{ car.liens.pledges }}</dd></div>
            </dl>
            <p class="note muted">
              <AppIcon name="doc" />
              <span>{{ $tr(car.own ? 'Të dhënat janë sipas dokumenteve të veturës. Kosto riparimi nën €1,000 zakonisht do të thotë dëm kozmetik.' : 'Të dhënat vijnë nga regjistri i sigurimeve në Kore. Kostot janë konvertuar nga KRW në EUR. Kosto riparimi nën €1,000 zakonisht do të thotë dëm kozmetik.') }}</span>
            </p>
          </template>
          <p v-else class="muted">{{ $tr(car.own ? 'Për historinë e kësaj veture na kontaktoni.' : 'Për këtë veturë Encar nuk ka publikuar historinë e sigurimeve. Na kontaktoni dhe e kërkojmë ne.') }}</p>
          <div v-if="report" class="claims">
            <h3 class="claims-h">{{ $tr('Dëmet e regjistruara në sigurim') }}</h3>
            <p v-if="report.claims === null" class="muted">{{ $tr('Për këtë veturë nuk ka regjistër sigurimi, prandaj dëmet nuk dihen.') }}</p>
            <p v-else-if="!report.claims.length" class="muted">{{ $tr('Regjistri i sigurimeve nuk ka asnjë dëm për këtë veturë.') }}</p>
            <ol v-else class="claim-list">
              <li v-for="(c, i) in report.claims" :key="i" class="claim">
                <div class="claim-top">
                  <span class="claim-date num">{{ c.date ? formatDay(c.date) : $tr('Pa datë') }}</span>
                  <span class="claim-type" :class="{ other: c.on === 'other' }">{{ $tr(c.on === 'other' ? 'Dëm që kjo veturë ia ka shkaktuar një tjetre' : c.on === 'own' ? 'Dëm në këtë veturë' : 'Lloji i panjohur') }}</span>
                  <strong class="claim-sum num">{{ c.totalEur === null ? $tr('E pambyllur') : `≈ ${formatEur(c.totalEur)}` }}</strong>
                </div>
                <dl v-if="c.split" class="claim-split">
                  <div><dt class="muted">{{ $tr('Pjesët') }}</dt><dd class="num">{{ formatEur(c.partsEur) }}</dd></div>
                  <div><dt class="muted">{{ $tr('Puna') }}</dt><dd class="num">{{ formatEur(c.laborEur) }}</dd></div>
                  <div><dt class="muted">{{ $tr('Ngjyrosja') }}</dt><dd class="num">{{ formatEur(c.paintEur) }}</dd></div>
                </dl>
                <p v-else-if="c.totalEur !== null" class="muted claim-nosplit">{{ $tr('Pa ndarje të kostos: shuma është ajo që ka paguar sigurimi.') }}</p>
              </li>
            </ol>
            <p v-if="report.coverGaps.length" class="note muted">
              <AppIcon name="doc" />
              <span>
                {{ $tr('Muaj pa sigurim për dëmet e veta:') }}
                <template v-for="(g, i) in report.coverGaps" :key="g.from"><template v-if="i">, </template><span class="num">{{ formatDay(g.from) }}</span><template v-if="g.to !== g.from"> – <span class="num">{{ formatDay(g.to) }}</span></template></template>.
                {{ $tr('Dëmet e këtyre muajve mund të mungojnë në listë.') }}
              </span>
            </p>
            <p v-if="report.claims?.length" class="note muted">
              <AppIcon name="doc" />
              <span>{{ $tr('Kostot janë konvertuar nga KRW në EUR. Kostoja e ngjyrosjes mbi €0 do të thotë se riparimi ka përfshirë ngjyrosje, pa treguar në cilën pjesë. Dëmi që vetura ia ka shkaktuar një tjetre nuk tregon gjë për gjendjen e saj.') }}</span>
            </p>
          </div>
        </section>

        <section v-if="car.options.length" id="opsionet" class="panel card" aria-labelledby="h-opts">
          <div class="panel-head">
            <h2 id="h-opts" class="display h-md">{{ $tr('Opsionet e veturës') }}</h2>
            <span class="muted num">{{ car.options.length }} {{ $tr('opsione') }}</span>
          </div>
          <div class="eq-bar">
            <p class="eq-sum"><strong class="num">{{ equipment.on }}</strong> {{ $tr('nga') }} {{ equipment.total }} {{ $tr('pajisjet kryesore') }}</p>
            <button type="button" class="eq-toggle" :aria-pressed="onlyHave" @click="onlyHave = !onlyHave">
              <span class="eq-sw" aria-hidden="true" />{{ $tr('Vetëm ato që i ka') }}
            </button>
          </div>
          <section v-for="g in shownGroups" :key="g.id" class="eq-g" :aria-labelledby="`eq-${g.id}`">
            <h3 :id="`eq-${g.id}`" class="eq-h">{{ $tr(g.label) }} <span class="muted num">{{ g.on }}/{{ g.items.length }}</span></h3>
            <TransitionGroup tag="ul" name="eq" class="ke">
              <li v-for="k in g.shown" :key="k.id" class="ke-t" :class="{ on: k.on }">
                <AppIcon :name="k.icon" :size="24" />
                <span class="ke-l">{{ $tr(k.label) }}</span>
                <span class="sr-only">{{ $tr(k.on ? ': po' : ': nuk është në listë') }}</span>
              </li>
            </TransitionGroup>
          </section>
          <section v-if="equipment.others.length" class="eq-g" aria-labelledby="eq-others">
            <h3 id="eq-others" class="eq-h">{{ $tr('Të tjera në listën e shitësit') }} <span class="muted num">{{ equipment.others.length }}</span></h3>
            <ul class="eq-others">
              <li v-for="o in othersOpen ? equipment.others : equipment.others.slice(0, 12)" :key="o.code"><AppIcon name="check" :size="14" />{{ $tr(o.label) }}</li>
            </ul>
            <button v-if="equipment.others.length > 12" type="button" class="og-more" :aria-expanded="othersOpen" @click="othersOpen = !othersOpen">
              {{ $tr(othersOpen ? 'Më pak' : `+${equipment.others.length - 12} të tjera`) }}
              <AppIcon name="chevron" :size="14" :style="othersOpen ? 'transform: rotate(180deg)' : ''" />
            </button>
          </section>
        </section>
        </template>
      </div>

    </section>

    <ClientOnly>
    <section v-if="similar?.length || similarStatus === 'pending'" class="section">
      <div class="section-head">
        <h2 class="display h-lg">{{ $tr('Vetura të ngjashme') }}</h2>
        <NuxtLink :to="{ path: '/vetura', query: { marka: car.make } }" class="link">{{ $tr('Të gjitha') }} {{ car.make }} <AppIcon name="arrow" /></NuxtLink>
      </div>
      <div class="sim">
        <template v-if="similar?.length"><CarCard v-for="c in similar" :key="c.id" :car="c" /></template>
        <template v-else><CarCardSkeleton v-for="n in 3" :key="n" /></template>
      </div>
    </section>
    </ClientOnly>
  </div>
</template>

<style scoped>
.small { font-size: 13px; }
.tiny { font-size: 12px; }
.c-top { padding: 28px var(--pad-x) 0; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
.crumbs { display: flex; gap: 8px; align-items: center; font-size: 14px; color: var(--muted); flex-wrap: wrap; }
.crumbs .link { font-weight: 400; }
.crumbs [aria-current] { color: var(--ink); }
.code { font-size: 14px; }
.code strong { color: var(--ink); }

.c-wrap {
  padding: 20px var(--pad-x) 0; display: grid; gap: 12px 24px; align-items: start;
  /* ~60/40: the name and price column grows with the screen instead of staying 420px */
  grid-template-columns: minmax(0, 1.5fr) minmax(440px, 1fr);
  /* The aside spans both rows; extra height goes to the details row, never between photos and tabs. */
  grid-template-rows: auto 1fr;
}
.c-media, .c-main { grid-column: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.c-media { grid-row: 1; }
.c-main { grid-row: 2; }

.c-gallery { position: relative; aspect-ratio: 16 / 10; max-height: 600px; width: 100%; border-radius: var(--r-md); overflow: hidden; background: var(--ink); }
.g-wait {
  position: absolute; left: 50%; top: 50%; z-index: 2; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; pointer-events: none;
  border: 3px solid rgba(255,255,255,.45); border-top-color: #fff; background: rgba(14,16,18,.35); box-shadow: 0 0 0 6px rgba(14,16,18,.35);
  animation: g-spin .7s linear infinite;
}
@keyframes g-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .g-wait { animation-duration: 2.4s; } }
.c-gallery img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: center / cover no-repeat; }
/* The card's photo flies into this place (CarCard.vue starts the view transition). */
.c-gallery { view-transition-name: car-photo; }
.panel-wait { display: flex; flex-direction: column; gap: 12px; }
.panel-later { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
.panel-later p { margin: 0; max-width: 560px; }
.sk-panel { display: flex; flex-direction: column; gap: 14px; }
.sk-line {
  display: block; height: 16px; border-radius: 8px;
  background: linear-gradient(100deg, var(--bg) 30%, var(--surface-2) 50%, var(--bg) 70%) 0 0 / 300% 100%;
  animation: sk-shine 1.3s linear infinite;
}
.sk-h { height: 32px; width: 45%; margin-bottom: 8px; }
.sk-short { width: 60%; }
@keyframes sk-shine { from { background-position: 100% 0; } to { background-position: -50% 0; } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.g-count {
  position: absolute; left: 16px; top: 16px; height: 34px; padding: 0 14px; border-radius: var(--r-pill);
  background: rgba(14,16,18,.7); color: #fff; display: inline-flex; align-items: center; font-size: 13px;
}
.g-fav {
  position: absolute; right: 16px; top: 16px; width: 48px; height: 48px; border-radius: var(--r-pill); border: 0;
  background: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.g-fav[aria-pressed='true'] { background: var(--accent); color: #fff; }
.g-open { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; background: none; cursor: zoom-in; }
.g-open:focus-visible { outline-offset: -4px; }
.g-zoom {
  position: absolute; right: 16px; bottom: 16px; height: 34px; padding: 0 14px 0 12px; border-radius: var(--r-pill);
  background: rgba(14,16,18,.7); color: #fff; display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500;
}
.g-nav { position: absolute; top: 50%; margin-top: -24px; background: #fff; }
.g-prev { left: 16px; }
.g-next { right: 16px; }
.c-thumbs {
  display: grid; grid-auto-flow: column; grid-auto-columns: 112px; gap: 8px; overflow-x: auto;
  padding: 3px; margin: -3px; scrollbar-width: thin;
}
.thumb { aspect-ratio: 4 / 3; padding: 0; border: 0; border-radius: 10px; overflow: hidden; cursor: pointer; background: var(--ink); }
.thumb img { width: 100%; height: 100%; object-fit: cover; }
.thumb[aria-pressed='true'] { outline: 2px solid var(--accent); outline-offset: 2px; }

.c-tabs {
  position: sticky; top: 12px; z-index: 5; background: var(--ink); border-radius: var(--r-pill); padding: 6px;
  display: flex; gap: 2px; margin-top: 12px; overflow-x: auto; scrollbar-width: none;
}
.c-tabs a {
  flex: 1; height: 46px; border-radius: var(--r-pill); color: #fff; font-size: 14px; font-weight: 600;
  display: flex; align-items: center; justify-content: center; padding: 0 16px; white-space: nowrap; transition: background .15s;
}
.c-tabs a:hover { background: rgba(255,255,255,.12); }
.c-tabs a[aria-current] { background: var(--accent-strong); }
.sample-wrap { position: relative; width: 100%; border: 1.5px dashed var(--line); border-radius: 12px; padding: 44px 20px 20px; }
.sample-badge {
  position: absolute; left: 16px; top: 12px; height: 26px; padding: 0 12px; border-radius: var(--r-pill);
  background: var(--accent-soft); color: #B23A0C; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center;
}

.panel { padding: 32px; scroll-margin-top: 96px; display: flex; flex-direction: column; gap: 24px; align-items: flex-start; }
.panel-head { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.seg-sm { display: flex; padding: 4px; border-radius: var(--r-pill); background: var(--bg); }
.seg-sm button { height: 34px; padding: 0 14px; border-radius: var(--r-pill); border: 0; background: transparent; cursor: pointer; font-size: 13px; font-weight: 600; }
.seg-sm button[aria-pressed='true'] { background: var(--ink); color: #fff; }
/* Specs: equal cells without boxes or lines. Each one: its icon in a soft square, the small grey label and the value under it. */
.sp { width: 100%; margin: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px 20px; }
.sp > div { display: grid; grid-template-columns: 40px minmax(0, 1fr); grid-template-areas: 'ic l' 'ic v'; column-gap: 12px; row-gap: 1px; align-items: center; min-width: 0; }
.sp-ic { grid-area: ic; width: 40px; height: 40px; border-radius: 12px; background: var(--bg); color: var(--ink); display: grid; place-items: center; }
.sp dt { grid-area: l; align-self: end; font-size: 12.5px; line-height: 1.3; color: var(--muted); }
.sp dd { grid-area: v; align-self: start; margin: 0; font-size: 15px; line-height: 1.3; font-weight: 600; overflow-wrap: anywhere; }
.sp-vin { grid-column: span 2; }
.sp-vin dd { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; }
.sp-vin-v { letter-spacing: .04em; }
.sp-copy {
  flex: none; height: 26px; padding: 0 10px; border-radius: var(--r-pill); border: 1px solid var(--line); background: var(--surface);
  color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 600; display: inline-flex; align-items: center; gap: 5px; cursor: pointer;
}
.sp-copy:hover { border-color: var(--ink); }
/* Key equipment: highlighted when the car lists it, dimmed (still readable) when it does not. */
.eq-bar { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.eq-sum { margin: 0; font-size: 15px; }
.eq-sum strong { font-size: 18px; }
.eq-toggle {
  height: 40px; padding: 0 14px 0 8px; border-radius: var(--r-pill); border: 1px solid var(--line); background: var(--surface);
  font: inherit; font-size: 14px; font-weight: 500; color: var(--ink); display: inline-flex; align-items: center; gap: 10px; cursor: pointer;
}
.eq-toggle:hover { border-color: var(--ink); }
.eq-sw { width: 34px; height: 20px; border-radius: 999px; background: #C9CBC6; position: relative; transition: background .2s; }
.eq-sw::after { content: ''; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .2s; }
.eq-toggle[aria-pressed='true'] .eq-sw { background: var(--ink); }
.eq-toggle[aria-pressed='true'] .eq-sw::after { transform: translateX(14px); }
.og-more {
  align-self: flex-start; height: 36px; padding: 0 2px; border: 0; background: none; font: inherit; font-size: 14px; font-weight: 600;
  color: var(--ink); display: inline-flex; align-items: center; gap: 6px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px;
}
.og-more svg { transition: transform .2s ease; }
.eq-g { width: 100%; display: flex; flex-direction: column; gap: 12px; }
.eq-h { margin: 0; font-size: 15px; font-weight: 600; display: flex; gap: 8px; align-items: baseline; }
.eq-others { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 4px 20px; }
.eq-others li { display: flex; gap: 8px; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
.eq-others li svg { color: var(--ok); flex: none; }
.eq-enter-active, .eq-leave-active { transition: opacity .2s ease, transform .2s ease; }
.eq-enter-from, .eq-leave-to { opacity: 0; transform: scale(.96); }
.eq-move { transition: transform .25s ease; }
@media (prefers-reduced-motion: reduce) { .eq-enter-active, .eq-leave-active, .eq-move { transition: none; } }
.ke-h { width: 100%; margin: 0; font-size: 15px; font-weight: 600; display: flex; justify-content: space-between; }
/* Equipment as wide tiles, the icon on the left of the name: filled when the car lists it, dashed and grey when it does not. */
.ke { list-style: none; margin: 0; padding: 0; width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.ke-t {
  min-height: 60px; padding: 12px 16px; border-radius: 12px; display: flex; align-items: center; gap: 12px; min-width: 0;
  font-size: 14px; font-weight: 500; border: 1px dashed var(--line); color: var(--muted);
}
.ke-t svg { flex: none; opacity: .55; }
.ke-l { min-width: 0; overflow-wrap: break-word; hyphens: auto; }
.ke-t.on { border: 1px solid #F3C3AE; background: #FFF6F2; color: var(--ink); font-weight: 600; }
.ke-t.on svg { opacity: 1; color: #B23A0C; }
@media (max-width: 680px) {
  .ke { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .ke-t { min-height: 54px; padding: 10px 12px; gap: 10px; font-size: 13px; border-radius: 10px; }
  .ke-t svg { width: 20px; height: 20px; }
}
.specs { width: 100%; margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0 40px; }
.specs > div { display: flex; justify-content: space-between; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--line); font-size: 15px; min-width: 0; }
.specs dt { flex-shrink: 0; }
.specs dd { margin: 0; font-weight: 600; text-align: right; overflow-wrap: anywhere; }
.specs dd.good { color: var(--ok); }
.specs dd.bad { color: #B23A0C; }
.status { height: 34px; padding: 0 14px; border-radius: var(--r-pill); display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; }
.status.good { background: var(--ok-soft); color: var(--ok); }
/* Damage report: the wait line, then one row per insurance claim. */
.rp-wait { margin: 0; font-size: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.rp-again { border: 1px solid var(--line); background: var(--surface); border-radius: var(--r-pill); padding: 8px 14px; font: inherit; font-weight: 600; color: var(--ink); cursor: pointer; }
.claims { width: 100%; display: flex; flex-direction: column; gap: 12px; }
.claims > p { margin: 0; }
.claims-h { margin: 8px 0 0; font-size: 17px; font-weight: 600; }
.claim-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.claim { background: var(--surface-2); border-radius: var(--r-sm); padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.claim-top { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px 16px; }
.claim-date { font-weight: 600; }
.claim-type { font-size: 14px; overflow-wrap: anywhere; }
.claim-type.other { color: var(--muted); }
.claim-sum { font-size: 17px; white-space: nowrap; }
.claim-split { margin: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.claim-split > div { display: flex; flex-direction: column; gap: 2px; font-size: 14px; min-width: 0; }
.claim-split dd { margin: 0; font-weight: 600; }
.claim-nosplit { margin: 0; font-size: 14px; }
@media (max-width: 680px) {
  .claim-top { grid-template-columns: minmax(0, 1fr) auto; }
  .claim-type { grid-column: 1 / -1; grid-row: 2; }
}
.status.warn { background: var(--accent-soft); color: #B23A0C; }
.stats { width: 100%; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.stats > div { background: var(--surface-2); border-radius: var(--r-sm); padding: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
.stats strong { font-size: 32px; }
.total-about { font-weight: 400; color: var(--muted); font-size: .85em; }
.buy-over { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; }
.buy-origin { padding: 5px 11px 5px 9px; border-radius: var(--r-pill); background: var(--bg); }
.own-desc { margin: 16px 0 0; max-width: 72ch; overflow-wrap: anywhere; line-height: 1.6; }
.own-desc :deep(p) { margin: 0 0 12px; }
.own-desc :deep(h3) { margin: 20px 0 8px; font-size: 17px; font-weight: 600; line-height: 1.3; }
.own-desc :deep(ul), .own-desc :deep(ol) { margin: 0 0 12px; padding-left: 22px; }
.own-desc :deep(li) { margin: 0 0 4px; }
.own-desc :deep(li > p) { margin: 0; }
.own-desc :deep(> :first-child) { margin-top: 0; }
.own-desc :deep(> :last-child) { margin-bottom: 0; }
.note { margin: 0; padding: 18px 20px; border-radius: var(--r-sm); background: var(--surface-2); display: flex; gap: 14px; font-size: 14px; width: 100%; }
.note svg { color: var(--ink); }
/* Options: standout tiles + grouped cards */
.opts { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.opts li { min-height: 42px; padding: 6px 16px 6px 10px; border-radius: var(--r-pill); background: var(--bg); display: inline-flex; align-items: center; gap: 10px; font-size: 14px; }
.opt-ok { width: 24px; height: 24px; border-radius: var(--r-pill); background: #fff; display: flex; align-items: center; justify-content: center; color: var(--ok); flex-shrink: 0; }

.c-aside { grid-column: 2; grid-row: 1 / span 2; position: sticky; top: 12px; display: flex; flex-direction: column; gap: 8px; }
.buy { padding: 28px; display: flex; flex-direction: column; gap: 18px; }
.buy-h { font-size: clamp(30px, 3vw, 44px); margin-top: 4px; overflow-wrap: anywhere; }
.buy-trim { font-size: 16px; display: block; overflow-wrap: anywhere; }
.facts {
  list-style: none; margin: 0; padding: 16px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px;
  font-size: 15px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line);
}
.facts li { display: flex; align-items: center; gap: 8px; }
.facts svg { color: var(--muted); }
.buy-price { font-size: clamp(44px, 4.5vw, 64px); display: block; }
.buy-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
.buy-top .pr { padding-bottom: 8px; }
.rate-note { display: block; margin-top: 6px; }
.drop { display: block; color: #B23A0C; font-weight: 600; margin-top: 4px; }
.rows { display: flex; flex-direction: column; gap: 8px; font-size: 14px; }
.rows > span { display: flex; justify-content: space-between; gap: 8px; }
.ok { color: var(--ok); }
.duty-btn {
  display: flex; justify-content: space-between; border: 0; background: transparent; padding: 4px 0; cursor: pointer; font-size: 14px; text-align: left;
}
.duty-btn > span { text-decoration: underline; display: inline-flex; align-items: center; gap: 4px; }
.duty { background: var(--surface-2); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--muted); }
.duty > span { display: flex; justify-content: space-between; }
.total { padding-top: 10px; border-top: 1px solid var(--line); font-size: 16px; font-weight: 600; }
.calc-link { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 12px; background: var(--surface-2); transition: background .15s; }
.calc-link:hover { background: var(--bg); }
.calc-link > span { display: flex; flex-direction: column; }
.reserved { margin: 0; padding: 12px 14px; border-radius: 10px; background: var(--accent-soft); color: #B23A0C; font-weight: 600; font-size: 14px; }
.buy-cta { height: 60px; font-size: 16px; }
.buy-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.buy-2 .btn { height: 52px; }
.warranty { padding: 20px; display: flex; gap: 12px; font-size: 14px; }
.warranty svg { color: var(--ok); margin-top: 2px; }
.code-box { background: var(--ink); color: #fff; border-radius: var(--r-md); padding: 24px; display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
.code-box span { color: var(--muted-dark); }
.code-box strong { font-size: 32px; color: #fff; }
.sim { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }

@media (max-width: 1100px) {
  .c-wrap { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; }
  .c-media, .c-main, .c-aside { grid-column: 1; grid-row: auto; }
  .c-aside { position: static; }
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sim { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 680px) {
  .c-wrap { gap: 12px; }
  .c-thumbs { grid-auto-columns: 76px; gap: 6px; margin: 0; padding: 0; }
  .thumb { position: relative; }
  .thumb[aria-pressed='true'] { outline: none; }
  .thumb[aria-pressed='true']::after {
    content: ''; position: absolute; inset: 0; border-radius: inherit;
    border: 2px solid var(--accent); box-shadow: inset 0 0 0 1px var(--surface);
  }
  .thumb:focus-visible { outline: 2px solid var(--ink); outline-offset: -4px; }
  .c-tabs { top: calc(var(--header-height) + 6px); }
  .panel { padding: 22px; scroll-margin-top: calc(var(--header-height) + 96px); }
  .sp { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; }
  .sp > div { grid-template-columns: 36px minmax(0, 1fr); column-gap: 10px; }
  .sp-ic { width: 36px; height: 36px; border-radius: 10px; }
  .sp-vin { grid-column: 1 / -1; }
  .specs { grid-template-columns: minmax(0, 1fr); }
  .buy { padding: 16px; gap: 14px; }
  .buy-cta { height: 50px; font-size: 15px; }
  .buy-2 { gap: 8px; margin-top: -6px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .buy-2 .btn { height: 46px; padding: 0 6px; gap: 7px; background: var(--surface-2); border: 1px solid var(--line); }
  .buy-2 .btn:last-child { background: var(--ok-soft); color: var(--ink); border-color: transparent; }
  .buy-2 .btn:last-child svg { color: var(--ok); }
  .buy-2 .btn:active { border-color: currentColor; }
  .sim { grid-template-columns: minmax(0, 1fr); }
  .g-nav { width: 40px; height: 40px; margin-top: -20px; }
  /* Phones: a smaller save button, so it covers less of the photo (36 px is still a comfortable tap target). */
  .g-fav { right: 12px; top: 12px; width: 36px; height: 36px; }
  .g-fav svg { width: 16px; height: 16px; }
  .g-count { left: 12px; top: 13px; }
}
</style>
