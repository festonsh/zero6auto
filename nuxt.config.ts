// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],

  // Fonts are downloaded at build time and served from this site, with fallback metrics that
  // keep the layout still while they load (the Google Fonts swap moved the home hero by 45 px).
  modules: ['@nuxt/fonts'],
  fonts: {
    // Our families are set in CSS variables (--display, --body), which the module reads only with this.
    processCSSVariables: true,
    defaults: { weights: [400, 500, 600, 700], styles: ['normal'], subsets: ['latin', 'latin-ext'] },
  },

  nitro: {
    // Static files are stored pre-compressed (brotli + gzip): JS went over the wire uncompressed (346 KB vs ~140 KB).
    compressPublicAssets: true,
    // Production: cached Encar answers live in memory. Bounded, so a long-running server does not grow without end
    // (each search answer is about 25 KB, and every new filter value is a new entry).
    storage: { cache: { driver: 'lru-cache', max: 2000 } },
  },

  routeRules: {
    // Pages without Encar data: rendered once at build time, served as static files.
    '/kontakt': { prerender: true },
    '/gjurmo': { prerender: true },
    '/demo/karroceria': { prerender: true },
    '/brands/**': { headers: { 'cache-control': 'public, max-age=86400' } },
    // The admin panel: rendered in the browser only (it shows nothing without a session), never indexed or cached.
    '/admin/**': { ssr: false, headers: { 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store' } },
    '/admin': { ssr: false, headers: { 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store' } },
    '/brand-logos.svg': { headers: { 'cache-control': 'public, max-age=86400' } },
  },

  // Server-only secrets. Set NUXT_ENCAR_API_KEY in .env, never in browser code.
  runtimeConfig: {
    encarApiKey: '',
    encarBaseUrl: 'https://api.encar-api.com/api',
    // New Encar calls per day that crawlers may cause (a tenth of the 5,000 a day). NUXT_ENCAR_BOT_CALLS.
    encarBotCalls: 500,
    // New Encar calls per hour from one visitor address (0 = no limit). NUXT_ENCAR_IP_CALLS.
    // A car page is two calls (the car, then its damage report), so 120 = about 60 cars an hour.
    encarIpCalls: 120,
    public: {
      // The site's public address, without a slash at the end: share pictures need a full URL. NUXT_PUBLIC_SITE_URL.
      siteUrl: 'https://zero6auto.vercel.app',
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'sq' },
      title: 'zero6auto · Vetura nga Korea',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Vetura nga Korea e Jugut, të inspektuara, me transport deri në Kosovë.' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        // Every car photo comes from this host: open the connection while the HTML is still arriving.
        { rel: 'preconnect', href: 'https://ci.encar.com' },
      ],
    },
  },
})
