import { geoMercator, geoPath } from 'd3-geo';
import { GeoCollection, GeoFeature } from '../../../data/geoCache';
import { Language } from '../../../types/election';
import { formatInt } from '../../../utils/format';
import {
  IstanbulCalloutPanel,
  computeMapSeatLayouts,
} from '../../../utils/seatCirclesGeometry';
import {
  InfographicAspect,
  InfographicConfig,
  InfographicDataModel,
  InfographicRow,
} from '../infographicTypes';

export const ASPECT_DIMENSIONS: Record<InfographicAspect, { width: number; height: number }> = {
  '16:10': { width: 1600, height: 1000 },
  '16:9': { width: 1600, height: 900 },
  '4:5': { width: 1200, height: 1500 },
  '1:1': { width: 1200, height: 1200 },
  '9:16': { width: 1080, height: 1920 },
};

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CanvasPalette {
  bg: string;
  panel: string;
  panelAlt: string;
  headerBg: string;
  border: string;
  strongBorder: string;
  ink: string;
  muted: string;
  subtleBar: string;
  mapBg: string;
  strokeMap: string;
  pos: string;
  neg: string;
}

export function resolveCanvasPalette(config: InfographicConfig): CanvasPalette {
  const basePalette: CanvasPalette =
    config.theme === 'kalkulus_dark'
      ? {
          bg: '#090A0F',
          panel: '#11131A',
          panelAlt: '#161923',
          headerBg: '#151822',
          border: '#2D3348',
          strongBorder: '#475569',
          ink: '#F8FAFC',
          muted: '#94A3B8',
          subtleBar: '#1E293B',
          mapBg: '#0D0F16',
          strokeMap: '#090A0F',
          pos: '#34D399',
          neg: '#FB7185',
        }
      : config.theme === 'broadcast_slate'
      ? {
          bg: '#0D1522',
          panel: '#141F33',
          panelAlt: '#1A2840',
          headerBg: '#192740',
          border: '#2F4261',
          strongBorder: '#64748B',
          ink: '#F8FAFC',
          muted: '#94A3B8',
          subtleBar: '#1E2D45',
          mapBg: '#101A2B',
          strokeMap: '#090A0F',
          pos: '#34D399',
          neg: '#FB7185',
        }
      : config.theme === 'editorial_paper'
      ? {
          bg: '#FAF7F0',
          panel: '#FFFDF9',
          panelAlt: '#F2EDE2',
          headerBg: '#EBE4D5',
          border: '#C5BCAE',
          strongBorder: '#1C1917',
          ink: '#1C1917',
          muted: '#645D53',
          subtleBar: '#E6DFD1',
          mapBg: '#F2EDE2',
          strokeMap: '#1C1917',
          pos: '#15803D',
          neg: '#B91C1C',
        }
      : {
          bg: '#FFFFFF',
          panel: '#FFFFFF',
          panelAlt: '#F8F9FA',
          headerBg: '#EAECF0',
          border: '#A2A9B1',
          strongBorder: '#202122',
          ink: '#202122',
          muted: '#54595D',
          subtleBar: '#E9ECEF',
          mapBg: '#F8F9FA',
          strokeMap: '#090A0F',
          pos: '#14804A',
          neg: '#C81E1E',
        };

  return config.customBgColor?.trim()
    ? { ...basePalette, bg: config.customBgColor.trim() }
    : basePalette;
}

export function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1))}…`;
}

export function getCandidateInitials(shortName: string, fullName: string): string {
  const words = (fullName || shortName).trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ''}${words[words.length - 1][0] ?? ''}`.toLocaleUpperCase('tr-TR');
  }
  const clean = (shortName || fullName).replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9]/g, '');
  return clean.slice(0, 2).toLocaleUpperCase('tr-TR') || '•';
}

export function formatCompactVotes(votes: number, lang: Language): string {
  if (votes >= 1_000_000) {
    const val = (votes / 1_000_000).toFixed(2);
    return lang === 'tr' ? `${val.replace('.', ',')} Mn` : `${val}M`;
  }
  if (votes >= 10_000) {
    const val = Math.round(votes / 1_000);
    return lang === 'tr' ? `${val} B` : `${val}K`;
  }
  return formatInt(votes, lang);
}

export function formatSignedDelta(val: number | undefined, lang: Language, decimals = 1): string {
  if (val === undefined || Number.isNaN(val)) return '—';
  const sign = val > 0.0001 ? '+' : val < -0.0001 ? '−' : '';
  const absStr =
    decimals === 0 ? String(Math.round(Math.abs(val))) : Math.abs(val).toFixed(decimals);
  return `${sign}${lang === 'tr' ? absStr.replace('.', ',') : absStr}`;
}

export interface SeatDotGridLayout {
  cols: number;
  rows: number;
  r: number;
  pitchX: number;
  pitchY: number;
  gridW: number;
  gridH: number;
}

