<script setup lang="ts">
import type { PriceRating } from '#shared/utils/priceRating'

/**
 * Five bars + label ("Çmim i mirë"), as on the design's cards and car page.
 * The rating comes from the server (see shared/utils/priceRating.ts). Without one (too few
 * similar cars yet) the bars stay grey and say so: the place is kept, nothing is invented.
 */
const props = withDefaults(defineProps<{ rating: PriceRating | null; align?: 'start' | 'end'; size?: 'sm' | 'md' }>(), { align: 'start', size: 'md' })
const level = computed(() => props.rating?.level ?? 0)
const label = computed(() => props.rating?.label ?? 'Pa krahasim ende')
const hint = computed(() => {
  const r = props.rating
  if (!r) return 'Ende nuk kemi parë mjaft vetura të ngjashme në Kore për ta krahasuar çmimin'
  const d = r.deltaPct
  const vs = d === 0 ? 'sa mesatarja' : `${Math.abs(d)} % ${d < 0 ? 'më lirë' : 'më shtrenjtë'}`
  return `${vs} se ${r.peers} vetura të ngjashme në Kore`
})
</script>

<template>
  <span class="pr" :class="[`pr--${align}`, `pr--${size}`, { good: level >= 4, none: !rating }]" :title="$tr(hint)">
    <span class="pr-bars" aria-hidden="true">
      <span v-for="n in 5" :key="n" class="pr-bar" :class="{ on: n <= level }" :style="`--n: ${n}`" />
    </span>
    <span class="pr-label">{{ $tr(label) }}<span class="sr-only">, {{ $tr(hint) }}</span></span>
  </span>
</template>

<style scoped>
.pr { display: inline-flex; flex-direction: column; gap: 6px; }
.pr--end { align-items: flex-end; }
.pr-bars { display: flex; gap: 3px; }
.pr-bar { width: 22px; height: 5px; border-radius: var(--r-pill); background: var(--line); position: relative; overflow: hidden; }
.pr--sm .pr-bar { width: 18px; }
.pr-bar.on::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; background: var(--ok);
  transform-origin: left; animation: pr-fill .45s cubic-bezier(.2, .8, .2, 1) calc(var(--n) * 70ms + 150ms) both;
}
.pr-label { font-size: 13px; font-weight: 600; white-space: nowrap; }
.pr.good .pr-label { color: var(--ok); }
.pr.none .pr-bar { background: transparent; box-shadow: inset 0 0 0 1px var(--line); }
.pr.none .pr-label { color: var(--muted); font-weight: 500; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@keyframes pr-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
</style>
