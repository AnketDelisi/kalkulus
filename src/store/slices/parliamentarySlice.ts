import { captureScenarioSnapshot } from '../storeHistory';
import {
  getCachedBaseline,
  getCachedLocalBaseline,
  getCachedRaw2023,
  getCachedRawBaseline,
  hasCachedLocalBaseline,
  initCoreBaselines,
  loadLocalBaseline,
  loadRawBaseline,
} from '../../data/baselineCache';
import {
  ARCHIVE_ELECTIONS,
  ARCHIVE_ELECTION_LIST,
  ArchiveElectionConfig,
  isArchiveAbroadUiEnabled,
  isArchiveIlceDrilldownEnabled,
} from '../../data/archiveRegistry';
import {
  alignParliamentaryComparison,
  alignPresidentialComparison,
  archiveFamily,
  prepareArchiveRaw,
} from '../../utils/archiveCompare';
import { computePresidentialProjection } from '../../engine/presidential';
import {
  DistrictOverride,
  IlceOverride,
  ProvinceOverride,
  normalizeSharesTo100,
  runMultiLayerProjection,
  sendRemainderToOther,
} from '../../engine/swing';
import type {
  AbroadVoteConfig,
  ArchiveComparisonRef,
  ArchiveElectionId,
  BaselineDataset,
  BaselineId,
  ComputedElectionProjection,
  ComputedPresidentialProjection,
  ElectionMode,
  JointListRule,
  LocalBuffRule,
  LocalProvinceMode,
  MajorityBonusConfig,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialTransferSplit,
  SwingMode,
} from '../../types/election';
import {
  DEFAULT_ALLIANCES,
  DEFAULT_LOCAL_ALLIANCE_RULES,
  DEFAULT_PARTIES,
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  DEFAULT_TARGET_SHARES,
  buildArchiveCouncilDataset,
  buildArchiveMayoralDataset,
  buildDefaultLocalBuffs,
  buildDefaultLocalDefectionConfig,
  buildDefaultLocalIncumbencyConfig,
  buildDefaultPresidentialR2Dynamics,
  buildDefaultTransferMatrix,
  deriveCandidateSharesFromParties,
  getActiveBaseline,
  getLocalWinnersForArchive,
  historyManager,
  initialBaseline,
  initialBaselineProjection,
  initialLocalBaseline,
  initialLocalBuffs,
  initialLocalDefections,
  initialLocalIncumbency,
  initialLocalProjection,
  initialPresAbroadConfig,
  initialPresR2Dynamics,
  initialPresTargetShares,
  initialPresTransferMatrix,
  initialPresidentialProjection,
  initialProjection,
  recompute,
  recomputeLocal,
  recomputePresidential,
  remapArchiveScopeAndZoom,
  toAsciiSlug,
} from '../storeHelpers';
import type { ElectionStoreState, StoreSliceContext } from '../storeTypes';


type ParliamentaryKeys =
  | 'baselineId'
  | 'customBaseline'
  | 'swingMode'
  | 'dhondtMode'
  | 'thresholdPct'
  | 'majorityBonus'
  | 'nationalTargetShares'
  | 'nationalTargetTurnout'
  | 'nationalVoterScaleFactor'
  | 'abroadConfig'
  | 'provinceOverrides'
  | 'districtOverrides'
  | 'ilceOverrides'
  | 'abroadCountryOverrides'
  | 'partyTurnoutMultipliers'
  | 'provinceTurnoutMultipliers'
  | 'projection'
  | 'baselineProjection'
  | 'official2023Projection'
  | 'setBaselineId'
  | 'setSwingMode'
  | 'setDHondtMode'
  | 'setThresholdPct'
  | 'setMajorityBonus'
  | 'updateNationalPartyShare'
  | 'setNationalSharesBulk'
  | 'setPartyTurnoutMultiplier'
  | 'resetPartyTurnoutMultipliers'
  | 'setProvinceTurnoutMultiplier'
  | 'resetProvinceTurnoutMultipliers'
  | 'normalizeActiveScopeShares'
  | 'sendActiveScopeRemainderToOther'
  | 'setNationalTurnout'
  | 'setNationalRegisteredVoters'
  | 'updateAbroadConfig'
  | 'updateAbroadPartyShare'
  | 'updateAbroadCountryShare'
  | 'updateAbroadCountryTurnoutAndVoters'
  | 'unlockAbroadCountry'
  | 'updateProvinceShare'
  | 'updateProvinceTurnoutAndVoters'
  | 'unlockProvince'
  | 'updateDistrictShare'
  | 'updateDistrictTurnoutAndVoters'
  | 'updateDistrictMpCount'
  | 'unlockDistrict'
  | 'updateIlceShare'
  | 'updateIlceTurnoutAndVoters'
  | 'unlockIlce';

