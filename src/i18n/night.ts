import type { Language } from '../types/election';

export const nightI18n = {
  tr: {
    eyebrow: 'Canlı Yayın Simülasyonu',
    title: 'Seçim Gecesi Stüdyosu',
    play: 'Oynat',
    pause: 'Duraklat',
    reset: 'Sıfırla',
    openedBoxes: 'Açılan Sandık',
    watchlist: 'Takip Listesi',
    liveFeed: 'Canlı Akış',
    broadcastMode: 'Yayın Modu',
    exitBroadcast: 'Yayın Modundan Çık',
  },
  en: {
    eyebrow: 'Live Broadcast Simulation',
    title: 'Election Night Studio',
    play: 'Play',
    pause: 'Pause',
    reset: 'Reset',
    openedBoxes: 'Boxes Opened',
    watchlist: 'Watchlist',
    liveFeed: 'Live Feed',
    broadcastMode: 'Broadcast Mode',
    exitBroadcast: 'Exit Broadcast',
  },
} as const satisfies Record<Language, Record<string, string>>;

export function getNightDict(lang: Language) {
  return nightI18n[lang];
}
