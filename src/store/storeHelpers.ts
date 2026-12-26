import { ScenarioHistoryManager } from './storeHistory';
import {
  getCachedBaseline,
  getCachedLocalBaseline,
  getCachedPresidentialEmpiricalData,
  getCachedRaw2023,
  getCachedRawBaseline,
  loadRawBaseline,
} from '../data/baselineCache';
import { prepareArchiveRaw } from '../utils/archiveCompare';
import { ARCHIVE_ELECTIONS, ArchiveElectionConfig, getArchiveBuyuksehirIds } from '../data/archiveRegistry';
import { DEFAULT_ALLIANCES, DEFAULT_PARTIES } from '../data/defaultParties';
import {
  DEFAULT_LOCAL_ALLIANCE_RULES,
  WINNERS_2024_ILCELER,
  WINNERS_2024_PROVINCES,
} from '../data/local2024Winners';
import { WINNERS_2019_ILCELER, WINNERS_2019_PROVINCES } from '../data/local2019Winners';
import { WINNERS_2014_ILCELER, WINNERS_2014_PROVINCES } from '../data/local2014Winners';
import { WINNERS_2009_ILCELER, WINNERS_2009_PROVINCES } from '../data/local2009Winners';
import { buildDefaultLocalDefectionConfig } from '../data/localDefections';
import { buildDefaultLocalIncumbencyConfig } from '../data/localIncumbencyDefaults';
import { buildDefaultLocalBuffs } from '../data/localBuffDefaults';
import {
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  buildDefaultPresidentialR2Dynamics,
  buildDefaultTransferMatrix,
  deriveCandidateSharesFromParties,
} from '../data/presidentialDefaults';
import { computeLocalProjection } from '../engine/local';
import { computePresidentialProjection } from '../engine/presidential';
import { applyCustomMapToBaseline, hasCustomMapChanges } from '../utils/customProvinces';
import {
  DistrictOverride,
  IlceOverride,
  ProvinceOverride,
  runMultiLayerProjection,
} from '../engine/swing';
import type {
  AbroadVoteConfig,
  AllianceConfig,
  ArchiveComparisonRef,
  ArchiveElectionId,
  BaselineDataset,
  BaselineId,
  ComputedElectionProjection,
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  CustomDistrictSpec,
  CustomProvinceDef,
  DHondtMode,
  ElectionMode,
  JointListRule,
  LocalAllianceRule,
  LocalBaselineId,
  LocalBuffRule,
  LocalDefectionConfig,
  LocalIncumbencyConfig,
  LocalProvinceMode,
  MajorityBonusConfig,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRound2Dynamics,
  PresidentialTransferSplit,
  SwingMode,
} from '../types/election';
import type { ActiveEditorScope } from './storeTypes';

export function getActiveBaseline(id: BaselineId, custom: BaselineDataset | null): BaselineDataset {
  return getCachedBaseline(id, custom);
}

