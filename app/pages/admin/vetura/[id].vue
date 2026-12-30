<script setup lang="ts">
import {
  DRIVES, LOCATIONS, MAX_PHOTOS, MAX_PHOTO_BYTES, ORIGINS, OWN_FUELS, OWN_STATUSES, STRUCTURES,
  emptyOwnCar, optionCodes, validateOwnCar, type AdminCar, type OwnCarData, type OwnCarErrors,
} from '#shared/utils/ownCar'
import type { As24Import } from '#shared/utils/as24'
import { RICH_MAX_TEXT, richText, toRich } from '#shared/utils/richText'
import { PANELS, type DamageKind, type PanelId } from '#shared/utils/damage'
import { OPTION_GROUPS, toCarOption } from '#shared/utils/options'

/**
 * One car in the admin panel: every field of OwnCarData, its photos and its status.
 * /admin/vetura/e-re is a new car: it is saved first (as a draft), then photos can be added, because a photo
 * belongs to a saved car. The same check runs here before sending and on the server (validateOwnCar).
 */
definePageMeta({ layout: 'admin', middleware: 'admin' })

const route = useRoute()
const { api } = useAdmin()
const isNew = computed(() => route.params.id === 'e-re')
const carId = computed(() => (isNew.value ? null : Number(route.params.id)))

const form = reactive<OwnCarData>(emptyOwnCar())

/*
 * Make and model as lists. The form keeps the plain names (`form.make`, `form.model`); the selects are a view of them:
 * a name the list holds is selected, any other name (an Opel, a model typed by hand, an AutoScout24 import) shows
 * "Tjetër" with the text field under it. So loading, importing and saving need no extra state.
 */
const OTHER = '__other'
const listedMake = (name: string) => MAKES.find((m) => m.toLowerCase() === name.trim().toLowerCase())
const makeOther = ref(false)
const modelOther = ref(false)
const models = ref<string[]>([])
const makeInput = ref<HTMLInputElement | null>(null)
const modelInput = ref<HTMLInputElement | null>(null)
const listedModel = (name: string) => models.value.find((m) => m.toLowerCase() === name.trim().toLowerCase())
const makeTyped = computed(() => makeOther.value || (!!form.make && !listedMake(form.make)))
const makeSel = computed({
  get: () => (makeTyped.value ? OTHER : listedMake(form.make) ?? ''),
  set: (v: string) => {
    makeOther.value = v === OTHER
    form.make = v === OTHER ? '' : v
    form.model = '' // a model belongs to its make
    modelOther.value = false
    if (v === OTHER) nextTick(() => makeInput.value?.focus())
  },
})
/** The model is a list when the chosen make has one; otherwise it is typed. */
const modelListed = computed(() => !makeTyped.value && models.value.length > 0)
const modelTyped = computed(() => !modelListed.value || modelOther.value || (!!form.model && !listedModel(form.model)))
const modelSel = computed({
  get: () => (modelTyped.value ? OTHER : listedModel(form.model) ?? ''),
  set: (v: string) => {
    modelOther.value = v === OTHER
    form.model = v === OTHER ? '' : v
    if (v === OTHER) nextTick(() => modelInput.value?.focus())
  },
})
watch(() => listedMake(form.make), async (make) => {
  models.value = []
  if (!make) return
  if (form.make !== make) form.make = make // "bmw" from an import → the list's spelling
  try {
    const res = await $fetch<{ models: string[] }>('/api/models', { query: { marka: make } }) // the site's own list, no Encar call
    if (listedMake(form.make) === make) models.value = res.models
  } catch { /* the model can still be typed */ }
}, { immediate: true })
const car = ref<AdminCar | null>(null)
const errors = ref<OwnCarErrors>({})
const notice = ref<{ kind: 'ok' | 'bad'; text: string } | null>(null)
const loading = ref(!isNew.value)
const missing = ref(false)
const saving = ref(false)
/** The form as it was last saved or loaded, to know whether something changed. */
const savedJson = ref(JSON.stringify(form))
const dirty = computed(() => JSON.stringify(form) !== savedJson.value)

useSeoMeta({ title: () => `${isNew.value ? 'Veturë e re' : [form.make, form.model].filter(Boolean).join(' ') || 'Vetura'} · Paneli zero6auto` })

function fill(c: AdminCar) {
  car.value = c
  Object.assign(form, emptyOwnCar(), c.data, { description: toRich(c.data.description) })
  savedJson.value = JSON.stringify(form)
}

onMounted(async () => {
  if (isNew.value) return
  if (!Number.isInteger(carId.value) || carId.value! < 1) { missing.value = true; loading.value = false; return }
  try {
    fill((await api<{ car: AdminCar }>(`/cars/${carId.value}`)).car)
    // Arriving from "new car": say what comes next.
    if (route.query.krijuar === '1') notice.value = { kind: 'ok', text: 'Vetura u ruajt si draft. Tani shtoni fotot, pastaj publikojeni.' }
    // A car copied from a listing: its photos are fetched now that the car exists.
    const urls = importPhotos.value
    importPhotos.value = []
    if (urls.length) void fetchImportedPhotos(urls)
  } catch (err) {
    const e = adminError(err)
    if (e.status === 404) missing.value = true
    else notice.value = { kind: 'bad', text: e.message }
  } finally {
    loading.value = false
  }
})

// Leaving with unsaved changes: ask first (closing the tab, and moving inside the panel).
function beforeUnload(e: BeforeUnloadEvent) { if (dirty.value) e.preventDefault() }
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
onBeforeRouteLeave(() => {
  if (dirty.value && !saving.value && !window.confirm('Keni ndryshime të paruajtura. Të dilet pa i ruajtur?')) return false
})

