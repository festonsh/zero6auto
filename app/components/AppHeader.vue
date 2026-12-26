<script setup lang="ts">
const route = useRoute()
const { count } = useFavourites()
const open = ref(false)
const compact = ref(false)
const stuck = ref(false)
let lastY = 0
let phone: MediaQueryList | undefined

function trackScroll() {
  // Clamp Safari's elastic scroll and ignore small changes in direction.
  const page = document.documentElement
  const y = Math.max(0, Math.min(window.scrollY, page.scrollHeight - page.clientHeight))
  stuck.value = y >= 12
  if (y <= 12) compact.value = false
  else if (!open.value && Math.abs(y - lastY) < 10) return
  else if (!open.value) compact.value = y > lastY
  lastY = y
}
function syncHeader() {
  window.removeEventListener('scroll', trackScroll)
  compact.value = false
  lastY = window.scrollY
  stuck.value = !!phone?.matches && lastY >= 12
  if (phone?.matches) window.addEventListener('scroll', trackScroll, { passive: true })
}
onMounted(() => {
  phone = window.matchMedia('(max-width: 680px)')
  phone.addEventListener('change', syncHeader)
  syncHeader()
})
onBeforeUnmount(() => {
  phone?.removeEventListener('change', syncHeader)
  window.removeEventListener('scroll', trackScroll)
})

/** Same five links as the design header. Stock badge only when there are cars in stock. */
const STOCK_COUNT: number = 0
const NAV = [
  { label: 'Ballina', to: '/', badge: null as number | null },
  { label: 'Vetura', to: '/vetura' },
  { label: 'Në stok', to: '/ne-stok', badge: STOCK_COUNT || null },
  { label: 'Ofertat', to: '/ofertat' },
  { label: 'Gjurmo veturën', to: '/gjurmo' },
]

const { $locale: language } = useNuxtApp()
const LANGS = [
  { code: 'sq', label: 'Shqip' },
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
] as const
function setLanguage(code: typeof LANGS[number]['code']) {
  language.value = code
  menu.value = null
}
// One dropdown open at a time (language or delivery country).
const menu = ref<'lang' | 'country' | null>(null)
const langOpen = computed(() => menu.value === 'lang')
const countryOpen = computed(() => menu.value === 'country')
const langRoot = ref<HTMLElement>()
const countryRoot = ref<HTMLElement>()
function toggle(m: 'lang' | 'country') { menu.value = menu.value === m ? null : m }
function onDocClick(e: MouseEvent) {
  const root = menu.value === 'lang' ? langRoot.value : menu.value === 'country' ? countryRoot.value : null
  if (root && !root.contains(e.target as Node)) menu.value = null
}
/** Escape closes the open dropdown and gives the focus back to its button. */
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  const root = menu.value === 'lang' ? langRoot.value : menu.value === 'country' ? countryRoot.value : null
  if (root) { menu.value = null; root.querySelector<HTMLElement>('button')?.focus() }
  open.value = false
}
onMounted(() => { document.addEventListener('click', onDocClick); document.addEventListener('keydown', onKey) })
onBeforeUnmount(() => { document.removeEventListener('click', onDocClick); document.removeEventListener('keydown', onKey) })

// Delivery country, picked from a dropdown. Remembered on this device.
const COUNTRIES = ['Kosovë', 'Shqipëri', 'Maqedoni e V.']
const country = useState('country', () => 0)
onMounted(() => {
  try { const v = Number(localStorage.getItem('zero6auto:country')); if (v >= 0 && v < COUNTRIES.length) country.value = v } catch { /* storage blocked */ }
})
/** Selects a delivery country, remembers it and closes the dropdown (focus back on its button). */
function pickCountry(i: number) {
  country.value = i
  try { localStorage.setItem('zero6auto:country', String(i)) } catch { /* keep in memory */ }
  if (menu.value === 'country') { menu.value = null; countryRoot.value?.querySelector<HTMLElement>('button')?.focus() }
}

function isActive(to: string) {
  if (to === '/') return route.path === '/' && !route.hash
  if (to.includes('#')) return false
  return route.path.startsWith(to)
}

watch(() => route.fullPath, () => { open.value = false; menu.value = null })
</script>

