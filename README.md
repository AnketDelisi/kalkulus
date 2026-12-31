![Kalkülüs](docs/banner.png)

# Kalkülüs

**Kalkülüs**, Türkiye (TBMM, Cumhurbaşkanlığı, Yerel Seçimler ve 1950–2024 seçim arşivi) ile **KKTC** (Cumhuriyet Meclisi — 50 MV) için tasarlanmış çok katmanlı, etkileşimli bir seçim simülasyonu ve projeksiyon stüdyosudur.

---

## Özellikler

- **Üç Seçim Modu (Türkiye)**
  - **Genel Milletvekili Seçimleri (TBMM — 600 MV)**: 81 il, 87 seçim çevresi, 973 ilçe ve yurt dışı/gümrük oylarıyla çok katmanlı salınım (**PS** / **UNS**), hiyerarşik kilitleme ve **10 farklı seçim sistemi** (`2022 Parti Bazlı D'Hondt`, `2018 İttifak Havuzlu D'Hondt`, `1987 Kontenjan`, `İl/Çevre Barajı`, `Sainte-Laguë`, `Modifiye Sainte-Laguë`, `Hare / Milli Bakiye`, `Ulusal Oranlı`, `Dar Bölge FPTP`, `Çoğunluk Bonusu`).
  - **Cumhurbaşkanlığı Seçimi (1. & 2. Tur)**: Aday/ittifak eşleştirme, 1. turdan 2. tura oy geçiş matrisi, finalist tutma/mobilizasyon/coğrafi eğilim dinamikleri ve ülke bazlı yurt dışı projeksiyonu.
  - **Yerel Seçimler (Büyükşehir, İl & 973 İlçe)**: Gerçek belediye başkanlığı simülasyonu (`merkez_ilce` ve `province_wide` modları), yerel ittifak kuralları, görevdeki başkan avantajı (incumbency) ve parti değiştirme / kopuş (defection) modellemesi.
- **48 Tarihsel Seçim Arşivi (1950–2024)**
  - 1950–2023 Genel Seçimleri, 1961–1979 Cumhuriyet Senatosu, 2014–2023 Cumhurbaşkanlığı, 1984–2024 Yerel Seçimler ve 1961–2017 Referandumları.
  - `polygon-clipping` tabanlı dinamik sınır birleştirme ile dönemsel il/seçim çevresi geometrileri ve çapraz seçim karşılaştırması.
- **KKTC Cumhuriyet Meclisi Simülatörü (`/kktc/`)**
  - 6 ilçe, 50 milletvekili ve bağımsız senaryo/infografik araçlarıyla ayrı giriş noktası.
- **İleri Analiz & Stüdyo Araçları**
  - **Yerel Güç (Buff) Yöneticisi**, **Parti/İl Bazlı Diferansiyel Katılım Çarpanları**, **Ortak Liste / Taktik Oy Simülatörü**, **Koalisyon & Çoğunluk Hesaplayıcı** ve **Kritik Sandalyeler** analizi.
  - **Özel Parti/Aday, Renk ve Logo Seçiciler**, `Ctrl+K` / `/` hızlı konum arama, `←/→` plaka gezintisi, `[`/`]` arşiv geçişi ve `Ctrl+Z/Y` geri/ileri alma.
  - **İnfografik Stüdyosu**: Genel, Cumhurbaşkanlığı (R1/R2), Yerel ve KKTC modlarında yüksek çözünürlüklü SVG/PNG infografik ve harita çıktısı.
  - **JSON Senaryo** kaydetme/yükleme ve **CSV** dışa aktarma.
- **Performans & Veri Hattı**
  - Kayıpsız **TopoJSON** vektör haritalar (`public/*.topo.json` — `topojson-client` ile çalışma anında çözülür).
  - `useShallow` seçicili dilimlenmiş Zustand store (`src/store/slices/`), `requestAnimationFrame` tabanlı `useBatchedSlider` sürgü güncellemeleri ve ayrıştırılmış harita bileşenleri (`src/components/map/`).

---

## Teknoloji Yığını

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS
- **Durum Yönetimi**: Zustand (dilimlenmiş store + `useShallow`)
- **Harita & Geometri**: `d3-geo`, `topojson-client`, `topojson-server`, `polygon-clipping`
- **Test**: Vitest, React Testing Library, `jsdom`

---

## Komutlar

```bash
# Bağımlılıkları yükleyin
npm install

# Geliştirme sunucusunu başlatın (TR: / , KKTC: /kktc/)
npm run dev

# Tip kontrolü
npx tsc --noEmit

# Tüm testleri çalıştırın (motor, geometri, TopoJSON, KKTC ve UI testleri)
npm test

# Production paketini derleyin
npm run build

# GeoJSON kaynaklarından TopoJSON harita katmanlarını yeniden üretin
npm run build:topo
```

## Yayın, Yapılandırma ve Dokümantasyon

- **Yayın:** Cloudflare Workers Static Assets + KV (`wrangler.jsonc`, `worker/index.mjs`) üzerinden `kalkulus.org` adresinde servis edilir.
- **Ortam Değişkenleri:** İsteğe bağlı değişkenler ve açıklamaları [`.env.example`](.env.example) dosyasında listelenmiştir.
- **Mimari & Yol Haritası:** Sistem mimarisi için [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), güncel özellikler için [`ROADMAP.md`](ROADMAP.md) ve değişiklik geçmişi için [`CHANGELOG.md`](CHANGELOG.md) dosyalarına bakın.

## Lisans

Bu proje **PolyForm Noncommercial License 1.0.0** ile lisanslanmıştır. Kişisel, akademik ve ticari olmayan kullanımlar serbesttir; **ticari kullanım yasaktır**. Ayrıntılar için [`LICENSE`](LICENSE) dosyasına bakın.

---
