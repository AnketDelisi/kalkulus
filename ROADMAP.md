# Kalkülüs — Özellikler ve Yol Haritası

**Kalkülüs** ([kalkulus.org](https://kalkulus.org)), Türkiye (TBMM, Cumhurbaşkanlığı, Yerel Seçimler ve 1950–2024 seçim arşivi) ile **KKTC** (Cumhuriyet Meclisi — 50 MV) için geliştirilen etkileşimli seçim simülasyonu, analiz ve infografik stüdyosudur.

---

## 1. Mevcut Özellikler (Yayında)

### Projeksiyon Motoru & Salınım Modelleri
- **Salınım Yöntemleri**: Corridor Flow (Genel seçim varsayılanı), Log-Odds (Yerel seçim varsayılanı) ve Oransal / Uniform Swing (UNS).
- **10 Seçim Sistemi**: `2022 Parti Bazlı D'Hondt`, `2018 İttifak Havuzlu D'Hondt`, `1987 Kontenjan`, `İl/Çevre Barajı`, `Sainte-Laguë`, `Modifiye Sainte-Laguë`, `Hare / Milli Bakiye`, `Ulusal Oranlı`, `Dar Bölge FPTP` ve `Çoğunluk Bonusu`.
- **Çok Katmanlı Coğrafya**: 81 il, 87 seçim çevresi, 973 ilçe ve 74 ülke yurt dışı / gümrük oyları.
- **Hiyerarşik Kilitleme**: İl, seçim çevresi veya ilçe düzeyinde sonuç kilitleme ve dinamik yeniden dağıtım.

### Parti Coğrafyası & Yerel Güçler
- **Gelişmiş `blended_90_10` Tabanı**: Kayıp seçmen akışları ve logaritmik 2024 sivrilik giderme (de-spiking) ile mevcut ve yeni partilerin coğrafi karışımları:
  - `YENİ` (%72 2023 CHP çekirdeği + %20 sivrilik giderilmiş 2024 CHP genişlemesi + %8 kayıp İYİ) ve `CHP` (saf 2023 CHP çekirdeği).
  - `İYİ` (%60 2023 + %40 sivrilik giderilmiş 2024), `YRP` (%45 2023 + %40 2024 + %15 DEM-sönümlü kayıp AKP), `ZP` (%70 2023 + %20 2024 + %10 kentli kayıp İYİ/MHP), `AKP` (%82 2023 + %18 2024).
  - `A`, `SAADET`, `DEVA`, `DP` için yapısal proxy ve sivrilik giderilmiş karışımlar; `MHP`, `DEM`, `TİP`, `BBP` için `90/10` koruma.
- **2023 Eksik Liste Tamamlama**: Ortak liste bölgeleri (`CHP`/`İYİ`), `TİP` ve `ZP` eksik çevre imputasyonları.
- **Yerel Güç (Buff / Debuff) Yöneticisi**: İl, seçim çevresi, ilçe ve bölge bazlı çarpan tabanlı ayarlamalar (çift sayım riskini azaltmak için baz güncellemeleriyle kalibre edilmiş varsayılan set).
- **Diferansiyel Katılım Çarpanları**: Parti ve il bazlı katılım duyarlılığı.

### Cumhurbaşkanlığı & Yerel Seçim Modları
- **Cumhurbaşkanlığı (1. ve 2. Tur)**: Aday/ittifak eşleştirme, 1. tur → 2. tur oy geçiş matrisi, finalist tutma/mobilizasyon/coğrafi eğilim dinamikleri ve ülke bazlı yurt dışı modellemesi.
- **Yerel Seçimler (30 Büyükşehir · 51 İl · 973 İlçe)**: `merkez_ilce` ve `province_wide` sayım modları, görevdeki başkan avantajı (incumbency), parti değişimi / kayyım modellemesi (defections) ve yerel ittifak / çekilme kuralları.

### 48 Tarihsel Seçim Arşivi (1950–2024)
- **20 Genel Seçim** (1950–2023), **8 Cumhuriyet Senatosu** (1961–1979), **4 Cumhurbaşkanlığı** (2014–2023), **7 Referandum** (1961–2017) ve **9 Yerel Seçim** (1984–2024, ilçe düzeyinde Belediye Başkanlığı verileriyle).
- `polygon-clipping` tabanlı dinamik il, ilçe ve seçim çevresi sınır birleştirme ile dönemsel haritalar ve çapraz dönem karşılaştırması.
- **75 Yıllık Zaman Tüneli (Time-Lapse Oynatıcı)**: Arşiv bandında `Oynat/Duraklat`, `1x/2x` hız ve yıl seçici şerit ile tüm seçim dönemlerini art arda tarama ve `/arsiv/...` doğrudan bağlantıları.

### Analiz, Harita & Düzenleme Araçları
- **Tek Parti Haritası (Single-Party Heatmap)**: Seçili partinin il/ilçe bazlı güç yoğunluğu.
- **Koalisyon & Çoğunluk Hesaplayıcı**: `301` (salt çoğunluk), `360` (referandum) ve `400` (anayasa değişikliği) eşikleri için etkileşimli koalisyon testi.
- **Kritik Sandalyeler / En Yakın Yarışlar**: Son milletvekilliği el değiştirme eşikleri ve oy farkı analizi.
- **Çoklu Bölge Seçimi (Custom Selection)**: İstenen il, seçim çevresi ve ilçeleri gruplayarak özel özet/infografik üretme.
- **Özel İl / Bölge Harita Editörü**: `82+` il oluşturma, ilçe yeniden atama, YSK 600 MV yeniden dağıtımı ve interaktif bölge fırçası.
- **Seçim Gecesi Stüdyosu (`ElectionNightStudio`)**: Canlı sonuç açılış akışı simülasyonu.
- **Özel Parti/Aday, Renk, Logo ve Kısayollar**: `Ctrl+K` / `/` arama, `←/→` plaka gezintisi, `[`/`]` arşiv geçişi, `Ctrl+Z/Y` geri/ileri alma, JSON senaryo ve CSV dışa aktarma.

### İnfografik Stüdyosu
- Şablonlar: **Wiki Sheet**, **Social Card**, **Province Spotlight**, **Top Cards**, **İkili Özet (`dual_summary`)** ve **Karşılaştırma (`comparison`)**.
- **Karşılaştırma (`comparison`)** şablonu: İkili Özet düzeninde yan yana geçmiş seçim (48 arşivin tamamı) vs. güncel projeksiyon, dönemsel çözülmüş il/ilçe haritaları, beyaz ilçe / koyu il sınırları, parti gücü renklendirmesi, el değiştirme sayacı ve geçmiş parti/aday logoları.
- **Büyük Harita MV Daireleri & Yakınlaştırılmış İstanbul Kutusu**: Üstten ağırlıklı ortalanmış sıkı MV daire blokları ve Karadeniz boşluğunda yakınlaştırılmış İstanbul seçim çevresi haritası (1–3 bölge için; 1987/1991'de 6–7 bölgeli panel).
- Yüksek çözünürlüklü vektör **SVG** ve **PNG** dışa aktarma (`1x/2x/3x`).

### Altyapı & Paylaşım
- **Cloudflare Workers Static Assets** üzerinde `kalkulus.org` yayını.
- **Kısa Link & OG Önizleme (`/s/:id`)**: Cloudflare KV tabanlı senaryo paylaşımı ve dinamik X/sosyal medya önizleme kartları.
- **KKTC Cumhuriyet Meclisi Simülatörü (`/kktc/`)**: Bağımsız 6 ilçe / 50 MV modülü ve kendi infografik stüdyosu.

---

## 2. Geliştirme Aşamasında (Yerel / Henüz Yayınlanmadı)

- **`anket.kalkulus.org` Anket Toplayıcı**
  - Ana site temasıyla uyumlu (Açık/Koyu) editoryal arayüz.
  - Resmi YSK sonuçlarına göre otomatik `MAE` / `RMSE` ve ulusal partilerde ağırlıklı ev etkisi (house effect) hesabı.
  - Sıkı metodoloji filtreleri: medya görünürlüğü kapısı (`mediaPresence`), çevrimiçi anketlerin (`CAWI` / `OPEN_ONLINE`) hariç tutulması, şirket şeffaflık ve çıkar çatışması beyanları.
  - Google Sheets CSV → `/api/polls` canlı veri hattı.
  - *Durum*: Google Sheet verisi ve şirket denetimleri tamamlanana kadar yerel ortamda bekletiliyor.

---

## 3. Yol Haritası (Planlananlar)

- [ ] **`anket.kalkulus.org` Yayına Alma & Veri Otomasyonu**
  - Anket veritabanı ve şirket denetiminin tamamlanması, ardından Cloudflare üzerinde alt alan adının yayına alınması.
- [ ] **2026–2027 Hazır Siyasi Senaryo Ön Ayarları**
  - Tek tıkla yüklenebilen güncel senaryolar (örn. ittifak varyasyonları, `%5` baraj, daraltılmış bölge, 2024 yerel trendi).
- [ ] **Ana Haritada Canlı Geçmiş Seçim Karşılaştırma / Fark (Delta) Katmanı**
  - İnfografik dışındaki etkileşimli haritada da doğrudan geçmiş seçimle fark/el değiştirme görüntüleme.
- [ ] **Yerel Buff Temizliği & Dönemsel Kalibrasyon**
  - 2023/2024 tabanında zaten yer alan eski kale/uzun süreli lider buff'larının kademeli sadeleştirilmesi ve yeni anket/saha sinyallerine göre güncelleme.
- [ ] **Mobil Arayüz & Erişilebilirlik İyileştirmeleri**
  - Küçük ekranlarda yan panel, tablo ve infografik önizleme ergonomisinin iyileştirilmesi.
