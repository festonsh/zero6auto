<script setup lang="ts">
useSeoMeta({
  title: 'Kontakti · zero6auto',
  description: 'Showroomet dhe zyrat e zero6auto në Kosovë. Telefononi, shkruani në WhatsApp ose lini numrin dhe ju thërrasim ne.',
})

/*
 * Client placeholders: every name, address, number, opening hour and car count below is in
 * [BRACKETS] until the client fills it in. Links (tel:, wa.me) render only once a value is a
 * real number, so nobody is sent to a wrong one. Cities and the showroom/office split are
 * design decisions and stay.
 */
const PHONE = '[TELEFONI]'

/**
 * Keeps only the digits of a phone number the client typed in.
 * @param {string} value Number as written (spaces, +, dashes, brackets allowed).
 * @returns {string} Digits, or '' while the value is still a placeholder.
 */
function digitsOf(value: string): string {
  const d = value.replace(/[\s+()-]/g, '')
  return /^\d{8,15}$/.test(d) ? d : ''
}
/**
 * tel: link for a configured number.
 * @param {string} value Number as written.
 * @returns {string | undefined} The link, or undefined while it is a placeholder.
 */
const telHref = (value: string): string | undefined => (digitsOf(value) ? `tel:+${digitsOf(value)}` : undefined)
/**
 * wa.me link for a configured number.
 * @param {string} value Number as written.
 * @returns {string | undefined} The link, or undefined while it is a placeholder.
 */
const waHref = (value: string): string | undefined => (digitsOf(value) ? `https://wa.me/${digitsOf(value)}` : undefined)

type Kind = 'Showroom' | 'Zyrë'
const PLACES: { city: string; kind: Kind; name: string; addr: string; tel: string; whatsapp: string }[] = [
  { city: 'Prishtinë', kind: 'Showroom', name: '[EMRI]', addr: '[ADRESA]', tel: '[TELEFONI]', whatsapp: '[WHATSAPP]' },
  { city: 'Ferizaj', kind: 'Zyrë', name: '[EMRI]', addr: '[ADRESA]', tel: '[TELEFONI]', whatsapp: '[WHATSAPP]' },
  { city: 'Prizren', kind: 'Showroom', name: '[EMRI]', addr: '[ADRESA]', tel: '[TELEFONI]', whatsapp: '[WHATSAPP]' },
  { city: 'Pejë', kind: 'Zyrë', name: '[EMRI]', addr: '[ADRESA]', tel: '[TELEFONI]', whatsapp: '[WHATSAPP]' },
  { city: 'Gjilan', kind: 'Zyrë', name: '[EMRI]', addr: '[ADRESA]', tel: '[TELEFONI]', whatsapp: '[WHATSAPP]' },
  { city: 'Mitrovicë', kind: 'Zyrë', name: '[EMRI]', addr: '[ADRESA]', tel: '[TELEFONI]', whatsapp: '[WHATSAPP]' },
]

const TOPICS = [
  ['Kam gjetur një veturë', 'Dërgoni kodin në WhatsApp'],
  ['Dua një ofertë', 'Ju thërrasim me propozime'],
  ['Pyetje për transportin', 'Afati, çmimi, dorëzimi'],
  ['Dua të vij në showroom', 'Adresa, orari, vizita'],
] as const
const topic = ref(0)

/**
 * Selects a topic; a status from an earlier attempt no longer applies.
 * @param {number} i Index in TOPICS.
 * @returns {void}
 */
function pickTopic(i: number): void {
  topic.value = i
  status.value = false
}

// Callback form. There is no backend yet: validate, then say so honestly.
const form = reactive({ name: '', phone: '', code: '' })
const errors = reactive({ name: '', phone: '' })
const status = ref(false)
const nameEl = ref<HTMLInputElement | null>(null)
const phoneEl = ref<HTMLInputElement | null>(null)

/**
 * Checks name (not blank) and phone (at least 8 digits) and shows the "not connected yet" notice.
 * Focus moves to the first field with an error.
 * @returns {void}
 */
