<script setup lang="ts">
/**
 * Site footer from the design (TplAutoFooter). Names, phone numbers, street addresses and the
 * company number are client placeholders in [BRACKETS]; items without a page or URL yet
 * (careers, social profiles, legal pages) are plain text, never dead links.
 */
const SOCIAL = ['Instagram', 'TikTok', 'Facebook', 'YouTube']
const SHOWROOMS = [
  { city: 'Prishtinë–Ferizaj', address: '[ADRESA]' },
  { city: 'Prizren', address: '[ADRESA]' },
]
const OFFICES = ['Prishtinë', 'Ferizaj', 'Prizren', 'Pejë']
</script>

<template>
  <footer class="f-root">
    <div class="f-box">
      <div class="f-top">
        <h2 class="display f-title">{{ $tr('Thoni çfarë doni.') }}<br> <span>{{ $tr('Ne e gjejmë.') }}</span></h2>
        <div class="f-cta">
          <p>{{ $tr('Marka, buxheti dhe viti mjaftojnë. Ju kthehemi me veturat që përputhen, secila me raport inspektimi dhe çmimin deri në Kosovë.') }}</p>
          <div class="f-btns">
            <NuxtLink to="/kontakt" class="btn btn-acc btn-lg">{{ $tr('Kërko ofertë') }} <AppIcon name="arrow" /></NuxtLink>
            <a :href="whatsappHref()" class="btn btn-wout btn-lg" rel="noopener"><AppIcon name="chat" /> WhatsApp</a>
          </div>
        </div>
      </div>
      <div class="f-cols">
        <div class="f-brand">
          <AppLogo />
          <p>{{ $tr('Vetura nga Korea e Jugut, të inspektuara para blerjes, të transportuara deri te dera juaj dhe të dorëzuara me garancion.') }}</p>
          <ul class="f-social" :aria-label="$tr('Rrjetet sociale')">
            <li v-for="s in SOCIAL" :key="s">{{ s }}</li>
          </ul>
        </div>
        <nav :aria-label="$tr('Veturat')" class="f-col">
          <span class="f-h">{{ $tr('Veturat') }}</span>
          <NuxtLink to="/vetura">{{ $tr('Të gjitha veturat') }}</NuxtLink>
          <NuxtLink to="/markat">{{ $tr('Markat') }}</NuxtLink>
          <NuxtLink to="/ne-stok">{{ $tr('Vetura në stok') }}</NuxtLink>
          <NuxtLink to="/ofertat">{{ $tr('Ofertat') }}</NuxtLink>
          <NuxtLink to="/gjurmo">{{ $tr('Gjurmo veturën') }}</NuxtLink>
        </nav>
        <nav :aria-label="$tr('Kompania')" class="f-col">
          <span class="f-h">{{ $tr('Kompania') }}</span>
          <NuxtLink to="/#rreth-nesh">{{ $tr('Rreth nesh') }}</NuxtLink>
          <NuxtLink to="/#hapat">{{ $tr('Si funksionon') }}</NuxtLink>
          <NuxtLink to="/#pyetjet">{{ $tr('Pyetjet e shpeshta') }}</NuxtLink>
          <NuxtLink to="/kontakt">{{ $tr('Kontakti') }}</NuxtLink>
          <span class="f-plain">{{ $tr('Karriera') }}</span>
        </nav>
        <div class="f-col f-col--places">
          <span class="f-h f-h--tight">{{ $tr('Showroomet') }}</span>
          <span v-for="s in SHOWROOMS" :key="s.city" class="f-place">
            <AppIcon name="pin" />
            <span><strong>{{ s.city }}</strong><span class="f-sub">{{ s.address }}</span></span>
          </span>
          <NuxtLink to="/kontakt" class="f-under">{{ $tr('Të gjitha lokacionet') }}</NuxtLink>
          <span class="f-sub f-hours">{{ $tr('Hën–Sht 09:00–19:00') }}</span>
        </div>
        <div class="f-col f-col--offices">
          <span class="f-h f-h--tight">{{ $tr('Zyret e shitjes') }}</span>
          <div v-for="o in OFFICES" :key="o" class="f-office">
            <span><strong>{{ $tr(o) }}</strong><span class="f-sub">[EMRI]</span></span>
            <span class="num">[TELEFONI]</span>
          </div>
        </div>
      </div>
      <div class="f-bot">
        <span>© 2026 zero6auto SH.P.K. · NUI [NUI]</span>
        <span class="f-legal">
          <span>{{ $tr('Politika e privatësisë') }}</span>
          <span>{{ $tr('Kushtet e shitjes') }}</span>
          <span>Cookies</span>
        </span>
      </div>
    </div>
  </footer>
