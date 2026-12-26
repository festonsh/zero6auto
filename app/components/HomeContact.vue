<script setup lang="ts">
/**
 * Home, contact: the visitor picks what it is about from a plain numbered list (rows never change size) and leaves a phone number on one
 * large line. The form has no backend yet, so it never says "sent": it says honestly that it is not connected.
 */
const TOPICS = [
  { l: 'Kam gjetur një veturë', d: 'Dërgoni linkun në WhatsApp' },
  { l: 'Dua një ofertë', d: 'Ju thërrasim me çmime' },
  { l: 'Pyetje për transportin', d: 'Afati, porti, dokumentet' },
  { l: 'Dua të vij në showroom', d: 'Adresa, orari, vizita' },
]
const OFFICES = ['Prishtinë', 'Ferizaj', 'Prizren', 'Pejë', 'Gjilan']
const topic = ref(0)
const phone = ref('')
const callback = ref<'idle' | 'invalid' | 'unwired'>('idle')

/**
 * Accepts a local number: digits with optional spaces, dashes, slashes or brackets,
 * 8 to 12 digits in total (the +383 prefix is shown separately).
 * @param value What the visitor typed.
 * @returns whether the number has a usable format
 */
function isPhone(value: string): boolean {
  const v = value.trim()
  const digits = v.replace(/\D/g, '')
  return /^[\d\s\-/()]+$/.test(v) && digits.length >= 8 && digits.length <= 12
}
/** Validates the number and tells the visitor honestly that the form is not connected yet. */
function submitCallback() {
  callback.value = isPhone(phone.value) ? 'unwired' : 'invalid'
}
watch(phone, () => { if (callback.value === 'invalid') callback.value = 'idle' })
</script>

