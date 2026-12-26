<script setup lang="ts">
/**
 * zero6auto logo: the mark (a "6" drawn as a wheel, the zero is the tyre) and the wordmark.
 * The same mark is public/favicon.svg; change both together.
 * Decorative: the link around it carries the name.
 */
defineProps<{ textOnly?: boolean }>()
</script>

<template>
  <span class="logo">
    <svg v-if="!textOnly" class="mark" viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <circle cx="16" cy="19.5" r="6" fill="none" stroke="#fff" stroke-width="3.6"/><circle cx="16" cy="19.5" r="1.7" fill="#fff"/><path d="M10 19.5C10 12.5 13.5 8 20.5 7" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>
    </svg>
    <span class="word">zero6<span>auto</span></span>
  </span>
</template>

<style scoped>
.logo { display: inline-flex; align-items: center; gap: 10px; }
.mark { flex: none; display: block; }
.word { font-family: var(--display); font-weight: 700; font-size: 24px; letter-spacing: -0.04em; }
.word span { font-weight: 400; opacity: .6; }
</style>
