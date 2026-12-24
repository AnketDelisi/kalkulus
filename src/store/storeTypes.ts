import type { StoreApi } from 'zustand';
import type { ScenarioHistorySnapshot } from './storeHistory';
import type { DistrictOverride, IlceOverride, ProvinceOverride } from '../engine/swing';
import type {
  AbroadVoteConfig,
  AllianceConfig,
  ArchiveCategory,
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
  FinalistR2Dynamic,
  FullTurkeyMapPresetId,
  JointListRule,
  Language,
  LocalAllianceRule,
  LocalBaselineId,
  LocalBuffRule,
  LocalDefectionConfig,
  LocalDefectionEntry,
  LocalIncumbencyConfig,
  LocalProvinceMode,
  LocalReferenceBaseline,
  MajorityBonusConfig,
  MapColorMode,
  MapLayerMode,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRound2Dynamics,
  PresidentialRoundView,
  PresidentialTransferSplit,
  SwingMode,
} from '../types/election';

export type ActiveEditorScope =
  | { type: 'national' }
  | { type: 'abroad' }
  | { type: 'abroadCountry'; countryId: string }
  | { type: 'province'; ilId: string }
  | { type: 'district'; districtId: string }
  | { type: 'ilce'; ilceId: string };

export interface CustomSelection {
  provinceIds: string[];
  districtIds: string[];
  ilceIds: string[];
}

export interface ElectionStoreState {
  lang: Language;
  theme: 'light' | 'dark';
  electionMode: ElectionMode;
  baselineId: BaselineId;
  customBaseline: BaselineDataset | null;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  swingMode: SwingMode;
  dhondtMode: DHondtMode;
  thresholdPct: number;
  majorityBonus: MajorityBonusConfig;

  // National & Abroad user inputs
  nationalTargetShares: Record<string, number>;
  nationalTargetTurnout: number;
  nationalVoterScaleFactor: number;
  abroadConfig: AbroadVoteConfig;

  // Hierarchical overrides
  provinceOverrides: Record<string, ProvinceOverride>;
  districtOverrides: Record<string, DistrictOverride>;
  ilceOverrides: Record<string, IlceOverride>;
  abroadCountryOverrides: Record<string, ProvinceOverride>;

  // Tactical voting / joint candidate lists & local strength buffs
  jointListRules: JointListRule[];
  localBuffs: LocalBuffRule[];
  buffPreserveNational: boolean;
  customProvinces: CustomProvinceDef[];
  ilceReassignments: Record<string, string>;
  customDistrictSplits: Record<string, CustomDistrictSpec[]>;
  autoSplitLargeProvinces: boolean;

  // Presidential slice
  presBaselineId: BaselineId;
  presSwingMode: SwingMode;
  presCandidates: PresidentialCandidateConfig[];
  presTargetShares: Record<string, number>;
  presTargetTurnout: number;
  presVoterScaleFactor: number;
  presAbroadConfig: AbroadVoteConfig;
  presProvinceOverrides: Record<string, ProvinceOverride>;
  presIlceOverrides: Record<string, IlceOverride>;
  presAbroadCountryOverrides: Record<string, ProvinceOverride>;
  presTransferMatrix: Record<string, PresidentialTransferSplit>;
  presTransferFinalists: [string, string] | null;
  presR2Dynamics: PresidentialRound2Dynamics;
  presRoundView: PresidentialRoundView;
  presidentialProjection: ComputedPresidentialProjection;

  // Local election slice
  localBaselineId: LocalBaselineId;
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
  localProjection: ComputedLocalProjection;
  partyTurnoutMultipliers: Record<string, number>;
  provinceTurnoutMultipliers: Record<string, Record<string, number>>;
  localPartyTurnoutMultipliers: Record<string, number>;
  localProvinceTurnoutMultipliers: Record<string, Record<string, number>>;
  presCandidateTurnoutMultipliers: Record<string, number>;
  presProvinceTurnoutMultipliers: Record<string, Record<string, number>>;

  // Map & UI selection state
  mapLayer: MapLayerMode;
  mapColorMode: MapColorMode;
  mapFocusEntityId: string | null;
  activeArchiveId: ArchiveElectionId | null;
  archiveWhatIfParl: boolean;
  archiveLoading: boolean;
  archiveComparisonId: ArchiveComparisonRef | null;
  archiveSelfBaselineProjection: ComputedElectionProjection;
  archiveComparisonProjection: ComputedElectionProjection | null;
  archivePresSelfBaselineProjection: ComputedPresidentialProjection | null;
  archivePresComparisonProjection: ComputedPresidentialProjection | null;
  preArchiveSnapshot: ScenarioHistorySnapshot | null;
  zoomedProvinceId: string | null;
  activeScope: ActiveEditorScope;
  multiSelectMode: boolean;
  customSelection: CustomSelection;

