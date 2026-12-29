# Project Context & Rules: Universal Collectibles Database & Marketplace

_Last updated: 2026-12-30 (latest pushed code commit: `609b2ec` on `origin/master`)_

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
  - Every `'use cache'` function sets an explicit `cacheLife(...)` and `cacheTag(...)`. Use Next.js 16's two-argument `revalidateTag(tag, 'max')` (`src/lib/cache/revalidate.ts`).
  - **React `<Activity mode="hidden">` caveat:** Next.js 16 keeps recently visited routes mounted when navigating away. Stateful media players (`TrailerEmbed.tsx`) MUST bind playback to `usePathname()` and clean up/reset inside `useEffect` cleanup (clearing `iframe.src = 'about:blank'`).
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
- **Per-Channel Ingestion & Two-Stage Enrichment Architecture:**
  - Keep every external data source ("channel") isolated under `src/lib/ingestion/channels/<channel>.ts` implementing `SourceChannel` (`src/lib/ingestion/types.ts`), registered in `src/lib/ingestion/registry.ts`, and executed via the shared runner (`src/lib/ingestion/runner.ts` / `scripts/ingest/run.ts`).
  - Keep enrichment adapters isolated under `src/lib/ingestion/enrichment/` (non-destructive merges, never overwrite curated descriptions `>= 40` chars, never invent prices/barcodes/image URLs).
  - Grounded AI structuring (`aiEnricher.ts`) is strictly opt-in via `--use-ai` and validated against Zod schemas + canonical DB allowlists.
  - Never scrape closed marketplaces (Facebook Marketplace, Gumtree AU, CeX, etc.) or bypass login walls/CAPTCHAs — use pre-filled search deep links (`src/lib/marketplace/deepLinks.ts`) instead.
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
- **12 Implemented App Routes (all cached/targeted with zero full-table scans on directory/detail routes):**
  - `/` (`○ 1m/1h`) — Bento Grid discovery homepage using `getCachedFeaturedItems(5)` + `getCachedCatalogueStats()` (accurate live vs mock alert banner)
  - `/dashboard` (`◐`) — Personal Vault, Watchlist, **Wishlist**, Set Completion Rings, & AU Market Telemetry
  - `/search` (`◐`) — Universal cross-category search with `yearFrom`/`yearTo`, Data Source (`all | verified | mock`), Sort (`relevance | name_asc | year_desc | year_asc | newest`), removable active filter chips, URL pagination (`12/page`), empty state linking to `/scout`, and barcode/SKU/ACN lookup
  - `/items/[slug]` (`◐`) — Interactive `ItemImageGallery` (platform/variant switcher + lightbox + honest `SHARED ART` fallback), click-to-load privacy-enhanced `TrailerEmbed` (`youtube-nocookie.com`, route-aware cleanup), formatted spec labels (`formatAttributeLabel`/`formatAttributeValue`), **Identifiers & Editions** (including `Dedicated Art` badges & `IMDB`/`TMDB`/`IGDB`/`WIKIDATA`/`TGDB` IDs), Valuation Matrix, Range Gauge, Sales Sparkline, `ItemListingsPanel` (per-listing mock badge), **`MarketplaceDeepLinks`** (eBay AU Sold/Active, Gumtree AU, FB Marketplace, CeX AU, Popcultcha AU, Mandarake JP with alias/barcode query switcher), Related Items
  - `/franchises` (`○ 1h/1d`) & `/franchises/[slug]` (`◐`) — Franchise directory (SQL `GROUP BY` counts) & interactive SVG Universe Node Graph (dynamic verified/mock badge)
  - `/characters` (`○ 1h/1d`) & `/characters/[slug]` (`◐`) — Character directory (SQL `GROUP BY` counts) & cross-category appearances
  - `/manufacturers` (`○ 1h/1d`) & `/manufacturers/[slug]` (`◐`) — Manufacturer/studio directory (SQL `GROUP BY` counts) & licensed releases
  - `/marketplace` (`◐`) — Australian retail comparison with Landed Cost + AU Shipping toggle, market range gauges, & per-listing mock badges
  - `/scout` (`○`) — **AI Scout** page (`AiScoutPanel.tsx`) with prompt input, starter chips, transparent AI Search Plan, `skipped`/`errors` surfacing, source filter chips, Clear Results, and one-click Watchlist / Wishlist (persists verified reference items via `/api/v1/scout/save` + `router.refresh()`)
