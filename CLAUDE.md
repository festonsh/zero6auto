# zero6auto (test project)

Car import site: cars listed in South Korea (Encar) shown with the price delivered to Kosovo.
Nuxt 4 + Vue 3 + TypeScript. UI copy is Albanian. Design source: the "Page 20" artboards
(TplAuto*) of the Design canvas; local copies are in `design-ref/` (reference only, not built).

## Commands

- `npm run dev`: http://localhost:3000
- `npm test`: unit tests (Vitest), `tests/`
- `npm run test:e2e`: Playwright, `e2e/` (uses the running dev server; ~12 Encar calls on a cold cache; the damage report is answered by the tests themselves)
- `npm run typecheck`, `npm run build`
- Before calling work done: test, test:e2e, typecheck and build must all pass.
- `npm run build` rewrites `.nuxt/`, which the running dev server uses: afterwards the dev server serves stale modules
  ("does not provide an export named …"). Restart `npm run dev` after a build.

## Where things go

- `shared/utils/car.ts`: ALL Encar field conversion + the price formula (`COSTS`, `sellingPriceEur`). Components never read raw API fields.
- `shared/utils/search.ts`: URL filters ⇄ Encar query. The URL is the only source of filter state.
- `shared/types/encar.ts`: raw API shapes.
- `server/utils/encar.ts`: the only code that calls Encar. `server/api/*`: the Encar call inside each route is cached 2 h
  (`defineCachedFunction` in `cars.get.ts` and `car/[id].get.ts`); price ratings are added after the cache.
  Keep `swr: false` there: Nitro's default serves an expired entry of ANY age (4.7 days seen) and hides a sold car's 404.
- `shared/utils/priceRating.ts`: the price rating formula ("Çmim i mirë", "Super çmim"). `server/utils/market.ts`: the prices
  the site has seen (memory + `.data/kv/market-v1`), which ratings are compared against. No extra Encar calls.
- `app/pages/admin`: the admin panel (`/admin`, `/admin/login`, `/admin/vetura/[id]`, new car = `e-re`), layout `admin`.
- `app/pages`: `/`, `/vetura`, `/vetura/[id]`, `/ne-stok`, `/ofertat`, `/gjurmo`, `/kontakt`, `/te-ruajturat`, `/markat`, `/demo/karroceria`. `app/components`: shared UI. Tokens in `app/assets/css/main.css`.

## Own cars and the admin panel (added 2026-12-27, local first; the client will host it on a VM later)

Cars that do not come from Encar (bought in Germany, already in a showroom…) are entered by hand at `/admin` and shown with
the Encar cars. They never cause an Encar call.

- `shared/utils/ownCar.ts`: the fields (`OwnCarData`), the one check both the form and the server run (`validateOwnCar`), and
  the mapping to `CarSummary` / `CarDetail` (`ownToDetail`). An own car carries `own` (origin, location, customs paid,
  description); pages use it to drop every "në Kore" wording, the price rating and the Encar notes. New wording for own
  cars goes behind `car.own`, never into the Encar text.
- Description: written in the panel's editor (`AdminRichText`, Tiptap, admin pages only) and stored as HTML. `toRich()` in
  `shared/utils/richText.ts` keeps nine tags without attributes (p, br, strong, em, u, h3, ul, ol, li) and runs on save AND
  on output; the car page prints it with `v-html` for that reason only. A new format = the tag in `ALLOWED` + a toolbar
  button + a style in `.own-desc`; never allow attributes, links or images without a URL check. The 3000 limit counts text.
- Origin: `ORIGINS` (50 countries + "Tjetër"). Own cars show the country's flag and name (`OriginFlag`: bottom left of the
  card photo, next to the make on the car page); Encar cars show none. Flags are small pictures in `public/flags/<code>.webp`,
  made by `scripts/flags/render.mjs` from the MIT-licensed `flag-icons` set (no flag emoji: Windows does not draw them).
  A new country = a new `ORIGINS` line + run that script.
