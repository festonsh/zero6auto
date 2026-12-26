<script setup lang="ts">
useSeoMeta({
  title: 'Gjurmo veturën · zero6auto',
  description: 'Shihni ku është anija që e sjell veturën tuaj nga Koreja deri në Durrës: nisja, deti, dogana dhe dorëzimi.',
})

/**
 * Client placeholder: the WhatsApp number in international form, digits only (e.g. 38344123456).
 * While it is still "[WHATSAPP]" the links render without an href, so nobody is sent to a wrong number.
 */
const WHATSAPP = '[WHATSAPP]'

/**
 * Builds a wa.me link from a configured number.
 * @param {string} value Number as the client fills it in (spaces, + and dashes allowed).
 * @returns {string | undefined} The link, or undefined while the value is not a real number.
 */
function waHref(value: string): string | undefined {
  const digits = value.replace(/[\s+()-]/g, '')
  return /^\d{8,15}$/.test(digits) ? `https://wa.me/${digits}` : undefined
}
const waLink = waHref(WHATSAPP)

// Search box: two input modes from the design.
type Mode = 'vin' | 'code'
const MODES: { id: Mode; label: string; field: string; max: number; placeholder: string; hint: string }[] = [
  { id: 'vin', label: 'Numri i shasisë (VIN)', field: 'Numri i shasisë (VIN)', max: 17, placeholder: 'KMHD841CBMU123456', hint: 'Shembull: KMHD841CBMU123456' },
  { id: 'code', label: 'Kodi i porosisë', field: 'Kodi i porosisë', max: 8, placeholder: 'HN-48211', hint: 'E gjeni në kontratë dhe në SMS-in e konfirmimit' },
]
const mode = ref<Mode>('vin')
const current = computed(() => MODES.find((m) => m.id === mode.value)!)
const value = ref('')
const error = ref('')
const submitted = ref(false)

/** VIN: 17 characters, letters without I, O, Q. Order code: two letters, dash, five digits (HN-48211). */
const PATTERNS: Record<Mode, RegExp> = {
  vin: /^[A-HJ-NPR-Z0-9]{17}$/,
  code: /^[A-Z]{2}-\d{5}$/,
}
const ERRORS: Record<Mode, { empty: string; format: string }> = {
  vin: { empty: 'Shkruani numrin e shasisë (VIN).', format: 'VIN-i ka 17 shenja: shkronja dhe shifra, pa I, O dhe Q.' },
  code: { empty: 'Shkruani kodin e porosisë.', format: 'Kodi ka formën HN-48211: dy shkronja, vizë dhe pesë shifra.' },
}

/**
 * Switches between VIN and order code and clears what belonged to the other mode.
 * @param {Mode} next Mode the visitor picked.
 * @returns {void}
 */
function pickMode(next: Mode): void {
  if (mode.value === next) return
  mode.value = next
  value.value = ''
  error.value = ''
  submitted.value = false
}

/**
 * Normalises typing: upper case, no spaces (VINs are often pasted with spaces).
 * @param {Event} e Input event of the code field.
 * @returns {void}
 */
function onInput(e: Event): void {
  const el = e.target as HTMLInputElement
  value.value = el.value.toUpperCase().replace(/\s+/g, '').slice(0, current.value.max)
  if (el.value !== value.value) el.value = value.value
  error.value = ''
  submitted.value = false
}

/**
 * Validates the code. There is no tracking backend yet, so a valid code gets an honest
 * "coming soon" message instead of a result.
 * @returns {void}
 */
function track(): void {
  const v = value.value
  if (!v) error.value = ERRORS[mode.value].empty
  else if (!PATTERNS[mode.value].test(v)) error.value = ERRORS[mode.value].format
  else error.value = ''
  submitted.value = !error.value
}

const describedBy = computed(() => ['track-hint', error.value ? 'track-err' : ''].filter(Boolean).join(' '))

