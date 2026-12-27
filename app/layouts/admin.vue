<script setup lang="ts">
/**
 * The admin panel's frame: a side bar with the sections (no public header or footer), never indexed.
 * Wide screens: the bar stays on the left. Narrow screens: a top bar with a menu button that slides the same bar in.
 * The pages under /admin are rendered in the browser only (routeRules in nuxt.config.ts).
 */
const { user, signOut } = useAdmin()
const route = useRoute()
useHead({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] })

/** Each section: its address, name, icon (24×24 stroke path) and the addresses it counts as "here" for. */
const NAV = [
  { to: '/admin', label: 'Veturat', here: (p: string) => p === '/admin' || (p.startsWith('/admin/vetura/') && !p.endsWith('/e-re')), icon: 'M5 16.5V12l1.8-4.6A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.4L19 12v4.5M3.5 12h17M7 16.5v1.5M17 16.5v1.5M4 16.5h16M7.5 14h.01M16.5 14h.01' },
  { to: '/admin/vetura/e-re', label: 'Veturë e re', here: (p: string) => p === '/admin/vetura/e-re', icon: 'M12 5v14M5 12h14' },
  { to: '/admin/cmimet', label: 'Çmimet', here: (p: string) => p === '/admin/cmimet', icon: 'M17.5 7.5A6.5 6.5 0 1 0 17.5 16.5M4 10.5h9M4 13.5h9' },
]
const initials = computed(() => (user.value?.name || user.value?.email || '?').trim().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join(''))

