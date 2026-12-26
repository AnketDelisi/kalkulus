import React, { useMemo } from 'react';
import { geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import { GeoCollection, GeoFeature } from '../../data/geoCache';
import type { CustomSelection } from '../../store/storeTypes';
import {
  getColoredPartyLogoDataUri,
  getKalkulusLogoDataUri,
} from '../../data/partyLogoCache';
import { Language } from '../../types/election';
import { getContrastTextColor, getDynamicPartyBoxTheme } from '../../utils/color';
import { formatInt, formatPct } from '../../utils/format';
import { computeHemicycleSeats, getHemicycleLayoutPreset } from '../../utils/hemicycleGeometry';
import {
  IstanbulCalloutPanel,
  buildCenteredBlockOffsets,
  buildOrderedSeatColors,
  computeMapSeatLayouts,
} from '../../utils/seatCirclesGeometry';
import {
  InfographicAspect,
  InfographicConfig,
  InfographicDataModel,
} from './infographicTypes';

export const ASPECT_DIMENSIONS: Record<InfographicAspect, { width: number; height: number }> = {
  '16:10': { width: 1600, height: 1000 },
  '16:9': { width: 1600, height: 900 },
  '4:5': { width: 1200, height: 1500 },
  '1:1': { width: 1200, height: 1200 },
  '9:16': { width: 1080, height: 1920 },
};

interface InfographicSvgCanvasProps {
  svgRef?: React.RefObject<SVGSVGElement>;
  config: InfographicConfig;
  data: InfographicDataModel;
  lang: Language;
  provincesGeo: GeoCollection | null;
  districts87Geo: GeoCollection | null;
  ilcelerGeo: GeoCollection | null;
  comparisonProvincesGeo?: GeoCollection | null;
  comparisonDistricts87Geo?: GeoCollection | null;
  comparisonIlcelerGeo?: GeoCollection | null;
  worldGeo?: GeoCollection | null;
  logosLoadedTick?: number;
  customSelection?: CustomSelection;
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1))}…`;
}

function getCandidateInitials(shortName: string, fullName: string): string {
  const words = (fullName || shortName).trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] ?? ''}${words[words.length - 1][0] ?? ''}`.toLocaleUpperCase('tr-TR');
  }
  const clean = (shortName || fullName).replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9]/g, '');
  return clean.slice(0, 2).toLocaleUpperCase('tr-TR') || '•';
}

