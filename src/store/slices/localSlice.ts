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
  LocalDefectionConfig,
  LocalIncumbencyConfig,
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


type LocalKeys =
  | 'localBaselineId'
  | 'localSwingMode'
  | 'localProvinceMode'
  | 'localTargetShares'
  | 'localTargetTurnout'
  | 'localVoterScaleFactor'
  | 'localProvinceOverrides'
  | 'localIlceOverrides'
  | 'localAllianceRules'
  | 'localIncumbency'
  | 'localDefections'
  | 'localPartyTurnoutMultipliers'
  | 'localProvinceTurnoutMultipliers'
  | 'localBaselineLoading'
  | 'localProjection'
  | 'setLocalPartyTurnoutMultiplier'
  | 'resetLocalPartyTurnoutMultipliers'
  | 'setLocalProvinceTurnoutMultiplier'
  | 'resetLocalProvinceTurnoutMultipliers'
  | 'setLocalBaselineId'
  | 'setLocalSwingMode'
  | 'setLocalProvinceMode'
  | 'updateLocalPartyShare'
  | 'setLocalSharesBulk'
  | 'normalizeLocalShares'
  | 'sendLocalRemainderToOther'
  | 'setLocalTurnout'
  | 'setLocalRegisteredVoters'
  | 'syncLocalFromParliamentary'
  | 'updateLocalProvinceShare'
  | 'updateLocalProvinceTurnoutAndVoters'
  | 'unlockLocalProvince'
  | 'updateLocalIlceShare'
  | 'updateLocalIlceTurnoutAndVoters'
  | 'unlockLocalIlce'
  | 'toggleLocalAllianceRule'
  | 'updateLocalAllianceRule'
  | 'addLocalAllianceRule'
  | 'removeLocalAllianceRule'
  | 'setLocalIncumbencyIntensity'
  | 'setLocalProvinceIncumbencyBonus'
  | 'removeLocalProvinceIncumbencyBonus'
  | 'resetLocalIncumbency'
  | 'setLocalReferenceBaseline'
  | 'setLocalIncludeKayyim'
  | 'setLocalDefectionCarryover'
  | 'setLocalDefectionBacklash'
  | 'toggleLocalDefectionEntry'
  | 'addLocalDefectionEntry'
  | 'removeLocalDefectionEntry'
  | 'resetLocalDefections'
  | 'resetLocal';