export function createParliamentarySlice({ set, commit }: StoreSliceContext): Pick<ElectionStoreState, ParliamentaryKeys> {
  return {
    baselineId: 'blended_90_10',
    customBaseline: null,
    swingMode: 'corridor',
    dhondtMode: '2022_separate',
    thresholdPct: 7.0,
    majorityBonus: { mode: 'fixed_seats', bonusSeats: 50, minSharePct: 25 },
    nationalTargetShares: { ...DEFAULT_TARGET_SHARES },
    nationalTargetTurnout: initialBaseline.nationalBaseTurnout,
    nationalVoterScaleFactor: 1.0,
    abroadConfig: { ...initialBaseline.abroad, partyShares: { ...initialBaseline.abroad.partyShares } },
    provinceOverrides: {},
    districtOverrides: {},
    ilceOverrides: {},
    abroadCountryOverrides: {},
    partyTurnoutMultipliers: {},
    provinceTurnoutMultipliers: {},
    projection: initialProjection,
    baselineProjection: initialBaselineProjection,
    official2023Projection: initialBaselineProjection,

  setBaselineId: (id) =>
    set((state) => {
      const base = getActiveBaseline(id, state.customBaseline);
      const nextAbroad: AbroadVoteConfig = {
        ...base.abroad,
        partyShares: { ...base.abroad.partyShares },
      };
      // Preserve user's current nationalTargetShares when switching base election.
      const nextState = {
        ...state,
        baselineId: id,
        nationalTargetTurnout: base.nationalBaseTurnout,
        nationalVoterScaleFactor: 1.0,
        abroadConfig: nextAbroad,
        provinceOverrides: {},
        districtOverrides: {},
        ilceOverrides: {},
        abroadCountryOverrides: {},
      };
      const proj = recompute(nextState);
      const baselineProjection = runMultiLayerProjection({
        baseline: base,
        parties: state.parties,
        alliances: state.alliances,
        swingMode: 'corridor',
        dhondtMode: state.dhondtMode,
        thresholdPct: state.thresholdPct,
        nationalTargetShares: { ...base.nationalBaseShares },
        nationalTargetTurnout: base.nationalBaseTurnout,
        nationalVoterScaleFactor: 1.0,
        abroadConfig: { ...base.abroad, partyShares: { ...base.abroad.partyShares } },
        ilceOverrides: {},
        districtOverrides: {},
        provinceOverrides: {},
        abroadCountryOverrides: {},
        jointListRules: [],
      });
      return {
        ...nextState,
        projection: proj,
        baselineProjection,
      };
    }),

  setSwingMode: (swingMode) =>
    set((state) => {
      const next = { ...state, swingMode };
      return { swingMode, projection: recompute(next) };
    }),

  setDHondtMode: (dhondtMode) =>
    set((state) => {
      const next = { ...state, dhondtMode };
      const revert =
        state.activeArchiveId && state.archiveComparisonId && state.archiveComparisonId !== 'self'
          ? {
              archiveComparisonId: 'self' as ArchiveComparisonRef,
              baselineProjection: state.archiveSelfBaselineProjection,
              archiveComparisonProjection: null,
            }
          : {};
      return { dhondtMode, projection: recompute(next), ...revert };
    }),

  setThresholdPct: (thresholdPct) =>
    set((state) => {
      const clamped = Math.max(0, Math.min(25, thresholdPct));
      const next = { ...state, thresholdPct: clamped };
      const revert =
        state.activeArchiveId && state.archiveComparisonId && state.archiveComparisonId !== 'self'
          ? {
              archiveComparisonId: 'self' as ArchiveComparisonRef,
              baselineProjection: state.archiveSelfBaselineProjection,
              archiveComparisonProjection: null,
            }
          : {};
      return { thresholdPct: clamped, projection: recompute(next), ...revert };
    }),

  setMajorityBonus: (partial) =>
    commit((state) => {
      const majorityBonus: MajorityBonusConfig = {
        ...state.majorityBonus,
        ...partial,
        bonusSeats: Math.max(0, Math.min(300, Math.round(partial.bonusSeats ?? state.majorityBonus.bonusSeats))),
        minSharePct: Math.max(0, Math.min(60, Number(partial.minSharePct ?? state.majorityBonus.minSharePct) || 0)),
      };
      const next = { ...state, majorityBonus };
      return { majorityBonus, projection: recompute(next) };
    }),

  updateNationalPartyShare: (partyId, share) =>
    commit((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const nationalTargetShares = { ...state.nationalTargetShares, [partyId]: val };
      const next = { ...state, nationalTargetShares };
      return { nationalTargetShares, projection: recompute(next) };
    }, `nat-share:${partyId}`),

  setNationalSharesBulk: (shares) =>
    commit((state) => {
      const next = { ...state, nationalTargetShares: { ...shares } };
      return { nationalTargetShares: { ...shares }, projection: recompute(next) };
    }),

  setPartyTurnoutMultiplier: (partyId, factor) =>
    commit((state) => {
      const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1.0));
      const partyTurnoutMultipliers = { ...state.partyTurnoutMultipliers, [partyId]: clamped };
      const next = { ...state, partyTurnoutMultipliers };
      return { partyTurnoutMultipliers, projection: recompute(next) };
    }, `parl-turnout:${partyId}`),

  resetPartyTurnoutMultipliers: () =>
    commit((state) => {
      const next = { ...state, partyTurnoutMultipliers: {} };
      return { partyTurnoutMultipliers: {}, projection: recompute(next) };
    }),

  setProvinceTurnoutMultiplier: (ilId, partyId, factor) =>
    commit((state) => {
      const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1.0));
      const prevProv = state.provinceTurnoutMultipliers[ilId] || {};
      const provinceTurnoutMultipliers = {
        ...state.provinceTurnoutMultipliers,
        [ilId]: { ...prevProv, [partyId]: clamped },
      };
      const next = { ...state, provinceTurnoutMultipliers };
      return { provinceTurnoutMultipliers, projection: recompute(next) };
    }, `parl-prov-turnout:${ilId}:${partyId}`),

  resetProvinceTurnoutMultipliers: (ilId) =>
    commit((state) => {
      const provinceTurnoutMultipliers = { ...state.provinceTurnoutMultipliers };
      delete provinceTurnoutMultipliers[ilId];
      const next = { ...state, provinceTurnoutMultipliers };
      return { provinceTurnoutMultipliers, projection: recompute(next) };
    }),

  normalizeActiveScopeShares: () =>
    set((state) => {
      const scope = state.activeScope;
      if (scope.type === 'national') {
        const nationalTargetShares = normalizeSharesTo100(state.nationalTargetShares, state.parties);
        for (const k of Object.keys(nationalTargetShares)) {
          nationalTargetShares[k] = Number(nationalTargetShares[k].toFixed(2));
        }
        const next = { ...state, nationalTargetShares };
        return { nationalTargetShares, projection: recompute(next) };
      }
      if (scope.type === 'abroad') {
        const partyShares = normalizeSharesTo100(state.abroadConfig.partyShares, state.parties);
        for (const k of Object.keys(partyShares)) {
          partyShares[k] = Number(partyShares[k].toFixed(2));
        }
        const abroadConfig = { ...state.abroadConfig, partyShares, syncWithNationalSwing: false };
        const next = { ...state, abroadConfig };
        return { abroadConfig, projection: recompute(next) };
      }
      if (scope.type === 'province') {
        const currentShares =
          state.provinceOverrides[scope.ilId]?.partyShares ||
          state.projection.provinceResults[scope.ilId]?.partyShares ||
          {};
        const partyShares = normalizeSharesTo100(currentShares, state.parties);
        for (const k of Object.keys(partyShares)) partyShares[k] = Number(partyShares[k].toFixed(2));
        const provinceOverrides = {
          ...state.provinceOverrides,
          [scope.ilId]: {
            ...state.provinceOverrides[scope.ilId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, provinceOverrides };
        return { provinceOverrides, projection: recompute(next) };
      }
      if (scope.type === 'district') {
        const currentShares =
          state.districtOverrides[scope.districtId]?.partyShares ||
          state.projection.districtResults[scope.districtId]?.domesticPartyShares ||
          {};
        const partyShares = normalizeSharesTo100(currentShares, state.parties);
        for (const k of Object.keys(partyShares)) partyShares[k] = Number(partyShares[k].toFixed(2));
        const districtOverrides = {
          ...state.districtOverrides,
          [scope.districtId]: {
            ...state.districtOverrides[scope.districtId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, districtOverrides };
        return { districtOverrides, projection: recompute(next) };
      }
      if (scope.type === 'abroadCountry') {
        const currentShares =
          state.abroadCountryOverrides[scope.countryId]?.partyShares ||
          state.projection.abroadCountryResults[scope.countryId]?.partyShares ||
          {};
        const partyShares = normalizeSharesTo100(currentShares, state.parties);
        for (const k of Object.keys(partyShares)) partyShares[k] = Number(partyShares[k].toFixed(2));
        const abroadCountryOverrides = {
          ...state.abroadCountryOverrides,
          [scope.countryId]: {
            ...state.abroadCountryOverrides[scope.countryId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, abroadCountryOverrides };
        return { abroadCountryOverrides, projection: recompute(next) };
      }
      if (scope.type === 'ilce') {
        const currentShares =
          state.ilceOverrides[scope.ilceId]?.partyShares ||
          state.projection.ilceResults[scope.ilceId]?.partyShares ||
          {};
        const partyShares = normalizeSharesTo100(currentShares, state.parties);
        for (const k of Object.keys(partyShares)) partyShares[k] = Number(partyShares[k].toFixed(2));
        const ilceOverrides = {
          ...state.ilceOverrides,
          [scope.ilceId]: {
            ...state.ilceOverrides[scope.ilceId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, ilceOverrides };
        return { ilceOverrides, projection: recompute(next) };
      }
      return state;
    }),

  sendActiveScopeRemainderToOther: () =>
    set((state) => {
      const scope = state.activeScope;
      if (scope.type === 'national') {
        const nationalTargetShares = sendRemainderToOther(state.nationalTargetShares, state.parties);
        const next = { ...state, nationalTargetShares };
        return { nationalTargetShares, projection: recompute(next) };
      }
      if (scope.type === 'abroad') {
        const partyShares = sendRemainderToOther(state.abroadConfig.partyShares, state.parties);
        const abroadConfig = { ...state.abroadConfig, partyShares, syncWithNationalSwing: false };
        const next = { ...state, abroadConfig };
        return { abroadConfig, projection: recompute(next) };
      }
      if (scope.type === 'province') {
        const currentShares =
          state.provinceOverrides[scope.ilId]?.partyShares ||
          state.projection.provinceResults[scope.ilId]?.partyShares ||
          {};
        const partyShares = sendRemainderToOther(currentShares, state.parties);
        const provinceOverrides = {
          ...state.provinceOverrides,
          [scope.ilId]: {
            ...state.provinceOverrides[scope.ilId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, provinceOverrides };
        return { provinceOverrides, projection: recompute(next) };
      }
      if (scope.type === 'district') {
        const currentShares =
          state.districtOverrides[scope.districtId]?.partyShares ||
          state.projection.districtResults[scope.districtId]?.domesticPartyShares ||
          {};
        const partyShares = sendRemainderToOther(currentShares, state.parties);
        const districtOverrides = {
          ...state.districtOverrides,
          [scope.districtId]: {
            ...state.districtOverrides[scope.districtId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, districtOverrides };
        return { districtOverrides, projection: recompute(next) };
      }
      if (scope.type === 'abroadCountry') {
        const currentShares =
          state.abroadCountryOverrides[scope.countryId]?.partyShares ||
          state.projection.abroadCountryResults[scope.countryId]?.partyShares ||
          {};
        const partyShares = sendRemainderToOther(currentShares, state.parties);
        const abroadCountryOverrides = {
          ...state.abroadCountryOverrides,
          [scope.countryId]: {
            ...state.abroadCountryOverrides[scope.countryId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, abroadCountryOverrides };
        return { abroadCountryOverrides, projection: recompute(next) };
      }
      if (scope.type === 'ilce') {
        const currentShares =
          state.ilceOverrides[scope.ilceId]?.partyShares ||
          state.projection.ilceResults[scope.ilceId]?.partyShares ||
          {};
        const partyShares = sendRemainderToOther(currentShares, state.parties);
        const ilceOverrides = {
          ...state.ilceOverrides,
          [scope.ilceId]: {
            ...state.ilceOverrides[scope.ilceId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, ilceOverrides };
        return { ilceOverrides, projection: recompute(next) };
      }
      return state;
    }),

  setNationalTurnout: (turnout) =>
    set((state) => {
      const nationalTargetTurnout = Math.max(1, Math.min(100, turnout));
      const next = { ...state, nationalTargetTurnout };
      return { nationalTargetTurnout, projection: recompute(next) };
    }),

  setNationalRegisteredVoters: (totalVoters) =>
    set((state) => {
      const base = getActiveBaseline(state.baselineId, state.customBaseline);
      const baseVoters = base.ilceler.reduce((s, i) => s + i.registeredVoters, 0);
      const nationalVoterScaleFactor = baseVoters > 0 ? Math.max(0.1, totalVoters / baseVoters) : 1.0;
      const next = { ...state, nationalVoterScaleFactor };
      return { nationalVoterScaleFactor, projection: recompute(next) };
    }),

  updateAbroadConfig: (partial) =>
    commit((state) => {
      const abroadConfig = { ...state.abroadConfig, ...partial };
      const next = { ...state, abroadConfig };
      return { abroadConfig, projection: recompute(next) };
    }, 'abroad-cfg'),

  updateAbroadPartyShare: (partyId, share) =>
    commit((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const abroadConfig: AbroadVoteConfig = {
        ...state.abroadConfig,
        syncWithNationalSwing: false,
        partyShares: {
          ...state.abroadConfig.partyShares,
          [partyId]: val,
        },
      };
      const next = { ...state, abroadConfig };
      return { abroadConfig, projection: recompute(next) };
    }, `abroad-share:${partyId}`),

  updateAbroadCountryShare: (countryId, partyId, share) =>
    commit((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.abroadCountryOverrides[countryId]?.partyShares ||
        state.projection.abroadCountryResults[countryId]?.partyShares ||
        {};
      const nextShares = { ...existing, [partyId]: val };
      const abroadCountryOverrides: Record<string, ProvinceOverride> = {
        ...state.abroadCountryOverrides,
        [countryId]: {
          ...state.abroadCountryOverrides[countryId],
          partyShares: nextShares,
          isLocked: true,
        },
      };
      const next = { ...state, abroadCountryOverrides };
      return { abroadCountryOverrides, projection: recompute(next) };
    }, `abroad-c:${countryId}:${partyId}`),

  updateAbroadCountryTurnoutAndVoters: (countryId, turnout, registeredVoters) =>
    commit((state) => {
      const current = state.abroadCountryOverrides[countryId] || { isLocked: true };
      const abroadCountryOverrides: Record<string, ProvinceOverride> = {
        ...state.abroadCountryOverrides,
        [countryId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters:
            registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, abroadCountryOverrides };
      return { abroadCountryOverrides, projection: recompute(next) };
    }, `abroad-ctv:${countryId}`),

  unlockAbroadCountry: (countryId) =>
    commit((state) => {
      const abroadCountryOverrides = { ...state.abroadCountryOverrides };
      delete abroadCountryOverrides[countryId];
      const next = { ...state, abroadCountryOverrides };
      return { abroadCountryOverrides, projection: recompute(next) };
    }),

  updateProvinceShare: (ilId, partyId, share) =>
    commit((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing = state.provinceOverrides[ilId]?.partyShares ||
        state.projection.provinceResults[ilId]?.partyShares || {};
      const nextShares = { ...existing, [partyId]: val };
      const provinceOverrides: Record<string, ProvinceOverride> = {
        ...state.provinceOverrides,
        [ilId]: {
          ...state.provinceOverrides[ilId],
          partyShares: nextShares,
          isLocked: true,
        },
      };
      const next = { ...state, provinceOverrides };
      return { provinceOverrides, projection: recompute(next) };
    }, `prov-share:${ilId}:${partyId}`),

  updateProvinceTurnoutAndVoters: (ilId, turnout, registeredVoters) =>
    commit((state) => {
      const current = state.provinceOverrides[ilId] || { isLocked: true };
      const provinceOverrides: Record<string, ProvinceOverride> = {
        ...state.provinceOverrides,
        [ilId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters: registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, provinceOverrides };
      return { provinceOverrides, projection: recompute(next) };
    }, `prov-tv:${ilId}`),

  unlockProvince: (ilId) =>
    commit((state) => {
      const provinceOverrides = { ...state.provinceOverrides };
      delete provinceOverrides[ilId];
      const next = { ...state, provinceOverrides };
      return { provinceOverrides, projection: recompute(next) };
    }),

  updateDistrictShare: (districtId, partyId, share) =>
    commit((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.districtOverrides[districtId]?.partyShares ||
        state.projection.districtResults[districtId]?.domesticPartyShares ||
        {};
      const nextShares = { ...existing, [partyId]: val };
      const districtOverrides: Record<string, DistrictOverride> = {
        ...state.districtOverrides,
        [districtId]: {
          ...state.districtOverrides[districtId],
          partyShares: nextShares,
          isLocked: true,
        },
      };
      const next = { ...state, districtOverrides };
      return { districtOverrides, projection: recompute(next) };
    }, `dist-share:${districtId}:${partyId}`),

  updateDistrictTurnoutAndVoters: (districtId, turnout, registeredVoters) =>
    set((state) => {
      const current = state.districtOverrides[districtId] || { isLocked: true };
      const districtOverrides: Record<string, DistrictOverride> = {
        ...state.districtOverrides,
        [districtId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters: registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, districtOverrides };
      return { districtOverrides, projection: recompute(next) };
    }),

  updateDistrictMpCount: (districtId, mpCount) =>
    set((state) => {
      const current = state.districtOverrides[districtId] || { isLocked: false };
      const districtOverrides: Record<string, DistrictOverride> = {
        ...state.districtOverrides,
        [districtId]: {
          ...current,
          mpCount: Math.max(1, Math.round(mpCount)),
        },
      };
      const next = { ...state, districtOverrides };
      return { districtOverrides, projection: recompute(next) };
    }),

  unlockDistrict: (districtId) =>
    set((state) => {
      const districtOverrides = { ...state.districtOverrides };
      if (districtOverrides[districtId]) {
        const mpCount = districtOverrides[districtId].mpCount;
        if (mpCount !== undefined) {
          districtOverrides[districtId] = { isLocked: false, mpCount };
        } else {
          delete districtOverrides[districtId];
        }
      }
      const next = { ...state, districtOverrides };
      return { districtOverrides, projection: recompute(next) };
    }),

  updateIlceShare: (ilceId, partyId, share) =>
    commit((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.ilceOverrides[ilceId]?.partyShares ||
        state.projection.ilceResults[ilceId]?.partyShares ||
        {};
      const nextShares = { ...existing, [partyId]: val };
      const ilceOverrides: Record<string, IlceOverride> = {
        ...state.ilceOverrides,
        [ilceId]: {
          ...state.ilceOverrides[ilceId],
          partyShares: nextShares,
          isLocked: true,
        },
      };
      const next = { ...state, ilceOverrides };
      return { ilceOverrides, projection: recompute(next) };
    }, `ilce-share:${ilceId}:${partyId}`),

  updateIlceTurnoutAndVoters: (ilceId, turnout, registeredVoters) =>
    set((state) => {
      const current = state.ilceOverrides[ilceId] || { isLocked: true };
      const ilceOverrides: Record<string, IlceOverride> = {
        ...state.ilceOverrides,
        [ilceId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters: registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, ilceOverrides };
      return { ilceOverrides, projection: recompute(next) };
    }),

  unlockIlce: (ilceId) =>
    set((state) => {
      const ilceOverrides = { ...state.ilceOverrides };
      delete ilceOverrides[ilceId];
      const next = { ...state, ilceOverrides };
      return { ilceOverrides, projection: recompute(next) };
    }),
  };
}