/** Shows the messages and moves to the first wrong field. */
async function showErrors(found: OwnCarErrors, text: string) {
  errors.value = found
  notice.value = { kind: 'bad', text }
  await nextTick()
  const first = Object.keys(found)[0]
  // Make and model: the text field when the name is typed, else the list.
  const el = first ? document.getElementById(`f-${first}-other`) ?? document.getElementById(`f-${first}`) : null
  if (el) el.focus()
  else document.getElementById('ad-notice')?.scrollIntoView({ block: 'center' })
}

async function save(status?: OwnCarData['status']) {
  if (saving.value) return
  const body = { ...toRaw(form), status: status ?? form.status }
  const checked = validateOwnCar(body)
  if (!checked.ok) return showErrors(checked.errors, 'Disa fusha nuk janë të sakta. Shikoni mesazhet te fushat.')
  if (checked.value.status === 'published' && !car.value?.photos.length) {
    return showErrors({ status: 'Shtoni së paku një foto para publikimit.' }, 'Vetura nuk mund të publikohet pa foto.')
  }
  saving.value = true
  errors.value = {}
  notice.value = null
  try {
    if (isNew.value) {
      const res = await api<{ car: AdminCar }>('/cars', { method: 'POST', body: checked.value as unknown as Record<string, unknown> })
      savedJson.value = JSON.stringify(form) // nothing unsaved: the leave guard must not ask
      await navigateTo({ path: `/admin/vetura/${res.car.id}`, query: { krijuar: '1' } })
      return
    }
    fill((await api<{ car: AdminCar }>(`/cars/${carId.value}`, { method: 'PUT', body: checked.value as unknown as Record<string, unknown> })).car)
    notice.value = { kind: 'ok', text: form.status === 'published' ? 'U ruajt. Vetura është publike në faqe.' : form.status === 'sold' ? 'U ruajt. Vetura është shënuar e shitur dhe nuk shfaqet më në faqe.' : 'U ruajt si draft. Vizitorët nuk e shohin.' }
  } catch (err) {
    const e = adminError(err)
    await showErrors(e.fields, e.message)
  } finally {
    saving.value = false
  }
}

/** How many letters of the description a visitor reads (tags do not count). */
const descriptionLength = computed(() => richText(form.description).length)

// --- delete (two steps: the first press asks, the second removes) ---
const confirmDelete = ref(false)
const deleting = ref(false)
async function removeCar() {
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  deleting.value = true
  try {
    await api(`/cars/${carId.value}`, { method: 'DELETE' })
    savedJson.value = JSON.stringify(form)
    await navigateTo('/admin')
  } catch (err) {
    notice.value = { kind: 'bad', text: adminError(err).message }
    deleting.value = false
    confirmDelete.value = false
  }
}

// --- copy from an AutoScout24 listing (new car only) ---
/** Photo addresses of the copied listing, kept until the car is saved (a photo belongs to a saved car). */
const importPhotos = useState<string[]>('admin-import-photos', () => [])
const importUrl = ref('')
const importing = ref(false)
const importNote = ref<{ kind: 'ok' | 'bad'; text: string } | null>(null)
const FIELD_NAMES: Partial<Record<keyof OwnCarData, string>> = {
  model: 'modeli', regYear: 'regjistrimi i parë', km: 'kilometrat', fuel: 'karburanti', transmission: 'marshi', priceEur: 'çmimi',
}
if (isNew.value) importPhotos.value = [] // a new form starts without photos of an earlier copy

/** Reads the listing and fills the form. Nothing is saved: the dealer checks the fields and presses "Ruaj si draft". */
async function copyFromListing() {
  if (importing.value || !importUrl.value.trim()) return
  if (dirty.value && !window.confirm('Fushat që keni plotësuar do të zëvendësohen me ato të shpalljes. Të vazhdohet?')) return
  importing.value = true
  importNote.value = null
  try {
    const res = await api<As24Import>('/import/autoscout24', { method: 'POST', body: { url: importUrl.value.trim() } })
    Object.assign(form, emptyOwnCar(), res.data)
    importPhotos.value = res.photos
    errors.value = {}
    const todo = res.missing.map((f) => FIELD_NAMES[f]).filter(Boolean)
    importNote.value = {
      kind: 'ok',
      text: `U kopjua: ${[form.make, form.model].filter(Boolean).join(' ')}. Kontrolloni fushat${todo.length ? ` dhe plotësoni: ${todo.join(', ')}` : ''}, pastaj shtypni “Ruaj si draft”.`
        + (res.photos.length ? ` ${res.photos.length} foto merren vetë pas ruajtjes.` : ' Shpallja nuk ka foto.'),
    }
  } catch (err) {
    importNote.value = { kind: 'bad', text: adminError(err).message }
  } finally {
    importing.value = false
  }
}

/** Fetches the copied listing's photos one after the other; a photo that fails is reported and the rest go on. */
async function fetchImportedPhotos(urls: string[]) {
  if (!car.value || uploading.value) return
  uploads.value = urls.map((_, i) => ({ name: `Foto ${i + 1} nga shpallja`, state: 'waiting' as const, note: '' }))
  uploading.value = true
  for (const [i, url] of urls.entries()) {
    const row = uploads.value[i]!
    row.state = 'sending'
    try {
      car.value = (await api<{ car: AdminCar }>(`/cars/${carId.value}/photos/import`, { method: 'POST', body: { url } })).car
      row.state = 'done'
    } catch (err) {
      row.state = 'failed'
      row.note = adminError(err).message
    }
  }
  uploading.value = false
  const failed = uploads.value.filter((u) => u.state === 'failed').length
  notice.value = failed
    ? { kind: 'bad', text: `${urls.length - failed} nga ${urls.length} foto u morën. Të tjerat shtojini me dorë.` }
    : { kind: 'ok', text: `Vetura u ruajt si draft dhe ${urls.length} foto u morën nga shpallja. Kontrollojeni, pastaj publikojeni.` }
}

