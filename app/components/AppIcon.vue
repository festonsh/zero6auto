<script setup lang="ts">
/** Stroke icons from the design. Decorative by default; pass `label` when the icon is the only content. */
const props = withDefaults(defineProps<{ name: keyof typeof PATHS; size?: number; label?: string }>(), { size: 18 })
</script>

<script lang="ts">
const PATHS = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  car: 'M3 16v-3.5l2-5.5h10.5l3 5 2.5.8V16zM3 12.5h15.5M6.5 16a2 2 0 1 0 4 0M14 16a2 2 0 1 0 4 0',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
  chat: 'M4 5h16v11H9l-5 4z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5',
  road: 'M4 20L8 4M20 20L16 4M12 6v3M12 12v3M12 18v2',
  calendar: 'M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4',
  fuel: 'M5 20V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v15M4 20h11M14 10h2.5a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V9l-3-3M8 8h3',
  gauge: 'M12 14l4-4M4 18a9 9 0 1 1 16 0',
  gear: 'M6 4v16M12 4v16M18 4v8H6',
  check: 'M5 12l5 5L20 7',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  doc: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  filter: 'M4 6h16M7 12h10M10 18h4',
  chevron: 'M6 9l6 6 6-6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  seat: 'M8 3h4a2 2 0 0 1 2 2v8H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM6 13l-1 5h11l2-5H6M8 18v3M15 18v3',
  screen: 'M4 5h16v11H4zM9 20h6M12 16v4',
  wheel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v6M4.2 16.5l5.2-3M19.8 16.5l-5.2-3',
  radar: 'M12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
  key: 'M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 13l9-9M17 7l2 2M15 9l2 2',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  snow: 'M12 2v20M4 7l16 10M20 7L4 17M9 3l3 3 3-3M9 21l3-3 3 3',
  nav: 'M3 11l18-8-8 18-2-8z',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  engine: 'M4 10h2V8h3V6h6v2h2l2 2h1v6h-1l-2 2H9l-3-3H4zM2 11v4M12 6V4M10 4h4',
  palette: 'M12 3a9 9 0 1 0 0 18c1.2 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.2-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01M17.5 11.5h.01',
  hash: 'M5 9h14M5 15h14M10 4L8 20M16 4l-2 16',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  axle: 'M6 4v6M6 14v6M18 4v6M18 14v6M6 12h12M3 7h6M3 17h6M15 7h6M15 17h6',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
  led: 'M9 6a6 6 0 1 0 0 12zM13 8h8M13 12h8M13 16h8',
  sensor: 'M3 15h4l2-4h6l3 4h3v3H3zM7 18a1.5 1.5 0 1 0 3 0M15 18a1.5 1.5 0 1 0 3 0M5 9a6 6 0 0 1 3-3M3 7a9 9 0 0 1 4-4',
  steering: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 10.5h17M9 21v-5l-2-5.5M15 21v-5l2-5.5M9 16h6',
  tailgate: 'M3 16l3-7h10l5 7zM3 16v3h18v-3M16 9l3-5M8 19v-3M16 19v-3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  fan: 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 10c0-3 1-6 4-6 2 0 3 2 1 4l-3 2M14 12c3 0 6 1 6 4 0 2-2 3-4 1l-2-3M12 14c0 3-1 6-4 6-2 0-3-2-1-4l3-2M10 12c-3 0-6-1-6-4 0-2 2-3 4-1l2 3',
  cam360: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 8h6l1.5 3.5V16h-9v-4.5zM7.5 12.5h9',
  lane: 'M5 21L9 3M19 21L15 3M12 4v3M12 10v3M12 16v4',
  rain: 'M7 14a4 4 0 0 1 .5-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 14M9 17l-1 3M13 17l-1 3M17 17l-1 3',
  autolight: 'M9 6a6 6 0 1 0 0 12zM14.5 17l3-9 3 9M15.5 14h4',
  memory: 'M7 3h4a2 2 0 0 1 2 2v8H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM5 13l-1 5h10l2-5H5M16 9V4l2.5 3L21 4v5',
  paddles: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM2 8v8M22 8v8M4 12h4M16 12h4',
  bluetooth: 'M7 7l10 10-5 4V3l5 4L7 17',
  rails: 'M3 17l3-6h12l3 6zM3 17v2h18v-2M5 8h14M7 8v3M17 8v3',
  brakep: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 16V8h3a2.5 2.5 0 0 1 0 5h-3',
  shade: 'M4 4h16M6 4v12l6 4 6-4V4M6 9h12M6 13h12',
  tyre: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 9.5V12l1.8 1.8',
  mirror: 'M4 7h12a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H8l-4-4zM19 11h2',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
  airbag: 'M12 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM5 21c1-4 4-6 7-6s6 2 7 6',
  usb: 'M12 3v13M10 6l2-3 2 3M12 12l-4-3V7M12 10l4-3V5M10 16h4v5h-4z',
} as const
export type IconName = keyof typeof PATHS
</script>

<template>
  <svg
    :width="props.size" :height="props.size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"
    :aria-hidden="props.label ? undefined : 'true'" :role="props.label ? 'img' : undefined" :aria-label="$tr(props.label)"
    style="flex-shrink: 0"
  ><path :d="PATHS[props.name]" /></svg>
</template>
