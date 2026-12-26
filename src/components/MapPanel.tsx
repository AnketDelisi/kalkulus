import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { ABROAD_COUNTRY_BY_ID } from '../data/abroadCountries';
import {
  ARCHIVE_ELECTIONS,
  getArchiveComparisonLabel,
  isArchiveAbroadUiEnabled,
  isArchiveIlceDrilldownEnabled,
} from '../data/archiveRegistry';
import { presidentialCamp } from '../utils/archiveCompare';
import { getCachedBaseline, getCachedLocalBaseline } from '../data/baselineCache';
import { applyCustomMapToBaseline, hasCustomMapChanges } from '../utils/customProvinces';
import { translations } from '../i18n/translations';
import { useElectionStore } from '../store/useElectionStore';
import {
  getBattlegroundMarginColor,
  getDivergingSwingColor,
  getPartyHeatmapColor,
  interpolateHex,
} from '../utils/color';
import { computeMapSeatLayouts } from '../utils/seatCirclesGeometry';
import { renderSvgElementToPngBlob } from '../utils/svgExport';
import { clampHoverPosition, HoverTelemetryData, MapHoverCard } from './MapHoverCard';
import { AbroadWorldMapSvg } from './map/AbroadWorldMapSvg';
import { CustomSelectionBar } from './map/CustomSelectionBar';
import { DistrictBrushBar, type DistrictBrushTool } from './map/DistrictBrushBar';
import { MapLegend } from './map/MapLegend';
import { MapSeatCirclesLayer } from './map/MapSeatCirclesLayer';
import { MapToolbar } from './map/MapToolbar';
import { useMapGeoLayers } from './map/useMapGeoLayers';
import { useMapPanZoom } from './map/useMapPanZoom';
import { hasCustomSelection } from '../utils/customSelection';
import type { CustomProvinceActionMode } from './CustomProvincesModal';

const CustomProvincesModal = React.lazy(() =>
  import('./CustomProvincesModal').then((m) => ({ default: m.CustomProvincesModal }))
);

function blendHexWithWhite(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c * alpha + 255 * (1 - alpha));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

interface MapPanelProps {
  onEditUnitMobile?: () => void;
}