// --- photos ---
interface Upload { name: string; state: 'waiting' | 'sending' | 'done' | 'failed'; note: string }
const uploads = ref<Upload[]>([])
const uploading = ref(false)
const dropOver = ref(false)
const fileInput = ref<HTMLInputElement>()
const photoBusy = ref(false)
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']

/** Sends the chosen files one after the other; a file that fails is reported and the rest go on. */
async function addFiles(list: FileList | File[] | null | undefined) {
  if (!list || !car.value || uploading.value) return
  const files = [...list]
  const room = MAX_PHOTOS - car.value.photos.length
  uploads.value = files.map((f, i) => {
    if (i >= room) return { name: f.name, state: 'failed' as const, note: `Më së shumti ${MAX_PHOTOS} foto për veturë.` }
    if (!ALLOWED.includes(f.type)) return { name: f.name, state: 'failed' as const, note: 'Vetëm JPG, PNG ose WebP.' }
    if (f.size > MAX_PHOTO_BYTES) return { name: f.name, state: 'failed' as const, note: 'Më e madhe se 20 MB.' }
    return { name: f.name, state: 'waiting' as const, note: '' }
  })
  uploading.value = true
  for (const [i, file] of files.entries()) {
    const row = uploads.value[i]!
    if (row.state !== 'waiting') continue
    row.state = 'sending'
    try {
      const body = new FormData()
      body.append('photo', file)
      car.value = (await api<{ car: AdminCar }>(`/cars/${carId.value}/photos`, { method: 'POST', body })).car
      row.state = 'done'
    } catch (err) {
      row.state = 'failed'
      row.note = adminError(err).message
      if (adminError(err).status === 401) break
    }
  }
  uploading.value = false
  if (fileInput.value) fileInput.value.value = ''
}
const uploadSummary = computed(() => {
  const done = uploads.value.filter((u) => u.state === 'done').length
  const failed = uploads.value.filter((u) => u.state === 'failed')
  return { done, failed, total: uploads.value.length }
})

async function movePhoto(index: number, delta: -1 | 1 | 'first') {
  if (!car.value || photoBusy.value) return
  const ids = car.value.photos.map((p) => p.id)
  const to = delta === 'first' ? 0 : index + delta
  if (to < 0 || to >= ids.length || to === index) return
  const [moved] = ids.splice(index, 1)
  ids.splice(to, 0, moved!)
  photoBusy.value = true
  try {
    car.value = (await api<{ car: AdminCar }>(`/cars/${carId.value}/photos/order`, { method: 'PUT', body: { order: ids } })).car
    await nextTick()
    // The pressed button moved with its photo: keep the keyboard on that photo.
    document.querySelector<HTMLElement>(`[data-photo="${moved}"] button:not(:disabled)`)?.focus()
  } catch (err) {
    notice.value = { kind: 'bad', text: adminError(err).message }
  } finally {
    photoBusy.value = false
  }
}
async function deletePhoto(id: number) {
  if (!car.value || photoBusy.value) return
  if (form.status === 'published' && car.value.photos.length === 1) {
    notice.value = { kind: 'bad', text: 'Një veturë e publikuar duhet të ketë së paku një foto. Shtoni një tjetër ose kthejeni në draft.' }
    document.getElementById('ad-notice')?.scrollIntoView({ block: 'center' })
    return
  }
  photoBusy.value = true
  try {
    car.value = (await api<{ car: AdminCar }>(`/cars/${carId.value}/photos/${id}`, { method: 'DELETE' })).car
  } catch (err) {
    notice.value = { kind: 'bad', text: adminError(err).message }
  } finally {
    photoBusy.value = false
  }
}

// --- equipment and panels ---
const optionGroups = (() => {
  const all = optionCodes().map((code) => toCarOption(code, ''))
  return OPTION_GROUPS.map((g) => ({ ...g, items: all.filter((o) => o.group === g.id) })).filter((g) => g.items.length)
})()
function panelKind(id: PanelId): DamageKind | '' {
  return form.panels.find((p) => p.panel === id)?.kind ?? ''
}
function setPanel(id: PanelId, kind: string) {
  form.panels = form.panels.filter((p) => p.panel !== id)
  if (kind === 'replaced' || kind === 'repaired') form.panels.push({ panel: id, kind })
}

const MONTHS = ['Janar', 'Shkurt', 'Mars', 'Prill', 'Maj', 'Qershor', 'Korrik', 'Gusht', 'Shtator', 'Tetor', 'Nëntor', 'Dhjetor']
/** An empty number field is "not given" (null), never 0 or an empty text. */
function num(e: Event): number | null {
  const v = (e.target as HTMLInputElement).value.trim()
  return v === '' || !/^\d+$/.test(v) ? (v === '' ? null : (Number.NaN as number)) : Number(v)
}
const statusLabel = computed(() => OWN_STATUSES.find((s) => s.value === form.status)?.label ?? '')
</script>

