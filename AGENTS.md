# zero6auto (test project)

Car import site: cars listed in South Korea (Encar) shown with the price delivered to Kosovo.
Nuxt 4 + Vue 3 + TypeScript. UI copy is Albanian. Design source: the "Page 20" artboards
(TplAuto*) of the Design canvas; local copies are in `design-ref/` (reference only, not built).

## Commands

- `npm run dev`: http://localhost:3000
- `npm test`: unit tests (Vitest), `tests/`
- `npm run test:e2e`: Playwright, `e2e/` (uses the running dev server; ~12 Encar calls on a cold cache)
- `npm run typecheck`, `npm run build`
- Before calling work done: test, test:e2e, typecheck and build must all pass.

## Where things go

- `shared/utils/car.ts`: ALL Encar field conversion + the price formula (`COSTS`, `sellingPriceEur`). Components never read raw API fields.
- `shared/utils/search.ts`: URL filters ⇄ Encar query. The URL is the only source of filter state.
- `shared/types/encar.ts`: raw API shapes.
- `server/utils/encar.ts`: the only code that calls Encar. `server/api/*`: cached routes (10 min).
- `app/pages`: `/`, `/vetura`, `/vetura/[id]`. `app/components`: shared UI. Tokens in `app/assets/css/main.css`.

## Encar API rules (break these and the site is silently wrong or out of quota)

- Key is `NUXT_ENCAR_API_KEY` in `.env`, server only. Never call Encar from browser code.
- Quota 5,000 requests/day (resets midnight UTC). Never add cron/setInterval/prefetch loops or calls per brand. Every route stays cached with `maxAge: 600` (the most Encar allows).
- `Price` = units of 10,000 KRW → EUR = Price × 6.7 (`krwUnitsToEur`). History costs are plain KRW (`krwToEur`).
- `Year` = YYYYMM (`formatYearMonth`). `FormYear` = model year.
- Labels: use the `en` block (Korean in the top-level fields). Albanian labels are mapped in `car.ts`.
- Photos: relative paths on `https://ci.encar.com`. Prefer `Photos[]` (sorted by `ordering`); bare `Photo` prefix needs `001.jpg`.
- Search params that work (checked 2026-12-20): manufacturer, model (English, needs manufacturer), fuel (gasoline|diesel|hybrid|electric),
  transmission (auto|manual), body (suv|sedan|subcompact|minivan|sports|pickup|coupe|cabrio|wagon; an unknown value returns the accepted list),
  color (white|black|gray|silver|blue|red|green…), priceFrom/priceTo (EUR, Korean price; send whole units, see `unitBoundEur`),
  yearFrom/yearTo, mileageFrom/mileageTo, sort (priceAsc|priceDesc|mileageAsc), page (0-based), count. `bodyType` and `priceDrop` do nothing.
- Not in the API: per-panel damage and the 142-point inspection (only `inspection.accident` / `simpleRepair` booleans).
  `shared/utils/damage.ts` + `CarDamageMap` are ready for a provider's panel list (`CarDetail.panels`, null until then).
  Never show sample damage as a real car's (`/demo/karroceria` is labelled as a sample).
- Sold car → 404 `SOLD_OR_REMOVED` → error page says "u shit".

## Price shown to visitors

`priceEur = koreaEur × (1 + marginRate) + marginEur + transportEur` (see `PRICING`).
Decision 2026-12-20: show the Encar price as is for now (all PRICING extras 0, `showBreakdown: false`); the client will give the
real formula later. Change numbers only in `PRICING`; the price filter uses the inverse `koreaEurFromSelling`, so both stay in sync.
Customs 10 %, excise by fuel, VAT 18 % (`COSTS`) are an estimate, used by the home calculator (with its own €950 transport).

## UI rules

- Use the CSS variables, not raw hex. Text colours must reach 4.5:1 (`--muted`, `--ok` were darkened from the design for this).
- Real `<button>`/`<a>`, `aria-pressed` for toggles, labels on every input. Check 390px width: no horizontal overflow.
- Placeholders in [BRACKETS] (phone, address, payment terms) are for the client to fill; don't invent them.