// The slide-in menu of narrow screens. It closes on a page change, on Escape and on a press outside it.
const open = ref(false)
const narrow = ref(false)
const menuBtn = ref<HTMLButtonElement>()
let media: MediaQueryList | undefined
const onMedia = () => { narrow.value = !!media?.matches; if (!narrow.value) open.value = false }
function close(focusButton = false) {
  if (!open.value) return
  open.value = false
  if (focusButton) nextTick(() => menuBtn.value?.focus())
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(true) }
watch(() => route.fullPath, () => close())
onMounted(() => {
  media = window.matchMedia('(max-width: 960px)')
  onMedia()
  media.addEventListener('change', onMedia)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  media?.removeEventListener('change', onMedia)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div class="ad" :class="{ 'ad--in': user, 'ad--open': open }">
    <template v-if="user">
      <header class="ad-top">
        <button ref="menuBtn" type="button" class="ad-menu" aria-controls="ad-side" :aria-expanded="open" aria-label="Menyja" @click="open = !open">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <NuxtLink to="/admin" class="ad-logo display">zero6auto <span>Paneli</span></NuxtLink>
      </header>
      <div class="ad-shade" aria-hidden="true" @click="close()" />
      <aside id="ad-side" class="ad-side" :inert="narrow && !open">
        <NuxtLink to="/admin" class="ad-logo display">zero6auto <span>Paneli</span></NuxtLink>
        <nav class="ad-nav" aria-label="Paneli">
          <span class="ad-nav-title">Menaxhimi</span>
          <NuxtLink v-for="n in NAV" :key="n.to" :to="n.to" :class="{ here: n.here(route.path) }" :aria-current="n.here(route.path) ? 'page' : undefined">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="n.icon" /></svg>
            <span>{{ n.label }}</span>
          </NuxtLink>
          <span class="ad-nav-title">Faqja</span>
          <a href="/" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M11 6H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4" /></svg>
            <span>Faqja publike</span>
          </a>
        </nav>
        <div class="ad-user">
          <span class="ad-avatar" aria-hidden="true">{{ initials }}</span>
          <span class="ad-who">
            <strong>{{ user.name || 'Përdorues' }}</strong>
            <span class="ad-mail">{{ user.email }}</span>
          </span>
          <button type="button" class="ad-out" aria-label="Dil" title="Dil" @click="signOut">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h10" /></svg>
          </button>
        </div>
      </aside>
    </template>
    <header v-else class="ad-top ad-top--out">
      <NuxtLink to="/admin" class="ad-logo display">zero6auto <span>Paneli</span></NuxtLink>
    </header>
    <main id="main" class="ad-main">
      <slot />
    </main>
  </div>
</template>

<style>
/* Shared by every admin page (not scoped: the pages use these classes). `--ad-side` is the side bar's width: 0 on
   narrow screens and before sign-in; bars fixed to the bottom of a page start after it. */
.ad { --ad-side: 0px; min-height: 100vh; background: var(--bg); color: var(--ink); }
.ad-logo { font-size: 20px; font-weight: 700; white-space: nowrap; }
.ad-logo span { font-size: 11px; font-weight: 600; margin-left: 6px; padding: 3px 7px; border-radius: 6px; background: var(--accent-strong); color: #fff; vertical-align: middle; letter-spacing: .02em; }

/* Top bar: narrow screens, and the sign-in page. */
.ad-top {
  position: sticky; top: 0; z-index: 20; display: none; align-items: center; gap: 10px; min-height: 56px; padding: 6px 12px;
  background: var(--ink); color: #fff;
}
.ad-top--out { display: flex; padding: 6px 20px; background: var(--surface); color: var(--ink); border-bottom: 1px solid var(--line); }
.ad-menu { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 10px; background: transparent; color: inherit; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.ad-menu:hover { background: rgba(255, 255, 255, .1); }
.ad-shade { display: none; }

/* Side bar */
.ad-side {
  position: fixed; inset: 0 auto 0 0; z-index: 30; width: 256px; padding: 20px 14px 14px; display: flex; flex-direction: column; gap: 22px;
  background: var(--ink); color: #fff; overflow-y: auto;
}
.ad-side .ad-logo { padding: 4px 10px; }
.ad-nav { display: flex; flex-direction: column; gap: 2px; flex: 1; min-height: 0; }
.ad-nav-title { margin: 14px 12px 6px; font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: rgba(255, 255, 255, .62); }
.ad-nav-title:first-child { margin-top: 0; }
.ad-nav a {
  position: relative; display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 12px; border-radius: 10px;
  font-weight: 500; font-size: 14.5px; color: rgba(255, 255, 255, .82); transition: background-color .12s, color .12s;
}
.ad-nav a svg { flex: none; }
.ad-nav a:hover { background: rgba(255, 255, 255, .08); color: #fff; }
.ad-nav a.here { background: rgba(255, 255, 255, .13); color: #fff; font-weight: 600; }
.ad-nav a.here::before { content: ''; position: absolute; left: -14px; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--accent); }
.ad-user { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 12px; background: rgba(255, 255, 255, .07); min-width: 0; }
.ad-avatar { flex: none; width: 36px; height: 36px; border-radius: 50%; background: var(--accent-strong); color: #fff; display: grid; place-items: center; font-size: 13px; font-weight: 700; }
.ad-who { display: flex; flex-direction: column; min-width: 0; flex: 1; font-size: 13.5px; line-height: 1.3; }
.ad-who strong, .ad-mail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ad-mail { font-size: 12px; color: rgba(255, 255, 255, .7); }
.ad-out { flex: none; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 10px; background: transparent; color: rgba(255, 255, 255, .82); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
.ad-out:hover { background: rgba(255, 255, 255, .12); color: #fff; }
.ad-side a:focus-visible, .ad-side button:focus-visible, .ad-top a:focus-visible, .ad-menu:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.ad--in { --ad-side: 256px; }
.ad-main { max-width: 1120px; margin: 0 auto; padding: 32px 28px 96px; }
.ad--in .ad-main { margin-left: var(--ad-side); max-width: none; }
.ad--in .ad-main > * { max-width: 1120px; margin-left: auto; margin-right: auto; }

@media (max-width: 960px) {
  .ad--in { --ad-side: 0px; }
  .ad-top { display: flex; }
  .ad-side { width: min(284px, 86vw); transform: translateX(-100%); visibility: hidden; transition: transform .22s ease, visibility 0s .22s; }
  .ad--open .ad-side { transform: none; visibility: visible; transition: transform .22s ease; }
  .ad--open .ad-shade { display: block; position: fixed; inset: 0; z-index: 25; background: rgba(0, 0, 0, .45); }
  .ad-main { padding: 20px 14px 96px; }
}
@media (prefers-reduced-motion: reduce) { .ad-side { transition: none !important; } }

.ad-h1 { margin: 0; font-size: 28px; line-height: 1.15; overflow-wrap: anywhere; }
.ad-head { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }

.ad-card { background: var(--surface); border-radius: var(--r-md); padding: 24px; }
.ad-card + .ad-card { margin-top: 14px; }
.ad-card h2 { margin: 0 0 4px; font-size: 19px; letter-spacing: -.01em; }
.ad-card .ad-sub { margin: 0 0 16px; color: var(--muted); font-size: 14px; }
.ad-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 16px; align-items: start; }
.ad-span2 { grid-column: span 2; }
.ad-span3 { grid-column: 1 / -1; }

.ad-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.ad-field > label, .ad-field > .ad-label { font-size: 13.5px; font-weight: 600; }
.ad-field > label .muted, .ad-field > .ad-label .muted { font-weight: 400; }
.ad-field .ad-hint { font-size: 12.5px; color: var(--muted); }
.ad-input {
  width: 100%; min-height: 48px; padding: 11px 14px; border: 1px solid var(--line); border-radius: var(--r-sm);
  background-color: var(--surface); color: var(--ink); font: inherit; font-size: 15px; line-height: 1.4;
  transition: border-color .15s, box-shadow .15s;
}
.ad-input::placeholder { color: var(--muted-dark); }
textarea.ad-input { min-height: 140px; resize: vertical; line-height: 1.5; }
/* Selects look like the text fields: same height and inner spacing, with our own arrow (the browser's differs per system). */
select.ad-input {
  appearance: none; padding-right: 40px; cursor: pointer; text-overflow: ellipsis;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%235F6468' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 14px center;
}
.ad-input:hover:not(:disabled) { border-color: var(--muted-dark); }
.ad-input:focus-visible { outline: none; border-color: var(--ink); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-strong) 28%, transparent); }
.ad-input:disabled { background-color: var(--surface-2); color: var(--muted); cursor: not-allowed; }
.ad-input[aria-invalid='true'] { border-color: #B3261E; }
/* A field with its unit at the right edge ("km", "€"): the unit is decoration, the label already names it. */
.ad-unit { position: relative; display: block; }
.ad-unit::after {
  content: attr(data-unit); position: absolute; right: 14px; top: 50%; transform: translateY(-50%);
  color: var(--muted); font-size: 14px; font-weight: 500; pointer-events: none;
}
.ad-unit .ad-input { padding-right: 52px; }
.ad-err { color: #A3221B; font-size: 13px; font-weight: 500; }
.ad-check { display: flex; align-items: flex-start; gap: 10px; min-height: 44px; padding: 10px 0; font-size: 14.5px; cursor: pointer; }
.ad-check input { width: 20px; height: 20px; flex: none; margin: 1px 0 0; accent-color: var(--accent-strong); }

.ad-alert { margin: 0 0 14px; padding: 12px 16px; border-radius: var(--r-sm); font-size: 14.5px; font-weight: 500; overflow-wrap: anywhere; }
.ad-alert--bad { background: #FBE9E7; color: #8C1D18; }
.ad-alert--ok { background: var(--ok-soft); color: #0E5132; }
.ad-pill { display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 6px; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
.ad-pill--draft { background: var(--surface); color: var(--ink); box-shadow: inset 0 0 0 1px var(--muted-dark); }
.ad-pill--published { background: var(--ok-soft); color: #0E5132; }
.ad-pill--sold { background: var(--ink); color: #fff; }
.ad-btn-sm { height: 40px; padding: 0 14px; font-size: 14px; }
.ad-danger { background: transparent; border-color: #B3261E; color: #A3221B; }
.ad-danger:hover { background: #B3261E; color: #fff; }

@media (max-width: 860px) {
  .ad-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ad-span2, .ad-span3 { grid-column: 1 / -1; }
}
@media (max-width: 560px) {
  .ad-card { padding: 16px; }
  .ad-grid { grid-template-columns: minmax(0, 1fr); }
  .ad-h1 { font-size: 24px; }
}
</style>