<template>
  <div>
    <NuxtLink to="/admin" class="af-back">← Të gjitha veturat</NuxtLink>

    <p v-if="loading" class="muted" role="status">Po ngarkohet vetura…</p>
    <div v-else-if="missing" class="ad-card">
      <h1 class="ad-h1 display">Kjo veturë nuk u gjet</h1>
      <p class="muted">Ndoshta është fshirë. Kthehuni te lista e veturave.</p>
    </div>

    <form v-else novalidate @submit.prevent="save()">
      <div class="ad-head">
        <h1 class="ad-h1 display">{{ isNew ? 'Veturë e re' : [form.make, form.model].filter(Boolean).join(' ') || 'Vetura' }}</h1>
        <div v-if="!isNew" class="af-state">
          <span class="ad-pill" :class="`ad-pill--${car?.data.status}`">{{ OWN_STATUSES.find((s) => s.value === car?.data.status)?.label }}</span>
          <a v-if="car?.data.status === 'published'" :href="`/vetura/${car.publicId}`" target="_blank" rel="noopener" class="btn btn-soft ad-btn-sm">Shiko në faqe</a>
        </div>
      </div>

      <p v-if="notice" id="ad-notice" class="ad-alert" :class="`ad-alert--${notice.kind}`" :role="notice.kind === 'bad' ? 'alert' : 'status'">{{ notice.text }}</p>

      <!-- Copy from a listing (new car only) -->
      <section v-if="isNew" class="ad-card af-import" aria-labelledby="s-import">
        <h2 id="s-import">Kopjo nga AutoScout24</h2>
        <p class="ad-sub">Ngjitni linkun e një shpalljeje nga autoscout24.com, autoscout24.de ose autoscout24.at. Fushat mbushen vetë; ju i kontrolloni dhe e ruani.</p>
        <div class="af-import-row">
          <div class="ad-field">
            <label for="f-import">Linku i shpalljes</label>
            <input
              id="f-import" v-model="importUrl" type="url" inputmode="url" class="ad-input" maxlength="600" autocomplete="off"
              placeholder="https://www.autoscout24.com/offers/…" :disabled="importing" aria-describedby="h-import"
              @keydown.enter.prevent="copyFromListing"
            >
          </div>
          <button type="button" class="btn btn-ink" :disabled="importing || !importUrl.trim()" @click="copyFromListing">{{ importing ? 'Duke kopjuar…' : 'Kopjo' }}</button>
        </div>
        <p v-if="importNote" class="ad-alert" :class="`ad-alert--${importNote.kind}`" :role="importNote.kind === 'bad' ? 'alert' : 'status'">{{ importNote.text }}</p>
        <p id="h-import" class="ad-hint af-import-hint">Merret vetëm kjo një shpallje, kur ju shtypni “Kopjo”. Fotot dhe përshkrimi janë të shitësit: publikojeni veturën vetëm nëse e keni lejen e tij ose pasi t'i zëvendësoni me fotot tuaja.</p>
      </section>

      <!-- 1. The car -->
      <section class="ad-card" aria-labelledby="s-car">
        <h2 id="s-car">Vetura</h2>
        <p class="ad-sub">Marka dhe modeli shfaqen si titull i veturës.</p>
        <div class="ad-grid">
          <!-- Make and model are picked from lists; "Tjetër" opens a text field for a name the lists do not have. -->
          <div class="ad-field">
            <label for="f-make">Marka</label>
            <select id="f-make" v-model="makeSel" class="ad-input" :aria-invalid="!!errors.make && !makeTyped" :aria-describedby="errors.make ? 'e-make' : makeTyped ? 'h-make' : undefined">
              <option value="">Zgjidh markën</option>
              <option v-for="m in MAKES" :key="m" :value="m">{{ m }}</option>
              <option :value="OTHER">Tjetër (shkruaje vetë)</option>
            </select>
            <input v-if="makeTyped" id="f-make-other" ref="makeInput" v-model.trim="form.make" class="ad-input" placeholder="p.sh. Opel" maxlength="40" autocomplete="off" aria-label="Shkruani markën" :aria-invalid="!!errors.make" :aria-describedby="errors.make ? 'e-make' : 'h-make'">
            <span v-if="errors.make" id="e-make" class="ad-err">{{ errors.make }}</span>
            <span v-else-if="makeTyped" id="h-make" class="ad-hint">Filtri i markës në faqe njeh vetëm markat e listës.</span>
          </div>
          <div class="ad-field">
            <label :for="modelListed ? 'f-model' : 'f-model-other'">Modeli</label>
            <select v-if="modelListed" id="f-model" v-model="modelSel" class="ad-input" :aria-invalid="!!errors.model && !modelTyped" :aria-describedby="errors.model ? 'e-model' : undefined">
              <option value="">Zgjidh modelin</option>
              <option v-for="m in models" :key="m" :value="m">{{ m }}</option>
              <option :value="OTHER">Tjetër (shkruaje vetë)</option>
            </select>
            <input v-if="modelTyped" id="f-model-other" ref="modelInput" v-model.trim="form.model" class="ad-input" maxlength="60" :placeholder="form.make ? 'p.sh. Golf' : 'Zgjidhni markën së pari'" :disabled="!form.make" autocomplete="off" :aria-label="modelListed ? 'Shkruani modelin' : undefined" :aria-invalid="!!errors.model" :aria-describedby="errors.model ? 'e-model' : undefined">
            <span v-if="errors.model" id="e-model" class="ad-err">{{ errors.model }}</span>
          </div>
          <div class="ad-field">
            <label for="f-trim">Varianti <span class="muted">(opsionale)</span></label>
            <input id="f-trim" v-model.trim="form.trim" class="ad-input" maxlength="80" placeholder="p.sh. 2.0 TDI Highline" :aria-invalid="!!errors.trim" :aria-describedby="errors.trim ? 'e-trim' : undefined">
            <span v-if="errors.trim" id="e-trim" class="ad-err">{{ errors.trim }}</span>
          </div>
        </div>
      </section>

      <!-- 2. Price and place -->
      <section class="ad-card" aria-labelledby="s-price">
        <h2 id="s-price">Çmimi dhe vendndodhja</h2>
        <p class="ad-sub">Çmimi shfaqet siç e shkruani këtu, pa asnjë shtesë.</p>
        <div class="ad-grid">
          <div class="ad-field">
            <label for="f-priceEur">Çmimi</label>
            <span class="ad-unit" data-unit="€"><input id="f-priceEur" class="ad-input num" placeholder="p.sh. 16900" inputmode="numeric" :value="form.priceEur || ''" :aria-invalid="!!errors.priceEur" :aria-describedby="errors.priceEur ? 'e-priceEur' : undefined" @input="form.priceEur = num($event) ?? 0"></span>
            <span v-if="errors.priceEur" id="e-priceEur" class="ad-err">{{ errors.priceEur }}</span>
          </div>
          <div class="ad-field">
            <label for="f-oldPriceEur">Çmimi i vjetër <span class="muted">(opsionale)</span></label>
            <span class="ad-unit" data-unit="€"><input id="f-oldPriceEur" class="ad-input num" inputmode="numeric" :value="form.oldPriceEur ?? ''" :aria-invalid="!!errors.oldPriceEur" aria-describedby="h-oldPriceEur" @input="form.oldPriceEur = num($event)"></span>
            <span v-if="errors.oldPriceEur" class="ad-err">{{ errors.oldPriceEur }}</span>
            <span id="h-oldPriceEur" class="ad-hint">Nëse është më i lartë se çmimi, shfaqet i vijëzuar si ulje.</span>
          </div>
          <div class="ad-field">
            <span class="ad-label">Dogana</span>
            <label class="ad-check"><input v-model="form.customsPaid" type="checkbox"> <span>Çmimi përfshin doganën, akcizën dhe TVSH-në</span></label>
          </div>
          <div class="ad-field">
            <label for="f-origin">Vjen nga</label>
            <select id="f-origin" v-model="form.origin" class="ad-input" :aria-invalid="!!errors.origin">
              <option v-for="o in ORIGINS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <span v-if="errors.origin" class="ad-err">{{ errors.origin }}</span>
          </div>
          <div class="ad-field">
            <label for="f-location">Ku ndodhet tani</label>
            <select id="f-location" v-model="form.location" class="ad-input" :aria-invalid="!!errors.location">
              <option v-for="o in LOCATIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <span v-if="errors.location" class="ad-err">{{ errors.location }}</span>
          </div>
          <div class="ad-field">
            <span class="ad-label">Rezervimi</span>
            <label class="ad-check"><input v-model="form.reserved" type="checkbox"> <span>Vetura është e rezervuar</span></label>
          </div>
        </div>
      </section>

      <!-- 3. Photos -->
      <section class="ad-card" aria-labelledby="s-photos">
        <h2 id="s-photos">Fotot <span v-if="car" class="muted num">({{ car.photos.length }} / {{ MAX_PHOTOS }})</span></h2>
        <p v-if="isNew" class="ad-sub">Ruajeni veturën së pari; fotot shtohen menjëherë pas ruajtjes.</p>
        <template v-else-if="car">
          <p class="ad-sub">Fotoja e parë është ajo që shihet në kartë. JPG, PNG ose WebP, deri në 20 MB secila. Ruhen menjëherë, pa shtypur “Ruaj”.</p>
          <div
            class="af-drop" :class="{ over: dropOver }"
            @dragover.prevent="dropOver = true" @dragleave.prevent="dropOver = false"
            @drop.prevent="dropOver = false; addFiles($event.dataTransfer?.files)"
          >
            <input id="f-photos" ref="fileInput" class="af-file" type="file" accept="image/jpeg,image/png,image/webp" multiple :disabled="uploading || car.photos.length >= MAX_PHOTOS" @change="addFiles(($event.target as HTMLInputElement).files)">
            <label for="f-photos" class="btn btn-ink">{{ uploading ? 'Duke ngarkuar…' : 'Zgjidh fotot' }}</label>
            <span class="muted">ose tërhiqni fotot këtu</span>
          </div>
          <div v-if="uploads.length" class="af-ups" role="status" aria-live="polite">
            <strong v-if="uploading">Duke ngarkuar {{ uploadSummary.done + 1 }} nga {{ uploadSummary.total }}…</strong>
            <strong v-else>U ngarkuan {{ uploadSummary.done }} nga {{ uploadSummary.total }} foto.</strong>
            <ul v-if="uploadSummary.failed.length">
              <li v-for="u in uploadSummary.failed" :key="u.name" class="ad-err">{{ u.name }}: {{ u.note }}</li>
            </ul>
          </div>
          <span v-if="errors.status" class="ad-err">{{ errors.status }}</span>
          <ul v-if="car.photos.length" class="af-photos">
            <li v-for="(p, i) in car.photos" :key="p.id" :data-photo="p.id">
              <img :src="p.thumb" :alt="`Foto ${i + 1}`" width="320" height="240" loading="lazy">
              <span v-if="i === 0" class="af-main">Kryesore</span>
              <div class="af-ctl">
                <button type="button" :disabled="i === 0 || photoBusy" :aria-label="`Lëvize foton ${i + 1} majtas`" @click="movePhoto(i, -1)">←</button>
                <button type="button" :disabled="i === car.photos.length - 1 || photoBusy" :aria-label="`Lëvize foton ${i + 1} djathtas`" @click="movePhoto(i, 1)">→</button>
                <button v-if="i > 0" type="button" :disabled="photoBusy" :aria-label="`Bëje foton ${i + 1} kryesore`" @click="movePhoto(i, 'first')">Kryesore</button>
                <button type="button" class="af-del" :disabled="photoBusy" :aria-label="`Fshije foton ${i + 1}`" @click="deletePhoto(p.id)">Fshi</button>
              </div>
            </li>
          </ul>
          <p v-else class="muted af-none">Ende pa foto. Vetura nuk mund të publikohet pa së paku një foto.</p>
        </template>
      </section>

      <!-- 4. Facts -->
      <section class="ad-card" aria-labelledby="s-facts">
        <h2 id="s-facts">Të dhënat teknike</h2>
        <p class="ad-sub">Fushat pa “opsionale” duhen plotësuar.</p>
        <div class="ad-grid">
          <div class="ad-field">
            <label for="f-regMonth">Regjistrimi i parë: muaji</label>
            <select id="f-regMonth" v-model.number="form.regMonth" class="ad-input" :aria-invalid="!!errors.regMonth">
              <option v-for="(m, i) in MONTHS" :key="m" :value="i + 1">{{ m }}</option>
            </select>
          </div>
          <div class="ad-field">
            <label for="f-regYear">Regjistrimi i parë: viti</label>
            <input id="f-regYear" class="ad-input num" placeholder="p.sh. 2020" inputmode="numeric" maxlength="4" :value="form.regYear || ''" :aria-invalid="!!errors.regYear" :aria-describedby="errors.regYear ? 'e-regYear' : undefined" @input="form.regYear = num($event) ?? 0">
            <span v-if="errors.regYear" id="e-regYear" class="ad-err">{{ errors.regYear }}</span>
          </div>
          <div class="ad-field">
            <label for="f-modelYear">Viti i modelit</label>
            <input id="f-modelYear" class="ad-input num" placeholder="p.sh. 2020" inputmode="numeric" maxlength="4" :value="form.modelYear || ''" :aria-invalid="!!errors.modelYear" :aria-describedby="errors.modelYear ? 'e-modelYear' : undefined" @input="form.modelYear = num($event) ?? 0">
            <span v-if="errors.modelYear" id="e-modelYear" class="ad-err">{{ errors.modelYear }}</span>
          </div>
          <div class="ad-field">
            <label for="f-km">Kilometrat</label>
            <span class="ad-unit" data-unit="km"><input id="f-km" class="ad-input num" inputmode="numeric" :value="form.km || ''" placeholder="0" :aria-invalid="!!errors.km" :aria-describedby="errors.km ? 'e-km' : undefined" @input="form.km = num($event) ?? 0"></span>
            <span v-if="errors.km" id="e-km" class="ad-err">{{ errors.km }}</span>
          </div>
          <div class="ad-field">
            <label for="f-fuel">Karburanti</label>
            <select id="f-fuel" v-model="form.fuel" class="ad-input" :aria-invalid="!!errors.fuel">
              <option v-for="o in OWN_FUELS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <span v-if="errors.fuel" class="ad-err">{{ errors.fuel }}</span>
          </div>
          <div class="ad-field">
            <label for="f-transmission">Marshi</label>
            <select id="f-transmission" v-model="form.transmission" class="ad-input" :aria-invalid="!!errors.transmission">
              <option v-for="o in TRANSMISSIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <span v-if="errors.transmission" class="ad-err">{{ errors.transmission }}</span>
          </div>
          <div class="ad-field">
            <label for="f-body">Lloji <span class="muted">(opsionale)</span></label>
            <select id="f-body" v-model="form.body" class="ad-input">
              <option :value="null">Pa zgjedhur</option>
              <option v-for="o in BODIES" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </div>
          <div class="ad-field">
            <label for="f-color">Ngjyra <span class="muted">(opsionale)</span></label>
            <select id="f-color" v-model="form.color" class="ad-input">
              <option :value="null">Pa zgjedhur</option>
              <option v-for="o in COLORS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </div>
          <div class="ad-field">
            <label for="f-drive">Tërheqja <span class="muted">(opsionale)</span></label>
            <select id="f-drive" v-model="form.drive" class="ad-input">
              <option :value="null">Pa zgjedhur</option>
              <option v-for="o in DRIVES" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </div>
          <div class="ad-field">
            <label for="f-powerHp">Fuqia <span class="muted">(opsionale)</span></label>
            <span class="ad-unit" data-unit="hp"><input id="f-powerHp" class="ad-input num" placeholder="p.sh. 150" inputmode="numeric" :value="form.powerHp ?? ''" :aria-invalid="!!errors.powerHp" :aria-describedby="errors.powerHp ? 'e-powerHp' : undefined" @input="form.powerHp = num($event)"></span>
            <span v-if="errors.powerHp" id="e-powerHp" class="ad-err">{{ errors.powerHp }}</span>
          </div>
          <div class="ad-field">
            <label for="f-displacementCc">Motori <span class="muted">(opsionale)</span></label>
            <span class="ad-unit" data-unit="cc"><input id="f-displacementCc" class="ad-input num" placeholder="p.sh. 1968" inputmode="numeric" :value="form.displacementCc ?? ''" :aria-invalid="!!errors.displacementCc" :aria-describedby="errors.displacementCc ? 'e-displacementCc' : undefined" @input="form.displacementCc = num($event)"></span>
            <span v-if="errors.displacementCc" id="e-displacementCc" class="ad-err">{{ errors.displacementCc }}</span>
          </div>
          <div class="ad-field">
            <label for="f-seats">Ulëset <span class="muted">(opsionale)</span></label>
            <input id="f-seats" class="ad-input num" placeholder="p.sh. 5" inputmode="numeric" :value="form.seats ?? ''" :aria-invalid="!!errors.seats" :aria-describedby="errors.seats ? 'e-seats' : undefined" @input="form.seats = num($event)">
            <span v-if="errors.seats" id="e-seats" class="ad-err">{{ errors.seats }}</span>
          </div>
          <div class="ad-field ad-span2">
            <label for="f-vin">VIN (numri i shasisë) <span class="muted">(opsionale)</span></label>
            <input id="f-vin" v-model.trim="form.vin" class="ad-input num af-vin" placeholder="17 shenja" maxlength="17" autocomplete="off" spellcheck="false" :aria-invalid="!!errors.vin" :aria-describedby="errors.vin ? 'e-vin' : undefined">
            <span v-if="errors.vin" id="e-vin" class="ad-err">{{ errors.vin }}</span>
          </div>
        </div>
      </section>

      <!-- 5. Equipment -->
      <section class="ad-card" aria-labelledby="s-opts">
        <h2 id="s-opts">Pajisjet <span class="muted num">({{ form.options.length }})</span></h2>
        <p class="ad-sub">Shënoni çka ka vetura. Në faqe shfaqen me ikona, si te veturat nga Korea.</p>
        <fieldset v-for="g in optionGroups" :key="g.id" class="af-group">
          <legend>{{ g.label }}</legend>
          <div class="af-opts">
            <label v-for="o in g.items" :key="o.code" class="ad-check"><input v-model="form.options" type="checkbox" :value="o.code"> <span>{{ o.label }}</span></label>
          </div>
        </fieldset>
      </section>

      <!-- 6. Condition and history -->
      <section class="ad-card" aria-labelledby="s-hist">
        <h2 id="s-hist">Gjendja dhe historia</h2>
        <p class="ad-sub">Lërini bosh fushat që nuk i dini: faqja atëherë nuk pohon asgjë për to.</p>
        <div class="ad-grid">
          <div class="ad-field">
            <label for="f-structure">Inspektimi</label>
            <select id="f-structure" v-model="form.structure" class="ad-input">
              <option v-for="o in STRUCTURES" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </div>
          <div class="ad-field">
            <label for="f-accidents">Aksidente <span class="muted">(bosh = nuk dihet)</span></label>
            <input id="f-accidents" class="ad-input num" inputmode="numeric" :value="form.accidents ?? ''" :aria-invalid="!!errors.accidents" :aria-describedby="errors.accidents ? 'e-accidents' : undefined" @input="form.accidents = num($event)">
            <span v-if="errors.accidents" id="e-accidents" class="ad-err">{{ errors.accidents }}</span>
          </div>
          <div class="ad-field">
            <label for="f-accidentCostEur">Kosto e riparimeve</label>
            <span class="ad-unit" data-unit="€"><input id="f-accidentCostEur" class="ad-input num" inputmode="numeric" :disabled="!form.accidents" :value="form.accidentCostEur || ''" :aria-invalid="!!errors.accidentCostEur" @input="form.accidentCostEur = num($event) ?? 0"></span>
            <span v-if="errors.accidentCostEur" class="ad-err">{{ errors.accidentCostEur }}</span>
          </div>
          <div class="ad-field">
            <label for="f-owners">Pronarë deri tani <span class="muted">(bosh = nuk dihet)</span></label>
            <input id="f-owners" class="ad-input num" placeholder="p.sh. 1" inputmode="numeric" :value="form.owners ?? ''" :aria-invalid="!!errors.owners" :aria-describedby="errors.owners ? 'e-owners' : undefined" @input="form.owners = num($event)">
            <span v-if="errors.owners" id="e-owners" class="ad-err">{{ errors.owners }}</span>
          </div>
          <div class="ad-field ad-span2 af-flags">
            <label class="ad-check"><input v-model="form.simpleRepair" type="checkbox" :disabled="form.structure === 'unknown'"> <span>Riparime të thjeshta (sipas inspektimit)</span></label>
            <label class="ad-check"><input v-model="form.totalLoss" type="checkbox"> <span>Dëm total</span></label>
            <label class="ad-check"><input v-model="form.flood" type="checkbox"> <span>Dëm nga uji</span></label>
            <label class="ad-check"><input v-model="form.rental" type="checkbox"> <span>Ka qenë rent-a-car</span></label>
          </div>
        </div>
        <fieldset class="af-group">
          <legend>Panelet e karrocerisë <span class="muted">({{ form.panels.length }} të shënuara)</span></legend>
          <p class="ad-sub">Vetëm panelet që janë riparuar ose ndërruar. Në faqe shfaqen në skemën e veturës.</p>
          <div class="af-panels">
            <div v-for="p in PANELS" :key="p.id" class="ad-field">
              <label :for="`p-${p.id}`">{{ p.label }}</label>
              <select :id="`p-${p.id}`" class="ad-input" :value="panelKind(p.id)" @change="setPanel(p.id, ($event.target as HTMLSelectElement).value)">
                <option value="">Pa dëm</option>
                <option value="repaired">Riparuar</option>
                <option value="replaced">Ndërruar</option>
              </select>
            </div>
          </div>
        </fieldset>
      </section>

      <!-- 7. Warranty and description -->
      <section class="ad-card" aria-labelledby="s-more">
        <h2 id="s-more">Garancioni dhe përshkrimi</h2>
        <div class="ad-grid af-top">
          <div class="ad-field">
            <label for="f-warrantyMonths">Garancion: kohëzgjatja <span class="muted">(opsionale)</span></label>
            <span class="ad-unit" data-unit="muaj"><input id="f-warrantyMonths" class="ad-input num" placeholder="p.sh. 12" inputmode="numeric" :value="form.warrantyMonths ?? ''" :aria-invalid="!!errors.warrantyMonths" :aria-describedby="errors.warrantyMonths ? 'e-warrantyMonths' : undefined" @input="form.warrantyMonths = num($event)"></span>
            <span v-if="errors.warrantyMonths" id="e-warrantyMonths" class="ad-err">{{ errors.warrantyMonths }}</span>
          </div>
          <div class="ad-field">
            <label for="f-warrantyKm">Garancion: deri në <span class="muted">(opsionale)</span></label>
            <span class="ad-unit" data-unit="km"><input id="f-warrantyKm" class="ad-input num" inputmode="numeric" :disabled="!form.warrantyMonths" :value="form.warrantyKm ?? ''" :aria-invalid="!!errors.warrantyKm" @input="form.warrantyKm = num($event)"></span>
            <span v-if="errors.warrantyKm" class="ad-err">{{ errors.warrantyKm }}</span>
          </div>
          <div class="ad-field ad-span3">
            <span id="l-description" class="ad-label">Përshkrimi <span class="muted">(opsionale)</span></span>
            <AdminRichText id="f-description" v-model="form.description" labelled-by="l-description" described-by="h-description" :invalid="!!errors.description || descriptionLength > RICH_MAX_TEXT" />
            <span v-if="errors.description" class="ad-err">{{ errors.description }}</span>
            <span id="h-description" class="ad-hint af-desc-hint">
              <span>Shfaqet në faqen e veturës ashtu si e shihni këtu.</span>
              <span class="num" :class="{ 'af-over': descriptionLength > RICH_MAX_TEXT }">{{ descriptionLength }} / {{ RICH_MAX_TEXT }}</span>
            </span>
          </div>
        </div>
      </section>

      <!-- Delete -->
      <section v-if="!isNew" class="ad-card af-danger" aria-labelledby="s-del">
        <div>
          <h2 id="s-del">Fshije veturën</h2>
          <p class="ad-sub">Fshihen të dhënat dhe të gjitha fotot. Nuk kthehet më. Për një veturë të shitur, më mirë shënojeni “E shitur”.</p>
        </div>
        <div class="af-del-row">
          <button type="button" class="btn ad-danger" :disabled="deleting" @click="removeCar">{{ confirmDelete ? 'Po, fshije përgjithmonë' : 'Fshije veturën' }}</button>
          <button v-if="confirmDelete" type="button" class="btn btn-soft" :disabled="deleting" @click="confirmDelete = false">Anulo</button>
        </div>
      </section>

      <!-- Save bar -->
      <div class="af-bar">
        <div class="af-bar-in">
          <span class="muted af-bar-note" role="status">{{ saving ? 'Duke ruajtur…' : dirty ? 'Keni ndryshime të paruajtura.' : isNew ? 'Plotësoni fushat dhe ruajeni.' : `Statusi: ${statusLabel}. Të gjitha ndryshimet janë ruajtur.` }}</span>
          <div class="ad-field af-status">
            <label for="f-status" class="sr-only">Statusi</label>
            <select id="f-status" v-model="form.status" class="ad-input" :aria-invalid="!!errors.status" :disabled="isNew">
              <option v-for="s in OWN_STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </div>
          <button type="submit" class="btn btn-acc" :disabled="saving">{{ isNew ? 'Ruaj si draft' : 'Ruaj' }}</button>
        </div>
      </div>
    </form>
  </div>
