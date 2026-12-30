# zero6auto

Nuxt 4 site for browsing vehicles listed in South Korea with prices shown in euros. Site copy is in Albanian.

## Local development

Use Node.js 24.11 or newer in the 24.x series. Install dependencies with `npm ci`, copy `.env.example` to `.env`, set `NUXT_ENCAR_API_KEY`, then run `npm run dev`.

The key is used only by server routes. Never add it to a `NUXT_PUBLIC_` variable or commit `.env`.

## Deploy on Vercel

Import this repository in Vercel and select the Nuxt framework. Keep the root directory as the repository root and the default build command (`npm run build`). Nuxt and Nitro detect Vercel and generate the server function automatically; this app needs server rendering for its `/api` routes.

In Vercel Project Settings → Environment Variables, set `NUXT_ENCAR_API_KEY` for Production and any Preview environment that should show live cars. The optional `NUXT_ENCAR_BOT_CALLS` and `NUXT_ENCAR_IP_CALLS` limits are described in `.env.example`. Avoid giving preview deployments the production key if they do not need live Encar data: they share the same provider quota.

After deployment, open `/` and `/vetura`, then check a car detail page. Without the key, the pages that need Encar data return an error. Static pages can still render.

Encar allows 5,000 calls per day on the current plan. The app caches answers and tracks limits in server memory; Vercel functions may run in more than one instance or restart, so those safeguards are not shared across instances. Encar's own quota remains the hard limit. For sustained production traffic, configure shared durable cache and rate-limit storage before depending on the app's in-memory call budgets. The stale-answer store in `server/utils/stale.ts` is local to a function instance and is not durable on Vercel.

## Checks

`npm test`, `npm run test:e2e`, `npm run typecheck`, and `npm run build` must pass before release. The Playwright suite uses a running development server and may consume Encar calls when its cache is cold.