- **UI Features:**
  - `src/theme/theme.ts` & `CollectorThemeProvider.tsx`: 8 switchable dark themes (*The Matrix*, *Neon Genesis*, *Aliens*, *Predator*, *Dragon Ball*, *Quake*, *DOOM*, *Star Wars*) persisted in `localStorage`.
  - `src/context/CollectionProvider.tsx` & `PersonalVaultPanel.tsx`: Vault, Watchlist, and **Wishlist** (`collector-vault-v1` `localStorage`) with live Portfolio Estimated Value vs. Cost Basis (`+/- AUD` & ROI %) and "Complete the Set" franchise progress rings.
  - `src/components/navigation/CommandPalette.tsx`: Global `Ctrl+K` / `Cmd+K` modal with lazy debounced live search (`GET /api/v1/search`), `ArrowUp`/`ArrowDown`/`Enter` keyboard nav, Quick Jump (incl. AI Scout), `localStorage` Recent Searches, and theme switcher.
  - `src/components/common/CollectibleImage.tsx` & `src/components/catalogue/ItemImageGallery.tsx`: Responsive artwork (`objectFit: 'contain'` + blurred ambient backdrop), `VERIFIED ART` / `LOCAL MEDIA` / `FALLBACK ART` badges, platform/variant switcher bound to `item_images.variant_id`, and keyboard-navigable lightbox.
  - `src/components/catalogue/TrailerEmbed.tsx`: Privacy-enhanced click-to-load YouTube trailer embed with route/Activity cleanup.
  - `src/components/catalogue/ItemCard.tsx`: Respects `prefers-reduced-motion` and fine-pointer hover, `:focus-visible` outline, and compact source pill.
  - `src/components/layout/Navbar.tsx` & `Footer.tsx` (attributions for TMDB, IGDB, TheGamesDB, Wikidata CC0, and Wikipedia CC BY-SA 4.0).
  - `src/components/marketplace/`: `MarketRangeGauge`, `SalesPriceSparkline`, `MarketplaceComparisonTable`, `ItemListingsPanel`, **`MarketplaceDeepLinks`**.

### Backend, Neon PostgreSQL, Caching & API v1
- **Hosting / DB Stack:** Vercel (`syd1`, `vercel.json`, team `lazy dreams` / Hobby plan, project `glhf-web`) + **Neon** serverless PostgreSQL (`glhf-db`, project `bitter-brook-52373101`, org `org-floral-sound-72723490`, branch `production`, linked via `neon.ts` & `.env.local`).
- **Schema & Migrations:** `src/db/schema.ts` (18 normalized tables). Migrations `drizzle/0000_bizarre_calypso.sql` and `drizzle/0001_search_extensions.sql` (`pg_trgm` + FTS `GIN` indexes) are applied to Neon `production`. Idempotent seed in `src/db/seed.ts`.
- **Live Neon Catalogue (as of 2026-12-30):** **57 items** (42 verified live + 15 mock), **16 franchise hubs**, **7 characters**, **331 images**, **224 variants**, **83 item relationships**, and **18 movies/editions with official YouTube trailers**.
- **Caching (`src/lib/cache/`):** `catalogueCache.ts` (`'use cache'`, `cacheLife('minutes'|'hours')`, `cacheTag('catalogue', ...)`) covers homepage stats/featured items, search filter metadata, item detail, franchises, characters, and manufacturers. `revalidate.ts` calls `revalidateTag(tag, 'max')` from mutation routes (`scout/save`, `promote`, `promote-listing`, `recompute`).
- **Dual Repository Layer:** `src/data/repositories/{types,mockCollectiblesRepository,postgresCollectiblesRepository,collectiblesRepository}.ts`:
  - Postgres `searchItems` uses `to_tsvector` FTS + `pg_trgm` indexes with weighted relevance scoring, `characterId`, `yearFrom`/`yearTo`, `sourceFilter`, and `sort`.
  - Targeted helpers: `getItemIdentifiers()`, `getCatalogueStats()`, `searchFranchisesByName()`, `getFranchisesByIds()`, `getCharactersByIds()`, `getCharactersByFranchiseId()`, `getManufacturerById()`, `getRetailersByIds()`, `getFranchiseItemCounts()`, `getCharacterItemCounts()`, `getManufacturerItemCounts()`.
  - Hydrates `item_images.variant_id` into `imageMedia` and `ItemVariantSummary.imageUrl`.
