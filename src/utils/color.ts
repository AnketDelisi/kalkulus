import { PARTY_COLORS } from '../data/partyColors';

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}

export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.5;
  const linear = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lA = getRelativeLuminance(hexA);
  const lB = getRelativeLuminance(hexB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks whichever ink (`#090A0F` dark or `#FFFFFF` light) gives the higher WCAG contrast
 * ratio over the supplied background hex color.
 */
export function getContrastTextColor(bgHex: string): '#090A0F' | '#FFFFFF' {
  const darkContrast = getContrastRatio(bgHex, '#090A0F');
  const lightContrast = getContrastRatio(bgHex, '#FFFFFF');
  return darkContrast >= lightContrast ? '#090A0F' : '#FFFFFF';
}

export function interpolateHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseHexRgb(hexA) ?? [241, 245, 249];
  const b = parseHexRgb(hexB) ?? [9, 10, 15];
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped);
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped);
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1).toUpperCase()}`;
}

/**
 * Battleground competitiveness scale: hot crimson (<2% toss-up) -> amber (2-5%)
 * -> warm gold (5-10%) -> cool slate (10-20%) -> deep slate (>20% safe).
 */
export function getBattlegroundMarginColor(marginPct: number): string {
  const m = Math.max(0, marginPct);
  if (m < 2) return interpolateHex('#DC2626', '#EA580C', m / 2);
  if (m < 5) return interpolateHex('#F59E0B', '#FACC15', (m - 2) / 3);
  if (m < 10) return interpolateHex('#FDE047', '#94A3B8', (m - 5) / 5);
  if (m < 20) return interpolateHex('#64748B', '#334155', (m - 10) / 10);
  return '#1E293B';
}

/**
 * Diverging swing scale centered at 0pp (#F1F5F9): negative -> crimson, positive -> emerald.
 */
/**
 * Colorblind-safe (CVD) diverging swing color scale centered on neutral #F1F5F9:
 * Negative swing -> Vermilion (#FFEDD5 -> #D9480F), Positive swing -> Blue (#E0F2FE -> #0284C7).
 */
export function getDivergingSwingColor(deltaPp: number, maxAbs = 10): string {
  if (Math.abs(deltaPp) < 0.15) return '#F1F5F9';
  const t = Math.min(1, Math.abs(deltaPp) / Math.max(1, maxAbs));
  return deltaPp > 0
    ? interpolateHex('#E0F2FE', '#0284C7', t)
    : interpolateHex('#FFEDD5', '#D9480F', t);
}

/**
 * Single-party/candidate sequential vote share heatmap (0% -> #F1F5F9, 45%+ -> full partyHex).
 */
export function getPartyHeatmapColor(partyHex: string, sharePct: number, maxShare = 45): string {
  const t = Math.max(0, Math.min(1, sharePct / Math.max(1, maxShare)));
  if (t <= 0.01) return '#F1F5F9';
  return interpolateHex('#F1F5F9', partyHex, Math.pow(t, 0.78));
}

export interface PartyBoxTheme {
  bg: string;
  fg: string;
  border: string;
}

/**
 * Dynamic infographic box styling:
 * - Saturated party colors (luminance <= 0.55): crisp white logo & badge ink
 * - Very pale/yellow backgrounds (luminance > 0.55): dark #090A0F ink
 */
export function getDynamicPartyBoxTheme(_partyId: string, partyColor: string): PartyBoxTheme {
  const fg = getRelativeLuminance(partyColor) > 0.55 ? '#090A0F' : '#FFFFFF';
  return { bg: partyColor, fg, border: partyColor };
}

/**
 * Normalizes a hex color string (`#RGB`, `RGB`, `#RRGGBB`, `RRGGBB`) to uppercase `#RRGGBB`,
 * or returns `null` if invalid.
 */
export function normalizeHex(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  if (/^[0-9A-F]{6}$/.test(clean)) {
    return `#${clean}`;
  }
  return null;
}

/** Converts a hex color into HSV (`h` 0..360, `s` 0..100, `v` 0..100). */
export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const rgb = parseHexRgb(hex) ?? [0, 0, 0];
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return {
    h: Math.round(h),
    s: Math.round(s),
    v: Math.round(v),
  };
}

