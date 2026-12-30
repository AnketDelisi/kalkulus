# Changelog

All notable changes to this project are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- `src/utils/text.ts` shared `normalizeTr()` helper for Turkish diacritic-insensitive search across race tables, defections, and buff selectors.
- `src/utils/__tests__/workerAndSeo.test.ts` automated tests covering Cloudflare Worker `/api/share`, `/s/:id`, `/og/:id.svg`, `/api/polls`, origin/rate-limit enforcement, 48-archive SEO/sitemap parity, and Turkish search normalization.
- `docs/ARCHITECTURE.md`, `.env.example`, `AGENTS.md`, `CLAUDE.md`, and `LICENSE` (`PolyForm-Noncommercial-1.0.0`, noncommercial use only).

### Changed
- `worker/index.mjs`: hardened `POST /api/share` with strict `Origin` requirement, in-memory IP rate limiting (`429 Retry-After`), tighter scenario payload validation, consistent security headers (`X-Frame-Options: DENY`, SVG CSP sandbox), and all 21 previously missing archive routes (`1950–2007` general/senate/referendum/local).
- `public/sitemap.xml` and `public/_headers`: synced all 48 archive routes and added `X-Frame-Options` / `Permissions-Policy`.
- `src/App.tsx`, `src/kktc/KktcApp.tsx`, and `src/components/ErrorBoundary.tsx`: localized loading fallbacks, error boundary copy, dynamic `document.title`, and `prefers-reduced-motion` scroll behavior.
- `src/utils/scenarioPersistence.ts` & `src/index.css`: added initial `prefers-color-scheme: dark` detection (when no manual theme is saved) and `@media (prefers-reduced-motion: reduce)` CSS rule.
- `vite.config.ts`, `tailwind.config.js`, `.gitignore`, `index.html`, and `README.md`: guarded optional `anket/index.html` entry with `existsSync`, included `kktc/index.html` in Tailwind content, ignored `tsconfig.tsbuildinfo`, and synced 48-archive (`1950–2024`) metadata.

### Fixed
- `worker/index.mjs`: fixed `/api/share` summary field mismatch (`name` vs `label`/`shortName`) that caused `undefined` labels in `/s/:id` OpenGraph descriptions and blank labels in `/og/:id.svg`.
- `src/data/logoCatalog.ts` & `src/utils/__tests__/svgLogoUtils.test.ts`: added the 9 missing historical SVG logos (`CMP`, `DIP`, `DPold`, `HPold`, `MPold`, `SHP2004`, `SODEP`, `TKPold`, `VPold`) so `LOGO_CATALOG` matches all 68 files in `public/logos/` and `npm test` passes.
- `LocalRacesTable`, `PresidentialProvinceRacesTable`, `DistrictAndClosestRacesTable`, `LocalDynamicsModal`, and `BuffManagerTab`: replaced raw `.toLowerCase()` filters with `normalizeTr()` to fix Turkish `İ`/`I`/`ı` search matching.
