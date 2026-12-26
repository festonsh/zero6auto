<script setup lang="ts">
/**
 * Home, "Pse ne": the three promises (inspection report before paying, check before delivery, transport by us).
 * The big tile tells the first one as a short chat, because the point is the ORDER: the report arrives, the buyer
 * says yes, and only then is anything paid. It is a SAMPLE conversation (labelled "Shembull"), not a real car's.
 * The messages appear one after another in a loop (5 s a round) once the section is in view. It rests while the
 * pointer or the keyboard focus is on it. No pause button: the client asked for it to be removed (2026-12-25).
 *
 * @prop transportInPrice True once the shown prices include transport; only then the copy may say "included".
 */
const props = defineProps<{ transportInPrice: boolean }>()

const INCLUDED = ['Inspektimi në Kore', 'Transporti detar', 'Sigurimi gjatë rrugës']

const root = ref<HTMLElement>()
const seen = useInView(root)
/** Before the section is reached (and only with JavaScript) the animated parts wait hidden. Without JS all of it shows. */
const waiting = ref(false)
onMounted(() => { if (!seen.value && !prefersLessMotion()) waiting.value = true })
watch(seen, (now) => { if (now) waiting.value = false })
/** The chat loop: on while the section is in view and motion is allowed. */
const motion = ref(false)
onMounted(() => { motion.value = !prefersLessMotion() })
const playing = computed(() => seen.value && motion.value)
</script>