- **Services (`src/services/`):** `dashboard/dashboardService.ts` (`Map` lookups), `entities/entityDirectoryService.ts` (targeted/SQL counts), `franchises/franchiseService.ts` (targeted/SQL counts), `ingestion/ingestionService.ts` (persists gallery images, variants + `variant_id`, cross-source IDs), `marketplace/marketplaceService.ts` (`Map` lookups), `search/discoveryService.ts` (targeted item detail lookups).
- **Versioned REST API (`src/app/api/v1/` — 24 Route Handlers):**
  - **16 Public:** `health`, `filters`, `dashboard/summary`, `search` (uses `extra` payload without re-parsing JSON, queries franchises only when `q` is non-empty, supports `yearFrom`/`yearTo`/`source`/`sort`), `items` (supports `source`/`sort`), `items/[slug]`, `items/[slug]/listings`, `items/[slug]/sales`, `franchises`, `franchises/[slug]`, `characters`, `characters/[slug]`, `manufacturers`, `manufacturers/[slug]`, `marketplace/listings`, `marketplace/retailers`.
  - **6 Protected Internal** (`x-ingestion-key` via `timingSafeEqual` against `INGESTION_API_KEY`): `internal/ingest`, `internal/review`, `internal/review/[sourceRecordId]`, `internal/review/[sourceRecordId]/promote`, `internal/review/[sourceRecordId]/promote-listing`, `internal/estimates/recompute`.
  - **2 AI Scout:** `POST /api/v1/scout` (uses lean `getItemIdentifiers()`; `503 AI_SCOUT_NOT_CONFIGURED` when keys unset) and `POST /api/v1/scout/save` (allows `IGDB`, `TMDB`, `Wikidata`, `Wikipedia`, `TheGamesDB` reference records; rejects `recordKind: 'listing'`; revalidates cache tags).

### Per-Channel Ingestion, Enrichment, Valuation & Grounded AI Agent
- **Shared Core (`src/lib/ingestion/`):** `types.ts`, `registry.ts`, `runner.ts`, `auth.ts`, `schemas.ts`, `valuation.ts`, `promoter.ts` (gallery images, variants, cross-source IDs, trailer attributes, auto-franchise hub creation), `listingPromoter.ts` (`ret-ebay-au-live` + append-only `price_observations`), `agent.ts` (planner covers `wikidata`, `wikipedia`, `igdb`, `thegamesdb`, `tmdb`, `ebay-au`; exports `callStructuredLlm()`; Gemini default `gemini-3.1-flash-lite` with `x-goog-api-key`, 30s timeout, + 2x retry/backoff on `HTTP 429`/`503`).
- **7 Isolated Channels (`src/lib/ingestion/channels/`):**
  - `wikidata.ts` — CC0, commercial-safe, verified QIDs + `wdt:P345` (`imdbId`) + English Wikipedia sitelinks.
  - `wikipedia.ts` — Wikimedia REST API (`CC BY-SA 4.0`, commercial-safe, no API key), summaries + Wikidata QID cross-links.
  - `igdb.ts` — Twitch OAuth2 + `/v4/games`, extended fields (`release_dates` → variants, `alternative_names`, `artworks`/`screenshots`, `ports`/`remakes`/`version_parent`/`parent_game`), **non-commercial free tier**.
  - `theGamesDb.ts` — Community retro API (`THEGAMESDB_API_KEY`), front/back box art bound to platform/region `variants` (`imageUrls`), **non-commercial/verify commercial terms**.
  - `tmdb.ts` — v3 API key or v4 Bearer token, `en-AU`, movie & TV detail calls (`append_to_response=...,videos`), AU certifications, regional variants, `imdbId`/`wikidataQid`, multi-image galleries, and `pickBestYouTubeTrailer()`, **non-commercial free tier + attribution**.
  - `ebayAu.ts` — Browse API OAuth2 (`EBAY_ENV=sandbox|production`, `EBAY_AU`, `itemLocationCountry:AU`, optional `EBAY_CAMPAIGN_ID`), strict `recordKind: 'listing'`, **active asking listings only**.
  - `csv.ts` — RFC-4180 local CSV staging parser.
