<script setup lang="ts">
/**
 * Home, "Markat në dispozicion": one quiet line of logos that drifts slowly by itself, grey until pointed at.
 * It is there to show which makes exist, not to be browsed. It rests while the pointer or the keyboard focus is on
 * it, and with reduced motion it stands still and can be scrolled sideways instead. No pause button: the client
 * asked for it to be removed (2026-12-25).
 *
 * @prop brands Brand names as in MAKES, in the order shown.
 */
const props = defineProps<{ brands: readonly string[] }>()
const hasColourLogo = (name: string) => BRAND_COLOUR.has(BRAND_LOGOS[name] ?? '')
</script>

<template>
  <section class="section hbr" aria-labelledby="hbr-h">
    <div class="hbr-head">
      <h2 id="hbr-h" class="hbr-h">{{ $tr('Markat në dispozicion') }}</h2>
      <span class="hbr-tools">
        <NuxtLink to="/markat" class="link hbr-all">{{ $tr('Të gjitha markat') }} <AppIcon name="arrow" :size="16" /></NuxtLink>
      </span>
    </div>
    <div class="hbr-line">
      <div class="hbr-run">
        <!-- The list twice, so the line has no end; the copy is hidden from screen readers and the keyboard. -->
        <ul v-for="copy in 2" :key="copy" class="hbr-set" :aria-hidden="copy === 2 ? 'true' : undefined">
          <li v-for="b in props.brands" :key="b">
            <NuxtLink :to="{ path: '/vetura', query: { marka: b } }" class="hbr-item" :tabindex="copy === 2 ? -1 : undefined" :aria-label="$tr(`Veturat ${b}`)">
              <span class="hbr-logo" :class="{ 'hbr-logo--mark': !hasColourLogo(b) }"><BrandLogo :name="b" :size="40" /></span>
              <span v-if="!hasColourLogo(b)" class="hbr-name">{{ $tr(b) }}</span>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* A slim band: less air above and below than a normal section */
.hbr { padding-block: 36px 4px; }
.hbr-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px 24px; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
.hbr-h { margin: 0; font-size: 13px; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
.hbr-tools { display: inline-flex; align-items: center; gap: 14px; }
.hbr-all { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; }

.hbr-line { overflow: hidden; border-bottom: 1px solid var(--line); mask-image: linear-gradient(90deg, transparent 0, #000 12%, #000 88%, transparent 100%); }
.hbr-run { display: flex; width: max-content; animation: hbr-drift 70s linear infinite; }
.hbr-line:hover .hbr-run, .hbr-line:focus-within .hbr-run { animation-play-state: paused; }
@keyframes hbr-drift { to { transform: translateX(-50%); } }
.hbr-set { list-style: none; margin: 0; padding: 0; display: flex; }
.hbr-item { height: 104px; padding: 0 clamp(28px, 3.6vw, 56px); display: flex; align-items: center; gap: 12px; }
.hbr-item:focus-visible { outline-offset: -8px; border-radius: var(--r-sm); }
.hbr-logo {
  width: 96px; height: 50px; display: flex; align-items: center; justify-content: center; font-family: var(--display); font-size: 18px; font-weight: 600;
  filter: grayscale(1); opacity: .5; transition: filter .4s, opacity .4s;
}
/* A brand without a colour file shows a small mark with its name beside it */
.hbr-logo--mark { width: auto; }
.hbr-name { font-size: 14px; font-weight: 600; color: var(--muted); white-space: nowrap; transition: color .4s; }
.hbr-item:hover .hbr-logo, .hbr-item:focus-visible .hbr-logo { filter: none; opacity: 1; }
.hbr-item:hover .hbr-name, .hbr-item:focus-visible .hbr-name { color: var(--ink); }

@media (max-width: 680px) {
  .hbr { padding-block: 24px 0; }
  .hbr-item { height: 84px; padding: 0 22px; }
  .hbr-logo { width: 84px; height: 46px; }
}
/* Less motion: the line stands still, the copy is not needed, and it scrolls by hand */
@media (prefers-reduced-motion: reduce) {
  .hbr-run { animation: none; }
  .hbr-line { overflow-x: auto; scrollbar-width: none; }
  .hbr-set[aria-hidden='true'] { display: none; }
  .hbr-logo, .hbr-name { transition: none; }
}
</style>