<template>
  <section class="section section-wide tr" aria-labelledby="tr-h">
    <div class="tr-head">
      <span class="kicker">{{ $tr('Pse ne') }}</span>
      <h2 id="tr-h" class="display h-lg">{{ $tr('Tri garanci,') }}<br><span class="muted">{{ $tr('para se të jepni një euro.') }}</span></h2>
    </div>
    <div ref="root" class="tr-grid" :class="{ waiting, playing }">
      <article class="tr-main">
        <div class="tr-main-txt">
          <span class="num tr-n">01</span>
          <h3 class="display tr-title">{{ $tr('Raporti i inspektimit,') }}<br>{{ $tr('para se të paguani.') }}</h3>
          <p>{{ $tr('E inspektojmë veturën në Kore në 142 pika dhe ju dërgojmë raportin. Vendosni vetëm pasi ta keni parë.') }}</p>
          <NuxtLink to="/demo/karroceria" class="btn btn-wout">{{ $tr('Shiko një raport shembull') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
        </div>
        <div class="tr-stage">
          <div class="tr-chat">
            <span class="tr-chat-top">
              <span>{{ $tr('zero6auto · Kore') }}</span>
              <span class="tr-chat-tools">
                <span class="tr-sample">{{ $tr('Shembull') }}</span>
              </span>
            </span>
            <div class="tr-msg tr-msg--us tr-a0">
              <span class="tr-file">
                <span class="tr-file-ico"><AppIcon name="doc" :size="20" /></span>
                <span class="tr-file-txt"><strong>{{ $tr('Raporti i inspektimit') }}</strong><span>{{ $tr('142 pika · foto · video') }}</span></span>
              </span>
              <span>{{ $tr('Vetura juaj u kontrollua. Ja raporti i plotë.') }}</span>
            </div>
            <div class="tr-msg tr-msg--us tr-a1">{{ $tr('A ta porosisim?') }}</div>
            <div class="tr-msg tr-msg--you tr-a2">{{ $tr('Po, e dua.') }}</div>
            <div class="tr-pay tr-a3">
              <span class="tr-pay-ico"><AppIcon name="lock" :size="18" /></span>
              <span class="tr-pay-txt"><strong>{{ $tr('Pagesa hapet vetëm tani') }}</strong><span>{{ $tr('Deri te “Po”-ja juaj keni paguar') }} <b class="num">0 €</b></span></span>
            </div>
          </div>
        </div>
      </article>

      <article class="tr-card tr-warranty">
        <span class="num tr-n">02</span>
        <h3 class="display h-md">{{ $tr('Kontroll para dorëzimit') }}</h3>
        <p class="muted">{{ $tr('Sapo vetura mbërrin, e kalojmë edhe një herë në servisin tonë. Garancion 12 muaj për motor dhe transmision.') }}</p>
        <div class="tr-months">
          <span class="tr-bars" aria-hidden="true"><span v-for="m in 12" :key="m" :style="{ '--i': m }" /></span>
          <span class="tr-months-l"><strong class="display num">12</strong> {{ $tr('muaj garancion') }}</span>
        </div>
      </article>

      <article class="tr-card tr-transport">
        <span class="num tr-n">03</span>
        <h3 class="display h-md">{{ $tr(props.transportInPrice ? 'Transporti është në çmim' : 'Transporti, i organizuar nga ne') }}</h3>
        <p v-if="props.transportInPrice">{{ $tr('Çmimi që shihni përfshin transportin deri në Kosovë dhe Shqipëri. Pa surpriza në fund.') }}</p>
        <p v-else>{{ $tr('E sjellim veturën deri në Kosovë dhe Shqipëri. Koston e plotë e shihni në llogaritës, pa surpriza në fund.') }}</p>
        <ul class="tr-rows">
          <li v-for="(k, i) in INCLUDED" :key="k" :style="{ '--i': i }">
            <span>{{ $tr(k) }}</span><span class="tr-yes"><AppIcon name="check" :size="14" /> {{ $tr(props.transportInPrice ? 'përfshirë' : 'nga ne') }}</span>
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>

<style scoped>
.tr-head { display: flex; flex-direction: column; gap: 16px; margin-bottom: 32px; }
.tr-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
.tr-n { font-size: 13px; font-weight: 600; letter-spacing: .08em; }

/* 01: the dark tile, text left and the report sheet right */
.tr-main {
  grid-column: 1 / -1; position: relative; overflow: hidden; border-radius: var(--r-lg); color: #fff; min-height: 460px;
  background: radial-gradient(90% 120% at 100% 0%, var(--ink-3) 0%, var(--ink) 62%);
  display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: center; gap: 24px; padding: 48px 56px;
}
.tr-main::before { /* fine grid, like the paper of a technical report */
  content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .5;
  background: linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px) 0 0 / 100% 44px, linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px) 0 0 / 44px 100%;
  mask-image: linear-gradient(90deg, transparent 30%, #000 100%);
}
.tr-main-txt { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-width: 0; }
.tr-main .tr-n { color: var(--accent); }
.tr-title { font-size: clamp(30px, 3.6vw, 52px); }
.tr-main-txt p { margin: 0; font-size: 16px; max-width: 460px; color: var(--on-dark); }
.tr-main-txt .btn { margin-top: 10px; }

.tr-stage { position: relative; display: flex; justify-content: center; }
/* The conversation: our messages left in white, the buyer's answer right in orange, then the payment line */
.tr-chat { width: min(420px, 100%); display: flex; flex-direction: column; gap: 10px; }
.tr-chat-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; font-size: 13px; color: var(--on-dark); }
.tr-sample { font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; padding: 4px 10px; border-radius: var(--r-pill); background: var(--ink-3); color: var(--on-dark); }
/* The loop, 5 s a round: each message pops in at its moment, all stay for a beat, then the round starts again. */
.playing .tr-a0 { animation: tr-a0 5s infinite; }
.playing .tr-a1 { animation: tr-a1 5s infinite; }
.playing .tr-a2 { animation: tr-a2 5s infinite; }
.playing .tr-a3 { animation: tr-a3 5s infinite; }
.playing .tr-chat:hover > *, .playing .tr-chat:focus-within > * { animation-play-state: paused; }
@keyframes tr-a0 { 0%, 3% { opacity: 0; transform: translateY(14px) scale(.96); } 9%, 92% { opacity: 1; transform: none; } 98%, 100% { opacity: 0; transform: none; } }
@keyframes tr-a1 { 0%, 19% { opacity: 0; transform: translateY(14px) scale(.96); } 25%, 92% { opacity: 1; transform: none; } 98%, 100% { opacity: 0; transform: none; } }
@keyframes tr-a2 { 0%, 37% { opacity: 0; transform: translateY(14px) scale(.9); } 43%, 92% { opacity: 1; transform: none; } 98%, 100% { opacity: 0; transform: none; } }
@keyframes tr-a3 { 0%, 53% { opacity: 0; transform: translateY(14px) scale(.96); } 60%, 92% { opacity: 1; transform: none; } 98%, 100% { opacity: 0; transform: none; } }
.tr-chat-tools { display: inline-flex; align-items: center; gap: 8px; }
.tr-msg { max-width: 86%; padding: 14px 16px; font-size: 15px; line-height: 1.4; display: flex; flex-direction: column; gap: 10px; }
.tr-msg--us { align-self: flex-start; background: var(--surface); color: var(--ink); border-radius: 14px 14px 14px 6px; }
.tr-msg--you { align-self: flex-end; background: var(--accent-strong); color: #fff; font-weight: 600; border-radius: 14px 14px 6px 14px; }
.tr-file { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px; background: var(--surface-2); }
.tr-file-ico { width: 40px; height: 40px; border-radius: 8px; background: var(--ink); color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.tr-file-txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: 13px; color: var(--muted); }
.tr-file-txt strong { font-size: 15px; color: var(--ink); }
.tr-pay { margin-top: 14px; padding: 14px 16px; border-radius: 10px; border: 1px dashed rgba(255,255,255,.3); display: flex; align-items: center; gap: 14px; }
.tr-pay-ico { width: 40px; height: 40px; border-radius: var(--r-pill); background: var(--ok); color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.tr-pay-txt { display: flex; flex-direction: column; gap: 2px; font-size: 14px; color: var(--on-dark); min-width: 0; }
.tr-pay-txt strong { font-size: 16px; color: #fff; }
.tr-pay-txt b { color: #fff; font-weight: 600; }
/* Waiting for the visitor: the conversation is not there yet */
.waiting .tr-msg, .waiting .tr-pay { opacity: 0; }

/* 02 and 03 */
.tr-card { border-radius: var(--r-md); padding: 36px 40px; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; min-width: 0; }
.tr-card p { margin: 0; font-size: 16px; max-width: 520px; }
.tr-warranty { background: var(--surface); }
.tr-warranty .tr-n { color: var(--accent-text); }
.tr-months { margin-top: auto; padding-top: 20px; width: 100%; display: flex; flex-direction: column; gap: 12px; }
.tr-bars { display: grid; grid-template-columns: repeat(12, 1fr); gap: 5px; }
.tr-bars span { height: 34px; border-radius: 8px; background: var(--ink); transition: background .3s, transform .4s cubic-bezier(.3,1.5,.5,1); transition-delay: calc(var(--i) * 70ms); transform-origin: bottom; }
.waiting .tr-bars span { background: var(--line); transform: scaleY(.45); transition-delay: 0s; }
.tr-months-l { font-size: 14px; color: var(--muted); display: flex; align-items: baseline; gap: 8px; }
.tr-months-l strong { font-size: 34px; color: var(--ink); }

/* White text: --accent-strong (4.6:1), not --accent (3.1:1) */
.tr-transport { background: var(--accent-strong); color: #fff; }
.tr-rows { list-style: none; margin: auto 0 0; padding: 20px 0 0; width: 100%; display: flex; flex-direction: column; gap: 6px; }
.tr-rows li {
  min-height: 46px; padding: 8px 16px; border-radius: 10px; background: rgba(255,255,255,.14); display: flex; align-items: center;
  justify-content: space-between; gap: 12px; font-size: 14px; transition: transform .5s cubic-bezier(.2,.8,.2,1), opacity .5s; transition-delay: calc(var(--i) * 110ms);
}
.tr-yes { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; white-space: nowrap; }
.waiting .tr-rows li { transform: translateX(-18px); opacity: 0; transition-delay: 0s; }

@media (max-width: 1100px) {
  .tr-main { grid-template-columns: 1fr; padding: 36px 32px 44px; gap: 36px; }
  .tr-main::before { mask-image: linear-gradient(180deg, transparent 30%, #000 100%); }
}
@media (max-width: 680px) {
  .tr-grid { grid-template-columns: 1fr; gap: 8px; }
  .tr-head { margin-bottom: 20px; }
  .tr-main { padding: 28px 20px 36px; border-radius: 12px; min-height: 0; }
  .tr-card { padding: 28px 22px; border-radius: 12px; }
}
@media (prefers-reduced-motion: reduce) {
  .tr-bars span, .tr-rows li { transition: none; }
}
</style>