- Make and model on the car form are lists (2026-12-27, the client's wish): `MAKES`, then that make's models from
  `/api/models` (the site's own list, Encar's names, no Encar call). "Tjetër (shkruaje vetë)" opens a text field for any
  other name; the form still stores plain names, and a stored name the lists lack shows as "Tjetër" with its text.
- Public ids are `z` + row number (`/vetura/z12`); Encar ids are 5–12 digits. `/api/car/z12` and `/api/cars` read the database.
  In a search the matching own cars come first on page 1 (at most 12); they get no rating and do not enter the market prices.
  Draft → 404, sold → 404 `SOLD_OR_REMOVED`, like a sold Encar car.
- `server/utils/db.ts`: SQLite through Node's own `node:sqlite` (no service). File `.data/zero6.db`, photos
  `.data/uploads/cars/<car>/<file>-<width>.webp`; `NUXT_DATA_DIR` moves both. Schema changes = a new entry in `MIGRATIONS`,
  never an edit of an old one. Every table has `dealer_id` (one dealer today). On a host without a writable disk (Vercel)
  `ownDb()` is null: the public site runs on Encar cars alone and the admin routes answer 503. Back up `.data/` on the VM.
- `server/utils/adminAuth.ts`: scrypt passwords, session cookie `z6_admin` (httpOnly, SameSite=Strict, only its hash is
  stored), 5 wrong tries per address or email → 15 min wait. Every `/api/admin/*` route starts with `requireUser(event)`,
  which also refuses changing requests that do not come from this site's pages. Keep that first line in new admin routes.
- Users: `npm run admin:user -- <email> [name]` prints a new password once (same command resets it; `--remove`, `--list`).
  There is no sign-up page and no password reset by email.
- Photos (`adminAddPhoto`): decoded with sharp (anything that is not JPG/PNG/WebP/AVIF is refused), turned upright, camera
  data removed, stored as WebP in 320/640/960/1600. `photoAt()` picks one of those widths. A published car needs ≥ 1 photo.
- `/admin/**` is rendered in the browser only (`routeRules`), `noindex`, and kept out by `robots.txt`. UI text is Albanian.
- Not done yet: `/ne-stok` still reads its own empty list; makes outside `MAKES` (Opel, Škoda…)
  are saved but the make filter does not know them; roles (every user can do everything).
- AutoScout24 / mobile.de (researched 2026-12-27): no public API to read other sellers' listings; both AutoScout24 sites
  forbid automated reading and republishing. Clean routes for a catalogue: a written agreement with the portal, mobile.de's
  Search API account, a partner dealer's own feed, or manual entry here.
- "Kopjo nga AutoScout24" (the client's decision, 2026-12-27, after being told the above): on the new-car form the dealer
  pastes ONE listing link; `/api/admin/import/autoscout24` reads that page and fills the form, and after the first save the
  listing's photos are fetched one by one (`…/photos/import`). `shared/utils/as24.ts` reads the page (`__NEXT_DATA__`,
  German and English labels) and checks every address; `server/utils/as24.ts` makes the calls. Keep it as it is: one listing per click,
  never a search page, a list, a timer or a bulk import; an honest user agent (no browser identity, and no way around a
  403); only `www.autoscout24.de` / `.at` / `.com` and `prod.pictures.autoscout24.net`, redirects not followed. The result is a
  draft, and the form says the photos and text are the seller's. autoscout24.ch (another company, another page) is not read.

## Encar API rules (break these and the site is silently wrong or out of quota)

- Key is `NUXT_ENCAR_API_KEY` in `.env`, server only. Never call Encar from browser code.
- Quota 5,000 requests/day for all calls together (plan since 2026-12-30; resets midnight UTC). Never add cron/setInterval/prefetch loops or calls per brand. Every Encar call stays cached with `maxAge: ENCAR_CACHE_S`.
- `Price` = units of 10,000 KRW → EUR = Price × 6.7 (`krwUnitsToEur`). History costs are plain KRW (`krwToEur`).
- `Year` = YYYYMM (`formatYearMonth`). `FormYear` = model year.
- Labels: use the `en` block (Korean in the top-level fields). Albanian labels are mapped in `car.ts`.
- Photos: relative paths on `https://ci.encar.com`. Prefer `Photos[]` (sorted by `ordering`); bare `Photo` prefix needs `001.jpg`.
- Search params that work (checked 2026-12-20): manufacturer (an unknown name returns 0 cars, not an error and not a list), model (English, needs manufacturer), fuel (gasoline|diesel|hybrid|electric),
  transmission (auto|manual), body (suv|sedan|subcompact|minivan|sports|pickup|coupe|cabrio|wagon; an unknown value returns the accepted list),
  color (white|black|gray|silver|blue|red|green…), priceFrom/priceTo (EUR, Korean price; send whole units, see `unitBoundEur`),
  yearFrom/yearTo, mileageFrom/mileageTo, sort (priceAsc|priceDesc|mileageAsc), page (0-based), count. `bodyType` and `priceDrop` do nothing.
- Damage report (added by encar-api.com on 2026-12-30): `GET /car?id=…&damage=1` returns every insurance claim
  (`accidents[]`, plain KRW) and the inspection report (37 fixed part codes `P011`–`P191` with findings). It is a second
  call per car: `/api/car/<id>/damage` (`server/api/car/[id]/damage.get.ts`, cached and kept like the car), asked by the
  car page only when the visitor comes near "Kontrolli i karrocerisë", never for a list and never for a crawler.
  `toDamageReport()` in `shared/utils/damage.ts` maps it (`REPORT_PARTS`: Albanian names; 11 parts are on the drawing,
  the rest are listed under it). Null means "not known" and is shown that way: `accidents: null` (no insurance record),
  `inspection: null` (no report), `parts: null` (scanned picture), `amount: null` (claim not settled, never €0).
  `complete: false` is treated as a failed call (not cached; the page offers "Provo përsëri").
  The Korean report has no repaint mark per part, only for the whole car; paint work shows as the paint cost of a claim.
  Still not in the API: the 142-point inspection. Never show sample damage as a real car's (`/demo/karroceria` is labelled
  as a sample). Do not fetch Encar's own site API with a faked browser identity (checked 2026-12-25: it refuses honest clients).
