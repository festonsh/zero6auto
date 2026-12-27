<script setup lang="ts">
import type { CarDetail } from '#shared/utils/car'

/**
 * Saved cars and the saved search. Both live in this browser's localStorage, so the
 * lists render on the client only. Each saved car is loaded from the cached
 * /api/car/:id route (one call per car); a sold car answers 404 SOLD_OR_REMOVED.
 */
useSeoMeta({
  title: 'Të ruajturat · zero6auto',
  description: 'Veturat dhe kërkimet që keni ruajtur në këtë pajisje, me çmimin e sotëm nga Koreja.',
  robots: 'noindex',
})

type Entry =
  | { state: 'loading' }
  | { state: 'ok'; car: CarDetail }
  | { state: 'sold' }
  | { state: 'error' }

const fav = useFavourites()
const breakdown = PRICING.showBreakdown
const entries = reactive(new Map<string, Entry>())

/**
 * Loads one saved car into `entries`.
 * @param id Encar car id from the favourites list.
 */
async function load(id: string): Promise<void> {
  entries.set(id, { state: 'loading' })
  try {
    const car = await $fetch<CarDetail>(`/api/car/${encodeURIComponent(id)}`)
    entries.set(id, { state: 'ok', car })
  } catch (err: any) {
    const status = err?.statusCode ?? err?.status ?? err?.response?.status
    entries.set(id, { state: status === 404 ? 'sold' : 'error' })
  }
}

onMounted(() => {
  // Only ids that are not loaded yet, so removing a car never refetches the others.
  watch(fav.ids, (ids) => {
    for (const id of ids) if (!entries.has(id)) void load(id)
  }, { immediate: true })
})

const items = computed(() => fav.ids.value.map((id) => ({ id, entry: entries.get(id) ?? ({ state: 'loading' } as Entry) })))
const loaded = computed(() => items.value.flatMap((i) => (i.entry.state === 'ok' ? [i.entry.car] : [])))

/** Make + model, the car's display name everywhere on the site. */
const nameOf = (c: CarDetail) => `${c.make} ${c.model}`.trim()

/** The design's photo tag: a real price drop first, else the first Encar badge. */
function tagOf(c: CarDetail): { text: string; hot: boolean } | null {
  if (c.priceDropEur) return { text: `Çmimi u ul ${formatEur(c.priceDropEur)}`, hot: true }
  return c.badges[0] ? { text: c.badges[0], hot: false } : null
}

/** Up to three equipment chips, standout options first. */
function featsOf(c: CarDetail): string[] {
  const sorted = [...c.options].sort((a, b) => Number(!!b.icon) - Number(!!a.icon))
  return [...new Set(sorted.map((o) => o.label))].slice(0, 3)
}

// Removing a car takes its card (and the focused heart) away, so focus moves to the heading.
const heading = ref<HTMLElement | null>(null)
/**
 * Removes a car from the saved list and keeps keyboard focus on the page.
 * @param id Encar car id.
 */
function remove(id: string): void {
  fav.toggle(id)
  nextTick(() => heading.value?.focus())
}

// Compare table (design: "Krahaso të ruajturat"). Only cars that loaded.
const comparing = ref(false)
watch(() => loaded.value.length, (n) => { if (n < 2) comparing.value = false })
const compareRows = computed(() => {
  const cars = loaded.value
  const rows: { k: string; v: string[] }[] = [
    { k: 'Çmimi', v: cars.map((c) => formatEur(c.priceEur)) },
  ]
  if (breakdown) rows.push({ k: 'Me çelësa në dorë (përafërsisht)', v: cars.map((c) => `≈ ${formatEur(c.priceEur + (c.own ? 0 : PRICING.transportEur) + c.duty.total)}`) })
  rows.push(
    { k: 'Viti', v: cars.map((c) => c.firstReg || c.modelYear || '–') },
    { k: 'Kilometrat', v: cars.map((c) => `${formatNum(c.km)} km`) },
    { k: 'Karburanti', v: cars.map((c) => c.fuel) },
    { k: 'Marshi', v: cars.map((c) => c.transmission) },
    { k: 'Fuqia', v: cars.map((c) => (c.powerHp ? `${c.powerHp} hp` : '–')) },
  )
  return rows
})