<template>
  <header class="h-root" :class="{ stuck, compact: compact && !open }">
    <div class="h-bar">
      <NuxtLink to="/" :aria-label="$tr('zero6auto, ballina')"><AppLogo text-only /></NuxtLink>
      <nav class="h-nav" :aria-label="$tr('Navigimi kryesor')">
        <NuxtLink v-for="n in NAV" :key="n.to" :to="n.to" class="h-link" :aria-current="isActive(n.to) ? 'page' : undefined">
          {{ $tr(n.label) }}<span v-if="n.badge" class="num h-badge">{{ n.badge }}</span>
        </NuxtLink>
      </nav>
      <div class="h-tools">
        <NuxtLink to="/te-ruajturat" class="h-fav" :aria-label="$tr(`Të ruajturat: ${count}`)">
          <AppIcon name="heart" :size="20" />
          <ClientOnly><span class="num h-fav-n" aria-hidden="true">{{ count }}</span></ClientOnly>
        </NuxtLink>
        <div ref="langRoot" class="h-lang">
          <button type="button" class="h-pill" :aria-expanded="langOpen" aria-controls="h-langs" :aria-label="$tr('Gjuha')" @click="toggle('lang')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></svg>
            {{ language.toUpperCase() }}<AppIcon name="chevron" :size="14" :style="langOpen ? 'transform: rotate(180deg)' : ''" />
          </button>
          <Transition name="open">
            <ul v-show="langOpen" id="h-langs" class="h-langs">
              <li v-for="l in LANGS" :key="l.code">
                <button type="button" class="h-lang-o" :lang="l.code" :class="{ on: l.code === language }" :aria-pressed="l.code === language" @click="setLanguage(l.code)">
                  {{ l.label }}<AppIcon v-if="l.code === language" name="check" :size="16" />
                </button>
              </li>
            </ul>
          </Transition>
        </div>
        <div ref="countryRoot" class="h-lang h-country">
          <button
            type="button" class="h-pill" :aria-expanded="countryOpen" aria-controls="h-countries"
            :aria-label="$tr(`Vendi i dorëzimit: ${COUNTRIES[country]}`)" @click="toggle('country')"
          >
            <AppIcon name="pin" />{{ $tr(COUNTRIES[country]) }}<AppIcon name="chevron" :size="14" :style="countryOpen ? 'transform: rotate(180deg)' : ''" />
          </button>
          <Transition name="open">
            <ul v-show="countryOpen" id="h-countries" class="h-langs" :aria-label="$tr('Vendi i dorëzimit')">
              <li v-for="(c, i) in COUNTRIES" :key="c">
                <button type="button" class="h-lang-o" :class="{ on: i === country }" :aria-pressed="i === country" @click="pickCountry(i)">
                  {{ $tr(c) }}<AppIcon v-if="i === country" name="check" :size="16" />
                </button>
              </li>
            </ul>
          </Transition>
        </div>
        <NuxtLink to="/kontakt" class="btn btn-acc h-cta" :aria-label="$tr('Na kontaktoni')">
          <AppIcon name="phone" /><span class="h-cta-t">{{ $tr('Na kontaktoni') }}</span>
        </NuxtLink>
        <button
          type="button" class="btn btn-soft btn-icon h-burger" :aria-expanded="open" aria-controls="h-drawer"
          :aria-label="$tr(open ? 'Mbyll menynë' : 'Hap menynë')" @click="open = !open"
        >
          <AppIcon :name="open ? 'close' : 'menu'" :size="20" />
        </button>
      </div>
    </div>
    <div v-show="open" id="h-drawer" class="h-drawer">
      <nav :aria-label="$tr('Navigimi në celular')">
        <NuxtLink v-for="n in NAV" :key="n.to" :to="n.to" class="h-mlink" :aria-current="isActive(n.to) ? 'page' : undefined">
          <span>{{ $tr(n.label) }}</span><span v-if="n.badge" class="num h-badge">{{ n.badge }}</span>
        </NuxtLink>
      </nav>
      <div class="h-mtools">
        <button v-for="l in LANGS" :key="l.code" type="button" class="h-chip" :class="{ on: l.code === language }" :lang="l.code" :aria-label="l.label" :aria-pressed="l.code === language" @click="setLanguage(l.code)">{{ l.code.toUpperCase() }}</button>
        <label class="h-pill h-mcountry">
          <AppIcon name="pin" :size="16" /><span class="sr-only">{{ $tr('Vendi i dorëzimit') }}</span>
          <select :value="country" @change="pickCountry(Number(($event.target as HTMLSelectElement).value))">
            <option v-for="(c, i) in COUNTRIES" :key="c" :value="i">{{ $tr(c) }}</option>
          </select>
        </label>
      </div>
      <NuxtLink to="/kontakt" class="btn btn-acc btn-lg"><AppIcon name="phone" />{{ $tr('Na kontaktoni') }}</NuxtLink>
    </div>
  </header>
</template>

