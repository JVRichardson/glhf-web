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
  - Vitest unit tests in `tests/unit/` (`npm test`) and TypeScript check (`npm run typecheck`).
  - `scripts/fetch-google-images.mjs`: Media fetcher script with `--fallback-only` mode.

## 4. Roadmap — Next Steps When Resuming
1. **End-to-End Testing (Playwright):** Add Playwright tests in `tests/e2e/` covering universal search, `Ctrl+K` Command Palette, Vault logging, Franchise Node Graph traversal, and Marketplace Landed Cost filtering.
2. **Phase 5 Backend & PostgreSQL Schema:**
   - Design normalized PostgreSQL tables (`items`, `item_variants`, `franchises`, `characters`, `manufacturers`, `item_relationships`, `retailers`, `product_listings`, `price_observations`, `completed_sales`, `market_estimates`, `source_records`).
   - Deploy using free-tier cloud services (e.g., **Supabase / Neon PostgreSQL** or **AWS RDS Free Tier + AWS Amplify / Google Cloud Run**) and swap `collectiblesRepository.ts` from mock JSON to REST/PostgreSQL queries without changing UI components.
3. **Real Data Ingestion & Australian Affiliate Integrations:**
   - Connect verified reference sources (IGDB API, MAME/ScreenScraper metadata) and approved marketplace feeds (eBay Browse API) with raw staging, normalization, and human review flags.
