import type { Language } from '../types/election';

export const infographicI18n = {
  tr: {
    eyebrow: 'Görsel Üretimi',
    title: 'İnfografik Stüdyo',
    tabLayout: 'Düzen',
    tabMap: 'Harita',
    tabStyle: 'Stil',
    tabText: 'Metin',
    livePreview: 'Canlı Önizleme',
    loadingComparison: 'Geçmiş seçim verisi yükleniyor...',
    headlinesFooter: 'Başlık & Alt Bilgi',
    syncDefaults: 'Otomatik Doldur',
    headlineLabel: 'Ana Başlık',
    subtitleLabel: 'Alt Başlık / Tarih',
    footerLabel: 'Alt Bilgi / Kaynak Notu',
    footerPlaceholder: 'Örn. Kaynak: YSK · Kalkülüs Projeksiyon',
    pngExportError:
      'PNG oluşturulamadı. Mobil tarayıcıda 3x dikey dışa aktarma bellek sınırını aşabilir; 2x veya SVG deneyin.',
    clipboardBlockedError:
      'Tarayıcı panoya PNG kopyalamayı engelledi. Lütfen PNG İndir kullanın.',
    clipboardFailedError: 'Panoya kopyalama başarısız oldu. Lütfen PNG İndir kullanın.',
    logoTooLargeError: 'Logo en fazla 1 MB olmalıdır.',
  },
  en: {
    eyebrow: 'Graphic Generator',
    title: 'Infographic Studio',
    tabLayout: 'Layout',
    tabMap: 'Map',
    tabStyle: 'Style',
    tabText: 'Text',
    livePreview: 'Live Vector Preview',
    loadingComparison: 'Loading historical election data...',
    headlinesFooter: 'Headlines & Footer',
    syncDefaults: 'Sync Defaults',
    headlineLabel: 'Headline',
    subtitleLabel: 'Subtitle / Date',
    footerLabel: 'Footer / Source Credit',
    footerPlaceholder: 'e.g. Source: YSK · Kalkülüs Projection',
    pngExportError:
      'PNG export failed. 3x vertical exports may exceed mobile canvas limits; try 2x or SVG.',
    clipboardBlockedError:
      'Clipboard PNG copy was blocked by your browser. Please use Download PNG.',
    clipboardFailedError: 'Failed to copy to clipboard. Please use Download PNG.',
    logoTooLargeError: 'Logo must be 1 MB or smaller.',
  },
} as const satisfies Record<Language, Record<string, string>>;

export function getInfographicDict(lang: Language) {
  return infographicI18n[lang];
}
