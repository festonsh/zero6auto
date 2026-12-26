<script setup lang="ts">
/**
 * A car brand's logo. In order: the colour file public/brands/<id>.webp, the one-colour symbol from the
 * cached sprite public/brand-logos.svg, or the brand's initials in a circle when we have neither
 * (see app/utils/brandLogos.ts). The parent sets the box (3:2); the logo is fitted inside it.
 * Decorative: the brand name is always printed next to it.
 *
 * @prop name Brand name as in MAKES.
 * @prop size Height in px of the sprite symbol and the initials.
 */
const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 32 })
const id = computed(() => BRAND_LOGOS[props.name])
const colour = computed(() => !!id.value && BRAND_COLOUR.has(id.value))
const dims = computed(() => (id.value && BRAND_SIZE[id.value]) || ([240, 160] as const))
const mono = computed(() => props.name.split(/[ -]/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())
</script>

<template>
  <img v-if="colour" class="bl-img" :src="`/brands/${id}.webp`" alt="" :width="dims[0]" :height="dims[1]" loading="lazy" decoding="async">
  <svg v-else-if="id" :width="size" :height="size" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><use :href="`/brand-logos.svg?v=4#${id}`" /></svg>
  <span v-else class="bl-mono" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">{{ mono }}</span>
</template>

<style scoped>
.bl-img { width: 100%; height: 100%; object-fit: contain; }
.bl-mono { border-radius: var(--r-pill); background: var(--bg); display: flex; align-items: center; justify-content: center; }
</style>