- Calls left today come from Encar's `x-ratelimit-remaining` header (`callsLeft()` in `server/utils/encar.ts`). Calls the page
  works without (`/api/cars?_opt=1`: home live count, similar cars) are refused once `QUOTA_RESERVE` (250) or fewer are left,
  so the last calls go to car pages. A cached answer is still served for them.
- Cache time is `ENCAR_CACHE_S` (2 h, `server/utils/encar.ts`). Encar's public terms say 10 min; on 2026-12-25 the client said
  encar-api.com agreed to longer caching, until the quota resets. Every fresh answer is also kept on disk
  (`server/utils/stale.ts`, `.data/kv/stale`, 36 h) and served only when no new call can be made (429/502, never a 404).
  The client expects more than 5,000 calls on busy days (2026-12-30): past the limit visitors must keep seeing the kept
  cars and damage reports, without the newest changes, until the reset. Keep both the 2 h cache and this kept copy.
  A search never made before is then answered from the kept cars (`filterCars`, `partial: true`, the page says so);
  not for body, colour or transmission filters, which a car summary does not hold.
- Sold car → 404 `SOLD_OR_REMOVED` → error page says "u shit". The 404 is remembered for 6 h (`gone` in
  `server/api/car/[id].get.ts`), so old links do not spend a call each time.
- Calls are spent only when a visitor asks for a result: the home search makes no call while filters are being chosen
  ("Kërko" opens `/vetura`, which makes the one call). Do not add live counts that call Encar on every change.
- Crawlers (`isBotUa()` in `shared/utils/bots.ts`, a list of names: a plain /bot/ matched CUBOT phones) may cause at most
  `NUXT_ENCAR_BOT_CALLS` new Encar calls a day (default 500, a tenth of the quota; change it with the plan).
  `public/robots.txt` keeps them out of `/vetura?…` and `/api/`.
- Every other address may cause at most `NUXT_ENCAR_IP_CALLS` new Encar calls an hour (default 120, 0 = off; a car page is two calls): a browser user
  agent is easy to fake and every new filter value or car id is a new call.