  // Computed results (memoized & updated on every state change)
  baselinesReady: boolean;
  localBaselineLoading: boolean;
  projection: ComputedElectionProjection;
  baselineProjection: ComputedElectionProjection;
  official2023Projection: ComputedElectionProjection;
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  undo: () => void;
  redo: () => void;
  initBaselines: () => Promise<void>;
  setLanguage: (lang: Language) => void;
  toggleTheme: () => void;
  setElectionMode: (mode: ElectionMode) => void;
  setBaselineId: (id: BaselineId) => void;
  loadCustomBaseline: (dataset: BaselineDataset) => void;
  setSwingMode: (mode: SwingMode) => void;
  setDHondtMode: (mode: DHondtMode) => void;
  setThresholdPct: (pct: number) => void;
  setMajorityBonus: (partial: Partial<MajorityBonusConfig>) => void;
  setMapLayer: (layer: MapLayerMode) => void;
  setMapColorMode: (mode: MapColorMode) => void;
  setMapFocusEntityId: (entityId: string | null) => void;
  enterArchiveElection: (id: ArchiveElectionId, whatIfParl?: boolean) => Promise<void>;
  setArchiveComparisonId: (compareId: ArchiveComparisonRef) => Promise<void>;
  stepArchiveElection: (delta: 1 | -1, categoryFilter?: ArchiveCategory | 'all') => Promise<void>;
  exitArchiveMode: () => void;
  setZoomedProvinceId: (ilId: string | null) => void;
  setActiveScope: (scope: ActiveEditorScope) => void;
  setMultiSelectMode: (enabled: boolean) => void;
  toggleCustomSelectionProvince: (ilId: string) => void;
  toggleCustomSelectionDistrict: (districtId: string, parentIlId?: string) => void;
  toggleCustomSelectionIlce: (ilceId: string, parentIlId?: string) => void;
  setCustomSelection: (selection: CustomSelection) => void;
  clearCustomSelection: () => void;

  // Input editing actions
  updateNationalPartyShare: (partyId: string, share: number) => void;
  setNationalSharesBulk: (shares: Record<string, number>) => void;
  normalizeActiveScopeShares: () => void;
  sendActiveScopeRemainderToOther: () => void;
  setNationalTurnout: (turnout: number) => void;
  setNationalRegisteredVoters: (totalVoters: number) => void;
  setPartyTurnoutMultiplier: (partyId: string, factor: number) => void;
  resetPartyTurnoutMultipliers: () => void;
  setProvinceTurnoutMultiplier: (ilId: string, partyId: string, factor: number) => void;
  resetProvinceTurnoutMultipliers: (ilId: string) => void;
  setLocalPartyTurnoutMultiplier: (partyId: string, factor: number) => void;
  resetLocalPartyTurnoutMultipliers: () => void;
  setLocalProvinceTurnoutMultiplier: (ilId: string, partyId: string, factor: number) => void;
  resetLocalProvinceTurnoutMultipliers: (ilId: string) => void;
  setPresCandidateTurnoutMultiplier: (candidateId: string, factor: number) => void;
  resetPresCandidateTurnoutMultipliers: () => void;
  setPresProvinceTurnoutMultiplier: (ilId: string, candidateId: string, factor: number) => void;
  resetPresProvinceTurnoutMultipliers: (ilId: string) => void;

  // Abroad editing actions
  updateAbroadConfig: (partial: Partial<AbroadVoteConfig>) => void;
  updateAbroadPartyShare: (partyId: string, share: number) => void;
  updateAbroadCountryShare: (countryId: string, partyId: string, share: number) => void;
  updateAbroadCountryTurnoutAndVoters: (
    countryId: string,
    turnout?: number,
    registeredVoters?: number
  ) => void;
  unlockAbroadCountry: (countryId: string) => void;

  // Province / District / İlçe override actions
  updateProvinceShare: (ilId: string, partyId: string, share: number) => void;
  updateProvinceTurnoutAndVoters: (ilId: string, turnout?: number, registeredVoters?: number) => void;
  unlockProvince: (ilId: string) => void;

