<script setup lang="ts">
/**
 * Full-screen photo viewer for a car's gallery. A native <dialog> (showModal) gives the focus
 * trap, Esc to close and focus back on the opener. Arrow keys and swipe change the photo;
 * a click on the photo zooms in, and the zoomed photo follows the pointer.
 */
const props = defineProps<{ photos: string[]; name: string }>()
const index = defineModel<number>('index', { required: true })
const open = defineModel<boolean>('open', { required: true })

const dialog = ref<HTMLDialogElement | null>(null)
const strip = ref<HTMLElement | null>(null)
const zoomed = ref(false)
const origin = ref('50% 50%')
const photo = computed(() => props.photos[index.value])

const imageState = ref<'loading' | 'ready' | 'error'>('loading')
watch([open, photo], () => { imageState.value = 'loading' })
async function finishImage(event: Event) {
  const image = event.currentTarget as HTMLImageElement
  try { await image.decode() } catch { /* Some browsers reject decode on a source change. */ }
  if (image.isConnected && image.complete) imageState.value = image.naturalWidth ? 'ready' : 'error'
}

watch(open, async (on) => {
  const d = dialog.value
  if (!d) return
  if (on && !d.open) { d.showModal(); await nextTick(); showThumb('instant') }
  else if (!on && d.open) d.close()
})
watch(index, () => { zoomed.value = false; if (open.value) showThumb('smooth') })

function onClose() { open.value = false; zoomed.value = false }

function go(delta: number) {
  const n = props.photos.length
  if (n) index.value = (index.value + delta + n) % n
}

/** Keeps the chosen thumbnail in view without moving the page behind the dialog. */
function showThumb(behavior: ScrollBehavior) {
  const s = strip.value
  const t = s?.children[index.value] as HTMLElement | undefined
  if (s && t) s.scrollTo({ left: t.offsetLeft - (s.clientWidth - t.offsetWidth) / 2, behavior })
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
}

// One pointer gesture: a tap toggles the zoom, a sideways drag changes the photo.
let start: { x: number; y: number } | null = null
function setOrigin(e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100))
  const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100))
  origin.value = `${x}% ${y}%`
}
function down(e: PointerEvent) { start = { x: e.clientX, y: e.clientY } }
function move(e: PointerEvent) {
  if (zoomed.value && (e.pointerType === 'mouse' || start)) setOrigin(e)
}
function up(e: PointerEvent) {
  if (!start) return
  const dx = e.clientX - start.x
  const dy = e.clientY - start.y
  start = null
  if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
    if (!zoomed.value) setOrigin(e)
    zoomed.value = !zoomed.value
  }
  else if (!zoomed.value && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
}
</script>

<template>
  <dialog ref="dialog" class="lb" :aria-label="$tr(`Fotot e ${name}`)" @close="onClose" @keydown="onKey">
    <template v-if="open && photo">
      <header class="lb-top">
        <span class="num lb-count" aria-live="polite">{{ index + 1 }} / {{ photos.length }}</span>
        <span class="lb-name">{{ name }}</span>
        <button type="button" class="lb-btn" :aria-label="$tr('Mbyll fotot')" @click="open = false">
          <AppIcon name="close" />
        </button>
      </header>

      <!-- A click beside the photo closes the viewer, like the dark area of any gallery. -->
      <div class="lb-stage" @click.self="open = false">
        <div
          class="lb-frame" :class="{ zoomed }"
          @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="start = null"
        >
          <img
            fetchpriority="high" @load="finishImage" @error="imageState = 'error'"
            :key="photo" :src="photoAt(photo, 1280, 800)" :srcset="photoSrcset(photo, [960, 1280, 1600])" sizes="100vw"
            :alt="`${name}, foto ${index + 1} nga ${photos.length}`"
            :style="{ transformOrigin: origin, backgroundImage: `url('${photoAt(photo, 320, 240)}')` }"
            referrerpolicy="no-referrer" decoding="async" draggable="false" width="1600" height="1000"
          >
          <span v-if="imageState !== 'ready'" class="lb-progress" role="status">
            <span v-if="imageState === 'loading'" class="lb-spinner" aria-hidden="true" />
            {{ $tr(imageState === 'loading' ? 'Po ngarkohet fotoja…' : 'Fotoja nuk u ngarkua') }}
          </span>
        </div>
        <template v-if="photos.length > 1">
          <button type="button" class="lb-btn lb-nav lb-prev" :aria-label="$tr('Foto e mëparshme')" @click="go(-1)">
            <AppIcon name="arrow" style="transform: scaleX(-1)" />
          </button>
          <button type="button" class="lb-btn lb-nav lb-next" :aria-label="$tr('Foto tjetër')" @click="go(1)">
            <AppIcon name="arrow" />
          </button>
        </template>
      </div>

      <div v-if="photos.length > 1" ref="strip" class="lb-strip" role="group" :aria-label="$tr('Zgjidh foton')">
        <button
          v-for="(p, i) in photos" :key="p" type="button" class="lb-thumb" :aria-pressed="i === index"
          :aria-label="$tr(`Foto ${i + 1}`)" @click="index = i"
        >
          <img :src="photoAt(p, 320, 240)" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="160" height="120">
        </button>
      </div>
    </template>
  </dialog>
