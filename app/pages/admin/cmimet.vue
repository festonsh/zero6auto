<script setup lang="ts">
import { PRICING_LIMITS, formatEur, parsePricing, setPricing, type PricingSettings } from '#shared/utils/car'
import { MAKES } from '#shared/utils/search'

/**
 * The price formula for cars from Korea: a percentage on the Korean price, and the transport to Kosovo that is shown
 * as its own row under the price.
 * A make, or one model of it, can have its own percentage; a car takes its model's, else its make's, else the default.
 * Saving changes every Encar car's price on the site at once; the dealer's own cars keep the price typed for each.
 */
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Çmimet · Paneli zero6auto' })

const { api } = useAdmin()
const form = reactive({ marginPct: '', transportEur: '', rules: [] as { make: string; model: string; marginPct: string }[] })
const saved = ref<PricingSettings | null>(null)
const loading = ref(true)
const saving = ref(false)
const notice = ref<{ kind: 'ok' | 'bad'; text: string } | null>(null)
const sample = ref('10000')

function fill(p: PricingSettings) {
  saved.value = p
  form.marginPct = String(p.marginPct)
  form.transportEur = String(p.transportEur)
  form.rules = p.rules.map((r) => ({ make: r.make, model: r.model, marginPct: String(r.marginPct) }))
  setPricing(p) // this tab's own pages show the new prices without a reload
}

onMounted(async () => {
  try {
    fill(await api<PricingSettings>('/settings/pricing'))
  } catch (err) {
    notice.value = { kind: 'bad', text: adminError(err).message }
  } finally {
    loading.value = false
  }
})

const checked = computed(() => parsePricing(form))
const dirty = computed(() => !!saved.value && (!checked.value || JSON.stringify(checked.value) !== JSON.stringify(saved.value)))
/** The example row: what a car costs on the site with the numbers typed now (not yet saved). */
const example = computed(() => {
  const korea = /^\d{1,8}$/.test(sample.value.trim()) ? Number(sample.value.trim()) : null
  if (korea === null || !checked.value) return null
  const margin = Math.round(korea * checked.value.marginPct / 100)
  return { korea, margin, transport: checked.value.transportEur, total: korea + margin }
})

// A new exception: the make, one of its models (or all of them) and the percentage.
const add = reactive({ make: '', model: '', marginPct: '' })
const models = ref<string[]>([])
const addError = ref('')
watch(() => add.make, async (make) => {
  add.model = ''
  models.value = []
  if (!make) return
  try {
    const res = await $fetch<{ models: string[] }>('/api/models', { query: { marka: make } }) // the site's own list, no Encar call
    if (add.make === make) models.value = res.models
  } catch { /* the make can still get a percentage for all its models */ }
})
const sameRule = (a: { make: string; model: string }, b: { make: string; model: string }) => a.make.toLowerCase() === b.make.toLowerCase() && a.model.toLowerCase() === b.model.toLowerCase()
function addRule() {
  addError.value = ''
  if (!add.make) { addError.value = 'Zgjidhni markën.'; return }
  if (!parsePricing({ marginPct: add.marginPct, transportEur: 0 })) { addError.value = `Shkruani përqindjen: 0–${PRICING_LIMITS.marginPctMax}.`; return }
  if (form.rules.some((r) => sameRule(r, add))) { addError.value = 'Kjo markë ose ky model e ka tashmë përqindjen e vet në listë.'; return }
  if (form.rules.length >= PRICING_LIMITS.rulesMax) { addError.value = `Lista mban më së shumti ${PRICING_LIMITS.rulesMax} rreshta.`; return }
  form.rules.push({ make: add.make, model: add.model, marginPct: add.marginPct })
  form.rules.sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model))
  add.model = ''
  add.marginPct = ''
}
/** Why the list cannot be saved as typed, or null. */
const ruleProblem = computed(() => {
  const bad = form.rules.find((r) => !parsePricing({ marginPct: r.marginPct, transportEur: 0 }))
  return bad ? `Përqindja e ${bad.make}${bad.model ? ` ${bad.model}` : ''} duhet të jetë 0–${PRICING_LIMITS.marginPctMax}.` : null
})