<template>
  <section id="kontakt" class="section ct" aria-labelledby="ct-h">
    <div class="ct-card">
      <div class="ct-left">
        <h2 id="ct-h" class="display h-lg">{{ $tr('Si mund') }}<br>{{ $tr('t’ju ndihmojmë?') }}</h2>
        <ul class="ct-topics" role="group" :aria-label="$tr('Tema e bisedës')">
          <li v-for="(t, i) in TOPICS" :key="t.l">
            <button type="button" class="ct-topic" :aria-pressed="topic === i" @click="topic = i">
              <span class="num ct-n">0{{ i + 1 }}</span>
              <span class="ct-topic-t">{{ $tr(t.l) }}</span>
              <span class="ct-topic-d">{{ $tr(t.d) }}</span>
            </button>
          </li>
        </ul>
      </div>

      <form class="ct-form" novalidate aria-labelledby="cb-title" @submit.prevent="submitCallback">
        <h3 id="cb-title" class="display ct-form-t">{{ $tr('Lini numrin,') }}<br>{{ $tr('ju thërrasim ne.') }}</h3>
        <p class="ct-lead">{{ $tr('Tema:') }} <strong>{{ $tr(TOPICS[topic]!.l) }}</strong>{{ $tr('. Zakonisht kthehemi brenda 30 minutash gjatë orarit të punës.') }}</p>
        <div class="ct-line" :class="{ bad: callback === 'invalid' }">
          <label for="cb-phone" class="visually-hidden">{{ $tr('Numri i telefonit') }}</label>
          <span class="display ct-pre" aria-hidden="true">+383</span>
          <input
            id="cb-phone" v-model="phone" class="display" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="44 123 456"
            :aria-invalid="callback === 'invalid'" aria-describedby="cb-note cb-privacy"
          >
          <button type="submit" class="ct-go"><span>{{ $tr('Më thirrni') }}</span><AppIcon name="arrow" :size="18" /></button>
        </div>
        <p id="cb-note" class="ct-note" :class="{ err: callback === 'invalid' }" aria-live="polite">
          <template v-if="callback === 'invalid'">{{ $tr('Shkruani një numër të vlefshëm, me të paktën 8 shifra.') }}</template>
          <template v-else-if="callback === 'unwired'">{{ $tr('Formulari ende nuk është i lidhur. Na shkruani në WhatsApp ose telefononi [TELEFONI].') }}</template>
        </p>
        <span id="cb-privacy" class="ct-privacy">{{ $tr('Duke dërguar numrin pranoni politikën e privatësisë.') }}</span>
      </form>

      <div class="ct-foot">
        <div class="ct-foot-col">
          <span class="ct-foot-k">{{ $tr('Zyret') }}</span>
          <ul class="ct-offices" :aria-label="$tr('Zyret')">
            <li v-for="o in OFFICES" :key="o">{{ $tr(o) }}</li>
          </ul>
        </div>
        <div class="ct-foot-col">
          <span class="ct-foot-k">Showroom Prishtinë–Ferizaj</span>
          <span>{{ $tr('[ADRESA] · Hën–Sht 09–19') }}</span>
        </div>
        <NuxtLink to="/kontakt" class="link ct-more">{{ $tr('Të gjitha kontaktet') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* One card, two columns, ruled like a sheet of writing paper: no boxes inside boxes */
.ct-card { border-radius: var(--r-lg); background: var(--surface); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.ct-left { padding: 56px 56px 48px; display: flex; flex-direction: column; gap: 40px; min-width: 0; }
.ct-topics { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.ct-topics li { border-bottom: 1px solid var(--line); }
.ct-topic {
  position: relative; width: 100%; min-height: 84px; padding: 16px 44px 16px 0; border: 0; background: none; cursor: pointer; text-align: left; color: var(--muted);
  display: grid; grid-template-columns: 44px minmax(0, 1fr); column-gap: 4px; row-gap: 4px; align-items: baseline; transition: color .2s;
}
.ct-n { font-size: 13px; font-weight: 600; letter-spacing: .06em; }
.ct-topic-t { font-family: var(--display); font-size: 24px; font-weight: 600; letter-spacing: -0.03em; line-height: 1.15; overflow-wrap: anywhere; }
/* Every row keeps its description and its height: choosing a topic changes colours only, nothing moves. */
.ct-topic-d { grid-column: 2; font-size: 15px; color: var(--muted); }
.ct-topic::after { /* the mark of the chosen row */
  content: ''; position: absolute; right: 6px; top: 50%; width: 10px; height: 10px; margin-top: -5px; border-radius: var(--r-pill); background: var(--accent-strong);
  transform: scale(0); transition: transform .3s cubic-bezier(.3,1.6,.5,1);
}
.ct-topic:hover { color: var(--ink); }
.ct-topic[aria-pressed='true'] { color: var(--ink); }
.ct-topic[aria-pressed='true'] .ct-n { color: var(--accent-text); }
.ct-topic[aria-pressed='true']::after { transform: scale(1); }
.ct-topic:focus-visible { outline-offset: -2px; }

.ct-form { padding: 56px 56px 48px; border-left: 1px solid var(--line); display: flex; flex-direction: column; justify-content: center; gap: 14px; min-width: 0; }
.ct-form-t { font-size: clamp(30px, 3.4vw, 48px); }
.ct-lead { margin: 0; font-size: 16px; color: var(--muted); max-width: 440px; }
.ct-lead strong { color: var(--ink); font-weight: 600; }
/* The number is written on a line, not in a box */
.ct-line { margin-top: 26px; display: flex; align-items: center; gap: 14px; padding-bottom: 12px; border-bottom: 2px solid var(--ink); transition: border-color .2s; }
.ct-line.bad { border-color: var(--accent-strong); }
.ct-pre { font-size: clamp(26px, 2.6vw, 38px); color: var(--muted); }
.ct-line input {
  flex: 1; min-width: 0; border: 0; background: none; padding: 4px 0; font-size: clamp(26px, 2.6vw, 38px); font-weight: 600; letter-spacing: -0.03em; color: var(--ink);
}
.ct-line input::placeholder { color: #B4B8B3; }
.ct-line input:focus-visible { outline: none; }
.ct-line:focus-within { border-color: var(--accent-strong); box-shadow: 0 2px 0 0 var(--accent-strong); }
.ct-go {
  flex-shrink: 0; height: 52px; padding: 0 8px 0 22px; border: 0; border-radius: var(--r-pill); background: var(--ink); color: #fff; cursor: pointer;
  display: inline-flex; align-items: center; gap: 12px; font-size: 15px; font-weight: 600; transition: background .2s;
}
.ct-go :deep(svg) { width: 36px; height: 36px; padding: 9px; border-radius: var(--r-pill); background: #fff; color: var(--ink); transition: transform .3s cubic-bezier(.2,.8,.2,1); }
.ct-go:hover { background: var(--accent-strong); }
.ct-go:hover :deep(svg) { transform: translateX(3px); }
.ct-note { margin: 0; min-height: 1.5em; font-size: 14px; color: var(--muted); }
.ct-note.err { color: var(--accent-text); }
.ct-privacy { font-size: 13px; color: var(--muted); }

.ct-foot { grid-column: 1 / -1; padding: 24px 56px 28px; border-top: 1px solid var(--line); display: flex; flex-wrap: wrap; align-items: flex-end; gap: 16px 56px; font-size: 15px; }
.ct-foot-col { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ct-foot-k { font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
.ct-offices { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 0; }
.ct-offices li + li::before { content: '·'; margin: 0 10px; color: var(--muted); }
.ct-more { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; font-weight: 600; }

@media (max-width: 1100px) {
  .ct-card { grid-template-columns: 1fr; }
  .ct-left, .ct-form { padding: 40px 36px; }
  .ct-form { border-left: 0; border-top: 1px solid var(--line); }
  .ct-foot { padding: 24px 36px 28px; }
}
@media (max-width: 680px) {
  .ct-card { border-radius: 12px; }
  .ct-left, .ct-form { padding: 28px 20px; gap: 24px; }
  .ct-form { gap: 12px; }
  .ct-topic-t { font-size: 20px; }
  .ct-topic { grid-template-columns: 36px minmax(0, 1fr); }
  .ct-line { flex-wrap: wrap; margin-top: 14px; border-bottom: 0; padding-bottom: 0; gap: 10px 12px; }
  .ct-line input { flex-basis: 50%; border-bottom: 2px solid var(--ink); padding-bottom: 10px; }
  .ct-line:focus-within { box-shadow: none; }
  .ct-line:focus-within input { border-color: var(--accent-strong); }
  .ct-go { width: 100%; justify-content: space-between; margin-top: 6px; }
  .ct-foot { padding: 22px 20px 26px; gap: 18px; }
  .ct-more { margin-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .ct-topic, .ct-topic::after, .ct-go :deep(svg) { transition: none; }
}
</style>