export function toAsciiSlug(input: string): string {
  return input
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function recompute(state: {
  baselineId: BaselineId;
  customBaseline: BaselineDataset | null;
  activeArchiveId?: ArchiveElectionId | null;
  customProvinces?: CustomProvinceDef[];
  ilceReassignments?: Record<string, string>;
  customDistrictSplits?: Record<string, CustomDistrictSpec[]>;
  autoSplitLargeProvinces?: boolean;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  swingMode: SwingMode;
  dhondtMode: DHondtMode;
  thresholdPct: number;
  majorityBonus: MajorityBonusConfig;
  nationalTargetShares: Record<string, number>;
  nationalTargetTurnout: number;
  nationalVoterScaleFactor: number;
  abroadConfig: AbroadVoteConfig;
  ilceOverrides: Record<string, IlceOverride>;
  districtOverrides: Record<string, DistrictOverride>;
  provinceOverrides: Record<string, ProvinceOverride>;
  abroadCountryOverrides: Record<string, ProvinceOverride>;
  localBuffs: LocalBuffRule[];
  buffPreserveNational?: boolean;
  partyTurnoutMultipliers?: Record<string, number>;
  provinceTurnoutMultipliers?: Record<string, Record<string, number>>;
  jointListRules: JointListRule[];
}): ComputedElectionProjection {
  const rawBaseline = getActiveBaseline(state.baselineId, state.customBaseline);
  const cfg = {
    customProvinces: state.customProvinces || [],
    ilceReassignments: state.ilceReassignments || {},
    customDistrictSplits: state.customDistrictSplits || {},
    autoSplitLargeProvinces: Boolean(state.autoSplitLargeProvinces),
  };
  const baseline = hasCustomMapChanges(cfg)
    ? applyCustomMapToBaseline(rawBaseline, cfg)
    : rawBaseline;
  return runMultiLayerProjection({
    baseline,
    parties: state.parties,
    alliances: state.alliances,
    swingMode: state.swingMode,
    dhondtMode: state.dhondtMode,
    thresholdPct: state.thresholdPct,
    nationalTargetShares: state.nationalTargetShares,
    nationalTargetTurnout: state.nationalTargetTurnout,
    nationalVoterScaleFactor: state.nationalVoterScaleFactor,
    abroadConfig: state.abroadConfig,
    ilceOverrides: state.ilceOverrides,
    districtOverrides: state.districtOverrides,
    provinceOverrides: state.provinceOverrides,
    abroadCountryOverrides: state.abroadCountryOverrides,
    localBuffs: state.localBuffs,
    buffPreserveNational: state.buffPreserveNational,
    partyTurnoutMultipliers: state.partyTurnoutMultipliers,
    provinceTurnoutMultipliers: state.provinceTurnoutMultipliers,
    jointListRules: state.jointListRules,
    majorityBonus: state.majorityBonus,
  });
}

export const DEFAULT_TARGET_SHARES: Record<string, number> = {
  AKP: 28.28,
  CHP: 2.96,
  MHP: 7.25,
  IYI: 4.96,
  DEM: 8.41,
  YRP: 4.09,
  ZP: 2.51,
  TIP: 1.62,
  A: 4.04,
  YENI: 32.11,
  SAADET: 1.02,
  BBP: 1.03,
  HUDAPAR: 0.30,
  DEVA: 0.40,
  DP: 0.30,
  OTHER: 0.72,
};

export interface PresidentialRecomputeResult {
  projection: ComputedPresidentialProjection;
  presTransferMatrix: Record<string, PresidentialTransferSplit>;
  presTransferFinalists: [string, string];
}

export type PresidentialRecomputeInput = {
  presBaselineId: BaselineId;
  customBaseline: BaselineDataset | null;
  activeArchiveId?: ArchiveElectionId | null;
  customProvinces?: CustomProvinceDef[];
  ilceReassignments?: Record<string, string>;
  customDistrictSplits?: Record<string, CustomDistrictSpec[]>;
  autoSplitLargeProvinces?: boolean;
  parties: PartyConfig[];
  presCandidates: PresidentialCandidateConfig[];
  presSwingMode: SwingMode;
  presTargetShares: Record<string, number>;
  presTargetTurnout: number;
  presVoterScaleFactor: number;
  presAbroadConfig: AbroadVoteConfig;
  presProvinceOverrides: Record<string, ProvinceOverride>;
  presIlceOverrides: Record<string, IlceOverride>;
  presAbroadCountryOverrides: Record<string, ProvinceOverride>;
  localBuffs?: LocalBuffRule[];
  buffPreserveNational?: boolean;
  presCandidateTurnoutMultipliers?: Record<string, number>;
  presProvinceTurnoutMultipliers?: Record<string, Record<string, number>>;
  presTransferMatrix: Record<string, PresidentialTransferSplit>;
  presTransferFinalists: [string, string] | null;
  presR2Dynamics: PresidentialRound2Dynamics;
};

/**
 * Pure presidential projection helper: computes R1/R2 and returns any updated
 * transfer matrix / finalist pair without mutating the input state object.
 */
export function recomputePresidentialWithMeta(
  state: PresidentialRecomputeInput
): PresidentialRecomputeResult {
  const rawBaseline = getActiveBaseline(state.presBaselineId, state.customBaseline);
  const cfg = {
    customProvinces: state.customProvinces || [],
    ilceReassignments: state.ilceReassignments || {},
    customDistrictSplits: state.customDistrictSplits || {},
    autoSplitLargeProvinces: Boolean(state.autoSplitLargeProvinces),
  };
  const baseline = hasCustomMapChanges(cfg)
    ? applyCustomMapToBaseline(rawBaseline, cfg)
    : rawBaseline;
  const transferMatrix = state.presTransferMatrix;
  const finalists = state.presTransferFinalists || ['imamoglu', 'erdogan'];

  const empiricalData = state.activeArchiveId ? null : getCachedPresidentialEmpiricalData();
  const isArchiveMode = Boolean(state.activeArchiveId);

  const proj = computePresidentialProjection({
    baseline,
    parties: state.parties,
    candidates: state.presCandidates,
    swingMode: state.presSwingMode,
    candidateTargetShares: state.presTargetShares,
    targetTurnout: state.presTargetTurnout,
    voterScaleFactor: state.presVoterScaleFactor,
    abroadConfig: state.presAbroadConfig,
    provinceOverrides: state.presProvinceOverrides,
    ilceOverrides: state.presIlceOverrides,
    abroadCountryOverrides: state.presAbroadCountryOverrides,
    localBuffs: state.localBuffs,
    buffPreserveNational: state.buffPreserveNational,
    candidateTurnoutMultipliers: state.presCandidateTurnoutMultipliers,
    provinceTurnoutMultipliers: state.presProvinceTurnoutMultipliers,
    transferMatrix,
    round2Dynamics: state.presR2Dynamics,
    referencePartyWeights: DEFAULT_TARGET_SHARES,
    empiricalData,
    isArchiveMode,
  });

  const newFirstId = proj.round1.leadingCandidateId || 'imamoglu';
  const newSecondId = proj.round1.runnerUpCandidateId || 'erdogan';

  if (finalists[0] !== newFirstId || finalists[1] !== newSecondId) {
    if (finalists[0] === newSecondId && finalists[1] === newFirstId) {
      // Rankings swapped between the top 2 candidates: swap toFirstPct and toSecondPct across entries
      const swappedMatrix: Record<string, PresidentialTransferSplit> = {};
      for (const [candId, split] of Object.entries(transferMatrix)) {
        swappedMatrix[candId] = {
          toFirstPct: split.toSecondPct,
          toSecondPct: split.toFirstPct,
          abstainPct: split.abstainPct,
        };
      }
      const nextProj = computePresidentialProjection({
        baseline,
        parties: state.parties,
        candidates: state.presCandidates,
        swingMode: state.presSwingMode,
        candidateTargetShares: state.presTargetShares,
        targetTurnout: state.presTargetTurnout,
        voterScaleFactor: state.presVoterScaleFactor,
        abroadConfig: state.presAbroadConfig,
        provinceOverrides: state.presProvinceOverrides,
        ilceOverrides: state.presIlceOverrides,
        abroadCountryOverrides: state.presAbroadCountryOverrides,
        localBuffs: state.localBuffs,
        buffPreserveNational: state.buffPreserveNational,
        candidateTurnoutMultipliers: state.presCandidateTurnoutMultipliers,
        provinceTurnoutMultipliers: state.presProvinceTurnoutMultipliers,
        transferMatrix: swappedMatrix,
        round2Dynamics: state.presR2Dynamics,
        referencePartyWeights: DEFAULT_TARGET_SHARES,
        empiricalData,
        isArchiveMode,
      });
      return {
        projection: nextProj,
        presTransferMatrix: swappedMatrix,
        presTransferFinalists: [newFirstId, newSecondId],
      };
    } else {
      // A new candidate entered the top 2: regenerate default matrix
      const defaultMatrix = buildDefaultTransferMatrix(state.presCandidates, newFirstId, newSecondId);
      const nextProj = computePresidentialProjection({
        baseline,
        parties: state.parties,
        candidates: state.presCandidates,
        swingMode: state.presSwingMode,
        candidateTargetShares: state.presTargetShares,
        targetTurnout: state.presTargetTurnout,
        voterScaleFactor: state.presVoterScaleFactor,
        abroadConfig: state.presAbroadConfig,
        provinceOverrides: state.presProvinceOverrides,
        ilceOverrides: state.presIlceOverrides,
        abroadCountryOverrides: state.presAbroadCountryOverrides,
        localBuffs: state.localBuffs,
        buffPreserveNational: state.buffPreserveNational,
        candidateTurnoutMultipliers: state.presCandidateTurnoutMultipliers,
        provinceTurnoutMultipliers: state.presProvinceTurnoutMultipliers,
        transferMatrix: defaultMatrix,
        round2Dynamics: state.presR2Dynamics,
        referencePartyWeights: DEFAULT_TARGET_SHARES,
        empiricalData,
        isArchiveMode,
      });
      return {
        projection: nextProj,
        presTransferMatrix: defaultMatrix,
        presTransferFinalists: [newFirstId, newSecondId],
      };
    }
  }

  return {
    projection: proj,
    presTransferMatrix: transferMatrix,
    presTransferFinalists: [newFirstId, newSecondId],
  };
}

export function recomputePresidential(
  state: PresidentialRecomputeInput
): ComputedPresidentialProjection {
  return recomputePresidentialWithMeta(state).projection;
}

/**
 * Hydrates an Archive raw baseline dataset into Mayoral mode by promoting
 * ilce.mayorPartyShares, ilce.mayorOtherMaxCandidateRatio, and mayorNationalBaseShares.
 */
export function buildArchiveMayoralDataset(raw: BaselineDataset): BaselineDataset {
  return {
    ...raw,
    nationalBaseShares: raw.mayorNationalBaseShares
      ? { ...raw.mayorNationalBaseShares }
      : { ...raw.nationalBaseShares },
    ilceler: raw.ilceler.map((ilce) => ({
      ...ilce,
      partyShares: ilce.mayorPartyShares ? { ...ilce.mayorPartyShares } : { ...ilce.partyShares },
      otherMaxCandidateRatio:
        ilce.mayorOtherMaxCandidateRatio !== undefined
          ? ilce.mayorOtherMaxCandidateRatio
          : ilce.otherMaxCandidateRatio,
    })),
  };
}

/**
 * Strips mayoral overrides from a raw baseline so "What-If 600-MP D'Hondt" strictly uses council ballots.
 */
export function buildArchiveCouncilDataset(raw: BaselineDataset): BaselineDataset {
  return {
    ...raw,
    provinces: raw.provinces.map(({ mayorPartyShares: _drop, ...rest }) => rest),
  };
}

/**
 * Loads and computes the unedited official projection for an archive election
 * to serve as the comparison baseline (`A vs B`) in Studio & Maps.
 */
export async function computeOfficialArchiveProjection(
  cmpId: ArchiveElectionId
): Promise<
  | { kind: 'presidential'; cfg: ArchiveElectionConfig; proj: ComputedPresidentialProjection }
  | { kind: 'parliamentary'; cfg: ArchiveElectionConfig; proj: ComputedElectionProjection }
> {
  const cmpCfg = ARCHIVE_ELECTIONS[cmpId];
  const cmpRawBase = await loadRawBaseline(cmpCfg.baselineKey);
  const cmpRaw = prepareArchiveRaw(cmpCfg, cmpRawBase);

  if (cmpCfg.defaultMode === 'presidential' && cmpCfg.presCandidates) {
    const cands = cmpCfg.presCandidates.map((c) => ({
      ...c,
      backingPartyIds: [...c.backingPartyIds],
    }));
    const targetShares = deriveCandidateSharesFromParties(cands, cmpRaw.nationalBaseShares);
    const ranked = [...cands].sort((a, b) => (targetShares[b.id] ?? 0) - (targetShares[a.id] ?? 0));
    const f0 = ranked[0]?.id ?? cands[0]?.id ?? 'erdogan';
    const f1 = ranked[1]?.id ?? cands[1]?.id ?? 'kilicdaroglu';
    const proj = computePresidentialProjection({
      baseline: cmpRaw,
      parties: cmpCfg.parties,
      candidates: cands,
      swingMode: 'proportional',
      candidateTargetShares: targetShares,
      targetTurnout: cmpRaw.nationalBaseTurnout,
      voterScaleFactor: 1.0,
      abroadConfig: {
        ...cmpRaw.abroad,
        enabled: cmpCfg.abroadEnabled,
        syncWithNationalSwing: false,
        partyShares: { ...cmpRaw.abroad.partyShares },
      },
      provinceOverrides: {},
      ilceOverrides: {},
      transferMatrix: buildDefaultTransferMatrix(cands, f0, f1),
      round2Dynamics: buildDefaultPresidentialR2Dynamics(cands, true),
      referencePartyWeights: cmpRaw.nationalBaseShares,
    });
    return { kind: 'presidential', cfg: cmpCfg, proj };
  }

  const parlRaw = cmpCfg.supportsWhatIfParl ? buildArchiveCouncilDataset(cmpRaw) : cmpRaw;
  const targetShares: Record<string, number> = {};
  for (const p of cmpCfg.parties) {
    targetShares[p.id] = parlRaw.nationalBaseShares[p.id] ?? 0;
  }
  const proj = runMultiLayerProjection({
    baseline: parlRaw,
    parties: cmpCfg.parties,
    alliances: cmpCfg.alliances,
    swingMode: 'proportional',
    dhondtMode: cmpCfg.dhondtMode,
    thresholdPct: cmpCfg.thresholdPct,
    nationalTargetShares: targetShares,
    nationalTargetTurnout: parlRaw.nationalBaseTurnout,
    nationalVoterScaleFactor: 1.0,
    abroadConfig: {
      ...parlRaw.abroad,
      enabled: cmpCfg.abroadEnabled,
      partyShares: { ...parlRaw.abroad.partyShares },
    },
    ilceOverrides: {},
    districtOverrides: {},
    provinceOverrides: {},
    jointListRules: [],
    localBuffs: [],
  });
  return { kind: 'parliamentary', cfg: cmpCfg, proj };
}

/**
 * Preserves and spatially remaps the user's current province/district/ilçe scope and map zoom
 * when stepping or switching between archive elections across boundary eras.
 */
export function remapArchiveScopeAndZoom(
  prevScope: ActiveEditorScope,
  prevZoom: string | null,
  targetCfg: ArchiveElectionConfig,
  targetRaw: BaselineDataset,
  targetMode: ElectionMode
): { activeScope: ActiveEditorScope; zoomedProvinceId: string | null } {
  const allowIlce = targetCfg.hasIlceData !== false;
  const allowAbroadUi = targetCfg.abroadEnabled && targetCfg.hasAbroadUiData !== false;
  const provSet = new Set(targetRaw.provinces.map((p) => p.id));
  const distSet = new Set(targetRaw.districts.map((d) => d.id));
  const ilceMap = new Map(targetRaw.ilceler.map((i) => [i.id, i]));

  const remapProv = (ilId: string | null): string | null => {
    if (!ilId) return null;
    const mapped = targetCfg.provinceMergeMap?.[ilId] ?? ilId;
    return provSet.has(mapped) ? mapped : null;
  };

  const zoomedProvinceId = allowIlce ? remapProv(prevZoom) : null;

  if (prevScope.type === 'province') {
    const p = remapProv(prevScope.ilId);
    return {
      activeScope: p ? { type: 'province', ilId: p } : { type: 'national' },
      zoomedProvinceId,
    };
  }
  if (prevScope.type === 'district') {
    if (targetMode === 'parliamentary') {
      const remappedDist = targetCfg.districtMergeMap?.[prevScope.districtId] ?? prevScope.districtId;
      const renamedDist = targetCfg.districtRenameMap?.[remappedDist]?.id ?? remappedDist;
      if (distSet.has(renamedDist)) {
        return { activeScope: { type: 'district', districtId: renamedDist }, zoomedProvinceId };
      }
      if (distSet.has(remappedDist)) {
        return { activeScope: { type: 'district', districtId: remappedDist }, zoomedProvinceId };
      }
      if (targetCfg.customDistricts?.length) {
        const prefix = prevScope.districtId.split('-')[0];
        const centerIlce = targetRaw.ilceler.find((i) => i.id === `${prefix}-merkez`);
        const matchedCustom =
          (centerIlce && distSet.has(centerIlce.districtId) ? centerIlce.districtId : null) ||
          targetCfg.customDistricts.find((spec) =>
            spec.ilceIds.some((id) => id === `${prefix}-merkez` || id.startsWith(`${prefix}-`))
          )?.id;
        if (matchedCustom && distSet.has(matchedCustom)) {
          const matchedIlId = targetRaw.districts.find((d) => d.id === matchedCustom)?.ilId ?? zoomedProvinceId;
          return {
            activeScope: { type: 'district', districtId: matchedCustom },
            zoomedProvinceId: allowIlce ? remapProv(matchedIlId) : null,
          };
        }
      }
    }
    const rawIlId = prevScope.districtId.split('-')[0];
    const p = remapProv(rawIlId);
    return {
      activeScope: p ? { type: 'province', ilId: p } : { type: 'national' },
      zoomedProvinceId,
    };
  }
  if (prevScope.type === 'ilce') {
    const mappedIlceId = targetCfg.ilceMergeMap?.[prevScope.ilceId] ?? prevScope.ilceId;
    const targetIlce = ilceMap.get(mappedIlceId);
    if (targetIlce && allowIlce) {
      return {
        activeScope: { type: 'ilce', ilceId: mappedIlceId },
        zoomedProvinceId: remapProv(targetIlce.ilId) ?? zoomedProvinceId,
      };
    }
    if (targetIlce) {
      const p = remapProv(targetIlce.ilId);
      return {
        activeScope: p ? { type: 'province', ilId: p } : { type: 'national' },
        zoomedProvinceId: null,
      };
    }
    const rawIlId = mappedIlceId.split('-')[0];
    const overrideIl = targetCfg.ilceProvinceOverrides?.[mappedIlceId];
    const p = remapProv(overrideIl || rawIlId);
    return {
      activeScope: p ? { type: 'province', ilId: p } : { type: 'national' },
      zoomedProvinceId: allowIlce ? p ?? zoomedProvinceId : null,
    };
  }
  if ((prevScope.type === 'abroad' || prevScope.type === 'abroadCountry') && !allowAbroadUi) {
    return { activeScope: { type: 'national' }, zoomedProvinceId };
  }
  return { activeScope: prevScope, zoomedProvinceId };
}

const derivedLocalWinnersCache = new Map<
  ArchiveElectionId,
  { year: number; provinces: Record<string, string>; ilceler: Record<string, string> }
>();

function topPartyFromShares(shares: Record<string, number> | undefined): string | null {
  if (!shares) return null;
  let bestId: string | null = null;
  let bestVal = -1;
  for (const [pid, val] of Object.entries(shares)) {
    if (typeof val !== 'number' || val <= 0) continue;
    if (val > bestVal) {
      bestVal = val;
      bestId = pid;
    }
  }
  return bestId;
}

export function getLocalWinnersForArchive(
  id: ArchiveElectionId
): {
  year: number;
  provinces: Record<string, string>;
  ilceler: Record<string, string>;
} | null {
  const staticBase =
    id === '2024_local'
      ? { year: 2024, provinces: WINNERS_2024_PROVINCES, ilceler: WINNERS_2024_ILCELER }
      : id === '2019_local'
      ? { year: 2019, provinces: WINNERS_2019_PROVINCES, ilceler: WINNERS_2019_ILCELER }
      : id === '2014_local'
      ? { year: 2014, provinces: WINNERS_2014_PROVINCES, ilceler: WINNERS_2014_ILCELER }
      : id === '2009_local'
      ? { year: 2009, provinces: WINNERS_2009_PROVINCES, ilceler: WINNERS_2009_ILCELER }
      : null;

  let base = staticBase;
  if (!base) {
    const cached = derivedLocalWinnersCache.get(id);
    if (cached) {
      base = cached;
    } else {
      const cfg = ARCHIVE_ELECTIONS[id];
      if (!cfg || cfg.defaultMode !== 'local') return null;
      const raw = getCachedRawBaseline(cfg.baselineKey);
      if (!raw) return null;
      const provinces: Record<string, string> = {};
      const ilceler: Record<string, string> = {};
      for (const prov of raw.provinces) {
        const w = topPartyFromShares(prov.mayorPartyShares);
        if (w) {
          provinces[prov.id] = w;
        } else {
          // Aggregate ilçe mayor shares fallback
          const agg: Record<string, number> = {};
          for (const ilce of raw.ilceler) {
            if (ilce.ilId !== prov.id) continue;
            const valid = ilce.registeredVoters * (ilce.turnout / 100) * (ilce.validVoteRatio / 100);
            const src = ilce.mayorPartyShares || ilce.partyShares;
            for (const [pid, pct] of Object.entries(src || {})) {
              agg[pid] = (agg[pid] || 0) + valid * (pct / 100);
            }
          }
          const aw = topPartyFromShares(agg);
          if (aw) provinces[prov.id] = aw;
        }
      }
      for (const ilce of raw.ilceler) {
        const w = topPartyFromShares(ilce.mayorPartyShares || ilce.partyShares);
        if (w) ilceler[ilce.id] = w;
      }
      const built = { year: cfg.year, provinces, ilceler };
      derivedLocalWinnersCache.set(id, built);
      base = built;
    }
  }

  const cfg = ARCHIVE_ELECTIONS[id];
  const provMergeMap = cfg?.provinceMergeMap;
  const provincesWithParents = provMergeMap ? { ...base.provinces } : base.provinces;
  if (provMergeMap) {
    for (const [childId, parentId] of Object.entries(provMergeMap)) {
      if (!provincesWithParents[childId] && provincesWithParents[parentId]) {
        provincesWithParents[childId] = provincesWithParents[parentId];
      }
    }
  }

  const mergeMap = cfg?.ilceMergeMap;
  const ilcelerWithParents = mergeMap ? { ...base.ilceler } : base.ilceler;
  if (mergeMap) {
    for (const [childId, parentId] of Object.entries(mergeMap)) {
      if (!ilcelerWithParents[childId] && ilcelerWithParents[parentId]) {
        ilcelerWithParents[childId] = ilcelerWithParents[parentId];
      }
    }
  }

  return { year: base.year, provinces: provincesWithParents, ilceler: ilcelerWithParents };
}

export function recomputeLocal(state: {
  localBaselineId: LocalBaselineId;
  activeArchiveId?: ArchiveElectionId | null;
  archiveComparisonId?: ArchiveComparisonRef | null;
  customBaseline?: BaselineDataset | null;
  customProvinces?: CustomProvinceDef[];
  ilceReassignments?: Record<string, string>;
  customDistrictSplits?: Record<string, CustomDistrictSpec[]>;
  autoSplitLargeProvinces?: boolean;
  parties: PartyConfig[];
  localSwingMode: SwingMode;
  localProvinceMode: LocalProvinceMode;
  localTargetShares: Record<string, number>;
  localTargetTurnout: number;
  localVoterScaleFactor: number;
  localProvinceOverrides: Record<string, ProvinceOverride>;
  localIlceOverrides: Record<string, IlceOverride>;
  localAllianceRules: LocalAllianceRule[];
  localIncumbency: LocalIncumbencyConfig;
  localDefections: LocalDefectionConfig;
  localBuffs: LocalBuffRule[];
  buffPreserveNational?: boolean;
  localPartyTurnoutMultipliers?: Record<string, number>;
  localProvinceTurnoutMultipliers?: Record<string, Record<string, number>>;
}): ComputedLocalProjection {
  const activeCfg = state.activeArchiveId ? ARCHIVE_ELECTIONS[state.activeArchiveId] : null;
  const isArchiveLocal = Boolean(activeCfg && activeCfg.defaultMode === 'local');
  const compareLocalId =
    state.activeArchiveId && isArchiveLocal
      ? state.archiveComparisonId &&
        state.archiveComparisonId !== 'self' &&
        ARCHIVE_ELECTIONS[state.archiveComparisonId]?.defaultMode === 'local'
        ? state.archiveComparisonId
        : state.activeArchiveId
      : null;
  const refWinners =
    (compareLocalId ? getLocalWinnersForArchive(compareLocalId) : null) ??
    (state.activeArchiveId && isArchiveLocal ? getLocalWinnersForArchive(state.activeArchiveId) : null);
  const rawBaseline =
    isArchiveLocal && state.customBaseline
      ? state.customBaseline
      : isArchiveLocal && activeCfg
      ? getCachedRawBaseline(activeCfg.baselineKey) ?? getCachedLocalBaseline(state.localBaselineId)
      : getCachedLocalBaseline(state.localBaselineId);
  const cfg = {
    customProvinces: state.customProvinces || [],
    ilceReassignments: state.ilceReassignments || {},
    customDistrictSplits: state.customDistrictSplits || {},
    autoSplitLargeProvinces: Boolean(state.autoSplitLargeProvinces),
  };
  const baseline = hasCustomMapChanges(cfg)
    ? applyCustomMapToBaseline(rawBaseline, cfg)
    : rawBaseline;
  return computeLocalProjection({
    baseline,
    parties: state.parties,
    swingMode: state.localSwingMode,
    localProvinceMode: state.localProvinceMode,
    targetShares: state.localTargetShares,
    targetTurnout: state.localTargetTurnout,
    voterScaleFactor: state.localVoterScaleFactor,
    provinceOverrides: state.localProvinceOverrides,
    ilceOverrides: state.localIlceOverrides,
    localAllianceRules: state.localAllianceRules,
    localIncumbency: state.localIncumbency,
    localDefections: state.localDefections,
    localBuffs: state.localBuffs,
    buffPreserveNational: state.buffPreserveNational,
    partyTurnoutMultipliers: state.localPartyTurnoutMultipliers,
    provinceTurnoutMultipliers: state.localProvinceTurnoutMultipliers,
    buyuksehirIds: getArchiveBuyuksehirIds(state.activeArchiveId),
    referenceYear: refWinners?.year ?? (isArchiveLocal && activeCfg ? activeCfg.year : 2024),
    referenceProvinceWinners: refWinners?.provinces,
    referenceIlceWinners: refWinners?.ilceler,
  });
}

export const initialBaseline = getCachedBaseline('blended_90_10', null);
export const initialLocalBaseline = getCachedLocalBaseline('2024_local');
export const initialRaw2023 = getCachedRaw2023();

export const initialPresTargetShares = deriveCandidateSharesFromParties(
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  DEFAULT_TARGET_SHARES
);
export const initialPresTransferMatrix = buildDefaultTransferMatrix(
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  'imamoglu',
  'erdogan'
);
export const initialPresR2Dynamics = buildDefaultPresidentialR2Dynamics(DEFAULT_PRESIDENTIAL_CANDIDATES);
export const initialLocalIncumbency = buildDefaultLocalIncumbencyConfig();
export const initialLocalDefections = buildDefaultLocalDefectionConfig();
export const initialLocalBuffs = buildDefaultLocalBuffs();
export const initialPresAbroadConfig: AbroadVoteConfig = {
  ...initialBaseline.abroad,
  partyShares: { ...initialBaseline.abroad.partyShares },
};

export const initialPresidentialProjection = computePresidentialProjection({
  baseline: initialBaseline,
  parties: DEFAULT_PARTIES,
  candidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
  swingMode: 'corridor',
  candidateTargetShares: initialPresTargetShares,
  targetTurnout: initialBaseline.nationalBaseTurnout,
  voterScaleFactor: 1.0,
  abroadConfig: initialPresAbroadConfig,
  provinceOverrides: {},
  ilceOverrides: {},
  transferMatrix: initialPresTransferMatrix,
  round2Dynamics: initialPresR2Dynamics,
  referencePartyWeights: DEFAULT_TARGET_SHARES,
});

export const initialLocalProjection = computeLocalProjection({
  baseline: initialLocalBaseline,
  parties: DEFAULT_PARTIES,
  swingMode: 'log_odds',
  localProvinceMode: 'merkez_ilce',
  targetShares: { ...DEFAULT_TARGET_SHARES },
  targetTurnout: initialLocalBaseline.nationalBaseTurnout,
  voterScaleFactor: 1.0,
  provinceOverrides: {},
  ilceOverrides: {},
  localAllianceRules: DEFAULT_LOCAL_ALLIANCE_RULES,
  localIncumbency: initialLocalIncumbency,
  localDefections: initialLocalDefections,
});

export const initialBaselineProjection = runMultiLayerProjection({
  baseline: initialRaw2023,
  parties: DEFAULT_PARTIES,
  alliances: DEFAULT_ALLIANCES,
  swingMode: 'proportional',
  dhondtMode: '2022_separate',
  thresholdPct: 7.0,
  majorityBonus: { mode: 'fixed_seats', bonusSeats: 50, minSharePct: 25 },
  nationalTargetShares: { ...initialRaw2023.nationalBaseShares },
  nationalTargetTurnout: initialRaw2023.nationalBaseTurnout,
  nationalVoterScaleFactor: 1.0,
  abroadConfig: { ...initialRaw2023.abroad, partyShares: { ...initialRaw2023.abroad.partyShares } },
  ilceOverrides: {},
  districtOverrides: {},
  provinceOverrides: {},
  jointListRules: [],
  localBuffs: initialLocalBuffs,
});

export const initialProjection = runMultiLayerProjection({
  baseline: initialBaseline,
  parties: DEFAULT_PARTIES,
  alliances: DEFAULT_ALLIANCES,
  swingMode: 'corridor',
  dhondtMode: '2022_separate',
  thresholdPct: 7.0,
  majorityBonus: { mode: 'fixed_seats', bonusSeats: 50, minSharePct: 25 },
  nationalTargetShares: { ...DEFAULT_TARGET_SHARES },
  nationalTargetTurnout: initialBaseline.nationalBaseTurnout,
  nationalVoterScaleFactor: 1.0,
  abroadConfig: { ...initialBaseline.abroad, partyShares: { ...initialBaseline.abroad.partyShares } },
  ilceOverrides: {},
  districtOverrides: {},
  provinceOverrides: {},
  jointListRules: [],
  localBuffs: initialLocalBuffs,
  buffPreserveNational: true,
});

export const historyManager = new ScenarioHistoryManager();

export {
  DEFAULT_ALLIANCES,
  DEFAULT_LOCAL_ALLIANCE_RULES,
  DEFAULT_PARTIES,
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  buildDefaultLocalBuffs,
  buildDefaultLocalDefectionConfig,
  buildDefaultLocalIncumbencyConfig,
  buildDefaultPresidentialR2Dynamics,
  buildDefaultTransferMatrix,
  deriveCandidateSharesFromParties,
};