function submit(): void {
  errors.name = form.name.replace(/[\s\p{Z}\p{C}]+/gu, '') ? '' : 'Shkruani emrin tuaj.'
  const digits = form.phone.replace(/\D/g, '')
  errors.phone = digits.length >= 8 ? '' : 'Numri duhet të ketë të paktën 8 shifra.'
  status.value = !errors.name && !errors.phone
  if (errors.name) nameEl.value?.focus()
  else if (errors.phone) phoneEl.value?.focus()
}

/**
 * Clears a field's error and the status as soon as the visitor edits that field.
 * @param {'name' | 'phone' | 'code'} key Field that changed.
 * @returns {void}
 */
function edited(key: 'name' | 'phone' | 'code'): void {
  if (key !== 'code') errors[key] = ''
  status.value = false
}

const ROOMS = [
  { name: 'Prishtinë–Ferizaj', city: 'Prishtinë', addr: '[ADRESA]' },
  { name: 'Prizren', city: 'Prizren', addr: '[ADRESA]' },
].map((r) => ({
  ...r,
  map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.city)}`,
  hours: [['Hën–Pre', '[ORARI]'], ['E shtunë', '[ORARI]'], ['E diel', '[ORARI]']],
}))
</script>

<template>
  <div>
    <section class="sec-crumb">
      <nav :aria-label="$tr('Vendndodhja')" class="crumb">
        <NuxtLink to="/" class="crumb-a">{{ $tr('Ballina') }}</NuxtLink>
        <span aria-hidden="true">/</span>
        <span aria-current="page" class="crumb-here">{{ $tr('Kontakti') }}</span>
      </nav>
    </section>

    <section class="sec-hero">
      <div class="pg-title">
        <span class="kicker">{{ $tr('Kontakt') }}</span>
        <h1 class="display hero-h">{{ $tr('Zgjidhni me kë') }}<br><span class="muted">{{ $tr('doni të flisni.') }}</span></h1>
      </div>
      <p class="muted hero-lead">{{ $tr('Gjashtë këshilltarë në dy showroome dhe katër zyra. Zgjidhni atë që e keni më afër.') }}</p>
    </section>

    <!-- People and places -->
    <section class="sec-team" :aria-label="$tr('Showroomet dhe zyrat')">
      <ul class="team">
        <li v-for="p in PLACES" :key="p.city" class="card person">
          <div class="person-top">
            <span class="av" :class="{ 'av-dark': p.kind === 'Showroom' }" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>
            </span>
            <span class="kind" :class="{ 'kind-show': p.kind === 'Showroom' }">{{ $tr(p.kind) }}</span>
          </div>
          <div>
            <span class="muted xs">{{ p.city }}</span>
            <strong class="display person-name">{{ p.name }}</strong>
            <span class="muted sm">{{ p.addr }}</span>
          </div>
          <div class="person-cta">
            <a :href="telHref(p.tel)" class="btn btn-soft tel" :aria-label="$tr(`Telefono ${p.city}: ${p.tel}`)">
              <AppIcon name="phone" :size="16" /><span class="num tel-t">{{ p.tel }}</span>
            </a>
            <a
              :href="waHref(p.whatsapp)" class="btn btn-ink" rel="noopener" target="_blank"
              :aria-label="$tr(`WhatsApp ${p.city}${waHref(p.whatsapp) ? '' : `: ${p.whatsapp}`}`)"
            ><AppIcon name="chat" :size="16" /> WhatsApp</a>
          </div>
        </li>
      </ul>
    </section>

    <!-- Topics + callback -->
    <section class="sec-topics">
      <h2 class="display topics-h">{{ $tr('Për çfarë ju duhemi?') }}</h2>
      <div class="topics" role="group" :aria-label="$tr('Tema')">
        <button
          v-for="([l, d], i) in TOPICS" :key="l" type="button" class="topic"
          :aria-pressed="topic === i" @click="pickTopic(i)"
        >
          <span class="num topic-n" aria-hidden="true">0{{ i + 1 }}</span>
          <span class="topic-txt"><strong>{{ $tr(l) }}</strong><span class="topic-d">{{ $tr(d) }}</span></span>
        </button>
      </div>

      <div class="call">
        <div>
          <h3 class="display call-h">{{ $tr('Lini numrin.') }}<br>{{ $tr('Telefonatën e bëjmë ne.') }}</h3>
          <p class="call-p">{{ $tr('Shkruani emrin dhe numrin, dhe një këshilltar ju telefonon. Tema:') }} <strong>{{ $tr(TOPICS[topic]![0]) }}</strong>.</p>
        </div>
        <form class="call-form" novalidate :aria-label="$tr('Na thirrni')" @submit.prevent="submit">
          <div class="f">
            <label for="cb-name" class="f-lab">{{ $tr('Emri') }}</label>
            <input
              id="cb-name" ref="nameEl" v-model="form.name" type="text" autocomplete="name" class="f-in"
              :placeholder="$tr('Emri dhe mbiemri')" :aria-invalid="errors.name ? 'true' : undefined"
              :aria-describedby="errors.name ? 'cb-name-err' : undefined" @input="edited('name')"
            >
            <span v-if="errors.name" id="cb-name-err" class="f-err">{{ errors.name }}</span>
          </div>
          <div class="f">
            <label for="cb-phone" class="f-lab">{{ $tr('Numri i telefonit') }}</label>
            <span class="f-in f-tel" :class="{ 'is-bad': errors.phone }">
              <span class="f-pre" aria-hidden="true">+383</span>
              <input
                id="cb-phone" ref="phoneEl" v-model="form.phone" type="tel" inputmode="tel" autocomplete="tel-national"
                placeholder="44 123 456" :aria-invalid="errors.phone ? 'true' : undefined"
                :aria-describedby="errors.phone ? 'cb-pre cb-phone-err' : 'cb-pre'" @input="edited('phone')"
              >
            </span>
            <span id="cb-pre" class="visually-hidden">{{ $tr('Prefiksi +383') }}</span>
            <span v-if="errors.phone" id="cb-phone-err" class="f-err">{{ errors.phone }}</span>
          </div>
          <div class="f">
            <label for="cb-code" class="f-lab">{{ $tr('Kodi i veturës (opsional)') }}</label>
            <input
              id="cb-code" v-model="form.code" type="text" autocomplete="off" class="f-in"
              :placeholder="$tr('p.sh. HN-48211')" @input="edited('code')"
            >
          </div>
          <button type="submit" class="btn btn-acc call-go">{{ $tr('Më thirrni') }}</button>
          <div role="status" aria-live="polite" class="call-status-slot">
            <p v-if="status" class="call-status">
              {{ $tr('Formulari ende nuk është i lidhur. Na shkruani në WhatsApp ose telefononi') }}
              <a v-if="telHref(PHONE)" :href="telHref(PHONE)" class="num">{{ PHONE }}</a><span v-else class="num">{{ PHONE }}</span>.
            </p>
          </div>
          <span class="call-note">{{ $tr('Duke dërguar formularin pranoni politikën e privatësisë.') }}</span>
        </form>
      </div>
    </section>

    <!-- Showrooms -->
    <section class="sec-rooms" :aria-label="$tr('Showroomet')">
      <div class="rooms">
        <article v-for="r in ROOMS" :key="r.name" class="card room">
          <div class="room-map">
            <svg viewBox="0 0 300 280" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <rect width="300" height="280" class="map-bg" />
              <path d="M-10 190 L120 150 L200 170 L320 110" class="map-road" stroke-width="16" fill="none" />
              <path d="M90 -10 L120 150 L140 300" class="map-road" stroke-width="10" fill="none" />
              <path d="M200 170 L230 300" class="map-road" stroke-width="8" fill="none" />
              <circle cx="120" cy="150" r="26" class="map-acc" opacity=".25" />
              <circle cx="120" cy="150" r="10" class="map-acc" />
            </svg>
            <a :href="r.map" class="map-open" target="_blank" rel="noopener" :aria-label="$tr(`Hap në hartë: ${r.name} (dritare e re)`)">
              <AppIcon name="pin" :size="16" /> {{ $tr('Hap në hartë') }}
            </a>
          </div>
          <div class="room-body">
            <div>
              <span class="muted xs">Showroom</span>
              <h2 class="display room-name">{{ r.name }}</h2>
              <span class="muted sm">{{ r.addr }}</span>
            </div>
            <dl class="hours">
              <div v-for="[k, v] in r.hours" :key="k" class="hour">
                <dt class="muted">{{ $tr(k) }}</dt>
                <dd class="num">{{ $tr(v) }}</dd>
              </div>
            </dl>
            <span class="room-n sm"><strong class="num">{{ $tr('[N] vetura') }}</strong> <span class="muted">{{ $tr('në këtë showroom') }}</span></span>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.xs { font-size: 13px; }
.sm { font-size: 14px; }

.sec-crumb { padding: 28px 32px 0; }
.crumb { display: flex; gap: 8px; align-items: center; font-size: 14px; color: var(--muted); }
.crumb-a { transition: color .15s; }
.crumb-a:hover { color: var(--accent-text); }
.crumb-here { color: var(--ink); }

.sec-hero { padding: 24px 32px 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 40px; align-items: end; }
.hero-h { font-size: clamp(40px, 6.4vw, 92px); }
.hero-lead { margin: 0 0 14px; max-width: 380px; font-size: 17px; }

/* People */
.sec-team { padding: 40px 32px 0; }
.team { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.person { padding: 24px; display: flex; flex-direction: column; gap: 24px; min-width: 0; }
.person > div { min-width: 0; }
.person-top { display: flex; justify-content: space-between; align-items: flex-start; }
.av { width: 64px; height: 64px; border-radius: 999px; display: flex; align-items: center; justify-content: center; background: var(--bg); color: var(--ink); }
.av-dark { background: var(--ink); color: #fff; }
.kind {
  height: 30px; padding: 0 12px; border-radius: var(--r-pill); display: inline-flex; align-items: center;
  font-size: 13px; font-weight: 600; background: var(--bg); color: var(--ink);
}
.kind-show { background: var(--accent-soft); }
.person-name { font-size: 32px; display: block; margin-top: 2px; overflow-wrap: anywhere; }
.person-cta { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; }
.tel { justify-content: flex-start; font-size: 15px; padding: 0 18px; min-width: 0; }
.tel-t { overflow: hidden; text-overflow: ellipsis; }
.person-cta a:not([href]) { cursor: default; }

/* Topics */
.sec-topics { padding: 120px 32px 0; }
.topics-h { font-size: 64px; margin-bottom: 32px; }
.topics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.topic {
  display: flex; flex-direction: column; gap: 28px; align-items: flex-start; text-align: left;
  padding: 24px; border-radius: var(--r-md); border: 0; cursor: pointer;
  background: var(--surface); color: var(--ink); transition: background .15s, color .15s; min-width: 0;
}
.topic:hover { background: var(--surface-2); }
.topic[aria-pressed='true'] { background: var(--ink); color: #fff; }
.topic-n {
  height: 32px; padding: 0 12px; border-radius: var(--r-pill); display: inline-flex; align-items: center;
  font-size: 13px; font-weight: 600; background: var(--bg); color: var(--ink);
}
/* Ink on accent: white on the accent is only 3:1 at this size. */
.topic[aria-pressed='true'] .topic-n { background: var(--accent); color: var(--ink); }
.topic-txt { display: flex; flex-direction: column; min-width: 0; }
.topic-txt strong { font-size: 17px; font-weight: 600; }
.topic-d { font-size: 14px; color: var(--muted); }
.topic[aria-pressed='true'] .topic-d { color: var(--on-dark); }

.call {
  margin-top: 8px; background: var(--ink); color: #fff; border-radius: var(--r-md); padding: 44px;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 56px; align-items: center;
}
.call-h { font-size: 48px; color: #fff; }
.call-p { margin: 16px 0 0; color: var(--muted-dark); max-width: 420px; }
.call-p strong { color: #fff; font-weight: 600; }
.call-form { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.f { display: flex; flex-direction: column; gap: 6px; }
.f-lab { font-size: 13px; color: var(--muted-dark); }
.f-in {
  height: 60px; border-radius: var(--r-sm); border: 2px solid transparent; outline: none; background: var(--ink-2);
  padding: 0 20px; font-size: 17px; font-weight: 600; color: #fff; min-width: 0; width: 100%;
}
.f-in:focus-visible, .f-tel:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
.f-in[aria-invalid='true'], .f-tel.is-bad { border-color: var(--accent); }
.f-in::placeholder, .f-tel input::placeholder { color: var(--muted-dark); font-weight: 500; opacity: 1; }
.f-tel { display: flex; align-items: center; gap: 10px; }
.f-tel input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font-size: 17px; font-weight: 600; color: #fff; }
.f-pre { font-size: 17px; color: var(--muted-dark); }
.f-err { font-size: 14px; font-weight: 600; color: var(--accent); }
.call-go { margin-top: 8px; height: 60px; font-size: 16px; }
.call-status-slot:empty { display: none; }
.call-status { margin: 0; padding: 14px 16px; border-radius: 12px; background: var(--ink-2); color: #fff; font-size: 14px; border-left: 3px solid var(--accent); }
.call-status a { text-decoration: underline; }
.call-note { font-size: 13px; color: var(--muted-dark); }

/* Showrooms */
.sec-rooms { padding: 12px var(--pad-x) 0; }
.rooms { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.room { padding: 12px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.room-map { position: relative; border-radius: 12px; overflow: hidden; min-height: 280px; background: var(--ink); }
.room-map svg { position: absolute; inset: 0; }
.map-bg { fill: var(--ink-2); }
.map-road { stroke: var(--ink-3); }
.map-acc { fill: var(--accent); }
.map-open {
  position: absolute; left: 12px; bottom: 12px; height: 34px; padding: 0 14px; border-radius: var(--r-pill);
  background: #fff; display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600;
  color: var(--ink); transition: color .15s;
}
.map-open:hover { color: var(--accent-text); }
.room-body { padding: 16px 12px 12px 4px; display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.room-name { font-size: 30px; display: block; }
.hours { margin: 0; display: flex; flex-direction: column; font-size: 14px; }
.hour { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); }
.hour dd { margin: 0; font-weight: 600; }
.room-n { margin-top: auto; }
.room-n strong { font-weight: 600; }

@media (max-width: 1100px) {
  .topics-h { font-size: 50px; }
  .team { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .topics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .call { grid-template-columns: minmax(0, 1fr); gap: 40px; }
  .rooms { grid-template-columns: minmax(0, 1fr); }
  .sec-topics { padding-top: 72px; }
}
@media (max-width: 680px) {
  .sec-crumb { padding: 28px var(--pad-x) 0; }
  .sec-hero { grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 24px var(--pad-x) 0; }
  .hero-lead { font-size: 16px; margin: 0; }
  .sec-team, .sec-topics { padding-left: 12px; padding-right: 12px; }
  .sec-team { padding-top: 28px; }
  .team { grid-template-columns: minmax(0, 1fr); }
  .person { padding: 22px; }
  .person-name { font-size: 24px; }
  .sec-topics { padding-top: 40px; }
  .topics-h { font-size: 34px; margin-bottom: 20px; }
  .topic { padding: 18px; gap: 20px; border-radius: 12px; }
  .topic-txt strong { font-size: 16px; }
  .call { padding: 24px; gap: 28px; }
  .call-h { font-size: 30px; }
  .f-in, .f-tel input, .f-pre { font-size: 16px; }
  .f-in { padding: 0 16px; }
  .sec-rooms { padding: 12px var(--pad-x) 0; }
  .room { grid-template-columns: minmax(0, 1fr); }
  .room-map { min-height: 200px; }
  .room-body { padding: 8px 10px 10px; }
  .room-name { font-size: 22px; }
}
</style>
