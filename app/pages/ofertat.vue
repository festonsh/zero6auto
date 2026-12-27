<script setup lang="ts">
import type { CarSummary } from '#shared/utils/car'

useSeoMeta({
  title: 'Ofertat · Ulje çmimi nga shitësit në Kore · zero6auto',
  description: 'Veturat që shitësit në Kore i kanë lirësuar së fundi: çmimi i vjetër, çmimi i ri dhe sa u ul.',
})

// Real offers: cars on the newest page whose Korean price was lowered. Same cached,
// unfiltered Encar answer as the home page, so no extra Encar call. `burimi=korea`: this page is about price cuts by
// sellers in Korea, so the dealer's own cars are left out (the client's wish, 2026-12-27).
const { data, error } = await useFetch('/api/cars', {
  query: { burimi: 'korea' },
  transform: (r) => r.cars.filter((c): c is CarSummary & { priceDropEur: number } => (c.priceDropEur ?? 0) > 0),
})
const offers = computed(() => data.value ?? [])
const byDrop = computed(() => [...offers.value].sort((a, b) => b.priceDropEur - a.priceDropEur))

const was = (c: { priceEur: number; priceDropEur: number }) => c.priceEur + c.priceDropEur
const pct = (c: { priceEur: number; priceDropEur: number }) => Math.round((c.priceDropEur / was(c)) * 100)
const name = (c: CarSummary) => `${c.make} ${c.model}`.trim()
const carUrl = (c: CarSummary) => `/vetura/${c.id}`
const breakdown = PRICING.showBreakdown
const priceNote = 'Pa transport dhe doganë'

const stats = computed(() => {
  const top = byDrop.value[0]
  const maxPct = Math.max(0, ...offers.value.map(pct))
  return [
    { v: formatNum(offers.value.length), k: offers.value.length === 1 ? 'ofertë aktive' : 'oferta aktive' },
    { v: `−${maxPct}%`, k: 'ulja më e madhe' },
    { v: top ? formatEur(top.priceDropEur) : '–', k: 'kursimi më i madh' },
  ]
})

// Featured offer: biggest drop first; the arrows step through the others.
const fi = ref(0)
const feat = computed(() => byDrop.value[fi.value] ?? byDrop.value[0] ?? null)
const featLabel = computed(() => `${String(fi.value + 1).padStart(2, '0')} / ${String(byDrop.value.length).padStart(2, '0')}`)
function step(d: number) {
  const n = byDrop.value.length
  if (n) fi.value = (fi.value + d + n) % n
}

const SORTS = [
  { value: 'newest', label: 'Më të rejat' },
  { value: 'drop', label: 'Kursimi më i madh' },
  { value: 'price', label: 'Çmimi më i ulët' },
] as const
const sort = ref<(typeof SORTS)[number]['value']>('newest')
const list = computed(() => {
  if (sort.value === 'drop') return byDrop.value
  if (sort.value === 'price') return [...offers.value].sort((a, b) => a.priceEur - b.priceEur)
  return offers.value
})

/**
 * The featured price counts down from the old price to the new one when an offer comes on screen (0.7 s). The server
 * and reduced motion render the real price at once; a new offer always replaces the running count.
 */
const shown = ref(feat.value?.priceEur ?? 0)
let frame = 0
function countDown() {
  cancelAnimationFrame(frame)
  const c = feat.value
  if (!c) return
  if (prefersLessMotion()) { shown.value = c.priceEur; return }
  const from = was(c), to = c.priceEur, start = performance.now()
  const run = (t: number) => {
    const k = Math.min(1, (t - start) / 700)
    shown.value = Math.round(from + (to - from) * (1 - (1 - k) ** 3))
    if (k < 1) frame = requestAnimationFrame(run)
  }
  frame = requestAnimationFrame(run)
}
watch(feat, (c) => { shown.value = c?.priceEur ?? 0; countDown() })
onMounted(countDown)
onBeforeUnmount(() => cancelAnimationFrame(frame))