export function createLocalSlice({ set, get, commit }: StoreSliceContext): Pick<ElectionStoreState, LocalKeys> {
  return {
    localBaselineId: '2024_local',
    localSwingMode: 'log_odds',
    localProvinceMode: 'merkez_ilce',
    localTargetShares: { ...DEFAULT_TARGET_SHARES },
    localTargetTurnout: initialLocalBaseline.nationalBaseTurnout,
    localVoterScaleFactor: 1.0,
    localProvinceOverrides: {},
    localIlceOverrides: {},
    localAllianceRules: DEFAULT_LOCAL_ALLIANCE_RULES,
    localIncumbency: initialLocalIncumbency,
    localDefections: initialLocalDefections,
    localPartyTurnoutMultipliers: {},
    localProvinceTurnoutMultipliers: {},
    localBaselineLoading: false,
    localProjection: initialLocalProjection,

  setLocalPartyTurnoutMultiplier: (partyId, factor) =>
    commit((state) => {
      const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1.0));
      const localPartyTurnoutMultipliers = { ...state.localPartyTurnoutMultipliers, [partyId]: clamped };
      const next = { ...state, localPartyTurnoutMultipliers };
      return { localPartyTurnoutMultipliers, localProjection: recomputeLocal(next) };
    }, `loc-turnout:${partyId}`),

  resetLocalPartyTurnoutMultipliers: () =>
    commit((state) => {
      const next = { ...state, localPartyTurnoutMultipliers: {} };
      return { localPartyTurnoutMultipliers: {}, localProjection: recomputeLocal(next) };
    }),

  setLocalProvinceTurnoutMultiplier: (ilId, partyId, factor) =>
    commit((state) => {
      const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1.0));
      const prevProv = state.localProvinceTurnoutMultipliers[ilId] || {};
      const localProvinceTurnoutMultipliers = {
        ...state.localProvinceTurnoutMultipliers,
        [ilId]: { ...prevProv, [partyId]: clamped },
      };
      const next = { ...state, localProvinceTurnoutMultipliers };
      return { localProvinceTurnoutMultipliers, localProjection: recomputeLocal(next) };
    }, `loc-prov-turnout:${ilId}:${partyId}`),

  resetLocalProvinceTurnoutMultipliers: (ilId) =>
    commit((state) => {
      const localProvinceTurnoutMultipliers = { ...state.localProvinceTurnoutMultipliers };
      delete localProvinceTurnoutMultipliers[ilId];
      const next = { ...state, localProvinceTurnoutMultipliers };
      return { localProvinceTurnoutMultipliers, localProjection: recomputeLocal(next) };
    }),

  setLocalBaselineId: (id) => {
    if (!hasCachedLocalBaseline(id)) {
      set({ localBaselineId: id, localBaselineLoading: true });
      void loadLocalBaseline(id)
        .then((base) => {
          if (get().localBaselineId !== id) return;
          set((state) => {
            const next = {
              ...state,
              localBaselineId: id,
              localTargetTurnout: base.nationalBaseTurnout,
              localVoterScaleFactor: 1.0,
              localProvinceOverrides: {},
              localIlceOverrides: {},
              localBaselineLoading: false,
            };
            return { ...next, localProjection: recomputeLocal(next) };
          });
        })
        .catch(() => {
          set({ localBaselineLoading: false });
        });
      return;
    }
    set((state) => {
      const base = getCachedLocalBaseline(id);
      const next = {
        ...state,
        localBaselineId: id,
        localBaselineLoading: false,
        localTargetTurnout: base.nationalBaseTurnout,
        localVoterScaleFactor: 1.0,
        localProvinceOverrides: {},
        localIlceOverrides: {},
      };
      return { ...next, localProjection: recomputeLocal(next) };
    });
  },

  setLocalSwingMode: (mode) =>
    set((state) => {
      const next = { ...state, localSwingMode: mode };
      return { localSwingMode: mode, localProjection: recomputeLocal(next) };
    }),

  setLocalProvinceMode: (mode) =>
    set((state) => {
      const next = { ...state, localProvinceMode: mode };
      return { localProvinceMode: mode, localProjection: recomputeLocal(next) };
    }),

  updateLocalPartyShare: (partyId, share) =>
    commit((state) => {
      const clamped = Math.max(0, Math.min(100, Number(share) || 0));
      const localTargetShares = { ...state.localTargetShares, [partyId]: clamped };
      const next = { ...state, localTargetShares };
      return { localTargetShares, localProjection: recomputeLocal(next) };
    }, `loc-share:${partyId}`),

  setLocalSharesBulk: (shares) =>
    commit((state) => {
      const localTargetShares = { ...shares };
      const next = { ...state, localTargetShares };
      return { localTargetShares, localProjection: recomputeLocal(next) };
    }),

  normalizeLocalShares: (scopeType?: 'province' | 'ilce', scopeId?: string) =>
    set((state) => {
      const targetType = scopeType || state.activeScope.type;
      const targetProvId =
        scopeType === 'province' && scopeId
          ? scopeId
          : state.activeScope.type === 'province'
          ? state.activeScope.ilId
          : null;
      const targetIlceId =
        scopeType === 'ilce' && scopeId
          ? scopeId
          : state.activeScope.type === 'ilce'
          ? state.activeScope.ilceId
          : null;

      if (targetType === 'province' && targetProvId) {
        const currentShares =
          state.localProvinceOverrides[targetProvId]?.partyShares ||
          state.localProjection.provinceResults[targetProvId]?.partyShares ||
          {};
        const partyShares = normalizeSharesTo100(currentShares, state.parties);
        for (const k of Object.keys(partyShares)) {
          partyShares[k] = Number(partyShares[k].toFixed(2));
        }
        const localProvinceOverrides = {
          ...state.localProvinceOverrides,
          [targetProvId]: {
            ...state.localProvinceOverrides[targetProvId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, localProvinceOverrides };
        return { localProvinceOverrides, localProjection: recomputeLocal(next) };
      }
      if (targetType === 'ilce' && targetIlceId) {
        const currentShares =
          state.localIlceOverrides[targetIlceId]?.partyShares ||
          state.localProjection.ilceResults[targetIlceId]?.partyShares ||
          {};
        const partyShares = normalizeSharesTo100(currentShares, state.parties);
        for (const k of Object.keys(partyShares)) {
          partyShares[k] = Number(partyShares[k].toFixed(2));
        }
        const localIlceOverrides = {
          ...state.localIlceOverrides,
          [targetIlceId]: {
            ...state.localIlceOverrides[targetIlceId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, localIlceOverrides };
        return { localIlceOverrides, localProjection: recomputeLocal(next) };
      }
      const normalized = normalizeSharesTo100(state.localTargetShares, state.parties);
      const rounded: Record<string, number> = {};
      for (const p of state.parties) {
        rounded[p.id] = Number((normalized[p.id] || 0).toFixed(2));
      }
      const next = { ...state, localTargetShares: rounded };
      return { localTargetShares: rounded, localProjection: recomputeLocal(next) };
    }),

  sendLocalRemainderToOther: (scopeType?: 'province' | 'ilce', scopeId?: string) =>
    set((state) => {
      const targetType = scopeType || state.activeScope.type;
      const targetProvId =
        scopeType === 'province' && scopeId
          ? scopeId
          : state.activeScope.type === 'province'
          ? state.activeScope.ilId
          : null;
      const targetIlceId =
        scopeType === 'ilce' && scopeId
          ? scopeId
          : state.activeScope.type === 'ilce'
          ? state.activeScope.ilceId
          : null;

      if (targetType === 'province' && targetProvId) {
        const currentShares =
          state.localProvinceOverrides[targetProvId]?.partyShares ||
          state.localProjection.provinceResults[targetProvId]?.partyShares ||
          {};
        const partyShares = sendRemainderToOther(currentShares, state.parties);
        const localProvinceOverrides = {
          ...state.localProvinceOverrides,
          [targetProvId]: {
            ...state.localProvinceOverrides[targetProvId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, localProvinceOverrides };
        return { localProvinceOverrides, localProjection: recomputeLocal(next) };
      }
      if (targetType === 'ilce' && targetIlceId) {
        const currentShares =
          state.localIlceOverrides[targetIlceId]?.partyShares ||
          state.localProjection.ilceResults[targetIlceId]?.partyShares ||
          {};
        const partyShares = sendRemainderToOther(currentShares, state.parties);
        const localIlceOverrides = {
          ...state.localIlceOverrides,
          [targetIlceId]: {
            ...state.localIlceOverrides[targetIlceId],
            partyShares,
            isLocked: true,
          },
        };
        const next = { ...state, localIlceOverrides };
        return { localIlceOverrides, localProjection: recomputeLocal(next) };
      }
      const balanced = sendRemainderToOther(state.localTargetShares, state.parties);
      const next = { ...state, localTargetShares: balanced };
      return { localTargetShares: balanced, localProjection: recomputeLocal(next) };
    }),

  setLocalTurnout: (turnout) =>
    set((state) => {
      const val = Math.max(0, Math.min(100, Number(turnout) || 0));
      const next = { ...state, localTargetTurnout: val };
      return { localTargetTurnout: val, localProjection: recomputeLocal(next) };
    }),

  setLocalRegisteredVoters: (totalVoters) =>
    set((state) => {
      const base = getCachedLocalBaseline(state.localBaselineId);
      const baseDom = base.ilceler.reduce((s, i) => s + i.registeredVoters, 0);
      const factor = baseDom > 0 ? Math.max(0.1, totalVoters / baseDom) : 1.0;
      const next = { ...state, localVoterScaleFactor: factor };
      return { localVoterScaleFactor: factor, localProjection: recomputeLocal(next) };
    }),

  syncLocalFromParliamentary: () =>
    set((state) => {
      const localTargetShares = { ...state.nationalTargetShares };
      const next = { ...state, localTargetShares };
      return { localTargetShares, localProjection: recomputeLocal(next) };
    }),

  updateLocalProvinceShare: (ilId, partyId, share) =>
    set((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.localProvinceOverrides[ilId]?.partyShares ||
        state.localProjection.provinceResults[ilId]?.partyShares ||
        {};
      const localProvinceOverrides: Record<string, ProvinceOverride> = {
        ...state.localProvinceOverrides,
        [ilId]: {
          ...state.localProvinceOverrides[ilId],
          partyShares: { ...existing, [partyId]: val },
          isLocked: true,
        },
      };
      const next = { ...state, localProvinceOverrides };
      return { localProvinceOverrides, localProjection: recomputeLocal(next) };
    }),

  updateLocalProvinceTurnoutAndVoters: (ilId, turnout, registeredVoters) =>
    set((state) => {
      const current = state.localProvinceOverrides[ilId] || { isLocked: true };
      const localProvinceOverrides: Record<string, ProvinceOverride> = {
        ...state.localProvinceOverrides,
        [ilId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters:
            registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, localProvinceOverrides };
      return { localProvinceOverrides, localProjection: recomputeLocal(next) };
    }),

  unlockLocalProvince: (ilId) =>
    set((state) => {
      const localProvinceOverrides = { ...state.localProvinceOverrides };
      delete localProvinceOverrides[ilId];
      const next = { ...state, localProvinceOverrides };
      return { localProvinceOverrides, localProjection: recomputeLocal(next) };
    }),

  updateLocalIlceShare: (ilceId, partyId, share) =>
    set((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.localIlceOverrides[ilceId]?.partyShares ||
        state.localProjection.ilceResults[ilceId]?.partyShares ||
        {};
      const localIlceOverrides: Record<string, IlceOverride> = {
        ...state.localIlceOverrides,
        [ilceId]: {
          ...state.localIlceOverrides[ilceId],
          partyShares: { ...existing, [partyId]: val },
          isLocked: true,
        },
      };
      const next = { ...state, localIlceOverrides };
      return { localIlceOverrides, localProjection: recomputeLocal(next) };
    }),

  updateLocalIlceTurnoutAndVoters: (ilceId, turnout, registeredVoters) =>
    set((state) => {
      const current = state.localIlceOverrides[ilceId] || { isLocked: true };
      const localIlceOverrides: Record<string, IlceOverride> = {
        ...state.localIlceOverrides,
        [ilceId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters:
            registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, localIlceOverrides };
      return { localIlceOverrides, localProjection: recomputeLocal(next) };
    }),

  unlockLocalIlce: (ilceId) =>
    set((state) => {
      const localIlceOverrides = { ...state.localIlceOverrides };
      delete localIlceOverrides[ilceId];
      const next = { ...state, localIlceOverrides };
      return { localIlceOverrides, localProjection: recomputeLocal(next) };
    }),

  toggleLocalAllianceRule: (id) =>
    set((state) => {
      const localAllianceRules = state.localAllianceRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      );
      const next = { ...state, localAllianceRules };
      return { localAllianceRules, localProjection: recomputeLocal(next) };
    }),

  updateLocalAllianceRule: (id, partial) =>
    set((state) => {
      const localAllianceRules = state.localAllianceRules.map((r) =>
        r.id === id ? { ...r, ...partial } : r
      );
      const next = { ...state, localAllianceRules };
      return { localAllianceRules, localProjection: recomputeLocal(next) };
    }),

  addLocalAllianceRule: (rule) =>
    set((state) => {
      const localAllianceRules = [
        ...state.localAllianceRules,
        { ...rule, id: `loc_rule_${Date.now()}` },
      ];
      const next = { ...state, localAllianceRules };
      return { localAllianceRules, localProjection: recomputeLocal(next) };
    }),

  removeLocalAllianceRule: (id) =>
    set((state) => {
      const localAllianceRules = state.localAllianceRules.filter((r) => r.id !== id);
      const next = { ...state, localAllianceRules };
      return { localAllianceRules, localProjection: recomputeLocal(next) };
    }),

  setLocalIncumbencyIntensity: (intensityPct) =>
    set((state) => {
      const clamped = Math.min(150, Math.max(0, Number(intensityPct) || 0));
      const localIncumbency: LocalIncumbencyConfig = {
        ...state.localIncumbency,
        intensityPct: clamped,
      };
      const next = { ...state, localIncumbency };
      return { localIncumbency, localProjection: recomputeLocal(next) };
    }),

  setLocalProvinceIncumbencyBonus: (provinceId, partyId, bonusPp, note) =>
    set((state) => {
      const clampedPp = Math.min(25, Math.max(-15, Number(bonusPp) || 0));
      const localIncumbency: LocalIncumbencyConfig = {
        ...state.localIncumbency,
        provinceBonuses: {
          ...state.localIncumbency.provinceBonuses,
          [provinceId]: {
            partyId,
            bonusPp: clampedPp,
            note: note ?? state.localIncumbency.provinceBonuses[provinceId]?.note,
          },
        },
      };
      const next = { ...state, localIncumbency };
      return { localIncumbency, localProjection: recomputeLocal(next) };
    }),

  removeLocalProvinceIncumbencyBonus: (provinceId) =>
    set((state) => {
      const provinceBonuses = { ...state.localIncumbency.provinceBonuses };
      delete provinceBonuses[provinceId];
      const localIncumbency: LocalIncumbencyConfig = {
        ...state.localIncumbency,
        provinceBonuses,
      };
      const next = { ...state, localIncumbency };
      return { localIncumbency, localProjection: recomputeLocal(next) };
    }),

  resetLocalIncumbency: (neutral = false) =>
    set((state) => {
      const baseInc = buildDefaultLocalIncumbencyConfig();
      const localIncumbency: LocalIncumbencyConfig = neutral
        ? { ...baseInc, intensityPct: 0 }
        : baseInc;
      const next = { ...state, localIncumbency };
      return { localIncumbency, localProjection: recomputeLocal(next) };
    }),

  setLocalReferenceBaseline: (referenceBaseline) =>
    set((state) => {
      const localDefections: LocalDefectionConfig = {
        ...state.localDefections,
        referenceBaseline,
      };
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  setLocalIncludeKayyim: (includeKayyim) =>
    set((state) => {
      const localDefections: LocalDefectionConfig = {
        ...state.localDefections,
        includeKayyim,
      };
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  setLocalDefectionCarryover: (carryoverPct) =>
    set((state) => {
      const clamped = Math.min(100, Math.max(0, Number(carryoverPct) || 0));
      const localDefections: LocalDefectionConfig = {
        ...state.localDefections,
        carryoverPct: clamped,
      };
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  setLocalDefectionBacklash: (backlashPp) =>
    set((state) => {
      const clamped = Math.min(8, Math.max(0, Number(backlashPp) || 0));
      const localDefections: LocalDefectionConfig = {
        ...state.localDefections,
        backlashPp: clamped,
      };
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  toggleLocalDefectionEntry: (id) =>
    set((state) => {
      const entries = state.localDefections.entries.map((e) =>
        e.id === id ? { ...e, enabled: !e.enabled } : e
      );
      const localDefections: LocalDefectionConfig = { ...state.localDefections, entries };
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  addLocalDefectionEntry: (entry) =>
    set((state) => {
      const id = `def-custom-${Date.now()}`;
      const entries = [{ ...entry, id }, ...state.localDefections.entries];
      const localDefections: LocalDefectionConfig = { ...state.localDefections, entries };
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  removeLocalDefectionEntry: (id) =>
    set((state) => {
      const entries = state.localDefections.entries.filter((e) => e.id !== id);
      const localDefections: LocalDefectionConfig = { ...state.localDefections, entries };
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  resetLocalDefections: () =>
    set((state) => {
      const localDefections = buildDefaultLocalDefectionConfig();
      const next = { ...state, localDefections };
      return { localDefections, localProjection: recomputeLocal(next) };
    }),

  resetLocal: () =>
    commit((state) => {
      const base = getCachedLocalBaseline(state.localBaselineId);
      const localTargetShares: Record<string, number> = {};
      for (const p of state.parties) {
        localTargetShares[p.id] = DEFAULT_TARGET_SHARES[p.id] ?? 0;
      }
      const next = {
        ...state,
        localSwingMode: 'log_odds' as SwingMode,
        localProvinceMode: 'merkez_ilce' as LocalProvinceMode,
        localTargetShares,
        localTargetTurnout: base.nationalBaseTurnout,
        localVoterScaleFactor: 1.0,
        localProvinceOverrides: {},
        localIlceOverrides: {},
        localPartyTurnoutMultipliers: {},
        localProvinceTurnoutMultipliers: {},
        localAllianceRules: DEFAULT_LOCAL_ALLIANCE_RULES,
        localIncumbency: buildDefaultLocalIncumbencyConfig(),
        localDefections: buildDefaultLocalDefectionConfig(),
        localBuffs: state.localBuffs.filter((b) => b.mode !== 'local'),
      };
      return { ...next, localProjection: recomputeLocal(next) };
    }),
  };
}
