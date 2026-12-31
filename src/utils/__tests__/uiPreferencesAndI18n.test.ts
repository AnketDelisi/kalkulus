// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import {
  KALKULUS_LANG_KEY,
  KALKULUS_THEME_KEY,
  loadSavedLanguage,
  loadSavedTheme,
  saveLanguagePreference,
  saveThemePreference,
  toggleThemePreference,
} from '../uiPreferences';
import {
  commonI18n,
  infographicI18n,
  kktcI18n,
  nightI18n,
  studioI18n,
  translations,
} from '../../i18n';
import {
  CUSTOM_DISTRICTS_1983,
  CUSTOM_DISTRICTS_1987,
  CUSTOM_DISTRICTS_1991,
  ILCE_PROVINCE_OVERRIDES_1987,
} from '../../data/historicalElectoralRegions';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Shared TR/KKTC uiPreferences helpers', () => {
  let memStorage: Storage;

  beforeEach(() => {
    memStorage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: memStorage,
      configurable: true,
    });
  });

  it('persists and toggles dark/light theme and reads legacy kalkulus_theme fallback', () => {
    expect(loadSavedTheme()).toBe('light');

    memStorage.setItem('kalkulus_theme', 'dark');
    expect(loadSavedTheme()).toBe('dark');

    saveThemePreference('light');
    expect(memStorage.getItem(KALKULUS_THEME_KEY)).toBe('light');
    expect(loadSavedTheme()).toBe('light');

    expect(toggleThemePreference('light')).toBe('dark');
    expect(loadSavedTheme()).toBe('dark');
  });

  it('defaults language to tr and persists updates', () => {
    expect(loadSavedLanguage()).toBe('tr');
    saveLanguagePreference('en');
    expect(memStorage.getItem(KALKULUS_LANG_KEY)).toBe('en');
    expect(loadSavedLanguage()).toBe('en');
  });
});

describe('Modular i18n dictionary TR/EN key parity', () => {
  it('keeps identical non-empty keys across tr and en in every dictionary', () => {
    const dicts = [
      ['common', commonI18n],
      ['studio', studioI18n],
      ['infographic', infographicI18n],
      ['night', nightI18n],
      ['kktc', kktcI18n],
      ['translations', translations],
    ] as const;

    for (const [name, dict] of dicts) {
      const trKeys = Object.keys(dict.tr).sort();
      const enKeys = Object.keys(dict.en).sort();
      expect(enKeys, `${name} TR/EN key mismatch`).toEqual(trKeys);
      for (const key of trKeys) {
        expect((dict.tr as Record<string, string>)[key].trim().length, `${name}.tr.${key}`).toBeGreaterThan(0);
        expect((dict.en as Record<string, string>)[key].trim().length, `${name}.en.${key}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('historicalElectoralRegions barrel integrity', () => {
  it('re-exports 1983, 1987, 1991 custom districts and province overrides', () => {
    expect(CUSTOM_DISTRICTS_1983.length).toBeGreaterThan(80);
    expect(CUSTOM_DISTRICTS_1987.length).toBeGreaterThan(100);
    expect(CUSTOM_DISTRICTS_1991.length).toBeGreaterThan(100);
    expect(Object.keys(ILCE_PROVINCE_OVERRIDES_1987).length).toBeGreaterThan(10);
  });
});