export function computeSeatDotGrid(count: number, availW: number, availH: number): SeatDotGridLayout {
  const safeCount = Math.max(1, Math.round(count));
  const safeW = Math.max(16, availW);
  const safeH = Math.max(10, availH);
  const maxRows = Math.min(safeCount, 12);

  let bestRows = 1;
  let bestCols = safeCount;
  let bestR = 0;

  for (let rows = 1; rows <= maxRows; rows++) {
    const cols = Math.ceil(safeCount / rows);
    const cellW = safeW / cols;
    const cellH = safeH / rows;
    const r = Math.min(6.5, Math.min(cellW, cellH) * 0.39);
    if (r > bestR) {
      bestR = r;
      bestRows = rows;
      bestCols = cols;
    }
  }

  const r = Math.max(1.2, bestR);
  const maxPitchX = bestCols > 1 ? Math.max(r * 2.08, (safeW - r * 2) / (bestCols - 1)) : 0;
  const maxPitchY = bestRows > 1 ? Math.max(r * 2.08, (safeH - r * 2) / (bestRows - 1)) : 0;
  const idealPitch = r * 2.55;
  const pitchX = bestCols > 1 ? Math.min(idealPitch, maxPitchX) : 0;
  const pitchY = bestRows > 1 ? Math.min(idealPitch, maxPitchY) : 0;
  const gridW = (bestCols - 1) * pitchX + r * 2;
  const gridH = (bestRows - 1) * pitchY + r * 2;

  return { cols: bestCols, rows: bestRows, r, pitchX, pitchY, gridW, gridH };
}

export interface ProjectedMapPane {
  paths: { id: string; d: string; fill: string }[];
  borders: string[];
  seatClusters: {
    id: string;
    leaderLine?: { x1: number; y1: number; x2: number; y2: number };
    dots: { x: number; y: number; r: number; color: string }[];
  }[];
  istanbulPanel?: IstanbulCalloutPanel | null;
}

export function buildProjectedMapPane(
  box: RectBox,
  features: GeoFeature[],
  fitCollection: GeoCollection,
  fillById: Record<string, string>,
  borderFeatures: GeoFeature[],
  seatConfig?: {
    enabled: boolean;
    seatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>;
    partyColorMap: Record<string, string>;
    isDistrictLayer: boolean;
  },
  mutedContextFill = '#E2E8F0'
): ProjectedMapPane {
  if (features.length === 0) {
    return { paths: [], borders: [], seatClusters: [], istanbulPanel: null };
  }

  const proj = geoMercator();
  proj.fitExtent(
    [
      [box.x + 10, box.y + 8],
      [box.x + box.w - 10, box.y + box.h - 8],
    ],
    fitCollection as never
  );

  const pathFn = geoPath().projection(proj);
  const paths = features.map((feat) => ({
    id: feat.properties.id,
    d: pathFn(feat as never) || '',
    fill:
      feat.properties.isKktc === false
        ? mutedContextFill
        : fillById[feat.properties.id] || mutedContextFill,
  }));
  const borders = borderFeatures.map((f) => pathFn(f as never) || '').filter(Boolean);

  let seatClusters: ProjectedMapPane['seatClusters'] = [];
  let istanbulPanel: IstanbulCalloutPanel | null = null;
  if (seatConfig?.enabled) {
    const units = features
      .map((feat) => {
        if (feat.properties.isKktc === false) return null;
        const id = feat.properties.id;
        const entry = seatConfig.seatMap[id];
        if (!entry) return null;
        return {
          id,
          ilId: feat.properties.ilId || id.split('-')[0],
          feature: feat,
          partySeats: entry.seats,
          partyVotes: entry.votes,
        };
      })
      .filter((u): u is NonNullable<typeof u> => u !== null);

    const layout = computeMapSeatLayouts({
      units,
      projection: (pt) => proj(pt),
      viewportBox: box,
      partyColorMap: seatConfig.partyColorMap,
      isDistrictLayer: seatConfig.isDistrictLayer,
    });
    seatClusters = layout.clusters.map((c) => ({
      id: c.id,
      leaderLine: c.leaderLine,
      dots: c.dots,
    }));
    istanbulPanel = layout.istanbulPanel;
  }

  return { paths, borders, seatClusters, istanbulPanel };
}

export interface CanvasRenderContext {
  config: InfographicConfig;
  data: InfographicDataModel;
  lang: Language;
  width: number;
  height: number;
  isDark: boolean;
  isVertical: boolean;
  isSpotlight: boolean;
  isTopCards: boolean;
  isDualSummary: boolean;
  isComparison: boolean;
  isDualMap: boolean;
  pctDecimals: 1 | 2;
  accentColor: string;
  palette: CanvasPalette;
  displayRows: InfographicRow[];
  displayTurnout: number;
  displayValidVotes: number;
  displayTotalSeats: number;
  padX: number;
  bodyTop: number;
  bodyBottom: number;
  bodyH: number;
  presTopCards: InfographicRow[];
  topCardsBox: RectBox;
  mapBox: RectBox;
  mapInnerBox: RectBox;
  dualTopBox: RectBox;
  dualBottomBox: RectBox;
  visualBox: RectBox;
  tableBox: RectBox;
  dsMapOuter: RectBox;
  dsMapMidX: number;
  dsMapMidY: number;
  dsLeftMapInner: RectBox;
  dsRightMapInner: RectBox;
  dsVotesBox: RectBox;
  dsSeatsBox: RectBox;
  dsShowData: boolean;
  dsStackMaps: boolean;
  dsDataY: number;
  dsDataH: number;
  dsGap: number;
  dsDataGap: number;
  dsColW: number;
  hasIlcelerGeo: boolean;
  primaryPane: ProjectedMapPane;
  secondaryPane: ProjectedMapPane | null;
  hemicycleDots: { x: number; y: number; r: number; color: string }[];
  spotlightSeatCircleDots: { x: number; y: number; r: number; color: string }[];
  effectiveShowDelta: boolean;
  isPresCombinedTable: boolean;
  showPct: boolean;
  showStat: boolean;
  showVotes: boolean;
  primaryStatLabel: string;
  maxVisibleRows: number;
  colDeltaX: number;
  colStatX: number;
  colR2PctX: number;
  colR1PctX: number;
  colVotesX: number;
  colPctX: number;
  barWMax: number;
  barStartX: number;
}
