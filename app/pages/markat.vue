<script setup lang="ts">
/**
 * Every make the search supports (MAKES), grouped by country of origin. Per-make counts
 * and "from" prices would need one API call per make, which the daily quota forbids,
 * so only the overall total is shown (one cached call, shared with the home page).
 */
useSeoMeta({
  title: 'Markat e veturave · zero6auto',
  description: `Të gjitha markat që kemi nga Koreja: ${MAKES.length} marka, nga Hyundai e Kia te BMW dhe Mercedes-Benz.`,
})

const { data: total } = await useFetch('/api/cars', { transform: (r) => r.total })

const ORIGIN: Record<(typeof MAKES)[number], string> = {
  Hyundai: 'Kore', Kia: 'Kore', Genesis: 'Kore', 'KG Mobility': 'Kore', 'Renault Korea': 'Kore',
  BYD: 'Kinë', Lincoln: 'SHBA', Subaru: 'Japoni', Chrysler: 'SHBA',
  Chevrolet: 'SHBA', Tesla: 'SHBA',
  BMW: 'Gjermani', 'Mercedes-Benz': 'Gjermani', Audi: 'Gjermani', Volkswagen: 'Gjermani', Porsche: 'Gjermani',
  Volvo: 'Suedi', 'Land Rover': 'Britani', Lexus: 'Japoni', Toyota: 'Japoni',
  MINI: 'Britani', Jeep: 'SHBA', Ford: 'SHBA', Honda: 'Japoni', Nissan: 'Japoni', Peugeot: 'Francë',
}
const MAIN = ['Kore', 'Gjermani', 'SHBA', 'Japoni', 'Britani']
const OTHER = 'Të tjera'
const ALL = 'Të gjitha'

const brands = MAKES.map((name) => ({
  name,
  origin: ORIGIN[name],
  mono: name.split(/[ -]/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
}))
type Brand = (typeof brands)[number]

/** Origin filter: one of the design's pills, or "Të tjera" for every other country. */
const origin = ref(ALL)
const matchesOrigin = (b: Brand, o: string) => o === ALL || (o === OTHER ? !MAIN.includes(b.origin) : b.origin === o)
const origins = [ALL, ...MAIN, OTHER].map((l) => ({ l, n: brands.filter((b) => matchesOrigin(b, l)).length }))

const query = ref('')
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\s-]+/g, '')
const filtered = computed(() => {
  const q = norm(query.value)
  return brands.filter((b) => matchesOrigin(b, origin.value) && (!q || norm(b.name).includes(q)))
})
/** The three big tiles appear only for the unfiltered list, as in the design. */
const showTop = computed(() => origin.value === ALL && !norm(query.value))
const top = computed(() => (showTop.value ? filtered.value.slice(0, 3) : []))
const rest = computed(() => {
  const list = showTop.value ? filtered.value.slice(3) : filtered.value
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'sq'))
})
const toMake = (name: string) => ({ path: '/vetura', query: { marka: name } })
</script>

