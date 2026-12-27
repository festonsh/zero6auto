<script setup lang="ts">
import type { OwnInfo } from '~~/shared/utils/ownCar'

/** The country an own car comes from: its flag and name ("🇩🇪 Gjermani" as a picture, so it looks the same on every
 *  system; Windows shows no flag emoji). The flag is decoration: the name next to it says the same. */
defineProps<{ own: OwnInfo }>()
</script>

<template>
  <span class="oflag">
    <img v-if="own.flag" :src="own.flag" alt="" width="20" height="15" loading="lazy" decoding="async">
    <span>{{ $tr(own.origin) }}</span>
  </span>
</template>

<style scoped>
.oflag { display: inline-flex; align-items: center; gap: 7px; min-width: 0; font-size: 12px; font-weight: 600; line-height: 1.2; color: var(--ink); }
.oflag img { flex: none; width: 20px; height: 15px; border-radius: 2px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .14); }
.oflag span { min-width: 0; overflow-wrap: anywhere; }
</style>
