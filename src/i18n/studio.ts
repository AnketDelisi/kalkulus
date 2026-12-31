import type { Language } from '../types/election';

export const studioI18n = {
  tr: {
    legendHintAbroad: 'Tıkla: ülke seç ve düzenle · Esc: Ulusal',
    legendHintZoomed: '← → Plaka · Esc Ulusal · Ctrl+K Ara · Ctrl+Z/Y',
    legendHintDrilldown: 'Tıkla: seç · Çift tıkla: ilçe · Ctrl+K Ara · Esc Ulusal',
    legendHintDefault: 'Tıkla: seç · Ctrl+K Ara · Esc Ulusal',
    jointListsLabel: 'Ortak Listeler:',
    districtShort: 'bölge',
    loadingVectors: 'Harita vektörleri yükleniyor...',
    zoomIn: 'Yakınlaş',
    zoomOut: 'Uzaklaş',
    resetView: 'Görünümü Sıfırla',
    parliamentEyebrow: 'Meclis',
  },
  en: {
    legendHintAbroad: 'Click: select & edit country · Esc: National',
    legendHintZoomed: '← → Plate · Esc National · Ctrl+K Jump · Ctrl+Z/Y',
    legendHintDrilldown: 'Click: select · Double-click: zoom · Ctrl+K Jump · Esc National',
    legendHintDefault: 'Click: select · Ctrl+K Jump · Esc National',
    jointListsLabel: 'Joint Lists:',
    districtShort: 'dist',
    loadingVectors: 'Loading map vectors...',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    resetView: 'Reset View',
    parliamentEyebrow: 'Parliament',
  },
} as const satisfies Record<Language, Record<string, string>>;

export function getStudioDict(lang: Language) {
  return studioI18n[lang];
}
