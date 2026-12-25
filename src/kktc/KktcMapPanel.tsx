import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { geoMercator, geoPath } from 'd3-geo';
import {
  CircleDot,
  Download,
  Maximize2,
  MousePointer2,
  Pin,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { HoverTelemetryData, MapHoverCard } from '../components/MapHoverCard';
import { GeoCollection, getCachedGeoLayer, loadKktcGeo } from '../data/geoCache';
import { translations } from '../i18n/translations';
import {
  getBattlegroundMarginColor,
  getDivergingSwingColor,
  getPartyHeatmapColor,
  interpolateHex,
} from '../utils/color';
import { computeMapSeatLayouts } from '../utils/seatCirclesGeometry';
import { renderSvgElementToPngBlob } from '../utils/svgExport';
import { KktcMapColorMode, useKktcStore } from './useKktcStore';

const VIEW_W = 860;
const VIEW_H = 420;

function blendHexWithWhite(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c * alpha + 255 * (1 - alpha));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

interface KktcMapPanelProps {
  onEditUnitMobile?: () => void;
}

export const KktcMapPanel: React.FC<KktcMapPanelProps> = ({ onEditUnitMobile }) => {
  const {

    lang,
    parties,
    alliances,
    mapColorMode,
    mapFocusPartyId,
    activeScope,
    districtOverrides,
    projection,
    baselineProjection,
    setMapColorMode,
    setMapFocusPartyId,
    setActiveScope,
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    parties: s.parties,
    alliances: s.alliances,
    mapColorMode: s.mapColorMode,
    mapFocusPartyId: s.mapFocusPartyId,
    activeScope: s.activeScope,
    districtOverrides: s.districtOverrides,
    projection: s.projection,
    baselineProjection: s.baselineProjection,
    setMapColorMode: s.setMapColorMode,
    setMapFocusPartyId: s.setMapFocusPartyId,
    setActiveScope: s.setActiveScope,
  }))
);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [kktcGeo, setKktcGeo] = useState<GeoCollection | null>(() => getCachedGeoLayer('kktc'));
  const [hovered, setHovered] = useState<HoverTelemetryData | null>(null);
  const [touchTelemetry, setTouchTelemetry] = useState<HoverTelemetryData | null>(null);
  const lastInputTouchRef = useRef(false);
  const [hoverCursor, setHoverCursor] = useState<{ x: number; y: number } | null>(null);
  const [hoverContainerSize, setHoverContainerSize] = useState({ width: 0, height: 0 });
  const [hoverDockedCorner, setHoverDockedCorner] = useState(false);
  const [showSeatCircles, setShowSeatCircles] = useState(true);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const panAnchorRef = useRef<{
    x: number;
    y: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  } | null>(null);

  const t = translations[lang];

  useEffect(() => {
    if (!kktcGeo) {
      loadKktcGeo()
        .then(setKktcGeo)
        .catch(() => {});
    }
  }, [kktcGeo]);

  const activeParties = useMemo(() => parties.filter((p) => !p.isHidden), [parties]);
  const partyMap = useMemo(
    () => Object.fromEntries(activeParties.map((p) => [p.id, p])),
    [activeParties]
  );
  const allianceMap = useMemo(
    () => Object.fromEntries(alliances.map((a) => [a.id, a])),
    [alliances]
  );
  const partyColorMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const p of activeParties) m[p.id] = p.color;
    return m;
  }, [activeParties]);

  const focusEntityList = useMemo(
    () => activeParties.filter((p) => !p.isOther),
    [activeParties]
  );
  const effectiveFocusId =
    mapFocusPartyId && partyMap[mapFocusPartyId]
      ? mapFocusPartyId
      : focusEntityList[0]?.id || 'UBP';

  const { pathFn, projFn, kktcFeatures } = useMemo(() => {
    if (!kktcGeo) {
      return { pathFn: null, projFn: null, kktcFeatures: [] };
    }
    const onlyKktc = kktcGeo.features.filter((f) => f.properties.isKktc !== false);
    const fitCol: GeoCollection = { type: 'FeatureCollection', features: onlyKktc };
    const merc = geoMercator().fitExtent(
      [
        [22, 16],
        [VIEW_W - 22, VIEW_H - 16],
      ],
      fitCol as never
    );
    return {
      pathFn: geoPath().projection(merc),
      projFn: merc,
      kktcFeatures: onlyKktc,
    };
  }, [kktcGeo]);

  const seatLayout = useMemo(() => {
    if (!showSeatCircles || !projFn || kktcFeatures.length === 0) return null;
    const units = kktcFeatures
      .map((feat) => {
        const res = projection.districtResults[feat.properties.id];
        if (!res) return null;
        return {
          id: res.id,
          ilId: res.ilId,
          feature: feat,
          partySeats: res.partySeats,
          partyVotes: res.totalPartyVotes,
        };
      })
      .filter((u): u is NonNullable<typeof u> => u !== null);

    return computeMapSeatLayouts({
      units,
      projection: (pt) => projFn(pt),
      viewportBox: { x: 0, y: 0, w: VIEW_W, h: VIEW_H },
      partyColorMap,
      isDistrictLayer: true,
      dotScale: 1.45,
    });
  }, [showSeatCircles, projFn, kktcFeatures, projection.districtResults, partyColorMap]);

  const getFillColor = (districtId: string): string => {
    const res = projection.districtResults[districtId];
    const baseRes = baselineProjection.districtResults[districtId];
    if (!res) return '#CBD5E1';

    if (mapColorMode === 'margin') {
      return getBattlegroundMarginColor(res.marginPct);
    }
    if (mapColorMode === 'turnout') {
      const n = Math.max(0, Math.min(1, (res.turnout - 40) / 40));
      return interpolateHex('#CBD5E1', '#090A0F', n);
    }
    if (mapColorMode === 'runner_up') {
      const sorted = focusEntityList
        .filter((p) => (res.partyShares[p.id] || 0) > 0)
        .sort((a, b) => (res.partyShares[b.id] || 0) - (res.partyShares[a.id] || 0));
      const runner = sorted[1];
      return blendHexWithWhite(runner?.color || '#94A3B8', 0.85);
    }
    if (mapColorMode === 'party_share') {
      const focusParty = partyMap[effectiveFocusId];
      return getPartyHeatmapColor(
        focusParty?.color || '#090A0F',
        res.partyShares[effectiveFocusId] || 0,
        55
      );
    }
    if (mapColorMode === 'swing') {
      if (mapFocusPartyId) {
        const d =
          (res.partyShares[mapFocusPartyId] || 0) -
          (baseRes?.partyShares[mapFocusPartyId] || 0);
        return getDivergingSwingColor(d);
      }
      let bestId = focusEntityList[0]?.id || 'UBP';
      let maxSw = -999;
      for (const p of focusEntityList) {
        const sw = (res.partyShares[p.id] || 0) - (baseRes?.partyShares[p.id] || 0);
        if (sw > maxSw) {
          maxSw = sw;
          bestId = p.id;
        }
      }
      if (Math.abs(maxSw) < 0.15) return '#F1F5F9';
      return blendHexWithWhite(
        partyMap[bestId]?.color || '#64748B',
        Math.min(0.96, Math.max(0.4, Math.abs(maxSw) / 10))
      );
    }
    if (mapColorMode === 'alliance') {
      const p = partyMap[res.leadingPartyId];
      const alliance = p?.allianceId ? allianceMap[p.allianceId] : null;
      return blendHexWithWhite(alliance ? alliance.color : p?.color || '#64748B', 0.85);
    }
    const leadParty = partyMap[res.leadingPartyId];
    return blendHexWithWhite(
      leadParty?.color || '#64748B',
      Math.min(0.95, Math.max(0.58, 0.55 + res.marginPct / 45))
    );
  };

  const buildHoverData = (districtId: string): HoverTelemetryData | null => {
    const res = projection.districtResults[districtId];
    if (!res) return null;
    const baseRes = baselineProjection.districtResults[districtId];
    const sorted = [...activeParties]
      .filter((p) => !p.isOther && (res.totalPartyVotes[p.id] || 0) > 0)
      .sort((a, b) => (res.totalPartyVotes[b.id] || 0) - (res.totalPartyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: res.partyShares[p.id] || 0,
      votes: res.totalPartyVotes[p.id] || 0,
      seats: res.partySeats[p.id] || 0,
      deltaShare: baseRes
        ? (res.partyShares[p.id] || 0) - (baseRes.partyShares[p.id] || 0)
        : undefined,
    }));
    const challenger = res.closestChallengerPartyId
      ? partyMap[res.closestChallengerPartyId]
      : undefined;
    const runner = sorted[1];
    const jointListBadges =
      res.activeJointListPairs && res.activeJointListPairs.length > 0
        ? res.activeJointListPairs.map((pr) => ({
            sourceShort: partyMap[pr.sourcePartyId]?.shortName || pr.sourcePartyId,
            sourceColor: partyMap[pr.sourcePartyId]?.color || '#64748B',
            targetShort: partyMap[pr.targetPartyId]?.shortName || pr.targetPartyId,
            targetColor: partyMap[pr.targetPartyId]?.color || '#64748B',
          }))
        : undefined;

    return {
      id: res.id,
      mode: 'parliamentary',
      title: `${res.id} · ${res.name}`,
      subtitle: lang === 'tr' ? `${res.mpCount} milletvekili` : `${res.mpCount} MPs`,
      unitBadge: lang === 'tr' ? 'Seçim Bölgesi' : 'District',
      registeredVoters: res.registeredVoters,
      turnout: res.turnout,
      validVotes: res.totalValidVotes,
      isLocked: Boolean(districtOverrides[res.id]?.isLocked),
      leader: partyMap[res.leadingPartyId]
        ? {
            shortName: partyMap[res.leadingPartyId].shortName,
            color: partyMap[res.leadingPartyId].color,
            share: res.partyShares[res.leadingPartyId] || 0,
          }
        : undefined,
      runnerUp: runner
        ? {
            shortName: runner.shortName,
            color: runner.color,
            share: res.partyShares[runner.id] || 0,
          }
        : undefined,
      marginPct: res.marginPct,
      marginVotes: Math.max(
        0,
        (res.totalPartyVotes[res.leadingPartyId] || 0) -
          (runner ? res.totalPartyVotes[runner.id] || 0 : 0)
      ),
      topEntries: barEntries.slice(0, 6),
      barEntries,
      mpCount: res.mpCount,
      closestChallengerShort: challenger?.shortName,
      closestChallengerColor: challenger?.color,
      votesToFlipLastSeat: challenger ? res.votesToFlipLastSeat : undefined,
      jointListBadges,
    };
  };

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    try {
      const blob = await renderSvgElementToPngBlob(svgRef.current, 2, '#EAECF0');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kalkulus-kktc-harita-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Ignore canceled export
    }
  };

  const updatePointerPos = (clientX: number, clientY: number) => {
    if (!viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    setHoverCursor({ x: clientX - rect.left, y: clientY - rect.top });
    setHoverContainerSize({ width: rect.width, height: rect.height });
  };

  return (
    <div className="studio-panel overflow-hidden flex flex-col">
      {/* Top Toolbar (matches Turkey MapPanel chrome) */}
      <div className="px-3 sm:px-4 py-2.5 bg-white border-b-[1.5px] border-[#090A0F] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-micro font-medium">
            <button
              type="button"
              onClick={() => setActiveScope({ type: 'national' })}
              className="px-2.5 py-1 bg-[#090A0F] text-white"
            >
              {lang === 'tr' ? '6 bölge' : '6 dist'}
            </button>
          </div>

          <select
            value={mapColorMode}
            onChange={(e) => setMapColorMode(e.target.value as KktcMapColorMode)}
            className="studio-input border-[#090A0F] px-2.5 py-1 text-micro font-medium text-[#090A0F] cursor-pointer"
          >
            <option value="leader">{t.colorLeader}</option>
            <option value="runner_up">{lang === 'tr' ? 'İkinci parti' : 'Runner-up party'}</option>
            <option value="alliance">{t.colorAlliance}</option>
            <option value="margin">{lang === 'tr' ? 'Başa baş / Fark' : 'Battleground margin'}</option>
            <option value="party_share">{lang === 'tr' ? 'Parti yoğunluğu' : 'Party heatmap'}</option>
            <option value="swing">{lang === 'tr' ? 'Salınım (±pp)' : 'Swing (±pp)'}</option>
            <option value="turnout">{t.colorTurnout}</option>
          </select>

          {(mapColorMode === 'party_share' || mapColorMode === 'swing') && (
            <select
              value={mapColorMode === 'party_share' ? effectiveFocusId : mapFocusPartyId || ''}
              onChange={(e) => setMapFocusPartyId(e.target.value || null)}
              className="studio-input border-[#090A0F] px-2 py-1 text-micro font-bold text-[#090A0F] cursor-pointer"
            >
              {mapColorMode === 'swing' && (
                <option value="">{lang === 'tr' ? 'En büyük artış' : 'Top positive swing'}</option>
              )}
              {focusEntityList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortName}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setShowSeatCircles((s) => !s)}
            className={`px-2.5 py-1 border-[1.5px] border-[#090A0F] text-micro font-medium flex items-center gap-1.5 transition-colors ${
              showSeatCircles
                ? 'bg-[#090A0F] text-white'
                : 'bg-white text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'MV daireleri' : 'Seat circles'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHoverDockedCorner((d) => !d)}
            className={`px-2.5 py-1 border-[1.5px] border-[#090A0F] text-micro font-medium flex items-center gap-1.5 transition-colors ${
              hoverDockedCorner
                ? 'bg-[#090A0F] text-white'
                : 'bg-white text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            {hoverDockedCorner ? (
              <Pin className="w-3.5 h-3.5" />
            ) : (
              <MousePointer2 className="w-3.5 h-3.5" />
            )}
            <span>
              {hoverDockedCorner
                ? lang === 'tr'
                  ? 'Köşe'
                  : 'Docked'
                : lang === 'tr'
                ? 'İmleçte'
                : 'Cursor'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            disabled={!kktcGeo}
            className="studio-btn px-2.5 py-1 text-micro font-medium disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'PNG indir' : 'Export PNG'}</span>
          </button>
        </div>
      </div>

      {projection.jointListSummary && projection.jointListSummary.length > 0 && (
        <div className="px-3 sm:px-4 py-1.5 bg-[#F4F5F7] border-b border-[#090A0F]/25 flex flex-wrap items-center gap-1.5 text-micro font-mono">
          <span className="font-bold uppercase tracking-wider text-[#090A0F] mr-1">
            {lang === 'tr' ? 'Ortak Listeler:' : 'Joint Lists:'}
          </span>
          {projection.jointListSummary.map((js) => {
            const src = partyMap[js.sourcePartyId];
            const tgt = partyMap[js.targetPartyId];
            return (
              <span
                key={`${js.sourcePartyId}-${js.targetPartyId}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-[#090A0F]/30 font-bold text-[#090A0F]"
              >
                <span
                  className="w-2 h-2 inline-block shrink-0"
                  style={{ backgroundColor: src?.color || '#64748B' }}
                />
                <span>{src?.shortName || js.sourcePartyId}</span>
                <span className="text-slate-400">→</span>
                <span
                  className="w-2 h-2 inline-block shrink-0"
                  style={{ backgroundColor: tgt?.color || '#64748B' }}
                />
                <span>{tgt?.shortName || js.targetPartyId}</span>
                <span className="text-slate-500 font-normal">
                  ({js.districtCount} {lang === 'tr' ? 'bölge' : 'dist'})
                </span>
              </span>
            );
          })}
        </div>
      )}

      {/* Map Viewport Canvas */}
      <div
        ref={viewportRef}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        className="relative w-full studio-map-grid overflow-hidden select-none"
        onPointerLeave={() => {
          setHovered(null);
          setIsDragging(false);
        }}
        onPointerDown={(e) => {
          lastInputTouchRef.current = e.pointerType === 'touch';
          if (e.pointerType !== 'touch' && e.button !== 0) return;
          activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePointersRef.current.size === 2) {
            const pts = Array.from(activePointersRef.current.values());
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            pinchStartRef.current = { dist: Math.max(1, dist), zoom };
            panAnchorRef.current = null;
            setIsDragging(false);
            return;
          }
          if (e.pointerType !== 'touch' || zoom > 1) {
            panAnchorRef.current = {
              x: e.clientX,
              y: e.clientY,
              startPanX: pan.x,
              startPanY: pan.y,
              moved: false,
            };
          }
        }}
        onPointerMove={(e) => {
          updatePointerPos(e.clientX, e.clientY);
          if (activePointersRef.current.has(e.pointerId)) {
            activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }
          if (activePointersRef.current.size === 2 && pinchStartRef.current) {
            const pts = Array.from(activePointersRef.current.values());
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            const nextZ = Math.min(
              6,
              Math.max(
                1,
                Number((pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)).toFixed(2))
              )
            );
            setZoom(nextZ);
            if (nextZ <= 1.02) setPan({ x: 0, y: 0 });
            return;
          }
          const anchor = panAnchorRef.current;
          if (anchor && activePointersRef.current.size === 1) {
            const dx = e.clientX - anchor.x;
            const dy = e.clientY - anchor.y;
            if (!anchor.moved && Math.hypot(dx, dy) > 5) {
              anchor.moved = true;
              setIsDragging(true);
            }
            if (anchor.moved) {
              setPan({ x: anchor.startPanX + dx, y: anchor.startPanY + dy });
            }
          }
        }}
        onPointerUp={(e) => {
          activePointersRef.current.delete(e.pointerId);
          if (activePointersRef.current.size < 2) pinchStartRef.current = null;
          panAnchorRef.current = null;
          setIsDragging(false);
        }}
        onPointerCancel={(e) => {
          activePointersRef.current.delete(e.pointerId);
          pinchStartRef.current = null;
          panAnchorRef.current = null;
          setIsDragging(false);
        }}
      >
        {!kktcGeo || !pathFn ? (
          <div className="w-full h-[380px] flex items-center justify-center font-mono text-xs text-slate-500 uppercase tracking-widest">
            {lang === 'tr' ? 'Harita geometrisi yükleniyor...' : 'Loading map geometry...'}
          </div>
        ) : (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="w-full h-auto block"
            style={{ cursor: isDragging ? 'grabbing' : 'pointer' }}
          >
            <g
              transform={`translate(${VIEW_W / 2 + pan.x}, ${VIEW_H / 2 + pan.y}) scale(${zoom}) translate(${-VIEW_W / 2}, ${-VIEW_H / 2})`}
            >
              {kktcFeatures.map((feat) => {
                const id = feat.properties.id;
                const selected =
                  activeScope.type === 'district' && activeScope.districtId === id;
                const isLocked = Boolean(districtOverrides[id]?.isLocked);
                return (
                  <path
                    key={id}
                    d={pathFn(feat as never) || ''}
                    fill={getFillColor(id)}
                    fillRule="evenodd"
                    stroke={selected ? '#090a0f' : isLocked ? '#f59e0b' : '#090a0f'}
                    strokeWidth={(selected ? 2.2 : isLocked ? 1.8 : 0.65) / zoom}
                    strokeLinejoin="round"
                    tabIndex={0}
                    role="button"
                    aria-label={buildHoverData(id)?.title || id}
                    className="transition-colors duration-150 hover:opacity-90 focus:outline-none focus-visible:opacity-85 cursor-pointer"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveScope(
                          selected ? { type: 'national' } : { type: 'district', districtId: id }
                        );
                      }
                    }}
                    onMouseEnter={(e) => {
                      updatePointerPos(e.clientX, e.clientY);
                      setHovered(buildHoverData(id));
                    }}
                    onClick={() => {
                      if (panAnchorRef.current?.moved) return;
                      const data = buildHoverData(id);
                      setActiveScope(
                        selected ? { type: 'national' } : { type: 'district', districtId: id }
                      );
                      if (lastInputTouchRef.current && data) setTouchTelemetry(data);
                    }}
                  />
                );
              })}

              {seatLayout?.clusters.map((cluster) => (
                <g key={`sc-${cluster.id}`} className="pointer-events-none">
                  {cluster.leaderLine && (
                    <line
                      x1={cluster.leaderLine.x1}
                      y1={cluster.leaderLine.y1}
                      x2={cluster.leaderLine.x2}
                      y2={cluster.leaderLine.y2}
                      stroke="#090A0F"
                      strokeWidth={0.9 / zoom}
                      strokeOpacity={0.6}
                    />
                  )}
                  {cluster.dots.map((d, idx) => (
                    <circle
                      key={`sc-${cluster.id}-${idx}`}
                      cx={d.x}
                      cy={d.y}
                      r={d.r}
                      fill={d.color}
                      stroke="#090A0F"
                      strokeWidth={0.65}
                    />
                  ))}
                </g>
              ))}
            </g>
          </svg>
        )}

        {/* Floating Zoom Controls (matches Turkey MapPanel) */}
        <div className="absolute bottom-3 right-3 z-10 flex items-center bg-white border-[1.5px] border-[#090A0F] shadow-[2px_2px_0px_#090A0F]">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z * 1.3).toFixed(2))))}
            className="p-2.5 sm:p-1.5 border-r border-[#090A0F] hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title={lang === 'tr' ? 'Yakınlaş' : 'Zoom in'}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z / 1.3).toFixed(2))))}
            className="p-2.5 sm:p-1.5 border-r border-[#090A0F] hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title={lang === 'tr' ? 'Uzaklaş' : 'Zoom out'}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="p-2.5 sm:p-1.5 hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title={lang === 'tr' ? 'Görünümü Sıfırla' : 'Reset View'}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Hover Telemetry */}
        {hovered && !lastInputTouchRef.current && (
          <MapHoverCard
            data={hovered}
            lang={lang}
            cursorPos={hoverCursor}
            containerSize={hoverContainerSize}
            dockedCorner={hoverDockedCorner}
          />
        )}
      </div>

      {/* Touch Tap Telemetry Sheet */}
      {touchTelemetry && (
        <MapHoverCard
          data={touchTelemetry}
          lang={lang}
          cursorPos={null}
          containerSize={hoverContainerSize}
          dockedCorner={true}
          dockedMobileSheet={true}
          onCloseSheet={() => setTouchTelemetry(null)}
          onEditUnit={onEditUnitMobile}
        />
      )}

      {/* Sharp Monochrome Signal Legend Bar (matches Turkey MapPanel) */}
      <div className="px-3 sm:px-4 py-2.5 bg-white border-t-[1.5px] border-[#090A0F] flex flex-wrap items-center justify-between gap-2 text-body">
        {mapColorMode === 'margin' ? (
          <div className="flex flex-wrap items-center gap-3 text-micro font-mono">
            <span className="font-bold text-[#090A0F] uppercase">
              {lang === 'tr' ? 'Fark Ölçeği:' : 'Margin Scale:'}
            </span>
            {[
              ['#DC2626', '<%2 Başa baş'],
              ['#F59E0B', '%2–5 Kritik'],
              ['#FDE047', '%5–10 Eğilimli'],
              ['#64748B', '%10–20 Güçlü'],
              ['#1E293B', '>%20 Kale'],
            ].map(([c, lbl]) => (
              <span key={lbl} className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 border border-[#090A0F]" style={{ backgroundColor: c }} />
                <span className="font-semibold text-[#090A0F]">{lbl}</span>
              </span>
            ))}
          </div>
        ) : mapColorMode === 'party_share' && effectiveFocusId ? (
          <div className="flex flex-wrap items-center gap-2.5 text-micro font-mono">
            <span className="font-bold text-[#090A0F]">
              {focusEntityList.find((e) => e.id === effectiveFocusId)?.shortName || effectiveFocusId}:
            </span>
            <span className="text-slate-500">%0</span>
            <div
              className="w-32 h-3 border border-[#090A0F]"
              style={{
                background: `linear-gradient(90deg, #F1F5F9 0%, ${
                  partyMap[effectiveFocusId]?.color || '#090A0F'
                } 100%)`,
              }}
            />
            <span className="text-slate-800 font-bold">%55+</span>
          </div>
        ) : mapColorMode === 'swing' && mapFocusPartyId ? (
          <div className="flex flex-wrap items-center gap-2.5 text-micro font-mono">
            <span className="font-bold text-[#090A0F]">
              {focusEntityList.find((e) => e.id === mapFocusPartyId)?.shortName || mapFocusPartyId}:
            </span>
            <span className="text-orange-700 font-bold">-10pp</span>
            <div
              className="w-36 h-3 border border-[#090A0F]"
              style={{
                background: 'linear-gradient(90deg, #D9480F 0%, #F1F5F9 50%, #0284C7 100%)',
              }}
            />
            <span className="text-sky-700 font-bold">+10pp</span>
          </div>
        ) : mapColorMode === 'turnout' ? (
          <div className="flex flex-wrap items-center gap-2.5 text-micro font-mono">
            <span className="font-bold text-[#090A0F]">
              {lang === 'tr' ? 'Katılım:' : 'Turnout:'}
            </span>
            <span className="text-slate-500">%40</span>
            <div
              className="w-32 h-3 border border-[#090A0F]"
              style={{ background: 'linear-gradient(90deg, #CBD5E1 0%, #090A0F 100%)' }}
            />
            <span className="text-[#090A0F] font-bold">%80+</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {mapColorMode === 'runner_up' && (
              <span className="text-micro font-bold uppercase tracking-wider text-slate-500 mr-1">
                {lang === 'tr' ? '2. Parti:' : 'Runner-up:'}
              </span>
            )}
            {focusEntityList.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5">
                <span
                  className="w-3 h-3 border border-[#090A0F]"
                  style={{ backgroundColor: p.color }}
                />
                <span className="font-bold text-[#090A0F] text-micro">{p.shortName}</span>
              </div>
            ))}
          </div>
        )}

        <span className="text-micro text-slate-500 hidden sm:inline font-mono">
          {lang === 'tr' ? 'Tıkla: bölge seç · Esc: Ulusal' : 'Click: select district · Esc: National'}
        </span>
      </div>
    </div>
  );
};
