import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { ArrowLeft, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { isArchiveIlceDrilldownEnabled } from '../../data/archiveRegistry';
import type { GeoCollection } from '../../data/geoCache';
import type {
  ArchiveElectionId,
  ElectionMode,
  Language,
  MapLayerMode,
} from '../../types/election';
import { interpolateHex } from '../../utils/color';
import type {
  ElectionNightAgency,
  ElectionNightClockInfo,
  ElectionNightIlceLeader,
  ElectionNightProvinceLeader,
  ElectionNightSnapshot,
  RaceCallStatus,
  ReportingOrderProfile,
} from '../../utils/electionNightEngine';
import { formatPct } from '../../utils/format';
import { computeMapSeatLayouts, type SeatLayoutUnitInput } from '../../utils/seatCirclesGeometry';
import { type HoverTelemetryData, MapHoverCard } from '../MapHoverCard';
import { useMapGeoLayers } from '../map/useMapGeoLayers';
import { useMapPanZoom } from '../map/useMapPanZoom';
import { useElectionStore } from '../../store/useElectionStore';
import { useShallow } from 'zustand/react/shallow';
import { getCachedBaseline, getCachedLocalBaseline } from '../../data/baselineCache';
import { applyCustomMapToBaseline, hasCustomMapChanges } from '../../utils/customProvinces';

interface NightMapPanelProps {
  lang: Language;
  activeArchiveId: ArchiveElectionId | null;
  electionMode: ElectionMode;
  clockInfo: ElectionNightClockInfo;
  isBanActive: boolean;
  onSkipBan: () => void;
  snapshot: ElectionNightSnapshot;
  recentFlippedIds: Set<string>;
  pinnedIlId: string | null;
  onSelectPinnedIl: (ilId: string | null, ilceId?: string | null) => void;
  provNameById: Record<string, string>;
  districtNameById: Record<string, string>;
  agency?: ElectionNightAgency;
  orderProfile?: ReportingOrderProfile;
  provinceSwingById?: Record<
    string,
    { deltaPp: number; gainerColor: string; gainerShort: string; direction: 'left' | 'right' }
  >;
}

type NightLayerMode = Exclude<MapLayerMode, 'abroad_world'>;
type NightOverlayMode = 'winner' | 'votes_left' | 'swing';

function getCallLabel(status: RaceCallStatus, lang: Language): string {
  if (status === 'called') return lang === 'tr' ? 'Kesinleşti' : 'Called';
  if (status === 'too_close') return lang === 'tr' ? 'Kritik' : 'Too close';
  if (status === 'leaning') return lang === 'tr' ? 'Önde' : 'Leading';
  return lang === 'tr' ? 'Bekleniyor' : 'Pending';
}

export const NightMapPanel: React.FC<NightMapPanelProps> = ({
  lang,
  activeArchiveId,
  electionMode,
  clockInfo,
  isBanActive,
  onSkipBan,
  snapshot,
  recentFlippedIds,
  pinnedIlId,
  onSelectPinnedIl,
  provNameById,
  districtNameById,
  agency = 'aa',
  orderProfile = 'rural_first',
  provinceSwingById,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [layer, setLayer] = useState<NightLayerMode>('81_il');
  const [overlayMode, setOverlayMode] = useState<NightOverlayMode>('winner');
  const [showSeatCircles, setShowSeatCircles] = useState<boolean>(true);
  const [zoomedProvinceId, setZoomedProvinceId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const allowIlce = isArchiveIlceDrilldownEnabled(activeArchiveId);
  const effectiveLayer: NightLayerMode =
    layer === '87_district' && electionMode !== 'parliamentary'
      ? '81_il'
      : layer === '973_ilce' && !allowIlce
      ? '81_il'
      : layer;

  useEffect(() => {
    setZoomedProvinceId(null);
  }, [activeArchiveId, allowIlce]);

  const { zoom, pan, isDragging, zoomIn, zoomOut, resetView, pointerHandlers } = useMapPanZoom({
    zoomedProvinceId,
    mapLayer: effectiveLayer,
    electionMode,
    onReset: () => {
      setHoveredId(null);
      setCursorPos(null);
    },
    onLeave: () => {
      setHoveredId(null);
      setCursorPos(null);
    },
  });

  const {
    baselineId,
    localBaselineId,
    customBaseline,
    customProvinces,
    ilceReassignments,
    customDistrictSplits,
    autoSplitLargeProvinces,
  } = useElectionStore(
    useShallow((s) => ({
      baselineId: s.baselineId,
      localBaselineId: s.localBaselineId,
      customBaseline: s.customBaseline,
      customProvinces: s.customProvinces,
      ilceReassignments: s.ilceReassignments,
      customDistrictSplits: s.customDistrictSplits,
      autoSplitLargeProvinces: s.autoSplitLargeProvinces,
    }))
  );
  const customMapConfig = useMemo(
    () => ({
      customProvinces,
      ilceReassignments,
      customDistrictSplits,
      autoSplitLargeProvinces,
    }),
    [customProvinces, ilceReassignments, customDistrictSplits, autoSplitLargeProvinces]
  );
  const resolvedCustomBaseline = useMemo(() => {
    if (!hasCustomMapChanges(customMapConfig)) return null;
    const raw =
      activeArchiveId && customBaseline
        ? customBaseline
        : electionMode === 'local'
        ? getCachedLocalBaseline(localBaselineId)
        : getCachedBaseline(baselineId, customBaseline);
    return applyCustomMapToBaseline(raw, customMapConfig);
  }, [activeArchiveId, electionMode, baselineId, localBaselineId, customBaseline, customMapConfig]);
  const { activeProvincesGeo, activeDistricts87Geo, activeIlcelerGeo, isMapReady } =
    useMapGeoLayers({
      activeArchiveId,
      electionMode,
      mapLayer: effectiveLayer,
      zoomedProvinceId,
      isWorldView: false,
      customProvinces,
      customMapConfig,
      resolvedCustomBaseline,
    });

  // When zoomed into a province, filter activeIlcelerGeo down to that province's ilçeler
  const isZoomedProvince = Boolean(zoomedProvinceId && allowIlce);
  const isIlceView = effectiveLayer === '973_ilce' || isZoomedProvince;

  const activeGeo: GeoCollection | null = useMemo(() => {
    if (isZoomedProvince && zoomedProvinceId) {
      if (!activeIlcelerGeo) return null;
      const filtered = activeIlcelerGeo.features.filter((f) => {
        const pIl = (f.properties as { ilId?: string }).ilId;
        return pIl === zoomedProvinceId || f.properties.id.startsWith(`${zoomedProvinceId}-`);
      });
      if (filtered.length === 0) return null;
      return { ...activeIlcelerGeo, features: filtered };
    }
    if (effectiveLayer === '973_ilce') return activeIlcelerGeo;
    if (effectiveLayer === '87_district') return activeDistricts87Geo || activeProvincesGeo;
    return activeProvincesGeo;
  }, [
    isZoomedProvince,
    zoomedProvinceId,
    activeIlcelerGeo,
    effectiveLayer,
    activeDistricts87Geo,
    activeProvincesGeo,
  ]);

  const { projectionFn, pathGenerator } = useMemo(() => {
    if (!activeGeo) return { projectionFn: null, pathGenerator: null };
    const proj = geoMercator();
    const extent: [[number, number], [number, number]] = isZoomedProvince
      ? [
          [32, 22],
          [948, 434],
        ]
      : [
          [18, 12],
          [962, 444],
        ];
    proj.fitExtent(extent, activeGeo as never);
    return {
      projectionFn: proj,
      pathGenerator: geoPath().projection(proj),
    };
  }, [activeGeo, isZoomedProvince]);

  const partyColorMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const r of snapshot.rows) m[r.id] = r.color;
    return m;
  }, [snapshot.rows]);

  const renderedFeatures = useMemo(() => {
    if (!activeGeo || !pathGenerator) return [];
    return activeGeo.features.map((feat) => {
      const id = feat.properties.id;
      const propIlId = (feat.properties as { ilId?: string }).ilId;
      const ilId = propIlId || (id.includes('-') ? id.split('-')[0] : id);
      const centroid = pathGenerator.centroid(feat as never);
      return {
        id,
        ilId,
        feat,
        d: pathGenerator(feat as never) || '',
        cx: Number.isFinite(centroid[0]) ? centroid[0] : 0,
        cy: Number.isFinite(centroid[1]) ? centroid[1] : 0,
      };
    });
  }, [activeGeo, pathGenerator]);

  const maxRemainingVotes = useMemo(() => {
    let maxV = 1;
    const map =
      effectiveLayer === '87_district' ? snapshot.districtLeaders : snapshot.provinceLeaders;
    for (const info of Object.values(map)) {
      if (info.remainingVotes > maxV) maxV = info.remainingVotes;
    }
    return maxV;
  }, [effectiveLayer, snapshot.districtLeaders, snapshot.provinceLeaders]);

  const topRemainingProvinces = useMemo(() => {
    return Object.entries(snapshot.provinceLeaders)
      .filter(([, info]) => info.remainingVotes > 0)
      .sort((a, b) => b[1].remainingVotes - a[1].remainingVotes)
      .slice(0, 3)
      .map(([id]) => provNameById[id] || id);
  }, [snapshot.provinceLeaders, provNameById]);

  const showMpsOverlay =
    electionMode === 'parliamentary' &&
    !isIlceView &&
    showSeatCircles &&
    !isBanActive &&
    overlayMode === 'winner';

  // Compact signature so Polylabel + AABB repulsion only re-runs when a seat actually changes
  const seatSignature = useMemo(() => {
    if (!showMpsOverlay || renderedFeatures.length === 0) return '';
    const isDist = effectiveLayer === '87_district';
    const parts: string[] = [];
    for (const item of renderedFeatures) {
      const info = isDist
        ? snapshot.districtLeaders[item.id]
        : snapshot.provinceLeaders[item.id];
      if (!info?.partySeats) continue;
      const entries = Object.entries(info.partySeats)
        .filter(([, s]) => s > 0)
        .sort((a, b) => a[0].localeCompare(b[0]));
      if (entries.length === 0) continue;
      parts.push(`${item.id}:${entries.map(([p, s]) => `${p}=${s}`).join(',')}`);
    }
    return parts.join('|');
  }, [
    showMpsOverlay,
    renderedFeatures,
    effectiveLayer,
    snapshot.districtLeaders,
    snapshot.provinceLeaders,
  ]);

  const seatLayout = useMemo(() => {
    if (!showMpsOverlay || !seatSignature || !projectionFn || renderedFeatures.length === 0) {
      return null;
    }
    const isDist = effectiveLayer === '87_district';
    const units: SeatLayoutUnitInput[] = [];
    for (const item of renderedFeatures) {
      const info = isDist
        ? snapshot.districtLeaders[item.id]
        : snapshot.provinceLeaders[item.id];
      if (!info || !info.partySeats) continue;
      const seatTotal = Object.values(info.partySeats).reduce((a, b) => a + b, 0);
      if (seatTotal <= 0) continue;
      const partyVotes: Record<string, number> = {};
      for (const e of info.topEntries) partyVotes[e.id] = e.votes;
      units.push({
        id: item.id,
        ilId: item.ilId,
        feature: item.feat,
        partySeats: info.partySeats,
        partyVotes,
      });
    }
    if (units.length === 0) return null;
    return computeMapSeatLayouts({
      units,
      projection: (pt) => projectionFn(pt),
      viewportBox: { x: 18, y: 12, w: 944, h: 432 },
      partyColorMap,
      isDistrictLayer: isDist,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMpsOverlay, seatSignature, renderedFeatures, projectionFn, effectiveLayer, partyColorMap]);

  const callStats = useMemo(() => {
    const vals = Object.values(snapshot.provinceLeaders);
    const total = vals.length || 81;
    let called = 0;
    let close = 0;
    if (!isBanActive) {
      for (const v of vals) {
        if (v.callStatus === 'called') called += 1;
        else if (v.callStatus === 'too_close') close += 1;
      }
    }
    return { called, close, total };
  }, [snapshot.provinceLeaders, isBanActive]);

  const hoveredProvOrDist: ElectionNightProvinceLeader | null =
    hoveredId && !isIlceView
      ? effectiveLayer === '87_district'
        ? snapshot.districtLeaders[hoveredId] || snapshot.provinceLeaders[hoveredId.split('-')[0]] || null
        : snapshot.provinceLeaders[hoveredId] || null
      : null;

  const hoveredIlce: ElectionNightIlceLeader | null =
    hoveredId && isIlceView ? snapshot.ilceLeaders[hoveredId] || null : null;

  const hoveredName = hoveredId
    ? isIlceView
      ? hoveredIlce?.name || hoveredId
      : effectiveLayer === '87_district'
      ? districtNameById[hoveredId] || provNameById[hoveredId.split('-')[0]] || hoveredId
      : provNameById[hoveredId] || hoveredId
    : '';

  const hoveredParentName = hoveredIlce ? provNameById[hoveredIlce.ilId] || hoveredIlce.ilId : '';

  const hoverTelemetry: HoverTelemetryData | null = useMemo(() => {
    if (isBanActive || isDragging || !hoveredId) return null;
    const countedLabel = lang === 'tr' ? 'Açılan' : 'Counted';

    if (hoveredProvOrDist && hoveredProvOrDist.topEntries.length > 0) {
      const top = hoveredProvOrDist.topEntries[0];
      const runner = hoveredProvOrDist.topEntries[1];
      return {
        id: hoveredId,
        mode: electionMode,
        title: hoveredName,
        subtitle:
          electionMode === 'parliamentary' && (hoveredProvOrDist.mpCount ?? 0) > 0
            ? `${hoveredProvOrDist.mpCount} MV · ${getCallLabel(hoveredProvOrDist.callStatus, lang)}`
            : getCallLabel(hoveredProvOrDist.callStatus, lang),
        unitBadge: effectiveLayer === '87_district' ? 'Bölge' : 'İl',
        turnout: hoveredProvOrDist.openedPct,
        turnoutLabel: countedLabel,
        validVotes: hoveredProvOrDist.countedVotes,
        isLocked: false,
        leader: top ? { shortName: top.shortName, color: top.color, share: top.share } : undefined,
        runnerUp: runner
          ? { shortName: runner.shortName, color: runner.color, share: runner.share }
          : undefined,
        marginPct: hoveredProvOrDist.marginPct,
        marginVotes: hoveredProvOrDist.marginVotes,
        mpCount: electionMode === 'parliamentary' ? hoveredProvOrDist.mpCount : undefined,
        topEntries: hoveredProvOrDist.topEntries.map((t) => ({
          id: t.id,
          shortName: t.shortName,
          color: t.color,
          share: t.share,
          votes: t.votes,
          seats:
            electionMode === 'parliamentary'
              ? hoveredProvOrDist.partySeats?.[t.id] ?? 0
              : undefined,
        })),
      };
    }

    if (hoveredIlce && hoveredIlce.topEntries.length > 0) {
      const top = hoveredIlce.topEntries[0];
      const runner = hoveredIlce.topEntries[1];
      return {
        id: hoveredId,
        mode: electionMode,
        title: hoveredIlce.name,
        subtitle: hoveredParentName,
        unitBadge: 'İlçe',
        turnout: hoveredIlce.openedPct,
        turnoutLabel: countedLabel,
        validVotes: hoveredIlce.countedVotes,
        isLocked: false,
        leader: top ? { shortName: top.shortName, color: top.color, share: top.share } : undefined,
        runnerUp: runner
          ? { shortName: runner.shortName, color: runner.color, share: runner.share }
          : undefined,
        marginPct: hoveredIlce.marginPct,
        marginVotes: runner ? Math.max(0, top.votes - runner.votes) : top.votes,
        topEntries: hoveredIlce.topEntries.map((t) => ({
          id: t.id,
          shortName: t.shortName,
          color: t.color,
          share: t.share,
          votes: t.votes,
        })),
      };
    }

    return null;
  }, [
    isBanActive,
    isDragging,
    hoveredId,
    hoveredProvOrDist,
    hoveredIlce,
    hoveredName,
    hoveredParentName,
    electionMode,
    effectiveLayer,
    lang,
  ]);

  const handleFeatureMouseMove = (id: string, e: React.MouseEvent<SVGPathElement>) => {
    if (isDragging) return;
    setHoveredId(id);
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    setContainerSize({ width: rect.width, height: rect.height });
  };

  const invZoomStroke = 1 / Math.sqrt(Math.max(1, zoom));

  return (
    <div className="studio-panel overflow-hidden relative">
      {/* Studio Map Header */}
      <div className="px-5 py-3 border-b-[1.5px] border-[#090A0F] flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3 min-w-0">
          {isZoomedProvince && zoomedProvinceId && (
            <button
              type="button"
              onClick={() => setZoomedProvinceId(null)}
              className="studio-btn px-2.5 py-1 text-micro font-mono font-bold shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'Türkiye' : 'Turkey'}</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="eyebrow">
              {isZoomedProvince
                ? lang === 'tr'
                  ? 'İlçe Görünümü'
                  : 'District View'
                : lang === 'tr'
                ? 'Canlı Harita'
                : 'Live Map'}
            </div>
            <h2 className="text-heading font-bold text-[#090A0F] truncate">
              {isZoomedProvince && zoomedProvinceId
                ? `${zoomedProvinceId} · ${provNameById[zoomedProvinceId] || zoomedProvinceId}`
                : lang === 'tr'
                ? 'Türkiye Seçim Gecesi'
                : 'Turkey Election Night'}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isBanActive && (
            <div className="text-micro font-mono text-slate-500 tabular-nums">
              {callStats.called}/{callStats.total}{' '}
              {lang === 'tr' ? 'kesinleşti' : 'called'}
              {callStats.close > 0 && (
                <>
                  {' '}
                  · {callStats.close} {lang === 'tr' ? 'kritik' : 'close'}
                </>
              )}
            </div>
          )}

          {electionMode === 'parliamentary' && !isIlceView && (
            <button
              type="button"
              onClick={() => setShowSeatCircles((v) => !v)}
              className={`px-2.5 py-1 border-[1.5px] border-[#090A0F] text-micro font-mono font-bold transition-colors ${
                showSeatCircles
                  ? 'bg-[#090A0F] text-white'
                  : 'bg-white text-[#090A0F] hover:bg-slate-100'
              }`}
              title={
                lang === 'tr' ? 'Milletvekili dairelerini göster/gizle' : 'Toggle MP seat circles'
              }
            >
              {lang === 'tr' ? 'MV' : 'MPs'}
            </button>
          )}

          {/* Overlay Toggle: Kazanan | Kalan Oy | 2023 Kayma */}
          {!isIlceView && (
            <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-micro font-mono font-bold">
              <button
                type="button"
                onClick={() => setOverlayMode('winner')}
                className={`px-2 py-1 transition-colors ${
                  overlayMode === 'winner'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lang === 'tr' ? 'Kazanan' : 'Winner'}
              </button>
              <button
                type="button"
                onClick={() => setOverlayMode('votes_left')}
                className={`px-2 py-1 border-l border-[#090A0F] transition-colors ${
                  overlayMode === 'votes_left'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lang === 'tr' ? 'Kalan Oy' : 'Votes Left'}
              </button>
              {provinceSwingById && (
                <button
                  type="button"
                  onClick={() => setOverlayMode('swing')}
                  className={`px-2 py-1 border-l border-[#090A0F] transition-colors ${
                    overlayMode === 'swing'
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? '2023 Kayma' : 'Swing'}
                </button>
              )}
            </div>
          )}

          {/* 3-Way Layer Toggle: İl | Bölge | İlçe */}
          <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-micro font-mono font-bold">
            <button
              type="button"
              onClick={() => {
                setZoomedProvinceId(null);
                setHoveredId(null);
                setLayer('81_il');
              }}
              className={`px-2.5 py-1 transition-colors ${
                !isZoomedProvince && effectiveLayer === '81_il'
                  ? 'bg-[#090A0F] text-white'
                  : 'text-[#090A0F] hover:bg-slate-100'
              }`}
            >
              {lang === 'tr' ? 'İl' : 'Prov.'}
            </button>
            {electionMode === 'parliamentary' && (
              <button
                type="button"
                onClick={() => {
                  setZoomedProvinceId(null);
                  setHoveredId(null);
                  setLayer('87_district');
                }}
                className={`px-2.5 py-1 border-l border-[#090A0F] transition-colors ${
                  !isZoomedProvince && effectiveLayer === '87_district'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lang === 'tr' ? 'Bölge' : 'Dist.'}
              </button>
            )}
            {allowIlce && (
              <button
                type="button"
                onClick={() => {
                  setZoomedProvinceId(null);
                  setHoveredId(null);
                  setLayer('973_ilce');
                }}
                className={`px-2.5 py-1 border-l border-[#090A0F] transition-colors ${
                  !isZoomedProvince && effectiveLayer === '973_ilce'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lang === 'tr' ? 'İlçe' : 'İlçe'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Pan/Zoom SVG Map Canvas */}
      <div
        ref={containerRef}
        className={`studio-map-grid p-3 relative overflow-hidden select-none touch-none ${
          isDragging ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : ''
        }`}
        {...pointerHandlers}
      >
        {!isMapReady || !activeGeo || !pathGenerator ? (
          <div className="h-[380px] flex items-center justify-center text-body text-slate-500">
            {lang === 'tr' ? 'Harita yükleniyor...' : 'Loading map...'}
          </div>
        ) : (
          <svg viewBox="0 0 980 456" className="w-full h-auto block">
            <g
              transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
              style={{ transformOrigin: 'center' }}
            >
              {renderedFeatures.map(({ id, ilId, d }) => {
                const ilceInfo = isIlceView ? snapshot.ilceLeaders[id] : undefined;
                const areaInfo = !isIlceView
                  ? effectiveLayer === '87_district'
                    ? snapshot.districtLeaders[id] || snapshot.provinceLeaders[ilId]
                    : snapshot.provinceLeaders[ilId]
                  : undefined;

                const info = isIlceView ? ilceInfo : areaInfo;
                const isFlipped = !isIlceView && recentFlippedIds.has(ilId);
                const isPinned = pinnedIlId === ilId;
                const isHovered = hoveredId === id;
                const isTooClose = !isIlceView && areaInfo?.callStatus === 'too_close';

                let fill = '#E2E8F0';
                if (!isBanActive && info && info.openedPct >= 2) {
                  if (overlayMode === 'votes_left' && !isIlceView) {
                    fill = interpolateHex('#F1F5F9', info.color, 0.24);
                  } else if (overlayMode === 'swing' && !isIlceView) {
                    fill = '#ECEFF3';
                  } else if (!isIlceView && areaInfo) {
                    // Distinct Called (solid saturated) vs Leading/Too Close (lighter tinted)
                    const isCalled = areaInfo.callStatus === 'called';
                    const marginBoost = Math.min(0.14, areaInfo.marginPct / 160);
                    const tint = isCalled
                      ? Math.min(0.96, 0.84 + marginBoost)
                      : Math.min(0.56, 0.36 + (areaInfo.openedPct / 100) * 0.14 + marginBoost * 0.4);
                    fill = interpolateHex('#F1F5F9', info.color, tint * (showMpsOverlay ? 0.9 : 1));
                  } else {
                    const marginIntensity = Math.min(
                      0.96,
                      Math.max(0.46, 0.46 + info.marginPct / 38)
                    );
                    const openFactor = 0.52 + (info.openedPct / 100) * 0.48;
                    const tint = marginIntensity * openFactor;
                    fill = interpolateHex('#F1F5F9', info.color, tint);
                  }
                }

                const baseStroke = isIlceView
                  ? isHovered
                    ? 1.4
                    : isZoomedProvince
                    ? 0.75
                    : isPinned
                    ? 0.7
                    : 0.3
                  : isPinned
                  ? 2.4
                  : isHovered
                  ? 2.0
                  : isFlipped
                  ? 1.8
                  : 0.65;

                return (
                  <path
                    key={id}
                    d={d}
                    fill={fill}
                    fillOpacity={1}
                    stroke="#090A0F"
                    strokeWidth={baseStroke * invZoomStroke}
                    strokeDasharray={
                      isTooClose && !isPinned && !isHovered && !isBanActive ? '3 2' : undefined
                    }
                    strokeLinejoin="round"
                    className="cursor-pointer transition-colors duration-150"
                    onMouseEnter={() => {
                      if (!isDragging) setHoveredId(id);
                    }}
                    onMouseMove={(e) => handleFeatureMouseMove(id, e)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => {
                      if (isDragging) return;
                      if (isIlceView) {
                        onSelectPinnedIl(ilId, id);
                      } else {
                        onSelectPinnedIl(pinnedIlId === ilId ? null : ilId, null);
                      }
                    }}
                    onDoubleClick={() => {
                      if (isDragging || isIlceView || !allowIlce) return;
                      setZoomedProvinceId(ilId);
                      onSelectPinnedIl(ilId, null);
                    }}
                  />
                );
              })}

              {/* Proportional Votes Left Bubbles (Kalan Oy) */}
              {overlayMode === 'votes_left' && !isBanActive && !isIlceView && (
                <g className="pointer-events-none">
                  {renderedFeatures.map(({ id, ilId, cx, cy }) => {
                    if (cx === 0 && cy === 0) return null;
                    const areaInfo =
                      effectiveLayer === '87_district'
                        ? snapshot.districtLeaders[id] || snapshot.provinceLeaders[ilId]
                        : snapshot.provinceLeaders[ilId];
                    if (!areaInfo || areaInfo.remainingVotes <= 0) return null;
                    const ratio = Math.sqrt(areaInfo.remainingVotes / maxRemainingVotes);
                    const r = Math.max(3.5, Math.min(28, 3.5 + ratio * 24.5));
                    return (
                      <circle
                        key={`rem-${id}`}
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={areaInfo.openedPct >= 2 ? areaInfo.color : '#64748B'}
                        fillOpacity={0.55}
                        stroke="#090A0F"
                        strokeWidth={1.1 * invZoomStroke}
                      />
                    );
                  })}
                </g>
              )}

              {/* NYT-style Diagonal Swing Arrows (2023 Kayma) */}
              {overlayMode === 'swing' &&
                !isBanActive &&
                !isIlceView &&
                provinceSwingById && (
                  <g className="pointer-events-none">
                    {renderedFeatures.map(({ id, ilId, cx, cy }) => {
                      if (cx === 0 && cy === 0) return null;
                      const areaInfo = snapshot.provinceLeaders[ilId];
                      const sw = provinceSwingById[ilId];
                      if (!areaInfo || areaInfo.openedPct < 25 || !sw || Math.abs(sw.deltaPp) < 1.0) {
                        return null;
                      }
                      const len = Math.min(26, 6 + Math.abs(sw.deltaPp) * 1.4);
                      const angleRad = sw.direction === 'left' ? (-135 * Math.PI) / 180 : (-45 * Math.PI) / 180;
                      const x2 = cx + Math.cos(angleRad) * len;
                      const y2 = cy + Math.sin(angleRad) * len;
                      const headLen = 5.5;
                      const p1x = x2 - headLen * Math.cos(angleRad - 0.55);
                      const p1y = y2 - headLen * Math.sin(angleRad - 0.55);
                      const p2x = x2 - headLen * Math.cos(angleRad + 0.55);
                      const p2y = y2 - headLen * Math.sin(angleRad + 0.55);
                      return (
                        <g key={`sw-${id}`}>
                          <line
                            x1={cx}
                            y1={cy}
                            x2={x2}
                            y2={y2}
                            stroke={sw.gainerColor}
                            strokeWidth={2.2 * invZoomStroke}
                            strokeLinecap="round"
                          />
                          <polygon
                            points={`${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`}
                            fill={sw.gainerColor}
                            stroke="#090A0F"
                            strokeWidth={0.4 * invZoomStroke}
                          />
                        </g>
                      );
                    })}
                  </g>
                )}

              {/* Live Parliamentary MP Seat Circles */}
              {seatLayout && (
                <g className="pointer-events-none">
                  {seatLayout.clusters.map((cluster) => (
                    <g key={`night-seats-${cluster.id}`}>
                      {cluster.leaderLine && (
                        <line
                          x1={cluster.leaderLine.x1}
                          y1={cluster.leaderLine.y1}
                          x2={cluster.leaderLine.x2}
                          y2={cluster.leaderLine.y2}
                          stroke="#090a0f"
                          strokeWidth={0.75}
                          strokeOpacity={0.55}
                        />
                      )}
                      {cluster.dots.map((dot, idx) => (
                        <circle
                          key={`${cluster.id}-s-${idx}`}
                          cx={dot.x}
                          cy={dot.y}
                          r={dot.r}
                          fill={dot.color}
                          stroke="#090a0f"
                          strokeWidth={0.6}
                        />
                      ))}
                    </g>
                  ))}

                  {seatLayout.istanbulPanel &&
                    (() => {
                      const p = seatLayout.istanbulPanel!;
                      return (
                        <g>
                          <line
                            x1={p.stem.x1}
                            y1={p.stem.y1}
                            x2={p.stem.x2}
                            y2={p.stem.y2}
                            stroke="#090A0F"
                            strokeWidth={0.9}
                            strokeOpacity={0.65}
                          />
                          <rect
                            x={p.x + 2}
                            y={p.y + 2}
                            width={p.w}
                            height={p.h}
                            fill="#090A0F"
                            fillOpacity={0.08}
                          />
                          <rect
                            x={p.x}
                            y={p.y}
                            width={p.w}
                            height={p.h}
                            fill="#FFFFFF"
                            stroke="#090A0F"
                            strokeWidth={1.3}
                          />
                          <rect x={p.x} y={p.y} width={p.w} height={p.headerH} fill="#090A0F" />
                          <text
                            x={p.x + 4.5}
                            y={p.y + p.headerH - 3.2}
                            fontSize={6.8}
                            fontWeight={700}
                            letterSpacing={0.35}
                            fill="#FFFFFF"
                          >
                            {lang === 'tr'
                              ? `İSTANBUL · ${p.districtCount} BÖLGE (${p.totalMps} MV)`
                              : `ISTANBUL · ${p.districtCount} DIST. (${p.totalMps} MPs)`}
                          </text>
                          {p.cells.map((cell) => (
                            <g key={`night-ist-cell-${cell.id}`}>
                              <rect
                                x={cell.x}
                                y={cell.y}
                                width={cell.w}
                                height={cell.h}
                                fill="#FFFFFF"
                                stroke="#E2E8F0"
                                strokeWidth={0.6}
                              />
                              <text
                                x={cell.x + 2.5}
                                y={cell.y + cell.h * 0.5 + 2.4}
                                fontSize={6.5}
                                fontWeight={700}
                                fill="#090A0F"
                              >
                                {cell.shortLabel}
                              </text>
                              {cell.dots.map((dot, dIdx) => (
                                <circle
                                  key={`night-ist-dot-${cell.id}-${dIdx}`}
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
                        </g>
                      );
                    })()}
                </g>
              )}
            </g>
          </svg>
        )}

        {/* Pan/Zoom Studio Buttons (Bottom-Right) */}
        {!isBanActive && (
          <div className="absolute right-3 bottom-3 z-10 flex flex-col border-[1.5px] border-[#090A0F] bg-white shadow-[2px_2px_0px_rgba(9,10,15,0.12)]">
            <button
              type="button"
              onClick={zoomIn}
              className="p-1.5 text-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors"
              title={lang === 'tr' ? 'Yakınlaştır' : 'Zoom in'}
              aria-label={lang === 'tr' ? 'Yakınlaştır' : 'Zoom in'}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={zoomOut}
              className="p-1.5 border-t border-[#090A0F] text-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors"
              title={lang === 'tr' ? 'Uzaklaştır' : 'Zoom out'}
              aria-label={lang === 'tr' ? 'Uzaklaştır' : 'Zoom out'}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            {(zoom > 1 || pan.x !== 0 || pan.y !== 0) && (
              <button
                type="button"
                onClick={resetView}
                className="p-1.5 border-t border-[#090A0F] text-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors"
                title={lang === 'tr' ? 'Görünümü sıfırla' : 'Reset view'}
                aria-label={lang === 'tr' ? 'Görünümü sıfırla' : 'Reset view'}
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Cursor-Following Live Hover Card (reused from Studio MapPanel) */}
        {hoverTelemetry && (
          <MapHoverCard
            data={hoverTelemetry}
            lang={lang}
            cursorPos={cursorPos}
            containerSize={containerSize}
            dockedCorner={false}
          />
        )}

        {/* Calm Editorial YSK Broadcast Ban Veil */}
        {isBanActive && (
          <div className="absolute inset-0 bg-white/80 dark:bg-[#090A0F]/85 backdrop-blur-[2px] flex items-center justify-center p-6">
            <div className="studio-panel p-6 max-w-sm text-center space-y-3">
              <div className="eyebrow">
                {lang === 'tr' ? 'YSK Yayın Yasağı' : 'YSK Broadcast Ban'}
              </div>
              <div className="font-mono font-bold text-4xl tabular-nums text-[#090A0F]">
                {clockInfo.clock}
              </div>
              <p className="text-body text-slate-600">
                {lang === 'tr'
                  ? "Oy verme işlemi 17:00'de tamamlandı. İlk sonuçlar 18:30 itibarıyla yayınlanacak."
                  : 'Voting concluded at 17:00. Initial results will be released at 18:30.'}
              </p>
              <button
                type="button"
                onClick={onSkipBan}
                className="studio-btn studio-btn-primary px-4 py-2 text-micro font-semibold mx-auto"
              >
                {lang === 'tr' ? 'Yasağı Atla · 18:30' : 'Skip Ban · 18:30'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Fixed-Height Zero-Shift Footer Strip */}
      <div className="h-11 px-5 border-t-[1.5px] border-[#090A0F] bg-white flex items-center justify-between gap-4 text-micro overflow-hidden">
        {!isBanActive && hoveredId && hoveredProvOrDist ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <strong className="font-bold text-[#090A0F] truncate">{hoveredName}</strong>
              {electionMode === 'parliamentary' && (hoveredProvOrDist.mpCount ?? 0) > 0 && (
                <span className="font-mono font-semibold text-slate-500 shrink-0">
                  {hoveredProvOrDist.mpCount} MV
                </span>
              )}
              <span className="text-slate-300 shrink-0">·</span>
              <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                {formatPct(hoveredProvOrDist.openedPct, lang, 1)}
              </span>
              <span className="hidden xl:inline text-slate-300 shrink-0">·</span>
              <span className="hidden xl:inline font-mono text-slate-500 shrink-0">
                {getCallLabel(hoveredProvOrDist.callStatus, lang)}
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono shrink-0">
              {hoveredProvOrDist.topEntries.slice(0, 3).map((t) => {
                const seats =
                  electionMode === 'parliamentary'
                    ? hoveredProvOrDist.partySeats?.[t.id] ?? 0
                    : 0;
                return (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1.5 font-bold text-[#090A0F]"
                  >
                    <span
                      className="w-2 h-2 inline-block shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <span>{t.shortName}</span>
                    <span className="font-normal tabular-nums">
                      {formatPct(t.share, lang, 1)}
                      {electionMode === 'parliamentary' && seats > 0 && (
                        <span className="ml-1 text-slate-500">({seats})</span>
                      )}
                    </span>
                  </span>
                );
              })}
            </div>
          </>
        ) : !isBanActive && hoveredId && hoveredIlce ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <strong className="font-bold text-[#090A0F] truncate">{hoveredName}</strong>
              <span className="text-slate-500 truncate">({hoveredParentName})</span>
              <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                {formatPct(hoveredIlce.openedPct, lang, 1)}
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono shrink-0">
              {hoveredIlce.topEntries.slice(0, 3).map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 font-bold text-[#090A0F]"
                >
                  <span
                    className="w-2 h-2 inline-block shrink-0"
                    style={{ backgroundColor: t.color }}
                  />
                  <span>{t.shortName}</span>
                  <span className="font-normal tabular-nums">{formatPct(t.share, lang, 1)}</span>
                </span>
              ))}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between w-full text-slate-500">
            <span>
              {isBanActive
                ? lang === 'tr'
                  ? 'Yayın yasağı kalktığında il sonuçları haritaya işlenir.'
                  : 'Results will populate the map once the broadcast ban lifts.'
                : isZoomedProvince
                ? lang === 'tr'
                  ? 'İlçe grafiği için bir ilçeye tıklayın veya sürükleyerek gezinin.'
                  : 'Click an ilçe to chart its timeline, or drag to pan.'
                : lang === 'tr'
                ? 'İlçelerine yakınlaşmak için bir ile çift tıklayın.'
                : 'Double-click any province to zoom into its ilçeler.'}
            </span>
            <span className="hidden sm:inline font-mono text-[11px] text-slate-400">
              {zoom > 1 ? `${zoom.toFixed(1)}x` : lang === 'tr' ? 'Kesik çizgi: kritik yarış' : 'Dashed: close race'}
            </span>
          </div>
        )}
      </div>

      {/* Auto-Generated Live Broadcast Summary Sentence */}
      {!isBanActive && snapshot.rows.length >= 2 && (
        <div className="px-4 py-2 bg-slate-50 border-t border-[#090A0F]/15 flex flex-wrap items-center justify-between gap-2 text-micro text-slate-700">
          <span>
            <strong className="text-[#090A0F]">{snapshot.rows[0].shortName}</strong>{' '}
            {formatPct(snapshot.rows[0].share, lang, 1)} –{' '}
            <strong className="text-[#090A0F]">{snapshot.rows[1].shortName}</strong>{' '}
            {formatPct(snapshot.rows[1].share, lang, 1)}{' '}
            {lang === 'tr' ? 'önde' : 'leads'} (
            {formatPct(snapshot.openedBoxesPct, lang, 1)}{' '}
            {lang === 'tr' ? 'sandık açıldı' : 'counted'})
            {topRemainingProvinces.length > 0 && (
              <>
                {' · '}
                {lang === 'tr' ? 'En çok kalan oy: ' : 'Most votes left: '}
                <strong className="text-[#090A0F]">{topRemainingProvinces.join(', ')}</strong>
              </>
            )}
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            {agency === 'aa'
              ? lang === 'tr'
                ? 'AA: kırsal sandıklar erken girer'
                : 'AA: rural boxes report early'
              : agency === 'anka'
              ? lang === 'tr'
                ? 'ANKA: büyükşehir sandıkları erken yansır'
                : 'ANKA: metro boxes report early'
              : agency === 'ysk'
              ? orderProfile === 'urban_first'
                ? lang === 'tr'
                  ? 'YSK: önce büyükşehir sırası'
                  : 'YSK: urban-first order'
                : orderProfile === 'balanced'
                ? lang === 'tr'
                  ? 'YSK: dengeli açılış sırası'
                  : 'YSK: balanced order'
                : lang === 'tr'
                ? 'YSK: önce Anadolu sırası'
                : 'YSK: rural-first order'
              : lang === 'tr'
              ? 'AA ve ANKA açılış farkı karşılaştırması'
              : 'AA vs ANKA reporting spread'}
          </span>
        </div>
      )}
    </div>
  );
};

export default NightMapPanel;