// Sample shipment from the design. Shown as a labelled demo, never as a real order.
const SAMPLE = {
  car: 'Kia Sportage 1.6T Hybrid',
  ids: 'HN-48211 · KNAPU81GBP7•••••',
  updated: 'Përditësuar para 2 orësh',
  from: { name: 'Incheon', note: 'Nisur 21.11' },
  to: { name: 'Durrës', note: 'Mbërrin ≈ 20.12' },
  ship: [['Anija', 'MV Morning Carina'], ['Pozicioni', '18.4°N 39.9°E'], ['Shpejtësia', '16.2 nyje'], ['Mbërrin në Durrës', '≈ 20 dhjetor']],
  steps: [
    ['Blerë në ankand', 'Encar, Seul', '12.11'],
    ['Inspektuar në 142 pika', 'Raporti u dërgua me email', '14.11'],
    ['Ngarkuar në anije', 'Porti Incheon, kuverta 4', '21.11'],
    ['Në det', 'Deti i Kuq, drejt kanalit të Suezit', 'tani'],
    ['Dogana në Kosovë', 'Terminali doganor, Prishtinë', '≈ 24.12'],
    ['Dorëzimi', 'Showroom Prishtinë–Ferizaj', '≈ 28.12'],
  ],
  now: 3,
  docs: ['Kontrata e blerjes', 'Raporti i inspektimit', 'Bill of Lading', 'Fatura (Invoice)'],
}
const STATE_LABEL = (i: number) => (i < SAMPLE.now ? 'kryer' : i === SAMPLE.now ? 'tani' : 'në pritje')

const HOW = [
  ['01', 'Merrni kodin', 'Pas porosisë ju dërgojmë VIN-in dhe kodin HN me SMS dhe email.'],
  ['02', 'Ndiqni anijen', 'Pozicionin e marrim nga sistemi AIS i anijes, disa herë në ditë.'],
  ['03', 'Ju njoftojmë ne', 'Në çdo etapë merrni mesazh: nisja, Suezi, Durrësi, dogana, dorëzimi.'],
]
</script>