export const MapPanel: React.FC<MapPanelProps> = ({ onEditUnitMobile }) => {
  const {

    lang,
    activeArchiveId,
    baselineId,
    localBaselineId,
    customBaseline,
    archiveComparisonId,
    archivePresSelfBaselineProjection,
    archivePresComparisonProjection,
    electionMode,
    parties,
    alliances,
    mapLayer,
    mapColorMode,
    mapFocusEntityId,
    zoomedProvinceId,
    activeScope,
    customProvinces,
    ilceReassignments,
    customDistrictSplits,
    autoSplitLargeProvinces,
    multiSelectMode,
    customSelection,
    provinceOverrides,
    districtOverrides,
    ilceOverrides,
    abroadCountryOverrides,
    projection,
    baselineProjection,
    official2023Projection,
    presCandidates,
    presRoundView,
    presProvinceOverrides,
    presIlceOverrides,
    presAbroadCountryOverrides,
    presidentialProjection,
    localProvinceOverrides,
    localIlceOverrides,
    localDefections,
    localProjection,
    setMapLayer,
    setMapColorMode,
    setMapFocusEntityId,
    setZoomedProvinceId,
    setActiveScope,
    setPresRoundView,
    setMultiSelectMode,
    toggleCustomSelectionProvince,
    toggleCustomSelectionDistrict,
    toggleCustomSelectionIlce,
    setCustomSelection,
    clearCustomSelection,
    paintIlceToDistrict,
    createBrushDistrict,
} = useElectionStore(
  useShallow((s) => ({
    lang: s.lang,
    activeArchiveId: s.activeArchiveId,
    baselineId: s.baselineId,
    localBaselineId: s.localBaselineId,
    customBaseline: s.customBaseline,
    archiveComparisonId: s.archiveComparisonId,
    archivePresSelfBaselineProjection: s.archivePresSelfBaselineProjection,
    archivePresComparisonProjection: s.archivePresComparisonProjection,
    electionMode: s.electionMode,
    parties: s.parties,
    alliances: s.alliances,
    mapLayer: s.mapLayer,
    mapColorMode: s.mapColorMode,
    mapFocusEntityId: s.mapFocusEntityId,
    zoomedProvinceId: s.zoomedProvinceId,
    activeScope: s.activeScope,
    customProvinces: s.customProvinces,
    ilceReassignments: s.ilceReassignments,
    customDistrictSplits: s.customDistrictSplits,
    autoSplitLargeProvinces: s.autoSplitLargeProvinces,
    multiSelectMode: s.multiSelectMode,
    customSelection: s.customSelection,
    provinceOverrides: s.provinceOverrides,
    districtOverrides: s.districtOverrides,
    ilceOverrides: s.ilceOverrides,
    abroadCountryOverrides: s.abroadCountryOverrides,
    projection: s.projection,
    baselineProjection: s.baselineProjection,
    official2023Projection: s.official2023Projection,
    presCandidates: s.presCandidates,
    presRoundView: s.presRoundView,
    presProvinceOverrides: s.presProvinceOverrides,
    presIlceOverrides: s.presIlceOverrides,
    presAbroadCountryOverrides: s.presAbroadCountryOverrides,
    presidentialProjection: s.presidentialProjection,
    localProvinceOverrides: s.localProvinceOverrides,
    localIlceOverrides: s.localIlceOverrides,
    localDefections: s.localDefections,
    localProjection: s.localProjection,
    setMapLayer: s.setMapLayer,
    setMapColorMode: s.setMapColorMode,
    setMapFocusEntityId: s.setMapFocusEntityId,
    setZoomedProvinceId: s.setZoomedProvinceId,
    setActiveScope: s.setActiveScope,
    setPresRoundView: s.setPresRoundView,
    setMultiSelectMode: s.setMultiSelectMode,
    toggleCustomSelectionProvince: s.toggleCustomSelectionProvince,
    toggleCustomSelectionDistrict: s.toggleCustomSelectionDistrict,
    toggleCustomSelectionIlce: s.toggleCustomSelectionIlce,
    setCustomSelection: s.setCustomSelection,
    clearCustomSelection: s.clearCustomSelection,
    paintIlceToDistrict: s.paintIlceToDistrict,
    createBrushDistrict: s.createBrushDistrict,
  }))
);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hovered, setHovered] = useState<HoverTelemetryData | null>(null);
  const [touchTelemetry, setTouchTelemetry] = useState<{
    data: HoverTelemetryData;
    zoomProvinceId?: string;
  } | null>(null);
  const hoverContainerSizeRef = useRef<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const hoverCardWrapperRef = useRef<HTMLDivElement | null>(null);
  const lastHoverCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const [hoverDockedCorner, setHoverDockedCorner] = useState(false);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const syncSize = () => {
      hoverContainerSizeRef.current = { width: el.clientWidth, height: el.clientHeight };
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [showSeatCircles, setShowSeatCircles] = useState(true);
  const prevMassDistrictRef = useRef(false);
  const distCountForCircles = Object.keys(projection.districtResults).length;
  useEffect(() => {
    const isMassSplit = distCountForCircles > 120;
    if (isMassSplit !== prevMassDistrictRef.current) {
      prevMassDistrictRef.current = isMassSplit;
      setShowSeatCircles(!isMassSplit);
    }
  }, [distCountForCircles]);
  const [customProvModalOpen, setCustomProvModalOpen] = useState(false);
  const [customProvInitialIlceIds, setCustomProvInitialIlceIds] = useState<string[] | undefined>(
    undefined
  );
  const [customProvInitialName, setCustomProvInitialName] = useState<string | undefined>(undefined);
  const [customProvInitialAction, setCustomProvInitialAction] =
    useState<CustomProvinceActionMode>('create');
  const [brushMode, setBrushMode] = useState(false);
  const [brushTargetDistrictId, setBrushTargetDistrictId] = useState<string | null>(null);
  const [brushTool, setBrushTool] = useState<DistrictBrushTool>('paint');

  useEffect(() => {
    if (brushMode && electionMode !== 'parliamentary') {
      setBrushMode(false);
    }
  }, [brushMode, electionMode]);

  useEffect(() => {
    if (brushMode && (!brushTargetDistrictId || !projection.districtResults[brushTargetDistrictId])) {
      const firstId = Object.keys(projection.districtResults)[0] || null;
      if (firstId) setBrushTargetDistrictId(firstId);
    }
  }, [brushMode, brushTargetDistrictId, projection.districtResults]);

  const handleToggleBrushMode = () => {
    if (!brushMode) {
      setMultiSelectMode(false);
      setZoomedProvinceId(null);
      setMapLayer('973_ilce');
      setBrushTool('paint');
      const fallback =
        activeScope.type === 'district' && projection.districtResults[activeScope.districtId]
          ? activeScope.districtId
          : activeScope.type === 'ilce' && projection.ilceResults[activeScope.ilceId]?.districtId
          ? projection.ilceResults[activeScope.ilceId].districtId
          : Object.keys(projection.districtResults)[0] || null;
      setBrushTargetDistrictId(fallback);
      setBrushMode(true);
    } else {
      setBrushMode(false);
      setBrushTool('paint');
      setMapLayer('87_district');
    }
  };

  const {
    zoom,
    pan,
    isDragging,
    lastInputTouchRef,
    zoomIn,
    zoomOut,
    resetView,
    pointerHandlers,
  } = useMapPanZoom({
    zoomedProvinceId,
    mapLayer,
    electionMode,
    onReset: () => setTouchTelemetry(null),
    onLeave: () => setHovered(null),
  });

  const t = translations[lang];

  const ilceDrilldownEnabled = isArchiveIlceDrilldownEnabled(activeArchiveId);
  const abroadUiEnabled = isArchiveAbroadUiEnabled(activeArchiveId);

  const isWorldView =
    abroadUiEnabled &&
    electionMode !== 'local' &&
    !zoomedProvinceId &&
    (activeScope.type === 'abroad' ||
      activeScope.type === 'abroadCountry' ||
      mapLayer === 'abroad_world');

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

  const {
    activeProvincesGeo,
    activeDistricts87Geo,
    activeIlcelerGeo,
    worldGeo,
    isMapReady,
  } = useMapGeoLayers({
    activeArchiveId,
    electionMode,
    mapLayer,
    zoomedProvinceId,
    isWorldView,
    customProvinces,
    customMapConfig,
    resolvedCustomBaseline,
  });

  const activeProvinceResults =
    electionMode === 'presidential'
      ? presidentialProjection.round1.provinceResults
      : electionMode === 'local'
      ? localProjection.provinceResults
      : projection.provinceResults;
  const activeIlceResults =
    electionMode === 'presidential'
      ? presidentialProjection.round1.ilceResults
      : electionMode === 'local'
      ? localProjection.ilceResults
      : projection.ilceResults;
  const hasMultiSel = hasCustomSelection(customSelection);
  const multiProvSet = useMemo(() => new Set(customSelection.provinceIds), [customSelection.provinceIds]);
  const multiDistSet = useMemo(() => new Set(customSelection.districtIds || []), [customSelection.districtIds]);
  const multiIlceSet = useMemo(() => new Set(customSelection.ilceIds), [customSelection.ilceIds]);
  const multiPartialProvSet = useMemo(() => {
    const s = new Set<string>();
    for (const dId of customSelection.districtIds || []) {
      const p = projection.districtResults[dId]?.ilId;
      if (p && !multiProvSet.has(p)) s.add(p);
    }
    for (const iId of customSelection.ilceIds) {
      const p = activeIlceResults[iId]?.ilId ?? projection.ilceResults[iId]?.ilId;
      if (p && !multiProvSet.has(p)) s.add(p);
    }
    return s;
  }, [customSelection.districtIds, customSelection.ilceIds, projection.districtResults, projection.ilceResults, activeIlceResults, multiProvSet]);
  const multiSelCount =
    customSelection.provinceIds.length +
    (customSelection.districtIds?.length ?? 0) +
    customSelection.ilceIds.length;
  const provCount = Object.keys(activeProvinceResults).length || 81;

  const partyMap = useMemo(() => {
    const m: Record<string, (typeof parties)[0]> = {};
    for (const p of parties) m[p.id] = p;
    return m;
  }, [parties]);

  const allianceMap = useMemo(() => {
    const m: Record<string, (typeof alliances)[0]> = {};
    for (const a of alliances) m[a.id] = a;
    return m;
  }, [alliances]);

  const candMap = useMemo(() => {
    const m: Record<string, (typeof presCandidates)[0]> = {};
    for (const c of presCandidates) m[c.id] = c;
    return m;
  }, [presCandidates]);

  const isReferendumArchive = activeArchiveId
    ? ARCHIVE_ELECTIONS[activeArchiveId]?.category === 'referendum'
    : false;
  const isPresR2Archive = activeArchiveId === '2023_pres_r2';
  const hasRunoff = !isReferendumArchive && presidentialProjection.decidedInRound === 2;
  const effectivePresRoundView = hasRunoff ? presRoundView : 'round1';
  const presRoundPrefix = isReferendumArchive
    ? ''
    : isPresR2Archive || effectivePresRoundView === 'round2'
    ? '2. Tur · '
    : '1. Tur · ';

  const activePresRound =
    effectivePresRoundView === 'round2'
      ? presidentialProjection.round2
      : presidentialProjection.round1;

  const activeArchiveCfg = activeArchiveId ? ARCHIVE_ELECTIONS[activeArchiveId] : undefined;
  const activeCompareCfg =
    archiveComparisonId && archiveComparisonId !== 'self'
      ? ARCHIVE_ELECTIONS[archiveComparisonId]
      : undefined;
  const compareLabel = getArchiveComparisonLabel(
    archiveComparisonId,
    lang,
    activeArchiveCfg?.deltaLabelTr ?? 'Resmi'
  );
  const isCrossCompare = Boolean(
    activeArchiveId && archiveComparisonId && archiveComparisonId !== 'self'
  );

  const compPartyMap = useMemo(() => {
    const m: Record<string, (typeof parties)[0]> = { ...partyMap };
    if (activeCompareCfg) {
      for (const p of activeCompareCfg.parties) m[p.id] = p;
    }
    return m;
  }, [partyMap, activeCompareCfg]);

  const compCandMap = useMemo(() => {
    const m: Record<string, (typeof presCandidates)[0]> = { ...candMap };
    if (activeCompareCfg?.presCandidates) {
      for (const c of activeCompareCfg.presCandidates) m[c.id] = c;
    }
    return m;
  }, [candMap, activeCompareCfg]);

  const candSetDiffers = useMemo(() => {
    if (!activeCompareCfg?.presCandidates) return false;
    const compIds = new Set(activeCompareCfg.presCandidates.map((c) => c.id));
    return (
      presCandidates.some((c) => !c.isOther && !compIds.has(c.id)) ||
      activeCompareCfg.presCandidates.some((c) => !c.isOther && !candMap[c.id])
    );
  }, [activeCompareCfg, presCandidates, candMap]);

  const activePresBaseRef = activeArchiveId
    ? archivePresComparisonProjection ?? archivePresSelfBaselineProjection
    : null;
  const activePresBaseRound = activePresBaseRef
    ? effectivePresRoundView === 'round2'
      ? activePresBaseRef.round2
      : activePresBaseRef.round1
    : null;

  const focusEntityList = useMemo(
    () =>
      electionMode === 'presidential'
        ? presCandidates
            .filter((c) => !c.isOther)
            .map((c) => ({ id: c.id, shortName: c.shortName, color: c.color }))
        : parties
            .filter((p) => !p.isOther)
            .map((p) => ({ id: p.id, shortName: p.shortName, color: p.color })),
    [electionMode, presCandidates, parties]
  );

  const focusColorById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const e of focusEntityList) map[e.id] = e.color;
    return map;
  }, [focusEntityList]);

  const effectiveFocusId = useMemo(() => {
    if (mapFocusEntityId && focusColorById[mapFocusEntityId]) return mapFocusEntityId;
    return focusEntityList[0]?.id ?? '';
  }, [mapFocusEntityId, focusColorById, focusEntityList]);

  const getCustomEntityFill = (
    colorHex: string,
    marginPct: number,
    turnout: number,
    isFlipped?: boolean,
    extra?: {
      shares?: Record<string, number>;
      baseShares?: Record<string, number>;
      runnerUpColor?: string;
    }
  ): string => {
    if (mapColorMode === 'flips') {
      return isFlipped ? blendHexWithWhite(colorHex, 0.96) : '#e2e8f0';
    }
    if (mapColorMode === 'runner_up') {
      return extra?.runnerUpColor ? blendHexWithWhite(extra.runnerUpColor, 0.88) : '#CBD5E1';
    }
    if (mapColorMode === 'margin') {
      return getBattlegroundMarginColor(marginPct);
    }
    if (mapColorMode === 'party_share' && effectiveFocusId && extra?.shares) {
      return getPartyHeatmapColor(
        focusColorById[effectiveFocusId] || '#090A0F',
        extra.shares[effectiveFocusId] ?? 0
      );
    }
    if (mapColorMode === 'swing' && extra?.shares && extra?.baseShares) {
      if (mapFocusEntityId && focusColorById[mapFocusEntityId]) {
        const delta =
          (extra.shares[mapFocusEntityId] || 0) - (extra.baseShares[mapFocusEntityId] || 0);
        return getDivergingSwingColor(delta);
      }
      let maxSw = -999;
      let bestId = '';
      for (const e of focusEntityList) {
        const sw = (extra.shares[e.id] || 0) - (extra.baseShares[e.id] || 0);
        if (sw > maxSw) {
          maxSw = sw;
          bestId = e.id;
        }
      }
      if (Math.abs(maxSw) < 0.15) return '#F1F5F9';
      const swHex = focusColorById[bestId] || '#64748b';
      const swAlpha = Math.min(0.96, Math.max(0.4, Math.abs(maxSw) / 10));
      return blendHexWithWhite(swHex, swAlpha);
    }
    if (mapColorMode === 'turnout') {
      return interpolateHex('#CBD5E1', '#090A0F', Math.max(0, Math.min(1, (turnout - 72) / 18)));
    }
    const intensity = Math.min(0.95, Math.max(0.58, 0.55 + marginPct / 42));
    return blendHexWithWhite(colorHex, intensity);
  };

  const { mapProjection, pathGenerator } = useMemo(() => {
    const width = 980;
    const height = 470;
    const proj = geoMercator();

    if (zoomedProvinceId && activeProvincesGeo) {
      const pFeat = activeProvincesGeo.features.find((f) => f.properties.id === zoomedProvinceId);
      if (pFeat) {
        proj.fitExtent(
          [
            [48, 36],
            [width - 48, height - 36],
          ],
          pFeat as any
        );
        return { mapProjection: proj, pathGenerator: geoPath().projection(proj) };
      }
    }

    const baseGeo = activeDistricts87Geo || activeProvincesGeo;
    if (baseGeo) {
      proj.fitExtent(
        [
          [22, 18],
          [width - 22, height - 18],
        ],
        baseGeo as any
      );
    } else {
      proj.center([35.3, 39.0]).scale(2500).translate([width / 2, height / 2]);
    }

    return { mapProjection: proj, pathGenerator: geoPath().projection(proj) };
  }, [activeProvincesGeo, activeDistricts87Geo, zoomedProvinceId]);

  const ilcePathMap = useMemo(() => {
    if (!activeIlcelerGeo) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const feat of activeIlcelerGeo.features) {
      map.set(feat.properties.id, pathGenerator(feat as any) || '');
    }
    return map;
  }, [activeIlcelerGeo, pathGenerator]);

  const provincePathMap = useMemo(() => {
    if (!activeProvincesGeo) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const feat of activeProvincesGeo.features) {
      map.set(feat.properties.id, pathGenerator(feat as any) || '');
    }
    return map;
  }, [activeProvincesGeo, pathGenerator]);

  const districtPathMap = useMemo(() => {
    if (!activeDistricts87Geo) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const feat of activeDistricts87Geo.features) {
      map.set(feat.properties.id, pathGenerator(feat as any) || '');
    }
    return map;
  }, [activeDistricts87Geo, pathGenerator]);

  const worldPathGenerator = useMemo(() => {
    const width = 980;
    const height = 470;
    const proj = geoNaturalEarth1();
    if (worldGeo) {
      proj.fitExtent(
        [
          [16, 16],
          [width - 16, height - 16],
        ],
        worldGeo as any
      );
    }
    return geoPath().projection(proj);
  }, [worldGeo]);

  const getFillColor = (
    leadingPartyId: string,
    partyShares: Record<string, number>,
    basePartyShares: Record<string, number>,
    marginPct: number,
    turnout: number,
    baseLeaderId?: string
  ): string => {
    const leader = partyMap[leadingPartyId];
    const baseHex = leader?.color || '#64748b';

    if (mapColorMode === 'flips') {
      const effectiveBaseLeader =
        !activeArchiveId && baseLeaderId === 'CHP' && leadingPartyId === 'YENI'
          ? 'YENI'
          : baseLeaderId;
      const flipped = Boolean(effectiveBaseLeader && effectiveBaseLeader !== leadingPartyId);
      return flipped ? blendHexWithWhite(baseHex, 0.96) : '#e2e8f0';
    }

    if (mapColorMode === 'leader') {
      const intensity = Math.min(0.95, Math.max(0.58, 0.55 + marginPct / 42));
      return blendHexWithWhite(baseHex, intensity);
    }
    if (mapColorMode === 'runner_up') {
      let runnerUpId = '';
      let bestShare = -1;
      for (const p of parties) {
        if (p.id === leadingPartyId || p.isOther) continue;
        const val = partyShares[p.id] ?? 0;
        if (val > bestShare) {
          bestShare = val;
          runnerUpId = p.id;
        }
      }
      const rHex = partyMap[runnerUpId]?.color || '#CBD5E1';
      return blendHexWithWhite(rHex, 0.88);
    }
    if (mapColorMode === 'alliance') {
      const aHex =
        leader?.allianceId && allianceMap[leader.allianceId]
          ? allianceMap[leader.allianceId].color
          : baseHex;
      return blendHexWithWhite(aHex, 0.88);
    }
    if (mapColorMode === 'margin') {
      return getBattlegroundMarginColor(marginPct);
    }
    if (mapColorMode === 'party_share' && effectiveFocusId) {
      return getPartyHeatmapColor(
        focusColorById[effectiveFocusId] || '#090A0F',
        partyShares[effectiveFocusId] ?? 0
      );
    }
    if (mapColorMode === 'turnout') {
      return interpolateHex('#CBD5E1', '#090A0F', Math.max(0, Math.min(1, (turnout - 72) / 18)));
    }
    // Swing mode: specific party diverging or max positive swing
    if (mapFocusEntityId && partyMap[mapFocusEntityId]) {
      const delta = (partyShares[mapFocusEntityId] || 0) - (basePartyShares[mapFocusEntityId] || 0);
      return getDivergingSwingColor(delta);
    }
    let maxSwing = -999;
    let bestSwingPartyId = leadingPartyId;
    for (const p of parties) {
      if (p.isOther) continue;
      const sw = (partyShares[p.id] || 0) - (basePartyShares[p.id] || 0);
      if (sw > maxSwing) {
        maxSwing = sw;
        bestSwingPartyId = p.id;
      }
    }
    if (Math.abs(maxSwing) < 0.15) return '#F1F5F9';
    const swHex = partyMap[bestSwingPartyId]?.color || '#64748b';
    const swAlpha = Math.min(0.96, Math.max(0.4, Math.abs(maxSwing) / 10));
    return blendHexWithWhite(swHex, swAlpha);
  };

  const activeDefectionByUnit = useMemo(() => {
    const prov: Record<string, { kind: 'defection' | 'kayyim'; label: string }> = {};
    const ilce: Record<string, { kind: 'defection' | 'kayyim'; label: string }> = {};
    for (const entry of localDefections.entries) {
      if (!entry.enabled) continue;
      if (entry.kind === 'kayyim' && !localDefections.includeKayyim) continue;
      const fromShort = partyMap[entry.fromPartyId]?.shortName || entry.fromPartyId;
      const toShort =
        entry.kind === 'kayyim'
          ? lang === 'tr'
            ? 'Kayyım'
            : 'Trustee'
          : partyMap[entry.toPartyId]?.shortName || entry.toPartyId;
      const label =
        entry.kind === 'kayyim'
          ? lang === 'tr'
            ? `Kayyım ataması (${fromShort})`
            : `Trustee appointed (${fromShort})`
          : lang === 'tr'
          ? `Parti değişimi: ${fromShort} → ${toShort}`
          : `Party defection: ${fromShort} → ${toShort}`;
      const badge = { kind: entry.kind, label };
      if (entry.unitType === 'province') prov[entry.unitId] = badge;
      else ilce[entry.unitId] = badge;
    }
    return { prov, ilce };
  }, [localDefections, partyMap, lang]);

  const toJointBadges = (
    pairs?: { sourcePartyId: string; targetPartyId: string }[]
  ) => {
    if (!pairs || pairs.length === 0) return undefined;
    return pairs.map((pr) => ({
      sourceShort: partyMap[pr.sourcePartyId]?.shortName || pr.sourcePartyId,
      sourceColor: partyMap[pr.sourcePartyId]?.color || '#64748b',
      targetShort: partyMap[pr.targetPartyId]?.shortName || pr.targetPartyId,
      targetColor: partyMap[pr.targetPartyId]?.color || '#64748b',
    }));
  };

  const resolveIlceMapData = (
    ilceId: string
  ): { name: string; fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    if (electionMode === 'presidential') {
      const u = activePresRound.ilceResults[ilceId];
      if (!u) return null;
      const baseU = activePresBaseRound?.ilceResults[ilceId];
      const isFlipped = Boolean(
        baseU &&
          (candSetDiffers
            ? presidentialCamp(u.leadingCandidateId) !== presidentialCamp(baseU.leadingCandidateId)
            : u.leadingCandidateId !== baseU.leadingCandidateId)
      );
      const leaderColor = candMap[u.leadingCandidateId]?.color || '#64748b';
      const provName = activePresRound.provinceResults[u.ilId || '']?.name || u.ilId || '';
      const sorted = presCandidates
        .filter((c) => !c.isOther && (u.candidateVotes[c.id] || 0) > 0)
        .sort((a, b) => (u.candidateVotes[b.id] || 0) - (u.candidateVotes[a.id] || 0));
      const barEntries = sorted.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        color: c.color,
        share: u.candidateShares[c.id] || 0,
        votes: u.candidateVotes[c.id] || 0,
        deltaShare:
          baseU && baseU.candidateShares[c.id] !== undefined
            ? (u.candidateShares[c.id] || 0) - (baseU.candidateShares[c.id] || 0)
            : undefined,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(presIlceOverrides[ilceId]?.isLocked);
      return {
        name: u.name,
        fill: getCustomEntityFill(leaderColor, u.marginPct, u.turnout, isFlipped, {
          shares: u.candidateShares,
          baseShares: baseU?.candidateShares,
          runnerUpColor: focusColorById[u.runnerUpCandidateId],
        }),
        isLocked,
        telemetry: {
          id: ilceId,
          mode: 'presidential',
          title: u.name,
          subtitle: provName,
          unitBadge: lang === 'tr' ? 'İlçe' : 'District',
          registeredVoters: u.registeredVoters,
          turnout: u.turnout,
          validVotes: u.validVotes,
          isLocked,
          leader: sorted[0]
            ? {
                shortName: sorted[0].shortName,
                color: sorted[0].color,
                share: u.candidateShares[sorted[0].id] || 0,
              }
            : undefined,
          runnerUp: sorted[1]
            ? {
                shortName: sorted[1].shortName,
                color: sorted[1].color,
                share: u.candidateShares[sorted[1].id] || 0,
              }
            : undefined,
          marginPct: u.marginPct,
          marginVotes: u.marginVotes,
          topEntries,
          barEntries,
          presRound: effectivePresRoundView,
          ...(isCrossCompare && isFlipped && baseU
            ? {
                localFlipped: true,
                localRefLabel: compareLabel,
                localPrevWinnerShort:
                  compCandMap[baseU.leadingCandidateId]?.shortName ||
                  baseU.leadingCandidateId.toUpperCase(),
                localPrevWinnerColor:
                  compCandMap[baseU.leadingCandidateId]?.color || '#94a3b8',
                localWinnerShort: candMap[u.leadingCandidateId]?.shortName || u.leadingCandidateId,
                localWinnerColor: leaderColor,
              }
            : {}),
        },
      };
    }

    if (electionMode === 'local') {
      const l = localProjection.ilceResults[ilceId];
      if (!l) return null;
      const winP = partyMap[l.winnerPartyId];
      const oldP = partyMap[l.baseline2024WinnerPartyId];
      const provName = localProjection.provinceResults[l.ilId]?.name || l.ilId;
      const sorted = parties
        .filter((p) => !p.isOther && (l.partyVotes[p.id] || 0) > 0)
        .sort((a, b) => (l.partyVotes[b.id] || 0) - (l.partyVotes[a.id] || 0));
      const barEntries = sorted.map((p) => ({
        id: p.id,
        shortName: p.shortName,
        color: p.color,
        share: l.partyShares[p.id] || 0,
        votes: l.partyVotes[p.id] || 0,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(localIlceOverrides[ilceId]?.isLocked);
      return {
        name: l.name,
        fill: getCustomEntityFill(
          winP?.color || '#64748b',
          l.marginPct,
          l.turnout,
          l.flippedFrom2024,
          {
            shares: l.partyShares,
            runnerUpColor: partyMap[l.runnerUpPartyId]?.color,
          }
        ),
        isLocked,
        telemetry: {
          id: ilceId,
          mode: 'local',
          title: l.name,
          subtitle: provName,
          unitBadge: l.isMerkez
            ? lang === 'tr'
              ? 'İl Merkezi'
              : 'Prov Center'
            : lang === 'tr'
            ? 'İlçe'
            : 'District',
          registeredVoters: l.registeredVoters,
          turnout: l.turnout,
          validVotes: l.validVotes,
          isLocked,
          leader: winP
            ? {
                shortName: winP.shortName,
                color: winP.color,
                share: l.partyShares[winP.id] || 0,
              }
            : undefined,
          runnerUp: partyMap[l.runnerUpPartyId]
            ? {
                shortName: partyMap[l.runnerUpPartyId].shortName,
                color: partyMap[l.runnerUpPartyId].color,
                share: l.partyShares[l.runnerUpPartyId] || 0,
              }
            : undefined,
          marginPct: l.marginPct,
          marginVotes: l.marginVotes,
          topEntries,
          barEntries,
          localRefLabel:
            localProjection.referenceBaseline === 'current'
              ? lang === 'tr'
                ? 'Mevcut'
                : 'Current'
              : String(localProjection.referenceYear ?? 2024),
          localPrevWinnerShort: oldP?.shortName || l.baseline2024WinnerPartyId,
          localPrevWinnerColor: oldP?.color || '#94a3b8',
          localWinnerShort: winP?.shortName || l.winnerPartyId,
          localWinnerColor: winP?.color || '#94a3b8',
          localFlipped: l.flippedFrom2024,
          localStatusBadge: activeDefectionByUnit.ilce[ilceId],
        },
      };
    }

    const iRes = projection.ilceResults[ilceId];
    const baseIRes = (activeArchiveId ? baselineProjection : official2023Projection).ilceResults[ilceId];
    if (!iRes) return null;
    const provName = projection.provinceResults[iRes.ilId]?.name || iRes.ilId;
    const sorted = [...parties]
      .filter((p) => !p.isOther && (iRes.partyVotes[p.id] || 0) > 0)
      .sort((a, b) => (iRes.partyVotes[b.id] || 0) - (iRes.partyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: iRes.partyShares[p.id] || 0,
      votes: iRes.partyVotes[p.id] || 0,
      deltaShare: baseIRes
        ? (iRes.partyShares[p.id] || 0) - (baseIRes.partyShares[p.id] || 0)
        : undefined,
    }));
    const topEntries = barEntries.slice(0, 6);
    const isLocked = Boolean(ilceOverrides[ilceId]?.isLocked);
    const runner = sorted[1];
    const iFlipped = Boolean(baseIRes && baseIRes.leadingPartyId !== iRes.leadingPartyId);
    const isSenateNoVote = iRes.validVotes === 0;
    return {
      name: iRes.name,
      fill: isSenateNoVote
        ? '#E2E8F0'
        : getFillColor(
            iRes.leadingPartyId,
            iRes.partyShares,
            baseIRes?.partyShares || {},
            iRes.marginPct,
            iRes.turnout,
            baseIRes?.leadingPartyId
          ),
      isLocked,
      telemetry: {
        id: ilceId,
        mode: 'parliamentary',
        title: iRes.name,
        subtitle: isSenateNoVote
          ? lang === 'tr'
            ? 'Bu dönemde senato seçimi yapılmadı'
            : 'No Senate election in this cycle'
          : `${provName} · ${lang === 'tr' ? 'Bölge' : 'Dist'} ${iRes.districtId}`,
        unitBadge: lang === 'tr' ? 'İlçe' : 'Sub-district',
        registeredVoters: iRes.registeredVoters,
        turnout: iRes.turnout,
        validVotes: iRes.validVotes,
        isLocked,
        leader:
          !isSenateNoVote && partyMap[iRes.leadingPartyId]
            ? {
                shortName: partyMap[iRes.leadingPartyId].shortName,
                color: partyMap[iRes.leadingPartyId].color,
                share: iRes.partyShares[iRes.leadingPartyId] || 0,
              }
            : undefined,
        runnerUp:
          !isSenateNoVote && runner
            ? {
                shortName: runner.shortName,
                color: runner.color,
                share: iRes.partyShares[runner.id] || 0,
              }
            : undefined,
        marginPct: isSenateNoVote ? 0 : iRes.marginPct,
        marginVotes: isSenateNoVote
          ? 0
          : Math.max(
              0,
              (iRes.partyVotes[iRes.leadingPartyId] || 0) -
                (runner ? iRes.partyVotes[runner.id] || 0 : 0)
            ),
        topEntries: isSenateNoVote ? [] : topEntries,
        barEntries: isSenateNoVote ? [] : barEntries,
        jointListBadges: isSenateNoVote
          ? []
          : toJointBadges(projection.districtResults[iRes.districtId]?.activeJointListPairs),
        ...(isCrossCompare && !isSenateNoVote && iFlipped && baseIRes
          ? {
              localFlipped: true,
              localRefLabel: compareLabel,
              localPrevWinnerShort:
                compPartyMap[baseIRes.leadingPartyId]?.shortName || baseIRes.leadingPartyId,
              localPrevWinnerColor: compPartyMap[baseIRes.leadingPartyId]?.color || '#94a3b8',
              localWinnerShort: partyMap[iRes.leadingPartyId]?.shortName || iRes.leadingPartyId,
              localWinnerColor: partyMap[iRes.leadingPartyId]?.color || '#64748b',
            }
          : {}),
      },
    };
  };

  const resolveDistrictMapData = (
    dId: string
  ): { fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    const dRes = projection.districtResults[dId];
    const baseDRes = (activeArchiveId ? baselineProjection : official2023Projection).districtResults[dId];
    if (!dRes) return null;
    const isLocked = Boolean(districtOverrides[dId]?.isLocked);
    const sorted = [...parties]
      .filter((p) => !p.isOther && (dRes.totalPartyVotes[p.id] || 0) > 0)
      .sort((a, b) => (dRes.totalPartyVotes[b.id] || 0) - (dRes.totalPartyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: dRes.partyShares[p.id] || 0,
      votes: dRes.totalPartyVotes[p.id] || 0,
      seats: dRes.partySeats[p.id] || 0,
      deltaShare: baseDRes
        ? (dRes.partyShares[p.id] || 0) - (baseDRes.partyShares[p.id] || 0)
        : undefined,
    }));
    const topEntries = barEntries.slice(0, 6);
    const challenger = dRes.closestChallengerPartyId
      ? partyMap[dRes.closestChallengerPartyId]
      : undefined;
    const runner = sorted[1];
    const dFlipped = Boolean(baseDRes && baseDRes.leadingPartyId !== dRes.leadingPartyId);
    const isSenateNoVote = dRes.totalValidVotes === 0;
    const isSenateArchive = activeArchiveCfg?.category === 'senate';
    const seatLabelTr = isSenateArchive ? 'senatör' : 'milletvekili';
    const seatLabelEn = isSenateArchive ? 'senators' : 'MPs';
    return {
      fill: isSenateNoVote
        ? '#E2E8F0'
        : getFillColor(
            dRes.leadingPartyId,
            dRes.partyShares,
            baseDRes?.partyShares || {},
            dRes.marginPct,
            dRes.turnout,
            baseDRes?.leadingPartyId
          ),
      isLocked,
      telemetry: {
        id: dId,
        mode: 'parliamentary',
        title: `${dId} · ${dRes.name}`,
        subtitle: isSenateNoVote
          ? lang === 'tr'
            ? 'Bu dönemde senato seçimi yapılmadı'
            : 'No Senate election in this cycle'
          : ilceDrilldownEnabled
          ? lang === 'tr'
            ? `${dRes.mpCount} ${seatLabelTr} · Çift tıkla: ilçeler`
            : `${dRes.mpCount} ${seatLabelEn} · Double-click: districts`
          : `${dRes.mpCount} ${lang === 'tr' ? seatLabelTr : seatLabelEn}`,
        unitBadge: lang === 'tr' ? 'Seçim Çevresi' : 'District',
        registeredVoters: dRes.registeredVoters,
        turnout: dRes.turnout,
        validVotes: dRes.totalValidVotes,
        isLocked,
        leader:
          !isSenateNoVote && partyMap[dRes.leadingPartyId]
            ? {
                shortName: partyMap[dRes.leadingPartyId].shortName,
                color: partyMap[dRes.leadingPartyId].color,
                share: dRes.partyShares[dRes.leadingPartyId] || 0,
              }
            : undefined,
        runnerUp:
          !isSenateNoVote && runner
            ? {
                shortName: runner.shortName,
                color: runner.color,
                share: dRes.partyShares[runner.id] || 0,
              }
            : undefined,
        marginPct: isSenateNoVote ? 0 : dRes.marginPct,
        marginVotes: isSenateNoVote
          ? 0
          : Math.max(
              0,
              (dRes.totalPartyVotes[dRes.leadingPartyId] || 0) -
                (runner ? dRes.totalPartyVotes[runner.id] || 0 : 0)
            ),
        topEntries: isSenateNoVote ? [] : topEntries,
        barEntries: isSenateNoVote ? [] : barEntries,
        mpCount: dRes.mpCount,
        closestChallengerShort: isSenateNoVote ? undefined : challenger?.shortName,
        closestChallengerColor: isSenateNoVote ? undefined : challenger?.color,
        votesToFlipLastSeat: !isSenateNoVote && challenger ? dRes.votesToFlipLastSeat : undefined,
        jointListBadges: isSenateNoVote ? [] : toJointBadges(dRes.activeJointListPairs),
        ...(isCrossCompare && !isSenateNoVote && dFlipped && baseDRes
          ? {
              localFlipped: true,
              localRefLabel: compareLabel,
              localPrevWinnerShort:
                compPartyMap[baseDRes.leadingPartyId]?.shortName || baseDRes.leadingPartyId,
              localPrevWinnerColor: compPartyMap[baseDRes.leadingPartyId]?.color || '#94a3b8',
              localWinnerShort: partyMap[dRes.leadingPartyId]?.shortName || dRes.leadingPartyId,
              localWinnerColor: partyMap[dRes.leadingPartyId]?.color || '#64748b',
            }
          : {}),
      },
    };
  };

  const resolveProvinceMapData = (
    ilId: string
  ): { fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    if (electionMode === 'presidential') {
      const u = activePresRound.provinceResults[ilId];
      if (!u) return null;
      const baseU = activePresBaseRound?.provinceResults[ilId];
      const isFlipped = Boolean(
        baseU &&
          (candSetDiffers
            ? presidentialCamp(u.leadingCandidateId) !== presidentialCamp(baseU.leadingCandidateId)
            : u.leadingCandidateId !== baseU.leadingCandidateId)
      );
      const leaderColor = candMap[u.leadingCandidateId]?.color || '#64748b';
      const sorted = presCandidates
        .filter((c) => !c.isOther && (u.candidateVotes[c.id] || 0) > 0)
        .sort((a, b) => (u.candidateVotes[b.id] || 0) - (u.candidateVotes[a.id] || 0));
      const barEntries = sorted.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        color: c.color,
        share: u.candidateShares[c.id] || 0,
        votes: u.candidateVotes[c.id] || 0,
        deltaShare:
          baseU && baseU.candidateShares[c.id] !== undefined
            ? (u.candidateShares[c.id] || 0) - (baseU.candidateShares[c.id] || 0)
            : undefined,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(presProvinceOverrides[ilId]?.isLocked);
      return {
        fill: getCustomEntityFill(leaderColor, u.marginPct, u.turnout, isFlipped, {
          shares: u.candidateShares,
          baseShares: baseU?.candidateShares,
          runnerUpColor: focusColorById[u.runnerUpCandidateId],
        }),
        isLocked,
        telemetry: {
          id: ilId,
          mode: 'presidential',
          title: `${u.id} · ${u.name}`,
          subtitle: ilceDrilldownEnabled
            ? `${presRoundPrefix}${
                lang === 'tr' ? 'Çift tıkla: ilçeler' : 'Double-click: districts'
              }`
            : presRoundPrefix
            ? presRoundPrefix.replace(/ · $/, '')
            : lang === 'tr'
            ? 'İl geneli'
            : 'Province-wide',
          unitBadge: lang === 'tr' ? 'İl' : 'Province',
          registeredVoters: u.registeredVoters,
          turnout: u.turnout,
          validVotes: u.validVotes,
          isLocked,
          leader: sorted[0]
            ? {
                shortName: sorted[0].shortName,
                color: sorted[0].color,
                share: u.candidateShares[sorted[0].id] || 0,
              }
            : undefined,
          runnerUp: sorted[1]
            ? {
                shortName: sorted[1].shortName,
                color: sorted[1].color,
                share: u.candidateShares[sorted[1].id] || 0,
              }
            : undefined,
          marginPct: u.marginPct,
          marginVotes: u.marginVotes,
          topEntries,
          barEntries,
          presRound: effectivePresRoundView,
          ...(isCrossCompare && isFlipped && baseU
            ? {
                localFlipped: true,
                localRefLabel: compareLabel,
                localPrevWinnerShort:
                  compCandMap[baseU.leadingCandidateId]?.shortName ||
                  baseU.leadingCandidateId.toUpperCase(),
                localPrevWinnerColor:
                  compCandMap[baseU.leadingCandidateId]?.color || '#94a3b8',
                localWinnerShort: candMap[u.leadingCandidateId]?.shortName || u.leadingCandidateId,
                localWinnerColor: leaderColor,
              }
            : {}),
        },
      };
    }

    if (electionMode === 'local') {
      const p = localProjection.provinceResults[ilId];
      if (!p) return null;
      const winP = partyMap[p.winnerPartyId];
      const oldP = partyMap[p.winner2024PartyId];
      const sorted = parties
        .filter((pt) => !pt.isOther && (p.partyVotes[pt.id] || 0) > 0)
        .sort((a, b) => (p.partyVotes[b.id] || 0) - (p.partyVotes[a.id] || 0));
      const barEntries = sorted.map((pt) => ({
        id: pt.id,
        shortName: pt.shortName,
        color: pt.color,
        share: p.partyShares[pt.id] || 0,
        votes: p.partyVotes[pt.id] || 0,
      }));
      const topEntries = barEntries.slice(0, 6);
      const prefix = p.isBuyuksehir
        ? lang === 'tr'
          ? 'Büyükşehir'
          : 'Metro'
        : p.countingBasis === 'merkez_ilce'
        ? lang === 'tr'
          ? 'İl Merkezi'
          : 'Prov Center'
        : lang === 'tr'
        ? 'İl Geneli'
        : 'Prov Wide';
      const isLocked = Boolean(localProvinceOverrides[ilId]?.isLocked);
      return {
        fill: getCustomEntityFill(
          winP?.color || '#64748b',
          p.marginPct,
          p.turnout,
          p.flippedFrom2024,
          {
            shares: p.partyShares,
            runnerUpColor: partyMap[p.runnerUpPartyId]?.color,
          }
        ),
        isLocked,
        telemetry: {
          id: ilId,
          mode: 'local',
          title: `${p.id} · ${p.name}`,
          subtitle: ilceDrilldownEnabled
            ? lang === 'tr'
              ? 'Çift tıkla: ilçe haritası'
              : 'Double-click: districts'
            : prefix,
          unitBadge: prefix,
          registeredVoters: p.registeredVoters,
          turnout: p.turnout,
          validVotes: p.validVotes,
          isLocked,
          leader: winP
            ? {
                shortName: winP.shortName,
                color: winP.color,
                share: p.partyShares[winP.id] || 0,
              }
            : undefined,
          runnerUp: partyMap[p.runnerUpPartyId]
            ? {
                shortName: partyMap[p.runnerUpPartyId].shortName,
                color: partyMap[p.runnerUpPartyId].color,
                share: p.partyShares[p.runnerUpPartyId] || 0,
              }
            : undefined,
          marginPct: p.marginPct,
          marginVotes: p.marginVotes,
          topEntries,
          barEntries,
          localRefLabel:
            localProjection.referenceBaseline === 'current'
              ? lang === 'tr'
                ? 'Mevcut'
                : 'Current'
              : String(localProjection.referenceYear ?? 2024),
          localPrevWinnerShort: oldP?.shortName || p.winner2024PartyId,
          localPrevWinnerColor: oldP?.color || '#94a3b8',
          localWinnerShort: winP?.shortName || p.winnerPartyId,
          localWinnerColor: winP?.color || '#94a3b8',
          localFlipped: p.flippedFrom2024,
          localStatusBadge: activeDefectionByUnit.prov[ilId],
        },
      };
    }

    const pRes = projection.provinceResults[ilId];
    const basePRes = (activeArchiveId ? baselineProjection : official2023Projection).provinceResults[ilId];
    if (!pRes) return null;
    const sorted = [...parties]
      .filter((p) => !p.isOther && (pRes.partyVotes[p.id] || 0) > 0)
      .sort((a, b) => (pRes.partyVotes[b.id] || 0) - (pRes.partyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: pRes.partyShares[p.id] || 0,
      votes: pRes.partyVotes[p.id] || 0,
      seats: pRes.partySeats[p.id] || 0,
      deltaShare: basePRes
        ? (pRes.partyShares[p.id] || 0) - (basePRes.partyShares[p.id] || 0)
        : undefined,
    }));
    const topEntries = barEntries.slice(0, 6);
    const isLocked = Boolean(provinceOverrides[ilId]?.isLocked);
    const runner = sorted[1];
    // For single-district provinces (77 of 81), include district closest challenger info
    const singleDistrict =
      pRes.districtIds.length === 1 ? projection.districtResults[pRes.districtIds[0]] : undefined;
    const challenger = singleDistrict?.closestChallengerPartyId
      ? partyMap[singleDistrict.closestChallengerPartyId]
      : undefined;
    const pFlipped = Boolean(basePRes && basePRes.leadingPartyId !== pRes.leadingPartyId);
    const isSenateNoVote = pRes.totalValidVotes === 0;
    const isSenateArchive = activeArchiveCfg?.category === 'senate';
    const seatLabelTr = isSenateArchive ? 'senatör' : 'milletvekili';
    const seatLabelEn = isSenateArchive ? 'senators' : 'MPs';
    return {
      fill: isSenateNoVote
        ? '#E2E8F0'
        : getFillColor(
            pRes.leadingPartyId,
            pRes.partyShares,
            basePRes?.partyShares || {},
            pRes.marginPct,
            pRes.turnout,
            basePRes?.leadingPartyId
          ),
      isLocked,
      telemetry: {
        id: ilId,
        mode: 'parliamentary',
        title: `${pRes.id} · ${pRes.name}`,
        subtitle: isSenateNoVote
          ? lang === 'tr'
            ? 'Bu dönemde senato seçimi yapılmadı'
            : 'No Senate election in this cycle'
          : ilceDrilldownEnabled
          ? lang === 'tr'
            ? `${pRes.mpCount} ${seatLabelTr} · Çift tıkla: ilçeler`
            : `${pRes.mpCount} ${seatLabelEn} · Double-click: districts`
          : `${pRes.mpCount} ${lang === 'tr' ? seatLabelTr : seatLabelEn}`,
        unitBadge: lang === 'tr' ? 'İl' : 'Province',
        registeredVoters: pRes.registeredVoters,
        turnout: pRes.turnout,
        validVotes: pRes.totalValidVotes,
        isLocked,
        leader:
          !isSenateNoVote && partyMap[pRes.leadingPartyId]
            ? {
                shortName: partyMap[pRes.leadingPartyId].shortName,
                color: partyMap[pRes.leadingPartyId].color,
                share: pRes.partyShares[pRes.leadingPartyId] || 0,
              }
            : undefined,
        runnerUp:
          !isSenateNoVote && runner
            ? {
                shortName: runner.shortName,
                color: runner.color,
                share: pRes.partyShares[runner.id] || 0,
              }
            : undefined,
        marginPct: isSenateNoVote ? 0 : pRes.marginPct,
        marginVotes: isSenateNoVote
          ? 0
          : Math.max(
              0,
              (pRes.partyVotes[pRes.leadingPartyId] || 0) -
                (runner ? pRes.partyVotes[runner.id] || 0 : 0)
            ),
        topEntries: isSenateNoVote ? [] : topEntries,
        barEntries,
        mpCount: pRes.mpCount,
        closestChallengerShort: challenger?.shortName,
        closestChallengerColor: challenger?.color,
        votesToFlipLastSeat: challenger ? singleDistrict?.votesToFlipLastSeat : undefined,
        jointListBadges: toJointBadges(pRes.activeJointListPairs),
        ...(isCrossCompare && pFlipped && basePRes
          ? {
              localFlipped: true,
              localRefLabel: compareLabel,
              localPrevWinnerShort:
                compPartyMap[basePRes.leadingPartyId]?.shortName || basePRes.leadingPartyId,
              localPrevWinnerColor: compPartyMap[basePRes.leadingPartyId]?.color || '#94a3b8',
              localWinnerShort: partyMap[pRes.leadingPartyId]?.shortName || pRes.leadingPartyId,
              localWinnerColor: partyMap[pRes.leadingPartyId]?.color || '#64748b',
            }
          : {}),
      },
    };
  };

  const resolveAbroadCountryMapData = (
    countryId: string
  ): { fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    const baseC = ABROAD_COUNTRY_BY_ID[countryId];
    if (!baseC) return null;

    if (electionMode === 'presidential') {
      const u = activePresRound.abroadCountryResults[countryId];
      if (!u) return null;
      const leaderColor = candMap[u.leadingCandidateId]?.color || '#64748b';
      const sorted = presCandidates
        .filter((c) => !c.isOther && (u.candidateVotes[c.id] || 0) > 0)
        .sort((a, b) => (u.candidateVotes[b.id] || 0) - (u.candidateVotes[a.id] || 0));
      const barEntries = sorted.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        color: c.color,
        share: u.candidateShares[c.id] || 0,
        votes: u.candidateVotes[c.id] || 0,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(presAbroadCountryOverrides[countryId]?.isLocked);
      return {
        fill: getCustomEntityFill(leaderColor, u.marginPct, u.turnout, undefined, {
          shares: u.candidateShares,
          runnerUpColor: focusColorById[u.runnerUpCandidateId],
        }),
        isLocked,
        telemetry: {
          id: countryId,
          mode: 'presidential',
          title: lang === 'tr' ? baseC.nameTr : baseC.nameEn,
          subtitle: `${presRoundPrefix}${baseC.region}`,
          unitBadge: lang === 'tr' ? 'Yurt Dışı' : 'Abroad',
          registeredVoters: u.registeredVoters,
          turnout: u.turnout,
          validVotes: u.validVotes,
          isLocked,
          leader: sorted[0]
            ? {
                shortName: sorted[0].shortName,
                color: sorted[0].color,
                share: u.candidateShares[sorted[0].id] || 0,
              }
            : undefined,
          runnerUp: sorted[1]
            ? {
                shortName: sorted[1].shortName,
                color: sorted[1].color,
                share: u.candidateShares[sorted[1].id] || 0,
              }
            : undefined,
          marginPct: u.marginPct,
          marginVotes: u.marginVotes,
          topEntries,
          barEntries,
          presRound: effectivePresRoundView,
        },
      };
    }

    const cRes = projection.abroadCountryResults[countryId];
    if (!cRes) return null;
    const sorted = [...parties]
      .filter((p) => !p.isOther && (cRes.partyVotes[p.id] || 0) > 0)
      .sort((a, b) => (cRes.partyVotes[b.id] || 0) - (cRes.partyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: cRes.partyShares[p.id] || 0,
      votes: cRes.partyVotes[p.id] || 0,
      deltaShare: (cRes.partyShares[p.id] || 0) - (baseC.partyShares[p.id] || 0),
    }));
    const topEntries = barEntries.slice(0, 6);
    const isLocked = Boolean(abroadCountryOverrides[countryId]?.isLocked);
    const runner = sorted[1];
    return {
      fill: getFillColor(
        cRes.leadingPartyId,
        cRes.partyShares,
        baseC.partyShares,
        cRes.marginPct,
        cRes.turnout
      ),
      isLocked,
      telemetry: {
        id: countryId,
        mode: 'parliamentary',
        title: lang === 'tr' ? cRes.nameTr : cRes.nameEn,
        subtitle: cRes.isCustoms
          ? lang === 'tr'
            ? '46 Gümrük Kapısı'
            : '46 Customs Ports'
          : `${lang === 'tr' ? 'Yurt Dışı' : 'Abroad'} · ${cRes.region}`,
        unitBadge: lang === 'tr' ? 'Ülke' : 'Country',
        registeredVoters: cRes.registeredVoters,
        turnout: cRes.turnout,
        validVotes: cRes.validVotes,
        isLocked,
        leader: partyMap[cRes.leadingPartyId]
          ? {
              shortName: partyMap[cRes.leadingPartyId].shortName,
              color: partyMap[cRes.leadingPartyId].color,
              share: cRes.partyShares[cRes.leadingPartyId] || 0,
            }
          : undefined,
        runnerUp: runner
          ? {
              shortName: runner.shortName,
              color: runner.color,
              share: cRes.partyShares[runner.id] || 0,
            }
          : undefined,
        marginPct: cRes.marginPct,
        marginVotes: cRes.marginVotes,
        topEntries,
        barEntries,
      },
    };
  };

  const zoomedProvResult = zoomedProvinceId
    ? projection.provinceResults[zoomedProvinceId]
    : null;
  const selectedIlceResult =
    activeScope.type === 'ilce' ? projection.ilceResults[activeScope.ilceId] : null;
  const selectedProvResult =
    activeScope.type === 'province'
      ? projection.provinceResults[activeScope.ilId]
      : activeScope.type === 'district'
      ? projection.provinceResults[
          projection.districtResults[activeScope.districtId]?.ilId || ''
        ]
      : selectedIlceResult
      ? projection.provinceResults[selectedIlceResult.ilId]
      : zoomedProvResult;

  const partyColorMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const p of parties) m[p.id] = p.color;
    return m;
  }, [parties]);

  const districtSeatLayout = useMemo(() => {
    if (
      !showSeatCircles ||
      electionMode !== 'parliamentary' ||
      mapLayer !== '87_district' ||
      zoomedProvinceId ||
      isWorldView ||
      !activeDistricts87Geo
    ) {
      return null;
    }
    const units = activeDistricts87Geo.features
      .map((feat) => {
        const dId = feat.properties.id;
        const dRes = projection.districtResults[dId];
        if (!dRes) return null;
        return {
          id: dId,
          ilId: dRes.ilId,
          feature: feat,
          partySeats: dRes.partySeats,
          partyVotes: dRes.totalPartyVotes,
        };
      })
      .filter((u): u is NonNullable<typeof u> => u !== null);

    return computeMapSeatLayouts({
      units,
      projection: (pt) => mapProjection(pt),
      viewportBox: { x: 0, y: 0, w: 980, h: 470 },
      partyColorMap,
      isDistrictLayer: true,
    });
  }, [
    showSeatCircles,
    electionMode,
    mapLayer,
    zoomedProvinceId,
    isWorldView,
    activeDistricts87Geo,
    projection.districtResults,
    mapProjection,
    partyColorMap,
  ]);

  const provinceSeatLayout = useMemo(() => {
    if (
      !showSeatCircles ||
      electionMode !== 'parliamentary' ||
      mapLayer === '87_district' ||
      mapLayer === '973_ilce' ||
      zoomedProvinceId ||
      isWorldView ||
      !activeProvincesGeo
    ) {
      return null;
    }
    const units = activeProvincesGeo.features
      .map((feat) => {
        const ilId = feat.properties.id;
        const pRes = projection.provinceResults[ilId];
        if (!pRes) return null;
        return {
          id: ilId,
          ilId,
          feature: feat,
          partySeats: pRes.partySeats,
          partyVotes: pRes.partyVotes,
        };
      })
      .filter((u): u is NonNullable<typeof u> => u !== null);

    return computeMapSeatLayouts({
      units,
      projection: (pt) => mapProjection(pt),
      viewportBox: { x: 0, y: 0, w: 980, h: 470 },
      partyColorMap,
      isDistrictLayer: false,
    });
  }, [
    showSeatCircles,
    electionMode,
    mapLayer,
    zoomedProvinceId,
    isWorldView,
    activeProvincesGeo,
    projection.provinceResults,
    mapProjection,
    partyColorMap,
  ]);

  const applyHoverCardTransform = (
    cursorX: number,
    cursorY: number,
    containerW: number,
    containerH: number,
    entryCount = 4
  ) => {
    const wrapper = hoverCardWrapperRef.current;
    if (!wrapper) return;
    if (hoverDockedCorner) {
      const left =
        containerW > 0 && cursorX > containerW / 2 ? 14 : Math.max(14, containerW - 324 - 14);
      const top = Math.max(14, containerH - (96 + entryCount * 25) - 14);
      wrapper.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      return;
    }
    const { left, top } = clampHoverPosition(
      cursorX,
      cursorY,
      containerW,
      containerH,
      324,
      96 + entryCount * 25
    );
    wrapper.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  };

  useEffect(() => {
    if (!hovered || !lastHoverCoordsRef.current) return;
    const size = hoverContainerSizeRef.current;
    if (size.width <= 0) return;
    applyHoverCardTransform(
      lastHoverCoordsRef.current.x,
      lastHoverCoordsRef.current.y,
      size.width,
      size.height,
      Math.min(4, hovered.topEntries.length)
    );
  }, [hovered, hoverDockedCorner]);

  const handleHoverEnterOrMove = (
    telemetry: HoverTelemetryData,
    clientX: number,
    clientY: number
  ) => {
    if (lastInputTouchRef.current) return;
    const el = viewportRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const cursorX = clientX - rect.left;
      const cursorY = clientY - rect.top;
      lastHoverCoordsRef.current = { x: cursorX, y: cursorY };
      if (hoverContainerSizeRef.current.width === 0) {
        hoverContainerSizeRef.current = { width: rect.width, height: rect.height };
      }
      applyHoverCardTransform(
        cursorX,
        cursorY,
        hoverContainerSizeRef.current.width || rect.width,
        hoverContainerSizeRef.current.height || rect.height,
        Math.min(4, telemetry.topEntries.length)
      );
    }
    setHovered((prev) => (prev?.id === telemetry.id ? prev : telemetry));
  };

  const selectMapEntity = (
    scope: typeof activeScope,
    telemetry: HoverTelemetryData,
    zoomProvId?: string
  ) => {
    setActiveScope(scope);
    if (lastInputTouchRef.current || (typeof window !== 'undefined' && window.innerWidth < 1024)) {
      setTouchTelemetry({ data: telemetry, zoomProvinceId: zoomProvId });
    }
  };

  const handleExportPng = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('viewBox', '0 0 980 470');
    const rootGroup = clone.querySelector('g');
    if (rootGroup) {
      rootGroup.setAttribute('transform', 'translate(0, 0) scale(1)');
    }

    const slug = zoomedProvinceId
      ? `${(zoomedProvResult?.name || zoomedProvinceId).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-ilce-haritasi`
      : mapLayer === 'abroad_world'
      ? 'yurt-disi-dunya-haritasi'
      : mapLayer === '87_district'
      ? '87-secim-cevresi-haritasi'
      : mapLayer === '81_il'
      ? '81-il-haritasi'
      : '973-ilce-haritasi';

    void renderSvgElementToPngBlob(clone, 2, '#ffffff').then((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `kalkulus-${slug}.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    });
  };

  return (
    <div className="studio-panel flex flex-col overflow-hidden">
      <MapToolbar
        lang={lang}
        t={t}
        electionMode={electionMode}
        activeArchiveId={activeArchiveId}
        activeScope={activeScope}
        zoomedProvinceId={zoomedProvinceId}
        isWorldView={isWorldView}
        mapLayer={mapLayer}
        mapColorMode={mapColorMode}
        mapFocusEntityId={mapFocusEntityId}
        effectiveFocusId={effectiveFocusId}
        focusEntityList={focusEntityList}
        hasRunoff={hasRunoff}
        presRoundView={presRoundView}
        activePresBaseRound={Boolean(activePresBaseRound)}
        ilceDrilldownEnabled={ilceDrilldownEnabled}
        showSeatCircles={showSeatCircles}
        hoverDockedCorner={hoverDockedCorner}
        isMapReady={isMapReady}
        provCount={provCount}
        distCount={Object.keys(projection.districtResults).length || 87}
        ilceCount={
          (electionMode === 'presidential'
            ? Object.keys(presidentialProjection.round1.ilceResults).length
            : electionMode === 'local'
            ? Object.keys(localProjection.ilceResults).length
            : Object.keys(projection.ilceResults).length) || 973
        }
        compareLabel={compareLabel}
        referenceBaseline={localProjection.referenceBaseline}
        referenceYear={localProjection.referenceYear}
        selectedProvResult={selectedProvResult ?? null}
        selectedDistrictName={
          activeScope.type === 'district'
            ? projection.districtResults[activeScope.districtId]?.name
            : undefined
        }
        selectedIlceResult={selectedIlceResult ?? null}
        setActiveScope={setActiveScope}
        setZoomedProvinceId={setZoomedProvinceId}
        setMapLayer={setMapLayer}
        setMapColorMode={setMapColorMode}
        setMapFocusEntityId={setMapFocusEntityId}
        setPresRoundView={setPresRoundView}
        setShowSeatCircles={setShowSeatCircles}
        setHoverDockedCorner={setHoverDockedCorner}
        handleExportPng={handleExportPng}
        multiSelectMode={multiSelectMode}
        selectionCount={multiSelCount}
        setMultiSelectMode={setMultiSelectMode}
        customProvinceCount={hasCustomMapChanges(customMapConfig) ? 1 : 0}
        onOpenCustomProvinces={() => {
          setCustomProvInitialIlceIds(undefined);
          setCustomProvInitialName(undefined);
          setCustomProvInitialAction('create');
          setCustomProvModalOpen(true);
        }}
        brushMode={brushMode}
        onToggleBrushMode={handleToggleBrushMode}
      />

      {brushMode && !isWorldView && electionMode === 'parliamentary' && (
        <DistrictBrushBar
          lang={lang}
          districtResults={projection.districtResults}
          parties={parties}
          targetDistrictId={brushTargetDistrictId}
          brushTool={brushTool}
          onSelectTargetDistrict={setBrushTargetDistrictId}
          onChangeTool={setBrushTool}
          onClose={handleToggleBrushMode}
        />
      )}

      {(multiSelectMode || hasMultiSel) && !brushMode && !isWorldView && (
        <CustomSelectionBar
          lang={lang}
          customSelection={customSelection}
          provinceResults={activeProvinceResults}
          districtResults={projection.districtResults}
          ilceResults={activeIlceResults}
          provincesGeo={activeProvincesGeo}
          ilceDrilldownEnabled={ilceDrilldownEnabled}
          onToggleProvince={toggleCustomSelectionProvince}
          onToggleDistrict={toggleCustomSelectionDistrict}
          onToggleIlce={toggleCustomSelectionIlce}
          onSetSelection={setCustomSelection}
          onClear={clearCustomSelection}
          onOpenInfographic={() => {
            window.dispatchEvent(new CustomEvent('kalkulus:open-infographic-selection'));
          }}
          onReassignSelectionToExisting={() => {
            const selProvSet = new Set(customSelection.provinceIds);
            const selDistSet = new Set(customSelection.districtIds || []);
            const expanded = new Set<string>(customSelection.ilceIds);
            for (const iRes of Object.values(activeIlceResults)) {
              if (
                selProvSet.has(iRes.ilId) ||
                (iRes.districtId && selDistSet.has(iRes.districtId))
              ) {
                expanded.add(iRes.id);
              }
            }
            setCustomProvInitialIlceIds(Array.from(expanded));
            setCustomProvInitialName(undefined);
            setCustomProvInitialAction('reassign');
            setCustomProvModalOpen(true);
          }}
          onCreateProvinceFromSelection={() => {
            const selProvSet = new Set(customSelection.provinceIds);
            const selDistSet = new Set(customSelection.districtIds || []);
            const expanded = new Set<string>(customSelection.ilceIds);
            for (const iRes of Object.values(activeIlceResults)) {
              if (
                selProvSet.has(iRes.ilId) ||
                (iRes.districtId && selDistSet.has(iRes.districtId))
              ) {
                expanded.add(iRes.id);
              }
            }
            const suggestedName =
              customSelection.provinceIds.length >= 2 && customSelection.ilceIds.length === 0
                ? customSelection.provinceIds
                    .slice(0, 3)
                    .map((pid) => activeProvinceResults[pid]?.name || pid)
                    .join('–')
                : undefined;
            setCustomProvInitialIlceIds(Array.from(expanded));
            setCustomProvInitialName(suggestedName);
            setCustomProvInitialAction('create');
            setCustomProvModalOpen(true);
          }}
        />
      )}

      {electionMode === 'parliamentary' &&
        projection.jointListSummary &&
        projection.jointListSummary.length > 0 && (
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 bg-[#F4F5F7] border border-[#090A0F]/25 text-micro font-mono">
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
                    style={{ backgroundColor: src?.color || '#64748b' }}
                  />
                  <span>{src?.shortName || js.sourcePartyId}</span>
                  <span className="text-slate-400">→</span>
                  <span
                    className="w-2 h-2 inline-block shrink-0"
                    style={{ backgroundColor: tgt?.color || '#64748b' }}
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

      {/* Main Vector Map Canvas (No cluttered text labels on provinces/districts!) */}
      <div
        ref={viewportRef}
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        className="relative w-full studio-map-grid overflow-hidden select-none"
        {...pointerHandlers}
      >
        {!isMapReady ? (
          <div className="h-[300px] sm:h-[460px] flex items-center justify-center text-body text-slate-500">
            {lang === 'tr' ? 'Harita vektörleri yükleniyor...' : 'Loading map vectors...'}
          </div>
        ) : (
          <svg
            ref={svgRef}
            viewBox="0 0 980 470"
            className={`w-full h-auto block ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            onMouseLeave={() => setHovered(null)}
            onMouseMove={(e) => {
              if (lastInputTouchRef.current || isDragging) {
                if (hovered) setHovered(null);
                return;
              }
              const tag = (e.target as SVGElement).tagName;
              if (tag !== 'path' && tag !== 'rect') {
                if (hovered) setHovered(null);
              }
            }}
          >
            <g
              transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
              style={{ transformOrigin: 'center center' }}
            >
              {/* CASE 0: Abroad World Map + KKTC & Gümrük Kapıları Insets */}
              {isWorldView && worldGeo ? (
                <AbroadWorldMapSvg
                  worldGeo={worldGeo}
                  worldPathGenerator={worldPathGenerator}
                  resolveAbroadCountryMapData={resolveAbroadCountryMapData}
                  activeScope={activeScope}
                  isDragging={isDragging}
                  lang={lang}
                  selectMapEntity={selectMapEntity}
                  handleHoverEnterOrMove={handleHoverEnterOrMove}
                />
              ) : zoomedProvinceId && activeIlcelerGeo ? (
                <g>
                  {(activeProvincesGeo?.features || [])
                    .filter((f) => f.properties.id !== zoomedProvinceId)
                    .map((f) => (
                      <path
                        key={`ctx-${f.properties.id}`}
                        d={provincePathMap.get(f.properties.id) || ''}
                        fill="#dfe3ea"
                        fillRule="evenodd"
                        stroke="#cbd5e1"
                        strokeWidth={0.7}
                        className="pointer-events-none"
                      />
                    ))}

                  {activeIlcelerGeo.features
                    .filter((f) => f.properties.ilId === zoomedProvinceId)
                    .map((feat, idx) => {
                      const ilceId = feat.properties.id;
                      const view = resolveIlceMapData(ilceId);
                      if (!view) return null;

                      const isSelected =
                        activeScope.type === 'ilce' && activeScope.ilceId === ilceId;
                      const parentIlId = feat.properties.ilId || activeIlceResults[ilceId]?.ilId;
                      const ilceDistId =
                        feat.properties.districtId || projection.ilceResults[ilceId]?.districtId;
                      const isMultiSelected =
                        multiIlceSet.has(ilceId) ||
                        Boolean(ilceDistId && multiDistSet.has(ilceDistId)) ||
                        Boolean(parentIlId && multiProvSet.has(parentIlId));

                      return (
                        <path
                          key={`${ilceId}-${idx}`}
                          d={ilcePathMap.get(ilceId) || pathGenerator(feat as any) || ''}
                          fill={view.fill}
                          fillOpacity={hasMultiSel && !isMultiSelected ? 0.25 : 1}
                          fillRule="evenodd"
                          stroke={isMultiSelected || isSelected ? '#090a0f' : view.isLocked ? '#f59e0b' : '#090a0f'}
                          strokeWidth={isMultiSelected || isSelected ? 2.8 : view.isLocked ? 2.4 : 1.75}
                          strokeLinejoin="round"
                          className="cursor-pointer transition-opacity hover:opacity-85"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isDragging) return;
                            if (multiSelectMode || e.shiftKey) {
                              toggleCustomSelectionIlce(ilceId, parentIlId);
                              return;
                            }
                            selectMapEntity({ type: 'ilce', ilceId }, view.telemetry);
                          }}
                          onMouseMove={(e) => {
                            if (isDragging) return;
                            handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                          }}
                        />
                      );
                    })}
                </g>
              ) : mapLayer === '973_ilce' && activeIlcelerGeo ? (
                /* CASE 2: Full Turkey 973 İlçe Polygons Map */
                <g>
                  {activeIlcelerGeo.features.map((feat, idx) => {
                    const ilceId = feat.properties.id;
                    const view = resolveIlceMapData(ilceId);
                    if (!view) return null;

                    const isSelected =
                      activeScope.type === 'ilce' && activeScope.ilceId === ilceId;
                    const parentIlId = feat.properties.ilId || activeIlceResults[ilceId]?.ilId;
                    const ilceDistId =
                      feat.properties.districtId || projection.ilceResults[ilceId]?.districtId;
                    const isMultiSelected =
                      multiIlceSet.has(ilceId) ||
                      Boolean(ilceDistId && multiDistSet.has(ilceDistId)) ||
                      Boolean(parentIlId && multiProvSet.has(parentIlId));

                    const isBrushTarget =
                      brushMode && Boolean(brushTargetDistrictId && ilceDistId === brushTargetDistrictId);

                    return (
                      <path
                        key={`${ilceId}-${idx}`}
                        d={ilcePathMap.get(ilceId) || ''}
                        fill={view.fill}
                        fillOpacity={
                          brushMode
                            ? isBrushTarget
                              ? 1
                              : 0.72
                            : hasMultiSel && !isMultiSelected
                            ? 0.25
                            : 1
                        }
                        fillRule="evenodd"
                        stroke={
                          isBrushTarget || isMultiSelected || isSelected
                            ? '#090a0f'
                            : view.isLocked
                            ? '#f59e0b'
                            : '#ffffff'
                        }
                        strokeWidth={isBrushTarget ? 1.2 : isMultiSelected || isSelected ? 1.5 : 0.3}
                        className="cursor-pointer hover:opacity-85"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDragging) return;
                          if (brushMode) {
                            if (e.altKey || brushTool === 'pick') {
                              if (ilceDistId) setBrushTargetDistrictId(ilceDistId);
                              setBrushTool('paint');
                              return;
                            }
                            if (brushTool === 'new_district') {
                              const newId = createBrushDistrict(ilceId);
                              if (newId) setBrushTargetDistrictId(newId);
                              setBrushTool('paint');
                              return;
                            }
                            if (brushTargetDistrictId) {
                              paintIlceToDistrict(ilceId, brushTargetDistrictId);
                            }
                            return;
                          }
                          if (multiSelectMode || e.shiftKey) {
                            toggleCustomSelectionIlce(ilceId, parentIlId);
                            return;
                          }
                          selectMapEntity({ type: 'ilce', ilceId }, view.telemetry);
                        }}
                        onMouseMove={(e) => {
                          if (isDragging) return;
                          handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                        }}
                      />
                    );
                  })}
                  {/* Crisp Region Borders Overlay */}
                  {((electionMode === 'parliamentary' && activeDistricts87Geo ? activeDistricts87Geo : activeProvincesGeo)?.features || []).map((bFeat) => (
                      <path
                        key={`dborder-${bFeat.properties.id}`}
                        d={
                          (electionMode === 'parliamentary' && activeDistricts87Geo
                            ? districtPathMap.get(bFeat.properties.id)
                            : provincePathMap.get(bFeat.properties.id)) || ''
                        }
                        fill="none"
                      stroke="#090a0f"
                      strokeWidth={0.75}
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  ))}
                </g>
              ) : electionMode === 'parliamentary' && mapLayer === '87_district' && activeDistricts87Geo ? (
                /* CASE 3 (Default): Unified 87 Electoral Regions (Dissolved from İlçeler, Zero Clutter, No Labels) */
                <g>
                  {activeDistricts87Geo.features.map((feat) => {
                    const dId = feat.properties.id;
                    const view = resolveDistrictMapData(dId);
                    if (!view) return null;

                    const isSelected =
                      activeScope.type === 'district' && activeScope.districtId === dId;
                    const distIlId = projection.districtResults[dId]?.ilId;
                    const isSplitProvince = Boolean(
                      distIlId && (projection.provinceResults[distIlId]?.districtIds.length ?? 1) > 1
                    );
                    const isMultiSelected =
                      multiDistSet.has(dId) || Boolean(distIlId && multiProvSet.has(distIlId));

                    return (
                      <path
                        key={dId}
                        d={districtPathMap.get(dId) || ''}
                        fill={view.fill}
                        fillOpacity={hasMultiSel && !isMultiSelected ? 0.25 : 1}
                        fillRule="evenodd"
                        stroke={isMultiSelected || isSelected ? '#090a0f' : view.isLocked ? '#f59e0b' : '#090a0f'}
                        strokeWidth={isMultiSelected || isSelected ? 2.2 : view.isLocked ? 1.8 : 0.65}
                        strokeLinejoin="round"
                        tabIndex={0}
                        role="button"
                        aria-label={view.telemetry.title}
                        className="cursor-pointer transition-opacity hover:opacity-85 focus:outline-none focus-visible:opacity-85"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectMapEntity(
                              { type: 'district', districtId: dId },
                              view.telemetry,
                              distIlId
                            );
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDragging) return;
                          if ((multiSelectMode || e.shiftKey) && distIlId) {
                            if (isSplitProvince) {
                              toggleCustomSelectionDistrict(dId, distIlId);
                            } else {
                              toggleCustomSelectionProvince(distIlId);
                            }
                            return;
                          }
                          selectMapEntity(
                            { type: 'district', districtId: dId },
                            view.telemetry,
                            distIlId
                          );
                        }}
                        onDoubleClick={() => {
                          if (!ilceDrilldownEnabled) return;
                          const ilId = projection.districtResults[dId]?.ilId;
                          if (ilId) setZoomedProvinceId(ilId);
                        }}
                        onMouseMove={(e) => {
                          if (isDragging) return;
                          handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                        }}
                      />
                    );
                  })}

                  {showSeatCircles && districtSeatLayout && (
                    <MapSeatCirclesLayer
                      layout={districtSeatLayout}
                      lang={lang}
                      activeScope={activeScope}
                      hoveredId={hovered?.id}
                      isDragging={isDragging}
                      ilceDrilldownEnabled={ilceDrilldownEnabled}
                      resolveDistrictMapData={resolveDistrictMapData}
                      selectMapEntity={selectMapEntity}
                      setZoomedProvinceId={setZoomedProvinceId}
                      handleHoverEnterOrMove={handleHoverEnterOrMove}
                    />
                  )}
                </g>
              ) : activeProvincesGeo ? (
                /* CASE 4: Provinces Vector Map (No Text Labels) */
                <g>
                  {activeProvincesGeo.features.map((feat) => {
                    const ilId = feat.properties.id;
                    const view = resolveProvinceMapData(ilId);
                    if (!view) return null;

                    const isSelected =
                      activeScope.type === 'province' && activeScope.ilId === ilId;
                    const isMultiSelected = multiProvSet.has(ilId);
                    const isPartialMultiSelected = !isMultiSelected && multiPartialProvSet.has(ilId);

                    return (
                      <path
                        key={ilId}
                        d={provincePathMap.get(ilId) || ''}
                        fill={view.fill}
                        fillOpacity={
                          hasMultiSel
                            ? isMultiSelected
                              ? 1
                              : isPartialMultiSelected
                              ? 0.65
                              : 0.25
                            : 1
                        }
                        fillRule="evenodd"
                        stroke={
                          isMultiSelected || isPartialMultiSelected || isSelected
                            ? '#090a0f'
                            : view.isLocked
                            ? '#f59e0b'
                            : '#090a0f'
                        }
                        strokeDasharray={isPartialMultiSelected ? '4 2' : undefined}
                        strokeWidth={isMultiSelected || isPartialMultiSelected || isSelected ? 2.2 : view.isLocked ? 1.8 : 0.65}
                        strokeLinejoin="round"
                        tabIndex={0}
                        role="button"
                        aria-label={view.telemetry.title}
                        className="cursor-pointer transition-opacity hover:opacity-85 focus:outline-none focus-visible:opacity-85"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectMapEntity({ type: 'province', ilId }, view.telemetry, ilId);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDragging) return;
                          if (multiSelectMode || e.shiftKey) {
                            toggleCustomSelectionProvince(ilId);
                            return;
                          }
                          selectMapEntity({ type: 'province', ilId }, view.telemetry, ilId);
                        }}
                        onDoubleClick={() => {
                          if (ilceDrilldownEnabled) setZoomedProvinceId(ilId);
                        }}
                        onMouseMove={(e) => {
                          if (isDragging) return;
                          handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                        }}
                      />
                    );
                  })}

                  {electionMode === 'parliamentary' && showSeatCircles && provinceSeatLayout && (
                    <g className="pointer-events-none">
                      {provinceSeatLayout.clusters.map((cluster) => (
                        <g key={`seats-${cluster.id}`}>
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
                              strokeWidth={0.65}
                            />
                          ))}
                        </g>
                      ))}
                    </g>
                  )}
                </g>
              ) : null}
            </g>
          </svg>
        )}

        {/* Map Zoom Controls Overlay (Top Right) */}
        <div className="absolute top-2.5 right-2.5 flex items-center bg-white border-[1.5px] border-[#090A0F] shadow-[2px_2px_0px_rgba(9,10,15,0.12)] z-10">
          <button
            onClick={zoomIn}
            className="p-2.5 sm:p-1.5 border-r border-[#090A0F] hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title="Yakınlaş"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={zoomOut}
            className="p-2.5 sm:p-1.5 border-r border-[#090A0F] hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title="Uzaklaş"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={resetView}
            className="p-2.5 sm:p-1.5 hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title="Görünümü Sıfırla"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* High-Contrast Monochrome Telemetry Hover Card (Desktop Hover, Ref-Positioned) */}
        {hovered && !lastInputTouchRef.current && (
          <div
            ref={hoverCardWrapperRef}
            className="absolute top-0 left-0 z-20 pointer-events-none will-change-transform"
          >
            <MapHoverCard
              data={hovered}
              lang={lang}
              cursorPos={null}
              containerSize={hoverContainerSizeRef.current}
              dockedCorner={hoverDockedCorner}
              externalPositioning={true}
            />
          </div>
        )}
      </div>

      {/* Docked Mobile/Touch Tap Telemetry Sheet */}
      {touchTelemetry && (
        <MapHoverCard
          data={touchTelemetry.data}
          lang={lang}
          cursorPos={null}
          containerSize={hoverContainerSizeRef.current}
          dockedCorner={true}
          dockedMobileSheet={true}
          onCloseSheet={() => setTouchTelemetry(null)}
          onEditUnit={onEditUnitMobile}
          onZoomProvince={
            ilceDrilldownEnabled && touchTelemetry.zoomProvinceId && !zoomedProvinceId
              ? () => {
                  setZoomedProvinceId(touchTelemetry.zoomProvinceId!);
                  setTouchTelemetry(null);
                }
              : undefined
          }
        />
      )}

      <MapLegend
        lang={lang}
        electionMode={electionMode}
        mapColorMode={mapColorMode}
        mapLayer={mapLayer}
        mapFocusEntityId={mapFocusEntityId}
        effectiveFocusId={effectiveFocusId}
        focusEntityList={focusEntityList}
        focusColorById={focusColorById}
        parties={parties}
        presCandidates={presCandidates}
        zoomedProvinceId={zoomedProvinceId}
        ilceDrilldownEnabled={ilceDrilldownEnabled}
      />

      {customProvModalOpen && (
        <React.Suspense fallback={null}>
          <CustomProvincesModal
            isOpen={customProvModalOpen}
            onClose={() => {
              setCustomProvModalOpen(false);
              setCustomProvInitialIlceIds(undefined);
              setCustomProvInitialName(undefined);
            }}
            initialIlceIds={customProvInitialIlceIds}
            initialName={customProvInitialName}
            initialAction={customProvInitialAction}
            onCreatedFromSelection={() => {
              clearCustomSelection();
              setCustomProvInitialIlceIds(undefined);
              setCustomProvInitialName(undefined);
              setCustomProvInitialAction('create');
            }}
            onStartDistrictBrush={() => {
              if (!brushMode) handleToggleBrushMode();
            }}
          />
        </React.Suspense>
      )}
    </div>
  );
};
