import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  ARCHIVE_ELECTIONS,
  getArchiveComparisonLabel,
  isArchiveAbroadUiEnabled,
  isArchiveIlceDrilldownEnabled,
} from '../data/archiveRegistry';
import { getCachedBaseline, getCachedLocalBaseline } from '../data/baselineCache';
import { applyCustomMapToBaseline, hasCustomMapChanges } from '../utils/customProvinces';
import { translations } from '../i18n/translations';
import { getStudioDict } from '../i18n/studio';
import { useElectionStore } from '../store/useElectionStore';
import { computeMapSeatLayouts } from '../utils/seatCirclesGeometry';
import { renderSvgElementToPngBlob } from '../utils/svgExport';
import { clampHoverPosition, HoverTelemetryData, MapHoverCard } from './MapHoverCard';
import { CustomSelectionBar } from './map/CustomSelectionBar';
import { DistrictBrushBar, type DistrictBrushTool } from './map/DistrictBrushBar';
import { MapLegend } from './map/MapLegend';
import { MapToolbar } from './map/MapToolbar';
import { MapVectorCanvas } from './map/MapVectorCanvas';
import { createMapEntityResolvers } from './map/mapEntityResolvers';
import { useMapGeoLayers } from './map/useMapGeoLayers';
import { useMapPanZoom } from './map/useMapPanZoom';
import { hasCustomSelection } from '../utils/customSelection';
import type { CustomProvinceActionMode } from './CustomProvincesModal';

const CustomProvincesModal = React.lazy(() =>
  import('./CustomProvincesModal').then((m) => ({ default: m.CustomProvincesModal }))
);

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
  const st = getStudioDict(lang);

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
          pFeat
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
        baseGeo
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
      map.set(feat.properties.id, pathGenerator(feat) || '');
    }
    return map;
  }, [activeIlcelerGeo, pathGenerator]);

  const provincePathMap = useMemo(() => {
    if (!activeProvincesGeo) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const feat of activeProvincesGeo.features) {
      map.set(feat.properties.id, pathGenerator(feat) || '');
    }
    return map;
  }, [activeProvincesGeo, pathGenerator]);

  const districtPathMap = useMemo(() => {
    if (!activeDistricts87Geo) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const feat of activeDistricts87Geo.features) {
      map.set(feat.properties.id, pathGenerator(feat) || '');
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
        worldGeo
      );
    }
    return geoPath().projection(proj);
  }, [worldGeo]);

  const {
    resolveIlceMapData,
    resolveDistrictMapData,
    resolveProvinceMapData,
    resolveAbroadCountryMapData,
  } = createMapEntityResolvers({
    lang,
    electionMode,
    activeArchiveId,
    mapColorMode,
    mapFocusEntityId,
    effectiveFocusId,
    focusEntityList,
    focusColorById,
    parties,
    partyMap,
    allianceMap,
    presCandidates,
    candMap,
    compPartyMap,
    compCandMap,
    candSetDiffers,
    effectivePresRoundView,
    ilceDrilldownEnabled,
    isCrossCompare,
    presRoundPrefix,
    compareLabel,
    activeArchiveCfg,
    activePresRound,
    activePresBaseRound,
    projection,
    baselineProjection,
    official2023Projection,
    localProjection,
    localDefections,
    provinceOverrides,
    districtOverrides,
    ilceOverrides,
    abroadCountryOverrides,
    presProvinceOverrides,
    presIlceOverrides,
    presAbroadCountryOverrides,
    localProvinceOverrides,
    localIlceOverrides,
  });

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
              {st.jointListsLabel}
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
                    ({js.districtCount} {st.districtShort})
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
            {st.loadingVectors}
          </div>
        ) : (
          <MapVectorCanvas
            svgRef={svgRef}
            lang={lang}
            electionMode={electionMode}
            activeScope={activeScope}
            mapLayer={mapLayer}
            zoomedProvinceId={zoomedProvinceId}
            isWorldView={isWorldView}
            worldGeo={worldGeo}
            worldPathGenerator={worldPathGenerator}
            activeProvincesGeo={activeProvincesGeo}
            activeDistricts87Geo={activeDistricts87Geo}
            activeIlcelerGeo={activeIlcelerGeo}
            provincePathMap={provincePathMap}
            districtPathMap={districtPathMap}
            ilcePathMap={ilcePathMap}
            pathGenerator={pathGenerator}
            pan={pan}
            zoom={zoom}
            isDragging={isDragging}
            lastInputTouchRef={lastInputTouchRef}
            hovered={hovered}
            setHovered={setHovered}
            hasMultiSel={hasMultiSel}
            multiSelectMode={multiSelectMode}
            multiProvSet={multiProvSet}
            multiDistSet={multiDistSet}
            multiIlceSet={multiIlceSet}
            multiPartialProvSet={multiPartialProvSet}
            brushMode={brushMode}
            brushTool={brushTool}
            setBrushTool={setBrushTool}
            brushTargetDistrictId={brushTargetDistrictId}
            setBrushTargetDistrictId={setBrushTargetDistrictId}
            paintIlceToDistrict={paintIlceToDistrict}
            createBrushDistrict={createBrushDistrict}
            ilceDrilldownEnabled={ilceDrilldownEnabled}
            showSeatCircles={showSeatCircles}
            districtSeatLayout={districtSeatLayout}
            provinceSeatLayout={provinceSeatLayout}
            projection={projection}
            activeIlceResults={activeIlceResults}
            resolveIlceMapData={resolveIlceMapData}
            resolveDistrictMapData={resolveDistrictMapData}
            resolveProvinceMapData={resolveProvinceMapData}
            resolveAbroadCountryMapData={resolveAbroadCountryMapData}
            selectMapEntity={selectMapEntity}
            handleHoverEnterOrMove={handleHoverEnterOrMove}
            toggleCustomSelectionProvince={toggleCustomSelectionProvince}
            toggleCustomSelectionDistrict={toggleCustomSelectionDistrict}
            toggleCustomSelectionIlce={toggleCustomSelectionIlce}
            setZoomedProvinceId={setZoomedProvinceId}
          />
        )}

        {/* Map Zoom Controls Overlay (Top Right) */}
        <div className="absolute top-2.5 right-2.5 flex items-center bg-white border-[1.5px] border-[#090A0F] shadow-[2px_2px_0px_rgba(9,10,15,0.12)] z-10">
          <button
            onClick={zoomIn}
            className="p-2.5 sm:p-1.5 border-r border-[#090A0F] hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title={st.zoomIn}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={zoomOut}
            className="p-2.5 sm:p-1.5 border-r border-[#090A0F] hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title={st.zoomOut}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={resetView}
            className="p-2.5 sm:p-1.5 hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors"
            title={st.resetView}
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