/** Converts HSV (`h` 0..360, `s` 0..100, `v` 0..100) into an uppercase `#RRGGBB` string. */
export function hsvToHex(h: number, s: number, v: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const vn = Math.max(0, Math.min(100, v)) / 100;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) {
    rp = c;
    gp = x;
  } else if (hn < 120) {
    rp = x;
    gp = c;
  } else if (hn < 180) {
    gp = c;
    bp = x;
  } else if (hn < 240) {
    gp = x;
    bp = c;
  } else if (hn < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(rp)}${toHex(gp)}${toHex(bp)}`;
}

/**
 * Weighted perceptual RGB ("redmean") color distance (`0..765`).
 * Values below ~45 indicate colors likely to visually collide on choropleth maps.
 */
export function getColorDistance(hexA: string, hexB: string): number {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return 765;
  const rMean = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

/** Finds the closest competing color entry within `threshold` redmean distance, excluding `excludeId`. */
export function findSimilarColorEntry(
  hex: string,
  entries: ReadonlyArray<{ id: string; label: string; color: string }>,
  excludeId?: string,
  threshold = 45
): { id: string; label: string; color: string; distance: number } | null {
  let closest: { id: string; label: string; color: string; distance: number } | null = null;
  for (const e of entries) {
    if (excludeId && e.id === excludeId) continue;
    const distance = getColorDistance(hex, e.color);
    if (distance < threshold && (!closest || distance < closest.distance)) {
      closest = { ...e, distance };
    }
  }
  return closest;
}

/** 28 distinct, high-legibility political swatches arranged in 4 rows of 7 for map/table clarity. */
export const CURATED_POLITICAL_SWATCHES: ReadonlyArray<{
  hex: string;
  nameTr: string;
  nameEn: string;
}> = [
  // Row 1: Reds / Crimsons / Pinks
  { hex: PARTY_COLORS.CHP, nameTr: 'Klasik Kırmızı', nameEn: 'Classic Red' },
  { hex: PARTY_COLORS.CHP_LIVE, nameTr: 'Mercan Kırmızısı', nameEn: 'Coral Red' },
  { hex: PARTY_COLORS.MHP, nameTr: 'Bordo', nameEn: 'Crimson' },
  { hex: PARTY_COLORS.TIP, nameTr: 'Vişne', nameEn: 'Ruby Rose' },
  { hex: PARTY_COLORS.TKP, nameTr: 'Koyu Gül', nameEn: 'Deep Rose' },
  { hex: '#E11D48', nameTr: 'Al Kırmızı', nameEn: 'Rose Red' },
  { hex: PARTY_COLORS.GP, nameTr: 'Fuşya', nameEn: 'Magenta' },
  // Row 2: Oranges / Golds / Browns
  { hex: PARTY_COLORS.AKP, nameTr: 'Turuncu', nameEn: 'Amber Orange' },
  { hex: PARTY_COLORS.MP_HIST, nameTr: 'Yanık Turuncu', nameEn: 'Burnt Orange' },
  { hex: PARTY_COLORS.ODP, nameTr: 'Parlak Turuncu', nameEn: 'Vivid Orange' },
  { hex: PARTY_COLORS.ANAP, nameTr: 'Altın Sarısı', nameEn: 'Gold Yellow' },
  { hex: PARTY_COLORS.DEMP, nameTr: 'Hardal', nameEn: 'Golden Ochre' },
  { hex: PARTY_COLORS.BBP, nameTr: 'Toprak Kahve', nameEn: 'Earth Brown' },
  { hex: PARTY_COLORS.CKMP, nameTr: 'Kahverengi', nameEn: 'Coffee Brown' },
  // Row 3: Greens / Teals
  { hex: PARTY_COLORS.YRP, nameTr: 'Zümrüt', nameEn: 'Emerald' },
  { hex: PARTY_COLORS.SAADET, nameTr: 'Orman Yeşili', nameEn: 'Forest Green' },
  { hex: PARTY_COLORS.HUDAPAR, nameTr: 'Koyu Yeşil', nameEn: 'Dark Green' },
  { hex: PARTY_COLORS.MDP, nameTr: 'Adaçayı Yeşili', nameEn: 'Sage Green' },
  { hex: PARTY_COLORS.YTP, nameTr: 'Turkuaz', nameEn: 'Turquoise' },
  { hex: PARTY_COLORS.YTP_HIST, nameTr: 'Camgöbeği', nameEn: 'Deep Teal' },
  { hex: PARTY_COLORS.DEVA, nameTr: 'Okyanus', nameEn: 'Ocean Teal' },
  // Row 4: Blues / Indigos / Purples / Slates
  { hex: PARTY_COLORS.IYI, nameTr: 'Gök Mavisi', nameEn: 'Sky Blue' },
  { hex: PARTY_COLORS.DSP, nameTr: 'Deniz Mavisi', nameEn: 'Cyan Blue' },
  { hex: PARTY_COLORS.MP, nameTr: 'Kraliyet Mavisi', nameEn: 'Royal Blue' },
  { hex: PARTY_COLORS.DP, nameTr: 'Çivit Mavisi', nameEn: 'Indigo' },
  { hex: PARTY_COLORS.DEM, nameTr: 'Mor', nameEn: 'Violet' },
  { hex: PARTY_COLORS.ZP, nameTr: 'Kurşuni', nameEn: 'Steel Slate' },
  { hex: '#1E293B', nameTr: 'Antrasit', nameEn: 'Anthracite' },
];
