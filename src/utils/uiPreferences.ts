import type { Language } from '../types/election';

export type StudioTheme = 'light' | 'dark';

export const KALKULUS_THEME_KEY = 'kalkulus:theme';
const LEGACY_THEME_KEY = 'kalkulus_theme';
export const KALKULUS_LANG_KEY = 'kalkulus:lang';

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore privacy/sandbox storage restrictions
  }
  return null;
}

export function loadSavedTheme(): StudioTheme {
  const s = getSafeStorage();
  try {
    const saved = s?.getItem(KALKULUS_THEME_KEY) ?? s?.getItem(LEGACY_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePreference(theme: StudioTheme): void {
  const s = getSafeStorage();
  if (!s) return;
  try {
    s.setItem(KALKULUS_THEME_KEY, theme);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function toggleThemePreference(current: StudioTheme): StudioTheme {
  const next: StudioTheme = current === 'dark' ? 'light' : 'dark';
  saveThemePreference(next);
  return next;
}

export function syncDocumentTheme(theme: StudioTheme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export function loadSavedLanguage(): Language {
  const s = getSafeStorage();
  try {
    const saved = s?.getItem(KALKULUS_LANG_KEY);
    if (saved === 'tr' || saved === 'en') return saved;
    return 'tr';
  } catch {
    return 'tr';
  }
}

export function saveLanguagePreference(lang: Language): void {
  const s = getSafeStorage();
  if (!s) return;
  try {
    s.setItem(KALKULUS_LANG_KEY, lang);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function syncDocumentLanguage(lang: Language, title?: string): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    if (title !== undefined) {
      document.title = title;
    }
  }
}