- **Two-Stage Enrichment Layer (`src/lib/ingestion/enrichment/`):**
  - `types.ts`, `merge.ts` (`cleanSearchTitle`, `shouldReplaceDescription`, `mergeAttributesNonDestructive`, `mergeIdentifiers`, `dedupeNewImageUrls`), `aiEnricher.ts` (opt-in grounded disambiguation, 1-to-1 variant normalization preserving barcodes/artwork, grounded concise summaries/aliases/relationships/characters/franchises validated against Postgres allowlists; provenance tagged `'Gemini (grounded)'` / `'OpenAI (grounded)'`).
  - Adapters: `wikipedia.ts`, `tmdb.ts`, `igdb.ts` (binds cover only when 1 unambiguous platform), `theGamesDb.ts` (up to 6 platform releases with dedicated box art).
  - `runner.ts` + CLI `scripts/ingest/enrich.ts` (`npm run ingest:enrich`, flags: `--dry-run`, `--use-ai`, `--provider=`, `--source=`, `--slug=`, `--item-id=`, `--limit=`).
- **Marketplace Deep Links (`src/lib/marketplace/deepLinks.ts`):** Zero-API pre-filled search links for eBay AU Sold/Active, Gumtree AU, FB Marketplace, CeX AU, Popcultcha AU, and Mandarake JP.
- **CLI Scripts (`scripts/ingest/`):** `run.ts` (`npm run ingest`), `wikidata.ts` (`npm run ingest:wikidata`), `promote.ts` (`npm run ingest:promote`), `enrich.ts` (`npm run ingest:enrich`), `agent.ts` (`npm run ingest:agent`).

### Verification & Scripts
- **Unit Tests:** `tests/unit/` (**13 files / 59 tests passing** as of `609b2ec`): `agentIngestion`, `aiEnricher`, `apiRoutes`, `dashboardService`, `deepLinks`, `discoveryService`, `enrichment`, `entityDirectoryService`, `franchiseService`, `ingestion`, `marketplaceService`, `refinements`, `scout`.
- **Checks:** `npm run typecheck`, `npm test`, `npm run build` (30/30 routes clean against live Neon; `/`, `/scout`, `/franchises`, `/characters`, `/manufacturers` prerendered static).
- **Pre-existing ESLint note:** 3 files have pre-existing `react-hooks/set-state-in-effect` errors (`CollectionProvider.tsx`, `CollectorThemeProvider.tsx`, `CommandPalette.tsx:151`); all newly added/updated files have 0 errors.
- **E2E (`tests/e2e/`):** `@playwright/test` installed; no specs created yet.

## 4. Environment & Deployment Snapshot
- **`.env.example` Keys:** `DATA_SOURCE`, `DATABASE_URL`, `INGESTION_API_KEY`, `EBAY_ENV`, `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `EBAY_CAMPAIGN_ID`, `TMDB_API_KEY`, `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `THEGAMESDB_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `AI_AGENT_MODEL`.
- **Local `.env.local`:** Configured with Neon Postgres (`DATA_SOURCE=postgres`), TMDB, IGDB/Twitch, and Gemini keys. `INGESTION_API_KEY`, `THEGAMESDB_API_KEY`, and `EBAY_*` are not set yet.
- **eBay Developers Program:** Account registered; approval pending (at least 1 business day).
- **Vercel Production (`https://glhf-web.vercel.app`, region `syd1`):**
  - Auto-deploys from `origin/master`.
  - **Pending config:** Environment variables are not yet set on Vercel (falls back to `mock` data and AI Scout returns `503 AI_SCOUT_NOT_CONFIGURED`). SSO Deployment Protection is currently enabled.
  - **Commercial note:** Vercel Hobby, IGDB free tier, TMDB free tier, and TheGamesDB terms require checking/upgrading before monetising.