</template>

<style scoped>
.lb {
  width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
  background: var(--ink); color: #fff; overflow: hidden;
}
.lb[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; animation: lb-in .22s ease; }
.lb::backdrop { background: var(--ink); }
@keyframes lb-in { from { opacity: 0; } }

.lb-top { display: flex; align-items: center; gap: 14px; padding: 14px 16px; }
.lb-count { height: 34px; padding: 0 14px; border-radius: var(--r-pill); background: var(--ink-2); display: inline-flex; align-items: center; font-size: 13px; flex-shrink: 0; }
.lb-name { flex: 1; min-width: 0; font-size: 15px; font-weight: 500; overflow-wrap: anywhere; color: var(--on-dark); }
.lb-btn {
  width: 48px; height: 48px; flex-shrink: 0; border-radius: var(--r-pill); border: 0; background: var(--ink-2); color: #fff;
  display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background .15s;
}
.lb-btn:hover { background: #fff; color: var(--ink); }

.lb-stage { position: relative; container-type: size; display: flex; align-items: center; justify-content: center; padding: 0 16px; min-height: 0; }
/* The largest 16:10 box that fits the stage, so the photo is never cropped. */
.lb-progress {
  position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); pointer-events: none;
  display: flex; align-items: center; gap: 8px; white-space: nowrap; font-size: 13px;
  background: var(--ink); color: var(--surface); padding: 8px 12px; border-radius: var(--r-sm);
}
.lb-spinner { width: 16px; height: 16px; border: 2px solid var(--muted); border-top-color: var(--accent); border-radius: 50%; }
@media (prefers-reduced-motion: no-preference) {
  .lb-spinner { animation: lb-spin .75s linear infinite; }
}
@keyframes lb-spin { to { transform: rotate(360deg); } }
.lb-frame {
  position: relative;
  width: min(100cqw - 32px, 100cqh * 1.6); aspect-ratio: 16 / 10; border-radius: var(--r-sm); overflow: hidden;
  cursor: zoom-in; touch-action: pan-y; user-select: none;
}
.lb-frame.zoomed { cursor: zoom-out; touch-action: none; }
.lb-frame img { display: block; width: 100%; height: 100%; object-fit: cover; background: center / cover no-repeat; transition: transform .25s ease; }
.lb-frame.zoomed img { transform: scale(2.4); }
.lb-nav { position: absolute; top: 50%; margin-top: -24px; }
.lb-prev { left: 16px; }
.lb-next { right: 16px; }

.lb-strip { display: flex; gap: 8px; padding: 14px 16px 16px; overflow-x: auto; scrollbar-width: none; }
.lb-strip::-webkit-scrollbar { display: none; }
.lb-thumb { flex: 0 0 92px; aspect-ratio: 4 / 3; padding: 0; border: 0; border-radius: 8px; overflow: hidden; cursor: pointer; background: var(--ink-2); opacity: .5; transition: opacity .15s; }
.lb-thumb:hover, .lb-thumb[aria-pressed='true'] { opacity: 1; }
.lb-thumb[aria-pressed='true'] { outline: 2px solid #fff; outline-offset: -2px; }
.lb-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }

@media (max-width: 680px) {
  .lb-nav { display: none; }
  .lb-stage { padding: 0; }
  .lb-frame { width: min(100cqw, 100cqh * 1.6); border-radius: 0; }
  .lb-thumb { flex-basis: 68px; }
}
@media (prefers-reduced-motion: reduce) {
  .lb[open] { animation: none; }
  .lb-frame img { transition: none; }
}
</style>
