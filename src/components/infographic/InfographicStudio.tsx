import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Image as ImageIcon,
  LayoutGrid,
  Map as MapIcon,
  Palette,
  RefreshCw,
  RotateCcw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  ARCHIVE_ELECTIONS,
  getArchiveComparisonLabel,
  isArchiveAbroadUiEnabled,
  isArchiveIlceDrilldownEnabled,
} from '../../data/archiveRegistry';
import {
  GeoCollection,
  getCachedGeoLayer,
  loadDistricts87Geo,
  loadIlcelerGeo,
  loadProvincesGeo,
  loadWorldCountriesGeo,
} from '../../data/geoCache';
import { preloadAllPartyLogos } from '../../data/partyLogoCache';
import { resolveCandidateLogo } from '../../data/presidentialDefaults';
import { useElectionStore } from '../../store/useElectionStore';
import { computeOfficialArchiveProjection } from '../../store/storeHelpers';
import type { ArchiveElectionId } from '../../types/election';
import {
  COMPARISON_ARCHIVE_OPTIONS,
  ResolvedComparisonArchive,
  buildComparisonInfographicModel,
  getComparisonOptionLabel,
  getDefaultComparisonArchiveId,
} from './comparisonInfographicData';
import { buildDynamicArchiveGeo } from '../../utils/geoDissolve';
import { getCachedBaseline } from '../../data/baselineCache';
import {
  applyCustomMapToBaseline,
  getCustomMapCacheKey,
  hasCustomMapChanges,
} from '../../utils/customProvinces';
import {
  copySvgElementAsPng,
  downloadSvgElement,
  downloadSvgElementAsPng,
} from '../../utils/svgExport';
import { InfographicSvgCanvas } from './InfographicSvgCanvas';
import { CustomSelectionBar } from '../map/CustomSelectionBar';
import {
  formatCustomSelectionLabel,
  formatSelectionRegionTitle,
  getEffectiveSelectionIds,
  hasCustomSelection,
} from '../../utils/customSelection';
import {
  buildDefaultInfographicTexts,
  buildInfographicDataModel,
} from './infographicData';
import {
  InfographicAspect,
  InfographicConfig,
  InfographicDensity,
  InfographicFontPreset,
  InfographicGrouping,
  InfographicMapColor,
  InfographicMapLayer,
  InfographicParliamentStyle,
  InfographicPresRoundMode,
  InfographicTemplate,
  InfographicTheme,
  InfographicTitleAlign,
} from './infographicTypes';

