import type { Language } from '../types/election';

export const kktcI18n = {
  tr: {
    documentTitle: "KALKÜLÜS KKTC — Cumhuriyet Meclisi Seçim Simülatörü (50 MV · D'Hondt)",
    nationalTitle: 'KKTC Geneli',
    nationalSubtitle: 'Cumhuriyet Meclisi · 50 milletvekili · 6 seçim bölgesi',
    legendHint: 'Tıkla: bölge seç · Esc: Ulusal',
    singleConstituencyNotice:
      "Tek Seçim Bölgesi: buradaki oy/katılım değişikliği ada geneli havuza yansır ve tüm 6 ilçedeki D'Hondt hesabını etkiler.",
    lockedChip: 'Kilitli ×',
    noPartySelected: 'Parti seçilmedi',
  },
  en: {
    documentTitle: "KALKÜLÜS TRNC — Parliament Election Simulator (50 MPs · D'Hondt)",
    nationalTitle: 'TRNC National',
    nationalSubtitle: 'TRNC Assembly · 50 MPs · 6 electoral districts',
    legendHint: 'Click: select district · Esc: National',
    singleConstituencyNotice:
      "Single Island Constituency: changes here flow into the island-wide pool driving D'Hondt seats in all 6 districts.",
    lockedChip: 'Locked ×',
    noPartySelected: 'No party selected',
  },
} as const satisfies Record<Language, Record<string, string>>;

export function getKktcDict(lang: Language) {
  return kktcI18n[lang];
}