// Saved search: one URL path written by "Ruaj kërkimin" on /vetura.
const SAVED_KEY = 'zero6auto:saved-search'
interface SavedSearch { to: string; title: string; chips: string[] }
const savedSearch = ref<SavedSearch | null>(null)

/**
 * Turns the stored path into a card. Only /vetura paths are accepted, and the link is
 * rebuilt from the parsed filters, so a tampered value cannot point elsewhere.
 * @param raw Stored value, e.g. "/vetura?marka=BMW&karburanti=diesel".
 * @returns The card data, or null when nothing usable is stored.
 */
function describeSearch(raw: string | null): SavedSearch | null {
  if (!raw) return null
  let url: URL
  try { url = new URL(raw, 'http://local.invalid') } catch { return null }
  if (url.origin !== 'http://local.invalid' || url.pathname !== '/vetura') return null
  const q: Record<string, string> = {}
  url.searchParams.forEach((v, k) => { q[k] = v })
  const f = parseFilters(q)
  const query = filtersToQuery({ ...f, page: 1 })
  const qs = new URLSearchParams(query).toString()
  const label = <T extends { value: string; label: string }>(list: readonly T[], v: string | null) => selections(v).map(value => list.find(x => x.value === value)?.label).join(', ')
  const chips = [
    label(BODIES, f.body), label(FUELS, f.fuel), label(TRANSMISSIONS, f.transmission), label(COLORS, f.color),
    f.yearFrom !== null ? `nga ${f.yearFrom}` : null,
    f.yearTo !== null ? `deri ${f.yearTo}` : null,
    f.priceFrom !== null ? `nga ${formatEur(f.priceFrom)}` : null,
    f.priceTo !== null ? `deri ${formatEur(f.priceTo)}` : null,
    f.kmFrom !== null ? `nga ${formatNum(f.kmFrom)} km` : null,
    f.kmTo !== null ? `deri ${formatNum(f.kmTo)} km` : null,
    f.sort !== 'newest' ? label(SORTS, f.sort) : null,
  ].filter((x): x is string => !!x)
  return {
    to: qs ? `/vetura?${qs}` : '/vetura',
    title: f.make ? [f.make, f.model].filter(Boolean).join(' ').replaceAll('|', ', ') : 'Të gjitha markat',
    chips: chips.length || f.make ? chips : ['Pa filtra'], // the make is already the title
  }
}

onMounted(() => {
  let raw: string | null = null
  try { raw = window.localStorage.getItem(SAVED_KEY) } catch { /* storage blocked */ }
  savedSearch.value = describeSearch(raw)
})

/** Deletes the saved search from this device. */
function removeSearch(): void {
  savedSearch.value = null
  try { window.localStorage.removeItem(SAVED_KEY) } catch { /* storage blocked */ }
}
</script>