function formatCompactVotes(votes: number, lang: Language): string {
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

function formatSignedDelta(val: number | undefined, lang: Language, decimals = 1): string {
  if (val === undefined || Number.isNaN(val)) return '—';
  const sign = val > 0.0001 ? '+' : val < -0.0001 ? '−' : '';
  const absStr =
    decimals === 0 ? String(Math.round(Math.abs(val))) : Math.abs(val).toFixed(decimals);
  return `${sign}${lang === 'tr' ? absStr.replace('.', ',') : absStr}`;
}

interface SeatDotGridLayout {
  cols: number;
  rows: number;
  r: number;
  pitchX: number;
  pitchY: number;
  gridW: number;
  gridH: number;
}

function computeSeatDotGrid(count: number, availW: number, availH: number): SeatDotGridLayout {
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

interface IstanbulGeoInset {
  x: number;
  y: number;
  w: number;
  h: number;
  districtCount: number;
  totalMps: number;
  paths: Array<{ id: string; d: string; fill: string }>;
  clusters: Array<{
    id: string;
    dots: Array<{ x: number; y: number; r: number; color: string }>;
  }>;
}

interface ProjectedMapPane {
  paths: { id: string; d: string; fill: string; isCutout?: boolean }[];
  borders: string[];
  seatClusters: {
    id: string;
    leaderLine?: { x1: number; y1: number; x2: number; y2: number };
    dots: { x: number; y: number; r: number; color: string }[];
  }[];
  istanbulPanel?: IstanbulCalloutPanel | null;
  istanbulGeoInset?: IstanbulGeoInset | null;
}

function buildProjectedMapPane(
  box: { x: number; y: number; w: number; h: number },
  features: GeoFeature[],
  fitCollection: GeoCollection,
  fillById: Record<string, string>,
  borderFeatures: GeoFeature[],
  seatConfig?: {
    enabled: boolean;
    seatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>;
    partyColorMap: Record<string, string>;
    isDistrictLayer: boolean;
    showIstanbulInset?: boolean;
    cutoutFill?: string;
  },
  mutedContextFill = '#E2E8F0'
): ProjectedMapPane {
  if (features.length === 0) {
    return { paths: [], borders: [], seatClusters: [], istanbulPanel: null };
  }

  const allSeatUnits = seatConfig?.enabled
    ? features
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
        .filter((u): u is NonNullable<typeof u> => u !== null)
    : [];

  const istanbulUnits = allSeatUnits.filter(
    (u) => u.ilId === '34' || u.id === '34' || u.id.startsWith('34-')
  );
  const useGeoInset =
    Boolean(seatConfig?.enabled) &&
    Boolean(seatConfig?.showIstanbulInset) &&
    features.length >= 60 &&
    istanbulUnits.length >= 1 &&
    istanbulUnits.length <= 3;

  const proj = geoMercator();
  if (useGeoInset) {
    proj.fitExtent(
      [
        [box.x + 10, box.y + Math.round(box.h * 0.14)],
        [box.x + box.w - 10, box.y + box.h - 6],
      ],
      fitCollection as never
    );
  } else {
    proj.fitExtent(
      [
        [box.x + 10, box.y + 8],
        [box.x + box.w - 10, box.y + box.h - 8],
      ],
      fitCollection as never
    );
  }

  const istanbulIdSet = useGeoInset ? new Set(istanbulUnits.map((u) => u.id)) : null;
  const cutoutFill = seatConfig?.cutoutFill || '#FFFFFF';
  const pathFn = geoPath().projection(proj);
  const paths = features.map((feat) => {
    const id = feat.properties.id;
    const isCutout = Boolean(istanbulIdSet?.has(id));
    return {
      id,
      d: pathFn(feat as never) || '',
      fill: isCutout
        ? cutoutFill
        : feat.properties.isKktc === false
        ? mutedContextFill
        : fillById[id] || mutedContextFill,
      ...(isCutout ? { isCutout: true } : {}),
    };
  });
  const borders = borderFeatures.map((f) => pathFn(f as never) || '').filter(Boolean);

  let seatClusters: ProjectedMapPane['seatClusters'] = [];
  let istanbulPanel: IstanbulCalloutPanel | null = null;
  let istanbulGeoInset: IstanbulGeoInset | null = null;
  if (seatConfig?.enabled) {
    let unitsForMainLayout = allSeatUnits;
    if (useGeoInset && istanbulIdSet) {
      const ix = box.x + 8;
      const iy = box.y + 6;
      const panelW = Math.min(box.w * 0.27, 230);
      let panelH = Math.min(box.h * 0.27, 118);
      const captionReserve = Math.max(12, Math.min(16, panelH * 0.16));

      let minLandY = Infinity;
      for (const feat of features) {
        if (feat.properties.isKktc === false) continue;
        const b = pathFn.bounds(feat as never);
        if (!Number.isFinite(b[0][0]) || !Number.isFinite(b[0][1])) continue;
        const ilId = feat.properties.ilId || feat.properties.id.split('-')[0];
        const overlapsX = b[0][0] < ix + panelW + 6 && b[1][0] > ix - 2;
        if (overlapsX || ilId === '22' || ilId === '39' || ilId === '59' || ilId === '34') {
          if (b[0][1] < minLandY) minLandY = b[0][1];
        }
      }
      if (Number.isFinite(minLandY)) {
        const maxH = minLandY - captionReserve - 4 - iy;
        if (maxH >= 36 && maxH < panelH) {
          panelH = maxH;
        }
      }

      const innerPad = 6;
      const innerW = Math.max(24, panelW - innerPad * 2);
      const innerH = Math.max(20, panelH - innerPad * 2);

      const istCol: GeoCollection = {
        type: 'FeatureCollection',
        features: istanbulUnits.map((u) => u.feature),
      };
      const istProj = geoMercator().fitExtent(
        [
          [ix + innerPad, iy + innerPad],
          [ix + panelW - innerPad, iy + panelH - innerPad],
        ],
        istCol as never
      );
      const istPath = geoPath().projection(istProj);
      const insetPaths = istanbulUnits.map((u) => ({
        id: u.id,
        d: istPath(u.feature as never) || '',
        fill: fillById[u.id] || mutedContextFill,
      }));

      // Order west -> east (34-3, 34-2, 34-1) and fit dot blocks strictly inside the frame
      const sortedIst = [...istanbulUnits].sort((a, b) => {
        const ca = istPath.centroid(a.feature as never);
        const cb = istPath.centroid(b.feature as never);
        return (ca?.[0] || 0) - (cb?.[0] || 0);
      });
      const totalMps = sortedIst.reduce(
        (sum, u) => sum + Object.values(u.partySeats).reduce((a, b) => a + b, 0),
        0
      );
      const colGap = sortedIst.length > 1 ? 5 : 0;
      const slotW = (innerW - colGap * (sortedIst.length - 1)) / Math.max(1, sortedIst.length);
      const baseStep = 5.4;
      const baseDotR = 2.35;
      let sharedDotScale = Math.min(
        1.05,
        Math.max(0.32, (slotW / 44) * (totalMps > 60 ? 0.92 : 1.05))
      );
      for (const u of sortedIst) {
        const cnt = Object.values(u.partySeats).reduce((a, b) => a + b, 0);
        if (cnt <= 0) continue;
        const probe = buildCenteredBlockOffsets(cnt, baseStep, baseDotR);
        if (probe.halfW > 0) {
          sharedDotScale = Math.min(sharedDotScale, (slotW * 0.96) / (probe.halfW * 2));
        }
        if (probe.halfH > 0) {
          sharedDotScale = Math.min(sharedDotScale, (innerH * 0.94) / (probe.halfH * 2));
        }
      }
      sharedDotScale = Math.max(0.28, sharedDotScale);
      const iStep = baseStep * sharedDotScale;
      const iDotR = baseDotR * sharedDotScale;

      const insetClusters = sortedIst.map((u, idx) => {
        const colors = buildOrderedSeatColors(u.partySeats, u.partyVotes, seatConfig.partyColorMap);
        const { offsets, halfW, halfH } = buildCenteredBlockOffsets(colors.length, iStep, iDotR);
        const cent = istPath.centroid(u.feature as never);
        const slotCenterX = ix + innerPad + slotW * (idx + 0.5) + colGap * idx;
        const rawCx =
          sortedIst.length === 1 && Number.isFinite(cent?.[0]) ? cent[0] : slotCenterX;
        const cx = Math.max(
          ix + innerPad + halfW,
          Math.min(ix + panelW - innerPad - halfW, rawCx)
        );
        const rawCy = Number.isFinite(cent?.[1]) ? cent[1] : iy + panelH / 2;
        const cy = Math.max(
          iy + innerPad + halfH,
          Math.min(iy + panelH - innerPad - halfH, rawCy)
        );
        return {
          id: u.id,
          dots: colors.map((color, dIdx) => ({
            x: cx + offsets[dIdx].dx,
            y: cy + offsets[dIdx].dy,
            r: iDotR,
            color,
          })),
        };
      });

      istanbulGeoInset = {
        x: ix,
        y: iy,
        w: panelW,
        h: panelH,
        districtCount: istanbulUnits.length,
        totalMps,
        paths: insetPaths,
        clusters: insetClusters,
      };
      unitsForMainLayout = allSeatUnits.filter((u) => !istanbulIdSet.has(u.id));
    }

    const layout = computeMapSeatLayouts({
      units: unitsForMainLayout,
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
    istanbulPanel = istanbulGeoInset ? null : layout.istanbulPanel;
  }

  return { paths, borders, seatClusters, istanbulPanel, istanbulGeoInset };
}

export const InfographicSvgCanvas: React.FC<InfographicSvgCanvasProps> = ({
  svgRef,
  config,
  data,
  lang,
  provincesGeo,
  districts87Geo,
  ilcelerGeo,
  comparisonProvincesGeo,
  comparisonDistricts87Geo,
  comparisonIlcelerGeo,
  worldGeo,
  logosLoadedTick,
  customSelection,
}) => {
  void logosLoadedTick;
  const { width, height } = ASPECT_DIMENSIONS[config.aspect];
  const isDark = config.theme === 'kalkulus_dark' || config.theme === 'broadcast_slate';
  const isVertical = config.aspect === '4:5' || config.aspect === '1:1' || config.aspect === '9:16';
  const isSpotlight = config.template === 'province_spotlight';
  const isTopCards = config.template === 'top_cards';
  const isDualSummary = config.template === 'dual_summary';
  const isComparison = config.template === 'comparison' && Boolean(data.comparison);
  const isDualMap =
    !isSpotlight &&
    !isTopCards &&
    !isDualSummary &&
    !isComparison &&
    config.mapLayer === 'dual_il_ilce';
  const pctDecimals: 1 | 2 = config.decimalPlaces ?? (data.mode === 'presidential' ? 2 : 1);
  const titleScale = config.titleScale ?? 1;
  const titleAlign = config.titleAlign ?? 'left';
  const accentColor = config.customAccentColor?.trim() || '';
  const fontFamily =
    config.fontPreset === 'serif'
      ? "'Georgia', 'Times New Roman', 'Liberation Serif', serif"
      : config.fontPreset === 'condensed'
      ? "'Arial Narrow', 'Roboto Condensed', 'Geist', 'Liberation Sans', sans-serif"
      : "'Geist', 'Inter', 'Liberation Sans', 'DejaVu Sans', Arial, sans-serif";

  const basePalette =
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

  const palette = config.customBgColor?.trim()
    ? { ...basePalette, bg: config.customBgColor.trim() }
    : basePalette;

  // Use provincial metrics when Province Spotlight is active
  const displayRows = isSpotlight && data.spotlightRows.length > 0 ? data.spotlightRows : data.rows;
  const displayTurnout =
    isSpotlight && data.spotlightProvinceTurnout !== undefined
      ? data.spotlightProvinceTurnout
      : data.turnoutPct;
  const displayValidVotes =
    isSpotlight && data.spotlightProvinceValidVotes !== undefined
      ? data.spotlightProvinceValidVotes
      : data.totalValidVotes;
  const displayTotalSeats =
    isSpotlight && data.spotlightProvinceMpCount !== undefined
      ? data.spotlightProvinceMpCount
      : data.totalPrimaryCount;

  // Outer Layout Coordinates (slim, clean Wikipedia-style header & generous body area)
  const padX =
    config.paddingDensity === 'compact'
      ? 28
      : config.paddingDensity === 'spacious'
      ? 64
      : 44;
  const headerTop = 22;
  const headerBottom = titleScale > 1.05 ? 108 : titleScale < 0.95 ? 92 : 100;
  const trimmedFooterNote = config.footerNote?.trim() || '';
  const hasFooter = Boolean(config.showWatermark || config.customLogoDataUri || trimmedFooterNote);
  const footerTop = hasFooter ? height - 34 : height - 16;
  const bodyTop = isTopCards ? 22 : headerBottom + 14;
  const bodyBottom = footerTop - 10;
  const bodyH = bodyBottom - bodyTop;

  const presTopCardsCap = config.maxRows && config.maxRows > 0 ? config.maxRows : 6;
  const presTopCards =
    isTopCards && data.mode === 'presidential'
      ? displayRows.filter((r) => r.id !== 'OTHER').slice(0, presTopCardsCap)
      : [];
  const presTopCardsH = data.presRoundMode === 'combined' ? 192 : 172;

  const topCardsBox = {
    x: padX,
    y: bodyTop,
    w: width - padX * 2,
    h: data.mode === 'presidential' ? presTopCardsH : isVertical ? 228 : 216,
  };

  let mapBox = { x: padX, y: bodyTop, w: 820, h: bodyH };
  let rightColBox = { x: padX + 844, y: bodyTop, w: width - padX * 2 - 844, h: bodyH };

  if (isTopCards) {
    mapBox = {
      x: padX - 12,
      y: bodyTop + topCardsBox.h + 8,
      w: width - (padX - 12) * 2,
      h: Math.max(240, bodyH - topCardsBox.h - 8),
    };
  } else if (isVertical) {
    const mapH = Math.round(bodyH * (isDualMap ? 0.39 : 0.41));
    if (config.showMap && (config.showVisualSummary || config.showTable)) {
      mapBox = { x: padX, y: bodyTop, w: width - padX * 2, h: mapH };
      rightColBox = {
        x: padX,
        y: bodyTop + mapH + 16,
        w: width - padX * 2,
        h: bodyH - mapH - 16,
      };
    } else if (config.showMap) {
      mapBox = { x: padX, y: bodyTop, w: width - padX * 2, h: bodyH };
    } else {
      rightColBox = { x: padX, y: bodyTop, w: width - padX * 2, h: bodyH };
    }
  } else if (!config.showMap) {
    rightColBox = { x: padX, y: bodyTop, w: width - padX * 2, h: bodyH };
  } else if (!config.showVisualSummary && !config.showTable) {
    mapBox = { x: padX, y: bodyTop, w: width - padX * 2, h: bodyH };
  }

  const mapInnerBox = isTopCards
    ? {
        x: mapBox.x + 4,
        y: mapBox.y + 4,
        w: mapBox.w - 8,
        h: Math.max(160, mapBox.h - 8),
      }
    : {
        x: mapBox.x + 12,
        y: mapBox.y + 34,
        w: mapBox.w - 24,
        h: Math.max(140, mapBox.h - 44),
      };

  // Sub-pane boxes for Dual İl + İlçe mode vs Single Map mode
  const dualTopBox = isVertical
    ? { x: mapInnerBox.x, y: mapInnerBox.y + 20, w: (mapInnerBox.w - 14) / 2, h: mapInnerBox.h - 24 }
    : { x: mapInnerBox.x, y: mapInnerBox.y + 20, w: mapInnerBox.w, h: (mapInnerBox.h - 44) / 2 };

  const dualBottomBox = isVertical
    ? {
        x: mapInnerBox.x + (mapInnerBox.w - 14) / 2 + 14,
        y: mapInnerBox.y + 20,
        w: (mapInnerBox.w - 14) / 2,
        h: mapInnerBox.h - 24,
      }
    : {
        x: mapInnerBox.x,
        y: mapInnerBox.y + 20 + (mapInnerBox.h - 44) / 2 + 24,
        w: mapInnerBox.w,
        h: (mapInnerBox.h - 44) / 2,
      };

  // Dedicated 4-band layout boxes for Dual Summary (İkili Özet) template
  const dsGap = 16;
  const dsDataGap = 28;
  const dsShowData = config.showTable || config.showVisualSummary;
  const dsStackMaps = config.aspect === '4:5' || config.aspect === '9:16';
  const dsMapRatio = !dsShowData
    ? 1
    : dsStackMaps
    ? config.aspect === '9:16'
      ? 0.45
      : 0.48
    : isVertical
    ? 0.41
    : 0.48;
  const dsMapH = config.showMap
    ? Math.round((bodyH - (dsShowData ? dsGap : 0)) * dsMapRatio)
    : 0;
  const dsDataY = config.showMap ? bodyTop + dsMapH + dsGap : bodyTop;
  const dsDataH = dsShowData ? Math.max(120, bodyBottom - dsDataY) : 0;
  const dsColW = Math.floor((width - padX * 2 - dsDataGap) / 2);
  const dsRightColW = width - padX * 2 - dsColW - dsDataGap;
  const dsMapOuter = { x: padX, y: bodyTop, w: width - padX * 2, h: dsMapH };
  const dsMapMidX = dsMapOuter.x + Math.floor(dsMapOuter.w / 2);
  const dsMapMidY = dsMapOuter.y + Math.floor(dsMapOuter.h / 2);
  const dsLeftMapInner = dsStackMaps
    ? {
        x: dsMapOuter.x + 4,
        y: dsMapOuter.y + 18,
        w: dsMapOuter.w - 8,
        h: Math.max(70, dsMapMidY - dsMapOuter.y - 24),
      }
    : {
        x: dsMapOuter.x + 2,
        y: dsMapOuter.y + 20,
        w: dsMapMidX - dsMapOuter.x - 14,
        h: Math.max(80, dsMapOuter.h - 24),
      };
  const dsRightMapInner = dsStackMaps
    ? {
        x: dsMapOuter.x + 4,
        y: dsMapMidY + 20,
        w: dsMapOuter.w - 8,
        h: Math.max(70, dsMapOuter.y + dsMapOuter.h - dsMapMidY - 24),
      }
    : {
        x: dsMapMidX + 12,
        y: dsMapOuter.y + 20,
        w: dsMapOuter.x + dsMapOuter.w - dsMapMidX - 14,
        h: Math.max(80, dsMapOuter.h - 24),
      };
  const dsVotesBox = { x: padX, y: dsDataY, w: dsColW, h: dsDataH };
  const dsSeatsBox = { x: padX + dsColW + dsDataGap, y: dsDataY, w: dsRightColW, h: dsDataH };

  // Compute primary & optional secondary map panes
  const { primaryPane, secondaryPane } = useMemo<{
    primaryPane: ProjectedMapPane;
    secondaryPane: ProjectedMapPane | null;
  }>(() => {
    const empty: ProjectedMapPane = { paths: [], borders: [], seatClusters: [] };
    if (!config.showMap) return { primaryPane: empty, secondaryPane: null as ProjectedMapPane | null };

    const hasCustomSel =
      config.selectionScope === 'custom' &&
      Boolean(
        customSelection &&
          (customSelection.provinceIds.length > 0 ||
            (customSelection.districtIds?.length ?? 0) > 0 ||
            customSelection.ilceIds.length > 0)
      );
    const mutedFill = isDark ? '#1E2433' : '#E2E8F0';

    if (isComparison && data.comparison) {
      if (!provincesGeo) return { primaryPane: empty, secondaryPane: empty };
      const cmp = data.comparison;
      const useIlce = config.mapLayer === '973_ilce' && Boolean(ilcelerGeo);
      const use87 =
        !useIlce &&
        config.mapLayer === '87_district' &&
        data.mode === 'parliamentary' &&
        Boolean(districts87Geo);

      const leftProvs = comparisonProvincesGeo ?? provincesGeo;
      const baseGeo = useIlce ? ilcelerGeo! : use87 ? districts87Geo! : provincesGeo;
      const leftBaseGeo = useIlce
        ? comparisonIlcelerGeo ?? ilcelerGeo!
        : use87
        ? comparisonDistricts87Geo ?? districts87Geo!
        : leftProvs;
      const leftSrcFills = useIlce
        ? cmp.leftIlceFillById
        : use87
        ? cmp.leftDistrictFillById
        : cmp.leftProvinceFillById;
      const leftFillWithFallback: Record<string, string> = {};
      for (const f of leftBaseGeo.features) {
        const id = f.properties.id;
        const direct = leftSrcFills[id];
        if (direct) {
          leftFillWithFallback[id] = direct;
        } else if (useIlce && f.properties.ilId && cmp.leftProvinceFillById[f.properties.ilId]) {
          leftFillWithFallback[id] = cmp.leftProvinceFillById[f.properties.ilId];
        }
      }
      const rightSrcFills = useIlce
        ? data.ilceFillById
        : use87
        ? data.districtFillById
        : data.provinceFillById;

      const filterSeatMap = (
        src: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>,
        feats: GeoFeature[]
      ) => {
        const out: Record<string, { seats: Record<string, number>; votes: Record<string, number> }> = {};
        for (const f of feats) {
          const entry = src[f.properties.id];
          if (entry) out[f.properties.id] = entry;
        }
        return out;
      };

      const makeSeatConfig = (
        enabled: boolean,
        seatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>,
        colorMap: Record<string, string>
      ) =>
        enabled
          ? {
              enabled: true,
              seatMap,
              partyColorMap: colorMap,
              isDistrictLayer: use87,
              showIstanbulInset: Boolean(config.showIstanbulInset),
              cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
            }
          : undefined;

      const leftSeatsAllowed = cmp.leftHasSeatCircles && !useIlce && config.showSeatCircles;
      const rightSeatsAllowed = data.mode === 'parliamentary' && !useIlce && config.showSeatCircles;

      if (hasCustomSel && customSelection) {
        const framing = config.selectionMapFraming ?? 'crop';
        const provSet = new Set(customSelection.provinceIds);
        const distSet = new Set(customSelection.districtIds || []);
        const ilceSet = new Set(customSelection.ilceIds);
        const isFeatSelected = (f: GeoFeature) => {
          const id = f.properties.id;
          if (useIlce) {
            return (
              ilceSet.has(id) ||
              Boolean(f.properties.districtId && distSet.has(f.properties.districtId)) ||
              Boolean(f.properties.ilId && provSet.has(f.properties.ilId))
            );
          }
          if (use87) {
            return distSet.has(id) || Boolean(f.properties.ilId && provSet.has(f.properties.ilId));
          }
          return provSet.has(id);
        };

        const leftSelFeats = leftBaseGeo.features.filter(isFeatSelected);
        const selFeats = baseGeo.features.filter(isFeatSelected);
        const leftSeatSrc = use87 ? cmp.leftDistrictSeatMap : cmp.leftProvinceSeatMap;
        const rightSeatSrc = use87 ? data.districtSeatMap : data.provinceSeatMap;
        const leftSeatCfg = makeSeatConfig(
          leftSeatsAllowed,
          filterSeatMap(leftSeatSrc, leftSelFeats),
          cmp.leftPartyColorMap
        );
        const rightSeatCfg = makeSeatConfig(
          rightSeatsAllowed,
          filterSeatMap(rightSeatSrc, selFeats),
          data.partyColorMap
        );

        if (framing === 'crop') {
          if (selFeats.length === 0 && leftSelFeats.length === 0) {
            return { primaryPane: empty, secondaryPane: empty };
          }
          const fitCol: GeoCollection = {
            type: 'FeatureCollection',
            features: selFeats.length > 0 ? selFeats : leftSelFeats,
          };
          const leftParentBorders = useIlce
            ? leftProvs.features.filter((f) => provSet.has(f.properties.id))
            : [];
          const parentBorders = useIlce
            ? provincesGeo.features.filter((f) => provSet.has(f.properties.id))
            : [];
          return {
            primaryPane: buildProjectedMapPane(
              dsLeftMapInner,
              leftSelFeats,
              fitCol,
              leftFillWithFallback,
              leftParentBorders,
              leftSeatCfg,
              mutedFill
            ),
            secondaryPane: buildProjectedMapPane(
              dsRightMapInner,
              selFeats,
              fitCol,
              rightSrcFills,
              parentBorders,
              rightSeatCfg,
              mutedFill
            ),
          };
        }

        const hiLeft: Record<string, string> = {};
        const hiRight: Record<string, string> = {};
        for (const f of leftBaseGeo.features) {
          const id = f.properties.id;
          const sel = isFeatSelected(f);
          hiLeft[id] = sel ? leftFillWithFallback[id] || mutedFill : mutedFill;
        }
        for (const f of baseGeo.features) {
          const id = f.properties.id;
          const sel = isFeatSelected(f);
          hiRight[id] = sel ? rightSrcFills[id] || mutedFill : mutedFill;
        }
        const leftBorders = useIlce ? leftProvs.features : [];
        const borders = useIlce ? provincesGeo.features : [];
        return {
          primaryPane: buildProjectedMapPane(
            dsLeftMapInner,
            leftBaseGeo.features,
            provincesGeo,
            hiLeft,
            leftBorders,
            leftSeatCfg,
            mutedFill
          ),
          secondaryPane: buildProjectedMapPane(
            dsRightMapInner,
            baseGeo.features,
            provincesGeo,
            hiRight,
            borders,
            rightSeatCfg,
            mutedFill
          ),
        };
      }

      const leftBorders = useIlce ? leftProvs.features : [];
      const borders = useIlce ? provincesGeo.features : [];
      const leftSeatCfg = makeSeatConfig(
        leftSeatsAllowed,
        use87 ? cmp.leftDistrictSeatMap : cmp.leftProvinceSeatMap,
        cmp.leftPartyColorMap
      );
      const rightSeatCfg = makeSeatConfig(
        rightSeatsAllowed,
        use87 ? data.districtSeatMap : data.provinceSeatMap,
        data.partyColorMap
      );
      return {
        primaryPane: buildProjectedMapPane(
          dsLeftMapInner,
          leftBaseGeo.features,
          provincesGeo,
          leftFillWithFallback,
          leftBorders,
          leftSeatCfg,
          mutedFill
        ),
        secondaryPane: buildProjectedMapPane(
          dsRightMapInner,
          baseGeo.features,
          provincesGeo,
          rightSrcFills,
          borders,
          rightSeatCfg,
          mutedFill
        ),
      };
    }

    if (isDualSummary) {
      if (!provincesGeo) return { primaryPane: empty, secondaryPane: empty };
      const use87 = data.mode === 'parliamentary' && Boolean(districts87Geo);

      if (hasCustomSel && customSelection) {
        const framing = config.selectionMapFraming ?? 'crop';
        const provSet = new Set(customSelection.provinceIds);
        const distSet = new Set(customSelection.districtIds || []);
        const ilceSet = new Set(customSelection.ilceIds);
        const hasStandaloneIlce = customSelection.ilceIds.length > 0;
        const hasStandaloneDist = distSet.size > 0;

        const isIlceSelected = (f: GeoFeature) =>
          ilceSet.has(f.properties.id) ||
          Boolean(f.properties.districtId && distSet.has(f.properties.districtId)) ||
          Boolean(f.properties.ilId && provSet.has(f.properties.ilId));

        const combinedTopFills: Record<string, string> = {
          ...data.provinceFillById,
          ...data.districtFillById,
          ...data.ilceFillById,
        };

        const selectedTopFeatures: GeoFeature[] = [];
        if (use87 && districts87Geo) {
          for (const f of districts87Geo.features) {
            if (
              distSet.has(f.properties.id) ||
              (f.properties.ilId && provSet.has(f.properties.ilId))
            ) {
              selectedTopFeatures.push(f);
            }
          }
        } else {
          for (const f of provincesGeo.features) {
            if (provSet.has(f.properties.id)) {
              selectedTopFeatures.push(f);
            }
          }
          if (hasStandaloneDist && districts87Geo) {
            for (const f of districts87Geo.features) {
              if (
                distSet.has(f.properties.id) &&
                !(f.properties.ilId && provSet.has(f.properties.ilId))
              ) {
                selectedTopFeatures.push(f);
              }
            }
          }
        }
        if (hasStandaloneIlce && ilcelerGeo) {
          for (const f of ilcelerGeo.features) {
            if (ilceSet.has(f.properties.id)) {
              selectedTopFeatures.push(f);
            }
          }
        }

        const selectedBottomFeatures: GeoFeature[] = ilcelerGeo
          ? ilcelerGeo.features.filter(isIlceSelected)
          : [];
        const selectedParentBorders: GeoFeature[] = [
          ...provincesGeo.features.filter((f) => provSet.has(f.properties.id)),
          ...(districts87Geo
            ? districts87Geo.features.filter(
                (f) =>
                  distSet.has(f.properties.id) &&
                  !(f.properties.ilId && provSet.has(f.properties.ilId))
              )
            : []),
        ];

        if (framing === 'crop') {
          const fitFeats =
            selectedBottomFeatures.length > 0 ? selectedBottomFeatures : selectedTopFeatures;
          if (fitFeats.length === 0) return { primaryPane: empty, secondaryPane: empty };
          const fitCol: GeoCollection = { type: 'FeatureCollection', features: fitFeats };
          const leftPane = buildProjectedMapPane(
            dsLeftMapInner,
            selectedTopFeatures.length > 0 ? selectedTopFeatures : fitFeats,
            fitCol,
            combinedTopFills,
            [],
            data.mode === 'parliamentary' && config.showSeatCircles && !hasStandaloneIlce
              ? {
                  enabled: true,
                  seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
                  partyColorMap: data.partyColorMap,
                  isDistrictLayer: use87,
                  showIstanbulInset: Boolean(config.showIstanbulInset),
                  cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
                }
              : undefined,
            mutedFill
          );
          const rightPane =
            selectedBottomFeatures.length > 0
              ? buildProjectedMapPane(
                  dsRightMapInner,
                  selectedBottomFeatures,
                  fitCol,
                  data.ilceFillById,
                  selectedParentBorders,
                  undefined,
                  mutedFill
                )
              : empty;
          return { primaryPane: leftPane, secondaryPane: rightPane };
        }

        // Highlight framing on full Turkey map
        const useDistTop = (use87 || hasStandaloneDist) && Boolean(districts87Geo);
        const topGeo = useDistTop ? districts87Geo! : provincesGeo;
        const hiTopFills: Record<string, string> = {};
        const filteredSeatMap: Record<
          string,
          { seats: Record<string, number>; votes: Record<string, number> }
        > = {};
        const srcSeatMap = useDistTop ? data.districtSeatMap : data.provinceSeatMap;
        for (const f of topGeo.features) {
          const id = f.properties.id;
          const sel = useDistTop
            ? distSet.has(id) || Boolean(f.properties.ilId && provSet.has(f.properties.ilId))
            : provSet.has(id);
          hiTopFills[id] = sel
            ? (useDistTop ? data.districtFillById[id] : data.provinceFillById[id]) || mutedFill
            : mutedFill;
          if (sel && srcSeatMap[id]) {
            filteredSeatMap[id] = srcSeatMap[id];
          }
        }
        const leftPane = buildProjectedMapPane(
          dsLeftMapInner,
          topGeo.features,
          provincesGeo,
          hiTopFills,
          [],
          data.mode === 'parliamentary' && config.showSeatCircles && !hasStandaloneIlce
            ? {
                enabled: true,
                seatMap: filteredSeatMap,
                partyColorMap: data.partyColorMap,
                isDistrictLayer: useDistTop,
                showIstanbulInset: Boolean(config.showIstanbulInset),
                cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
              }
            : undefined,
          mutedFill
        );
        const rightPane = ilcelerGeo
          ? (() => {
              const hiIlceFills: Record<string, string> = {};
              for (const f of ilcelerGeo.features) {
                hiIlceFills[f.properties.id] = isIlceSelected(f)
                  ? data.ilceFillById[f.properties.id] || mutedFill
                  : mutedFill;
              }
              return buildProjectedMapPane(
                dsRightMapInner,
                ilcelerGeo.features,
                provincesGeo,
                hiIlceFills,
                provincesGeo.features,
                undefined,
                mutedFill
              );
            })()
          : empty;
        return { primaryPane: leftPane, secondaryPane: rightPane };
      }

      // Full Turkey Dual Summary
      const topFeatures = use87 ? districts87Geo!.features : provincesGeo.features;
      const topFit = use87 ? districts87Geo! : provincesGeo;
      const leftPane = buildProjectedMapPane(
        dsLeftMapInner,
        topFeatures,
        topFit,
        use87 ? data.districtFillById : data.provinceFillById,
        [],
        data.mode === 'parliamentary'
          ? {
              enabled: config.showSeatCircles,
              seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
              partyColorMap: data.partyColorMap,
              isDistrictLayer: use87,
              showIstanbulInset: Boolean(config.showIstanbulInset),
              cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
            }
          : undefined,
        mutedFill
      );
      const rightPane = ilcelerGeo
        ? buildProjectedMapPane(
            dsRightMapInner,
            ilcelerGeo.features,
            provincesGeo,
            data.ilceFillById,
            provincesGeo.features,
            undefined,
            mutedFill
          )
        : empty;
      return { primaryPane: leftPane, secondaryPane: rightPane };
    }

    if (hasCustomSel && customSelection && provincesGeo) {
      const framing = config.selectionMapFraming ?? 'crop';
      const provSet = new Set(customSelection.provinceIds);
      const distSet = new Set(customSelection.districtIds || []);
      const ilceSet = new Set(customSelection.ilceIds);
      const hasStandaloneIlce = customSelection.ilceIds.length > 0;
      const hasStandaloneDist = distSet.size > 0;
      const use87 =
        data.mode === 'parliamentary' &&
        (config.mapLayer === '87_district' || config.mapLayer === 'dual_il_ilce') &&
        Boolean(districts87Geo);

      const isIlceSelected = (f: GeoFeature) =>
        ilceSet.has(f.properties.id) ||
        Boolean(f.properties.districtId && distSet.has(f.properties.districtId)) ||
        Boolean(f.properties.ilId && provSet.has(f.properties.ilId));

      // Combined fill lookup (province ids "01".."81", district ids "34-1", ilce ids "35-bornova" are disjoint)
      const combinedTopFills: Record<string, string> = {
        ...data.provinceFillById,
        ...data.districtFillById,
        ...data.ilceFillById,
      };

      const selectedTopFeatures: GeoFeature[] = [];
      if (use87 && districts87Geo) {
        for (const f of districts87Geo.features) {
          if (
            distSet.has(f.properties.id) ||
            (f.properties.ilId && provSet.has(f.properties.ilId))
          ) {
            selectedTopFeatures.push(f);
          }
        }
      } else {
        for (const f of provincesGeo.features) {
          if (provSet.has(f.properties.id)) {
            selectedTopFeatures.push(f);
          }
        }
        if (hasStandaloneDist && districts87Geo) {
          for (const f of districts87Geo.features) {
            if (distSet.has(f.properties.id) && !(f.properties.ilId && provSet.has(f.properties.ilId))) {
              selectedTopFeatures.push(f);
            }
          }
        }
      }
      if (hasStandaloneIlce && ilcelerGeo) {
        for (const f of ilcelerGeo.features) {
          if (ilceSet.has(f.properties.id)) {
            selectedTopFeatures.push(f);
          }
        }
      }

      const selectedBottomFeatures: GeoFeature[] = ilcelerGeo
        ? ilcelerGeo.features.filter(isIlceSelected)
        : [];
      const selectedParentBorders: GeoFeature[] = [
        ...provincesGeo.features.filter((f) => provSet.has(f.properties.id)),
        ...(districts87Geo
          ? districts87Geo.features.filter(
              (f) =>
                distSet.has(f.properties.id) &&
                !(f.properties.ilId && provSet.has(f.properties.ilId))
            )
          : []),
      ];

      // Dual "İl + İlçe" view for custom selection
      if (isDualMap) {
        if (framing === 'crop') {
          const fitFeats =
            selectedBottomFeatures.length > 0 ? selectedBottomFeatures : selectedTopFeatures;
          if (fitFeats.length === 0) return { primaryPane: empty, secondaryPane: empty };
          const fitCol: GeoCollection = { type: 'FeatureCollection', features: fitFeats };
          const topPane = buildProjectedMapPane(
            dualTopBox,
            selectedTopFeatures.length > 0 ? selectedTopFeatures : fitFeats,
            fitCol,
            combinedTopFills,
            [],
            data.mode === 'parliamentary' &&
              config.showSeatCircles &&
              !hasStandaloneIlce &&
              !hasStandaloneDist &&
              provSet.size >= 4
              ? {
                  enabled: true,
                  seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
                  partyColorMap: data.partyColorMap,
                  isDistrictLayer: use87,
                  showIstanbulInset: Boolean(config.showIstanbulInset),
                  cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
                }
              : undefined,
            mutedFill
          );
          const bottomPane =
            selectedBottomFeatures.length > 0
              ? buildProjectedMapPane(
                  dualBottomBox,
                  selectedBottomFeatures,
                  fitCol,
                  data.ilceFillById,
                  selectedParentBorders,
                  undefined,
                  mutedFill
                )
              : empty;
          return { primaryPane: topPane, secondaryPane: bottomPane };
        }

        // Highlight framing in dual view
        const useDistTop = (use87 || hasStandaloneDist) && Boolean(districts87Geo);
        const topGeo = useDistTop ? districts87Geo! : provincesGeo;
        const hiTopFills: Record<string, string> = {};
        if (useDistTop && districts87Geo) {
          for (const f of districts87Geo.features) {
            const sel =
              distSet.has(f.properties.id) ||
              Boolean(f.properties.ilId && provSet.has(f.properties.ilId));
            hiTopFills[f.properties.id] = sel
              ? data.districtFillById[f.properties.id] || mutedFill
              : mutedFill;
          }
        } else {
          for (const f of provincesGeo.features) {
            const sel = provSet.has(f.properties.id);
            hiTopFills[f.properties.id] = sel
              ? data.provinceFillById[f.properties.id] || mutedFill
              : mutedFill;
          }
        }
        const topPane = buildProjectedMapPane(
          dualTopBox,
          topGeo.features,
          provincesGeo,
          hiTopFills,
          [],
          undefined,
          mutedFill
        );
        const bottomPane = ilcelerGeo
          ? (() => {
              const hiIlceFills: Record<string, string> = {};
              for (const f of ilcelerGeo.features) {
                hiIlceFills[f.properties.id] = isIlceSelected(f)
                  ? data.ilceFillById[f.properties.id] || mutedFill
                  : mutedFill;
              }
              return buildProjectedMapPane(
                dualBottomBox,
                ilcelerGeo.features,
                provincesGeo,
                hiIlceFills,
                provincesGeo.features,
                undefined,
                mutedFill
              );
            })()
          : empty;
        return { primaryPane: topPane, secondaryPane: bottomPane };
      }

      // Single map view for custom selection
      if (framing === 'crop') {
        if ((config.mapLayer === '973_ilce' || isSpotlight) && selectedBottomFeatures.length > 0) {
          const croppedIlcePane = buildProjectedMapPane(
            mapInnerBox,
            selectedBottomFeatures,
            { type: 'FeatureCollection', features: selectedBottomFeatures },
            data.ilceFillById,
            selectedParentBorders,
            undefined,
            mutedFill
          );
          return { primaryPane: croppedIlcePane, secondaryPane: null };
        }
        if (selectedTopFeatures.length === 0) return { primaryPane: empty, secondaryPane: null };
        const croppedPane = buildProjectedMapPane(
          mapInnerBox,
          selectedTopFeatures,
          { type: 'FeatureCollection', features: selectedTopFeatures },
          combinedTopFills,
          [],
          data.mode === 'parliamentary' &&
            config.showSeatCircles &&
            !hasStandaloneIlce &&
            !hasStandaloneDist &&
            provSet.size >= 4
            ? {
                enabled: true,
                seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
                partyColorMap: data.partyColorMap,
                isDistrictLayer: use87,
                showIstanbulInset: Boolean(config.showIstanbulInset),
                cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
              }
            : undefined,
          mutedFill
        );
        return { primaryPane: croppedPane, secondaryPane: null };
      } else {
        // Highlight mode: full Turkey map with unselected units muted
        const use973 = (config.mapLayer === '973_ilce' || hasStandaloneIlce) && Boolean(ilcelerGeo);
        if (use973 && ilcelerGeo) {
          const hiIlceFills: Record<string, string> = {};
          for (const f of ilcelerGeo.features) {
            hiIlceFills[f.properties.id] = isIlceSelected(f)
              ? data.ilceFillById[f.properties.id] || mutedFill
              : mutedFill;
          }
          const hiPane = buildProjectedMapPane(
            mapInnerBox,
            ilcelerGeo.features,
            provincesGeo,
            hiIlceFills,
            provincesGeo.features,
            undefined,
            mutedFill
          );
          return { primaryPane: hiPane, secondaryPane: null };
        }
        const useDistHi = (use87 || hasStandaloneDist) && Boolean(districts87Geo);
        const activeGeo = useDistHi ? districts87Geo! : provincesGeo;
        const hiFills: Record<string, string> = {};
        const srcFills = useDistHi ? data.districtFillById : data.provinceFillById;
        for (const f of activeGeo.features) {
          const id = f.properties.id;
          const selected = useDistHi
            ? distSet.has(id) || Boolean(f.properties.ilId && provSet.has(f.properties.ilId))
            : provSet.has(id);
          hiFills[id] = selected ? srcFills[id] || mutedFill : mutedFill;
        }
        const hiPane = buildProjectedMapPane(
          mapInnerBox,
          activeGeo.features,
          provincesGeo,
          hiFills,
          [],
          undefined,
          mutedFill
        );
        return { primaryPane: hiPane, secondaryPane: null };
      }
    }

    if (isSpotlight && ilcelerGeo && provincesGeo) {
      const pFeat = provincesGeo.features.find((f) => f.properties.id === config.spotlightProvinceId);
      const ilceFeatures = ilcelerGeo.features.filter(
        (f) => f.properties.ilId === config.spotlightProvinceId
      );
      if (!pFeat) return { primaryPane: empty, secondaryPane: null };
      const spotlightPane = buildProjectedMapPane(
        mapInnerBox,
        ilceFeatures,
        { type: 'FeatureCollection', features: [pFeat] },
        data.ilceFillById,
        []
      );
      return { primaryPane: spotlightPane, secondaryPane: null };
    }

    if (isDualMap) {
      if (!provincesGeo) return { primaryPane: empty, secondaryPane: empty };
      const useDistrict87Top = data.mode === 'parliamentary' && Boolean(districts87Geo);
      const topFeatures = useDistrict87Top ? districts87Geo!.features : provincesGeo.features;
      const topFit = useDistrict87Top ? districts87Geo! : provincesGeo;
      const topPane = buildProjectedMapPane(
        dualTopBox,
        topFeatures,
        topFit,
        useDistrict87Top ? data.districtFillById : data.provinceFillById,
        [],
        data.mode === 'parliamentary'
          ? {
              enabled: config.showSeatCircles,
              seatMap: useDistrict87Top ? data.districtSeatMap : data.provinceSeatMap,
              partyColorMap: data.partyColorMap,
              isDistrictLayer: useDistrict87Top,
              showIstanbulInset: Boolean(config.showIstanbulInset),
              cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
            }
          : undefined
      );

      const bottomPane = ilcelerGeo
        ? buildProjectedMapPane(
            dualBottomBox,
            ilcelerGeo.features,
            provincesGeo,
            data.ilceFillById,
            provincesGeo.features
          )
        : empty;

      return { primaryPane: topPane, secondaryPane: bottomPane };
    }

    // Abroad World Map Mode
    if (config.mapLayer === 'abroad_world' && data.mode !== 'local' && worldGeo) {
      const proj = geoNaturalEarth1();
      proj.fitExtent(
        [
          [mapInnerBox.x + 10, mapInnerBox.y + 8],
          [mapInnerBox.x + mapInnerBox.w - 10, mapInnerBox.y + mapInnerBox.h - 8],
        ],
        worldGeo as never
      );
      const pathFn = geoPath().projection(proj);
      const fills = data.abroadCountryFillById || {};
      const paths = worldGeo.features.map((feat, idx) => {
        const id = feat.properties.id || `w-${idx}`;
        const fill = feat.properties.isTurkey
          ? isDark
            ? '#334155'
            : '#CBD5E1'
          : feat.properties.isBallotCountry
          ? fills[id] || '#CBD5E1'
          : isDark
          ? '#181B24'
          : '#F1F5F9';
        return {
          id: `${id}-${idx}`,
          d: pathFn(feat as never) || '',
          fill,
        };
      });
      return {
        primaryPane: { paths, borders: [], seatClusters: [] },
        secondaryPane: null,
      };
    }

    // Single Turkey Map Mode
    const use87 = data.mode === 'parliamentary' && config.mapLayer === '87_district' && Boolean(districts87Geo);
    const use973 = config.mapLayer === '973_ilce' && Boolean(ilcelerGeo);
    const activeGeo = use87 ? districts87Geo : use973 ? ilcelerGeo : provincesGeo;
    if (!activeGeo) return { primaryPane: empty, secondaryPane: null };

    const fillMap = use87
      ? data.districtFillById
      : use973
      ? data.ilceFillById
      : data.provinceFillById;
    const borderOverlay = use973
      ? (data.mode === 'parliamentary' && districts87Geo ? districts87Geo : provincesGeo)?.features || []
      : [];

    const singlePane = buildProjectedMapPane(
      mapInnerBox,
      activeGeo.features,
      provincesGeo || activeGeo,
      fillMap,
      borderOverlay,
      data.mode === 'parliamentary' && !use973
        ? {
            enabled: config.showSeatCircles,
            seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
            partyColorMap: data.partyColorMap,
            isDistrictLayer: use87,
            showIstanbulInset: Boolean(config.showIstanbulInset),
            cutoutFill: isDark ? '#0D111A' : '#FFFFFF',
          }
        : undefined,
      isDark ? '#1E293B' : '#E2E8F0'
    );

    return { primaryPane: singlePane, secondaryPane: null };
  }, [
    config.showMap,
    config.mapLayer,
    config.spotlightProvinceId,
    config.selectionScope,
    config.selectionMapFraming,
    config.showSeatCircles,
    config.showIstanbulInset,
    customSelection,
    isSpotlight,
    isDualMap,
    isDualSummary,
    isComparison,
    data,
    provincesGeo,
    districts87Geo,
    ilcelerGeo,
    comparisonProvincesGeo,
    comparisonDistricts87Geo,
    comparisonIlcelerGeo,
    worldGeo,
    isDark,
    mapInnerBox.x,
    mapInnerBox.y,
    mapInnerBox.w,
    mapInnerBox.h,
    dualTopBox.x,
    dualTopBox.y,
    dualTopBox.w,
    dualTopBox.h,
    dualBottomBox.x,
    dualBottomBox.y,
    dualBottomBox.w,
    dualBottomBox.h,
    dsLeftMapInner.x,
    dsLeftMapInner.y,
    dsLeftMapInner.w,
    dsLeftMapInner.h,
    dsRightMapInner.x,
    dsRightMapInner.y,
    dsRightMapInner.w,
    dsRightMapInner.h,
  ]);

  // Split right column cleanly (Province Spotlight uses compact seat-circle strip instead of tall hemicycle)
  const visualFrac =
    data.mode === 'parliamentary' && !isSpotlight
      ? 0.42
      : data.mode === 'presidential'
      ? isSpotlight
        ? 0.3
        : data.presRoundMode === 'combined' && Boolean(data.presSummary?.r2Rows)
        ? 0.44
        : 0.35
      : 0.24;
  const visualH =
    config.showVisualSummary && config.showTable
      ? Math.round(rightColBox.h * visualFrac)
      : config.showVisualSummary
      ? rightColBox.h
      : 0;
  const visualBox = {
    x: rightColBox.x,
    y: rightColBox.y,
    w: rightColBox.w,
    h: visualH,
  };
  const tableBox = {
    x: rightColBox.x,
    y: config.showVisualSummary ? rightColBox.y + visualH + 14 : rightColBox.y,
    w: rightColBox.w,
    h: config.showVisualSummary ? rightColBox.h - visualH - 14 : rightColBox.h,
  };

  // National Wikipedia circular hemicycle dots (never rendered for Province Spotlight)
  const hemicycleDots = useMemo(() => {
    if (!config.showVisualSummary || data.mode !== 'parliamentary' || isSpotlight) return [];
    const groups = displayRows
      .filter((r) => (r.primaryStat || 0) > 0)
      .map((r) => ({
        id: r.id.replace('alliance:', '').replace('party:', ''),
        label: r.shortName,
        color: r.color,
        seats: r.primaryStat || 0,
      }));
    const cx = visualBox.x + visualBox.w / 2;
    const cy = visualBox.y + visualBox.h - 24;
    const rMax = Math.min(visualBox.w * 0.43, visualBox.h - 46);
    const rMin = rMax * 0.36;
    const totalHemicycleSeats = displayTotalSeats || 600;
    const preset = getHemicycleLayoutPreset(totalHemicycleSeats, cx, cy, Math.max(36, rMin), Math.max(82, rMax));
    return computeHemicycleSeats(groups, {
      ...preset,
      totalSeats: totalHemicycleSeats,
    });
  }, [config.showVisualSummary, data.mode, displayRows, displayTotalSeats, isSpotlight, visualBox]);

  // Province Spotlight Seat Circles grid: choose optimal column count maximizing circle size
  const spotlightSeatCircleDots = useMemo(() => {
    if (!isSpotlight || data.mode !== 'parliamentary' || !config.showVisualSummary) return [];
    const entry = data.provinceSeatMap[config.spotlightProvinceId];
    if (!entry) return [];
    const colors = buildOrderedSeatColors(entry.seats, entry.votes, data.partyColorMap);
    const n = colors.length;
    if (n === 0) return [];

    const pad = 18;
    const availW = Math.max(80, visualBox.w - pad * 2);
    const availH = Math.max(40, visualBox.h - 42);

    let bestCols = n;
    let bestStep = 0;
    for (let c = 1; c <= n; c++) {
      const rCnt = Math.ceil(n / c);
      const stepC = Math.min(availW / c, availH / rCnt);
      if (stepC > bestStep) {
        bestStep = stepC;
        bestCols = c;
      }
    }

    const rowCount = Math.ceil(n / bestCols);
    const step = Math.min(56, bestStep);
    const r = Math.max(4, Math.min(23, step * 0.4));
    const totalGridW = (bestCols - 1) * step;
    const totalGridH = (rowCount - 1) * step;
    const startX = visualBox.x + (visualBox.w - totalGridW) / 2;
    const startY = visualBox.y + 34 + (availH - totalGridH) / 2;

    return colors.map((color, idx) => ({
      x: startX + (idx % bestCols) * step,
      y: startY + Math.floor(idx / bestCols) * step,
      r,
      color,
    }));
  }, [isSpotlight, data.mode, data.provinceSeatMap, data.partyColorMap, config.spotlightProvinceId, config.showVisualSummary, visualBox]);

  const topStripRows = displayRows.filter((r) =>
    data.mode === 'presidential' && data.presRoundMode === 'combined'
      ? (r.r2Share ?? r.share) > 0
      : r.share > 0
  );
  const kalkulusLogoUri = getKalkulusLogoDataUri(isDark);

  const hasAnyDelta = displayRows.some(
    (r) => r.deltaShare !== undefined || r.deltaPrimary !== undefined
  );
  const effectiveShowDelta =
    config.showDeltaColumn && (data.mode !== 'presidential' || hasAnyDelta);
  const isPresCombinedTable =
    data.mode === 'presidential' && data.presRoundMode === 'combined';
  const showPct = config.showPctColumn !== false;
  const showStat = config.showPrimaryStatColumn !== false;
  const showVotes =
    !isPresCombinedTable &&
    (config.showVotesColumn ?? (data.mode === 'presidential' && !isSpotlight));

  const primaryStatLabel =
    data.mode === 'parliamentary'
      ? lang === 'tr'
        ? 'MV'
        : 'Seats'
      : data.mode === 'presidential'
      ? isSpotlight
        ? isPresCombinedTable
          ? lang === 'tr'
            ? '2T / 1T Oy'
            : 'Votes'
          : lang === 'tr'
          ? 'Oylar'
          : 'Votes'
        : isPresCombinedTable
        ? lang === 'tr'
          ? 'İl (1T→2T)'
          : 'Prov (R1→R2)'
        : lang === 'tr'
        ? 'İl'
        : 'Prov'
      : isSpotlight
      ? lang === 'tr'
        ? 'Oylar'
        : 'Votes'
      : lang === 'tr'
      ? 'İl / İlçe'
      : 'Prov / Dist';

  const maxVisibleRows = Math.min(
    displayRows.length,
    config.maxRows && config.maxRows > 0 ? config.maxRows : 99,
    Math.max(5, Math.floor((tableBox.h - 46) / 38))
  );

  // Right-to-left dynamic column anchors inside tableBox so toggled-off columns reclaim space cleanly
  let colCursorX = tableBox.x + tableBox.w - 16;
  const colDeltaX = colCursorX;
  if (effectiveShowDelta) {
    colCursorX -= data.mode === 'presidential' ? (isPresCombinedTable ? 72 : 68) : 66;
  }
  const colStatX = colCursorX;
  if (showStat) {
    colCursorX -= isSpotlight ? 94 : data.mode === 'local' ? 84 : 72;
  }
  const colR2PctX = colCursorX;
  const colR1PctX = colR2PctX - 74;
  let colVotesX = colCursorX;
  let colPctX = colCursorX;
  if (isPresCombinedTable) {
    colCursorX -= 142;
  } else {
    if (showVotes) {
      colVotesX = colCursorX;
      colCursorX -= 76;
    }
    if (showPct) {
      colPctX = colCursorX;
      colCursorX -= 68;
    }
  }
  const availBarW = colCursorX - (tableBox.x + 210);
  const barWMax = isPresCombinedTable
    ? 0
    : config.showSeatBars && availBarW >= 40
    ? Math.min(120, Math.floor(availBarW))
    : 0;
  const barStartX = colCursorX - barWMax;

  const renderIstanbulGeoInset = (inset: IstanbulGeoInset, keyPrefix: string) => {
    const panelBg = isDark ? '#0D111A' : '#FFFFFF';
    const panelBorder = isDark ? palette.strongBorder : '#090A0F';
    const captionFont = Math.max(7.5, Math.min(11, inset.h * 0.105));
    const subCaptionFont = Math.max(6.5, captionFont * 0.85);
    const captionY = inset.y + inset.h + captionFont + 2.5;
    const istTitle = lang === 'tr' ? 'İstanbul' : 'Istanbul';
    const mpLabel = lang === 'tr' ? `${inset.totalMps} MV` : `${inset.totalMps} MPs`;
    return (
      <g key={`${keyPrefix}-ist-geo-wrap`}>
        <rect
          x={inset.x}
          y={inset.y}
          width={inset.w}
          height={inset.h}
          fill={panelBg}
          stroke={panelBorder}
          strokeWidth={0.9}
        />
        {inset.paths.map((ip) => (
          <path
            key={`${keyPrefix}-ist-p-${ip.id}`}
            d={ip.d}
            fill={ip.fill}
            stroke={isDark ? '#090A0F' : '#FFFFFF'}
            strokeWidth={0.65}
            strokeLinejoin="round"
          />
        ))}
        {inset.clusters.map((cl) => (
          <g key={`${keyPrefix}-ist-c-${cl.id}`}>
            {cl.dots.map((dot, dIdx) => (
              <circle
                key={`${keyPrefix}-ist-d-${cl.id}-${dIdx}`}
                cx={dot.x}
                cy={dot.y}
                r={dot.r}
                fill={dot.color}
                stroke="#090A0F"
                strokeWidth={0.45}
              />
            ))}
          </g>
        ))}
        <text
          x={inset.x + inset.w / 2}
          y={captionY}
          textAnchor="middle"
          fontSize={captionFont}
          fontWeight={700}
          fill={palette.ink}
        >
          {istTitle}
          <tspan fontSize={subCaptionFont} fontWeight={500} fill={palette.muted}>
            {` · ${mpLabel}`}
          </tspan>
        </text>
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto block select-none"
      fontFamily={fontFamily}
    >
      {/* Canvas Background */}
      {!config.transparentBg && (
        <rect x={0} y={0} width={width} height={height} fill={palette.bg} />
      )}

      {/* Top Coalition / Result Ribbon */}
      {!isTopCards &&
        config.showTopRibbon !== false &&
        (accentColor ? (
          <rect x={0} y={0} width={width} height={7} fill={accentColor} />
        ) : (() => {
          let curX = 0;
          return topStripRows.map((row) => {
            const segW = (row.share / 100) * width;
            const x = curX;
            curX += segW;
            return <rect key={`strip-${row.id}`} x={x} y={0} width={segW + 0.5} height={7} fill={row.color} />;
          });
        })())}

      {/* Clean Minimal Editorial Header */}
      {!isTopCards && (() => {
        const rawTitle = (config.title || data.modeBadge).trim();
        const rawSubtitle = (config.subtitle || '').trim();
        const showRightMetrics = !isVertical || titleAlign !== 'center';
        const availTitleW = Math.max(
          260,
          titleAlign === 'center'
            ? showRightMetrics
              ? width - padX * 2 - 420
              : width - padX * 2 - 20
            : showRightMetrics
            ? width - padX * 2 - 250
            : width - padX * 2
        );
        const baseTitleFont = Math.round((isVertical ? 25 : 30) * titleScale);
        const estTitleW = rawTitle.length * baseTitleFont * 0.56;
        const fittedTitleFont =
          estTitleW > availTitleW
            ? Math.max(15, Math.floor(availTitleW / Math.max(1, rawTitle.length * 0.56)))
            : baseTitleFont;
        const maxTitleChars = Math.max(54, Math.floor(availTitleW / (15 * 0.56)));

        const baseSubFont = isVertical ? 13.5 : 14.5;
        const estSubW = rawSubtitle.length * baseSubFont * 0.52;
        const fittedSubFont =
          estSubW > availTitleW
            ? Math.max(11, Math.floor(availTitleW / Math.max(1, rawSubtitle.length * 0.52)))
            : baseSubFont;
        const maxSubChars = Math.max(80, Math.floor(availTitleW / (11 * 0.52)));

        return (
          <g>
            <text
              x={titleAlign === 'center' ? width / 2 : padX}
              y={headerTop + (titleScale > 1.05 ? 38 : 34)}
              textAnchor={titleAlign === 'center' ? 'middle' : 'start'}
              fontSize={fittedTitleFont}
              fontWeight={800}
              fill={palette.ink}
            >
              {truncateText(rawTitle, maxTitleChars)}
            </text>
            <text
              x={titleAlign === 'center' ? width / 2 : padX}
              y={headerTop + (titleScale > 1.05 ? 66 : 60)}
              textAnchor={titleAlign === 'center' ? 'middle' : 'start'}
              fontSize={fittedSubFont}
              fontWeight={500}
              fill={palette.muted}
            >
              {truncateText(rawSubtitle, maxSubChars)}
            </text>

            {/* Non-Repetitive Right Summary Metrics */}
            {showRightMetrics && (
              <>
                <text
                  x={width - padX}
                  y={headerTop + 32}
                  textAnchor="end"
                  fontSize={titleAlign === 'center' ? 12.5 : 14}
                  fontWeight={800}
                  fill={palette.ink}
                >
                  {isSpotlight && data.spotlightProvinceName
                    ? `${data.spotlightProvinceName} · ${lang === 'tr' ? 'Katılım' : 'Turnout'} ${formatPct(
                        displayTurnout,
                        lang,
                        pctDecimals
                      )}`
                    : `${lang === 'tr' ? 'Katılım' : 'Turnout'} ${formatPct(displayTurnout, lang, pctDecimals)}`}
                </text>
                <text
                  x={width - padX}
                  y={headerTop + 58}
                  textAnchor="end"
                  fontSize={titleAlign === 'center' ? 11.5 : 13}
                  fontWeight={600}
                  fill={palette.muted}
                >
                  {`${formatInt(displayValidVotes, lang)} ${lang === 'tr' ? 'Geçerli Oy' : 'Valid Votes'}`}
                </text>
              </>
            )}

            <line
              x1={padX}
              y1={headerBottom}
              x2={width - padX}
              y2={headerBottom}
              stroke={accentColor || palette.border}
              strokeWidth={accentColor ? 2.5 : 1.5}
            />
          </g>
        );
      })()}

      {/* Top Candidate Boxes Band (Minimal Presidential Üst Kartlar Mode) */}
      {isTopCards &&
        data.mode === 'presidential' &&
        (() => {
          const n = Math.max(1, presTopCards.length);
          const turnoutW = isVertical ? 110 : 128;
          const turnoutGap = 20;
          const gap = n > 5 ? 14 : 18;
          const availW = topCardsBox.w - turnoutW - turnoutGap - 20;
          const cardW = Math.min(164, Math.max(116, Math.floor((availW - gap * (n - 1)) / n)));
          const boxH = isVertical ? 110 : 114;
          const totalBoxesW = n * cardW + (n - 1) * gap;
          const startX =
            topCardsBox.x + Math.max(turnoutW + turnoutGap, (topCardsBox.w - totalBoxesW) / 2);
          const boxY = topCardsBox.y + 6;
          const pctY = boxY + boxH + 38;
          const subY = pctY + 22;

          return (
            <g>
              {/* Turnout Block — baseline-aligned with Candidate Vote % */}
              <g>
                <text
                  x={startX - turnoutGap}
                  y={boxY + boxH - 10}
                  textAnchor="end"
                  fill={palette.muted}
                  fontSize={17}
                  fontWeight={700}
                >
                  {lang === 'tr' ? 'Katılım' : 'Turnout'}
                </text>
                <text
                  x={startX - turnoutGap}
                  y={pctY}
                  textAnchor="end"
                  fill={palette.ink}
                  fontSize={cardW < 155 ? 24 : 28}
                  fontWeight={800}
                  letterSpacing={-0.4}
                >
                  {formatPct(displayTurnout, lang, 2)}
                </text>
                {data.presRoundMode === 'combined' && data.presSummary && (
                  <text
                    x={startX - turnoutGap}
                    y={subY}
                    textAnchor="end"
                    fill={palette.muted}
                    fontSize={13}
                    fontWeight={700}
                  >
                    {`${lang === 'tr' ? '1T' : 'R1'}: ${formatPct(data.presSummary.r1Turnout, lang, 2)}`}
                  </text>
                )}
              </g>

              {/* Colored Candidate Tiles */}
              {presTopCards.map((row, idx) => {
                const x = startX + idx * (cardW + gap);
                const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
                const logoUri =
                  config.showPartyLogos && row.logoUrl
                    ? getColoredPartyLogoDataUri(row.logoUrl, boxTheme.fg, row.logoPreserveColors)
                    : null;
                const initials = getCandidateInitials(row.shortName, row.fullName);
                const isCombinedCard =
                  data.presRoundMode === 'combined' && row.r2Share !== undefined;
                const displayPct = isCombinedCard ? row.r2Share! : row.share;
                const surname = truncateText(row.shortName, 14);
                const surnameFontSize =
                  surname.length >= 12
                    ? cardW < 155
                      ? 12.5
                      : 13.5
                    : surname.length >= 9
                    ? cardW < 155
                      ? 14
                      : 15.5
                    : 17;

                return (
                  <g key={`pres-tile-${row.id}`}>
                    <rect
                      x={x}
                      y={boxY}
                      width={cardW}
                      height={boxH}
                      rx={0}
                      fill={boxTheme.bg}
                      stroke={boxTheme.border}
                      strokeWidth={1.5}
                    />
                    {logoUri ? (
                      <image
                        href={logoUri}
                        x={x + (cardW - 68) / 2}
                        y={boxY + 10}
                        width={68}
                        height={68}
                        preserveAspectRatio="xMidYMid meet"
                      />
                    ) : (
                      <text
                        x={x + cardW / 2}
                        y={boxY + 56}
                        textAnchor="middle"
                        fontSize={34}
                        fontWeight={800}
                        fill={boxTheme.fg}
                      >
                        {initials}
                      </text>
                    )}

                    <text
                      x={x + cardW / 2}
                      y={boxY + boxH - 12}
                      textAnchor="middle"
                      fill={boxTheme.fg}
                      fontSize={surnameFontSize}
                      fontWeight={800}
                      letterSpacing={0.2}
                    >
                      {surname}
                    </text>

                    <text
                      x={x + cardW / 2}
                      y={pctY}
                      textAnchor="middle"
                      fill={palette.ink}
                      fontSize={cardW < 155 ? 26 : 30}
                      fontWeight={800}
                      letterSpacing={-0.6}
                    >
                      {formatPct(displayPct, lang, pctDecimals)}
                    </text>

                    {isCombinedCard && (
                      <text
                        x={x + cardW / 2}
                        y={subY}
                        textAnchor="middle"
                        fill={palette.muted}
                        fontSize={13}
                        fontWeight={700}
                      >
                        {`${lang === 'tr' ? '1T' : 'R1'}: ${formatPct(row.share, lang, pctDecimals)}`}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })()}

      {/* Top Party Boxes Band (Parliamentary / Local Üst Kartlar Mode) */}
      {isTopCards &&
        data.mode !== 'presidential' &&
        (() => {
        const cardRows = displayRows
          .filter((r) => r.id !== 'OTHER' && (r.share >= config.minVoteCutoffPct || (r.primaryStat ?? 0) > 0))
          .sort((a, b) => b.share - a.share)
          .slice(0, config.maxRows && config.maxRows > 0 ? config.maxRows : 12);

        const showAllianceHeaders = data.mode === 'parliamentary';

        let orderedRows = cardRows;
        if (showAllianceHeaders) {
          const allianceOrder: string[] = [];
          const byAlliance: Record<string, typeof cardRows> = {};
          for (const r of cardRows) {
            const key = r.allianceId || `__INDEP__${r.id}`;
            if (!byAlliance[key]) {
              byAlliance[key] = [];
              allianceOrder.push(key);
            }
            byAlliance[key].push(r);
          }
          // Order groups by total vote share descending (independent parties ordered individually by share)
          allianceOrder.sort((a, b) => {
            const aShare = byAlliance[a].reduce((s, r) => s + r.share, 0);
            const bShare = byAlliance[b].reduce((s, r) => s + r.share, 0);
            return bShare - aShare;
          });
          orderedRows = allianceOrder.flatMap((k) =>
            [...byAlliance[k]].sort((a, b) => b.share - a.share)
          );
        }

        const turnoutW = isVertical ? 104 : 120;
        const turnoutGap = 16;
        const gap = orderedRows.length > 8 ? 9 : 13;
        const availW = topCardsBox.w - turnoutW - turnoutGap - 16;
        const n = Math.max(1, orderedRows.length);
        const cardW = Math.min(86, Math.max(58, Math.floor((availW - gap * (n - 1)) / n)));
        const boxH = Math.round(cardW * 1.28);
        const totalBoxesW = n * cardW + (n - 1) * gap;
        const startX = topCardsBox.x + Math.max(turnoutW + turnoutGap, (topCardsBox.w - totalBoxesW) / 2);
        const headerOffset = showAllianceHeaders ? 24 : 2;
        const boxY = topCardsBox.y + 4 + headerOffset;
        const statY = boxY + boxH + 34;
        const pctY = boxY + boxH + 58;

        const allianceSpans: { label: string; startIdx: number; endIdx: number }[] = [];
        if (showAllianceHeaders) {
          let curKey: string | null = null;
          let curLabel = '';
          let sIdx = 0;
          orderedRows.forEach((r, idx) => {
            const key = r.allianceId || null;
            const lbl = r.allianceName ? r.allianceName.toUpperCase() : '';
            if (key !== curKey) {
              if (curKey !== null) {
                allianceSpans.push({ label: curLabel, startIdx: sIdx, endIdx: idx - 1 });
              }
              curKey = key;
              curLabel = lbl;
              sIdx = idx;
            }
          });
          if (curKey !== null) {
            allianceSpans.push({ label: curLabel, startIdx: sIdx, endIdx: orderedRows.length - 1 });
          }
        }

        return (
          <g>
            {/* Turnout Block — baseline-aligned with Seat Count & Vote % right next to first party */}
            <g>
              <text
                x={startX - turnoutGap}
                y={statY}
                textAnchor="end"
                fill={palette.ink}
                fontSize={cardW < 72 ? 20 : 25}
                fontWeight={800}
                letterSpacing={-0.3}
              >
                {lang === 'tr' ? 'Katılım' : 'Turnout'}
              </text>
              <text
                x={startX - turnoutGap}
                y={pctY}
                textAnchor="end"
                fill={palette.ink}
                fontSize={cardW < 72 ? 14 : 17}
                fontWeight={700}
              >
                {formatPct(displayTurnout, lang, 2)}
              </text>
            </g>

            {/* Alliance Header Lines */}
            {allianceSpans.map((sp, sIdx) => {
              const x1 = startX + sp.startIdx * (cardW + gap);
              const x2 = startX + sp.endIdx * (cardW + gap) + cardW;
              const midX = (x1 + x2) / 2;
              return (
                <g key={`${sp.label}-${sIdx}`}>
                  <text
                    x={midX}
                    y={topCardsBox.y + 14}
                    textAnchor="middle"
                    fill={palette.ink}
                    fontSize={11}
                    fontWeight={700}
                    letterSpacing={0.5}
                  >
                    {truncateText(sp.label, Math.max(10, Math.floor((x2 - x1) / 6.5)))}
                  </text>
                  <line
                    x1={x1}
                    y1={topCardsBox.y + 21}
                    x2={x2}
                    y2={topCardsBox.y + 21}
                    stroke={palette.border}
                    strokeWidth={1.5}
                  />
                </g>
              );
            })}

            {/* Square Dynamic Party Tiles */}
            {orderedRows.map((row, idx) => {
              const x = startX + idx * (cardW + gap);
              const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
              const logoUri = config.showPartyLogos
                ? getColoredPartyLogoDataUri(row.logoUrl, boxTheme.fg, row.logoPreserveColors)
                : null;
              const logoSize = Math.round(cardW * 0.8);
              const hasPrimaryStat = row.primaryStat !== undefined;
              const statVal = hasPrimaryStat
                ? String(row.primaryStat)
                : formatPct(row.share, lang, pctDecimals);
              const subStatVal = hasPrimaryStat
                ? formatPct(row.share, lang, pctDecimals)
                : formatCompactVotes(row.votes, lang);

              return (
                <g key={row.id}>
                  <rect
                    x={x}
                    y={boxY}
                    width={cardW}
                    height={boxH}
                    rx={0}
                    fill={boxTheme.bg}
                    stroke={boxTheme.border}
                    strokeWidth={1.5}
                  />
                  {logoUri ? (
                    <image
                      href={logoUri}
                      x={x + (cardW - logoSize) / 2}
                      y={boxY + Math.round(boxH * 0.05)}
                      width={logoSize}
                      height={logoSize}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  ) : (
                    <circle
                      cx={x + cardW / 2}
                      cy={boxY + Math.round(boxH * 0.36)}
                      r={logoSize * 0.36}
                      fill={boxTheme.fg}
                      opacity={0.92}
                    />
                  )}
                  <text
                    x={x + cardW / 2}
                    y={boxY + boxH - 9}
                    textAnchor="middle"
                    fill={boxTheme.fg}
                    fontSize={cardW < 78 ? 16 : 21}
                    fontWeight={800}
                    letterSpacing={0.2}
                  >
                    {truncateText(row.shortName, 8)}
                  </text>

                  {/* Big Bold Primary Stat (Seats / Provinces Won) */}
                  <text
                    x={x + cardW / 2}
                    y={statY}
                    textAnchor="middle"
                    fill={palette.ink}
                    fontSize={cardW < 78 ? 24 : 31}
                    fontWeight={800}
                    letterSpacing={-0.5}
                  >
                    {statVal}
                  </text>

                  {/* Bold Vote Share % (or Vote Count when primary stat is omitted) */}
                  <text
                    x={x + cardW / 2}
                    y={pctY}
                    textAnchor="middle"
                    fill={palette.ink}
                    fontSize={cardW < 78 ? 13 : 16}
                    fontWeight={700}
                  >
                    {subStatVal}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* Choropleth Map Block */}
      {config.showMap && !isDualSummary && !isComparison && (
        <g>
          {!isTopCards && (
            <>
              <rect
                x={mapBox.x}
                y={mapBox.y}
                width={mapBox.w}
                height={mapBox.h}
                fill={palette.mapBg}
                stroke={palette.border}
                strokeWidth={1.5}
              />
              <text
                x={mapBox.x + 16}
                y={mapBox.y + 24}
                fontSize={13}
                fontWeight={700}
                fill={palette.ink}
              >
                {lang === 'tr' ? 'Harita' : 'Map'}
              </text>
            </>
          )}

          {/* Dual Pane Minimal Corner Labels */}
          {isDualMap && (() => {
            const dualDistCount = Object.keys(data.districtFillById).length || 87;
            const dualProvCount = Object.keys(data.provinceFillById).length || 81;
            const dualIlceCount = Object.keys(data.ilceFillById).length || 973;
            return (
              <>
                <text
                  x={dualTopBox.x + 6}
                  y={dualTopBox.y - 4}
                  fontSize={11}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {data.mode === 'parliamentary'
                    ? lang === 'tr'
                      ? `Üst: ${dualDistCount} Seçim Çevresi`
                      : `Top: ${dualDistCount} Electoral Districts`
                    : lang === 'tr'
                    ? `Üst: ${dualProvCount} İl`
                    : `Top: ${dualProvCount} Provinces`}
                </text>
                <text
                  x={dualBottomBox.x + 6}
                  y={dualBottomBox.y - 4}
                  fontSize={11}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {lang === 'tr' ? `Alt: ${dualIlceCount} İlçe` : `Bottom: ${dualIlceCount} Districts`}
                </text>
              </>
            );
          })()}

          {/* Primary Map Pane */}
          <g>
            {primaryPane.paths.map((f) => (
              <path
                key={`p-${f.id}`}
                d={f.d}
                fill={f.fill}
                fillRule="evenodd"
                strokeLinejoin="round"
                stroke={
                  f.isCutout
                    ? isDark
                      ? '#94A3B8'
                      : '#090A0F'
                    : isSpotlight
                    ? '#090A0F'
                    : !isDualMap && config.mapLayer === '973_ilce'
                    ? '#FFFFFF'
                    : palette.strokeMap
                }
                strokeWidth={
                  f.isCutout
                    ? 0.75
                    : isSpotlight
                    ? 1.1
                    : !isDualMap && config.mapLayer === '973_ilce'
                    ? 0.3
                    : 0.75
                }
              />
            ))}
            {primaryPane.borders.map((d, idx) => (
              <path
                key={`pb-${idx}`}
                d={d}
                fill="none"
                stroke="#090A0F"
                strokeWidth={0.95}
                strokeLinejoin="round"
                strokeOpacity={0.7}
              />
            ))}
            {primaryPane.seatClusters.map((cluster) => (
              <g key={`psc-${cluster.id}`}>
                {cluster.leaderLine && (
                  <line
                    x1={cluster.leaderLine.x1}
                    y1={cluster.leaderLine.y1}
                    x2={cluster.leaderLine.x2}
                    y2={cluster.leaderLine.y2}
                    stroke={isDark ? '#E2E8F0' : '#090A0F'}
                    strokeWidth={0.7}
                    strokeOpacity={0.6}
                  />
                )}
                {cluster.dots.map((dot, idx) => (
                  <circle
                    key={`psc-${cluster.id}-${idx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                    stroke="#090A0F"
                    strokeWidth={0.5}
                  />
                ))}
              </g>
            ))}

            {primaryPane.istanbulGeoInset &&
              renderIstanbulGeoInset(primaryPane.istanbulGeoInset, 'inf')}
            {primaryPane.istanbulPanel && (() => {
              const p = primaryPane.istanbulPanel;
              const panelBg = isDark ? '#11131A' : '#FFFFFF';
              const panelBorder = isDark ? palette.strongBorder : '#090A0F';
              const headerFill = isDark ? '#2D3348' : '#090A0F';
              const headerTextFill = '#FFFFFF';
              const cellBg = isDark ? '#161923' : '#FFFFFF';
              const cellStroke = isDark ? '#2D3348' : '#E2E8F0';
              const hdrFont = Math.max(4.5, Math.min(7.2, p.headerH * 0.56));
              const cellFont = Math.max(4.2, Math.min(6.8, (p.cells[0]?.h || 10) * 0.48));
              return (
                <g>
                  <line
                    x1={p.stem.x1}
                    y1={p.stem.y1}
                    x2={p.stem.x2}
                    y2={p.stem.y2}
                    stroke={isDark ? '#E2E8F0' : '#090A0F'}
                    strokeWidth={0.85}
                    strokeOpacity={0.6}
                  />
                  <rect
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.h}
                    fill={panelBg}
                    stroke={panelBorder}
                    strokeWidth={1.1}
                  />
                  <rect
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.headerH}
                    fill={headerFill}
                  />
                  <text
                    x={p.x + 3.5}
                    y={p.y + p.headerH * 0.74}
                    fontSize={hdrFont}
                    fontWeight={700}
                    letterSpacing={0.25}
                    fill={headerTextFill}
                  >
                    {lang === 'tr'
                      ? `İSTANBUL · ${p.districtCount} BÖLGE (${p.totalMps} MV)`
                      : `ISTANBUL · ${p.districtCount} DIST. (${p.totalMps} MPs)`}
                  </text>
                  {p.cells.map((cell) => (
                    <g key={`inf-ist-${cell.id}`}>
                      <rect
                        x={cell.x}
                        y={cell.y}
                        width={cell.w}
                        height={cell.h}
                        fill={cellBg}
                        stroke={cellStroke}
                        strokeWidth={0.45}
                      />
                      <text
                        x={cell.x + 2}
                        y={cell.y + cell.h * 0.5 + cellFont * 0.36}
                        fontSize={cellFont}
                        fontWeight={700}
                        fill={palette.ink}
                      >
                        {cell.shortLabel}
                      </text>
                      {cell.dots.map((dot, dIdx) => (
                        <circle
                          key={`inf-ist-d-${cell.id}-${dIdx}`}
                          cx={dot.x}
                          cy={dot.y}
                          r={dot.r}
                          fill={dot.color}
                          stroke="#090A0F"
                          strokeWidth={0.4}
                        />
                      ))}
                    </g>
                  ))}
                </g>
              );
            })()}

            {!isSpotlight && !isDualMap && config.mapLayer === 'abroad_world' && data.abroadCountryFillById && (
              <g>
                {(
                  [
                    { id: 'KKTC', yOffset: 62, title: 'KKTC' },
                    {
                      id: 'CUSTOMS',
                      yOffset: 30,
                      title: lang === 'tr' ? 'Gümrük Kapıları' : 'Customs',
                    },
                  ] as const
                ).map((ins) => {
                  const y = mapInnerBox.y + mapInnerBox.h - ins.yOffset;
                  const x = mapInnerBox.x + 12;
                  const fill = data.abroadCountryFillById?.[ins.id] || '#CBD5E1';
                  return (
                    <g key={`inf-inset-${ins.id}`}>
                      <rect
                        x={x}
                        y={y}
                        width={126}
                        height={24}
                        fill={palette.panel}
                        stroke={palette.border}
                        strokeWidth={1.1}
                      />
                      <rect
                        x={x + 5}
                        y={y + 4}
                        width={10}
                        height={16}
                        fill={fill}
                        stroke={palette.border}
                        strokeWidth={0.7}
                      />
                      <text
                        x={x + 21}
                        y={y + 15.5}
                        fontSize={10.5}
                        fontWeight={700}
                        fill={palette.ink}
                      >
                        {ins.title}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
          </g>

          {/* Secondary Dual Map Pane (973 İlçeler) */}
          {secondaryPane && (
            <g>
              {secondaryPane.paths.map((f) => (
                <path
                  key={`s-${f.id}`}
                  d={f.d}
                  fill={f.fill}
                  fillRule="evenodd"
                  strokeLinejoin="round"
                  stroke="#FFFFFF"
                  strokeWidth={0.22}
                />
              ))}
              {secondaryPane.borders.map((d, idx) => (
                <path
                  key={`sb-${idx}`}
                  d={d}
                  fill="none"
                  stroke="#090A0F"
                  strokeWidth={0.75}
                  strokeLinejoin="round"
                  strokeOpacity={0.65}
                />
              ))}
            </g>
          )}
        </g>
      )}

      {/* Right Visual Summary Block */}
      {!isTopCards && !isDualSummary && !isComparison && config.showVisualSummary && (
        <g>
          <rect
            x={visualBox.x}
            y={visualBox.y}
            width={visualBox.w}
            height={visualBox.h}
            fill={palette.panel}
            stroke={palette.border}
            strokeWidth={1.5}
          />

          {data.mode === 'parliamentary' && (
            isSpotlight ? (
              <>
                <text
                  x={visualBox.x + 14}
                  y={visualBox.y + 22}
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {lang === 'tr' ? 'MİLLETVEKİLLERİ' : 'MPs'}
                </text>
                <text
                  x={visualBox.x + visualBox.w - 14}
                  y={visualBox.y + 22}
                  textAnchor="end"
                  fontSize={12}
                  fontWeight={800}
                  fill={palette.ink}
                >
                  {`${displayTotalSeats} ${lang === 'tr' ? 'MV' : 'MPs'}`}
                </text>
                {spotlightSeatCircleDots.map((dot, idx) => (
                  <circle
                    key={`spc-${idx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                    stroke={palette.strongBorder}
                    strokeWidth={0.8}
                  />
                ))}
              </>
            ) : config.parliamentSummaryStyle === 'bar' ? (
              (() => {
                const seatRows = displayRows.filter((r) => (r.primaryStat || 0) > 0);
                const totalS = Math.max(1, displayTotalSeats || seatRows.reduce((s, r) => s + (r.primaryStat || 0), 0));
                const barX = visualBox.x + 18;
                const barW = visualBox.w - 36;
                const barH = 44;
                const barY = visualBox.y + Math.max(46, Math.round(visualBox.h * 0.34));
                const majTarget = data.majorityTarget || Math.floor(totalS / 2) + 1;
                const majX = barX + (majTarget / totalS) * barW;
                let segCursor = barX;

                return (
                  <g>
                    <text
                      x={visualBox.x + 18}
                      y={visualBox.y + 24}
                      fontSize={12}
                      fontWeight={700}
                      fill={palette.muted}
                    >
                      {data.parliamentLabel ||
                        (lang === 'tr' ? 'TBMM KOLTUK DAĞILIMI' : 'PARLIAMENT SEAT COMPOSITION')}
                    </text>
                    <text
                      x={visualBox.x + visualBox.w - 18}
                      y={visualBox.y + 24}
                      textAnchor="end"
                      fontSize={13}
                      fontWeight={800}
                      fill={palette.ink}
                    >
                      {`${totalS} ${lang === 'tr' ? 'MV' : 'MPs'}`}
                    </text>

                    <rect
                      x={barX}
                      y={barY}
                      width={barW}
                      height={barH}
                      fill={palette.subtleBar}
                      stroke={palette.border}
                      strokeWidth={1}
                    />
                    {seatRows.map((r) => {
                      const seats = r.primaryStat || 0;
                      const w = (seats / totalS) * barW;
                      const sx = segCursor;
                      segCursor += w;
                      return (
                        <g key={`pbar-${r.id}`}>
                          <rect x={sx} y={barY} width={w} height={barH} fill={r.color} />
                          {w > 34 && (
                            <text
                              x={sx + w / 2}
                              y={barY + barH / 2 + 5}
                              textAnchor="middle"
                              fontSize={13}
                              fontWeight={800}
                              fill={getContrastTextColor(r.color)}
                            >
                              {seats}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    <line
                      x1={majX}
                      y1={barY - 9}
                      x2={majX}
                      y2={barY + barH + 9}
                      stroke={palette.strongBorder}
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                    <text
                      x={majX}
                      y={barY - 12}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={800}
                      fill={palette.ink}
                    >
                      {`${majTarget}`}
                    </text>

                    {/* Compact legend chips */}
                    {(() => {
                      const cols = Math.min(3, Math.max(2, Math.floor(barW / 160)));
                      const cellW = barW / cols;
                      const legendTop = barY + barH + 28;
                      return seatRows.slice(0, 9).map((r, idx) => {
                        const lx = barX + (idx % cols) * cellW;
                        const ly = legendTop + Math.floor(idx / cols) * 24;
                        if (ly > visualBox.y + visualBox.h - 10) return null;
                        return (
                          <g key={`pbar-leg-${r.id}`}>
                            <rect x={lx} y={ly - 9} width={10} height={10} fill={r.color} />
                            <text
                              x={lx + 15}
                              y={ly}
                              fontSize={11.5}
                              fontWeight={700}
                              fill={palette.ink}
                            >
                              {`${truncateText(r.shortName, 11)} · ${r.primaryStat}`}
                            </text>
                          </g>
                        );
                      });
                    })()}
                  </g>
                );
              })()
            ) : (
              <>
                <text
                  x={visualBox.x + 14}
                  y={visualBox.y + 22}
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {data.parliamentLabel ||
                    (lang === 'tr' ? 'TBMM KOLTUK DAĞILIMI' : 'PARLIAMENT SEAT COMPOSITION')}
                </text>
                {hemicycleDots.map((dot, idx) => (
                  <circle
                    key={`hd-${idx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                  />
                ))}
                <text
                  x={visualBox.x + visualBox.w / 2}
                  y={visualBox.y + visualBox.h - 24}
                  textAnchor="middle"
                  fontSize={34}
                  fontWeight={800}
                  fill={palette.ink}
                >
                  {displayTotalSeats}
                </text>
              </>
            )
          )}

          {data.mode === 'presidential' &&
            (() => {
              const sortedSpot = isSpotlight
                ? [...displayRows].sort(
                    (a, b) => (b.r2Share ?? b.share) - (a.r2Share ?? a.share)
                  )
                : displayRows;
              const spotLead = sortedSpot[0];
              const spotSecond = sortedSpot[1];

              const heroColor = isSpotlight
                ? spotLead?.color || '#090A0F'
                : data.presSummary?.winnerColor || spotLead?.color || '#090A0F';
              const heroFullName = isSpotlight
                ? spotLead?.fullName || ''
                : data.presSummary?.winnerFullName || spotLead?.fullName || '';
              const heroShortName = isSpotlight
                ? spotLead?.shortName || ''
                : data.presSummary?.winnerShortName || spotLead?.shortName || '';
              const heroLogoUrl = isSpotlight
                ? spotLead?.logoUrl
                : data.presSummary?.winnerLogoUrl ?? spotLead?.logoUrl;
              const heroLogoPreserve = isSpotlight
                ? spotLead?.logoPreserveColors
                : data.presSummary?.winnerLogoPreserveColors ?? spotLead?.logoPreserveColors;
              const heroShare = isSpotlight
                ? spotLead
                  ? spotLead.r2Share ?? spotLead.share
                  : 0
                : data.presSummary?.winnerShare ?? spotLead?.share ?? 0;
              const heroMarginPct = isSpotlight
                ? Math.max(
                    0,
                    heroShare - (spotSecond ? spotSecond.r2Share ?? spotSecond.share : 0)
                  )
                : data.presSummary?.marginPct ?? 0;
              const heroMarginVotes = isSpotlight
                ? Math.max(
                    0,
                    (spotLead ? spotLead.r2Votes ?? spotLead.votes : 0) -
                      (spotSecond ? spotSecond.r2Votes ?? spotSecond.votes : 0)
                  )
                : data.presSummary?.marginVotes ?? 0;

              const heroTheme = getDynamicPartyBoxTheme(heroShortName || 'winner', heroColor);
              const heroLogoUri =
                config.showPartyLogos && heroLogoUrl
                  ? getColoredPartyLogoDataUri(heroLogoUrl, heroTheme.fg, heroLogoPreserve)
                  : null;
              const heroInitials = getCandidateInitials(heroShortName, heroFullName);

              const heroX = visualBox.x + 14;
              const heroY = visualBox.y + 28;
              const heroW = visualBox.w - 28;
              const heroH = Math.min(72, Math.max(54, Math.round(visualBox.h * 0.25)));
              const embSize = Math.min(44, heroH - 14);
              const embX = heroX + 12;
              const embY = heroY + (heroH - embSize) / 2;

              const barsTop = heroY + heroH + 12;
              const barX = visualBox.x + 14;
              const barW = visualBox.w - 28;

              const renderStackedPresBar = (
                rowsList: typeof displayRows,
                by: number,
                bh: number,
                keyPrefix: string
              ) => {
                let cx = barX;
                return (
                  <g key={keyPrefix}>
                    <rect
                      x={barX}
                      y={by}
                      width={barW}
                      height={bh}
                      fill={palette.subtleBar}
                      stroke={palette.border}
                      strokeWidth={0.75}
                    />
                    {rowsList.map((r) => {
                      const w = (Math.max(0, r.share) / 100) * barW;
                      const segX = cx;
                      cx += w;
                      if (w <= 0.3) return null;
                      return (
                        <g key={`${keyPrefix}-${r.id}`}>
                          <rect x={segX} y={by} width={w} height={bh} fill={r.color} />
                          {w > 78 ? (
                            <text
                              x={segX + w / 2}
                              y={by + bh / 2 + 4}
                              textAnchor="middle"
                              fontSize={bh >= 34 ? 12 : 10.5}
                              fontWeight={800}
                              fill={getContrastTextColor(r.color)}
                            >
                              {`${truncateText(r.shortName, 10)} ${formatPct(r.share, lang, 1)}`}
                            </text>
                          ) : w > 44 ? (
                            <text
                              x={segX + w / 2}
                              y={by + bh / 2 + 4}
                              textAnchor="middle"
                              fontSize={10.5}
                              fontWeight={800}
                              fill={getContrastTextColor(r.color)}
                            >
                              {formatPct(r.share, lang, 1)}
                            </text>
                          ) : null}
                        </g>
                      );
                    })}
                  </g>
                );
              };

              const isCombinedDualBars =
                !isSpotlight &&
                data.presRoundMode === 'combined' &&
                Boolean(data.presSummary?.r2Rows);

              return (
                <g>
                  <text
                    x={visualBox.x + 14}
                    y={visualBox.y + 20}
                    fontSize={11}
                    fontWeight={700}
                    letterSpacing={0.4}
                    fill={palette.muted}
                  >
                    {isSpotlight && data.spotlightProvinceName
                      ? `${data.spotlightProvinceName.toUpperCase()} · ${
                          lang === 'tr' ? 'İL ÖZETİ & %50+1 BARI' : 'PROVINCE SUMMARY & 50%+1 BAR'
                        }`
                      : data.isReferendum
                      ? lang === 'tr'
                        ? 'REFERANDUM SONUCU (%50+1 EŞİĞİ)'
                        : 'REFERENDUM OUTCOME (50%+1)'
                      : isCombinedDualBars
                      ? lang === 'tr'
                        ? '1. VE 2. TUR ÖZETİ (%50+1 EŞİĞİ)'
                        : 'R1 & R2 SUMMARY (50%+1 THRESHOLD)'
                      : lang === 'tr'
                      ? 'KAZANAN & OY ORANI BARI (%50+1 SINIRI)'
                      : 'OUTCOME & CANDIDATE VOTE BAR (50%+1)'}
                  </text>

                  {/* Outcome Hero Banner */}
                  <rect
                    x={heroX}
                    y={heroY}
                    width={heroW}
                    height={heroH}
                    fill={palette.panelAlt}
                    stroke={palette.border}
                    strokeWidth={1}
                  />
                  <rect x={heroX} y={heroY} width={5} height={heroH} fill={heroColor} />
                  <rect
                    x={embX}
                    y={embY}
                    width={embSize}
                    height={embSize}
                    fill={heroTheme.bg}
                    stroke={heroTheme.border}
                    strokeWidth={1}
                  />
                  {heroLogoUri ? (
                    <image
                      href={heroLogoUri}
                      x={embX + 4}
                      y={embY + 4}
                      width={embSize - 8}
                      height={embSize - 8}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  ) : (
                    <text
                      x={embX + embSize / 2}
                      y={embY + embSize * 0.64}
                      textAnchor="middle"
                      fontSize={16}
                      fontWeight={800}
                      fill={heroTheme.fg}
                    >
                      {heroInitials}
                    </text>
                  )}

                  <text
                    x={embX + embSize + 12}
                    y={heroY + Math.round(heroH * 0.44)}
                    fontSize={heroW < 580 ? 16 : 18.5}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {truncateText(heroFullName, Math.max(20, Math.floor((heroW - 180) / 8.5)))}
                  </text>
                  <text
                    x={embX + embSize + 12}
                    y={heroY + Math.round(heroH * 0.76)}
                    fontSize={11.5}
                    fontWeight={600}
                    fill={palette.muted}
                  >
                    {`+${formatPct(heroMarginPct, lang, 2).replace('%', '')} ${
                      lang === 'tr' ? 'puan' : 'pts'
                    } (+${formatCompactVotes(heroMarginVotes, lang)} ${
                      lang === 'tr' ? 'oy' : 'votes'
                    })`}
                  </text>
                  <text
                    x={heroX + heroW - 12}
                    y={heroY + Math.round(heroH * 0.62)}
                    textAnchor="end"
                    fontSize={heroW < 560 ? 22 : 25}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {formatPct(heroShare, lang, 2)}
                  </text>

                  {/* 50%+1 Bar(s) */}
                  {isCombinedDualBars && data.presSummary ? (
                    (() => {
                      const availBarsH = Math.max(88, visualBox.y + visualBox.h - 24 - barsTop);
                      const barEachH = Math.max(22, Math.min(44, Math.floor((availBarsH - 40) / 2)));
                      const y1Label = barsTop + 11;
                      const y1Bar = barsTop + 16;
                      const y2Label = y1Bar + barEachH + 18;
                      const y2Bar = y2Label + 5;
                      return (
                        <g>
                          <text
                            x={barX}
                            y={y1Label}
                            fontSize={10.5}
                            fontWeight={700}
                            fill={palette.muted}
                          >
                            {lang === 'tr'
                              ? `1. TUR · Katılım ${formatPct(data.presSummary.r1Turnout, lang, 1)}`
                              : `ROUND 1 · Turnout ${formatPct(data.presSummary.r1Turnout, lang, 1)}`}
                          </text>
                          {renderStackedPresBar(data.presSummary.r1Rows, y1Bar, barEachH, 'r1bar')}

                          <text
                            x={barX}
                            y={y2Label}
                            fontSize={10.5}
                            fontWeight={800}
                            fill={palette.ink}
                          >
                            {lang === 'tr'
                              ? `2. TUR · Katılım ${formatPct(
                                  data.presSummary.r2Turnout ?? data.turnoutPct,
                                  lang,
                                  1
                                )}`
                              : `ROUND 2 · Turnout ${formatPct(
                                  data.presSummary.r2Turnout ?? data.turnoutPct,
                                  lang,
                                  1
                                )}`}
                          </text>
                          {renderStackedPresBar(
                            data.presSummary.r2Rows || displayRows,
                            y2Bar,
                            barEachH,
                            'r2bar'
                          )}

                          <line
                            x1={barX + barW / 2}
                            y1={y1Bar - 4}
                            x2={barX + barW / 2}
                            y2={y2Bar + barEachH + 6}
                            stroke={palette.strongBorder}
                            strokeWidth={2}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={barX + barW / 2}
                            y={y2Bar + barEachH + 18}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={800}
                            fill={palette.muted}
                          >
                            {lang === 'tr' ? '%50+1' : '50%+1'}
                          </text>
                        </g>
                      );
                    })()
                  ) : (
                    (() => {
                      const barY = barsTop + 14;
                      const barH = Math.max(
                        28,
                        Math.min(68, visualBox.y + visualBox.h - 32 - barY)
                      );
                      const singleBarRows =
                        isSpotlight &&
                        data.presRoundMode === 'combined' &&
                        displayRows.some((r) => r.r2Share !== undefined)
                          ? displayRows
                              .filter((r) => r.r2Share !== undefined)
                              .map((r) => ({ ...r, share: r.r2Share! }))
                          : displayRows;
                      return (
                        <g>
                          {renderStackedPresBar(singleBarRows, barY, barH, 'pbar')}
                          <line
                            x1={barX + barW / 2}
                            y1={barY - 6}
                            x2={barX + barW / 2}
                            y2={barY + barH + 8}
                            stroke={palette.strongBorder}
                            strokeWidth={2}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={barX + barW / 2}
                            y={barY + barH + 20}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={700}
                            fill={palette.muted}
                          >
                            {lang === 'tr' ? '50,0% (+1)' : '50.0% (+1)'}
                          </text>
                        </g>
                      );
                    })()
                  )}
                </g>
              );
            })()}

          {data.mode === 'local' && (
            <g>
              <text
                x={visualBox.x + 14}
                y={visualBox.y + 24}
                fontSize={12}
                fontWeight={700}
                fill={palette.muted}
              >
                {isSpotlight && data.spotlightProvinceName
                  ? `${data.spotlightProvinceName.toUpperCase()} OY DAĞILIMI`
                  : lang === 'tr'
                  ? '81 İL & 973 İLÇE BELEDİYE DAĞILIMI'
                  : '81 PROVINCES & 973 DISTRICTS'}
              </text>
              {isSpotlight ? (
                (() => {
                  const barX = visualBox.x + 16;
                  const barW = visualBox.w - 32;
                  const barY = visualBox.y + 44;
                  const barH = Math.max(36, visualBox.h - 76);
                  let cx = barX;
                  return displayRows.map((r) => {
                    const w = (r.share / 100) * barW;
                    const segX = cx;
                    cx += w;
                    return (
                      <g key={`splb-${r.id}`}>
                        <rect x={segX} y={barY} width={w} height={barH} fill={r.color} />
                        {w > 54 && (
                          <text
                            x={segX + w / 2}
                            y={barY + barH / 2 + 5}
                            textAnchor="middle"
                            fontSize={12}
                            fontWeight={800}
                            fill={getContrastTextColor(r.color)}
                          >
                            {`${r.shortName} ${formatPct(r.share, lang, 1)}`}
                          </text>
                        )}
                      </g>
                    );
                  });
                })()
              ) : (
                (() => {
                  const barX = visualBox.x + 16;
                  const barW = visualBox.w - 32;
                  const yProv = visualBox.y + 42;
                  const yIlce = visualBox.y + 88;
                  const totalIlces = Math.max(
                    1,
                    data.rows.reduce((s, r) => s + (r.secondaryStat || 0), 0)
                  );
                  let cxP = barX;
                  let cxI = barX;
                  return (
                    <>
                      <text x={barX} y={yProv - 4} fontSize={11} fontWeight={700} fill={palette.ink}>
                        {lang === 'tr' ? '81 İl (Büyükşehir + İl Merkezi)' : '81 Provinces'}
                      </text>
                      {data.rows.map((r) => {
                        const wP = ((r.primaryStat || 0) / 81) * barW;
                        const x = cxP;
                        cxP += wP;
                        return wP > 0 ? (
                          <g key={`lp-${r.id}`}>
                            <rect x={x} y={yProv + 2} width={wP} height={24} fill={r.color} />
                            {wP > 36 && (
                              <text
                                x={x + wP / 2}
                                y={yProv + 18}
                                textAnchor="middle"
                                fontSize={11}
                                fontWeight={800}
                                fill={getContrastTextColor(r.color)}
                              >
                                {r.primaryStat}
                              </text>
                            )}
                          </g>
                        ) : null;
                      })}

                      <text x={barX} y={yIlce - 4} fontSize={11} fontWeight={700} fill={palette.ink}>
                        {lang === 'tr' ? '973 İlçe Belediyesi' : '973 District Municipalities'}
                      </text>
                      {data.rows.map((r) => {
                        const wI = ((r.secondaryStat || 0) / totalIlces) * barW;
                        const x = cxI;
                        cxI += wI;
                        return wI > 0 ? (
                          <g key={`li-${r.id}`}>
                            <rect x={x} y={yIlce + 2} width={wI} height={24} fill={r.color} />
                            {wI > 40 && (
                              <text
                                x={x + wI / 2}
                                y={yIlce + 18}
                                textAnchor="middle"
                                fontSize={11}
                                fontWeight={800}
                                fill={getContrastTextColor(r.color)}
                              >
                                {r.secondaryStat}
                              </text>
                            )}
                          </g>
                        ) : null;
                      })}
                    </>
                  );
                })()
              )}
            </g>
          )}
        </g>
      )}

      {/* Results Table Box (Turkey or Selected İl Full Breakdown) */}
      {!isTopCards && !isDualSummary && !isComparison && config.showTable && (
        <g>
          <rect
            x={tableBox.x}
            y={tableBox.y}
            width={tableBox.w}
            height={tableBox.h}
            fill={palette.panel}
            stroke={palette.border}
            strokeWidth={1.5}
          />

          {/* Table Column Header */}
          <rect
            x={tableBox.x}
            y={tableBox.y}
            width={tableBox.w}
            height={34}
            fill={palette.headerBg}
            stroke={palette.border}
            strokeWidth={1}
          />

          <text x={tableBox.x + 14} y={tableBox.y + 22} fontSize={12} fontWeight={700} fill={palette.ink}>
            {isSpotlight && data.spotlightProvinceName
              ? `${data.spotlightProvinceName} · ${
                  data.mode === 'presidential'
                    ? lang === 'tr'
                      ? 'Aday Sonuçları'
                      : 'Province Candidates'
                    : lang === 'tr'
                    ? 'İl Sonuçları'
                    : 'Province Results'
                }`
              : data.mode === 'presidential'
              ? lang === 'tr'
                ? 'Aday'
                : 'Candidate'
              : config.grouping === 'alliance' && data.mode === 'parliamentary'
              ? lang === 'tr'
                ? 'İttifak / Parti'
                : 'Alliance / Party'
              : lang === 'tr'
              ? 'Parti'
              : 'Party'}
          </text>
          {isPresCombinedTable ? (
            <>
              <text
                x={colR1PctX}
                y={tableBox.y + 22}
                textAnchor="end"
                fontSize={12}
                fontWeight={700}
                fill={palette.ink}
              >
                {lang === 'tr' ? '1. Tur %' : 'R1 %'}
              </text>
              <text
                x={colR2PctX}
                y={tableBox.y + 22}
                textAnchor="end"
                fontSize={12}
                fontWeight={700}
                fill={palette.ink}
              >
                {lang === 'tr' ? '2. Tur %' : 'R2 %'}
              </text>
            </>
          ) : (
            <>
              {showPct && (
                <text
                  x={colPctX}
                  y={tableBox.y + 22}
                  textAnchor="end"
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.ink}
                >
                  {lang === 'tr' ? 'Oy %' : 'Vote %'}
                </text>
              )}
              {showVotes && (
                <text
                  x={colVotesX}
                  y={tableBox.y + 22}
                  textAnchor="end"
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.ink}
                >
                  {lang === 'tr' ? 'Oy' : 'Votes'}
                </text>
              )}
            </>
          )}
          {showStat && (
            <text
              x={colStatX}
              y={tableBox.y + 22}
              textAnchor="end"
              fontSize={12}
              fontWeight={700}
              fill={palette.ink}
            >
              {primaryStatLabel}
            </text>
          )}
          {effectiveShowDelta && (
            <text
              x={colDeltaX}
              y={tableBox.y + 22}
              textAnchor="end"
              fontSize={12}
              fontWeight={700}
              fill={palette.ink}
            >
              ±
            </text>
          )}

          {displayRows.slice(0, maxVisibleRows).map((row, idx) => {
            const rowH = Math.min(44, (tableBox.h - 40) / Math.max(1, maxVisibleRows));
            const ry = tableBox.y + 36 + idx * rowH;
            const maxShare = Math.max(1, displayRows[0]?.share || 40);
            const barW = barWMax > 0 ? Math.max(2, (row.share / maxShare) * barWMax) : 0;

            const logoUri =
              config.showPartyLogos && row.logoUrl
                ? getColoredPartyLogoDataUri(row.logoUrl, row.color, row.logoPreserveColors)
                : null;

            if (data.mode === 'presidential') {
              const showInitialsBadge = config.showPartyLogos && !logoUri;
              const nameStartX = config.showPartyLogos ? tableBox.x + 43 : tableBox.x + 22;
              const nameMaxEndX = isPresCombinedTable
                ? colR1PctX - 58
                : barWMax > 0
                ? barStartX - 10
                : colPctX - 66;
              const maxNameChars = Math.max(16, Math.floor((nameMaxEndX - nameStartX) / 7.3));
              const showPresSub =
                rowH >= 38 &&
                row.backingPartyLabels !== undefined &&
                row.backingPartyLabels.length > 0;
              const initials = getCandidateInitials(row.shortName, row.fullName);

              const deltaVal = row.deltaShare;
              const deltaStr = formatSignedDelta(deltaVal, lang, 1);
              const statCellText = isPresCombinedTable
                ? isSpotlight
                  ? row.r2Votes !== undefined
                    ? formatInt(row.r2Votes, lang)
                    : formatInt(row.votes, lang)
                  : row.r2ProvincesWon !== undefined
                  ? `${row.primaryStat ?? 0} → ${row.r2ProvincesWon}`
                  : String(row.primaryStat ?? 0)
                : isSpotlight
                ? formatInt(row.votes, lang)
                : String(row.primaryStat ?? 0);

              return (
                <g key={`row-${row.id}`}>
                  {idx % 2 === 1 && (
                    <rect
                      x={tableBox.x + 1}
                      y={ry}
                      width={tableBox.w - 2}
                      height={rowH}
                      fill={palette.panelAlt}
                    />
                  )}
                  <rect x={tableBox.x + 8} y={ry + 6} width={5} height={rowH - 12} fill={row.color} />

                  {logoUri ? (
                    <image
                      href={logoUri}
                      x={tableBox.x + 18}
                      y={ry + (rowH - 18) / 2}
                      width={18}
                      height={18}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  ) : showInitialsBadge ? (
                    <g>
                      <rect
                        x={tableBox.x + 18}
                        y={ry + (rowH - 18) / 2}
                        width={18}
                        height={18}
                        rx={2}
                        fill={row.color}
                      />
                      <text
                        x={tableBox.x + 27}
                        y={ry + (rowH - 18) / 2 + 12.5}
                        textAnchor="middle"
                        fontSize={9}
                        fontWeight={800}
                        fill={getContrastTextColor(row.color)}
                      >
                        {initials}
                      </text>
                    </g>
                  ) : null}

                  <text
                    x={nameStartX}
                    y={showPresSub ? ry + 17.5 : ry + rowH * 0.62}
                    fontSize={showPresSub ? 13 : 13.5}
                    fontWeight={row.isWinner ? 800 : 700}
                    fill={palette.ink}
                  >
                    {truncateText(row.fullName, maxNameChars)}
                  </text>
                  {showPresSub && (
                    <text
                      x={nameStartX}
                      y={ry + 31.5}
                      fontSize={9.5}
                      fontWeight={600}
                      fill={palette.muted}
                    >
                      {truncateText(row.backingPartyLabels!.join(' · '), maxNameChars + 8)}
                    </text>
                  )}

                  {isPresCombinedTable ? (
                    <>
                      <text
                        x={colR1PctX}
                        y={ry + rowH * 0.62}
                        textAnchor="end"
                        fontSize={12.5}
                        fontWeight={700}
                        fill={row.r2Share !== undefined ? palette.ink : palette.muted}
                      >
                        {formatPct(row.share, lang, 2)}
                      </text>
                      <text
                        x={colR2PctX}
                        y={ry + rowH * 0.62}
                        textAnchor="end"
                        fontSize={13}
                        fontWeight={row.isWinner ? 800 : 700}
                        fill={row.r2Share !== undefined ? palette.ink : palette.muted}
                      >
                        {row.r2Share !== undefined ? formatPct(row.r2Share, lang, 2) : '—'}
                      </text>
                    </>
                  ) : (
                    <>
                      {barWMax > 0 && (
                        <g>
                          <rect
                            x={barStartX}
                            y={ry + rowH * 0.36}
                            width={barWMax}
                            height={8}
                            fill={palette.subtleBar}
                          />
                          <rect
                            x={barStartX}
                            y={ry + rowH * 0.36}
                            width={barW}
                            height={8}
                            fill={row.color}
                          />
                        </g>
                      )}
                      {showPct && (
                        <text
                          x={colPctX}
                          y={ry + rowH * 0.62}
                          textAnchor="end"
                          fontSize={13}
                          fontWeight={row.isWinner ? 800 : 700}
                          fill={palette.ink}
                        >
                          {formatPct(row.share, lang, pctDecimals)}
                        </text>
                      )}
                      {showVotes && (
                        <text
                          x={colVotesX}
                          y={ry + rowH * 0.62}
                          textAnchor="end"
                          fontSize={11.5}
                          fontWeight={600}
                          fill={palette.muted}
                        >
                          {formatCompactVotes(row.votes, lang)}
                        </text>
                      )}
                    </>
                  )}

                  {showStat && (
                    <text
                      x={colStatX}
                      y={ry + rowH * 0.62}
                      textAnchor="end"
                      fontSize={13}
                      fontWeight={800}
                      fill={
                        isPresCombinedTable && row.r2Share === undefined ? palette.muted : palette.ink
                      }
                    >
                      {statCellText}
                    </text>
                  )}

                  {effectiveShowDelta && (
                    <text
                      x={colDeltaX}
                      y={ry + rowH * 0.62}
                      textAnchor="end"
                      fontSize={12}
                      fontWeight={700}
                      fill={
                        deltaVal !== undefined && deltaVal > 0.0001
                          ? palette.pos
                          : deltaVal !== undefined && deltaVal < -0.0001
                          ? palette.neg
                          : palette.muted
                      }
                    >
                      {deltaStr}
                    </text>
                  )}
                </g>
              );
            }

            const statText =
              data.mode === 'local'
                ? isSpotlight
                  ? formatInt(row.votes, lang)
                  : `${row.primaryStat ?? 0} / ${row.secondaryStat ?? 0}`
                : String(row.primaryStat ?? 0);

            const deltaVal =
              data.mode === 'local'
                ? isSpotlight
                  ? undefined
                  : row.deltaPrimary
                : row.deltaPrimary ?? row.deltaShare;
            const deltaStr =
              deltaVal === undefined
                ? '—'
                : deltaVal > 0
                ? `+${Number.isInteger(deltaVal) ? deltaVal : deltaVal.toFixed(1)}`
                : Number.isInteger(deltaVal)
                ? String(deltaVal)
                : deltaVal.toFixed(1);

            const nameStartX = logoUri ? tableBox.x + 42 : tableBox.x + 22;

            return (
              <g key={`row-${row.id}`}>
                {idx % 2 === 1 && (
                  <rect
                    x={tableBox.x + 1}
                    y={ry}
                    width={tableBox.w - 2}
                    height={rowH}
                    fill={palette.panelAlt}
                  />
                )}
                <rect x={tableBox.x + 8} y={ry + 6} width={5} height={rowH - 12} fill={row.color} />

                {logoUri && (
                  <image
                    href={logoUri}
                    x={tableBox.x + 18}
                    y={ry + (rowH - 18) / 2}
                    width={18}
                    height={18}
                    preserveAspectRatio="xMidYMid meet"
                  />
                )}

                <text
                  x={nameStartX}
                  y={ry + rowH * 0.62}
                  fontSize={13.5}
                  fontWeight={row.isWinner ? 800 : 700}
                  fill={palette.ink}
                >
                  {truncateText(row.shortName, 16)}
                </text>

                {barWMax > 0 && (
                  <g>
                    <rect
                      x={barStartX}
                      y={ry + rowH * 0.36}
                      width={barWMax}
                      height={8}
                      fill={palette.subtleBar}
                    />
                    <rect
                      x={barStartX}
                      y={ry + rowH * 0.36}
                      width={barW}
                      height={8}
                      fill={row.color}
                    />
                  </g>
                )}

                {showPct && (
                  <text
                    x={colPctX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={13}
                    fontWeight={700}
                    fill={palette.ink}
                  >
                    {formatPct(row.share, lang, pctDecimals)}
                  </text>
                )}

                {showVotes && (
                  <text
                    x={colVotesX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={11.5}
                    fontWeight={600}
                    fill={palette.muted}
                  >
                    {formatCompactVotes(row.votes, lang)}
                  </text>
                )}

                {showStat && (
                  <text
                    x={colStatX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={13.5}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {statText}
                  </text>
                )}

                {effectiveShowDelta && (
                  <text
                    x={colDeltaX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={12}
                    fontWeight={700}
                    fill={
                      deltaVal && deltaVal > 0
                        ? palette.pos
                        : deltaVal && deltaVal < 0
                        ? palette.neg
                        : palette.muted
                    }
                  >
                    {deltaStr}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* Dual Summary (İkili Özet) 4-Band Template */}
      {isDualSummary && (
        <g>
          {/* Band 2: Side-by-side Maps (Left: İl / Seçim Çevresi & MV · Right: İlçe) */}
          {config.showMap && (() => {
            const leftLabel =
              data.mode === 'parliamentary'
                ? lang === 'tr'
                  ? config.showSeatCircles
                    ? 'SEÇİM ÇEVRESİ & MV DAĞILIMI'
                    : 'SEÇİM ÇEVRELERİ'
                  : config.showSeatCircles
                  ? 'DISTRICTS & MPs'
                  : 'DISTRICTS'
                : lang === 'tr'
                ? 'İL SONUÇLARI'
                : 'PROVINCES';
            const rightLabel = lang === 'tr' ? 'İLÇE DAĞILIMI' : 'SUB-DISTRICTS';

            return (
              <g>
                {/* Open Editorial Maps Band (side-by-side landscape · stacked portrait) */}
                {dsStackMaps ? (
                  <>
                    <line
                      x1={dsMapOuter.x}
                      y1={dsMapMidY}
                      x2={dsMapOuter.x + dsMapOuter.w}
                      y2={dsMapMidY}
                      stroke={palette.border}
                      strokeWidth={1}
                      strokeOpacity={0.45}
                    />
                    <text
                      x={dsMapOuter.x}
                      y={dsMapOuter.y + 13}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {leftLabel}
                    </text>
                    <text
                      x={dsMapOuter.x}
                      y={dsMapMidY + 15}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {rightLabel}
                    </text>
                  </>
                ) : (
                  <>
                    <line
                      x1={dsMapMidX}
                      y1={dsMapOuter.y + 4}
                      x2={dsMapMidX}
                      y2={dsMapOuter.y + dsMapOuter.h - 6}
                      stroke={palette.border}
                      strokeWidth={1}
                      strokeOpacity={0.45}
                    />
                    <text
                      x={dsMapOuter.x}
                      y={dsMapOuter.y + 14}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {leftLabel}
                    </text>
                    <text
                      x={dsMapOuter.x + dsMapOuter.w}
                      y={dsMapOuter.y + 14}
                      textAnchor="end"
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {rightLabel}
                    </text>
                  </>
                )}
                {primaryPane.paths.map((f) => (
                  <path
                    key={`ds-l-${f.id}`}
                    d={f.d}
                    fill={f.fill}
                    fillRule="evenodd"
                    strokeLinejoin="round"
                    stroke={
                      f.isCutout
                        ? isDark
                          ? '#94A3B8'
                          : '#090A0F'
                        : palette.strokeMap
                    }
                    strokeWidth={0.75}
                  />
                ))}
                {primaryPane.borders.map((d, idx) => (
                  <path
                    key={`ds-lb-${idx}`}
                    d={d}
                    fill="none"
                    stroke="#090A0F"
                    strokeWidth={0.95}
                    strokeLinejoin="round"
                    strokeOpacity={0.7}
                  />
                ))}
                {primaryPane.seatClusters.map((cluster) => (
                  <g key={`ds-sc-${cluster.id}`}>
                    {cluster.leaderLine && (
                      <line
                        x1={cluster.leaderLine.x1}
                        y1={cluster.leaderLine.y1}
                        x2={cluster.leaderLine.x2}
                        y2={cluster.leaderLine.y2}
                        stroke={isDark ? '#E2E8F0' : '#090A0F'}
                        strokeWidth={0.7}
                        strokeOpacity={0.6}
                      />
                    )}
                    {cluster.dots.map((dot, idx) => (
                      <circle
                        key={`ds-sc-${cluster.id}-${idx}`}
                        cx={dot.x}
                        cy={dot.y}
                        r={dot.r}
                        fill={dot.color}
                        stroke="#090A0F"
                        strokeWidth={0.5}
                      />
                    ))}
                  </g>
                ))}
                {primaryPane.istanbulGeoInset &&
                  renderIstanbulGeoInset(primaryPane.istanbulGeoInset, 'ds')}
                {primaryPane.istanbulPanel && (() => {
                  const p = primaryPane.istanbulPanel;
                  const panelBg = isDark ? '#11131A' : '#FFFFFF';
                  const panelBorder = isDark ? palette.strongBorder : '#090A0F';
                  const headerFill = isDark ? '#2D3348' : '#090A0F';
                  const cellBg = isDark ? '#161923' : '#FFFFFF';
                  const cellStroke = isDark ? '#2D3348' : '#E2E8F0';
                  const hdrFont = Math.max(4.5, Math.min(7, p.headerH * 0.56));
                  const cellFont = Math.max(4.2, Math.min(6.4, (p.cells[0]?.h || 10) * 0.48));
                  return (
                    <g>
                      <line
                        x1={p.stem.x1}
                        y1={p.stem.y1}
                        x2={p.stem.x2}
                        y2={p.stem.y2}
                        stroke={isDark ? '#E2E8F0' : '#090A0F'}
                        strokeWidth={0.85}
                        strokeOpacity={0.6}
                      />
                      <rect
                        x={p.x}
                        y={p.y}
                        width={p.w}
                        height={p.h}
                        fill={panelBg}
                        stroke={panelBorder}
                        strokeWidth={1.1}
                      />
                      <rect x={p.x} y={p.y} width={p.w} height={p.headerH} fill={headerFill} />
                      <text
                        x={p.x + 3.5}
                        y={p.y + p.headerH * 0.74}
                        fontSize={hdrFont}
                        fontWeight={700}
                        letterSpacing={0.25}
                        fill="#FFFFFF"
                      >
                        {lang === 'tr'
                          ? `İSTANBUL · ${p.districtCount} BÖLGE (${p.totalMps} MV)`
                          : `ISTANBUL · ${p.districtCount} DIST. (${p.totalMps} MPs)`}
                      </text>
                      {p.cells.map((cell) => (
                        <g key={`ds-ist-${cell.id}`}>
                          <rect
                            x={cell.x}
                            y={cell.y}
                            width={cell.w}
                            height={cell.h}
                            fill={cellBg}
                            stroke={cellStroke}
                            strokeWidth={0.45}
                          />
                          <text
                            x={cell.x + 2}
                            y={cell.y + cell.h * 0.5 + cellFont * 0.36}
                            fontSize={cellFont}
                            fontWeight={700}
                            fill={palette.ink}
                          >
                            {cell.shortLabel}
                          </text>
                          {cell.dots.map((dot, dIdx) => (
                            <circle
                              key={`ds-ist-${cell.id}-${dIdx}`}
                              cx={dot.x}
                              cy={dot.y}
                              r={dot.r}
                              fill={dot.color}
                              stroke="#090A0F"
                              strokeWidth={0.4}
                            />
                          ))}
                        </g>
                      ))}
                    </g>
                  );
                })()}

                {/* Right Map (İlçe) */}
                {secondaryPane && (
                  <g>
                    {secondaryPane.paths.map((f) => (
                      <path
                        key={`ds-r-${f.id}`}
                        d={f.d}
                        fill={f.fill}
                        fillRule="evenodd"
                        strokeLinejoin="round"
                        stroke="#FFFFFF"
                        strokeWidth={0.25}
                      />
                    ))}
                    {secondaryPane.borders.map((d, idx) => (
                      <path
                        key={`ds-rb-${idx}`}
                        d={d}
                        fill="none"
                        stroke="#090A0F"
                        strokeWidth={0.8}
                        strokeLinejoin="round"
                        strokeOpacity={0.65}
                      />
                    ))}
                  </g>
                )}
              </g>
            );
          })()}

          {/* Band 3: Side-by-side Data Panels (Left: Vote Shares · Right: Seat Dot Matrix) */}
          {dsShowData && (() => {
            const headerH = 32;
            const innerVotesH = Math.max(40, dsVotesBox.h - headerH);
            const autoVoteRows = Math.max(4, Math.floor(innerVotesH / 34));
            const maxVoteCap =
              config.maxRows && config.maxRows > 0
                ? Math.min(config.maxRows, autoVoteRows + 4)
                : autoVoteRows;
            const filteredVoteRows = displayRows.filter(
              (r) => r.id === 'OTHER' || r.share >= config.minVoteCutoffPct || (r.primaryStat ?? 0) > 0
            );
            const voteRows = (filteredVoteRows.length > 0 ? filteredVoteRows : displayRows).slice(
              0,
              Math.max(1, maxVoteCap)
            );
            const voteRowH = Math.min(54, Math.max(24, innerVotesH / Math.max(1, voteRows.length)));
            const maxVoteShare = Math.max(
              1,
              ...voteRows.map((r) => Math.max(0, r.share))
            );

            const seatCandidates = displayRows
              .filter((r) => r.id !== 'OTHER' && (r.primaryStat ?? 0) > 0)
              .sort(
                (a, b) =>
                  (b.primaryStat ?? 0) - (a.primaryStat ?? 0) || b.share - a.share
              );
            const innerSeatsH = Math.max(40, dsSeatsBox.h - headerH);
            const maxSeatCap =
              config.maxRows && config.maxRows > 0 ? config.maxRows : Math.max(6, Math.floor(innerSeatsH / 38));
            const seatRows = seatCandidates.slice(0, Math.max(1, maxSeatCap));
            const seatRowH =
              seatRows.length > 0
                ? Math.min(82, Math.max(30, innerSeatsH / seatRows.length))
                : innerSeatsH;

            const statUnit =
              data.mode === 'parliamentary'
                ? lang === 'tr'
                  ? 'MV'
                  : 'MP'
                : lang === 'tr'
                ? 'İL'
                : 'PROV';
            const seatPanelTitle =
              data.mode === 'parliamentary'
                ? lang === 'tr'
                  ? 'MİLLETVEKİLİ DAĞILIMI'
                  : 'SEAT ALLOCATION'
                : lang === 'tr'
                ? 'İL KAZANIMLARI'
                : 'PROVINCES WON';
            const seatTotalDisplay = seatRows.reduce((s, r) => s + (r.primaryStat ?? 0), 0);
            const effectiveSeatTotal = displayTotalSeats > 0 ? displayTotalSeats : seatTotalDisplay;
            const logoBoxSize = Math.round(Math.min(30, Math.max(18, voteRowH * 0.62)));
            const seatLogoSize = Math.round(Math.min(32, Math.max(20, seatRowH * 0.52)));

            return (
              <g>
                {/* Open Editorial Rules */}
                {config.showMap && (
                  <line
                    x1={padX}
                    y1={dsDataY - Math.round(dsGap / 2)}
                    x2={width - padX}
                    y2={dsDataY - Math.round(dsGap / 2)}
                    stroke={palette.strongBorder}
                    strokeWidth={1.5}
                    strokeOpacity={0.85}
                  />
                )}
                <line
                  x1={padX + dsColW + Math.round(dsDataGap / 2)}
                  y1={dsDataY + 2}
                  x2={padX + dsColW + Math.round(dsDataGap / 2)}
                  y2={dsDataY + dsDataH - 4}
                  stroke={palette.border}
                  strokeWidth={1}
                  strokeOpacity={0.45}
                />

                {/* Left Column: Party Vote Shares */}
                <g>
                  <line
                    x1={dsVotesBox.x}
                    y1={dsVotesBox.y + headerH - 4}
                    x2={dsVotesBox.x + dsVotesBox.w}
                    y2={dsVotesBox.y + headerH - 4}
                    stroke={palette.border}
                    strokeWidth={1.25}
                  />
                  <text
                    x={dsVotesBox.x}
                    y={dsVotesBox.y + 19}
                    fontSize={11}
                    fontWeight={800}
                    letterSpacing={0.7}
                    fill={palette.ink}
                  >
                    {lang === 'tr' ? 'OY ORANLARI' : 'VOTE SHARES'}
                  </text>
                  <text
                    x={dsVotesBox.x + dsVotesBox.w}
                    y={dsVotesBox.y + 19}
                    textAnchor="end"
                    fontSize={10.5}
                    fontWeight={700}
                    fill={palette.muted}
                  >
                    {`${lang === 'tr' ? 'Katılım' : 'Turnout'}: ${formatPct(displayTurnout, lang, 1)}`}
                  </text>

                  {voteRows.map((row, idx) => {
                    const ry = dsVotesBox.y + headerH + idx * voteRowH;
                    const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
                    const logoUri =
                      config.showPartyLogos && row.logoUrl
                        ? getColoredPartyLogoDataUri(
                            row.logoUrl,
                            boxTheme.fg,
                            row.logoPreserveColors
                          )
                        : null;
                    const logoX = dsVotesBox.x;
                    const logoY = ry + (voteRowH - logoBoxSize) / 2;
                    const contentX = logoX + logoBoxSize + 10;
                    const rightEdge = dsVotesBox.x + dsVotesBox.w;
                    const contentW = Math.max(80, rightEdge - contentX);
                    const labelY = ry + voteRowH * 0.43;
                    const barH = Math.max(6, Math.min(10, voteRowH * 0.2));
                    const barY = ry + voteRowH * 0.58;
                    const barFillW =
                      row.share > 0 ? Math.max(3, (row.share / maxVoteShare) * contentW) : 0;
                    const deltaVal = row.deltaShare;
                    const showDelta = config.showDeltaColumn && deltaVal !== undefined;

                    return (
                      <g key={`ds-vote-${row.id}`}>
                        {idx < voteRows.length - 1 && (
                          <line
                            x1={dsVotesBox.x}
                            y1={ry + voteRowH}
                            x2={dsVotesBox.x + dsVotesBox.w}
                            y2={ry + voteRowH}
                            stroke={palette.border}
                            strokeWidth={0.5}
                            strokeOpacity={0.35}
                          />
                        )}

                        {/* Square Logo Badge */}
                        <rect
                          x={logoX}
                          y={logoY}
                          width={logoBoxSize}
                          height={logoBoxSize}
                          fill={boxTheme.bg}
                          stroke={boxTheme.border}
                          strokeWidth={1}
                        />
                        {logoUri && (
                          <image
                            href={logoUri}
                            x={logoX + 2}
                            y={logoY + 2}
                            width={logoBoxSize - 4}
                            height={logoBoxSize - 4}
                            preserveAspectRatio="xMidYMid meet"
                          />
                        )}

                        {/* Party Name */}
                        <text
                          x={contentX}
                          y={labelY}
                          fontSize={Math.max(10.5, Math.min(13.5, voteRowH * 0.34))}
                          fontWeight={row.isWinner ? 800 : 700}
                          fill={palette.ink}
                        >
                          {truncateText(row.shortName, 18)}
                        </text>

                        {/* Vote % & Optional Delta */}
                        {showDelta && (
                          <text
                            x={rightEdge - (pctDecimals === 2 ? 70 : 62)}
                            y={labelY}
                            textAnchor="end"
                            fontSize={Math.max(9.5, Math.min(11, voteRowH * 0.27))}
                            fontWeight={700}
                            fill={
                              deltaVal > 0.0001
                                ? palette.pos
                                : deltaVal < -0.0001
                                ? palette.neg
                                : palette.muted
                            }
                          >
                            {`${formatSignedDelta(deltaVal, lang, 1)}`}
                          </text>
                        )}
                        <text
                          x={rightEdge}
                          y={labelY}
                          textAnchor="end"
                          fontSize={Math.max(11, Math.min(14, voteRowH * 0.35))}
                          fontWeight={800}
                          fill={palette.ink}
                        >
                          {formatPct(row.share, lang, pctDecimals)}
                        </text>

                        {/* Proportional Vote Share Bar */}
                        <rect
                          x={contentX}
                          y={barY}
                          width={contentW}
                          height={barH}
                          fill={palette.subtleBar}
                        />
                        {barFillW > 0 && (
                          <rect
                            x={contentX}
                            y={barY}
                            width={barFillW}
                            height={barH}
                            fill={row.color}
                          />
                        )}
                      </g>
                    );
                  })}
                </g>

                {/* Right Column: Party MP Counts with Adaptive Individual Dot Grid */}
                <g>
                  <line
                    x1={dsSeatsBox.x}
                    y1={dsSeatsBox.y + headerH - 4}
                    x2={dsSeatsBox.x + dsSeatsBox.w}
                    y2={dsSeatsBox.y + headerH - 4}
                    stroke={palette.border}
                    strokeWidth={1.25}
                  />
                  <text
                    x={dsSeatsBox.x}
                    y={dsSeatsBox.y + 19}
                    fontSize={11}
                    fontWeight={800}
                    letterSpacing={0.7}
                    fill={palette.ink}
                  >
                    {seatPanelTitle}
                  </text>
                  {seatRows.length > 0 && (
                    <text
                      x={dsSeatsBox.x + dsSeatsBox.w}
                      y={dsSeatsBox.y + 19}
                      textAnchor="end"
                      fontSize={10.5}
                      fontWeight={800}
                      fill={palette.ink}
                    >
                      {`${formatInt(effectiveSeatTotal, lang)} ${statUnit}`}
                    </text>
                  )}

                  {seatRows.length === 0 ? (
                    <text
                      x={dsSeatsBox.x + dsSeatsBox.w / 2}
                      y={dsSeatsBox.y + headerH + innerSeatsH / 2}
                      textAnchor="middle"
                      fontSize={12.5}
                      fontWeight={600}
                      fill={palette.muted}
                    >
                      {lang === 'tr'
                        ? 'İlçe düzeyinde MV dağılımı hesaplanmaz'
                        : 'MP allocation unavailable for ilçe-only selection'}
                    </text>
                  ) : (
                    seatRows.map((row, idx) => {
                      const ry = dsSeatsBox.y + headerH + idx * seatRowH;
                      const seats = row.primaryStat ?? 0;
                      const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
                      const logoUri =
                        config.showPartyLogos && row.logoUrl
                          ? getColoredPartyLogoDataUri(
                              row.logoUrl,
                              boxTheme.fg,
                              row.logoPreserveColors
                            )
                          : null;
                      const logoX = dsSeatsBox.x;
                      const logoY = ry + (seatRowH - seatLogoSize) / 2;
                      const nameColW = Math.min(118, Math.max(76, dsSeatsBox.w * 0.2));
                      const nameX = logoX + seatLogoSize + 10;
                      const statColW = config.showDeltaColumn ? 82 : 64;
                      const rightEdge = dsSeatsBox.x + dsSeatsBox.w;
                      const dotsX = nameX + nameColW + 6;
                      const dotsAvailW = Math.max(40, rightEdge - statColW - dotsX);
                      const dotsAvailH = Math.max(12, seatRowH - 12);
                      const grid = computeSeatDotGrid(seats, dotsAvailW, dotsAvailH);
                      const dotsStartY = ry + (seatRowH - grid.gridH) / 2 + grid.r;
                      const dotsStartX = dotsX + grid.r;
                      const deltaP = row.deltaPrimary;
                      const showSeatDelta =
                        config.showDeltaColumn && deltaP !== undefined && !Number.isNaN(deltaP);

                      return (
                        <g key={`ds-seat-${row.id}`}>
                          {idx < seatRows.length - 1 && (
                            <line
                              x1={dsSeatsBox.x}
                              y1={ry + seatRowH}
                              x2={dsSeatsBox.x + dsSeatsBox.w}
                              y2={ry + seatRowH}
                              stroke={palette.border}
                              strokeWidth={0.5}
                              strokeOpacity={0.35}
                            />
                          )}

                          {/* Square Logo Badge */}
                          <rect
                            x={logoX}
                            y={logoY}
                            width={seatLogoSize}
                            height={seatLogoSize}
                            fill={boxTheme.bg}
                            stroke={boxTheme.border}
                            strokeWidth={1}
                          />
                          {logoUri && (
                            <image
                              href={logoUri}
                              x={logoX + 2}
                              y={logoY + 2}
                              width={seatLogoSize - 4}
                              height={seatLogoSize - 4}
                              preserveAspectRatio="xMidYMid meet"
                            />
                          )}

                          {/* Party Name */}
                          <text
                            x={nameX}
                            y={ry + seatRowH * 0.5 + 4.5}
                            fontSize={Math.max(11, Math.min(13.5, seatRowH * 0.28))}
                            fontWeight={row.isWinner ? 800 : 700}
                            fill={palette.ink}
                          >
                            {truncateText(row.shortName, 14)}
                          </text>

                          {/* Adaptive Seat Dot Matrix (1 individual dot per seat) */}
                          <g>
                            {Array.from({ length: seats }).map((_, dIdx) => {
                              const col = dIdx % grid.cols;
                              const rIdx = Math.floor(dIdx / grid.cols);
                              return (
                                <circle
                                  key={`ds-dot-${row.id}-${dIdx}`}
                                  cx={dotsStartX + col * grid.pitchX}
                                  cy={dotsStartY + rIdx * grid.pitchY}
                                  r={grid.r}
                                  fill={row.color}
                                  stroke="#090A0F"
                                  strokeWidth={grid.r < 2.2 ? 0.25 : 0.45}
                                  strokeOpacity={grid.r < 2.2 ? 0.45 : 0.65}
                                />
                              );
                            })}
                          </g>

                          {/* Bold Right-Aligned Seat Count + Unit + Optional Delta */}
                          <text
                            x={rightEdge}
                            y={
                              showSeatDelta
                                ? ry + seatRowH * 0.44
                                : ry + seatRowH * 0.5 + 5
                            }
                            textAnchor="end"
                            fontSize={Math.max(14, Math.min(20, seatRowH * 0.36))}
                            fontWeight={800}
                            fill={palette.ink}
                          >
                            {formatInt(seats, lang)}
                            <tspan
                              fontSize={9.5}
                              fontWeight={700}
                              fill={palette.muted}
                              dx={3}
                            >
                              {statUnit}
                            </tspan>
                          </text>
                          {showSeatDelta && (
                            <text
                              x={rightEdge}
                              y={ry + seatRowH * 0.44 + 13}
                              textAnchor="end"
                              fontSize={10}
                              fontWeight={700}
                              fill={
                                deltaP > 0
                                  ? palette.pos
                                  : deltaP < 0
                                  ? palette.neg
                                  : palette.muted
                              }
                            >
                              {formatSignedDelta(deltaP, lang, 0)}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}
                </g>
              </g>
            );
          })()}
        </g>
      )}

      {/* Comparison (Past Election vs. Current Projection) — Modeled after İkili Özet */}
      {isComparison && data.comparison && (() => {
        const cmp = data.comparison;
        const headerH = 30;
        const innerH = Math.max(80, dsDataH - headerH - 6);
        const maxRowsCount = Math.max(1, cmp.leftRows.length, cmp.rightRows.length);
        const rowH = Math.min(54, Math.max(26, innerH / maxRowsCount));
        const logoBoxSize = Math.round(Math.min(30, Math.max(18, rowH * 0.62)));
        const maxBarShare = Math.max(
          1,
          ...cmp.leftRows.map((r) => r.share),
          ...cmp.rightRows.map((r) => r.share)
        );
        const showStat = cmp.hasPrimaryStat;

        const renderSeatOverlay = (pane: ProjectedMapPane, keyPrefix: string) => (
          <g>
            {pane.seatClusters.map((cluster) => (
              <g key={`${keyPrefix}-sc-${cluster.id}`}>
                {cluster.leaderLine && (
                  <line
                    x1={cluster.leaderLine.x1}
                    y1={cluster.leaderLine.y1}
                    x2={cluster.leaderLine.x2}
                    y2={cluster.leaderLine.y2}
                    stroke={isDark ? '#E2E8F0' : '#090A0F'}
                    strokeWidth={0.7}
                    strokeOpacity={0.6}
                  />
                )}
                {cluster.dots.map((dot, idx) => (
                  <circle
                    key={`${keyPrefix}-sc-${cluster.id}-${idx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                    stroke="#090A0F"
                    strokeWidth={0.5}
                  />
                ))}
              </g>
            ))}
            {pane.istanbulGeoInset &&
              renderIstanbulGeoInset(pane.istanbulGeoInset, keyPrefix)}
            {pane.istanbulPanel && (() => {
              const p = pane.istanbulPanel;
              const panelBg = isDark ? '#11131A' : '#FFFFFF';
              const panelBorder = isDark ? palette.strongBorder : '#090A0F';
              const headerFill = isDark ? '#2D3348' : '#090A0F';
              const cellBg = isDark ? '#161923' : '#FFFFFF';
              const cellStroke = isDark ? '#2D3348' : '#E2E8F0';
              const hdrFont = Math.max(4.5, Math.min(7, p.headerH * 0.56));
              const cellFont = Math.max(4.2, Math.min(6.4, (p.cells[0]?.h || 10) * 0.48));
              return (
                <g>
                  <line
                    x1={p.stem.x1}
                    y1={p.stem.y1}
                    x2={p.stem.x2}
                    y2={p.stem.y2}
                    stroke={isDark ? '#E2E8F0' : '#090A0F'}
                    strokeWidth={0.85}
                    strokeOpacity={0.6}
                  />
                  <rect
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.h}
                    fill={panelBg}
                    stroke={panelBorder}
                    strokeWidth={1.1}
                  />
                  <rect x={p.x} y={p.y} width={p.w} height={p.headerH} fill={headerFill} />
                  <text
                    x={p.x + 3.5}
                    y={p.y + p.headerH * 0.74}
                    fontSize={hdrFont}
                    fontWeight={700}
                    letterSpacing={0.25}
                    fill="#FFFFFF"
                  >
                    {lang === 'tr'
                      ? `İSTANBUL · ${p.districtCount} BÖLGE (${p.totalMps} MV)`
                      : `ISTANBUL · ${p.districtCount} DIST. (${p.totalMps} MPs)`}
                  </text>
                  {p.cells.map((cell) => (
                    <g key={`${keyPrefix}-ist-${cell.id}`}>
                      <rect
                        x={cell.x}
                        y={cell.y}
                        width={cell.w}
                        height={cell.h}
                        fill={cellBg}
                        stroke={cellStroke}
                        strokeWidth={0.45}
                      />
                      <text
                        x={cell.x + 2}
                        y={cell.y + cell.h * 0.5 + cellFont * 0.36}
                        fontSize={cellFont}
                        fontWeight={700}
                        fill={palette.ink}
                      >
                        {cell.shortLabel}
                      </text>
                      {cell.dots.map((dot, dIdx) => (
                        <circle
                          key={`${keyPrefix}-ist-${cell.id}-${dIdx}`}
                          cx={dot.x}
                          cy={dot.y}
                          r={dot.r}
                          fill={dot.color}
                          stroke="#090A0F"
                          strokeWidth={0.4}
                        />
                      ))}
                    </g>
                  ))}
                </g>
              );
            })()}
          </g>
        );

        const renderSideColumn = (
          box: { x: number; y: number; w: number; h: number },
          colTitle: string,
          metaRight: string,
          rows: typeof cmp.leftRows,
          isRightSide: boolean,
          keyPrefix: string
        ) => (
          <g>
            <line
              x1={box.x}
              y1={box.y + headerH - 4}
              x2={box.x + box.w}
              y2={box.y + headerH - 4}
              stroke={palette.border}
              strokeWidth={1.25}
            />
            <text
              x={box.x}
              y={box.y + 19}
              fontSize={11}
              fontWeight={800}
              letterSpacing={0.7}
              fill={palette.ink}
            >
              {truncateText(colTitle.toUpperCase(), 26)}
            </text>
            <text
              x={box.x + box.w}
              y={box.y + 19}
              textAnchor="end"
              fontSize={10.5}
              fontWeight={700}
              fill={isRightSide && cmp.totalUnits > 0 ? palette.ink : palette.muted}
            >
              {metaRight}
            </text>

            {rows.map((row, idx) => {
              const ry = box.y + headerH + idx * rowH;
              const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
              const logoUri =
                config.showPartyLogos && row.logoUrl
                  ? getColoredPartyLogoDataUri(row.logoUrl, boxTheme.fg, row.logoPreserveColors)
                  : null;
              const logoX = box.x;
              const logoY = ry + (rowH - logoBoxSize) / 2;
              const contentX = logoX + logoBoxSize + 10;
              const rightEdge = box.x + box.w;
              const contentW = Math.max(80, rightEdge - contentX);
              const labelY = ry + rowH * 0.43;
              const barH = Math.max(6, Math.min(10, rowH * 0.2));
              const barY = ry + rowH * 0.58;
              const barFillW =
                row.share > 0 ? Math.max(3, (row.share / maxBarShare) * contentW) : 0;

              const showDelta =
                isRightSide && config.showDeltaColumn && row.deltaShare !== undefined;
              const deltaVal = row.deltaShare ?? 0;
              const deltaPrim = row.deltaPrimary ?? 0;
              const statReserve = showStat ? (isRightSide ? 86 : 58) : 0;
              const pctX = showStat ? rightEdge - statReserve - 10 : rightEdge;
              const deltaX = pctX - (pctDecimals === 2 ? 68 : 58);
              const nameAvailW = Math.max(48, (showDelta ? deltaX - 42 : pctX - 58) - contentX);
              const maxNameChars = Math.max(6, Math.min(18, Math.floor(nameAvailW / 7.2)));

              return (
                <g key={`${keyPrefix}-${row.id}`}>
                  {idx < rows.length - 1 && (
                    <line
                      x1={box.x}
                      y1={ry + rowH}
                      x2={rightEdge}
                      y2={ry + rowH}
                      stroke={palette.border}
                      strokeWidth={0.5}
                      strokeOpacity={0.35}
                    />
                  )}

                  {/* Square Logo Badge (exact İkili Özet style) */}
                  <rect
                    x={logoX}
                    y={logoY}
                    width={logoBoxSize}
                    height={logoBoxSize}
                    fill={boxTheme.bg}
                    stroke={boxTheme.border}
                    strokeWidth={1}
                  />
                  {logoUri && (
                    <image
                      href={logoUri}
                      x={logoX + 2}
                      y={logoY + 2}
                      width={logoBoxSize - 4}
                      height={logoBoxSize - 4}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  )}

                  {/* Party Name */}
                  <text
                    x={contentX}
                    y={labelY}
                    fontSize={Math.max(10.5, Math.min(13.5, rowH * 0.34))}
                    fontWeight={row.isWinner ? 800 : 700}
                    fill={palette.ink}
                  >
                    {truncateText(row.shortName, maxNameChars)}
                  </text>

                  {/* Optional Share Delta */}
                  {showDelta && (
                    <text
                      x={deltaX}
                      y={labelY}
                      textAnchor="end"
                      fontSize={Math.max(9.5, Math.min(11, rowH * 0.27))}
                      fontWeight={700}
                      fill={
                        deltaVal > 0.05
                          ? palette.pos
                          : deltaVal < -0.05
                          ? palette.neg
                          : palette.muted
                      }
                    >
                      {formatSignedDelta(deltaVal, lang, 1)}
                    </text>
                  )}

                  {/* Bold Vote % */}
                  <text
                    x={pctX}
                    y={labelY}
                    textAnchor="end"
                    fontSize={Math.max(11, Math.min(14, rowH * 0.35))}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {formatPct(row.share, lang, pctDecimals)}
                  </text>

                  {/* Primary Stat (MV / İl) */}
                  {showStat && (
                    <text
                      x={rightEdge}
                      y={labelY}
                      textAnchor="end"
                      fontSize={Math.max(9.5, Math.min(11, rowH * 0.27))}
                      fontWeight={700}
                      fill={palette.muted}
                    >
                      {`${row.primaryStat ?? 0} ${cmp.primaryUnitLabel}`}
                      {isRightSide && deltaPrim !== 0 && (
                        <tspan
                          fill={deltaPrim > 0 ? palette.pos : palette.neg}
                          fontWeight={800}
                        >
                          {` ${deltaPrim > 0 ? `+${deltaPrim}` : deltaPrim}`}
                        </tspan>
                      )}
                    </text>
                  )}

                  {/* Proportional Vote Bar (shared scale across both columns) */}
                  <rect x={contentX} y={barY} width={contentW} height={barH} fill={palette.subtleBar} />
                  <rect x={contentX} y={barY} width={barFillW} height={barH} fill={row.color} />
                </g>
              );
            })}
          </g>
        );

        const isCmpIlceLayer = config.mapLayer === '973_ilce' && Boolean(ilcelerGeo);
        const rightMetaText =
          cmp.totalUnits > 0
            ? lang === 'tr'
              ? `El Değiştiren: ${cmp.flippedCount}/${cmp.totalUnits} ${cmp.flipUnitLabel}`
              : `Flips: ${cmp.flippedCount}/${cmp.totalUnits} ${cmp.flipUnitLabel}`
            : `${lang === 'tr' ? 'Katılım' : 'Turnout'}: ${formatPct(displayTurnout, lang, 1)}`;

        return (
          <g>
            {/* Band 2: Symmetrical Side-by-Side Maps (Left: Past · Right: Current) */}
            {config.showMap && (
              <g>
                {dsStackMaps ? (
                  <>
                    <line
                      x1={dsMapOuter.x}
                      y1={dsMapMidY}
                      x2={dsMapOuter.x + dsMapOuter.w}
                      y2={dsMapMidY}
                      stroke={palette.border}
                      strokeWidth={1}
                      strokeOpacity={0.45}
                    />
                    <text
                      x={dsMapOuter.x}
                      y={dsMapOuter.y + 13}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.leftLabel.toUpperCase()}
                    </text>
                    <text
                      x={dsMapOuter.x}
                      y={dsMapMidY + 15}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.rightLabel.toUpperCase()}
                    </text>
                  </>
                ) : (
                  <>
                    <line
                      x1={dsMapMidX}
                      y1={dsMapOuter.y + 4}
                      x2={dsMapMidX}
                      y2={dsMapOuter.y + dsMapOuter.h - 6}
                      stroke={palette.border}
                      strokeWidth={1}
                      strokeOpacity={0.45}
                    />
                    <text
                      x={dsMapOuter.x}
                      y={dsMapOuter.y + 14}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.leftLabel.toUpperCase()}
                    </text>
                    <text
                      x={dsMapOuter.x + dsMapOuter.w}
                      y={dsMapOuter.y + 14}
                      textAnchor="end"
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.rightLabel.toUpperCase()}
                    </text>
                  </>
                )}

                {primaryPane.paths.map((f) => (
                  <path
                    key={`cmp-l-${f.id}`}
                    d={f.d}
                    fill={f.fill}
                    fillRule="evenodd"
                    strokeLinejoin="round"
                    stroke={
                      f.isCutout
                        ? isDark
                          ? '#94A3B8'
                          : '#090A0F'
                        : isCmpIlceLayer
                        ? '#FFFFFF'
                        : palette.strokeMap
                    }
                    strokeWidth={isCmpIlceLayer && !f.isCutout ? 0.25 : 0.75}
                  />
                ))}
                {primaryPane.borders.map((d, idx) => (
                  <path
                    key={`cmp-lb-${idx}`}
                    d={d}
                    fill="none"
                    stroke="#090A0F"
                    strokeWidth={isCmpIlceLayer ? 0.8 : 0.95}
                    strokeLinejoin="round"
                    strokeOpacity={isCmpIlceLayer ? 0.65 : 0.7}
                  />
                ))}
                {renderSeatOverlay(primaryPane, 'cmp-l')}

                {secondaryPane && (
                  <g>
                    {secondaryPane.paths.map((f) => (
                      <path
                        key={`cmp-r-${f.id}`}
                        d={f.d}
                        fill={f.fill}
                        fillRule="evenodd"
                        strokeLinejoin="round"
                        stroke={
                          f.isCutout
                            ? isDark
                              ? '#94A3B8'
                              : '#090A0F'
                            : isCmpIlceLayer
                            ? '#FFFFFF'
                            : palette.strokeMap
                        }
                        strokeWidth={isCmpIlceLayer && !f.isCutout ? 0.25 : 0.75}
                      />
                    ))}
                    {secondaryPane.borders.map((d, idx) => (
                      <path
                        key={`cmp-rb-${idx}`}
                        d={d}
                        fill="none"
                        stroke="#090A0F"
                        strokeWidth={isCmpIlceLayer ? 0.8 : 0.95}
                        strokeLinejoin="round"
                        strokeOpacity={isCmpIlceLayer ? 0.65 : 0.7}
                      />
                    ))}
                    {renderSeatOverlay(secondaryPane, 'cmp-r')}
                  </g>
                )}
              </g>
            )}

            {/* Band 3: Exact İkili Özet 2-Column Open Editorial Data Panel */}
            {dsShowData && (
              <g>
                {config.showMap && (
                  <line
                    x1={padX}
                    y1={dsDataY - Math.round(dsGap / 2)}
                    x2={width - padX}
                    y2={dsDataY - Math.round(dsGap / 2)}
                    stroke={palette.strongBorder}
                    strokeWidth={1.5}
                    strokeOpacity={0.85}
                  />
                )}
                <line
                  x1={padX + dsColW + Math.round(dsDataGap / 2)}
                  y1={dsDataY + 2}
                  x2={padX + dsColW + Math.round(dsDataGap / 2)}
                  y2={dsDataY + dsDataH - 4}
                  stroke={palette.border}
                  strokeWidth={1}
                  strokeOpacity={0.45}
                />

                {renderSideColumn(
                  dsVotesBox,
                  cmp.leftLabel,
                  `${lang === 'tr' ? 'Katılım' : 'Turnout'}: ${formatPct(cmp.leftTurnoutPct, lang, 1)}`,
                  cmp.leftRows,
                  false,
                  'cmp-left-col'
                )}
                {renderSideColumn(
                  dsSeatsBox,
                  cmp.rightLabel,
                  rightMetaText,
                  cmp.rightRows,
                  true,
                  'cmp-right-col'
                )}
              </g>
            )}
          </g>
        );
      })()}

      {/* Footer Note & Branding Watermark / Custom Logo */}
      {trimmedFooterNote && (
        <text
          x={padX}
          y={footerTop + 15}
          fontSize={11.5}
          fontWeight={500}
          fill={palette.muted}
        >
          {truncateText(trimmedFooterNote, isVertical ? 58 : 96)}
        </text>
      )}
      {config.customLogoDataUri ? (
        <image
          href={config.customLogoDataUri}
          x={width - padX - 110}
          y={footerTop}
          width={110}
          height={22}
          preserveAspectRatio="xMaxYMid meet"
        />
      ) : (
        config.showWatermark &&
        (kalkulusLogoUri ? (
          <g>
            <text
              x={width - padX - 104}
              y={footerTop + 15.5}
              textAnchor="end"
              fontSize={11}
              fontWeight={700}
              letterSpacing={0.2}
              fill={palette.muted}
            >
              kalkulus.org
            </text>
            <image
              href={kalkulusLogoUri}
              x={width - padX - 96}
              y={footerTop + 1}
              width={96}
              height={20.5}
              preserveAspectRatio="xMaxYMid meet"
            />
          </g>
        ) : (
          <text
            x={width - padX}
            y={footerTop + 16}
            textAnchor="end"
            fontSize={12}
            fontWeight={800}
            letterSpacing={1.1}
            fill={palette.ink}
          >
            KALKÜLÜS · kalkulus.org
          </text>
        ))
      )}
    </svg>
  );
};
