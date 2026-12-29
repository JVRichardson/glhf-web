# Project Context & Rules: Universal Collectibles Database & Marketplace

_Last updated: 2026-12-29 (latest pushed commit: `6311d12` on `origin/master`)_

## 1. Project Vision & Market Scope
- **Working Title:** Universal Collectibles Database & Marketplace
- **Repo:** `https://github.com/JVRichardson/glhf-web.git` (default branch: `master`)
- **Primary Market:** Australia (`AUD` currency, `en-AU` locale, Australian retailers such as The Gamesmen, Retro Sales, Sydney Retro, RetroExchange, eBay Australia).
- **Future Markets:** International.
- **Core Differentiator:** An interconnected, cross-category collectibles catalogue—not disconnected single-category lists. Users discover items across **Video Games & Arcade**, **Toys & Action Figures**, **Movies & TV**, **Gaming Hardware**, and **Other Collectibles** via shared **Franchises**, **Characters**, **Manufacturers**, and **Item Relationships** (e.g., searching *"Alien vs. Predator"* surfaces the 1994 Capcom CPS-2 arcade PCB, NECA 7" scale figures, Region B Blu-rays, and CPS-2 motherboards together).

## 2. Strict Technical & Architectural Rules
- **Language:** TypeScript ONLY (`.ts` and `.tsx` with strict typing). Do NOT create `.js` or `.jsx` source files.
- **Framework & Stack:** Next.js `16.5.3` App Router (`src/app/`, `cacheComponents: true`, `partialPrefetching: true`) + Material UI `v9` (`@mui/material` `^9.6.0`, `@mui/icons-material`, `@mui/material-nextjs`) + **Zod v4** (`^4.6.7`) + **Drizzle ORM** (`^0.45.4`). No Tailwind CSS.
- **Node Version Note:** Use **Node v26.x LTS** (e.g. `v26.15.1`). Node `v27.0.0-alpha` crashes Next.js 16.5.3 with `TypeError: rawHeaders.hasOwnProperty is not a function`.
- **Next.js 16 Prerendering / Cache Components Rules:**
  - Read relevant docs in `node_modules/next/dist/docs/` before writing Next.js-specific code.
  - Wrap dynamic runtime access (`params`, `searchParams`, client hooks like `usePathname()`) and uncached Postgres reads in Server Component pages inside `<Suspense>`.
  - Parameterless dynamic API routes (`health`, `dashboard/summary`, `filters`) call `await connection()`.
  - Always call `unstable_rethrow(err)` in API route error handlers (`src/lib/api/http.ts`) so `NEXT_PRERENDER_INTERRUPTED` is not swallowed.
  - Keep `/*turbopackIgnore: true*/` on dynamic `fs` calls in `src/lib/ingestion/channels/csv.ts` so Turbopack doesn't trace the whole workspace.
- **MUI v9 Prop Rules:**
  - Do not pass `display="block"` as a top-level prop on `<Typography>`; use `sx={{ display: 'block' }}`.
  - `TextField` uses `slotProps={{ htmlInput: ... }}` (not `inputProps`).
  - `ListItemText` `slotProps.primary` expects `sx: { fontWeight: 700 }`.
  - Do not pass Next.js `Link` as `component={Link}` from Server Components into Client Components, and never nest `<button>` inside `<a>`.
- **Layered Data Architecture:**
  - UI Components (`src/components/`) and App Pages (`src/app/`) MUST NEVER import JSON mock datasets directly.
  - Always route data access through typed Services (`src/services/`) and Repositories (`src/data/repositories/`) backed by `src/types/collectibles.ts`.
  - Separate universal item attributes from `categoryAttributes` (`VideoGameAttributes`, `ToyFigureAttributes`, `MovieTvAttributes`, `HardwareAttributes`).
- **Per-Channel Ingestion Architecture:**
  - Keep every external data source ("channel") isolated under `src/lib/ingestion/channels/<channel>.ts` implementing `SourceChannel` (`src/lib/ingestion/types.ts`), registered in `src/lib/ingestion/registry.ts`, and executed via the shared runner (`src/lib/ingestion/runner.ts` / `scripts/ingest/run.ts`). Never mix source-specific API fetching or parsing across channels.
- **Pricing & Data Integrity Rules:**
  - Never treat an active retailer asking price as confirmed market value.
  - Always track and display **Current Asking Listings**, **Confirmed Completed Sales**, and **Estimated Market Value** separately.
  - Recompute `market_estimates` strictly from `completed_sales` (Tukey `1.5*IQR`, 365-day window, currency isolation).
  - Flag mock records with `isMockData: true` (`isMockData` is typed `boolean`).
- **Security & Env Hygiene:**
  - Never print, commit, or pass raw secrets/connection strings (`DATABASE_URL`, API keys, `.env.local`, `.neon`) through chat or MCP args.
  - Gemini calls use the `x-goog-api-key` header (not query string). Watch for shell-injected env vars (e.g. `~/.bashrc`) overriding `.env.local` under `npm run dev` on Windows bash.

## 3. Current Project Status (Completed Milestones)
### Frontend & Interactive UI (`src/app/`, `src/components/`)
- **12 Implemented App Routes:**
  - `/` — Bento Grid discovery homepage + live telemetry bar (`<Suspense>`)
  - `/dashboard` — Personal Vault, Watchlist, **Wishlist**, Set Completion Rings, & AU Market Telemetry (`<Suspense>`)
  - `/search` — Universal cross-category search with filters + barcode/SKU/ACN lookup
  - `/items/[slug]` — Responsive hero, real art source badge, **Identifiers & Editions (Barcode / UPC / EAN / SKU / ACN)**, Condition-Tiered Valuation Matrix, Range Gauge, Sales Sparkline, Retailer Listings, Related Items
  - `/franchises` & `/franchises/[slug]` — Franchise directory (`<Suspense>`) & interactive SVG Universe Node Graph
  - `/characters` & `/characters/[slug]` — Character directory (`<Suspense>`) & cross-category appearances
  - `/manufacturers` & `/manufacturers/[slug]` — Manufacturer/studio directory (`<Suspense>`) & licensed releases
  - `/marketplace` — Australian retail comparison with Landed Cost + AU Shipping toggle & market range gauges
  - `/scout` — **AI Scout** page (`AiScoutPanel.tsx`) with prompt input, starter chips, transparent AI Search Plan, responsive result cards, and one-click Watchlist / Wishlist (persists real reference items to Neon via `/api/v1/scout/save`)
- **UI Features:**
  - `src/theme/theme.ts` & `CollectorThemeProvider.tsx`: 8 switchable dark themes (*The Matrix*, *Neon Genesis*, *Aliens*, *Predator*, *Dragon Ball*, *Quake*, *DOOM*, *Star Wars*) persisted in `localStorage`.
  - `src/context/CollectionProvider.tsx` & `PersonalVaultPanel.tsx`: Vault, Watchlist, and **Wishlist** (`collector-vault-v1` `localStorage`) with live Portfolio Estimated Value vs. Cost Basis (`+/- AUD` & ROI %) and "Complete the Set" franchise progress rings.
  - `src/components/navigation/CommandPalette.tsx`: Global `Ctrl+K` / `Cmd+K` modal with lazy debounced live search against `GET /api/v1/search` + theme switcher.
  - `src/components/common/CollectibleImage.tsx`: Responsive breakpoints (`objectFit: 'contain'` + blurred ambient backdrop, conditional `minHeight` preserving 46px table thumbnails), `VERIFIED ART` / `LOCAL MEDIA` / `FALLBACK ART` badge.
  - `src/components/layout/Navbar.tsx` (includes `AI Scout` link) & `Footer.tsx` (mandatory TMDB attribution notice + IGDB/Wikidata note).
  - `src/components/catalogue/FranchiseNodeGraph.tsx` & `ItemCard.tsx` (responsive `aspectRatio`).
  - `src/components/marketplace/`: `MarketRangeGauge`, `SalesPriceSparkline`, `MarketplaceComparisonTable`, `ItemListingsPanel`.

### Backend, Neon PostgreSQL & API v1
- **Hosting / DB Stack:** Vercel (`syd1`, `vercel.json`, team `lazy dreams` / Hobby plan, project `glhf-web`) + **Neon** serverless PostgreSQL (`glhf-db`, project `bitter-brook-52373101`, org `org-floral-sound-72723490`, branch `production`, linked via `neon.ts` & `.env.local`).
- **Schema & Migrations:** `src/db/schema.ts` (18 normalized tables: `source_records`, `franchises`, `franchise_relations`, `characters`, `character_franchises`, `manufacturers`, `items`, `item_variants` with indexed `sku_or_barcode`, `item_images`, `item_franchises`, `item_characters`, `item_relationships`, `retailers`, `product_listings`, `price_observations`, `completed_sales`, `market_estimates`, `market_estimate_tiers`). Migrations `drizzle/0000_bizarre_calypso.sql` and `drizzle/0001_search_extensions.sql` (`pg_trgm` + FTS `GIN` indexes) are applied to Neon `production`. Idempotent seed in `src/db/seed.ts`.
- **Live Neon Catalogue (as of 2026-12-29):** **52 items** (15 mock + 5 Wikidata + 17 IGDB + 15 TMDB with HD cover art/posters) and **12 Franchise Hubs** (original 7 + auto-created `dragon-ball`, `neon-genesis-evangelion`, `doom`, `quake`, `the-matrix`).
- **Dual Repository Layer:** `src/data/repositories/{types,mockCollectiblesRepository,postgresCollectiblesRepository,collectiblesRepository}.ts` switched by `DATA_SOURCE=mock|postgres`. Both hydrate `item_variants` and support barcode/SKU/ACN search.
- **Services (`src/services/`):** `dashboard/dashboardService.ts`, `entities/entityDirectoryService.ts`, `franchises/franchiseService.ts`, `ingestion/ingestionService.ts`, `marketplace/marketplaceService.ts`, `search/discoveryService.ts`.
- **Versioned REST API (`src/app/api/v1/` — 24 Route Handlers):**
  - **16 Public:** `health`, `filters`, `dashboard/summary`, `search`, `items`, `items/[slug]`, `items/[slug]/listings`, `items/[slug]/sales`, `franchises`, `franchises/[slug]`, `characters`, `characters/[slug]`, `manufacturers`, `manufacturers/[slug]`, `marketplace/listings`, `marketplace/retailers`.
  - **6 Protected Internal** (`x-ingestion-key` via `timingSafeEqual` against `INGESTION_API_KEY`): `internal/ingest`, `internal/review`, `internal/review/[sourceRecordId]`, `internal/review/[sourceRecordId]/promote`, `internal/review/[sourceRecordId]/promote-listing`, `internal/estimates/recompute`.
  - **2 AI Scout:** `POST /api/v1/scout` (returns `503 AI_SCOUT_NOT_CONFIGURED` when neither `GEMINI_API_KEY` nor `OPENAI_API_KEY` is set; dev-only error details) and `POST /api/v1/scout/save` (allows only `IGDB`, `TMDB`, `Wikidata` reference records; rejects `recordKind: 'listing'`).

### Per-Channel Ingestion, Valuation & AI Discovery Agent
- **Shared Core (`src/lib/ingestion/`):** `types.ts`, `registry.ts`, `runner.ts`, `auth.ts`, `schemas.ts`, `valuation.ts`, `promoter.ts` (auto-franchise hub creation via `resolveCanonicalFranchise`, identifier extraction, category SVG fallbacks), `listingPromoter.ts` (`ret-ebay-au-live` + append-only `price_observations`), `agent.ts` (Gemini default `gemini-3.1-flash-lite` with `x-goog-api-key` + 30s timeout, or OpenAI `gpt-4o-mini`; never invents items/prices).
- **Isolated Channels (`src/lib/ingestion/channels/`):**
  - `wikidata.ts` — CC0, commercial-safe, verified franchise QIDs (`alien-vs-predator`→`Q2967318`, `alien`→`Q1990792`, `predator`→`Q2138108`, `star-wars`→`Q462`, `batman`→`Q4869422`, `terminator`→`Q620588`, `street-fighter`→`Q288035`), `wdt:P18` photo + `wdt:P154` logo fallback.
  - `igdb.ts` — Twitch OAuth2 + `/v4/games`, `t_cover_big_2x` cover art (**non-commercial free tier**).
  - `tmdb.ts` — v3 API key or v4 Bearer token, `en-AU`, `w780` poster + `w1280` backdrop (**non-commercial free tier, attribution required**).
  - `ebayAu.ts` — Browse API OAuth2 (`EBAY_ENV=sandbox|production`, `EBAY_AU`, `itemLocationCountry:AU`, optional `EBAY_CAMPAIGN_ID` affiliate URLs, extracts `gtin`/`epid`, strict `recordKind: 'listing'`, **active asking listings only**).
  - `csv.ts` — RFC-4180 local CSV staging parser.
- **CLI Scripts (`scripts/ingest/`):** `run.ts` (`npm run ingest`), `wikidata.ts` (`npm run ingest:wikidata`), `promote.ts` (`npm run ingest:promote`, supports `--kind=listing`, `--item-id=`, `--include-approved`, `--dry-run`), `agent.ts` (`npm run ingest:agent`, supports `--prompt=`, `--plan-only`, `--dry-run`, `--max-queries=`, `--provider=`).

### Verification & Scripts
- **Unit Tests:** `tests/unit/` (**9 files / 40 tests passing** as of `6311d12`): `agentIngestion`, `apiRoutes`, `dashboardService`, `discoveryService`, `entityDirectoryService`, `franchiseService`, `ingestion`, `marketplaceService`, `scout`.
- **Checks:** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` (30/30 routes built cleanly with 0 warnings against live Neon).
- **DB Scripts:** `db:generate`, `db:migrate`, `db:push`, `db:studio`, `db:seed`.
- **E2E (`tests/e2e/`):** `@playwright/test` installed; no specs created yet.

## 4. Environment & Deployment Snapshot
- **`.env.example` Keys:** `DATA_SOURCE`, `DATABASE_URL`, `INGESTION_API_KEY`, `EBAY_ENV`, `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `EBAY_CAMPAIGN_ID`, `TMDB_API_KEY`, `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `AI_AGENT_MODEL`.
- **Local `.env.local`:** Configured with Neon Postgres (`DATA_SOURCE=postgres`), TMDB, IGDB/Twitch, and Gemini keys. `INGESTION_API_KEY` and `EBAY_*` are not set yet.
- **eBay Developers Program:** Account registered; approval pending (at least 1 business day).
- **Vercel Production (`https://glhf-web.vercel.app`, region `syd1`):**
  - Auto-deploys from `origin/master`.
  - **Pending config:** Environment variables are not yet set on Vercel (falls back to `mock` data and AI Scout returns `503 AI_SCOUT_NOT_CONFIGURED`). SSO Deployment Protection is currently enabled.
  - **Commercial note:** Vercel Hobby, IGDB free tier, and TMDB free tier are non-commercial only; upgrade/secure commercial licensing before monetising.
- **Gemini Model Note:** `gemini-2.5-flash` / `gemini-2.5-flash-lite` returned `HTTP 404` for new accounts; default is `gemini-3.1-flash-lite` (`30s` timeout).

## 5. Roadmap — Next Steps When Resuming
1. **Configure Vercel Production Env Vars:** Add `DATA_SOURCE=postgres`, `DATABASE_URL` (via Vercel Neon integration or dashboard), and optional `GEMINI_API_KEY`, `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TMDB_API_KEY` in Vercel → `glhf-web` → *Settings → Environment Variables*. Redeploy and verify `https://glhf-web.vercel.app/api/v1/health` returns `"database": "connected"`. Disable SSO Deployment Protection when ready for public access.
2. **Test `ebay-au` Live Ingestion (once approved):** Add `EBAY_ENV=production`, `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` (and optional `EBAY_CAMPAIGN_ID`) to `.env.local`; run `npm run ingest -- --channel=ebay-au --dry-run --limit=5`, stage, and promote via `npm run ingest:promote -- --kind=listing --source="eBay Australia (Browse API)"`.
3. **End-to-End Testing (Playwright):** Add specs in `tests/e2e/` covering universal search, `Ctrl+K` live Command Palette, `/scout`, Vault/Watchlist/Wishlist logging, Franchise Node Graph traversal, and Marketplace Landed Cost filtering.
4. **Phase 6 Auth, Cloud Vault & Monetisation:**
   - Migrate `localStorage` Vault/Watchlist/Wishlist to Postgres (`vault_entries`, `watchlist_entries`, `wishlist_entries`) using **Neon Auth** (Managed Better Auth via `neon.ts`).
   - Add affiliate redirect route (`GET /api/v1/go/[listingId]`) + disclosure (eBay Partner Network AU, Amazon AU, Commission Factory) and optional Cloudflare R2 image mirroring.
   - Move off Vercel Hobby / secure IGDB & TMDB commercial terms before launching Collector Pro (Stripe).