<template>
  <div>
    <nav class="crumbs" :aria-label="$tr('Vendndodhja')">
      <NuxtLink to="/" class="link">{{ $tr('Ballina') }}</NuxtLink><span aria-hidden="true">/</span>
      <NuxtLink to="/vetura" class="link">{{ $tr('Vetura') }}</NuxtLink><span aria-hidden="true">/</span>
      <span aria-current="page">{{ $tr('Markat') }}</span>
    </nav>

    <section class="br-hero">
      <div>
        <span class="kicker">{{ $tr('Markat') }}</span>
        <h1 class="display br-h1">{{ $tr('Markat e veturave') }}</h1>
        <p class="muted br-lead">
          {{ $tr('Të gjitha markat që kemi nga Koreja:') }}
          <span class="num">{{ brands.length }} {{ $tr('marka') }}<template v-if="total">, {{ formatNum(total) }} {{ $tr('vetura') }}</template></span>{{ $tr('. Zgjidhni një markë për të parë veturat e saj.') }}
        </p>
      </div>
      <label class="br-search">
        <AppIcon name="search" :size="20" />
        <span class="visually-hidden">{{ $tr('Kërko markën') }}</span>
        <input v-model="query" type="search" :placeholder="$tr('Kërko markën …')" autocomplete="off">
      </label>
    </section>

    <section class="br-sec">
      <div class="br-pills" role="group" :aria-label="$tr('Vendi i origjinës')">
        <button
          v-for="o in origins" :key="o.l" type="button" class="pill br-pill" :aria-pressed="origin === o.l"
          @click="origin = o.l"
        >
          {{ $tr(o.l) }}<span class="num br-pill-n">{{ o.n }}</span>
        </button>
      </div>
    </section>

    <section v-if="top.length" class="br-sec br-sec--top" :aria-label="$tr('Markat kryesore')">
      <ul class="br-top">
        <li v-for="b in top" :key="b.name">
          <NuxtLink :to="toMake(b.name)" class="card br-tile">
            <span class="br-tile-row">
              <span class="br-mono br-mono--lg"><BrandLogo :name="b.name" :size="72" /></span>
            </span>
            <span class="br-tile-row br-tile-row--end">
              <span class="br-tile-txt">
                <strong class="display br-tile-name">{{ b.name }}</strong>
                <span class="muted">{{ $tr('Shiko veturat') }}</span>
              </span>
              <span class="br-go" aria-hidden="true"><AppIcon name="arrow" /></span>
            </span>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <section class="br-sec br-sec--list" aria-labelledby="br-az">
      <h2 id="br-az" class="br-az">{{ $tr(showTop ? 'Markat e tjera A–Z' : 'Markat A–Z') }}</h2>
      <ul v-if="rest.length" class="br-grid">
        <li v-for="b in rest" :key="b.name">
          <NuxtLink :to="toMake(b.name)" class="br-item">
            <span class="br-mono"><BrandLogo :name="b.name" :size="36" /></span>
            <span class="br-item-txt">
              <strong>{{ b.name }}</strong>
            </span>
          </NuxtLink>
        </li>
      </ul>
      <p v-else class="card br-empty muted" role="status">
        {{ $tr(query.trim() ? 'Asnjë markë me këtë emër.' : 'Asnjë markë tjetër nga ky vend.') }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.crumbs { padding: 28px var(--pad-x) 0; display: flex; gap: 8px; align-items: center; font-size: 14px; color: var(--muted); flex-wrap: wrap; }
.crumbs .link { font-weight: 400; }
.crumbs [aria-current] { color: var(--ink); }

.br-hero { padding: 24px var(--pad-x) 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 40px; align-items: end; }
.br-h1 { font-size: clamp(40px, 6.4vw, 92px); }
.br-lead { margin: 18px 0 0; font-size: 18px; max-width: 560px; }
.br-search {
  height: 60px; width: 380px; max-width: 100%; border-radius: var(--r-pill); background: var(--surface);
  display: flex; align-items: center; gap: 12px; padding: 0 22px; margin-bottom: 6px; color: var(--muted);
}
.br-search:focus-within { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
.br-search input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font-size: 16px; color: var(--ink); }
.br-search input::placeholder { color: var(--muted); opacity: 1; }

.br-sec { padding: 32px var(--pad-x) 0; }
.br-sec--top { padding-top: 20px; }
.br-sec--list { padding: 12px var(--pad-x) 0; }
.br-pills { display: flex; gap: 6px; flex-wrap: wrap; }
.br-pill { background: var(--surface); }
.br-pill[aria-pressed='true'] { background: var(--ink); color: #fff; }
.br-pill-n { font-size: 13px; color: var(--muted); }
.br-pill[aria-pressed='true'] .br-pill-n { color: var(--on-dark); }

.br-top { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.br-tile { padding: 28px; display: flex; flex-direction: column; gap: 36px; height: 100%; transition: box-shadow .2s ease; }
/* Same hover as the car cards on the home page: a thin ink frame */
.br-tile:hover { box-shadow: 0 0 0 1.5px var(--ink); }
.br-tile-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.br-tile-row--end { align-items: flex-end; }
.br-tile-txt { display: flex; flex-direction: column; min-width: 0; }
.br-tile-name { font-size: 44px; display: block; overflow-wrap: anywhere; }
.br-go { width: 52px; height: 52px; flex-shrink: 0; border-radius: var(--r-pill); background: var(--ink); color: #fff; display: flex; align-items: center; justify-content: center; }

.br-mono {
  width: 60px; height: 40px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--display); font-size: 17px; font-weight: 600; letter-spacing: -0.04em;
}
.br-mono--lg { width: 132px; height: 88px; justify-content: flex-start; font-size: 30px; }

.br-az { font-size: 14px; font-weight: 600; color: var(--muted); margin: 0 0 10px; padding-top: 8px; }
.br-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.br-item {
  background: var(--surface); border-radius: 12px; padding: 14px 16px; display: flex; align-items: center; gap: 14px;
  height: 100%; transition: background .15s;
}
.br-item:hover { box-shadow: 0 0 0 1.5px var(--ink); }
.br-item-txt { display: flex; flex-direction: column; min-width: 0; }
.br-item-txt strong { font-size: 16px; font-weight: 600; overflow-wrap: anywhere; }
.br-empty { padding: 48px; text-align: center; margin: 0; }

@media (max-width: 1100px) {
  .br-top { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .br-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (max-width: 680px) {
  .br-hero { grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .br-lead { font-size: 16px; }
  .br-search { width: 100%; margin: 0; }
  .br-top { grid-template-columns: minmax(0, 1fr); }
  .br-tile { padding: 22px; gap: 24px; }
  .br-tile-name { font-size: 28px; }
  .br-mono--lg { width: 96px; height: 64px; font-size: 24px; }
  .br-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .br-item { padding: 12px; gap: 10px; }
  .br-mono { width: 48px; height: 32px; font-size: 15px; }
  .br-empty { padding: 24px; }
}
</style>