</template>

<style scoped>
/* The footer owns the space above it, so every page ends the same way. */
.f-root { padding: var(--sec-y) var(--pad-edge) var(--pad-edge); }
.f-box { background: var(--ink); color: #fff; border-radius: var(--r-lg); overflow: hidden; }
.f-top {
  padding: 72px 56px 56px; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 64px; align-items: end;
  border-bottom: 1px solid var(--ink-3);
}
.f-title { font-size: clamp(34px, 5.2vw, 76px); color: #fff; }
.f-title span { color: var(--accent); }
.f-cta { display: flex; flex-direction: column; gap: 16px; align-items: flex-start; min-width: 0; }
.f-cta p { margin: 0; font-size: 17px; color: var(--muted-dark); max-width: 440px; }
.f-btns { display: flex; gap: 10px; }
.f-btns .btn { padding: 0 26px; }
.f-btns .btn-wout { border-color: #3A4046; }
.f-cols { padding: 56px; display: grid; grid-template-columns: 1.3fr 0.8fr 0.8fr 1fr 1.5fr; gap: 40px; }
.f-cols > * { min-width: 0; }
.f-brand { display: flex; flex-direction: column; gap: 18px; }
.f-brand p { margin: 0; font-size: 14px; color: var(--muted-dark); max-width: 280px; }
.f-social { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
/* No profile URLs yet: shown as labels, not links. --ink-2 mixed with --ink gives the design's #15181B. */
.f-social li {
  height: 40px; padding: 0 16px; border-radius: var(--r-pill); background: color-mix(in srgb, var(--ink), var(--ink-2));
  display: inline-flex; align-items: center; font-size: 13px; font-weight: 500;
}
.f-col { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
.f-col a, .f-plain { font-size: 15px; }
.f-col a { transition: color .15s; padding-block: 2px; }
.f-col a:hover { color: var(--accent); }
.f-h { font-size: 13px; color: var(--muted-dark); margin-bottom: 6px; }
.f-h--tight { margin-bottom: 4px; }
.f-col--places { gap: 14px; }
.f-place { display: flex; gap: 10px; }
.f-place > span { display: flex; flex-direction: column; }
.f-place strong { font-size: 15px; font-weight: 600; }
.f-sub { font-size: 13px; color: var(--muted-dark); }
.f-col a.f-under { font-size: 14px; text-decoration: underline; }
.f-hours { margin-top: 6px; }
.f-col--offices { gap: 8px; align-items: stretch; }
.f-office {
  display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 16px; border-radius: 10px;
  background: color-mix(in srgb, var(--ink), var(--ink-2));
}
.f-office > span:first-child { display: flex; flex-direction: column; min-width: 0; }
.f-office strong { font-size: 14px; font-weight: 600; }
.f-office .num { font-size: 13px; }
.f-bot {
  padding: 22px 56px; border-top: 1px solid var(--ink-3); display: flex; justify-content: space-between;
  gap: 12px; font-size: 13px; color: var(--muted-dark);
}
.f-legal { display: flex; gap: 22px; }
@media (max-width: 1100px) {
  .f-top { grid-template-columns: minmax(0, 1fr); gap: 32px; padding: 56px 40px 40px; }
  .f-cols { grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 40px; gap: 32px; }
  .f-brand, .f-col--offices { grid-column: 1 / -1; }
  .f-bot { padding: 20px 40px; flex-wrap: wrap; }
}
@media (max-width: 680px) {
  .f-top { padding: 24px 14px 20px; gap: 14px; }
  .f-brand, .f-cta { gap: 12px; }
  .f-title br { display: none; }
  .f-cta p { font-size: 16px; }
  .f-cta { align-items: stretch; }
  .f-btns { width: 100%; flex-direction: column; gap: 8px; }
  .f-btns .btn { width: 100%; height: 50px; padding: 0 20px; font-size: 14px; }
  .f-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 20px 14px; gap: 18px 12px; }
  .f-col a, .f-plain { padding: 6px 0; }
  .f-col--places { gap: 12px; }
  .f-bot { padding: 14px; flex-direction: column; }
  .f-legal { flex-wrap: wrap; gap: 8px 18px; }
}
</style>