- Equal searches must share one cache entry: `parseFilters` reads the make in any case, rounds price to €100 and km to 1,000,
  drops a lower bound of 0 and orders inverted ranges. Keep new filters canonical in the same way.
- No public route may call Encar without a visitor needing the answer (`/api/count` was removed for that reason).

## Price shown to visitors

`priceEur = koreaEur × (1 + marginRate) + marginEur + transportEur` (see `PRICING`).
Decision 2026-12-27 (the client): price of an Encar car on the site = Korean price + 20 % (€1,000 → €1,200). Transport to
Kosovo (€350) is NOT added into the price: cards and the car page show it as a row under the price ("+ Transporti deri në
Kosovë €350"), then "+ Dogana (përafërsisht)" (`encarDuty`: counted on price + transport). The 20 % is never
shown as its own line (`showBreakdown` is true = those two rows). Own cars keep the price typed in the panel. The two numbers in
`PRICING` are the default: the dealer changes them at `/admin/cmimet` (table `settings`, key `pricing`; `server/utils/pricing.ts`
loads them at start and `app/plugins/pricing.ts` hands them to the browser). A make or one model can have its own percentage
(`rules`, same page): `marginRateFor(make, model)` = the model's, else the make's, else the default; always price through
`sellingPriceEur(korea, make, model)`. Read them through `PRICING`, never copy them; the price filter uses the inverse `koreaEurFromSelling`. Cached and kept answers hold the price of the day they
were stored, so every Encar car passes `withCurrentPrice()` on the way out (`withRatings`, `keptCars`): a new formula shows
at once without a new Encar call. Ratings and market prices keep comparing Korean prices (`koreaEur`).
Customs 10 %, excise by fuel, VAT 18 % (`COSTS`) are an estimate, used by the home calculator (with its own €950 transport).

## Price rating

`ratePrice()` compares a car's Korean price with similar cars (same make, model, fuel, engine size) after correcting for age
(-9.6 %/year) and mileage (-2.7 %/10,000 km); slopes fitted on 203 real listings on 2026-12-20. Fewer than 3 similar cars, or
more than 35 % away from the expected price → no rating, and the UI shows none. Trim level is not compared: it is an indicator.
Change cut-offs only in `RATING`.

## Navigation

A new page scrolls to the top only on `page:finish` (`app/router.options.ts`): the old page stays on screen while the new one
loads its data, so scrolling earlier moves the wrong page. `html[data-ready]` marks a hydrated app; e2e tests wait for it (`open()`).

## Performance (measured 2026-12-20, phone, slow 4G, CPU 4×; `scripts/perf/`)

Before → after: home LCP 1548 → ~510 ms, CLS 0.167 → 0; /vetura LCP 1268 → ~830 ms; car page LCP 2460 → ~1400 ms,
CLS 0.1 → 0; JS 346 → 112 KB; card click → car page 1.45 s → 0.28 s. Keep these rules:
- Photos: always through `photoAt()` / `photoSrcset()` (Encar CDN resizes; the bare URL is 640×360). Cards ≤ 640 px,
  gallery ≤ 960 px on phones (`<picture>`), thumbnails 320×240 and only after the main photo (`mainReady`).
- One `fetchpriority="high"` image per page (hero, first card, gallery). Never more.
- Fonts come from `@nuxt/fonts` (self-hosted, fallback metrics). Do not add Google Fonts links back.
- `server/plugins/compress.ts` compresses HTML/JSON (brotli/gzip) in production; static files are pre-compressed.
- Car page DOM order = phone order (photos, price aside, details); desktop places the aside with grid. Content that
  sits above something on screen must come before it in the HTML, or a slow connection paints it late and shifts the page.
- Opening a car from a card: the card puts its data in `useState('car-preview')`; the car page shows it at once
  (`loading` = details not there yet, never present missing fields as facts) and CarCard runs the photo view transition.
  Do not turn on Nuxt's global `experimental.viewTransition`: it freezes the screen until a page's data has loaded.
- Anything only the browser renders (e.g. `server: false` fetches) goes in `<ClientOnly>`, or hydration rebuilds the page.
- Measure without quota: `node scripts/perf/encar-mock.mjs`, then `npm run build` and run `.output/server/index.mjs`
  from another folder with `PORT=3100 NUXT_ENCAR_API_KEY=mock NUXT_ENCAR_BASE_URL=http://localhost:3199/api` (another
  folder, so the fake cars do not enter `.data/kv/market-v1`), then `node scripts/perf/lab.mjs`.

## UI rules

- Brand logos: colour files in `public/brands/<id>.webp` (`BRAND_COLOUR` in `app/utils/brandLogos.ts`), shown without a
  background circle; a brand without a colour file falls back to the one-colour sprite, then to initials.
- Use the CSS variables, not raw hex. Text colours must reach 4.5:1 (`--muted`, `--ok` were darkened from the design for this).
  White text on `--accent` is only 3.1:1: fills under white text use `--accent-strong`, orange text on light backgrounds uses
  `--accent-text`; `--accent` itself is for dark backgrounds, icons and shapes.
- Home page order (2026-12-25, chosen to differ from luxurycarskosova.com, which the first design followed too closely):
  hero → brands (the client wants them right under the hero) → featured cars → `HomeTrust` ("Pse ne") → `HomeSteps` →
  calculator → `HomeJourney` ("Rreth nesh") → FAQ →
  contact. Section animations start with `useInView()`, run once, stay under 5 s and show their end state with reduced motion
  and without JavaScript. Section labels use the global `.kicker` pill.
  The brand line (`HomeBrands`) moves by itself: keep its hover/focus pause and the reduced-motion fallback. Its pause
  button was removed at the client's request (2026-12-25). The client wants it minimal and slim: grey logos, no arrows, no tiles.
- Hero background (2026-12-25): no car photo from the listings. `public/hero/headlight-1600.mp4` (phones: `-960`) is Mixkit clip 49 ("Closeup of red
  sports car", Mixkit Stock Video Free License), graded to graphite; it runs forwards and back and eases to a stop at both
  ends, on motion-interpolated frames at 30 fps, so the loop has no jump (made from the 4K source with ffmpeg); `headlight-*.webp` is its
  first frame and the page's main image. The video loads when the browser is idle, never with reduced motion or data saving,
  and has no pause button (removed at the client's request; reduced motion still stops it). Phones (2026-12-27): the file is
  fetched whole and played from a blob URL, because iOS Safari needs 206 byte-range answers and Nitro's own file server
  (dev, `node .output`) answers 200; a refused autoplay (iOS Low Power Mode) starts on the visitor's first tap. Check a clip's own page before using another: some Mixkit clips are "Restricted" (personal use only).
- `/vetura` filters (2026-12-27, the client's wish): on screens wider than 680 px they open as a window in the middle of the
  screen (`#s-filters`, role dialog: focus moves in and back, Tab stays inside, Escape and a click beside it close it); the
  cars use the full width. Phones keep the panel under the toolbar. Same markup for both, so a new filter is added once.
  Added then: seats (`ulese`: 5, 7, 9 → Encar `seats`, checked), gas (`karburanti=lpg`, checked) and the source
  (`burimi=own`: only the dealer's cars, no Encar call; `burimi=korea`: none of them; `/ofertat` uses `korea`).
  Encar's search has no filter for drivetrain, engine size, accidents or region (unknown parameters are ignored without
  an error, so they would look like they work): do not add those. Free text (`q`) was left out: every text is a new call.
- Home search fields are `DropSelect` (custom dropdown with an icon, select-only combobox); `/vetura` keeps the native
  `FilterSelect`. Dropdown icons are grey (`--muted`): the client found orange icons too much.
- Focus rings use `--accent-strong` (3:1 on light backgrounds and on `--ink`), never `--accent`.
- Real `<button>`/`<a>`, `aria-pressed` for toggles, labels on every input. Check 390px width: no horizontal overflow.
- Placeholders in [BRACKETS] (phone, address, payment terms) are for the client to fill; don't invent them.
