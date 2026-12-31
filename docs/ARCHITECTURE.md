# Kalkülüs — Mimari Genel Bakış

Bu belge, Kalkülüs seçim simülasyonu ve analiz stüdyosunun temel modül haritasını, veri akışını ve çalışma sınırlarını özetler.

## 1. Giriş Noktaları ve Yayın Topolojisi

```text
Tarayıcı
  ├── / (ve /genel, /cumhurbaskanligi, /yerel, /arsiv/*, /s/:id)
  │     └── Cloudflare Worker (worker/index.mjs)
  │           ├── SEO/OG meta enjeksiyonu + /api/share (KV: SCENARIOS) + /og/:id.{png,svg} + /api/polls
  │           └── Static Assets (dist/index.html → src/main.tsx → src/App.tsx)
  └── /kktc/
        └── Static Assets (dist/kktc/index.html → src/kktc/main.tsx → src/kktc/KktcApp.tsx)
```

- **Cloudflare Workers (`wrangler.jsonc`, `worker/`):** Modüler yapı (`index.mjs` yönlendirici, `security.mjs`, `og.mjs`, `polls.mjs`, `seo.mjs`); dinamik SEO rotaları (`src/data/seoRoutes.json` tek kaynağından 48 arşiv + 3 mod), kısa link paylaşımı (`SCENARIOS` KV namespace) ve dinamik OG kart üretimi.
- **Vite Çoklu Giriş (`vite.config.ts`):** Ana Türkiye uygulaması (`index.html`) ve KKTC uygulaması (`kktc/index.html`); ağır kütüphaneler (`polygon-clipping`, `d3-geo`/`topojson-client`, `lucide-react`, `react`/`zustand`) ve büyük veri dosyaları ayrı chunk'lara bölünür.

## 2. Veri Hattı (`scripts/` → `src/data/` & `public/`)

1. Ham seçim ve sınır kaynakları `scripts/data/` altında saklanır.
2. `scripts/build-*.mjs` ve `npm run build:data` / `npm run build:topo` / `npm run build:seo` betikleri, ortak yardımcıları (`scripts/lib/apportion.mjs`, `scripts/lib/text.mjs`, `scripts/lib/http.mjs`) kullanarak çalışma zamanı JSON bazlarını (`src/data/baseline*.json`), TopoJSON harita katmanlarını (`public/*.topo.json`) ve `public/sitemap.xml` dosyasını üretir. Betik kataloğu için [`scripts/README.md`](../scripts/README.md) dosyasına bakın.
3. Çalışma zamanında `src/data/baselineCache.ts` ve `src/data/archiveRegistry.ts` tarihsel bazları dinamik `import()` ile tembel yükler; `src/utils/geoDissolve.ts` dönemsel il/çevre/ilçe sınırlarını `polygon-clipping` ile birleştirir.

## 3. Çekirdek Motor (`src/engine/`) ve Durum Yönetimi (`src/store/`)

- **Seçim Motoru (`src/engine/`):**
  - `swing.ts` & `corridorFlow.ts`: Çok katmanlı salınım modelleri (Corridor Flow, Log-Odds, PS, UNS) ve hiyerarşik kilitleme.
  - `dhondt.ts`: 10 farklı seçim sistemi (2022/2018 D'Hondt, Sainte-Laguë, Hare/Milli Bakiye, FPTP, 1987 kontenjan vb.).
  - `presidential.ts`, `local.ts`, `abroad.ts`, `buffs.ts`: Cumhurbaşkanlığı 1./2. tur, yerel belediye başkanlığı (defection + incumbency), yurt dışı (73 ülke + gümrük) ve yerel güç çarpanları.
- **Zustand Store (`src/store/`):** `useElectionStore.ts`, `slices/` altındaki 7 dilimi (`ui`, `archive`, `parliamentary`, `rulesAndParties`, `presidential`, `local`, `scenarioAndHistory`) ve `storeHistory.ts` geri/ileri alma yöneticisini birleştirir. Saf arşiv projeksiyonu ve kapsam eşleme yardımcıları `src/utils/archiveProjection.ts` altında tutulur.

## 4. Arayüz Katmanı (`src/components/`, `src/i18n/` & `src/kktc/`)

- **Ana Stüdyo:** `HeaderBar`, `MapPanel` (+ `map/mapEntityResolvers.ts`, `map/MapVectorCanvas.tsx`, `map/MapToolbar.tsx`, `map/MapLegend.tsx`), `InputEditorPanel`, `ParliamentHemicycle`, mod bazlı özet ve yarış tabloları.
- **İnfografik & Yayın Stüdyoları:** `components/infographic/` (`InfographicStudio` + `studio/` kontrol sekmeleri & önizleme sahnesi, `InfographicSvgCanvas` + `canvas/` şablon alt renderer'ları, `infographicData`) ve `components/night/` (`ElectionNightStudio`).
- **TR ↔ KKTC Ortak Çekirdek & Merkezi i18n:** Birebir ortak saf yardımcılar `components/shared/` (`PanelFallback`, `MapLegendBar`) ve `utils/uiPreferences.ts` (tema/dil tercihleri ve belge senkronizasyonu) altında paylaşılırken seçim kuralları izole kalır. `src/i18n/` modüler dil sözlüklerini (`common.ts`, `studio.ts`, `infographic.ts`, `night.ts`, `kktc.ts`, `translations.ts`) barındırır.
- **Tarihsel Seçim Çevreleri:** `src/data/historicalElectoralRegions.ts` barrel'ı `src/data/historicalRegions/` (`ilceMergesAndRenames.ts`, `customDistricts1987.ts`, `customDistricts1991.ts`, `customDistricts1983.ts`) modüllerini birleştirir.
- **KKTC Modülü:** `src/kktc/` altında kendi Zustand store'u (`useKktcStore.ts`), motoru (`kktcEngine.ts`) ve bileşenleriyle bağımsız çalışır.

## 5. Doğrulama Sınırları

- `npx tsc --noEmit`: Katı TypeScript tip kontrolü (`strict: true`).
- `npm test`: Vitest ile motor, geometri, veri bütünlüğü, logo kataloğu, Worker/SEO parity ve UI testleri.