  updateDistrictShare: (districtId: string, partyId: string, share: number) => void;
  updateDistrictTurnoutAndVoters: (districtId: string, turnout?: number, registeredVoters?: number) => void;
  updateDistrictMpCount: (districtId: string, mpCount: number) => void;
  unlockDistrict: (districtId: string) => void;

  updateIlceShare: (ilceId: string, partyId: string, share: number) => void;
  updateIlceTurnoutAndVoters: (ilceId: string, turnout?: number, registeredVoters?: number) => void;
  unlockIlce: (ilceId: string) => void;

  resetAllLocks: () => void;
  resetAllToBaseline: () => void;

  // Party, Alliance & Joint List management
  addCustomParty: (
    shortName: string,
    fullName: string,
    color: string,
    allianceId: string | null,
    proxyWeights?: Record<string, number>,
    options?: { logoUrl?: string; logoPreserveColors?: boolean; thresholdExempt?: boolean }
  ) => void;
  updatePartyConfig: (partyId: string, partial: Partial<PartyConfig>) => void;
  removeCustomParty: (partyId: string) => void;
  togglePartyHidden: (partyId: string) => void;
  resetPartyColors: () => void;
  addAlliance: (name: string, shortName: string, color: string) => void;
  updateAlliance: (id: string, partial: Partial<Omit<AllianceConfig, 'id'>>) => void;
  removeAlliance: (id: string) => void;
  addJointListRule: (rule: Omit<JointListRule, 'id'>) => void;
  updateJointListRule: (id: string, partial: Partial<JointListRule>) => void;
  removeJointListRule: (id: string) => void;
  addLocalBuff: (rule: Omit<LocalBuffRule, 'id'>) => void;
  updateLocalBuff: (id: string, partial: Partial<LocalBuffRule>) => void;
  removeLocalBuff: (id: string) => void;
  toggleLocalBuff: (id: string) => void;
  clearLocalBuffsForUnit: (mode: ElectionMode, unitType: LocalBuffRule['unitType'], unitId: string) => void;
  setLocalBuffsEnabledForTarget: (mode: ElectionMode, targetId: string, enabled: boolean) => void;
  setAllLocalBuffsEnabled: (mode: ElectionMode, enabled: boolean) => void;
  setBuffPreserveNational: (enabled: boolean) => void;
  resetLocalBuffsToDefault: () => void;

  // Custom Provinces & Redistricting (81+ / 81- / Districts)
  addCustomProvince: (def: CustomProvinceDef) => void;
  updateCustomProvince: (id: string, partial: Partial<Omit<CustomProvinceDef, 'id'>>) => void;
  removeCustomProvince: (id: string) => void;
  reassignIlcesToProvince: (targetIlId: string, ilceIds: string[]) => void;
  setProvinceDistrictSplit: (ilId: string, districts: CustomDistrictSpec[] | null) => void;
  setAutoSplitLargeProvinces: (enabled: boolean) => void;
  applyFullTurkeyMapPreset: (presetId: FullTurkeyMapPresetId) => void;
  paintIlceToDistrict: (ilceId: string, targetDistrictId: string) => void;
  createBrushDistrict: (ilceId: string, name?: string) => string | null;
  clearCustomProvinces: () => void;

  // Scenario Import / Export
  exportScenarioJson: () => string;
  importScenarioJson: (jsonStr: string) => boolean;

