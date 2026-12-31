import React, { useMemo } from 'react';
import { GeoCollection } from '../../data/geoCache';
import type { CustomSelection } from '../../store/storeTypes';
import { getKalkulusLogoDataUri } from '../../data/partyLogoCache';
import { Language } from '../../types/election';
import { formatInt, formatPct } from '../../utils/format';
import { computeHemicycleSeats, getHemicycleLayoutPreset } from '../../utils/hemicycleGeometry';
import { buildOrderedSeatColors } from '../../utils/seatCirclesGeometry';
import {
  InfographicConfig,
  InfographicDataModel,
} from './infographicTypes';
import {
  ASPECT_DIMENSIONS,
  CanvasRenderContext,
  resolveCanvasPalette,
  truncateText,
} from './canvas/canvasUtils';
import { computeCanvasPanes } from './canvas/computeCanvasPanes';
import { TopCardsBand } from './canvas/TopCardsBand';
import { ChoroplethMapBlock } from './canvas/ChoroplethMapBlock';
import { RightVisualSummaryBlock } from './canvas/RightVisualSummaryBlock';
import { ResultsTableBand } from './canvas/ResultsTableBand';
import { DualSummaryTemplate } from './canvas/DualSummaryTemplate';
import { ComparisonTemplate } from './canvas/ComparisonTemplate';

export { ASPECT_DIMENSIONS };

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

  const palette = resolveCanvasPalette(config);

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

  const { primaryPane, secondaryPane } = useMemo(
    () =>
      computeCanvasPanes({
        config,
        data,
        provincesGeo,
        districts87Geo,
        ilcelerGeo,
        comparisonProvincesGeo,
        comparisonDistricts87Geo,
        comparisonIlcelerGeo,
        worldGeo,
        customSelection,
        isDark,
        isSpotlight,
        isDualMap,
        isDualSummary,
        isComparison,
        mapInnerBox,
        dualTopBox,
        dualBottomBox,
        dsLeftMapInner,
        dsRightMapInner,
      }),
    [
      config.showMap,
      config.mapLayer,
      config.spotlightProvinceId,
      config.selectionScope,
      config.selectionMapFraming,
      config.showSeatCircles,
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
    ]
  );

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
    const preset = getHemicycleLayoutPreset(
      totalHemicycleSeats,
      cx,
      cy,
      Math.max(36, rMin),
      Math.max(82, rMax)
    );
    return computeHemicycleSeats(groups, {
      ...preset,
      totalSeats: totalHemicycleSeats,
    });
  }, [config.showVisualSummary, data.mode, displayRows, displayTotalSeats, isSpotlight, visualBox]);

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
  }, [
    isSpotlight,
    data.mode,
    data.provinceSeatMap,
    data.partyColorMap,
    config.spotlightProvinceId,
    config.showVisualSummary,
    visualBox,
  ]);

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
  const isPresCombinedTable = data.mode === 'presidential' && data.presRoundMode === 'combined';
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

  const ctx: CanvasRenderContext = {
    config,
    data,
    lang,
    width,
    height,
    isDark,
    isVertical,
    isSpotlight,
    isTopCards,
    isDualSummary,
    isComparison,
    isDualMap,
    pctDecimals,
    accentColor,
    palette,
    displayRows,
    displayTurnout,
    displayValidVotes,
    displayTotalSeats,
    padX,
    bodyTop,
    bodyBottom,
    bodyH,
    presTopCards,
    topCardsBox,
    mapBox,
    mapInnerBox,
    dualTopBox,
    dualBottomBox,
    visualBox,
    tableBox,
    dsMapOuter,
    dsMapMidX,
    dsMapMidY,
    dsLeftMapInner,
    dsRightMapInner,
    dsVotesBox,
    dsSeatsBox,
    dsShowData,
    dsStackMaps,
    dsDataY,
    dsDataH,
    dsGap,
    dsDataGap,
    dsColW,
    hasIlcelerGeo: Boolean(ilcelerGeo),
    primaryPane,
    secondaryPane,
    hemicycleDots,
    spotlightSeatCircleDots,
    effectiveShowDelta,
    isPresCombinedTable,
    showPct,
    showStat,
    showVotes,
    primaryStatLabel,
    maxVisibleRows,
    colDeltaX,
    colStatX,
    colR2PctX,
    colR1PctX,
    colVotesX,
    colPctX,
    barWMax,
    barStartX,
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
            return (
              <rect
                key={`strip-${row.id}`}
                x={x}
                y={0}
                width={segW + 0.5}
                height={7}
                fill={row.color}
              />
            );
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
                    : `${lang === 'tr' ? 'Katılım' : 'Turnout'} ${formatPct(
                        displayTurnout,
                        lang,
                        pctDecimals
                      )}`}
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

      {/* Template Sub-Renderers */}
      <TopCardsBand ctx={ctx} />
      <ChoroplethMapBlock ctx={ctx} />
      <RightVisualSummaryBlock ctx={ctx} />
      <ResultsTableBand ctx={ctx} />
      <DualSummaryTemplate ctx={ctx} />
      <ComparisonTemplate ctx={ctx} />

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
