<script setup lang="ts">
/** The raw sample input is for developers only; visitors see just the diagram. */
const isDev = import.meta.dev
/**
 * Demo of CarDamageMap with a clearly labelled sample (not a real car), so the
 * component can be seen and tested before an inspection-report source is connected.
 */
const { damage, unknown } = toPanelDamage(SAMPLE_INSPECTION)
useSeoMeta({ title: 'Shembull · Kontrolli i karrocerisë', robots: 'noindex' })
</script>

<template>
  <section class="section">
    <span class="sample">{{ $tr('Shembull, jo veturë reale') }}</span>
    <h1 class="display h-lg">{{ $tr('Kontrolli i karrocerisë') }}</h1>
    <p v-if="isDev" class="muted lead">
      {{ $tr('Hyrja (si e kthen një raport inspektimi):') }} <code>{{ JSON.stringify(SAMPLE_INSPECTION) }}</code>
    </p>
    <div class="card box">
      <CarDamageMap :damage="damage" />
    </div>
    <p v-if="unknown.length" class="muted">{{ $tr('Të panjohura:') }} {{ unknown.map((u) => u.name).join(', ') }}</p>
  </section>
</template>

<style scoped>
.sample { display: inline-flex; height: 32px; padding: 0 14px; border-radius: 999px; background: var(--accent-soft); color: #B23A0C; font-weight: 600; font-size: 13px; align-items: center; margin-bottom: 16px; }
.lead { margin: 16px 0 24px; max-width: 900px; overflow-wrap: anywhere; }
code { font-size: 13px; }
.box { padding: 32px; }
@media (max-width: 680px) { .box { padding: 20px; } }
</style>