// WhatsApp notifications have no backend yet: the form says so instead of pretending to sign up.
const phone = ref('')
const notified = ref(false)
</script>

<template>
  <div class="of">
    <section class="of-hero-wrap">
      <div class="of-hero">
        <div class="of-hero-text">
          <span class="kicker kicker--dark">{{ $tr('Ofertat') }}</span>
          <h1 class="display of-h1">{{ $tr('Shitësi e uli çmimin.') }}<br><span class="of-acc">{{ $tr('Diferenca mbetet te ju.') }}</span></h1>
          <p class="of-lead">{{ $tr('Këtu janë veturat që shitësit në Kore i kanë lirësuar së fundi. Për secilën shihni çmimin e vjetër, të riun dhe sa u ul.') }}</p>
        </div>
        <ul v-if="offers.length" class="of-stats" :aria-label="$tr('Ofertat me numra')">
          <li v-for="s in stats" :key="s.k">
            <strong class="num display">{{ $tr(s.v) }}</strong>
            <span>{{ $tr(s.k) }}</span>
          </li>
        </ul>
      </div>
    </section>

    <template v-if="feat">
      <section class="of-feat-wrap">
        <div class="of-feat">
          <NuxtLink :to="carUrl(feat)" class="of-feat-media" tabindex="-1" aria-hidden="true">
            <img v-if="feat.image" :key="feat.id" :src="photoAt(feat.image, 960, 600)" :srcset="photoSrcset(feat.image, [640, 960, 1280])" sizes="(max-width: 1100px) 92vw, 55vw" fetchpriority="high" alt="" referrerpolicy="no-referrer" width="960" height="600">
          </NuxtLink>
          <div class="of-feat-body">
            <span class="visually-hidden" aria-live="polite">{{ $tr('Oferta') }} {{ fi + 1 }} {{ $tr('nga') }} {{ byDrop.length }}: {{ name(feat) }}</span>
            <div class="of-feat-top">
              <span class="of-eyebrow">{{ $tr(fi === 0 ? 'Ulja më e madhe e çmimit' : 'Çmimi u ul në Kore') }}</span>
              <div class="of-nav">
                <span class="num of-count">{{ featLabel }}</span>
                <button type="button" class="of-arrow of-arrow--prev" :aria-label="$tr('Oferta e mëparshme')" :disabled="byDrop.length < 2" @click="step(-1)">
                  <AppIcon name="arrow" :size="16" />
                </button>
                <button type="button" class="of-arrow" :aria-label="$tr('Oferta tjetër')" :disabled="byDrop.length < 2" @click="step(1)">
                  <AppIcon name="arrow" :size="16" />
                </button>
              </div>
            </div>
            <div>
              <h2 class="display of-feat-name">{{ name(feat) }}</h2>
              <span class="muted of-feat-meta">{{ $tr([feat.trim, feat.firstReg || feat.modelYear, `${formatNum(feat.km)} km`, feat.fuel].filter(Boolean).join(' · ')) }}</span>
            </div>
            <!-- The price as a small slip, like the ticket on the home page: was, minus the cut, equals now -->
            <dl class="of-slip">
              <div class="of-slip-row">
                <dt>{{ $tr('Çmimi i mëparshëm') }}</dt>
                <dd><s class="num">{{ formatEur(was(feat)) }}</s></dd>
              </div>
              <div class="of-slip-row of-slip-cut">
                <dt>{{ $tr('Ulja në Kore') }} <span class="num of-slip-pct">−{{ pct(feat) }}%</span></dt>
                <dd class="num">−{{ formatEur(feat.priceDropEur) }}</dd>
              </div>
              <div class="of-slip-row of-slip-now">
                <dt>{{ $tr('Çmimi tani') }}<span class="of-slip-note">{{ priceNote }}</span></dt>
                <dd class="num display"><span aria-hidden="true">{{ formatEur(shown) }}</span><span class="visually-hidden">{{ formatEur(feat.priceEur) }}</span></dd>
              </div>
            </dl>
            <div class="of-feat-actions">
              <NuxtLink :to="carUrl(feat)" class="btn btn-ink btn-lg">{{ $tr('Shiko veturën') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
              <NuxtLink to="/#kontakt" class="btn btn-out btn-lg">{{ $tr('Pyet për këtë veturë') }}</NuxtLink>
            </div>
          </div>
        </div>
      </section>

      <section class="section of-list">
        <div class="of-list-head">
          <div class="of-list-title">
            <span class="kicker">{{ $tr('Të gjitha ofertat') }}</span>
            <h2 class="display h-lg">{{ $tr('Të gjitha uljet,') }}<br><span class="muted">{{ $tr('në një listë.') }}</span></h2>
          </div>
          <div class="of-seg" role="group" :aria-label="$tr('Rendit ofertat')">
            <button v-for="s in SORTS" :key="s.value" type="button" :aria-pressed="sort === s.value" @click="sort = s.value">{{ $tr(s.label) }}</button>
          </div>
        </div>
        <div class="of-grid">
          <CarCard v-for="c in list" :key="c.id" :car="c" />
        </div>
      </section>
    </template>

    <section v-else class="of-empty-wrap">
      <div class="of-empty card">
        <span class="of-empty-ico" aria-hidden="true"><AppIcon name="tag" :size="26" /></span>
        <h2 class="display of-empty-title">{{ $tr(error ? 'Ofertat nuk u ngarkuan tani.' : 'Sot nuk ka oferta të reja.') }}</h2>
        <p class="muted of-empty-text">
          {{ $tr(error
            ? 'Provoni përsëri pak më vonë. Ndërkohë mund t’i shihni të gjitha veturat në Kore.'
            : 'Kur një shitës në Kore e ul çmimin, vetura shfaqet këtu. Ndërkohë mund t’i shihni të gjitha veturat në Kore.') }}
        </p>
        <NuxtLink to="/vetura" class="btn btn-ink btn-lg">{{ $tr('Shiko veturat në Kore') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
      </div>
    </section>

    <section class="of-band-wrap">
      <div class="of-band">
        <h2 class="display h-lg of-band-title">{{ $tr('Ulja e radhës,') }}<br>{{ $tr('në telefonin tuaj.') }}</h2>
        <div class="of-band-body">
          <p class="of-band-text">{{ $tr('Kur një shitës e ul çmimin, ju shkruajmë në WhatsApp. Më së shumti dy mesazhe në muaj.') }}</p>
          <form class="of-tel" @submit.prevent="notified = true">
            <label for="of-phone" class="visually-hidden">{{ $tr('Numri i telefonit në WhatsApp') }}</label>
            <span class="of-tel-cc" aria-hidden="true">+383</span>
            <input id="of-phone" v-model="phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="44 123 456" aria-describedby="of-tel-note">
            <button type="submit" class="btn btn-ink">{{ $tr('Më njoftoni') }}</button>
          </form>
          <p id="of-tel-note" class="of-tel-note" role="status">
            <template v-if="notified">{{ $tr('Njoftimet në WhatsApp aktivizohen së shpejti. Numri juaj nuk u ruajt.') }}</template>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.of-hero-wrap { padding: 16px 16px 0; }
.of-hero {
  background: var(--ink); color: #fff; border-radius: var(--r-lg); padding: 56px 56px 0;
  display: flex; flex-direction: column; gap: 44px;
}
.of-hero-text { display: flex; flex-direction: column; align-items: flex-start; }
.of-hero:not(:has(.of-stats)) { padding-bottom: 56px; }
.of-h1 { font-size: clamp(40px, 6.4vw, 92px); color: #fff; margin-top: 18px; overflow-wrap: anywhere; }
.of-acc { color: var(--accent); }
.of-lead { margin: 20px 0 0; font-size: 18px; color: var(--on-dark); max-width: 520px; }
/* One slim line of numbers under a rule, no tiles */
.of-stats { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--ink-3); }
.of-stats li { padding: 22px 24px 26px; display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; min-width: 0; }
.of-stats li + li { border-left: 1px solid var(--ink-3); }
.of-stats li:first-child { padding-left: 0; }
.of-stats strong { font-size: clamp(26px, 2.8vw, 40px); color: #fff; }
.of-stats span { font-size: 14px; color: var(--muted-dark); }

.of-feat-wrap { padding: 12px 16px 0; }
.of-feat { background: var(--surface); border-radius: var(--r-lg); padding: 12px; display: grid; grid-template-columns: 1.2fr 1fr; gap: 12px; }
.of-feat-media { position: relative; display: block; border-radius: var(--r-md); overflow: hidden; min-height: 520px; background: var(--bg); }
.of-feat-media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform .6s cubic-bezier(.2, .7, .2, 1); }
.of-feat-media:hover img { transform: scale(1.03); }
.of-feat-body { padding: 28px 32px 24px; display: flex; flex-direction: column; gap: 26px; min-width: 0; }
.of-feat-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.of-eyebrow { font-size: 14px; color: var(--accent-text); font-weight: 600; }
.of-nav { display: flex; gap: 6px; align-items: center; }
.of-count { font-size: 14px; color: var(--muted); margin-right: 8px; }
.of-arrow {
  width: 44px; height: 44px; border-radius: var(--r-pill); border: 1px solid var(--line); background: transparent; color: var(--ink); cursor: pointer;
  display: flex; align-items: center; justify-content: center; transition: background .15s, border-color .15s, color .15s;
}
.of-arrow:hover:not(:disabled) { background: var(--ink); border-color: var(--ink); color: #fff; }
.of-arrow:disabled { cursor: not-allowed; opacity: .5; }
.of-arrow--prev svg { transform: scaleX(-1); }
.of-feat-name { font-size: clamp(30px, 3.6vw, 52px); overflow-wrap: anywhere; }
.of-feat-meta { display: block; margin-top: 6px; font-size: 16px; overflow-wrap: anywhere; }
.of-slip { margin: auto 0 0; border-radius: var(--r-md); background: var(--surface-2); padding: 6px 22px; position: relative; }
.of-slip-row { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 14px 0; }
.of-slip dt { font-size: 14px; color: var(--muted); display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.of-slip dd { margin: 0; font-size: 18px; font-weight: 600; white-space: nowrap; }
.of-slip s { color: var(--muted); font-weight: 500; }
.of-slip-cut dd { color: var(--accent-text); }
.of-slip-pct { height: 24px; padding: 0 9px; border-radius: var(--r-pill); background: var(--accent-strong); color: #fff; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; }
/* The tear line of a ticket: dashes, and a notch bitten out of each side */
.of-slip-now { position: relative; border-top: 2px dashed var(--line); align-items: center; padding: 18px 0 16px; }
.of-slip-now::before, .of-slip-now::after { content: ''; position: absolute; top: -11px; width: 20px; height: 20px; border-radius: var(--r-pill); background: var(--surface); }
.of-slip-now::before { left: -32px; }
.of-slip-now::after { right: -32px; }
.of-slip-now dt { flex-direction: column; align-items: flex-start; gap: 2px; color: var(--ink); font-weight: 600; }
.of-slip-note { font-size: 12px; font-weight: 400; color: var(--muted); }
.of-slip-now dd { font-size: clamp(34px, 4vw, 60px); line-height: 1; font-variant-numeric: tabular-nums; }
.of-feat-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.of-feat-actions .btn { padding: 0 16px; }

.of-list-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px; margin-bottom: 32px; }
.of-list-title { display: flex; flex-direction: column; gap: 16px; }
.of-seg { display: flex; padding: 5px; border-radius: var(--r-pill); background: var(--surface); max-width: 100%; overflow-x: auto; scrollbar-width: none; }
.of-seg button {
  flex: 0 0 auto; height: 44px; padding: 0 20px; border-radius: var(--r-pill); border: 0; cursor: pointer;
  font-size: 14px; font-weight: 600; background: transparent; color: var(--ink); white-space: nowrap; transition: background .15s, color .15s;
}
.of-seg button[aria-pressed='true'] { background: var(--ink); color: #fff; }
.of-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }

.of-empty-wrap { padding: 12px 16px 0; }
.of-empty { padding: 64px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 18px; }
.of-empty-ico { width: 64px; height: 64px; border-radius: 12px; background: var(--bg); display: flex; align-items: center; justify-content: center; }
.of-empty-title { font-size: 36px; overflow-wrap: anywhere; }
.of-empty-text { margin: 0; max-width: 520px; font-size: 16px; }

/* WhatsApp band */
.of-band-wrap { padding: var(--sec-y) var(--pad-edge) 0; }
.of-band {
  background: var(--accent-strong); color: #fff; border-radius: var(--r-lg); padding: 56px;
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 64px; align-items: center;
}
.of-band-title { color: #fff; }
.of-band-body { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
/* White body text on --accent is about 3:1; ink keeps the paragraph at 4.5:1 or more. */
/* White on the brand orange is 3.1:1, enough only for large text: 19px bold counts as large (WCAG). */
.of-band-text { margin: 0; font-size: 19px; font-weight: 600; line-height: 1.4; color: #fff; max-width: 460px; }
.of-tel { display: flex; height: 64px; border-radius: var(--r-pill); background: #fff; padding: 6px; max-width: 520px; }
.of-tel-cc { display: flex; align-items: center; padding: 0 6px 0 18px; font-size: 17px; color: var(--muted); }
.of-tel input {
  flex: 1; min-width: 0; border: 0; background: transparent; padding: 0 8px; font-size: 17px; font-weight: 600; color: var(--ink);
}
.of-tel input::placeholder { color: var(--muted); font-weight: 500; }
.of-tel input:focus-visible { outline: none; }
.of-tel:focus-within { outline: 2px solid var(--ink); outline-offset: 2px; }
.of-tel .btn { height: auto; padding: 0 26px; font-size: 15px; }
.of-tel-note { margin: 0; min-height: 1.5em; font-size: 15px; font-weight: 600; color: var(--ink); }

@media (max-width: 1100px) {
  .of-feat { grid-template-columns: minmax(0, 1fr); }
  .of-feat-media { min-height: 0; aspect-ratio: 16 / 10; }
  .of-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .of-band { grid-template-columns: minmax(0, 1fr); gap: 40px; padding: 40px; }
}
@media (max-width: 680px) {
  .of-hero-wrap, .of-feat-wrap, .of-empty-wrap { padding-left: var(--pad-x); padding-right: var(--pad-x); }
  .of-hero { padding: 36px 22px 0; gap: 28px; }
  .of-hero:not(:has(.of-stats)) { padding-bottom: 36px; }
  .of-lead { font-size: 16px; }
  .of-stats { grid-template-columns: minmax(0, 1fr); }
  .of-stats li { padding: 14px 0; justify-content: space-between; }
  .of-stats li + li { border-left: 0; border-top: 1px solid var(--ink-3); }
  .of-feat-body { padding: 18px 12px 12px; gap: 20px; }
  .of-slip { padding: 4px 16px; }
  .of-slip-now { flex-wrap: wrap; }
  .of-slip-now::before { left: -26px; }
  .of-slip-now::after { right: -26px; }
  .of-feat-actions { grid-template-columns: minmax(0, 1fr); }
  .of-list-head { margin-bottom: 20px; }
  .of-grid { grid-template-columns: minmax(0, 1fr); }
  .of-empty { padding: 40px 22px; }
  .of-empty-title { font-size: 26px; }
  .of-band-wrap { padding: 40px var(--pad-x) 0; }
  .of-band { padding: 24px; }
  .of-tel { flex-wrap: wrap; height: auto; border-radius: 12px; gap: 6px; }
  .of-tel input { flex: 1 1 150px; height: 48px; }
  .of-tel .btn { flex: 1 1 100%; height: 50px; }
}
@media (prefers-reduced-motion: reduce) {
  .of-feat-media img { transition: none; }
  .of-feat-media:hover img { transform: none; }
}
</style>