async function save() {
  if (saving.value) return
  if (!checked.value) {
    notice.value = { kind: 'bad', text: ruleProblem.value ?? `Përqindja duhet të jetë 0–${PRICING_LIMITS.marginPctMax}, transporti 0–${formatEur(PRICING_LIMITS.transportEurMax)} pa presje.` }
    return
  }
  saving.value = true
  notice.value = null
  try {
    fill(await api<PricingSettings>('/settings/pricing', { method: 'PUT', body: { ...checked.value } }))
    notice.value = { kind: 'ok', text: 'U ruajt. Çmimet dhe transporti i veturave nga Korea në faqe ndryshuan menjëherë.' }
  } catch (err) {
    notice.value = { kind: 'bad', text: adminError(err).message }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="ad-page">
    <div class="ad-head">
      <h1 class="ad-h1 display">Çmimet</h1>
    </div>
    <p class="muted pr-lead">Si llogaritet çmimi i veturave nga Korea në faqe. Veturat tuaja mbajnë çmimin që e shkruani te secila.</p>

    <p v-if="loading" class="muted" role="status">Duke ngarkuar…</p>
    <form v-else novalidate class="pr-grid" @submit.prevent="save">
      <section class="ad-card" aria-labelledby="s-formula">
        <h2 id="s-formula">Formula</h2>
        <p class="ad-sub">Çmimi në faqe = çmimi në Kore + përqindja. Transporti shfaqet si rresht më vete nën çmim, bashkë me doganën e përafërt.</p>
        <p v-if="notice" id="ad-notice" class="ad-alert" :class="`ad-alert--${notice.kind}`" :role="notice.kind === 'bad' ? 'alert' : 'status'">{{ notice.text }}</p>
        <div class="pr-fields">
          <div class="ad-field">
            <label for="f-marginPct">Përqindja mbi çmimin në Kore</label>
            <span class="ad-unit" data-unit="%"><input id="f-marginPct" v-model.trim="form.marginPct" class="ad-input num" inputmode="decimal" maxlength="5" autocomplete="off" aria-describedby="h-marginPct"></span>
            <span id="h-marginPct" class="ad-hint">Vizitorët nuk e shohin si rresht më vete; është brenda çmimit.</span>
          </div>
          <div class="ad-field">
            <label for="f-transportEur">Transporti deri në Kosovë</label>
            <span class="ad-unit" data-unit="€"><input id="f-transportEur" v-model.trim="form.transportEur" class="ad-input num" inputmode="numeric" maxlength="5" autocomplete="off" aria-describedby="h-transportEur"></span>
            <span id="h-transportEur" class="ad-hint">Nuk hyn në çmim: shfaqet nën të si “+ Transporti deri në Kosovë”.</span>
          </div>
        </div>
        <div class="pr-actions">
          <span class="muted" role="status">{{ saving ? 'Duke ruajtur…' : dirty ? 'Keni ndryshime të paruajtura.' : 'Të gjitha ndryshimet janë ruajtur.' }}</span>
          <button type="submit" class="btn btn-acc" :disabled="saving || !dirty">Ruaj</button>
        </div>
      </section>

      <section class="ad-card pr-rules" aria-labelledby="s-rules">
        <h2 id="s-rules">Përqindje sipas markës ose modelit</h2>
        <p class="ad-sub">Vetura merr përqindjen e modelit të vet; nëse modeli nuk është në listë, atë të markës; nëse as marka nuk është, përqindjen e përgjithshme ({{ form.marginPct || '–' }} %).</p>
        <ul v-if="form.rules.length" class="pr-list">
          <li v-for="(r, i) in form.rules" :key="`${r.make}|${r.model}`">
            <span class="pr-name"><strong>{{ r.make }}</strong> <span :class="{ muted: !r.model }">{{ r.model || 'të gjitha modelet' }}</span></span>
            <span class="ad-unit pr-pct" data-unit="%"><input v-model.trim="r.marginPct" class="ad-input num" inputmode="decimal" maxlength="5" autocomplete="off" :aria-label="`Përqindja për ${r.make} ${r.model || 'të gjitha modelet'}`" :aria-invalid="!parsePricing({ marginPct: r.marginPct, transportEur: 0 })"></span>
            <button type="button" class="btn ad-danger ad-btn-sm" :aria-label="`Hiqe ${r.make} ${r.model || 'të gjitha modelet'}`" @click="form.rules.splice(i, 1)">Hiqe</button>
          </li>
        </ul>
        <p v-else class="muted pr-none">Ende asnjë: të gjitha veturat marrin përqindjen e përgjithshme.</p>
        <div class="pr-add">
          <div class="ad-field">
            <label for="a-make">Marka</label>
            <select id="a-make" v-model="add.make" class="ad-input">
              <option value="">Zgjidh markën</option>
              <option v-for="m in MAKES" :key="m" :value="m">{{ m }}</option>
            </select>
          </div>
          <div class="ad-field">
            <label for="a-model">Modeli</label>
            <select id="a-model" v-model="add.model" class="ad-input" :disabled="!add.make">
              <option value="">Të gjitha modelet</option>
              <option v-for="m in models" :key="m" :value="m">{{ m }}</option>
            </select>
          </div>
          <div class="ad-field">
            <label for="a-pct">Përqindja</label>
            <span class="ad-unit" data-unit="%"><input id="a-pct" v-model.trim="add.marginPct" class="ad-input num" inputmode="decimal" maxlength="5" autocomplete="off" @keydown.enter.prevent="addRule"></span>
          </div>
          <button type="button" class="btn btn-ink pr-add-btn" @click="addRule">Shto në listë</button>
        </div>
        <p v-if="addError" class="ad-err" role="alert">{{ addError }}</p>
        <p class="ad-hint pr-foot">Lista ruhet me butonin “Ruaj” më lart.</p>
      </section>

      <section class="ad-card pr-example" aria-labelledby="s-example">
        <h2 id="s-example">Shembull</h2>
        <p class="ad-sub">Me numrat që i keni shkruar tani.</p>
        <div class="ad-field">
          <label for="f-sample">Çmimi në Kore</label>
          <span class="ad-unit" data-unit="€"><input id="f-sample" v-model.trim="sample" class="ad-input num" inputmode="numeric" maxlength="8" autocomplete="off"></span>
        </div>
        <dl v-if="example" class="pr-sum" aria-live="polite">
          <div><dt>Çmimi në Kore</dt><dd class="num">{{ formatEur(example.korea) }}</dd></div>
          <div><dt>+ {{ checked!.marginPct }} %</dt><dd class="num">{{ formatEur(example.margin) }}</dd></div>
          <div class="pr-total"><dt>Çmimi në faqe</dt><dd class="num display">{{ formatEur(example.total) }}</dd></div>
          <div><dt>Nën çmim: + Transporti deri në Kosovë</dt><dd class="num">{{ formatEur(example.transport) }}</dd></div>
        </dl>
        <p v-else class="muted pr-none">Shkruani numra të saktë për ta parë shembullin.</p>
      </section>
    </form>
  </div>
</template>

<style scoped>
.pr-lead { margin: -6px 0 18px; max-width: 70ch; }
.pr-grid { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 14px; align-items: start; }
.pr-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 16px; margin-top: 16px; }
.pr-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--line); font-size: 14px; }
.pr-actions .btn { min-width: 120px; }
.pr-example .ad-field { margin-top: 16px; }
.pr-sum { margin: 18px 0 0; display: grid; gap: 10px; }
.pr-sum div { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: 14px; }
.pr-sum dt { color: var(--muted); }
.pr-sum dd { margin: 0; font-weight: 600; }
.pr-total { padding-top: 12px; border-top: 1px solid var(--line); }
.pr-total dt { color: var(--ink); font-weight: 600; }
.pr-total dd { font-size: 26px; }
.pr-none { margin: 18px 0 0; font-size: 14px; }
.pr-grid > .ad-card { margin-top: 0; }
.pr-rules { grid-column: 1; }
.pr-example { grid-column: 2; grid-row: 1; }
.pr-list { list-style: none; margin: 0 0 4px; padding: 0; }
.pr-list li { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.pr-name { flex: 1; min-width: 0; overflow-wrap: anywhere; font-size: 15px; }
.pr-pct { width: 110px; flex: none; }
.pr-add { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 110px auto; gap: 12px; align-items: end; margin-top: 18px; }
.pr-add-btn { height: 48px; white-space: nowrap; }
.pr-foot { display: block; margin-top: 12px; font-size: 12.5px; color: var(--muted); }
@media (max-width: 860px) { .pr-grid { grid-template-columns: minmax(0, 1fr); } .pr-example { grid-column: 1; grid-row: auto; } }
@media (max-width: 700px) { .pr-add { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .pr-list li { flex-wrap: wrap; } .pr-name { flex-basis: 100%; } }
@media (max-width: 520px) { .pr-fields { grid-template-columns: minmax(0, 1fr); } .pr-actions { flex-direction: column; align-items: stretch; } }
</style>