<template>
  <div>
    <nav class="crumbs" :aria-label="$tr('Vendndodhja')">
      <NuxtLink to="/" class="link">{{ $tr('Ballina') }}</NuxtLink><span aria-hidden="true">/</span>
      <span aria-current="page">{{ $tr('Të ruajturat') }}</span>
    </nav>

    <section class="fv-hero">
      <div class="pg-title">
        <span class="kicker">{{ $tr('Të ruajturat') }}</span>
        <h1 class="display fv-h1">{{ $tr('Lista juaj,') }}<br><span class="muted">{{ $tr('me çmimet e sotme.') }}</span></h1>
      </div>
      <p class="muted fv-lead">
        {{ $tr('Veturat që i shënuat me zemër dhe kërkimet që i ruajtët. Mbahen vetëm në këtë pajisje, pa llogari.') }}
      </p>
    </section>

    <!-- Saved cars -->
    <section class="fv-sec" aria-labelledby="fv-cars-h">
      <ClientOnly>
        <div class="fv-head">
          <h2 id="fv-cars-h" ref="heading" tabindex="-1" class="display fv-h2">
            {{ $tr('Veturat e ruajtura') }} <span class="num muted">{{ fav.count.value }}</span>
          </h2>
          <button
            v-if="loaded.length >= 2" type="button" class="btn btn-out fv-cmp-btn" :class="{ on: comparing }"
            :aria-expanded="comparing" aria-controls="fv-compare" @click="comparing = !comparing"
          >
            {{ $tr(comparing ? 'Mbyll krahasimin' : 'Krahaso të ruajturat') }}
          </button>
        </div>

        <Transition name="open">
          <div
            v-if="comparing" id="fv-compare" class="card fv-cmp" tabindex="0" role="region"
            :aria-label="$tr('Krahasimi i veturave të ruajtura')"
          >
            <table :style="{ minWidth: `${140 + loaded.length * 170}px` }">
              <thead>
                <tr>
                  <th scope="col">{{ $tr('Vetura') }}</th>
                  <th v-for="c in loaded" :key="c.id" scope="col">
                    <NuxtLink :to="`/vetura/${c.id}`" class="link">{{ nameOf(c) }}</NuxtLink>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in compareRows" :key="r.k">
                  <th scope="row">{{ $tr(r.k) }}</th>
                  <td v-for="(v, i) in r.v" :key="i" class="num">{{ $tr(v) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Transition>

        <ul v-if="items.length" class="fv-grid">
          <li v-for="{ id, entry } in items" :key="id">
            <!-- Loading -->
            <div v-if="entry.state === 'loading'" class="card fv-card fv-skel" aria-busy="true">
              <span class="visually-hidden">{{ $tr('Duke u ngarkuar…') }}</span>
              <span class="fv-skel-img" /><span class="fv-skel-line" /><span class="fv-skel-line short" />
            </div>

            <!-- Sold, removed or failed -->
            <div v-else-if="entry.state !== 'ok'" class="card fv-card fv-gone">
              <span class="fv-gone-ico" aria-hidden="true"><AppIcon name="tag" :size="22" /></span>
              <strong class="display fv-gone-t">{{ $tr(entry.state === 'sold' ? 'U shit' : 'Nuk u ngarkua') }}</strong>
              <span class="muted">
                {{ $tr(entry.state === 'sold'
                  ? 'Kjo veturë është shitur ose është hequr nga lista në Kore.'
                  : 'Të dhënat e kësaj veture nuk u morën. Provoni përsëri pak më vonë.') }}
              </span>
              <span class="muted num fv-id">{{ $tr('Kodi') }} {{ id }}</span>
              <div class="fv-gone-actions">
                <button v-if="entry.state === 'error'" type="button" class="btn btn-soft" @click="load(id)">{{ $tr('Provo përsëri') }}</button>
                <button type="button" class="btn btn-ink" @click="remove(id)">{{ $tr('Hiq nga lista') }}</button>
              </div>
            </div>

            <!-- Car -->
            <article v-else class="card fv-card">
              <NuxtLink :to="`/vetura/${id}`" class="fv-media" tabindex="-1" aria-hidden="true">
                <img v-if="entry.car.image" :src="photoAt(entry.car.image, 640, 400)" alt="" decoding="async" referrerpolicy="no-referrer" loading="lazy" width="640" height="400">
                <span v-if="tagOf(entry.car)" class="fv-tag" :class="{ hot: tagOf(entry.car)?.hot }">{{ $tr(tagOf(entry.car)?.text) }}</span>
              </NuxtLink>
              <button
                type="button" class="fv-heart" aria-pressed="true" :aria-label="$tr(`Ruaj ${nameOf(entry.car)}`)"
                @click="remove(id)"
              >
                <AppIcon name="heart" />
              </button>
              <div class="fv-body">
                <div>
                  <NuxtLink :to="`/vetura/${id}`" class="display fv-name">{{ nameOf(entry.car) }}</NuxtLink>
                  <span class="muted fv-trim">{{ entry.car.trim }}</span>
                </div>
                <ul class="fv-facts">
                  <li><AppIcon name="road" :size="16" /><span class="num">{{ formatNum(entry.car.km) }} km</span></li>
                  <li><AppIcon name="calendar" :size="16" /><span class="num">{{ $tr(entry.car.firstReg || entry.car.modelYear) }}</span></li>
                  <li><AppIcon name="gear" :size="16" />{{ entry.car.transmission }}</li>
                  <li><AppIcon name="fuel" :size="16" />{{ $tr(entry.car.fuel) }}</li>
                </ul>
                <ul v-if="featsOf(entry.car).length" class="fv-feats" :aria-label="$tr('Pajisje')">
                  <li v-for="f in featsOf(entry.car)" :key="f" class="chip">{{ $tr(f) }}</li>
                </ul>
                <div class="fv-price">
                  <div class="fv-price-top">
                    <span class="muted fv-region">{{ $tr(entry.car.region ? `Në shitje në ${entry.car.region}` : 'Në shitje në Kore') }}</span>
                    <strong class="num display fv-amount">{{ formatEur(entry.car.priceEur) }}</strong>
                  </div>
                  <div v-if="breakdown" class="fv-rows">
                    <span><span>{{ $tr('+ Transporti deri në Kosovë') }}</span><span class="num">{{ formatEur(PRICING.transportEur) }}</span></span>
                    <span><span>{{ $tr('+ Dogana (përafërsisht)') }}</span><span class="num">≈ {{ formatEur(entry.car.duty.total) }}</span></span>
                  </div>
                  <span v-else class="muted fv-note">{{ $tr('Pa transport dhe doganë') }}</span>
                </div>
                <NuxtLink :to="`/vetura/${id}`" class="btn btn-ink">{{ $tr('Shiko veturën') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
              </div>
            </article>
          </li>
        </ul>

        <div v-else class="card fv-empty">
          <span class="fv-empty-ico" aria-hidden="true"><AppIcon name="heart" :size="24" /></span>
          <strong class="display fv-empty-t">{{ $tr('Ende asnjë veturë e preferuar') }}</strong>
          <span class="muted">{{ $tr('Shtypni zemrën te një veturë për ta ruajtur këtu. Ruhen në këtë pajisje.') }}</span>
          <NuxtLink to="/vetura" class="btn btn-ink fv-empty-btn">{{ $tr('Kërko vetura') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
        </div>

        <template #fallback>
          <div class="fv-head"><h2 class="display fv-h2">{{ $tr('Veturat e ruajtura') }}</h2></div>
          <div class="fv-grid" aria-hidden="true">
            <div class="card fv-card fv-skel"><span class="fv-skel-img" /><span class="fv-skel-line" /><span class="fv-skel-line short" /></div>
          </div>
        </template>
      </ClientOnly>
    </section>

    <!-- Saved search -->
    <section class="fv-sec fv-sec--last" aria-labelledby="fv-search-h">
      <div class="fv-head">
        <h2 id="fv-search-h" class="display fv-h2">
          {{ $tr('Kërkimet e ruajtura') }} <ClientOnly><span class="num muted">{{ $tr(savedSearch ? 1 : 0) }}</span></ClientOnly>
        </h2>
        <NuxtLink to="/vetura" class="link">{{ $tr('Fillo një kërkim') }} <AppIcon name="arrow" /></NuxtLink>
      </div>
      <ClientOnly>
        <div v-if="savedSearch" class="card fv-search">
          <span class="fv-search-main">
            <strong class="fv-search-t">{{ $tr(savedSearch.title) }}</strong>
            <span class="fv-search-chips">
              <span v-for="c in savedSearch.chips" :key="c" class="chip">{{ $tr(c) }}</span>
            </span>
          </span>
          <span class="fv-notif">
            <button type="button" class="fv-switch" aria-pressed="false" disabled aria-describedby="fv-notif-soon">
              <span class="fv-track" aria-hidden="true"><span class="fv-knob" /></span>{{ $tr('Njoftimet') }}
            </button>
            <span id="fv-notif-soon" class="muted fv-soon">{{ $tr('së shpejti') }}</span>
          </span>
          <button type="button" class="btn btn-soft" @click="removeSearch">{{ $tr('Hiq') }}</button>
          <NuxtLink :to="savedSearch.to" class="btn btn-ink fv-open">{{ $tr('Hap') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
        </div>
        <div v-else class="card fv-empty fv-empty--sm">
          <span class="fv-empty-ico" aria-hidden="true"><AppIcon name="search" :size="22" /></span>
          <strong class="display fv-empty-t fv-empty-t--sm">{{ $tr('Ende asnjë kërkim i ruajtur') }}</strong>
          <span class="muted">{{ $tr('Te faqja e veturave, shtypni “Ruaj kërkimin” dhe e gjeni këtu.') }}</span>
          <NuxtLink to="/vetura" class="btn btn-ink fv-empty-btn">{{ $tr('Fillo një kërkim') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
        </div>
      </ClientOnly>
    </section>
  </div>
</template>

<style scoped>
.crumbs { padding: 28px var(--pad-x) 0; display: flex; gap: 8px; align-items: center; font-size: 14px; color: var(--muted); flex-wrap: wrap; }
.crumbs .link { font-weight: 400; }
.crumbs [aria-current] { color: var(--ink); }

.fv-hero {
  padding: 24px var(--pad-x) 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 40px; align-items: end;
}
.fv-h1 { font-size: clamp(36px, 5.6vw, 80px); }
.fv-lead { margin: 0 0 12px; max-width: 400px; }

.fv-sec { padding: 40px var(--pad-x) 0; }
.fv-sec--last { padding: 96px var(--pad-x) 0; }
.fv-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px 16px; margin-bottom: 16px; }
.fv-h2 { font-size: 32px; }
.fv-h2:focus { outline: none; }
.fv-h2:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
.fv-cmp-btn { height: 44px; padding: 0 18px; }
.fv-cmp-btn.on { background: var(--ink); color: #fff; }

/* Compare table: scrolls sideways inside its own box on narrow screens */
.fv-cmp { padding: 28px; margin-bottom: 12px; overflow-x: auto; }
.fv-cmp table { width: 100%; border-collapse: collapse; font-size: 15px; table-layout: fixed; }
.fv-cmp th, .fv-cmp td { padding: 14px 12px 14px 0; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.fv-cmp thead th { font-weight: 600; }
.fv-cmp thead th:first-child, .fv-cmp tbody th { color: var(--muted); font-weight: 400; width: 140px; }
.fv-cmp td { font-weight: 600; }
.fv-cmp tr:last-child > * { border-bottom: 0; }

.fv-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.fv-grid > li { display: flex; min-width: 0; }
.fv-card { position: relative; padding: 10px; display: flex; flex-direction: column; width: 100%; min-width: 0; transition: box-shadow .2s ease; }
/* Same hover as the car cards on the home page */
.fv-card:hover { box-shadow: 0 0 0 1.5px var(--ink); }

.fv-media { position: relative; display: block; aspect-ratio: 16 / 10; border-radius: 12px; overflow: hidden; background: var(--bg); }
.fv-media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.fv-tag {
  position: absolute; left: 12px; top: 12px; height: 28px; padding: 0 12px; border-radius: var(--r-pill);
  background: #fff; display: inline-flex; align-items: center; font-size: 12px; font-weight: 600;
}
.fv-tag.hot { background: var(--accent-strong); color: #fff; }
.fv-heart {
  position: absolute; right: 22px; top: 22px; width: 44px; height: 44px; border-radius: var(--r-pill); border: 0;
  background: var(--accent); color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer;
  transition: background .15s;
}
.fv-heart:hover { background: var(--accent-hover); }
.fv-body { padding: 18px 12px 10px; display: flex; flex-direction: column; gap: 14px; flex: 1; }
.fv-name { font-size: 26px; display: block; overflow-wrap: anywhere; transition: color .15s; }
.fv-trim { font-size: 14px; overflow-wrap: anywhere; }
.fv-facts { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; font-size: 14px; }
.fv-facts li { display: flex; align-items: center; gap: 8px; min-width: 0; overflow-wrap: anywhere; }
.fv-facts svg { color: var(--muted); }
.fv-feats { list-style: none; margin: 0 0 auto; padding: 0; display: flex; flex-wrap: wrap; gap: 4px; }
.fv-feats .chip { height: auto; min-height: 26px; padding: 4px 10px; line-height: 1.3; }
.fv-price { margin-top: auto; border-radius: var(--r-sm); background: var(--surface-2); padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.fv-price-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; flex-wrap: wrap; }
.fv-region { font-size: 13px; }
.fv-amount { font-size: 34px; }
.fv-note { font-size: 13px; border-top: 1px solid var(--line); padding-top: 10px; }
.fv-rows { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--muted); border-top: 1px solid var(--line); padding-top: 10px; }
.fv-rows > span { display: flex; justify-content: space-between; gap: 8px; }
.fv-rows .ok { color: var(--ok); font-weight: 600; }

/* Sold / failed card */
.fv-gone { padding: 32px 28px; gap: 10px; justify-content: center; min-height: 360px; }
.fv-gone-ico { width: 56px; height: 56px; border-radius: var(--r-pill); background: var(--bg); display: flex; align-items: center; justify-content: center; margin-bottom: 6px; }
.fv-gone-t { font-size: 32px; }
.fv-id { font-size: 13px; }
.fv-gone-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }

/* Loading card */
.fv-skel { gap: 14px; min-height: 360px; }
.fv-skel-img { display: block; aspect-ratio: 16 / 10; border-radius: 12px; background: var(--bg); }
.fv-skel-line { display: block; height: 18px; margin: 0 12px; border-radius: var(--r-pill); background: var(--bg); }
.fv-skel-line.short { width: 45%; }

.fv-empty { padding: 72px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
.fv-empty--sm { padding: 48px; }
.fv-empty-ico { width: 64px; height: 64px; border-radius: var(--r-pill); background: var(--bg); display: flex; align-items: center; justify-content: center; }
.fv-empty-t { font-size: 36px; }
.fv-empty-t--sm { font-size: 28px; }
.fv-empty-btn { margin-top: 8px; height: 52px; padding: 0 24px; font-size: 15px; }

/* Saved search row */
.fv-search {
  border-radius: 12px; padding: 20px 24px; display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto auto;
  gap: 32px; align-items: center;
}
.fv-search-main { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.fv-search-t { font-size: 18px; font-weight: 600; overflow-wrap: anywhere; }
.fv-search-chips { display: flex; gap: 4px; flex-wrap: wrap; }
.fv-notif { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.fv-switch {
  display: flex; align-items: center; gap: 10px; border: 0; background: transparent; padding: 0; font-size: 14px; color: var(--muted);
}
.fv-switch:disabled { cursor: not-allowed; }
.fv-track { width: 44px; height: 26px; border-radius: var(--r-pill); position: relative; flex-shrink: 0; background: var(--line); }
.fv-knob { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: var(--r-pill); background: #fff; }
.fv-soon { font-size: 13px; height: 24px; padding: 0 10px; border-radius: var(--r-pill); background: var(--bg); display: inline-flex; align-items: center; }
.fv-search .btn { height: 46px; padding: 0 20px; }

@media (max-width: 1100px) {
  .fv-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fv-search { grid-template-columns: minmax(0, 1fr) auto; gap: 20px 24px; }
  .fv-notif { grid-column: 1 / -1; grid-row: 2; }
  .fv-search > .btn-soft { grid-row: 3; justify-self: start; }
  .fv-open { grid-row: 3; }
}
@media (max-width: 680px) {
  .crumbs { padding-left: var(--pad-x); }
  .fv-hero { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .fv-lead { margin: 0; }
  .fv-sec--last { padding: 40px var(--pad-x) 0; }
  .fv-h2 { font-size: 24px; }
  .fv-grid { grid-template-columns: minmax(0, 1fr); }
  .fv-name { font-size: 20px; }
  .fv-amount { font-size: 24px; }
  .fv-cmp { padding: 22px; }
  .fv-empty { padding: 28px 20px; }
  .fv-empty-t { font-size: 26px; }
  .fv-empty-t--sm { font-size: 22px; }
  .fv-search { padding: 20px; gap: 16px; }
  .fv-gone-t { font-size: 24px; }
}
</style>
