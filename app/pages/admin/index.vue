<script setup lang="ts">
import { OWN_STATUSES, type AdminCar, type OwnStatus } from '#shared/utils/ownCar'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Veturat · Paneli zero6auto' })

const { api } = useAdmin()
const cars = ref<AdminCar[]>([])
const loading = ref(true)
const error = ref('')
const show = ref<OwnStatus | 'all'>('all')
const query = ref('')

onMounted(async () => {
  try {
    cars.value = (await api<{ cars: AdminCar[] }>('/cars')).cars
  } catch (err) {
    error.value = adminError(err).message
  } finally {
    loading.value = false
  }
})

const counts = computed(() => {
  const n: Record<string, number> = { all: cars.value.length, draft: 0, published: 0, sold: 0 }
  for (const c of cars.value) n[c.data.status] = (n[c.data.status] ?? 0) + 1
  return n
})
const ICONS: Record<OwnStatus | 'all', string> = {
  all: 'M5 16.5V12l1.8-4.6A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.4L19 12v4.5M3.5 12h17M4 16.5h16M7 16.5v1.5M17 16.5v1.5',
  published: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.5 12h17M12 3c2.5 2.6 3.6 5.6 3.6 9s-1.1 6.4-3.6 9c-2.5-2.6-3.6-5.6-3.6-9S9.5 5.6 12 3Z',
  draft: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  sold: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 12.5l2.8 2.8L16 9.8',
}
const tiles = computed(() => [{ value: 'all' as const, label: 'Të gjitha' }, ...OWN_STATUSES].map((t) => ({ ...t, icon: ICONS[t.value] })))
const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return cars.value.filter((c) => (show.value === 'all' || c.data.status === show.value)
    && (!q || `${c.data.make} ${c.data.model} ${c.data.trim} ${c.data.vin ?? ''} ${c.publicId}`.toLowerCase().includes(q)))
})
const statusLabel = (s: string) => OWN_STATUSES.find((x) => x.value === s)?.label ?? s
const day = (ms: number) => new Date(ms).toLocaleDateString('sq-AL', { day: 'numeric', month: 'short', year: 'numeric' })
</script>

<template>
  <div>
    <div class="ad-head">
      <h1 class="ad-h1 display">Veturat tuaja</h1>
      <NuxtLink to="/admin/vetura/e-re" class="btn btn-acc"><AppIcon name="plus" :size="18" /> Shto veturë</NuxtLink>
    </div>
    <p class="muted al-lead">Veturat që i shtoni këtu shfaqen në faqe bashkë me ato nga Korea, sapo t’i publikoni.</p>

    <p v-if="error" class="ad-alert ad-alert--bad" role="alert">{{ error }}</p>

    <!-- The numbers at a glance; each tile also filters the list below. -->
    <div class="al-tiles" role="group" aria-label="Statusi">
      <button v-for="t in tiles" :key="t.value" type="button" class="al-tile" :class="`al-tile--${t.value}`" :aria-pressed="show === t.value" @click="show = t.value">
        <span class="al-tile-ic" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path :d="t.icon" /></svg>
        </span>
        <span class="al-tile-n num display">{{ counts[t.value] ?? 0 }}</span>
        <span class="al-tile-l">{{ t.label }}</span>
      </button>
    </div>

    <div class="al-tools">
      <div class="ad-field al-search">
        <label for="al-q" class="sr-only">Kërko veturë</label>
        <input id="al-q" v-model="query" class="ad-input" type="search" placeholder="Kërko: marka, modeli, VIN, kodi">
      </div>
    </div>

    <p v-if="loading" class="muted" role="status">Po ngarkohen veturat…</p>
    <div v-else-if="!cars.length && !error" class="ad-card al-empty">
      <h2>Ende nuk keni shtuar vetura</h2>
      <p class="muted">Shtoni veturën e parë: të dhënat, çmimin dhe fotot. Mund ta ruani si draft dhe ta publikoni më vonë.</p>
      <NuxtLink to="/admin/vetura/e-re" class="btn btn-ink">Shto veturën e parë</NuxtLink>
    </div>
    <p v-else-if="!shown.length" class="muted" role="status">Asnjë veturë nuk përputhet me këtë kërkim.</p>

    <ul v-else class="al-list">
      <li v-for="c in shown" :key="c.id" class="ad-card al-row">
        <NuxtLink :to="`/admin/vetura/${c.id}`" class="al-photo" tabindex="-1" aria-hidden="true">
          <img v-if="c.photos[0]" :src="c.photos[0].thumb" alt="" loading="lazy" width="160" height="120">
          <span v-else class="muted">Pa foto</span>
        </NuxtLink>
        <div class="al-body">
          <NuxtLink :to="`/admin/vetura/${c.id}`" class="al-title display">{{ c.data.make }} {{ c.data.model }} <span class="muted">{{ c.data.trim }}</span></NuxtLink>
          <span class="muted al-meta num">{{ String(c.data.regMonth).padStart(2, '0') }}/{{ c.data.regYear }} · {{ formatNum(c.data.km) }} km · {{ c.photos.length }} foto · kodi {{ c.publicId }}</span>
          <span class="muted al-meta">Ndryshuar më {{ day(c.updatedAt) }}</span>
        </div>
        <div class="al-side">
          <strong class="num display al-price">{{ c.data.priceEur ? formatEur(c.data.priceEur) : 'Pa çmim' }}</strong>
          <span class="ad-pill" :class="`ad-pill--${c.data.status}`">{{ statusLabel(c.data.status) }}</span>
        </div>
        <div class="al-actions">
          <NuxtLink :to="`/admin/vetura/${c.id}`" class="btn btn-out ad-btn-sm">Ndrysho</NuxtLink>
          <a v-if="c.data.status === 'published'" :href="`/vetura/${c.publicId}`" target="_blank" rel="noopener" class="btn btn-soft ad-btn-sm">Shiko në faqe</a>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.al-lead { margin: -8px 0 20px; max-width: 640px; }
