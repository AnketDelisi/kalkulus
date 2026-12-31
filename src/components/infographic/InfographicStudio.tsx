import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Image as ImageIcon,
  LayoutGrid,
  Map as MapIcon,
  Palette,
  Type,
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
  ResolvedComparisonArchive,
  buildComparisonInfographicModel,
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
import { getInfographicDict } from '../../i18n/infographic';
import { StudioLayoutTab } from './studio/StudioLayoutTab';
import { StudioMapTab } from './studio/StudioMapTab';
import { StudioStyleTab } from './studio/StudioStyleTab';
import { StudioTextTab } from './studio/StudioTextTab';
import { StudioPreviewStage } from './studio/StudioPreviewStage';
import type { InfographicStudioContext } from './studio/studioTypes';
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
  InfographicConfig,
  InfographicPresRoundMode,
  InfographicTemplate,
  InfographicTheme,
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
      setLogoError(getInfographicDict(lang).logoTooLargeError);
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
      setExportError(getInfographicDict(lang).pngExportError);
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
        setExportError(getInfographicDict(lang).clipboardBlockedError);
      }
    } catch {
      setExportError(getInfographicDict(lang).clipboardFailedError);
    } finally {
      setIsExporting(false);
    }
  };

  const studioCtx: InfographicStudioContext = {
    lang,
    electionMode,
    activeArchiveId,
    config,
    setConfig,
    parties,
    presCandidates,
    presRoundView,
    presCanHaveRunoff,
    isPresReferendum,
    isPresR2Archive,
    effectiveComparisonId,
    comparisonLoading,
    comparisonError,
    comparisonArchiveData,
    loadComparisonArchive,
    handleSelectTemplate,
    handleSelectPresRoundMode,
    resolveTexts,
    setCustomTextsEdited,
    customSelection,
    hasCustomSel,
    customSelectionLabel,
    provincesByRegion,
    activeProvinceResults,
    activeIlceResults,
    projection,
    toggleCustomSelectionProvince,
    toggleCustomSelectionDistrict,
    toggleCustomSelectionIlce,
    setCustomSelection,
    clearCustomSelection,
    provCount,
    distCount,
    ilceCount,
    ilceDrilldownEnabled,
    abroadUiEnabled,
    provinceList,
    handleResetStyle,
    handleUploadCustomLogo,
    logoInputRef,
    logoError,
    handleSyncTexts,
    exportScale,
    setExportScale,
    isExporting,
    exportBlocked,
    copiedBanner,
    exportError,
    setExportError,
    handleDownloadPng,
    handleDownloadSvg,
    handleCopyClipboard,
    svgRef,
    finalDataModel,
    activeProvincesGeo,
    activeDistricts87Geo,
    activeIlcelerGeo,
    comparisonGeo,
    worldGeo,
    logosLoadedTick,
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
      {/* Left Studio Controls Column (reordered below preview on mobile) */}
      <div className="order-2 lg:order-1 lg:col-span-4 studio-panel p-4 sm:p-5 space-y-4">
        <div className="border-b-[1.5px] border-[#090A0F] pb-3 flex items-center justify-between">
          <div>
            <div className="eyebrow">{getInfographicDict(lang).eyebrow}</div>
            <h2 className="text-heading font-bold text-[#090A0F]">
              {getInfographicDict(lang).title}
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
              ['layout', getInfographicDict(lang).tabLayout, LayoutGrid],
              ['map', getInfographicDict(lang).tabMap, MapIcon],
              ['style', getInfographicDict(lang).tabStyle, Palette],
              ['text', getInfographicDict(lang).tabText, Type],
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

        {activeTab === 'layout' && <StudioLayoutTab ctx={studioCtx} />}
        {activeTab === 'map' && <StudioMapTab ctx={studioCtx} />}
        {activeTab === 'style' && <StudioStyleTab ctx={studioCtx} />}
        {activeTab === 'text' && <StudioTextTab ctx={studioCtx} />}
      </div>

      <StudioPreviewStage ctx={studioCtx} />
    </div>
  );
};

export default InfographicStudio;

