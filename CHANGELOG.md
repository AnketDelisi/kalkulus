# Changelog

All notable changes to this project are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- `src/data/historicalRegions/` (`ilceMergesAndRenames.ts`, `customDistricts1987.ts`, `customDistricts1991.ts`, `customDistricts1983.ts`) modularizing the 6,055-line `historicalElectoralRegions.ts` data file behind a clean barrel re-export.
- `src/components/infographic/canvas/` (`canvasUtils.ts`, `computeCanvasPanes.ts`, `TopCardsBand.tsx`, `ChoroplethMapBlock.tsx`, `RightVisualSummaryBlock.tsx`, `ResultsTableBand.tsx`, `DualSummaryTemplate.tsx`, `ComparisonTemplate.tsx`) and `src/components/infographic/studio/` (`studioTypes.ts`, `StudioLayoutTab.tsx`, `StudioMapTab.tsx`, `StudioStyleTab.tsx`, `StudioTextTab.tsx`, `StudioPreviewStage.tsx`) splitting `InfographicSvgCanvas.tsx` and `InfographicStudio.tsx` by template and tab.
- `src/components/map/mapEntityResolvers.ts` and `src/components/map/MapVectorCanvas.tsx` extracting pure entity color/telemetry resolvers and vector SVG map layers out of `MapPanel.tsx`.
- `src/components/shared/PanelFallback.tsx`, `src/components/shared/MapLegendBar.tsx`, and `src/utils/uiPreferences.ts` sharing identical UI fallback, map legend, and theme/language preference helpers between TR and KKTC while keeping electoral rules isolated.
- `src/i18n/` domain dictionaries (`common.ts`, `studio.ts`, `infographic.ts`, `night.ts`, `kktc.ts`, `index.ts`) introducing incremental Strangler Fig i18n consolidation.
- `scripts/lib/` (`apportion.mjs`, `text.mjs`, `http.mjs`) shared helpers, `scripts/README.md` pipeline guide, and `src/utils/__tests__/scriptsLib.test.ts` unit tests covering integer apportioning, cycle-safe merge chains, Turkish/HTML parsing, retry logic, and sitemap XML generation.
- `src/data/seoRoutes.json` single-source SEO route manifest and `scripts/build-seo.mjs` (`npm run build:seo`) sitemap generator.
- `worker/security.mjs`, `worker/og.mjs`, `worker/polls.mjs`, and `worker/seo.mjs` modular Cloudflare Worker architecture.
- `src/utils/archiveProjection.ts` extracted pure archive dataset, official comparison, scope-remapping, and local-winner helpers.
- `src/utils/text.ts` shared `normalizeTr()` and `toAsciiSlug()` helpers for Turkish diacritic-insensitive search and slugification.
- `src/utils/__tests__/workerAndSeo.test.ts` automated tests covering Cloudflare Worker `/api/share`, `/s/:id`, `/og/:id.svg`, `/api/polls`, origin/rate-limit enforcement, 48-archive SEO/sitemap parity, and Turkish search normalization.
- `docs/ARCHITECTURE.md`, `.env.example`, `AGENTS.md`, `CLAUDE.md`, and `LICENSE` (`PolyForm-Noncommercial-1.0.0`, noncommercial use only).

### Changed
- `tsconfig.json` & `src/`: enabled `noUnusedLocals` and `noUnusedParameters`, removed all remaining `any` usages (48 → 0) by typing `GeoFeature.geometry` as GeoJSON `Geometry`, and cleaned unused imports across store slices.
- `src/engine/swing.ts` & `src/engine/presidential.ts`: added `@invariant` JSDoc mathematical contracts on core projection functions.
- `worker/index.mjs`: hardened `POST /api/share` with strict `Origin` requirement, in-memory IP rate limiting (`429 Retry-After`), tighter scenario payload validation, consistent security headers (`X-Frame-Options: DENY`, SVG CSP sandbox), and all 21 previously missing archive routes (`1950–2007` general/senate/referendum/local).
- `public/sitemap.xml` and `public/_headers`: synced all 48 archive routes and added `X-Frame-Options` / `Permissions-Policy`.
- `src/App.tsx`, `src/kktc/KktcApp.tsx`, and `src/components/ErrorBoundary.tsx`: localized loading fallbacks, error boundary copy, dynamic `document.title`, and `prefers-reduced-motion` scroll behavior.
- `src/utils/scenarioPersistence.ts` & `src/index.css`: added initial `prefers-color-scheme: dark` detection (when no manual theme is saved) and `@media (prefers-reduced-motion: reduce)` CSS rule.
- `vite.config.ts`, `tailwind.config.js`, `.gitignore`, `index.html`, and `README.md`: guarded optional `anket/index.html` entry with `existsSync`, included `kktc/index.html` in Tailwind content, ignored `tsconfig.tsbuildinfo`, and synced 48-archive (`1950–2024`) metadata.

### Fixed
- Dark-mode visual glitches across TR and KKTC: added `color-scheme: dark`, semantic dark CSS tokens, dark form-input fallback rules, sticky dark `thead` styling (`AbroadRacesTable`, `KktcDistrictsTable`), `studio-dark-surface` on KKTC summary banner (`KktcInputPanel`), dark-compatible coalition pills (`KktcParliamentPanel`), readable presidential candidate inputs and indicator dot (`PresidentialInputPanel`), dark-mode contrast lift for low-luminance monochrome party emblems (`PartyLogo` e.g. KKTC DP), translucent semantic badge tints (`bg-emerald-50/70`, `bg-amber-50/70`, `bg-teal-100`, `bg-indigo-100`), and desktop `MV` badge spacing (`InputEditorPanel`, `ParliamentHemicycle`).
- `worker/index.mjs`: fixed `/api/share` summary field mismatch (`name` vs `label`/`shortName`) that caused `undefined` labels in `/s/:id` OpenGraph descriptions and blank labels in `/og/:id.svg`.
- `src/data/logoCatalog.ts` & `src/utils/__tests__/svgLogoUtils.test.ts`: added the 9 missing historical SVG logos (`CMP`, `DIP`, `DPold`, `HPold`, `MPold`, `SHP2004`, `SODEP`, `TKPold`, `VPold`) so `LOGO_CATALOG` matches all 68 files in `public/logos/` and `npm test` passes.
- `LocalRacesTable`, `PresidentialProvinceRacesTable`, `DistrictAndClosestRacesTable`, `LocalDynamicsModal`, and `BuffManagerTab`: replaced raw `.toLowerCase()` filters with `normalizeTr()` to fix Turkish `İ`/`I`/`ı` search matching.