<template>
  <div>
    <!-- Hero + search -->
    <section class="sec-edge">
      <div class="hero">
        <div class="hero-txt">
          <span class="kicker kicker--dark">{{ $tr('Gjurmo veturën') }}</span>
          <h1 class="display hero-h">{{ $tr('Vetura juaj') }}<br><span class="acc">{{ $tr('është në rrugë.') }}</span></h1>
          <p class="hero-lead">{{ $tr('Me numrin e shasisë (VIN) ose kodin e porosisë shihni ku ndodhet anija dhe kur pritet në Durrës.') }}</p>
        </div>

        <form class="find" novalidate aria-labelledby="find-h" @submit.prevent="track">
          <h2 id="find-h" class="display find-h">{{ $tr('Gjeni veturën') }}</h2>
          <div class="modes" role="group" :aria-label="$tr('Kërko me')">
            <button
              v-for="m in MODES" :key="m.id" type="button" class="mode"
              :aria-pressed="mode === m.id" @click="pickMode(m.id)"
            >{{ $tr(m.label) }}</button>
          </div>
          <div class="field-wrap">
            <label for="track-code" class="field-lab">{{ $tr(current.field) }}</label>
            <span class="field" :class="{ 'is-bad': error }">
              <input
                id="track-code" :value="value" type="text" inputmode="text" autocomplete="off" autocapitalize="characters"
                spellcheck="false" :maxlength="current.max" :placeholder="$tr(current.placeholder)"
                :aria-invalid="error ? 'true' : undefined" :aria-describedby="describedBy" @input="onInput"
              >
              <span class="num count" aria-hidden="true">{{ value.length }}/{{ current.max }}</span>
            </span>
            <span id="track-hint" class="field-hint">{{ $tr(current.hint) }}</span>
            <span id="track-err" class="field-err" aria-live="polite">
              <template v-if="error">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></svg>
                {{ $tr(error) }}
              </template>
            </span>
          </div>
          <button type="submit" class="btn btn-acc go">{{ $tr('Gjurmo veturën') }}</button>
          <div role="status" aria-live="polite" class="status-slot">
            <p v-if="submitted" class="status">
              <AppIcon name="chat" :size="18" />
              <span>
                {{ $tr('Gjurmimi online aktivizohet së shpejti. Për gjendjen e porosisë suaj na shkruani në WhatsApp') }}<template v-if="!waLink"> ({{ WHATSAPP }})</template>.
                <a v-if="waLink" :href="waLink" class="status-link" rel="noopener" target="_blank">{{ $tr('Hap WhatsApp') }}</a>
              </span>
            </p>
          </div>
          <div class="find-foot">
            <span>{{ $tr('Pozicioni i anijes do të përditësohet disa herë në ditë.') }}</span>
            <a v-if="waLink" :href="waLink" class="link" rel="noopener" target="_blank">{{ $tr('Na shkruani në WhatsApp') }}</a>
            <span v-else class="find-wa">WhatsApp: {{ WHATSAPP }}</span>
          </div>
        </form>
      </div>
    </section>

    <!-- Sample shipment -->
    <section class="sec-edge sec-tight" aria-labelledby="sample-h">
      <h2 id="sample-h" class="visually-hidden">{{ $tr('Shembull i një dërgese') }}</h2>
      <div class="result">
        <div class="map">
          <div class="map-top">
            <span class="badge">{{ $tr('Shembull') }}</span>
            <span class="map-pill"><span class="dot-ok" aria-hidden="true" />{{ SAMPLE.updated }}</span>
          </div>
          <div class="map-stage">
            <svg viewBox="70 115 780 380" preserveAspectRatio="xMidYMid meet" role="img" :aria-label="$tr(`Rruga e anijes: nga ${SAMPLE.from.name} deri në ${SAMPLE.to.name}. Anija është në det.`)">
              <path d="M130 250 C 220 330, 300 420, 420 440 S 640 420, 700 330 S 760 210, 790 180" fill="none" class="route-todo" stroke-width="2" stroke-dasharray="4 8" />
              <path class="route-done" d="M790 180 C 770 210, 740 280, 700 330 S 560 450, 420 440" fill="none" stroke-width="3" stroke-linecap="round" />
              <circle cx="790" cy="180" r="8" class="fill-acc" />
              <circle cx="130" cy="250" r="16" fill="#fff" />
              <circle cx="130" cy="250" r="6" class="fill-ink" />
              <g class="ship-mk">
                <circle class="ship-halo fill-acc" cx="420" cy="440" r="22" />
                <circle class="ship-dot" cx="420" cy="440" r="10" fill="#fff" />
              </g>
              <text class="lbl-from" x="842" y="122" text-anchor="end">
                <tspan class="m-name" x="842">{{ SAMPLE.from.name }}</tspan>
                <tspan class="m-note" x="842" dy="1.45em">{{ $tr(SAMPLE.from.note) }}</tspan>
              </text>
              <text class="lbl-to" x="62" y="186">
                <tspan class="m-name" x="62">{{ SAMPLE.to.name }}</tspan>
                <tspan class="m-note" x="62" dy="1.45em">{{ $tr(SAMPLE.to.note) }}</tspan>
              </text>
            </svg>
          </div>
          <dl class="ship">
            <div v-for="[k, v] in SAMPLE.ship" :key="k">
              <dt>{{ $tr(k) }}</dt>
              <dd class="num">{{ $tr(v) }}</dd>
            </div>
          </dl>
        </div>

        <div class="sum">
          <div class="sum-head">
            <span class="thumb" aria-hidden="true">
              <svg width="56" height="32" viewBox="0 0 56 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22v-5l6-2 7-7h18l9 7 7 2v5h-5M14 22H9M42 22H19" /><circle cx="14" cy="23" r="4.5" /><circle cx="42" cy="23" r="4.5" /></svg>
            </span>
            <span class="sum-id">
              <span class="badge badge-sm">{{ $tr('Shembull') }}</span>
              <strong class="display sum-name">{{ SAMPLE.car }}</strong>
              <span class="num muted sm">{{ SAMPLE.ids }}</span>
            </span>
          </div>

          <ol class="steps">
            <li v-for="([l, d, date], i) in SAMPLE.steps" :key="l" class="step" :aria-current="i === SAMPLE.now ? 'step' : undefined">
              <span class="sdot" :class="i < SAMPLE.now ? 'is-done' : i === SAMPLE.now ? 'is-now' : 'is-next'" aria-hidden="true">
                <AppIcon v-if="i < SAMPLE.now" name="check" :size="16" />
                <svg v-else-if="i === SAMPLE.now" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
                  <path d="M12 3v3M6 11V6h12v5M6 17l-3-5 9-3 9 3-3 5M12 9v7M3 20q2 1 4.5-1 4.5 3 9 0 2.5 2 4.5 1" />
                </svg>
              </span>
              <span class="stxt">
                <strong :class="{ 'is-future': i > SAMPLE.now }">{{ $tr(l) }}<span class="visually-hidden"> ({{ $tr(STATE_LABEL(i)) }})</span></strong>
                <span class="muted sm">{{ $tr(d) }}</span>
              </span>
              <span class="num muted sm sdate">{{ $tr(date) }}</span>
            </li>
          </ol>

          <h3 class="docs-title">{{ $tr('Dokumentet') }}</h3>
          <ul class="docs" :aria-label="$tr('Dokumentet e porosisë (shembull)')">
            <li v-for="d in SAMPLE.docs" :key="d" class="doc">
              <AppIcon name="doc" :size="18" class="doc-ico" />{{ $tr(d) }}
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- How it works -->
    <section class="sec-how">
      <h2 class="display how-h">{{ $tr('Tri gjëra që duhet t\'i dini') }}</h2>
      <ol class="how">
        <li v-for="[n, t, d] in HOW" :key="n" class="card how-card">
          <span class="num how-n" aria-hidden="true">{{ n }}</span>
          <div>
            <strong class="display how-t">{{ t }}</strong>
            <p class="muted how-d">{{ $tr(d) }}</p>
          </div>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.acc { color: var(--accent); }
