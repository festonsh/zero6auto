<script setup lang="ts">
/**
 * The picture chat apps and social sites show for a shared link (public/og.png, drawn in scripts/og/og.svg:
 * the logo's "6" as the back of a car). A page with a better picture sets its own (a car page: the car's photo),
 * so no size or alt text is given here: they would be wrong for that other picture.
 */
const siteUrl = String(useRuntimeConfig().public.siteUrl).replace(/\/+$/, '')
useSeoMeta({
  ogType: 'website',
  ogSiteName: 'zero6auto',
  ogImage: `${siteUrl}/og.png`,
  twitterCard: 'summary_large_image',
// Printed right after the title: the page's inline styles (65 KB) come next, and some link readers stop reading early.
}, { tagPriority: 15 })
</script>

<template>
  <NuxtLoadingIndicator color="var(--accent)" :height="3" :throttle="80" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
