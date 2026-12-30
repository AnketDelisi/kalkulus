# Kalkülüs Data & Build Scripts (`scripts/`)

This directory holds the offline data ingestion, geometry generation, and SEO build pipelines. Raw scraped/reference sources live in `scripts/data/` and generated runtime outputs are written to `src/data/` and `public/`.

## Shared Helpers (`scripts/lib/`)

| Module | Exports | Purpose |
| :--- | :--- | :--- |
| `scripts/lib/apportion.mjs` | `apportionInts`, `resolveMerge` | Hamilton largest-remainder integer apportioning and cycle-safe boundary merge resolution |
| `scripts/lib/text.mjs` | `normTr`, `parseIntTr`, `stripHtmlTags`, `escapeXml` | Turkish/Latin ASCII folding, Turkish integer parsing, scraped HTML table cleanup, XML escaping |
| `scripts/lib/http.mjs` | `sleep`, `withRetry` | Rate-limit pacing and linear-backoff retry for network fetchers |

## NPM-Wired Build Scripts

| Command | Script | Input → Output |
| :--- | :--- | :--- |
| `npm run build:data` | `scripts/build-election-data.mjs` | `scripts/data/` → core `src/data/baseline*.json` |
| `npm run build:topo` | `scripts/build-topojson.mjs` | `public/*.geojson` → `public/*.topo.json` |
| `npm run build:seo` | `scripts/build-seo.mjs` (`--check` supported) | `src/data/seoRoutes.json` → `public/sitemap.xml` |

## Pipeline Groups

1. **Fetchers (`scripts/fetch-*.mjs`):** Download official/Wikipedia/TÜİK election tables into `scripts/data/*.json` (network required; run only when refreshing raw historical archives).
   - `fetch-1950-1957-official.mjs`, `fetch-1961-1983-official.mjs`, `fetch-1961-1979-senate.mjs`, `fetch-1961-2007-referendums.mjs`, `fetch-1983-circles.mjs`, `fetch-1983-ysk-tbmm.mjs`, `fetch-1984-2004-local.mjs`, `fetch-1984-2004-local-ilceler.mjs`, `fetch-2023-mp-data.mjs`, `fetch-tuik-1961-1987-ilceler.mjs`
2. **Parsers & Archive Builders (`scripts/parse-*.mjs`, `scripts/build-*.mjs`):** Deterministically transform `scripts/data/` snapshots into `src/data/baseline*.json` and abroad/KKTC datasets.
   - `parse-1961-1983-official.mjs`, `build-1950-1957-archives.mjs`, `build-1961-1983-archives.mjs`, `build-1961-1979-senate-archives.mjs`, `build-1961-2007-referendums.mjs`, `build-1984-2004-local.mjs`, `build-abroad-data.mjs`, `build-election-data.mjs`
3. **Post-Processing & Patches (`scripts/apply-*.mjs`):** Reproducible historical boundary consolidations and targeted dataset calibrations.
   - `apply-historical-ilce-merges.mjs`, `apply-2023-mp.mjs`
4. **Geometry & Maps:**
   - `process-geojson.mjs`, `build-kktc-geojson.mjs`, `build-topojson.mjs`

## Testing & Verification

- Shared script utilities and `build-seo.mjs` are unit-tested via `npm test` (`src/utils/__tests__/scriptsLib.test.ts`).
- Syntax check all scripts without running side effects: `node --check scripts/*.mjs scripts/lib/*.mjs`.