<style scoped>
.h-root { padding: 16px 16px 0; position: relative; z-index: 20; }
.h-bar {
  height: 68px; background: var(--surface); border-radius: var(--r-md);
  padding: 0 10px 0 26px; display: flex; align-items: center; gap: 36px;
}
.h-nav { display: flex; gap: 4px; }
.h-link {
  height: 44px; padding: 0 16px; border-radius: var(--r-pill); display: inline-flex; align-items: center;
  font-size: 15px; font-weight: 500; transition: color .15s;
}
.h-link:hover { color: var(--accent-text); }
.h-link[aria-current='page'] { background: var(--bg); }
.h-tools { margin-left: auto; display: flex; align-items: center; gap: 8px; }
.h-fav {
  position: relative; width: 48px; height: 48px; border-radius: var(--r-pill); background: var(--bg);
  display: flex; align-items: center; justify-content: center;
}
.h-fav-n {
  position: absolute; right: 4px; top: 4px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: var(--r-pill);
  background: var(--ink); color: #fff; font-size: 11px; font-weight: 600; display: flex; align-items: center; justify-content: center;
}
.h-fav { color: var(--ink); transition: background .15s; }
.h-fav:hover, .h-pill:hover { background: #E2E4DF; }
.h-badge {
  min-width: 22px; height: 22px; padding: 0 7px; border-radius: var(--r-pill); background: var(--accent-strong); color: #fff;
  font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; margin-left: 8px;
}
.h-pill {
  height: 48px; padding: 0 16px; border-radius: var(--r-pill); border: 0; background: var(--bg); display: flex; align-items: center;
  gap: 8px; cursor: pointer; font-size: 14px; font-weight: 500; color: var(--ink); white-space: nowrap; transition: background .15s;
}
.h-pill svg:last-child { transition: transform .2s ease; }
.h-lang { position: relative; }
.h-langs {
  position: absolute; right: 0; top: 56px; width: 200px; list-style: none; margin: 0; background: var(--surface);
  border-radius: 10px; padding: 6px; border: 1px solid var(--line); box-shadow: 0 16px 40px rgba(14,16,18,.1);
}
.h-lang-o {
  width: 100%; height: 42px; padding: 0 14px; border: 0; border-radius: 8px; background: none; color: inherit; font: inherit;
  display: flex; align-items: center; justify-content: space-between; font-size: 14px; text-align: left;
}
button.h-lang-o { cursor: pointer; }
button.h-lang-o:hover { background: var(--bg); }
.h-lang-o.on { background: var(--bg); font-weight: 600; }
.h-lang-o small { font-size: 12px; }
.h-mtools { display: flex; gap: 6px; padding: 8px 6px 4px; flex-wrap: wrap; }
.h-chip { border: 0; cursor: pointer; height: 44px; min-width: 52px; padding: 0 14px; border-radius: var(--r-pill); background: var(--bg); font-size: 14px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; color: var(--muted); }
.h-chip.on { background: var(--ink); color: #fff; }
.h-mcountry { height: 44px; padding-right: 10px; }
.h-mcountry select { border: 0; background: transparent; font: inherit; color: inherit; cursor: pointer; }
.h-cta { height: 48px; }
.h-burger { display: none; }
.h-drawer {
  position: absolute; left: 16px; right: 16px; top: calc(100% + 8px); z-index: 60;
  max-height: calc(100dvh - var(--header-height) - 20px); overflow-y: auto;
  background: var(--surface); border-radius: var(--r-md); padding: 10px;
  display: flex; flex-direction: column; gap: 8px; box-shadow: 0 20px 40px rgba(14,16,18,.12);
}
.h-drawer nav { display: flex; flex-direction: column; }
.h-mlink { min-height: 52px; padding: 0 16px; border-radius: 10px; display: flex; align-items: center; justify-content: space-between; font-size: 17px; font-weight: 500; }
.h-mlink[aria-current='page'] { background: var(--bg); }

@media (min-width: 1101px) { .h-drawer { display: none !important; } }
@media (max-width: 1380px) { .h-country { display: none; } .h-bar { gap: 20px; } }
@media (max-width: 1100px) {
  .h-nav, .h-lang { display: none; }
  .h-burger { display: flex; }
  .h-bar { gap: 16px; }
}
@media (max-width: 680px) {
  .h-root { margin-top: 12px; padding: 0 var(--pad-edge); position: sticky; top: 0; z-index: 50; }
  .stuck .h-bar { border-radius: 0 0 var(--r-md) var(--r-md); box-shadow: 0 4px 16px color-mix(in srgb, var(--ink) 12%, transparent); }
  .h-tools :is(.h-fav, .h-cta) { transition: opacity .16s, transform .16s, visibility .16s; }
  .compact .h-tools :is(.h-fav, .h-cta):not(:focus-visible) {
    opacity: 0; visibility: hidden; pointer-events: none; transform: translateY(-5px);
  }
  .h-bar { height: var(--header-height); padding: 0 12px; }
  .h-cta { width: 48px; padding: 0; }
  .h-cta-t { display: none; }
  .h-drawer { left: 12px; right: 12px; }
}
/* Smallest phones (320 px): everything must fit in one row. */
@media (max-width: 380px) {
  .h-bar { padding: 0 4px 0 12px; gap: 8px; }
  .h-tools { gap: 6px; }
  .h-fav, .h-cta, .h-burger { width: 44px; height: 44px; }
  .h-bar :deep(.word) { font-size: 19px; }
}
</style>