</template>

<style scoped>
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.af-back { display: inline-flex; align-items: center; min-height: 40px; margin-bottom: 8px; font-size: 14px; font-weight: 500; color: var(--muted); }
.af-back:hover { color: var(--ink); text-decoration: underline; }
.af-state { display: flex; align-items: center; gap: 10px; }
.af-vin { text-transform: uppercase; letter-spacing: .04em; }
.af-vin::placeholder { text-transform: none; letter-spacing: 0; }
.af-top { margin-top: 12px; }
.af-flags { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; align-content: start; }

.af-desc-hint { display: flex; justify-content: space-between; gap: 12px; }
.af-over { color: #B3261E; font-weight: 600; }
.af-import-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: end; }
.af-import-row .btn { min-height: 48px; }
.af-import .ad-alert { margin: 14px 0 0; }
.af-import-hint { display: block; margin: 12px 0 0; }
@media (max-width: 680px) { .af-import-row { grid-template-columns: minmax(0, 1fr); } }
.af-drop {
  display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 18px; border: 2px dashed var(--line); border-radius: var(--r-md);
  background: var(--surface-2);
}
.af-drop.over { border-color: var(--accent-strong); background: var(--accent-soft); }
/* The input stays in the page for the keyboard and screen readers; its label is the visible button. */
.af-file { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
.af-file:focus-visible + label { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
.af-file:disabled + label { opacity: .55; cursor: not-allowed; }
.af-drop label { cursor: pointer; }
.af-ups { margin-top: 12px; font-size: 14px; }
.af-ups ul { margin: 6px 0 0; padding-left: 18px; }
.af-ups li { overflow-wrap: anywhere; }
.af-none { margin: 14px 0 0; }
.af-photos { list-style: none; margin: 16px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; }
.af-photos li { position: relative; border-radius: var(--r-sm); overflow: hidden; background: var(--bg); display: flex; flex-direction: column; }
.af-photos img { width: 100%; aspect-ratio: 4 / 3; height: auto; object-fit: cover; display: block; }
.af-main { position: absolute; left: 8px; top: 8px; padding: 3px 8px; border-radius: 6px; background: var(--ink); color: #fff; font-size: 12px; font-weight: 600; }
.af-ctl { display: flex; flex-wrap: wrap; gap: 4px; padding: 6px; }
.af-ctl button { min-height: 36px; min-width: 36px; padding: 0 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 13px; font-weight: 600; cursor: pointer; }
.af-ctl button:hover:not(:disabled) { border-color: var(--ink); }
.af-ctl button:disabled { opacity: .4; cursor: not-allowed; }
.af-ctl .af-del { margin-left: auto; color: #A3221B; }

.af-group { border: 0; margin: 18px 0 0; padding: 0; min-width: 0; }
.af-group legend { padding: 0; font-weight: 600; font-size: 14.5px; margin-bottom: 4px; }
.af-opts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 16px; }
.af-panels { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; }

.af-danger { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.af-danger .ad-sub { margin: 0; max-width: 560px; }
.af-del-row { display: flex; gap: 8px; flex-wrap: wrap; }

.af-bar { position: fixed; left: var(--ad-side, 0px); right: 0; bottom: 0; z-index: 15; background: var(--surface); border-top: 1px solid var(--line); padding: 10px 20px; padding-bottom: max(10px, env(safe-area-inset-bottom)); }
.af-bar-in { max-width: 1080px; margin: 0 auto; display: flex; align-items: center; gap: 12px; }
.af-bar-note { flex: 1; min-width: 0; font-size: 14px; }
.af-status { width: 170px; flex: none; }
.af-bar .btn:disabled { opacity: .55; cursor: not-allowed; }

@media (max-width: 860px) {
  .af-opts, .af-panels { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .af-opts, .af-panels, .af-flags { grid-template-columns: minmax(0, 1fr); }
  .af-bar { padding: 8px 12px; padding-bottom: max(8px, env(safe-area-inset-bottom)); }
  .af-bar-note { display: none; }
  .af-status { flex: 1; width: auto; }
  .af-photos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