- **Gemini Model Note:** `gemini-2.5-flash` / `gemini-2.5-flash-lite` returned `HTTP 404` for new accounts; default is `gemini-3.1-flash-lite` (`30s` timeout, 2x retry/backoff on `429`/`503`).

## 5. Recent Commit History (This Session)
- `19e3c6f` — Query optimizations, Cache Components caching/revalidation, `/search` upgrade, `ItemImageGallery` + variant artwork binding, Wikipedia & TheGamesDB channels, non-destructive enrichment engine (`ingest:enrich`), grounded Gemini structuring (`--use-ai`), and UI polish.
- `7ab43bf` — Eliminated full-table scans in `franchiseService` / `entityDirectoryService` and cached `/franchises`, `/characters`, `/manufacturers` + `[slug]` routes.
- `97bf507` — TMDB YouTube trailer extraction + click-to-load `TrailerEmbed` (`youtube-nocookie.com`) with route-aware `<Activity>` playback cleanup (+ 18 live movie trailers backfilled).
- `609b2ec` — Deterministic external marketplace & sold-comp deep links (`MarketplaceDeepLinks`) on `/items/[slug]`.

## 6. Roadmap — Next Steps When Resuming
1. **Configure Vercel Production Env Vars:** Add `DATA_SOURCE=postgres`, `DATABASE_URL` (via Vercel Neon integration or dashboard), and optional `GEMINI_API_KEY`, `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `TMDB_API_KEY`, `THEGAMESDB_API_KEY` in Vercel → `glhf-web` → *Settings → Environment Variables*. Redeploy and verify `https://glhf-web.vercel.app/api/v1/health` returns `"database": "connected"`. Disable SSO Deployment Protection when ready for public access.
2. **Add `THEGAMESDB_API_KEY` & Run Platform Box-Art Enrichment:** Register free key at `thegamesdb.net`, add to `.env.local`, and run `npm run ingest:enrich -- --source=thegamesdb` to bind front/back platform box art to `item_variants` and light up the gallery switcher chips on `/items/[slug]`.
3. **Test `ebay-au` Live Ingestion (once approved) / Explore Commission Factory:** Add `EBAY_ENV=production`, `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` (and optional `EBAY_CAMPAIGN_ID`) to `.env.local`; run `npm run ingest -- --channel=ebay-au --dry-run --limit=5`, stage, and promote via `npm run ingest:promote -- --kind=listing --source="eBay Australia (Browse API)"`. Optionally scaffold a **Commission Factory** (or Impact/Awin) AU affiliate feed channel and/or **Trade Me (NZ)** REST channel.
4. **End-to-End Testing (Playwright):** Add specs in `tests/e2e/` covering universal search, `Ctrl+K` Command Palette, `/scout`, Vault/Watchlist/Wishlist logging, Franchise Node Graph traversal, variant artwork switching, trailer playback stop-on-navigate, and marketplace deep links.
5. **Re-run `--use-ai` for Any Transient Timeouts:** Optionally re-run `npm run ingest:enrich -- --use-ai --slug=...` for the handful of items that hit temporary Gemini/IGDB timeouts during the bulk run (e.g., `street-fighter-ii-champion-edition-cps1-pcb`, `spawn-1999-game-49969`).
6. **Phase 6 Auth, Cloud Vault & Monetisation:**
   - Migrate `localStorage` Vault/Watchlist/Wishlist to Postgres (`vault_entries`, `watchlist_entries`, `wishlist_entries`) using **Neon Auth** (Managed Better Auth via `neon.ts`).
   - Add community-logged local purchase records (Gumtree/FB Marketplace/op-shop pickups flagged `verificationStatus: 'community'`).
   - Add affiliate redirect route (`GET /api/v1/go/[listingId]`) + disclosure and optional Cloudflare R2 image mirroring.
   - Move off Vercel Hobby / secure commercial licensing before launching Collector Pro (Stripe).