.sm { font-size: 14px; }

.sec-edge { padding: 16px 16px 0; }
.sec-tight { padding-top: 12px; }

/* Hero */
.hero {
  background: var(--ink); color: #fff; border-radius: var(--r-lg); padding: 72px 56px;
  display: grid; grid-template-columns: minmax(0, 1fr) 520px; gap: 64px; align-items: center;
}
.hero-h { font-size: clamp(40px, 6.4vw, 92px); color: #fff; margin-top: 18px; }
.hero-lead { margin: 22px 0 0; font-size: 18px; color: var(--on-dark); max-width: 480px; }

.find {
  background: var(--surface); color: var(--ink); border-radius: var(--r-md); padding: 32px;
  display: flex; flex-direction: column; gap: 16px; min-width: 0;
}
.find-h { font-size: 32px; }
.modes { display: flex; padding: 5px; border-radius: var(--r-pill); background: var(--bg); align-self: flex-start; max-width: 100%; }
.mode {
  height: 40px; padding: 0 18px; border-radius: var(--r-pill); border: 0; cursor: pointer;
  font-size: 14px; font-weight: 600; background: transparent; color: var(--ink); white-space: nowrap;
  transition: background .15s, color .15s;
}
.mode[aria-pressed='true'] { background: var(--ink); color: #fff; }
.field-wrap { display: flex; flex-direction: column; gap: 8px; }
.field-lab, .field-hint { font-size: 13px; color: var(--muted); }
.field {
  display: flex; align-items: center; gap: 12px; height: 64px; border-radius: var(--r-sm);
  background: var(--bg); padding: 0 20px; border: 2px solid transparent;
}
.field:focus-within { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
.field.is-bad { border-color: var(--accent-strong); }
.field input {
  flex: 1; min-width: 0; border: 0; outline: none; background: transparent;
  font-size: 20px; font-weight: 600; letter-spacing: 0.04em; color: var(--ink);
}
.field input::placeholder { color: var(--muted); font-weight: 500; opacity: 1; }
.count { font-size: 13px; color: var(--muted); }
.field-err:empty { display: none; }
.field-err { display: flex; align-items: flex-start; gap: 8px; font-size: 14px; font-weight: 600; color: var(--ink); }
.field-err svg { color: var(--accent-hover); margin-top: 2px; flex-shrink: 0; }
.go { height: 60px; font-size: 16px; }
.status-slot:empty { display: none; }
.status {
  margin: 0; display: flex; gap: 10px; align-items: flex-start; padding: 14px 16px;
  border-radius: 12px; background: var(--accent-soft); color: var(--ink); font-size: 14px;
}
.status svg { margin-top: 1px; }
.status-link { font-weight: 600; text-decoration: underline; margin-left: 4px; }
.find-foot { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px 16px; font-size: 13px; color: var(--muted); }
.find-foot .link, .find-wa { color: var(--ink); font-weight: 600; }

/* Sample result */
.result { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 12px; }
.map {
  position: relative; min-height: 560px; border-radius: var(--r-lg); overflow: hidden; color: #fff;
  background-color: var(--ink);
  background-image: radial-gradient(circle at 2px 2px, var(--ink-3) 1.2px, transparent 1.3px);
  background-size: 22px 22px;
  display: flex; flex-direction: column; padding: 28px; gap: 16px;
}
.map-top { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; position: relative; z-index: 1; }
.badge {
  height: 32px; padding: 0 14px; border-radius: var(--r-pill); display: inline-flex; align-items: center;
  background: var(--accent-soft); color: var(--ink); font-size: 13px; font-weight: 700; letter-spacing: .02em;
}
.badge-sm { height: 26px; padding: 0 10px; font-size: 12px; align-self: flex-start; margin-bottom: 6px; }
.map-pill {
  height: 40px; padding: 0 16px; border-radius: var(--r-pill); background: var(--ink-2);
  display: inline-flex; align-items: center; gap: 10px; font-size: 14px;
}
.dot-ok { width: 8px; height: 8px; border-radius: 999px; background: var(--ok); }
.map-stage { position: relative; flex: 1; min-height: 0; }
.map-stage svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.route-done { stroke: var(--accent); }
.route-todo { stroke: var(--muted); opacity: .75; }
.fill-acc { fill: var(--accent); }
.fill-ink { fill: var(--ink); }
.m-name { fill: #fff; font-family: var(--display); font-weight: 600; font-size: 30px; letter-spacing: -0.035em; }
.m-note { fill: var(--muted-dark); font-family: var(--body); font-size: 15px; font-variant-numeric: tabular-nums; }
.ship-halo { opacity: .25; transform-box: fill-box; transform-origin: center; animation: halo 2.6s ease-out infinite; }
.ship-mk { animation: bob 4s ease-in-out infinite; }
@keyframes halo { 0% { transform: scale(.7); opacity: .45; } 100% { transform: scale(1.9); opacity: 0; } }
@keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
@media (prefers-reduced-motion: reduce) {
  .ship-mk, .ship-halo { animation: none; }
}
dl.ship {
  margin: 0; position: relative; z-index: 1;
  background: var(--ink-2); border-radius: 12px; padding: 22px 24px;
  display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px;
}
dl.ship div { display: flex; flex-direction: column; min-width: 0; }
dl.ship dt { font-size: 13px; color: var(--muted-dark); }
dl.ship dd { margin: 0; font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }

.sum { background: var(--surface); border-radius: var(--r-lg); padding: 32px; display: flex; flex-direction: column; gap: 22px; min-width: 0; }
.sum-head { display: grid; grid-template-columns: 68px minmax(0, 1fr); gap: 16px; align-items: center; padding-bottom: 20px; border-bottom: 1px solid var(--line); }
.thumb { height: 68px; border-radius: var(--r-md); background: var(--ink); color: var(--surface); display: grid; place-items: center; }
.thumb svg { width: 72%; }
.sum-id { display: flex; flex-direction: column; align-items: start; gap: 4px; overflow-wrap: anywhere; }
.sum-name { font-size: 24px; line-height: 1.1; }
.steps { list-style: none; margin: -10px 0; padding: 0; }
.step { position: relative; display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 0; }
.step:where(:not(:last-child))::before {
  content: ''; position: absolute; left: 15px; top: 50%; height: 100%;
  border-left: 2px solid var(--ink);
}
.step[aria-current]::before, .step[aria-current] ~ .step::before { border-color: var(--line); border-style: none none none dashed; }
.step[aria-current] { background: var(--accent-soft); border-radius: var(--r-sm); margin-inline: -10px; padding-inline: 10px; }
.step[aria-current]::before { left: 25px; }
.sdot { position: relative; width: 28px; height: 28px; border-radius: 50%; justify-self: center; display: grid; place-items: center; color: var(--surface); }
.sdot.is-done { background: var(--ink); }
.sdot.is-now { background: var(--accent-strong); width: 32px; height: 32px; }
.sdot.is-next { background: var(--surface); border: 2px solid var(--line); width: 14px; height: 14px; }
.stxt { display: flex; flex-direction: column; min-width: 0; }
.stxt strong { font-size: 16px; font-weight: 600; }
.stxt strong.is-future { color: var(--muted); }
.sdate { white-space: nowrap; font-weight: 500; }
.step[aria-current] .sdate { background: var(--surface); color: var(--accent-text); padding: 3px 9px; border-radius: var(--r-sm); font-weight: 700; }
.docs-title { margin: auto 0 -10px; border-top: 1px solid var(--line); padding-top: 16px; font-size: 16px; }
.docs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.doc { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 10px; background: var(--surface-2); font-size: 14px; min-width: 0; overflow-wrap: anywhere; }
.doc-ico { color: var(--muted); }

/* How it works */
.sec-how { padding: 120px var(--pad-x) 0; }
.how-h { font-size: 64px; margin-bottom: 32px; }
.how { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.how-card { padding: 28px; display: flex; flex-direction: column; gap: 40px; }
.how-n {
  align-self: flex-start; height: 32px; padding: 0 12px; border-radius: var(--r-pill); background: var(--bg);
  display: inline-flex; align-items: center; font-size: 13px; font-weight: 600;
}
.how-t { font-size: 28px; }
.how-d { margin: 8px 0 0; }

@media (max-width: 1100px) {
  .hero { grid-template-columns: minmax(0, 1fr); gap: 40px; padding: 48px 40px; }
  .how-h { font-size: 50px; }
  dl.ship { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .how { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sec-how { padding-top: 88px; }
}
@media (max-width: 680px) {
  .sec-edge { padding-left: 12px; padding-right: 12px; }
  .hero { padding: 28px 20px; border-radius: 14px; gap: 32px; }
  .hero-lead { font-size: 16px; }
  .find { padding: 22px; }
  .find-h { font-size: 24px; }
  .modes { overflow-x: auto; scrollbar-width: none; }
  .mode { flex: 0 0 auto; padding: 0 14px; }
  .field { padding: 0 16px; }
  .field input { font-size: 17px; letter-spacing: 0.02em; }
  .result { grid-template-columns: minmax(0, 1fr); }
  .map { min-height: 0; padding: 20px; border-radius: 14px; }
  .map-stage { flex: none; aspect-ratio: 780 / 380; }
  .m-name { font-size: 58px; }
  .m-note { font-size: 30px; }
  .lbl-from { transform: translateY(-14px); }
  .lbl-to { transform: translateY(-44px); }
  dl.ship { padding: 18px; gap: 14px; border-radius: 12px; }
  dl.ship dd { font-size: 16px; }
  .sum { padding: 22px; border-radius: 14px; }
  .sum-head { grid-template-columns: 50px minmax(0, 1fr); gap: 12px; }
  .thumb { height: 50px; }
  .step { gap: 8px; }
  .sum-name { font-size: 20px; }
  .docs { grid-template-columns: minmax(0, 1fr); }
  .sec-how { padding: 40px var(--pad-x) 0; }
  .how-h { font-size: 34px; margin-bottom: 20px; }
  .how { grid-template-columns: minmax(0, 1fr); }
  .how-card { padding: 22px; gap: 28px; }
  .how-t { font-size: 22px; }
}
</style>