  // Presidential Actions
  setPresBaselineId: (id: BaselineId) => void;
  setPresSwingMode: (mode: SwingMode) => void;
  setPresRoundView: (view: PresidentialRoundView) => void;
  updatePresCandidateShare: (candidateId: string, share: number) => void;
  setPresSharesBulk: (shares: Record<string, number>) => void;
  normalizePresCandidateShares: () => void;
  sendPresRemainderToOther: () => void;
  setPresTurnout: (turnout: number) => void;
  setPresRegisteredVoters: (totalVoters: number) => void;
  updatePresAbroadConfig: (partial: Partial<AbroadVoteConfig>) => void;
  addPresCandidate: (
    name: string,
    shortName: string,
    color: string,
    options?: { logoUrl?: string; logoPreserveColors?: boolean }
  ) => void;
  updatePresCandidate: (candidateId: string, partial: Partial<PresidentialCandidateConfig>) => void;
  removePresCandidate: (candidateId: string) => void;
  assignPartyToCandidate: (partyId: string, targetCandidateId: string) => void;
  syncPresidentialFromParliamentary: () => void;
  updatePresTransfer: (eliminatedId: string, partial: Partial<PresidentialTransferSplit>) => void;
  resetPresTransfersToDefault: () => void;
  setPresR2Dynamics: (partial: Partial<PresidentialRound2Dynamics>) => void;
  setPresFinalistR2Dynamic: (candidateId: string, partial: Partial<FinalistR2Dynamic>) => void;
  resetPresR2Dynamics: (neutral?: boolean) => void;
  updatePresProvinceShare: (ilId: string, candidateId: string, share: number) => void;
  updatePresProvinceTurnoutAndVoters: (
    ilId: string,
    turnout?: number,
    registeredVoters?: number
  ) => void;
  unlockPresProvince: (ilId: string) => void;
  updatePresIlceShare: (ilceId: string, candidateId: string, share: number) => void;
  updatePresIlceTurnoutAndVoters: (
    ilceId: string,
    turnout?: number,
    registeredVoters?: number
  ) => void;
  unlockPresIlce: (ilceId: string) => void;
  updatePresAbroadCountryShare: (countryId: string, candidateId: string, share: number) => void;
  updatePresAbroadCountryTurnoutAndVoters: (
    countryId: string,
    turnout?: number,
    registeredVoters?: number
  ) => void;
  unlockPresAbroadCountry: (countryId: string) => void;
  resetPresidential: () => void;

  // Local Election Actions
  setLocalBaselineId: (id: LocalBaselineId) => void;
  setLocalSwingMode: (mode: SwingMode) => void;
  setLocalProvinceMode: (mode: LocalProvinceMode) => void;
  updateLocalPartyShare: (partyId: string, share: number) => void;
  setLocalSharesBulk: (shares: Record<string, number>) => void;
  normalizeLocalShares: (scopeType?: 'province' | 'ilce', scopeId?: string) => void;
  sendLocalRemainderToOther: (scopeType?: 'province' | 'ilce', scopeId?: string) => void;
  setLocalTurnout: (turnout: number) => void;
  setLocalRegisteredVoters: (totalVoters: number) => void;
  syncLocalFromParliamentary: () => void;
  updateLocalProvinceShare: (ilId: string, partyId: string, share: number) => void;
  updateLocalProvinceTurnoutAndVoters: (ilId: string, turnout?: number, registeredVoters?: number) => void;
  unlockLocalProvince: (ilId: string) => void;
  updateLocalIlceShare: (ilceId: string, partyId: string, share: number) => void;
  updateLocalIlceTurnoutAndVoters: (ilceId: string, turnout?: number, registeredVoters?: number) => void;
  unlockLocalIlce: (ilceId: string) => void;
  toggleLocalAllianceRule: (id: string) => void;
  updateLocalAllianceRule: (id: string, partial: Partial<LocalAllianceRule>) => void;
  addLocalAllianceRule: (rule: Omit<LocalAllianceRule, 'id'>) => void;
  removeLocalAllianceRule: (id: string) => void;
  setLocalIncumbencyIntensity: (intensityPct: number) => void;
  setLocalProvinceIncumbencyBonus: (provinceId: string, partyId: string, bonusPp: number, note?: string) => void;
  removeLocalProvinceIncumbencyBonus: (provinceId: string) => void;
  resetLocalIncumbency: (neutral?: boolean) => void;
  setLocalReferenceBaseline: (baseline: LocalReferenceBaseline) => void;
  setLocalIncludeKayyim: (include: boolean) => void;
  setLocalDefectionCarryover: (carryoverPct: number) => void;
  setLocalDefectionBacklash: (backlashPp: number) => void;
  toggleLocalDefectionEntry: (id: string) => void;
  addLocalDefectionEntry: (entry: Omit<LocalDefectionEntry, 'id'>) => void;
  removeLocalDefectionEntry: (id: string) => void;
  resetLocalDefections: () => void;
  resetLocal: () => void;
}

export type StoreSet = StoreApi<ElectionStoreState>['setState'];
export type StoreGet = StoreApi<ElectionStoreState>['getState'];
export type StoreCommit = (
  updater: (state: ElectionStoreState) => Partial<ElectionStoreState>,
  coalesceKey?: string
) => void;

export interface StoreSliceContext {
  set: StoreSet;
  get: StoreGet;
  commit: StoreCommit;
}