export const InfographicStudio: React.FC = () => {
  const {

    lang,
    activeArchiveId,
    baselineId,
    customBaseline,
    archiveComparisonId,
    archivePresSelfBaselineProjection,
    archivePresComparisonProjection,
    electionMode,
    parties,
    alliances,
    projection,
    baselineProjection,
    official2023Projection,
    presCandidates,
    presRoundView,
    presidentialProjection,
    localProjection,
    localDefections,
    customProvinces,
    ilceReassignments,
    customDistrictSplits,
    autoSplitLargeProvinces,
    customSelection,
    toggleCustomSelectionProvince,
    toggleCustomSelectionDistrict,
    toggleCustomSelectionIlce,
    setCustomSelection,
    clearCustomSelection,
} = useElectionStore(
  useShallow((s) => ({
    lang: s.lang,
    activeArchiveId: s.activeArchiveId,
    baselineId: s.baselineId,
    customBaseline: s.customBaseline,
    archiveComparisonId: s.archiveComparisonId,
    archivePresSelfBaselineProjection: s.archivePresSelfBaselineProjection,
    archivePresComparisonProjection: s.archivePresComparisonProjection,
    electionMode: s.electionMode,
    parties: s.parties,
    alliances: s.alliances,
    projection: s.projection,
    baselineProjection: s.baselineProjection,
    official2023Projection: s.official2023Projection,
    presCandidates: s.presCandidates,
    presRoundView: s.presRoundView,
    presidentialProjection: s.presidentialProjection,
    localProjection: s.localProjection,
    localDefections: s.localDefections,
    customProvinces: s.customProvinces,
    ilceReassignments: s.ilceReassignments,
    customDistrictSplits: s.customDistrictSplits,
    autoSplitLargeProvinces: s.autoSplitLargeProvinces,
    customSelection: s.customSelection,
    toggleCustomSelectionProvince: s.toggleCustomSelectionProvince,
    toggleCustomSelectionDistrict: s.toggleCustomSelectionDistrict,
    toggleCustomSelectionIlce: s.toggleCustomSelectionIlce,
    setCustomSelection: s.setCustomSelection,
    clearCustomSelection: s.clearCustomSelection,
  }))
);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [provincesGeo, setProvincesGeo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('provinces')
  );
  const [districts87Geo, setDistricts87Geo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('districts87')
  );
  const [ilcelerGeo, setIlcelerGeo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('ilceler')
  );
  const [worldGeo, setWorldGeo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('world')
  );
  const [logosLoadedTick, setLogosLoadedTick] = useState(0);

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

  const distCount = Object.keys(projection.districtResults).length || 87;
  const ilceCount = Object.keys(activeIlceResults).length || 973;

  const hasCustomSel = hasCustomSelection(customSelection);
  const provincesByRegion = useMemo(() => {
    const map: Record<string, string[]> = {};
    const base = getCachedBaseline(baselineId, customBaseline);
    for (const p of base.provinces) {
      if (!p.region) continue;
      if (!map[p.region]) map[p.region] = [];
      map[p.region].push(p.id);
    }
    return map;
  }, [baselineId, customBaseline]);

  const customSelectionLabel = useMemo(() => {
    if (!hasCustomSel) return '';
    const pNames: Record<string, string> = {};
    for (const [id, p] of Object.entries(activeProvinceResults)) pNames[id] = p.name;
    const iNames: Record<string, string> = {};
    for (const [id, i] of Object.entries(activeIlceResults)) iNames[id] = i.name;
    const dNames: Record<string, string> = {};
    for (const [id, d] of Object.entries(projection.districtResults)) dNames[id] = d.name;
    return formatCustomSelectionLabel(customSelection, pNames, iNames, lang, dNames);
  }, [hasCustomSel, customSelection, activeProvinceResults, activeIlceResults, projection.districtResults, lang]);

  const customRegionTitle = useMemo(() => {
    if (!hasCustomSel) return '';
    const provinceNames: Record<string, string> = {};
    for (const [id, p] of Object.entries(activeProvinceResults)) provinceNames[id] = p.name;
    const ilceNames: Record<string, string> = {};
    for (const [id, i] of Object.entries(activeIlceResults)) ilceNames[id] = i.name;
    const districtNames: Record<string, string> = {};
    for (const [id, d] of Object.entries(projection.districtResults)) districtNames[id] = d.name;
    return formatSelectionRegionTitle({
      sel: customSelection,
      provinceNames,
      ilceNames,
      lang,
      districtNames,
      provincesByRegion,
    });
  }, [hasCustomSel, customSelection, activeProvinceResults, activeIlceResults, projection.districtResults, lang, provincesByRegion]);

  const customScopeSubtitle = useMemo(() => {
    if (!hasCustomSel) return '';
    const eff = getEffectiveSelectionIds(
      customSelection,
      activeIlceResults,
      projection.districtResults
    );
    const parts: string[] = [];
    if (eff.provinceIds.length > 0) {
      parts.push(lang === 'tr' ? `${eff.provinceIds.length} İl` : `${eff.provinceIds.length} Prov.`);
    }
    if (eff.districtIds.length > 0) {
      parts.push(lang === 'tr' ? `${eff.districtIds.length} Çevre` : `${eff.districtIds.length} Dist.`);
    }
    if (eff.ilceIds.length > 0) {
      parts.push(lang === 'tr' ? `${eff.ilceIds.length} İlçe` : `${eff.ilceIds.length} İlçe`);
    }
    const unitSummary = parts.join(' · ');
    if (electionMode === 'parliamentary') {
      const hasWholeUnits = eff.provinceIds.length > 0 || eff.districtIds.length > 0;
      if (hasWholeUnits) {
        let seatSum = 0;
        for (const pid of eff.provinceIds) {
          seatSum += projection.provinceResults[pid]?.mpCount ?? 0;
        }
        for (const did of eff.districtIds) {
          seatSum += projection.districtResults[did]?.mpCount ?? 0;
        }
        return lang === 'tr'
          ? `${unitSummary} · ${seatSum} MV · D'Hondt`
          : `${unitSummary} · ${seatSum} MPs · D'Hondt`;
      }
      return lang === 'tr' ? `${unitSummary} · Seçili Bölge` : `${unitSummary} · Selected Region`;
    }
    return lang === 'tr' ? `Seçili Bölge · ${unitSummary}` : `Selected Region · ${unitSummary}`;
  }, [hasCustomSel, customSelection, activeIlceResults, projection.districtResults, projection.provinceResults, electionMode, lang]);

  const activeArchiveCfg = activeArchiveId ? ARCHIVE_ELECTIONS[activeArchiveId] : undefined;
  const isPresReferendum = electionMode === 'presidential' && activeArchiveCfg?.category === 'referendum';
  const isPresR2Archive = activeArchiveId === '2023_pres_r2';
  const presCanHaveRunoff =
    electionMode === 'presidential' &&
    !isPresReferendum &&
    !isPresR2Archive &&
    presidentialProjection.decidedInRound === 2;

  const resolveTexts = (
    roundMode: InfographicPresRoundMode = presCanHaveRunoff ? presRoundView : 'round1',
    useCustomScope = false
  ) => {
    const effectiveRound: InfographicPresRoundMode = presCanHaveRunoff ? roundMode : 'round1';
    const base = buildDefaultInfographicTexts(
      electionMode,
      effectiveRound,
      localProjection.referenceBaseline,
      lang,
      distCount
    );
    const applyRegion = (result: typeof base) => {
      if (!useCustomScope || !customRegionTitle) return result;
      return {
        ...result,
        title: `${customRegionTitle} · ${result.title}`,
        subtitle: customScopeSubtitle || result.subtitle,
      };
    };
    if (!activeArchiveId) return applyRegion(base);
    const cfg = ARCHIVE_ELECTIONS[activeArchiveId];
    if (!cfg) return applyRegion(base);
    const presSubtitle =
      isPresR2Archive || effectiveRound === 'round2'
        ? lang === 'tr'
          ? 'Cumhurbaşkanlığı Seçimi · 2. Tur · 81 İl + Yurt Dışı'
          : 'Presidential Election · Round 2 · 81 Provinces + Abroad'
        : effectiveRound === 'combined'
        ? lang === 'tr'
          ? 'Cumhurbaşkanlığı Seçimi · 1. ve 2. Tur · 81 İl + Yurt Dışı'
          : 'Presidential Election · Round 1 & 2 · 81 Provinces + Abroad'
        : lang === 'tr'
        ? 'Cumhurbaşkanlığı Seçimi · 1. Tur · 81 İl + Yurt Dışı'
        : 'Presidential Election · Round 1 · 81 Provinces + Abroad';
    return applyRegion({
      ...base,
      title: lang === 'tr' ? cfg.dateLabelTr : cfg.dateLabelEn,
      subtitle:
        electionMode === 'parliamentary'
          ? lang === 'tr'
            ? `${distCount} Seçim Çevresi · ${projection.totalSeatsAllocated || 600} MV · D'Hondt`
            : `${distCount} Districts · ${projection.totalSeatsAllocated || 600} MPs · D'Hondt`
          : cfg.category === 'referendum'
          ? lang === 'tr'
            ? '%50+1 Halk Oylaması · 81 İl + Yurt Dışı'
            : '50%+1 Constitutional Referendum · 81 Provinces + Abroad'
          : cfg.category === 'presidential'
          ? presSubtitle
          : base.subtitle,
    });
  };

  const initialTexts = useMemo(
    () => resolveTexts(presCanHaveRunoff ? presRoundView : 'round1', hasCustomSel),
    [
      activeArchiveId,
      electionMode,
      presRoundView,
      presCanHaveRunoff,
      isPresR2Archive,
      localProjection.referenceBaseline,
      lang,
      distCount,
      projection.totalSeatsAllocated,
      hasCustomSel,
      customRegionTitle,
      customScopeSubtitle,
    ]
  );

  const [config, setConfig] = useState<InfographicConfig>(() => ({
    template: 'wiki_sheet',
    theme: 'wiki_light',
    aspect: '16:10',
    grouping: 'party',
    presRoundMode: presCanHaveRunoff ? presRoundView : 'round1',
    mapLayer: electionMode === 'parliamentary' ? '87_district' : '81_il',
    mapColorMode: 'leader',
    spotlightProvinceId: '34',
    selectionScope: hasCustomSelection(customSelection) ? 'custom' : 'all',
    selectionMapFraming: 'crop',
    minVoteCutoffPct: 0.5,
    showMap: true,
    showSeatCircles: true,
    showIstanbulInset: false,
    showPartyLogos: true,
    showVisualSummary: true,
    showTable: true,
    showDeltaColumn: true,
    showSeatBars: true,
    showWatermark: true,
    title: initialTexts.title,
    subtitle: initialTexts.subtitle,
    footerNote: initialTexts.footerNote,
    showTopRibbon: true,
    transparentBg: false,
    showPctColumn: true,
    showPrimaryStatColumn: true,
    parliamentSummaryStyle: 'hemicycle',
    fontPreset: 'editorial',
    titleScale: 1,
    titleAlign: 'left',
    paddingDensity: 'normal',
  }));

  type StudioTab = 'layout' | 'map' | 'style' | 'text';
  const [activeTab, setActiveTab] = useState<StudioTab>('layout');
  const [exportScale, setExportScale] = useState<1 | 2 | 3>(2);
  const [copiedBanner, setCopiedBanner] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [customTextsEdited, setCustomTextsEdited] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const prevMassDistrictRef = useRef(false);
  const comparisonCacheRef = useRef<Map<ArchiveElectionId, ResolvedComparisonArchive>>(new Map());
  const [comparisonArchiveData, setComparisonArchiveData] =
    useState<ResolvedComparisonArchive | null>(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const effectiveComparisonId: ArchiveElectionId =
    config.comparisonArchiveId ?? getDefaultComparisonArchiveId(electionMode, activeArchiveId);

  const loadComparisonArchive = (id: ArchiveElectionId) => {
    const cached = comparisonCacheRef.current.get(id);
    if (cached) {
      setComparisonError(null);
      setComparisonArchiveData(cached);
      return () => {};
    }
    let cancelled = false;
    setComparisonLoading(true);
    setComparisonError(null);
    void computeOfficialArchiveProjection(id)
      .then((res) => {
        comparisonCacheRef.current.set(id, res);
        if (!cancelled) setComparisonArchiveData(res);
      })
      .catch(() => {
        if (!cancelled) {
          setComparisonArchiveData(null);
          setComparisonError(
            lang === 'tr'
              ? 'Karşılaştırma seçimi verisi yüklenemedi.'
              : 'Failed to load comparison election data.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setComparisonLoading(false);
      });
    return () => {
      cancelled = true;
    };
  };

  useEffect(() => {
    if (config.template !== 'comparison') return;
    return loadComparisonArchive(effectiveComparisonId);
  }, [config.template, effectiveComparisonId]);

  useEffect(() => {
    const isMassSplit = distCount > 120;
    if (isMassSplit !== prevMassDistrictRef.current) {
      prevMassDistrictRef.current = isMassSplit;
      setConfig((prev) => ({ ...prev, showSeatCircles: !isMassSplit }));
    }
  }, [distCount]);

  useEffect(() => {
    if (!comparisonArchiveData) return;
    const { parties: cmpParties, presCandidates: cmpCands } = comparisonArchiveData.cfg;
    const pById = Object.fromEntries(cmpParties.map((p) => [p.id, p]));
    void preloadAllPartyLogos([
      ...cmpParties,
      ...(cmpCands ?? []),
      ...(cmpCands ?? []).map((c) => resolveCandidateLogo(c, pById)),
    ]).then(() => {
      setLogosLoadedTick((t) => t + 1);
    });
  }, [comparisonArchiveData]);

  // Preload SVG party & candidate logos into base64 cache so Canvas PNG & SVG export stay crisp
  useEffect(() => {
    const partyById = Object.fromEntries(parties.map((p) => [p.id, p]));
    void preloadAllPartyLogos([
      ...parties,
      ...presCandidates,
      ...presCandidates.map((c) => resolveCandidateLogo(c, partyById)),
    ]).then(() => {
      setLogosLoadedTick((t) => t + 1);
    });
  }, [parties, presCandidates]);

  const provCount = Object.keys(activeProvinceResults).length || 81;
  const ilceDrilldownEnabled = isArchiveIlceDrilldownEnabled(activeArchiveId);
  const abroadUiEnabled = isArchiveAbroadUiEnabled(activeArchiveId);

  const isCustomScopeActive = config.selectionScope === 'custom' && hasCustomSel;
  const textContextKey = `${activeArchiveId ?? ''}|${electionMode}|${
    presCanHaveRunoff ? presRoundView : 'round1'
  }|${localProjection.referenceBaseline}|${lang}|${isCustomScopeActive ? customRegionTitle : ''}|${
    isCustomScopeActive ? customScopeSubtitle : ''
  }`;
  const lastTextContextRef = useRef(textContextKey);

  // Auto-sync title/subtitle/layer defaults when election mode, archive, round, or region selection changes cleanly
  useEffect(() => {
    const nextPresRound: InfographicPresRoundMode = presCanHaveRunoff ? presRoundView : 'round1';
    const texts = resolveTexts(nextPresRound, isCustomScopeActive);
    const provKeys = Object.keys(activeProvinceResults);
    const contextChanged = lastTextContextRef.current !== textContextKey;
    if (contextChanged) {
      lastTextContextRef.current = textContextKey;
      setCustomTextsEdited(false);
    }
    const shouldSyncTexts = contextChanged || !customTextsEdited;
    setConfig((prev) => {
      const defaultLayer = electionMode === 'parliamentary' ? '87_district' : '81_il';
      const invalidAbroad = prev.mapLayer === 'abroad_world' && (!abroadUiEnabled || electionMode === 'local');
      const invalidIlce =
        (prev.mapLayer === '973_ilce' || prev.mapLayer === 'dual_il_ilce') && !ilceDrilldownEnabled;
      const invalidDistrict = prev.mapLayer === '87_district' && electionMode !== 'parliamentary';
      const resetInvalidColorMode =
        (prev.mapColorMode === 'alliance' && electionMode !== 'parliamentary') ||
        (prev.mapColorMode === 'flips' &&
          (electionMode === 'parliamentary' ||
            (electionMode === 'presidential' && (!presCanHaveRunoff || nextPresRound === 'round1'))));
      return {
        ...prev,
        presRoundMode: nextPresRound,
        mapColorMode: resetInvalidColorMode ? 'leader' : prev.mapColorMode,
        ...(shouldSyncTexts
          ? {
              title: texts.title,
              subtitle: texts.subtitle,
              footerNote: texts.footerNote,
            }
          : {}),
        spotlightProvinceId:
          provKeys.length > 0 && prev.spotlightProvinceId && !activeProvinceResults[prev.spotlightProvinceId]
            ? provKeys.includes('06')
              ? '06'
              : provKeys[0]
            : prev.spotlightProvinceId,
        mapLayer: invalidAbroad || invalidIlce || invalidDistrict ? defaultLayer : prev.mapLayer,
      };
    });
  }, [
    activeArchiveId,
    electionMode,
    presRoundView,
    presCanHaveRunoff,
    isPresR2Archive,
    localProjection.referenceBaseline,
    lang,
    distCount,
    provCount,
    ilceDrilldownEnabled,
    abroadUiEnabled,
    projection.totalSeatsAllocated,
    activeProvinceResults,
    textContextKey,
    customTextsEdited,
  ]);

  const customMapConfig = useMemo(
    () => ({
      customProvinces,
      ilceReassignments,
      customDistrictSplits,
      autoSplitLargeProvinces,
    }),
    [customProvinces, ilceReassignments, customDistrictSplits, autoSplitLargeProvinces]
  );
  const customMapKey = useMemo(() => getCustomMapCacheKey(customMapConfig), [customMapConfig]);
  const hasCustomMap = hasCustomMapChanges(customMapConfig);

  const needDynamicGeo = Boolean(
    activeArchiveId &&
      (ARCHIVE_ELECTIONS[activeArchiveId]?.districtOverrides ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.ilceMergeMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.districtMergeMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.districtRenameMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.provinceMergeMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.ilceProvinceOverrides ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.customDistricts?.length)
  );

  // Automatically enable custom selection framing when user selects units on the map
  const prevHasCustomSelRef = useRef(hasCustomSel);
  useEffect(() => {
    if (!prevHasCustomSelRef.current && hasCustomSel) {
      setConfig((prev) => ({
        ...prev,
        selectionScope: 'custom',
        selectionMapFraming: prev.selectionMapFraming ?? 'crop',
      }));
    } else if (prevHasCustomSelRef.current && !hasCustomSel) {
      setConfig((prev) => ({ ...prev, selectionScope: 'all' }));
    }
    prevHasCustomSelRef.current = hasCustomSel;
  }, [hasCustomSel]);

  // Lazy-fetch required GeoJSON boundaries from shared cache
  useEffect(() => {
    if (!provincesGeo) {
      loadProvincesGeo()
        .then(setProvincesGeo)
        .catch(() => {});
    }
    if (
      ((electionMode === 'parliamentary' &&
        (config.mapLayer === '87_district' || config.mapLayer === 'dual_il_ilce' || config.mapLayer === '973_ilce')) ||
        (config.selectionScope === 'custom' && (customSelection.districtIds?.length ?? 0) > 0)) &&
      !districts87Geo
    ) {
      loadDistricts87Geo()
        .then(setDistricts87Geo)
        .catch(() => {});
    }
    const comparisonArchiveCfg =
      config.template === 'comparison' ? ARCHIVE_ELECTIONS[effectiveComparisonId] : undefined;
    const comparisonNeedsIlceGeo = Boolean(
      comparisonArchiveCfg &&
        (comparisonArchiveCfg.ilceMergeMap ||
          comparisonArchiveCfg.provinceMergeMap ||
          comparisonArchiveCfg.ilceProvinceOverrides ||
          comparisonArchiveCfg.districtOverrides ||
          comparisonArchiveCfg.districtMergeMap ||
          comparisonArchiveCfg.customDistricts?.length)
    );
    if (
      (config.mapLayer === '973_ilce' ||
        config.mapLayer === 'dual_il_ilce' ||
        config.template === 'dual_summary' ||
        config.template === 'province_spotlight' ||
        comparisonNeedsIlceGeo ||
        hasCustomMap ||
        (config.selectionScope === 'custom' &&
          (customSelection.ilceIds.length > 0 || (customSelection.districtIds?.length ?? 0) > 0)) ||
        (electionMode === 'parliamentary' && config.mapLayer === '87_district' && needDynamicGeo) ||
        (config.mapLayer === '81_il' &&
          Boolean(
            activeArchiveId &&
              (ARCHIVE_ELECTIONS[activeArchiveId]?.provinceMergeMap ||
                ARCHIVE_ELECTIONS[activeArchiveId]?.ilceProvinceOverrides)
          ))) &&
      !ilcelerGeo
    ) {
      loadIlcelerGeo()
        .then(setIlcelerGeo)
        .catch(() => {});
    }
    if (electionMode !== 'local' && config.mapLayer === 'abroad_world' && !worldGeo) {
      loadWorldCountriesGeo()
        .then(setWorldGeo)
        .catch(() => {});
    }
  }, [
    activeArchiveId,
    effectiveComparisonId,
    electionMode,
    config.mapLayer,
    config.template,
    config.selectionScope,
    customSelection.ilceIds.length,
    customSelection.districtIds?.length,
    customProvinces.length,
    hasCustomMap,
    needDynamicGeo,
    provincesGeo,
    districts87Geo,
    ilcelerGeo,
    worldGeo,
  ]);

  const resolvedCustomBaseline = useMemo(() => {
    if (!hasCustomMap) return null;
    const raw =
      activeArchiveId && customBaseline
        ? customBaseline
        : getCachedBaseline(baselineId, customBaseline);
    return applyCustomMapToBaseline(raw, customMapConfig);
  }, [hasCustomMap, activeArchiveId, baselineId, customBaseline, customMapConfig]);

  const {
    provincesGeo: activeProvincesGeo,
    districts87Geo: activeDistricts87Geo,
    ilcelerGeo: activeIlcelerGeo,
  } = useMemo(
    () =>
      buildDynamicArchiveGeo({
        archiveId: activeArchiveId,
        customProvinces,
        resolvedCustomBaseline,
        customMapCacheKey: customMapKey,
        provincesGeo,
        districts87Geo,
        ilcelerGeo,
      }),
    [
      activeArchiveId,
      customProvinces,
      resolvedCustomBaseline,
      customMapKey,
      provincesGeo,
      districts87Geo,
      ilcelerGeo,
    ]
  );

  const comparisonGeo = useMemo(() => {
    if (config.template !== 'comparison') return null;
    return buildDynamicArchiveGeo({
      archiveId: effectiveComparisonId,
      customProvinces: [],
      resolvedCustomBaseline: null,
      customMapCacheKey: '',
      provincesGeo,
      districts87Geo,
      ilcelerGeo,
    });
  }, [config.template, effectiveComparisonId, provincesGeo, districts87Geo, ilcelerGeo]);

  const activeBaselineProjection = activeArchiveId ? baselineProjection : official2023Projection;

  const isPresSelfModified = useMemo(() => {
    if (!archivePresSelfBaselineProjection) return false;
    const baseById = new Map(
      archivePresSelfBaselineProjection.round1.candidateSummaries.map((s) => [s.candidateId, s.share])
    );
    return presidentialProjection.round1.candidateSummaries.some(
      (s) => Math.abs(s.share - (baseById.get(s.candidateId) ?? 0)) >= 0.05
    );
  }, [archivePresSelfBaselineProjection, presidentialProjection]);

  const activePresBaseline = activeArchiveId
    ? archiveComparisonId !== 'self'
      ? archivePresComparisonProjection
      : isPresSelfModified
      ? archivePresSelfBaselineProjection
      : null
    : null;
  const presComparisonLabel = activeArchiveId
    ? getArchiveComparisonLabel(archiveComparisonId, lang, activeArchiveCfg?.deltaLabelTr ?? 'Resmi')
    : undefined;

  const dataModel = useMemo(
    () =>
      buildInfographicDataModel({
        config,
        lang,
        electionMode,
        parties,
        alliances,
        projection,
        baselineProjection: activeBaselineProjection,
        presCandidates,
        presRoundView,
        presidentialProjection,
        presBaselineProjection: activePresBaseline,
        presComparisonLabel,
        localProjection,
        localDefections,
        activeArchiveId,
        customSelection,
      }),
    [
      config,
      lang,
      electionMode,
      parties,
      alliances,
      projection,
      activeBaselineProjection,
      presCandidates,
      presRoundView,
      presidentialProjection,
      activePresBaseline,
      presComparisonLabel,
      localProjection,
      localDefections,
      activeArchiveId,
      customSelection,
    ]
  );

  const finalDataModel = useMemo(() => {
    if (
      config.template !== 'comparison' ||
      !comparisonArchiveData ||
      comparisonArchiveData.cfg.id !== effectiveComparisonId
    ) {
      return dataModel;
    }
    return {
      ...dataModel,
      comparison: buildComparisonInfographicModel({
        archiveId: effectiveComparisonId,
        pastResult: comparisonArchiveData,
        currentModel: dataModel,
        config,
        customSelection,
        electionMode,
        lang,
        currentProjection: projection,
        currentLocalProjection: localProjection,
        currentPresidentialProjection: presidentialProjection,
        presRoundView,
      }),
    };
  }, [
    dataModel,
    config,
    comparisonArchiveData,
    effectiveComparisonId,
    customSelection,
    electionMode,
    lang,
    projection,
    localProjection,
    presidentialProjection,
    presRoundView,
  ]);

  const provinceList = useMemo(
    () =>
      Object.values(activeProvinceResults)
        .map((p) => ({ id: p.id, name: p.name }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    [activeProvinceResults]
  );

  const handleSelectTemplate = (template: InfographicTemplate) => {
    setConfig((prev) => ({
      ...prev,
      template,
      ...(template === 'comparison'
        ? {
            comparisonArchiveId:
              prev.comparisonArchiveId ??
              getDefaultComparisonArchiveId(electionMode, activeArchiveId),
            mapLayer: prev.mapLayer === 'dual_il_ilce' || prev.mapLayer === 'abroad_world' ? '81_il' : prev.mapLayer,
          }
        : {}),
    }));
  };

  const handleSelectPresRoundMode = (mode: InfographicPresRoundMode) => {
    const nextMode: InfographicPresRoundMode = presCanHaveRunoff ? mode : 'round1';
    const texts = resolveTexts(nextMode, isCustomScopeActive);
    setCustomTextsEdited(false);
    setConfig((prev) => ({
      ...prev,
      presRoundMode: nextMode,
      mapColorMode:
        prev.mapColorMode === 'flips' && nextMode === 'round1' ? 'leader' : prev.mapColorMode,
      title: texts.title,
      subtitle: texts.subtitle,
    }));
  };

  const handleSyncTexts = () => {
    const texts = resolveTexts(
      presCanHaveRunoff ? config.presRoundMode ?? presRoundView : 'round1',
      isCustomScopeActive
    );
    setCustomTextsEdited(false);
    setConfig((prev) => ({ ...prev, ...texts }));
  };

  const THEME_DEFAULT_BG: Record<InfographicTheme, string> = {
    wiki_light: '#FFFFFF',
    kalkulus_dark: '#090A0F',
    editorial_paper: '#FAF7F0',
    broadcast_slate: '#0D1522',
  };
  const exportBg: string | null = config.transparentBg
    ? null
    : config.customBgColor?.trim() || THEME_DEFAULT_BG[config.theme] || '#FFFFFF';

  const handleUploadCustomLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1_048_576) {
      setLogoError(
        lang === 'tr' ? 'Logo en fazla 1 MB olmalıdır.' : 'Logo must be 1 MB or smaller.'
      );
      return;
    }
    setLogoError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setConfig((p) => ({ ...p, customLogoDataUri: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetStyle = () => {
    setLogoError(null);
    setConfig((p) => ({
      ...p,
      theme: 'wiki_light',
      customBgColor: undefined,
      customAccentColor: undefined,
      transparentBg: false,
      showTopRibbon: true,
      customLogoDataUri: undefined,
      fontPreset: 'editorial',
      titleScale: 1,
      titleAlign: 'left',
      paddingDensity: 'normal',
      showWatermark: true,
    }));
  };
  const slugBase =
    electionMode === 'presidential'
      ? `kalkulus-${electionMode}-${isPresR2Archive ? 'round2' : config.presRoundMode ?? 'round1'}-${config.template}`
      : `kalkulus-${electionMode}-${config.template}`;

  const exportBlocked =
    !provincesGeo ||
    (config.template === 'dual_summary' && !ilcelerGeo) ||
    (config.template === 'comparison' && (comparisonLoading || !comparisonArchiveData));

  const handleDownloadPng = async () => {
    if (!svgRef.current || exportBlocked) return;
    setIsExporting(true);
    setExportError(null);
    try {
      await downloadSvgElementAsPng(svgRef.current, `${slugBase}-${exportScale}x.png`, exportScale, exportBg);
    } catch {
      setExportError(
        lang === 'tr'
          ? 'PNG oluşturulamadı. Mobil tarayıcıda 3x dikey dışa aktarma bellek sınırını aşabilir; 2x veya SVG deneyin.'
          : 'PNG export failed. 3x vertical exports may exceed mobile canvas limits; try 2x or SVG.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current || exportBlocked) return;
    setExportError(null);
    downloadSvgElement(svgRef.current, `${slugBase}.svg`);
  };

  const handleCopyClipboard = async () => {
    if (!svgRef.current || exportBlocked) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const ok = await copySvgElementAsPng(svgRef.current, exportScale, exportBg);
      if (ok) {
        setCopiedBanner(true);
        setTimeout(() => setCopiedBanner(false), 2000);
      } else {
        setExportError(
          lang === 'tr'
            ? 'Tarayıcı panoya PNG kopyalamayı engelledi. Lütfen PNG İndir kullanın.'
            : 'Clipboard PNG copy was blocked by your browser. Please use Download PNG.'
        );
      }
    } catch {
      setExportError(
        lang === 'tr'
          ? 'Panoya kopyalama başarısız oldu. Lütfen PNG İndir kullanın.'
          : 'Failed to copy to clipboard. Please use Download PNG.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
      {/* Left Studio Controls Column (reordered below preview on mobile) */}
      <div className="order-2 lg:order-1 lg:col-span-4 studio-panel p-4 sm:p-5 space-y-4">
        <div className="border-b-[1.5px] border-[#090A0F] pb-3 flex items-center justify-between">
          <div>
            <div className="eyebrow">{lang === 'tr' ? 'Görsel Üretimi' : 'Graphic Generator'}</div>
            <h2 className="text-heading font-bold text-[#090A0F]">
              {lang === 'tr' ? 'İnfografik Stüdyo' : 'Infographic Studio'}
            </h2>
          </div>
          <ImageIcon className="w-5 h-5 text-[#090A0F]" />
        </div>

        {/* 4-Tab Monochrome Studio Navigation */}
        <div
          className="grid grid-cols-4 border-[1.5px] border-[#090A0F] bg-white text-[11px] font-bold"
          role="tablist"
        >
          {(
            [
              ['layout', lang === 'tr' ? 'Düzen' : 'Layout', LayoutGrid],
              ['map', lang === 'tr' ? 'Harita' : 'Map', MapIcon],
              ['style', lang === 'tr' ? 'Stil' : 'Style', Palette],
              ['text', lang === 'tr' ? 'Metin' : 'Text', Type],
            ] as [StudioTab, string, React.FC<{ className?: string }>][]
          ).map(([tabId, label, Icon], idx) => (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={activeTab === tabId}
              onClick={() => setActiveTab(tabId)}
              className={`py-2 px-1 flex flex-col sm:flex-row items-center justify-center gap-1 transition-colors ${
                idx > 0 ? 'border-l border-[#090A0F]' : ''
              } ${
                activeTab === tabId
                  ? 'bg-[#090A0F] text-white'
                  : 'text-[#090A0F] hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: LAYOUT & DATA */}
        {activeTab === 'layout' && (
          <div className="space-y-4">
            {/* Template Picker */}
            <div>
              <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {lang === 'tr' ? 'Şablon Düzeni' : 'Template Layout'}
              </label>
              <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-micro font-bold">
                {(
                  [
                    ['wiki_sheet', lang === 'tr' ? 'Tam Sayfa' : 'Full Sheet'],
                    ['top_cards', lang === 'tr' ? 'Üst Kartlar' : 'Top Cards'],
                    ['dual_summary', lang === 'tr' ? 'İkili Özet' : 'Dual Summary'],
                    ['province_spotlight', lang === 'tr' ? 'İl Sonucu' : 'Province'],
                    ['comparison', lang === 'tr' ? 'Karşılaştırma (Geçmiş Seçim)' : 'Comparison (Past Election)'],
                  ] as [InfographicTemplate, string][]
                ).map(([tId, label], idx) => (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => handleSelectTemplate(tId)}
                    className={`py-2 px-1.5 text-center transition-colors ${
                      idx === 4 ? 'col-span-2 border-t border-[#090A0F]' : ''
                    } ${idx < 4 && idx % 2 === 1 ? 'border-l border-[#090A0F]' : ''} ${
                      idx >= 2 && idx < 4 ? 'border-t border-[#090A0F]' : ''
                    } ${
                      config.template === tId
                        ? 'bg-[#090A0F] text-white'
                        : 'bg-white text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Past Election Picker for Comparison Template */}
            {config.template === 'comparison' && (
              <div className="border-[1.5px] border-[#090A0F] bg-slate-50/70 p-2.5 space-y-1.5">
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-700">
                  {lang === 'tr' ? 'Karşılaştırılacak Geçmiş Seçim' : 'Compare With Past Election'}
                </label>
                <select
                  value={effectiveComparisonId}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      comparisonArchiveId: e.target.value as ArchiveElectionId,
                    }))
                  }
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium bg-white"
                >
                  {COMPARISON_ARCHIVE_OPTIONS.map((id) => (
                    <option key={id} value={id}>
                      {getComparisonOptionLabel(id, lang)}
                    </option>
                  ))}
                </select>
                {comparisonLoading && (
                  <p className="text-[11px] font-mono text-slate-500">
                    {lang === 'tr' ? 'Seçim arşivi yükleniyor...' : 'Loading election archive...'}
                  </p>
                )}
              </div>
            )}

            {/* Presidential Round Switcher */}
            {electionMode === 'presidential' && !isPresReferendum && (
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Cumhurbaşkanlığı Turu' : 'Presidential Round'}
                </label>
                <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-micro font-bold">
                  {(
                    [
                      ['round1', lang === 'tr' ? '1. Tur' : 'Round 1', isPresR2Archive],
                      ['round2', lang === 'tr' ? '2. Tur' : 'Round 2', !presCanHaveRunoff],
                      ['combined', lang === 'tr' ? '1. + 2. Tur' : 'R1 + R2', !presCanHaveRunoff],
                    ] as [InfographicPresRoundMode, string, boolean][]
                  ).map(([rId, label, disabled], idx) => {
                    const active = isPresR2Archive
                      ? rId === 'round2'
                      : (config.presRoundMode ?? 'round1') === rId;
                    return (
                      <button
                        key={rId}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectPresRoundMode(rId)}
                        className={`py-1.5 px-1.5 text-center transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          active
                            ? 'bg-[#090A0F] text-white'
                            : disabled
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                {!presCanHaveRunoff && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    {isPresR2Archive
                      ? lang === 'tr'
                        ? 'Bu arşiv yalnızca 2. tur sonucunu içerir.'
                        : 'This archive contains Round 2 only.'
                      : lang === 'tr'
                      ? '1. turda %50+1 geçildiği için 2. tur devre dışı.'
                      : 'Decided in Round 1 (50%+1 reached).'}
                  </p>
                )}
              </div>
            )}

            {/* Aspect Ratio */}
            <div>
              <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {lang === 'tr' ? 'En-Boy Oranı' : 'Aspect Ratio'}
              </label>
              <select
                value={config.aspect}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, aspect: e.target.value as InfographicAspect }))
                }
                className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
              >
                <option value="16:10">16:10 (1600×1000)</option>
                <option value="16:9">16:9 (1600×900 · X/Web)</option>
                <option value="4:5">4:5 (1200×1500 · Portre)</option>
                <option value="1:1">1:1 (1200×1200 · Kare)</option>
                <option value="9:16">9:16 (1080×1920 · Reels/Story)</option>
              </select>
            </div>

            {/* Grouping & Parliament Summary Visual */}
            {electionMode === 'parliamentary' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    {lang === 'tr' ? 'Gruplama' : 'Grouping'}
                  </label>
                  <select
                    value={config.grouping}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, grouping: e.target.value as InfographicGrouping }))
                    }
                    className="w-full studio-input border-[#090A0F] px-2 py-1.5 text-body font-medium"
                  >
                    <option value="party">{lang === 'tr' ? 'Parti Bazlı' : 'By Party'}</option>
                    <option value="alliance">{lang === 'tr' ? 'İttifak Blokları' : 'By Alliance'}</option>
                  </select>
                </div>

                {config.template !== 'province_spotlight' &&
                  config.template !== 'top_cards' &&
                  config.template !== 'dual_summary' &&
                  config.template !== 'comparison' && (
                  <div>
                    <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      {lang === 'tr' ? 'Meclis Görünümü' : 'Parliament Style'}
                    </label>
                    <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                      {(
                        [
                          ['hemicycle', lang === 'tr' ? 'Yarım' : 'Arc'],
                          ['bar', lang === 'tr' ? 'Bar' : 'Bar'],
                        ] as [InfographicParliamentStyle, string][]
                      ).map(([st, lbl], idx) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setConfig((p) => ({ ...p, parliamentSummaryStyle: st }))}
                          className={`py-1.5 transition-colors ${
                            idx > 0 ? 'border-l border-[#090A0F]' : ''
                          } ${
                            (config.parliamentSummaryStyle ?? 'hemicycle') === st
                              ? 'bg-[#090A0F] text-white'
                              : 'bg-white text-[#090A0F] hover:bg-slate-100'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Row / Card Cap & Decimal Precision */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Parti / Satır Limiti' : 'Row / Card Cap'}
                </label>
                <select
                  value={config.maxRows ?? 0}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    setConfig((p) => ({ ...p, maxRows: n > 0 ? n : undefined }));
                  }}
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
                >
                  <option value={0}>{lang === 'tr' ? 'Otomatik' : 'Auto'}</option>
                  <option value={4}>Top 4</option>
                  <option value={6}>Top 6</option>
                  <option value={8}>Top 8</option>
                  <option value={10}>Top 10</option>
                  <option value={12}>Top 12</option>
                </select>
              </div>

              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Ondalık Basamak' : 'Decimals'}
                </label>
                <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-micro font-mono font-bold">
                  {([1, 2] as const).map((dec, idx) => {
                    const current =
                      config.decimalPlaces ?? (electionMode === 'presidential' ? 2 : 1);
                    return (
                      <button
                        key={dec}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, decimalPlaces: dec }))}
                        className={`py-1.5 transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          current === dec
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {dec === 1 ? '0.0%' : '0.00%'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Cutoff Filter */}
            <div>
              <div className="flex items-center justify-between text-micro font-bold uppercase tracking-wider text-slate-600 mb-1">
                <span>{lang === 'tr' ? 'Alt Sınır (Diğer)' : 'Cutoff Filter'}</span>
                <span className="font-mono text-[#090A0F]">
                  %{config.minVoteCutoffPct.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={3}
                step={0.5}
                value={config.minVoteCutoffPct}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, minVoteCutoffPct: parseFloat(e.target.value) }))
                }
                className="studio-slider w-full"
              />
            </div>

            {/* Visible Modules & Table Columns */}
            <div className="space-y-2 pt-2 border-t border-[#090A0F]/15">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {lang === 'tr' ? 'Modüller & Sütunlar' : 'Modules & Columns'}
              </div>
              <div className="grid grid-cols-2 gap-2 text-micro font-medium">
                {(
                  [
                    ['showMap', lang === 'tr' ? 'Harita Modülü' : 'Show Map', Boolean(config.showMap)],
                    [
                      'showVisualSummary',
                      electionMode === 'presidential'
                        ? lang === 'tr'
                          ? 'Kazanan & %50+1 Barı'
                          : 'Winner & 50%+1 Bar'
                        : lang === 'tr'
                        ? 'Meclis / Özet Bar'
                        : 'Hemicycle / Bar',
                      Boolean(config.showVisualSummary),
                    ],
                    [
                      'showTable',
                      electionMode === 'presidential'
                        ? lang === 'tr'
                          ? 'Aday Tablosu'
                          : 'Candidate Table'
                        : lang === 'tr'
                        ? 'Sonuç Tablosu'
                        : 'Results Table',
                      Boolean(config.showTable),
                    ],
                    [
                      'showPctColumn',
                      lang === 'tr' ? 'Oy % Sütunu' : 'Vote % Column',
                      config.showPctColumn !== false,
                    ],
                    [
                      'showVotesColumn',
                      lang === 'tr' ? 'Oy Sayısı Sütunu' : 'Votes Column',
                      config.showVotesColumn ??
                        (electionMode === 'presidential' &&
                          config.template !== 'province_spotlight'),
                    ],
                    [
                      'showPrimaryStatColumn',
                      electionMode === 'parliamentary'
                        ? lang === 'tr'
                          ? 'MV Sütunu'
                          : 'Seats Column'
                        : lang === 'tr'
                        ? 'İl / İlçe Sütunu'
                        : 'Prov / Dist Col',
                      config.showPrimaryStatColumn !== false,
                    ],
                    [
                      'showDeltaColumn',
                      lang === 'tr' ? '± Fark Sütunu' : '± Delta Column',
                      Boolean(config.showDeltaColumn),
                    ],
                    [
                      'showSeatBars',
                      lang === 'tr' ? 'Tablo Çubukları' : 'Inline Bars',
                      Boolean(config.showSeatBars),
                    ],
                    [
                      'showPartyLogos',
                      electionMode === 'presidential'
                        ? lang === 'tr'
                          ? 'Aday / Parti Logoları'
                          : 'Candidate Logos'
                        : lang === 'tr'
                        ? 'Parti Logoları'
                        : 'Party Logos',
                      Boolean(config.showPartyLogos),
                    ],
                  ] as [keyof InfographicConfig, string, boolean][]
                ).map(([key, label, checked]) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer select-none py-0.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setConfig((p) => ({ ...p, [key]: e.target.checked }))}
                      className="accent-[#090A0F] w-3.5 h-3.5"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MAP & REGION */}
        {activeTab === 'map' && (
          <div className="space-y-4">
            {/* Custom Region Selection (İl / İlçe) */}
            <div className="space-y-2.5 border border-[#090A0F]/25 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-micro font-bold uppercase tracking-wider text-[#090A0F]">
                  {lang === 'tr' ? 'Bölge Seçimi (İl / İlçe)' : 'Region Selection'}
                </span>
                {hasCustomSel && (
                  <span className="text-[10px] font-mono font-bold text-slate-600 truncate max-w-[140px]">
                    {customSelectionLabel}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 border border-[#090A0F] bg-white text-micro font-bold">
                <button
                  type="button"
                  onClick={() => {
                    const texts = resolveTexts(
                      presCanHaveRunoff ? config.presRoundMode ?? presRoundView : 'round1',
                      false
                    );
                    setCustomTextsEdited(false);
                    setConfig((prev) => ({
                      ...prev,
                      selectionScope: 'all',
                      title: texts.title,
                      subtitle: texts.subtitle,
                    }));
                  }}
                  className={`py-1.5 px-2 transition-colors ${
                    config.selectionScope !== 'custom'
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? 'Tüm Türkiye' : 'All Turkey'}
                </button>
                <button
                  type="button"
                  disabled={!hasCustomSel}
                  onClick={() => {
                    const texts = resolveTexts(
                      presCanHaveRunoff ? config.presRoundMode ?? presRoundView : 'round1',
                      true
                    );
                    setCustomTextsEdited(false);
                    setConfig((prev) => ({
                      ...prev,
                      selectionScope: 'custom',
                      selectionMapFraming: prev.selectionMapFraming ?? 'crop',
                      title: texts.title,
                      subtitle: texts.subtitle,
                    }));
                  }}
                  className={`py-1.5 px-2 border-l border-[#090A0F] transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    config.selectionScope === 'custom' && hasCustomSel
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? 'Özel Seçim' : 'Custom Set'}
                </button>
              </div>

              {config.selectionScope === 'custom' && hasCustomSel && (
                <div className="grid grid-cols-2 border border-[#090A0F] bg-white text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, selectionMapFraming: 'crop' }))}
                    className={`py-1 px-2 transition-colors ${
                      (config.selectionMapFraming ?? 'crop') === 'crop'
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'tr' ? 'Seçimi Kırp' : 'Crop to Set'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, selectionMapFraming: 'highlight' }))
                    }
                    className={`py-1 px-2 border-l border-[#090A0F] transition-colors ${
                      config.selectionMapFraming === 'highlight'
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'tr' ? 'TR’de Vurgula' : 'Highlight on TR'}
                  </button>
                </div>
              )}

              <CustomSelectionBar
                lang={lang}
                customSelection={customSelection}
                provinceResults={activeProvinceResults}
                districtResults={projection.districtResults}
                ilceResults={activeIlceResults}
                provincesGeo={activeProvincesGeo}
                ilceDrilldownEnabled={ilceDrilldownEnabled}
                compact
                onToggleProvince={toggleCustomSelectionProvince}
                onToggleDistrict={toggleCustomSelectionDistrict}
                onToggleIlce={toggleCustomSelectionIlce}
                onSetSelection={setCustomSelection}
                onClear={clearCustomSelection}
              />
            </div>

            {/* Map Layer / Spotlight Province */}
            {config.template === 'dual_summary' ? (
              <div className="border border-[#090A0F]/20 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600 leading-snug">
                {lang === 'tr'
                  ? 'İkili Özet şablonu otomatik olarak İl / Seçim Çevresi (MV daireli) ve İlçe haritalarını yan yana gösterir.'
                  : 'Dual Summary automatically pairs the Province / District (with MP circles) and Sub-district maps side by side.'}
              </div>
            ) : config.template === 'province_spotlight' ? (
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'İl Seçimi (İl Sonucu & İlçe Haritası)' : 'Select Province'}
                </label>
                <select
                  value={config.spotlightProvinceId}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, spotlightProvinceId: e.target.value }))
                  }
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
                >
                  {provinceList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} · {p.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Harita Katmanı' : 'Map Layer'}
                </label>
                <select
                  value={config.mapLayer}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      mapLayer: e.target.value as InfographicMapLayer,
                    }))
                  }
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
                >
                  {electionMode === 'parliamentary' && (
                    <option value="87_district">
                      {lang === 'tr' ? `${distCount} Seçim Çevresi` : `${distCount} Districts`}
                    </option>
                  )}
                  <option value="81_il">
                    {lang === 'tr' ? `${provCount} İl` : `${provCount} Provinces`}
                  </option>
                  {ilceDrilldownEnabled && (
                    <>
                      <option value="973_ilce">
                        {lang === 'tr' ? `${ilceCount} İlçe` : `${ilceCount} Sub-districts`}
                      </option>
                      <option value="dual_il_ilce">
                        {lang === 'tr'
                          ? `İl + ${ilceCount} İlçe (İkili)`
                          : `Province + ${ilceCount} Sub (Dual)`}
                      </option>
                    </>
                  )}
                  {electionMode !== 'local' && abroadUiEnabled && (
                    <option value="abroad_world">
                      {lang === 'tr' ? 'Yurt Dışı (Dünya)' : 'Abroad (World)'}
                    </option>
                  )}
                </select>
              </div>
            )}

            {/* Map Color Mode */}
            <div>
              <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {lang === 'tr' ? 'Renklendirme' : 'Map Coloring'}
              </label>
              <select
                value={config.mapColorMode}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, mapColorMode: e.target.value as InfographicMapColor }))
                }
                className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
              >
                <option value="leader">
                  {lang === 'tr' ? 'Kazanan Parti/Aday' : 'Leading Winner'}
                </option>
                {electionMode === 'parliamentary' && (
                  <option value="alliance">
                    {lang === 'tr' ? 'İttifak Bloğu' : 'Alliance Bloc'}
                  </option>
                )}
                {(electionMode === 'local' ||
                  (electionMode === 'presidential' &&
                    presCanHaveRunoff &&
                    (config.presRoundMode ?? 'round1') !== 'round1')) && (
                  <option value="flips">
                    {lang === 'tr' ? 'El Değiştirenler' : 'Flipped Only'}
                  </option>
                )}
                <option value="margin">
                  {lang === 'tr' ? 'Fark Şiddeti' : 'Victory Margin'}
                </option>
              </select>
            </div>

            {electionMode === 'parliamentary' && (
              <div className="space-y-1.5 pt-1 border-t border-[#090A0F]/15">
                <label className="flex items-center gap-2 cursor-pointer select-none text-micro font-medium">
                  <input
                    type="checkbox"
                    checked={config.showSeatCircles}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, showSeatCircles: e.target.checked }))
                    }
                    className="accent-[#090A0F] w-3.5 h-3.5"
                  />
                  <span>{lang === 'tr' ? 'Haritada MV Daireleri' : 'Seat Circles on Map'}</span>
                </label>
                {config.showSeatCircles && (
                  <label className="flex items-center gap-2 pl-5 cursor-pointer select-none text-micro font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(config.showIstanbulInset)}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, showIstanbulInset: e.target.checked }))
                      }
                      className="accent-[#090A0F] w-3.5 h-3.5"
                    />
                    <span>
                      {lang === 'tr'
                        ? 'Yakınlaştırılmış İstanbul Kutusu'
                        : 'Zoomed Istanbul Inset'}
                    </span>
                  </label>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: STYLE, TYPOGRAPHY & BRANDING */}
        {activeTab === 'style' && (
          <div className="space-y-4">
            {/* Theme Preset Swatch Cards */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-micro font-bold uppercase tracking-wider text-slate-600">
                  {lang === 'tr' ? 'Tema Paleti' : 'Theme Palette'}
                </label>
                <button
                  type="button"
                  onClick={handleResetStyle}
                  className="text-[11px] font-bold text-slate-600 hover:text-[#090A0F] inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{lang === 'tr' ? 'Stili Sıfırla' : 'Reset Style'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['wiki_light', lang === 'tr' ? 'Açık' : 'Light', '#FFFFFF', '#090A0F'],
                    ['kalkulus_dark', lang === 'tr' ? 'Koyu' : 'Dark', '#090A0F', '#F8FAFC'],
                    ['editorial_paper', lang === 'tr' ? 'Gazete' : 'Paper', '#FAF7F0', '#1C1917'],
                    ['broadcast_slate', lang === 'tr' ? 'Yayın' : 'Broadcast', '#0D1522', '#38BDF8'],
                  ] as [InfographicTheme, string, string, string][]
                ).map(([themeId, label, bgHex, accentHex]) => {
                  const active = config.theme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      onClick={() =>
                        setConfig((p) => ({
                          ...p,
                          theme: themeId,
                          customBgColor: undefined,
                        }))
                      }
                      className={`p-2 border-[1.5px] flex items-center gap-2 text-left text-micro font-bold transition-colors ${
                        active
                          ? 'bg-[#090A0F] text-white border-[#090A0F]'
                          : 'bg-white text-[#090A0F] border-[#090A0F]/30 hover:border-[#090A0F]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 border border-slate-400/60 shrink-0 relative overflow-hidden"
                        style={{ backgroundColor: bgHex }}
                      >
                        <span
                          className="absolute bottom-0 right-0 w-2.5 h-2.5"
                          style={{ backgroundColor: accentHex }}
                        />
                      </span>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Background & Accent Colors */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Arka Plan Rengi' : 'Background'}
                </label>
                <div className="flex items-center gap-1.5 border-[1.5px] border-[#090A0F] bg-white px-1.5 py-1">
                  <input
                    type="color"
                    value={config.customBgColor || THEME_DEFAULT_BG[config.theme]}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, customBgColor: e.target.value }))
                    }
                    className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="font-mono text-[10.5px] text-[#090A0F] flex-1 truncate uppercase">
                    {config.customBgColor || THEME_DEFAULT_BG[config.theme]}
                  </span>
                  {config.customBgColor && (
                    <button
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, customBgColor: undefined }))}
                      className="text-slate-400 hover:text-[#090A0F]"
                      title={lang === 'tr' ? 'Varsayılan' : 'Reset'}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Vurgu Çizgisi' : 'Accent Color'}
                </label>
                <div className="flex items-center gap-1.5 border-[1.5px] border-[#090A0F] bg-white px-1.5 py-1">
                  <input
                    type="color"
                    value={config.customAccentColor || '#090A0F'}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, customAccentColor: e.target.value }))
                    }
                    className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="font-mono text-[10.5px] text-[#090A0F] flex-1 truncate uppercase">
                    {config.customAccentColor || (lang === 'tr' ? 'Parti' : 'Auto')}
                  </span>
                  {config.customAccentColor && (
                    <button
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, customAccentColor: undefined }))}
                      className="text-slate-400 hover:text-[#090A0F]"
                      title={lang === 'tr' ? 'Varsayılan' : 'Reset'}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-micro font-medium">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(config.transparentBg)}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, transparentBg: e.target.checked }))
                  }
                  className="accent-[#090A0F] w-3.5 h-3.5"
                />
                <span>{lang === 'tr' ? 'Şeffaf PNG' : 'Transparent PNG'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showTopRibbon !== false}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, showTopRibbon: e.target.checked }))
                  }
                  className="accent-[#090A0F] w-3.5 h-3.5"
                />
                <span>{lang === 'tr' ? 'Üst Renk Şeridi' : 'Top Ribbon'}</span>
              </label>
            </div>

            {/* Typography & Framing */}
            <div className="space-y-3 pt-2 border-t border-[#090A0F]/15">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Yazı Tipi' : 'Font Preset'}
                </label>
                <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                  {(
                    [
                      ['editorial', 'Editorial'],
                      ['serif', 'Serif'],
                      ['condensed', lang === 'tr' ? 'Dar' : 'Condensed'],
                    ] as [InfographicFontPreset, string][]
                  ).map(([fId, label], idx) => (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, fontPreset: fId }))}
                      className={`py-1.5 transition-colors ${
                        idx > 0 ? 'border-l border-[#090A0F]' : ''
                      } ${
                        (config.fontPreset ?? 'editorial') === fId
                          ? 'bg-[#090A0F] text-white'
                          : 'bg-white text-[#090A0F] hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {lang === 'tr' ? 'Başlık Boyutu' : 'Title Size'}
                  </label>
                  <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                    {([0.85, 1, 1.2] as const).map((sc, idx) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, titleScale: sc }))}
                        className={`py-1.5 transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          (config.titleScale ?? 1) === sc
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {sc === 0.85 ? 'S' : sc === 1 ? 'M' : 'L'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {lang === 'tr' ? 'Hizalama' : 'Title Align'}
                  </label>
                  <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                    {(
                      [
                        ['left', lang === 'tr' ? 'Sol' : 'Left'],
                        ['center', lang === 'tr' ? 'Orta' : 'Center'],
                      ] as [InfographicTitleAlign, string][]
                    ).map(([al, lbl], idx) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, titleAlign: al }))}
                        className={`py-1.5 transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          (config.titleAlign ?? 'left') === al
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Kenar Boşluğu' : 'Margin Density'}
                </label>
                <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                  {(
                    [
                      ['compact', lang === 'tr' ? 'Sıkı' : 'Compact'],
                      ['normal', 'Normal'],
                      ['spacious', lang === 'tr' ? 'Ferah' : 'Spacious'],
                    ] as [InfographicDensity, string][]
                  ).map(([dId, lbl], idx) => (
                    <button
                      key={dId}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, paddingDensity: dId }))}
                      className={`py-1.5 transition-colors ${
                        idx > 0 ? 'border-l border-[#090A0F]' : ''
                      } ${
                        (config.paddingDensity ?? 'normal') === dId
                          ? 'bg-[#090A0F] text-white'
                          : 'bg-white text-[#090A0F] hover:bg-slate-100'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Branding / Custom Logo */}
            <div className="space-y-2 pt-2 border-t border-[#090A0F]/15">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {lang === 'tr' ? 'Logo & Filigran' : 'Branding & Logo'}
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none text-micro font-medium">
                <input
                  type="checkbox"
                  checked={config.showWatermark}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, showWatermark: e.target.checked }))
                  }
                  className="accent-[#090A0F] w-3.5 h-3.5"
                />
                <span>{lang === 'tr' ? 'Kalkülüs Logosu' : 'Kalkülüs Logo'}</span>
              </label>

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/jpeg,image/webp"
                onChange={handleUploadCustomLogo}
                className="hidden"
              />
              {config.customLogoDataUri ? (
                <div className="flex items-center justify-between gap-2 p-2 border border-[#090A0F]/30 bg-slate-50/70">
                  <img
                    src={config.customLogoDataUri}
                    alt="Custom logo"
                    className="h-6 max-w-[140px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, customLogoDataUri: undefined }))}
                    className="studio-btn px-2 py-1 text-[11px] text-rose-700 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{lang === 'tr' ? 'Kaldır' : 'Remove'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="w-full studio-btn py-1.5 px-2.5 text-micro font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{lang === 'tr' ? 'Özel Logo Yükle (PNG/SVG)' : 'Upload Custom Logo'}</span>
                </button>
              )}
              {logoError && <p className="text-[11px] text-rose-700 font-medium">{logoError}</p>}
            </div>
          </div>
        )}

        {/* TAB 4: TEXTS */}
        {activeTab === 'text' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-micro font-bold uppercase tracking-wider text-slate-600">
                {lang === 'tr' ? 'Başlık & Alt Bilgi' : 'Headlines & Footer'}
              </span>
              <button
                type="button"
                onClick={handleSyncTexts}
                className="text-micro font-bold text-[#090A0F] inline-flex items-center gap-1 hover:underline"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{lang === 'tr' ? 'Otomatik Doldur' : 'Sync Defaults'}</span>
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {lang === 'tr' ? 'Ana Başlık' : 'Headline'}
              </label>
              <input
                type="text"
                value={config.title}
                onChange={(e) => {
                  setCustomTextsEdited(true);
                  setConfig((p) => ({ ...p, title: e.target.value }));
                }}
                placeholder={lang === 'tr' ? 'Ana Başlık' : 'Headline'}
                className="w-full studio-input px-2.5 py-1.5 text-body font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {lang === 'tr' ? 'Alt Başlık / Tarih' : 'Subtitle / Date'}
              </label>
              <input
                type="text"
                value={config.subtitle}
                onChange={(e) => {
                  setCustomTextsEdited(true);
                  setConfig((p) => ({ ...p, subtitle: e.target.value }));
                }}
                placeholder={lang === 'tr' ? 'Alt Başlık / Tarih' : 'Subtitle'}
                className="w-full studio-input px-2.5 py-1.5 text-body"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {lang === 'tr' ? 'Alt Bilgi / Kaynak Notu' : 'Footer / Source Credit'}
              </label>
              <input
                type="text"
                value={config.footerNote}
                onChange={(e) => {
                  setCustomTextsEdited(true);
                  setConfig((p) => ({ ...p, footerNote: e.target.value }));
                }}
                placeholder={
                  lang === 'tr'
                    ? 'Örn. Kaynak: YSK · Kalkülüs Projeksiyon'
                    : 'e.g. Source: YSK · Kalkülüs Projection'
                }
                className="w-full studio-input px-2.5 py-1.5 text-body"
              />
            </div>
          </div>
        )}
      </div>

      {/* Right Preview Stage & Export Toolbar */}
      <div className="order-1 lg:order-2 lg:col-span-8 flex flex-col gap-4">
        <div className="studio-panel p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2 text-body">
            <span className="font-bold text-[#090A0F]">
              {lang === 'tr' ? 'Canlı Önizleme' : 'Live Vector Preview'}
            </span>
            <span className="px-2 py-0.5 bg-[#F4F5F7] border border-[#090A0F]/20 font-mono text-micro text-slate-700">
              {config.aspect}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex border-[1.5px] border-[#090A0F] text-micro font-mono font-bold">
              {([1, 2, 3] as const).map((s, idx) => (
                <button
                  key={s}
                  onClick={() => setExportScale(s)}
                  className={`px-2 py-1.5 transition-colors ${
                    idx > 0 ? 'border-l border-[#090A0F]' : ''
                  } ${
                    exportScale === s ? 'bg-[#090A0F] text-white' : 'bg-white text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button
              onClick={handleDownloadPng}
              disabled={isExporting || exportBlocked}
              className="studio-btn-solid px-3 py-1.5 text-body inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'PNG İndir' : 'Download PNG'}</span>
            </button>

            <button
              onClick={handleDownloadSvg}
              disabled={exportBlocked}
              className="studio-btn px-3 py-1.5 text-body disabled:opacity-50"
              title={lang === 'tr' ? 'Wikimedia uyumlu vektör SVG indir' : 'Download vector SVG'}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>SVG</span>
            </button>

            <button
              onClick={handleCopyClipboard}
              disabled={isExporting || exportBlocked}
              className="studio-btn px-3 py-1.5 text-body disabled:opacity-50"
            >
              {copiedBanner ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === 'tr' ? 'Kopyalandı' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{lang === 'tr' ? 'Kopyala' : 'Copy'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {exportError && (
          <div className="px-3 py-2 border border-rose-600 bg-rose-50 text-rose-800 text-micro font-medium flex items-center justify-between gap-2">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="font-bold underline shrink-0"
            >
              {lang === 'tr' ? 'Kapat' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* SVG Stage Container */}
        <div className="studio-panel p-4 studio-map-grid relative flex items-center justify-center overflow-hidden min-h-[260px]">
          {config.template === 'comparison' && (comparisonLoading || comparisonError || !comparisonArchiveData) && (
            <div className="absolute inset-0 z-10 bg-white/90 flex flex-col items-center justify-center gap-2 p-6 text-center">
              {comparisonError ? (
                <>
                  <p className="text-body font-bold text-rose-700">{comparisonError}</p>
                  <button
                    type="button"
                    onClick={() => loadComparisonArchive(effectiveComparisonId)}
                    className="studio-btn px-3 py-1.5 text-micro font-bold"
                  >
                    {lang === 'tr' ? 'Tekrar Dene' : 'Retry'}
                  </button>
                </>
              ) : (
                <p className="text-body font-mono font-semibold text-[#090A0F]">
                  {lang === 'tr'
                    ? 'Geçmiş seçim verisi yükleniyor...'
                    : 'Loading historical election data...'}
                </p>
              )}
            </div>
          )}
          <div
            style={
              config.transparentBg
                ? {
                    backgroundImage:
                      'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                    backgroundColor: '#f8fafc',
                  }
                : undefined
            }
            className={`w-full shadow-[6px_6px_0px_rgba(9,10,15,0.16)] border border-[#090A0F] ${
              config.aspect === '9:16'
                ? 'max-w-[440px]'
                : config.aspect === '4:5'
                ? 'max-w-[620px]'
                : config.aspect === '1:1'
                ? 'max-w-[700px]'
                : 'max-w-full'
            }`}
          >
            <InfographicSvgCanvas
              svgRef={svgRef}
              config={config}
              data={finalDataModel}
              lang={lang}
              provincesGeo={activeProvincesGeo}
              districts87Geo={activeDistricts87Geo}
              ilcelerGeo={activeIlcelerGeo}
              comparisonProvincesGeo={comparisonGeo?.provincesGeo ?? null}
              comparisonDistricts87Geo={comparisonGeo?.districts87Geo ?? null}
              comparisonIlcelerGeo={comparisonGeo?.ilcelerGeo ?? null}
              worldGeo={worldGeo}
              logosLoadedTick={logosLoadedTick}
              customSelection={customSelection}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default InfographicStudio;
