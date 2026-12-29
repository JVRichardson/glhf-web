# Project Context & Rules: Universal Collectibles Database & Marketplace

## 1. Project Vision & Market Scope
- **Working Title:** Universal Collectibles Database & Marketplace
- **Primary Market:** Australia (`AUD` currency, `en-AU` locale, Australian retailers such as The Gamesmen, Retro Sales, Sydney Retro, RetroExchange, eBay Australia).
- **Future Markets:** International.
- **Core Differentiator:** An interconnected, cross-category collectibles catalogue—not disconnected single-category lists. Users discover items across **Video Games & Arcade**, **Toys & Action Figures**, **Movies & TV**, **Gaming Hardware**, and **Other Collectibles** via shared **Franchises**, **Characters**, **Manufacturers**, and **Item Relationships** (e.g., searching *"Alien vs. Predator"* surfaces the 1994 Capcom CPS-2 arcade PCB, NECA 7" scale figures, Region B Blu-rays, and CPS-2 motherboards together).

## 2. Strict Technical & Architectural Rules
- **Language:** TypeScript ONLY (`.ts` and `.tsx` with strict typing). Do NOT create `.js` or `.jsx` source files.
- **Framework:** Next.js 16 App Router (`src/app/`) + Material UI (`@mui/material`, `@mui/icons-material`, `@mui/material-nextjs`). No Tailwind CSS.
- **Next.js 16 Prerendering Rule:** Because Next.js 16 Cache Components / prerendering is active, any dynamic runtime access (`params`, `searchParams`, or client hooks like `usePathname()`) MUST be wrapped inside a `<Suspense>` boundary.
- **MUI v6/v7 Prop Rules:**
  - Do not pass `display="block"` as a top-level prop on `<Typography>`; use `sx={{ display: 'block' }}`.
  - Do not pass Next.js `Link` as `component={Link}` from Server Components into Client Components (triggers *"Functions cannot be passed directly to Client Components"*), and never nest `<button>` inside `<a>` (causes hydration mismatches).
- **Layered Data Architecture:**
  - UI Components (`src/components/`) and App Pages (`src/app/`) MUST NEVER import JSON mock datasets directly.
  - Always route data access through typed Services (`src/services/`) and Repositories (`src/data/repositories/`) backed by `src/types/collectibles.ts`.
  - Separate universal item attributes from `categoryAttributes` (`VideoGameAttributes`, `ToyFigureAttributes`, `MovieTvAttributes`, `HardwareAttributes`).
- **Per-Channel Ingestion Architecture:** Keep every external data source ("channel") isolated under `src/lib/ingestion/channels/<channel>.ts` implementing `SourceChannel` (`src/lib/ingestion/types.ts`), registered in `src/lib/ingestion/registry.ts`, and executed via the shared runner (`src/lib/ingestion/runner.ts` / `scripts/ingest/run.ts`). Never mix source-specific API fetching or parsing across channels.
- **Pricing & Data Integrity Rules:**
  - Never treat an active retailer asking price as confirmed market value.
  - Always track and display **Current Asking Listings**, **Confirmed Completed Sales**, and **Estimated Market Value** separately.
  - Flag all mock records with `isMockData: true`.

## 3. Current Project Status (Completed Milestones)
- **Phase 1–4 Frontend & Cross-Category Catalogue (Complete):**
  - `src/types/collectibles.ts`: Shared domain interfaces, relationships, condition tiers, listings, completed sales, and market estimates.
  - `src/data/mock/`: 15 cross-category items, 7 franchises (*Alien vs. Predator*, *Alien*, *Predator*, *Star Wars*, *Batman*, *Terminator*, *Street Fighter*), 7 characters, 8 manufacturers, 5 Australian retailers, 9 active listings, 7 completed sales, and condition-tiered market estimates.
  - `src/data/repositories/collectiblesRepository.ts`: Async data repository over mock JSON.
  - `src/services/`:
    - `search/discoveryService.ts`: Cross-category keyword, category, franchise, and manufacturer search + item detail bundling.
    - `franchises/franchiseService.ts`: Franchise hubs grouped by category + connected universes.
    - `marketplace/marketplaceService.ts`: Australian retail listing search & condition/retailer filtering.
    - `dashboard/dashboardService.ts`: Catalogue KPIs, category distribution, recent sales, and asking-vs-median variance.
    - `entities/entityDirectoryService.ts`: Character and Manufacturer directories & detail bundles.
- **UI & Interactive Features (Complete):**
  - `src/theme/theme.ts` & `CollectorThemeProvider.tsx`: 8 switchable dark themes (*The Matrix*, *Neon Genesis*, *Aliens*, *Predator*, *Dragon Ball*, *Quake*, *DOOM*, *Star Wars*) persisted in `localStorage`.
  - `src/context/CollectionProvider.tsx` & `PersonalVaultPanel.tsx`: Phase 6 preview "My Vault & Watchlist" (`localStorage`) with live Portfolio Estimated Value vs. Cost Basis (`+/- AUD` & ROI %) and "Complete the Set" franchise progress rings on `/dashboard`.
  - `src/components/navigation/CommandPalette.tsx`: Global `Ctrl+K` / `Cmd+K` search & theme-switcher modal.
  - `src/components/catalogue/FranchiseNodeGraph.tsx`: Interactive SVG node-link universe topology map on `/franchises/[slug]`.
  - `src/components/marketplace/`: `MarketRangeGauge`, `SalesPriceSparkline`, `MarketplaceComparisonTable` (with **Landed Cost + AU Shipping** toggle), and `ItemListingsPanel`.
  - `src/components/common/CollectibleImage.tsx` & `SkeletonLoaders.tsx`: Zero-flicker image/reference card renderer and route skeletons.
- **Routes Currently Implemented:**
  - `/` (Bento Grid discovery homepage + live telemetry bar)
  - `/dashboard` (Personal Vault, Watchlist, Set Completion Rings, & AU Market Telemetry)
  - `/search` (Universal cross-category search with filters)
  - `/items/[slug]` (Item specs, Condition-Tiered Valuation Matrix, Range Gauge, Sales Sparkline, Retailer Listings, Related Items)
  - `/franchises` & `/franchises/[slug]` (Franchise directory & interactive Universe Node Graph)
  - `/characters` & `/characters/[slug]` (Character directory & cross-category appearances)
  - `/manufacturers` & `/manufacturers/[slug]` (Manufacturer/studio directory & licensed releases)
  - `/marketplace` (Australian retail comparison with Landed Cost toggle & market range gauges)
- **Testing & Scripts:**
  - Vitest unit tests in `tests/unit/` (`npm test`, 6 files / 15 tests) and TypeScript check (`npm run typecheck`).
  - Drizzle scripts: `db:generate`, `db:migrate`, `db:push`, `db:studio`, `db:seed` (loads `.env.local`).
  - `scripts/fetch-google-images.mjs`: Media fetcher script with `--fallback-only` mode.
- **Phase 5 Backend, Neon PostgreSQL & API v1 (Complete):**
  - **Hosting / DB Stack:** Vercel (`syd1`, `vercel.json`) + **Neon** serverless PostgreSQL (`glhf-db`, project `bitter-brook-52373101`, linked via `neon.ts` and `.env.local`) + **Drizzle ORM** + **Zod v4**.
  - **Schema & Migrations:** `src/db/schema.ts` (18 normalized tables including `source_records`, `item_variants`, `item_images`, M:N joins, `item_relationships`, `retailers`, `product_listings`, `price_observations`, `completed_sales`, `market_estimates`, `market_estimate_tiers`), `drizzle/0000_bizarre_calypso.sql`, and `drizzle/0001_search_extensions.sql` (`pg_trgm` + FTS `GIN` indexes). Seeded idempotently via `src/db/seed.ts`.
  - **Dual Repository Layer:** `src/data/repositories/types.ts`, `mockCollectiblesRepository.ts`, `postgresCollectiblesRepository.ts`, and `collectiblesRepository.ts` switched by `DATA_SOURCE=mock|postgres`. (`isMockData` widened to `boolean`.)
  - **Versioned REST API (`src/app/api/v1/`):** 16 dynamic Route Handlers (`health`, `search`, `filters`, `dashboard/summary`, `items`, `items/[slug]`, `items/[slug]/listings`, `items/[slug]/sales`, `franchises`, `franchises/[slug]`, `characters`, `characters/[slug]`, `manufacturers`, `manufacturers/[slug]`, `marketplace/listings`, `marketplace/retailers`) using shared Zod schemas (`src/lib/api/schemas.ts`) and response helpers (`src/lib/api/http.ts` with `unstable_rethrow`).
  - **Live Command Palette:** `CommandPalette.tsx` now fetches lazily and runs debounced live searches against `GET /api/v1/search` (zero catalogue bloat in `RootLayout`).

## 4. Roadmap — Next Steps When Resuming
1. **Deploy to Vercel (`syd1`):** Import `JVRichardson/glhf-web`, set `DATA_SOURCE=postgres` + `DATABASE_URL` in Vercel env vars, and verify `/api/v1/health`.
2. **End-to-End Testing (Playwright):** Add Playwright tests in `tests/e2e/` covering universal search, `Ctrl+K` Command Palette, Vault logging, Franchise Node Graph traversal, and Marketplace Landed Cost filtering.
3. **Real Data Ingestion & Australian Affiliate Integrations:**
   - Connect verified reference sources (IGDB API, MAME/ScreenScraper metadata) and approved marketplace feeds (eBay Browse API) with raw staging in `source_records`, normalization, human review flags, and `market_estimates` recomputation strictly from `completed_sales`.
4. **Phase 6 Auth, Cloud Vault & Monetisation:**
   - Move `localStorage` Vault/Watchlist into Postgres (`vault_entries`, `watchlist_entries`) using **Neon Auth** (Managed Better Auth via `neon.ts`).
   - Add affiliate redirect route (`GET /api/v1/go/[listingId]`) + disclosure (eBay Partner Network AU, Amazon AU, Commission Factory) and future Collector Pro tier (Stripe; remember Vercel Hobby is non-commercial).