.al-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px; }
.al-tile {
  display: grid; grid-template-columns: auto 1fr; grid-template-areas: 'ic n' 'l l'; align-items: center; gap: 10px 12px; padding: 16px 18px;
  border: 1px solid transparent; border-radius: var(--r-md); background: var(--surface); color: var(--ink); text-align: left; cursor: pointer;
  transition: border-color .15s, box-shadow .15s;
}
.al-tile:hover { border-color: var(--line); }
.al-tile[aria-pressed='true'] { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.al-tile-ic { grid-area: ic; width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--bg); color: var(--ink); }
.al-tile--published .al-tile-ic { background: var(--ok-soft); color: #0E5132; }
.al-tile--sold .al-tile-ic { background: var(--ink); color: #fff; }
.al-tile-n { grid-area: n; justify-self: end; font-size: 30px; line-height: 1; }
.al-tile-l { grid-area: l; font-size: 13.5px; font-weight: 600; color: var(--muted); }
@media (max-width: 700px) { .al-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; } .al-tile { padding: 12px 14px; } .al-tile-n { font-size: 24px; } }
.al-tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
.al-search { flex: 1 1 260px; max-width: 420px; }
.al-empty { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
.al-empty p { margin: 0; max-width: 520px; }
.al-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.al-row { display: grid; grid-template-columns: 120px minmax(0, 1fr) auto auto; align-items: center; gap: 18px; padding: 12px 16px 12px 12px; margin: 0; }
.al-photo { width: 120px; aspect-ratio: 4 / 3; border-radius: var(--r-sm); overflow: hidden; background: var(--bg); display: grid; place-items: center; font-size: 13px; }
.al-photo img { width: 100%; height: 100%; object-fit: cover; }
.al-body { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.al-title { font-size: 18px; font-weight: 600; overflow-wrap: anywhere; }
.al-title span { font-weight: 400; font-size: 15px; }
.al-title:hover { text-decoration: underline; }
.al-meta { font-size: 13px; }
.al-side { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.al-price { font-size: 18px; white-space: nowrap; }
.al-actions { display: flex; flex-direction: column; gap: 8px; }
@media (max-width: 860px) {
  .al-row { grid-template-columns: 96px minmax(0, 1fr); gap: 12px; }
  .al-photo { width: 96px; }
  .al-side { grid-column: 1 / -1; flex-direction: row; align-items: center; justify-content: space-between; }
  .al-actions { grid-column: 1 / -1; flex-direction: row; flex-wrap: wrap; }
  .al-actions .btn { flex: 1; }
}
</style>
