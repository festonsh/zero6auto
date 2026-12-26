<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const sold = computed(() => props.error.statusMessage === 'SOLD_OR_REMOVED')
const limit = computed(() => props.error.statusCode === 429)
const title = computed(() =>
  sold.value ? 'Kjo veturë u shit.'
  : limit.value ? 'Shumë kërkesa sot.'
  : props.error.statusCode === 404 ? 'Faqja nuk u gjet.'
  : 'Diçka shkoi keq.',
)
const text = computed(() =>
  sold.value ? 'Vetura është shitur ose është hequr nga lista në Kore. Shikoni vetura të tjera të ngjashme.'
  : limit.value ? 'Kufiri ditor i kërkimeve u arrit. Provoni përsëri nesër.'
  : props.error.statusCode === 404 ? 'Linku mund të jetë i vjetër.'
  : 'Provoni përsëri pak më vonë.',
)
useSeoMeta({ title: () => `${title.value} · zero6auto`, robots: 'noindex' })
</script>

<template>
  <NuxtLayout>
    <section class="section err">
      <span class="muted num">{{ error.statusCode }}</span>
      <h1 class="display h-lg">{{ $tr(title) }}</h1>
      <p class="muted">{{ $tr(text) }}</p>
      <button type="button" class="btn btn-ink btn-lg" @click="clearError({ redirect: '/vetura' })">
        {{ $tr('Shiko veturat') }} <AppIcon name="arrow" />
      </button>
    </section>
  </NuxtLayout>
</template>

<style scoped>
.err { min-height: 50vh; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; }
.err p { margin: 0; font-size: 17px; max-width: 520px; }
</style>
