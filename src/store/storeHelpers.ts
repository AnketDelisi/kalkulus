import { ScenarioHistoryManager } from './storeHistory';
import {
  getCachedBaseline,
  getCachedLocalBaseline,
  getCachedPresidentialEmpiricalData,
  getCachedRaw2023,
  getCachedRawBaseline,
} from '../data/baselineCache';
import { ARCHIVE_ELECTIONS, getArchiveBuyuksehirIds } from '../data/archiveRegistry';
import { DEFAULT_ALLIANCES, DEFAULT_PARTIES } from '../data/defaultParties';
import { DEFAULT_LOCAL_ALLIANCE_RULES } from '../data/local2024Winners';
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
  buildArchiveCouncilDataset,
  buildArchiveMayoralDataset,
  computeOfficialArchiveProjection,
  getLocalWinnersForArchive,
  remapArchiveScopeAndZoom,
} from '../utils/archiveProjection';
import { toAsciiSlug } from '../utils/text';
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

export {
  buildArchiveCouncilDataset,
  buildArchiveMayoralDataset,
  computeOfficialArchiveProjection,
  getLocalWinnersForArchive,
  remapArchiveScopeAndZoom,
  toAsciiSlug,
};

export function getActiveBaseline(id: BaselineId, custom: BaselineDataset | null): BaselineDataset {
  return getCachedBaseline(id, custom);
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
