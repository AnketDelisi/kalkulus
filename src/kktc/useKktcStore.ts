import { create } from 'zustand';
import { DistrictOverride } from '../engine/swing';
import { runKktcProjection } from './kktcEngine';
import {
  AbroadVoteConfig,
  AllianceConfig,
  ComputedElectionProjection,
  DHondtMode,
  JointListRule,
  Language,
  LocalBuffRule,
  MajorityBonusConfig,
  PartyConfig,
  SwingMode,
} from '../types/election';
import {
  KKTC_DEFAULT_PARTIES,
  KKTC_PARTY_COLORS,
  KktcBaselineId,
  getKktcBaseline,
} from './kktcData';

function toAsciiSlug(input: string): string {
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

export type KktcMapColorMode =
  | 'leader'
  | 'runner_up'
  | 'alliance'
  | 'margin'
  | 'party_share'
  | 'swing'
  | 'turnout';

export type KktcActiveScope =
  | { type: 'national' }
  | { type: 'district'; districtId: string };

interface KktcHistorySnapshot {
  baselineId: KktcBaselineId;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  swingMode: SwingMode;
  dhondtMode: DHondtMode;
  thresholdPct: number;
  majorityBonus: MajorityBonusConfig;
  nationalTargetShares: Record<string, number>;
  nationalTargetTurnout: number;
  nationalVoterScaleFactor: number;
  partyTurnoutMultipliers: Record<string, number>;
  districtTurnoutMultipliers: Record<string, Record<string, number>>;
  districtOverrides: Record<string, DistrictOverride>;
  districtMpOverrides: Record<string, number>;
  localBuffs: LocalBuffRule[];
  jointListRules: JointListRule[];
}

const DISABLED_ABROAD: AbroadVoteConfig = {
  enabled: false,
  syncWithNationalSwing: false,
  registeredVoters: 0,
  turnout: 0,
  validVoteRatio: 94.0,
  partyShares: {},
};

const MAX_HISTORY = 50;

function applyDistrictMpOverrides(
  baselineId: KktcBaselineId,
  overrides: Record<string, number>
) {
  const raw = getKktcBaseline(baselineId);
  if (Object.keys(overrides).length === 0) return raw;
  return {
    ...raw,
    districts: raw.districts.map((d) =>
      overrides[d.id] !== undefined ? { ...d, mpCount: overrides[d.id] } : d
    ),
  };
}

function buildNationalDefaults(baselineId: KktcBaselineId, parties: PartyConfig[]) {
  const base = getKktcBaseline(baselineId);
  const shares: Record<string, number> = {};
  for (const p of parties) {
    shares[p.id] = Number((base.nationalBaseShares[p.id] ?? 0).toFixed(2));
  }
  return shares;
}

function recomputeKktc(state: {
  baselineId: KktcBaselineId;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  swingMode: SwingMode;
  dhondtMode: DHondtMode;
  thresholdPct: number;
  majorityBonus: MajorityBonusConfig;
  nationalTargetShares: Record<string, number>;
  nationalTargetTurnout: number;
  nationalVoterScaleFactor?: number;
  partyTurnoutMultipliers?: Record<string, number>;
  districtTurnoutMultipliers?: Record<string, Record<string, number>>;
  districtOverrides: Record<string, DistrictOverride>;
  districtMpOverrides: Record<string, number>;
  localBuffs: LocalBuffRule[];
  jointListRules: JointListRule[];
}): ComputedElectionProjection {
  const baseline = applyDistrictMpOverrides(state.baselineId, state.districtMpOverrides);
  return runKktcProjection({
    baselineId: state.baselineId,
    baseline,
    parties: state.parties,
    alliances: state.alliances,
    swingMode: state.swingMode,
    dhondtMode: state.dhondtMode,
    thresholdPct: state.thresholdPct,
    nationalTargetShares: state.nationalTargetShares,
    nationalTargetTurnout: state.nationalTargetTurnout,
    nationalVoterScaleFactor: state.nationalVoterScaleFactor ?? 1,
    abroadConfig: DISABLED_ABROAD,
    ilceOverrides: {},
    districtOverrides: state.districtOverrides,
    provinceOverrides: {},
    abroadCountryOverrides: {},
    localBuffs: state.localBuffs,
    partyTurnoutMultipliers: state.partyTurnoutMultipliers,
    provinceTurnoutMultipliers: state.districtTurnoutMultipliers,
    jointListRules: state.jointListRules,
    majorityBonus: state.majorityBonus,
  });
}

function captureSnapshot(s: KktcStoreState): KktcHistorySnapshot {
  return {
    baselineId: s.baselineId,
    parties: structuredClone(s.parties),
    alliances: structuredClone(s.alliances),
    swingMode: s.swingMode,
    dhondtMode: s.dhondtMode,
    thresholdPct: s.thresholdPct,
    majorityBonus: { ...s.majorityBonus },
    nationalTargetShares: { ...s.nationalTargetShares },
    nationalTargetTurnout: s.nationalTargetTurnout,
    nationalVoterScaleFactor: s.nationalVoterScaleFactor,
    partyTurnoutMultipliers: { ...s.partyTurnoutMultipliers },
    districtTurnoutMultipliers: structuredClone(s.districtTurnoutMultipliers),
    districtOverrides: structuredClone(s.districtOverrides),
    districtMpOverrides: { ...s.districtMpOverrides },
    localBuffs: structuredClone(s.localBuffs),
    jointListRules: structuredClone(s.jointListRules),
  };
}

export interface KktcStoreState {
  lang: Language;
  theme: 'light' | 'dark';
  baselineId: KktcBaselineId;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  swingMode: SwingMode;
  dhondtMode: DHondtMode;
  thresholdPct: number;
  majorityBonus: MajorityBonusConfig;
  nationalTargetShares: Record<string, number>;
  nationalTargetTurnout: number;
  nationalVoterScaleFactor: number;
  partyTurnoutMultipliers: Record<string, number>;
  districtTurnoutMultipliers: Record<string, Record<string, number>>;
  districtOverrides: Record<string, DistrictOverride>;
  districtMpOverrides: Record<string, number>;
  localBuffs: LocalBuffRule[];
  jointListRules: JointListRule[];
  mapColorMode: KktcMapColorMode;
  mapFocusPartyId: string | null;
  activeScope: KktcActiveScope;
  projection: ComputedElectionProjection;
  baselineProjection: ComputedElectionProjection;
  historyPast: KktcHistorySnapshot[];
  historyFuture: KktcHistorySnapshot[];
  lastCoalesceKey: string | null;
  canUndo: boolean;
  canRedo: boolean;

  setLanguage: (lang: Language) => void;
  toggleTheme: () => void;
  setBaselineId: (id: KktcBaselineId) => void;
  setSwingMode: (mode: SwingMode) => void;
  setDHondtMode: (mode: DHondtMode) => void;
  setThresholdPct: (pct: number) => void;
  setMajorityBonus: (partial: Partial<MajorityBonusConfig>) => void;
  setMapColorMode: (mode: KktcMapColorMode) => void;
  setMapFocusPartyId: (id: string | null) => void;
  setActiveScope: (scope: KktcActiveScope) => void;

  updateNationalPartyShare: (partyId: string, share: number) => void;
  setNationalSharesBulk: (shares: Record<string, number>) => void;
  normalizeNationalShares: () => void;
  sendRemainderToOther: () => void;
  setNationalTurnout: (turnout: number) => void;
  setNationalRegisteredVotersScale: (scaleFactor: number) => void;

  updateDistrictShare: (districtId: string, partyId: string, share: number) => void;
  normalizeDistrictShares: (districtId: string) => void;
  updateDistrictTurnout: (districtId: string, turnout: number) => void;
  updateDistrictRegisteredVoters: (districtId: string, voters: number) => void;
  setPartyTurnoutMultiplier: (partyId: string, factor: number) => void;
  resetPartyTurnoutMultipliers: () => void;
  setDistrictTurnoutMultiplier: (districtId: string, partyId: string, factor: number) => void;
  resetDistrictTurnoutMultipliers: (districtId: string) => void;
  unlockDistrict: (districtId: string) => void;
  resetAllLocks: () => void;
  resetToBaseline: () => void;
  updateDistrictMpCount: (districtId: string, mpCount: number) => void;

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
  updateAlliance: (
    id: string,
    partial: Partial<Pick<AllianceConfig, 'name' | 'shortName' | 'color'>>
  ) => void;
  removeAlliance: (id: string) => void;

  addJointListRule: (rule: Omit<JointListRule, 'id'>) => void;
  updateJointListRule: (id: string, partial: Partial<JointListRule>) => void;
  removeJointListRule: (id: string) => void;

  addLocalBuff: (rule: Omit<LocalBuffRule, 'id'>) => void;
  updateLocalBuff: (id: string, partial: Partial<LocalBuffRule>) => void;
  removeLocalBuff: (id: string) => void;
  toggleLocalBuff: (id: string) => void;

  undo: () => void;
  redo: () => void;
  exportScenarioJson: () => string;
  importScenarioJson: (jsonStr: string) => boolean;
}

const initialBaselineId: KktcBaselineId = 'kktc_2026_tek_bolge';
const initialParties = structuredClone(KKTC_DEFAULT_PARTIES);
const initialShares = buildNationalDefaults(initialBaselineId, initialParties);
const initialMajorityBonus: MajorityBonusConfig = {
  mode: 'fixed_seats',
  bonusSeats: 5,
  minSharePct: 30,
};

const initialProjection = recomputeKktc({
  baselineId: initialBaselineId,
  parties: initialParties,
  alliances: [],
  swingMode: 'proportional',
  dhondtMode: '2022_separate',
  thresholdPct: 5,
  majorityBonus: initialMajorityBonus,
  nationalTargetShares: initialShares,
  nationalTargetTurnout: getKktcBaseline(initialBaselineId).nationalBaseTurnout,
  districtOverrides: {},
  districtMpOverrides: {},
  localBuffs: [],
  jointListRules: [],
});

export const useKktcStore = create<KktcStoreState>((set, get) => {
  const commit = (
    updater: (state: KktcStoreState) => Partial<KktcStoreState>,
    coalesceKey?: string
  ) => {
    set((state) => {
      const patch = updater(state);
      if (patch === state) return state;
      const shouldCoalesce = Boolean(coalesceKey && state.lastCoalesceKey === coalesceKey);
      let historyPast = state.historyPast;
      if (!shouldCoalesce) {
        historyPast = [...state.historyPast, captureSnapshot(state)].slice(-MAX_HISTORY);
      }
      return {
        ...patch,
        historyPast,
        historyFuture: [],
        lastCoalesceKey: coalesceKey ?? null,
        canUndo: historyPast.length > 0,
        canRedo: false,
      };
    });
  };

  const computeBaselineRef = (s: {
    baselineId: KktcBaselineId;
    parties: PartyConfig[];
    districtMpOverrides: Record<string, number>;
  }) =>
    recomputeKktc({
      baselineId: s.baselineId,
      parties: s.parties,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      majorityBonus: initialMajorityBonus,
      nationalTargetShares: buildNationalDefaults(s.baselineId, s.parties),
      nationalTargetTurnout: getKktcBaseline(s.baselineId).nationalBaseTurnout,
      districtOverrides: {},
      districtMpOverrides: s.districtMpOverrides,
      localBuffs: [],
      jointListRules: [],
    });

  return {
    lang: 'tr',
    baselineId: initialBaselineId,
    parties: initialParties,
    alliances: [],
    swingMode: 'proportional',
    dhondtMode: '2022_separate',
    thresholdPct: 5,
    majorityBonus: initialMajorityBonus,
    nationalTargetShares: initialShares,
    nationalTargetTurnout: getKktcBaseline(initialBaselineId).nationalBaseTurnout,
    nationalVoterScaleFactor: 1,
    partyTurnoutMultipliers: {},
    districtTurnoutMultipliers: {},
    districtOverrides: {},
    districtMpOverrides: {},
    localBuffs: [],
    jointListRules: [],
    mapColorMode: 'leader',
    mapFocusPartyId: null,
    activeScope: { type: 'national' },
    projection: initialProjection,
    baselineProjection: initialProjection,
    historyPast: [],
    historyFuture: [],
    lastCoalesceKey: null,
    canUndo: false,
    canRedo: false,
    theme:
      typeof window !== 'undefined' &&
      (() => {
        try {
          return window.localStorage.getItem('kalkulus_theme') === 'dark';
        } catch {
          return false;
        }
      })()
        ? 'dark'
        : 'light',

    setLanguage: (lang) => set({ lang }),
    toggleTheme: () =>
      set((state) => {
        const next: 'light' | 'dark' = state.theme === 'dark' ? 'light' : 'dark';
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('kalkulus_theme', next);
          }
        } catch {
          // ignore storage quota / privacy mode errors
        }
        return { theme: next };
      }),

    setBaselineId: (baselineId) =>
      commit((state) => {
        const oldDefaults = buildNationalDefaults(state.baselineId, state.parties);
        const isSharesUnmodified = state.parties
          .filter((p) => !p.isHidden)
          .every(
            (p) =>
              Math.abs((state.nationalTargetShares[p.id] ?? 0) - (oldDefaults[p.id] ?? 0)) <= 0.05
          );
        const oldTurnout = getKktcBaseline(state.baselineId).nationalBaseTurnout;
        const isTurnoutUnmodified = Math.abs(state.nationalTargetTurnout - oldTurnout) <= 0.05;

        const nextShares = isSharesUnmodified
          ? buildNationalDefaults(baselineId, state.parties)
          : state.nationalTargetShares;
        const nextTurnout = isTurnoutUnmodified
          ? getKktcBaseline(baselineId).nationalBaseTurnout
          : state.nationalTargetTurnout;

        const next = {
          ...state,
          baselineId,
          nationalTargetShares: nextShares,
          nationalTargetTurnout: nextTurnout,
        };
        return {
          baselineId,
          nationalTargetShares: nextShares,
          nationalTargetTurnout: nextTurnout,
          projection: recomputeKktc(next),
          baselineProjection: computeBaselineRef(next),
        };
      }),

    setSwingMode: (swingMode) =>
      commit((state) => {
        const next = { ...state, swingMode };
        return { swingMode, projection: recomputeKktc(next) };
      }),

    setDHondtMode: (dhondtMode) =>
      commit((state) => {
        const next = { ...state, dhondtMode };
        return { dhondtMode, projection: recomputeKktc(next) };
      }),

    setThresholdPct: (pct) =>
      commit((state) => {
        const thresholdPct = Math.max(0, Math.min(25, pct));
        const next = { ...state, thresholdPct };
        return { thresholdPct, projection: recomputeKktc(next) };
      }),

    setMajorityBonus: (partial) =>
      commit((state) => {
        const majorityBonus: MajorityBonusConfig = {
          ...state.majorityBonus,
          ...partial,
          bonusSeats: Math.max(
            0,
            Math.min(25, Math.round(partial.bonusSeats ?? state.majorityBonus.bonusSeats))
          ),
          minSharePct: Math.max(
            0,
            Math.min(60, Number(partial.minSharePct ?? state.majorityBonus.minSharePct) || 0)
          ),
        };
        const next = { ...state, majorityBonus };
        return { majorityBonus, projection: recomputeKktc(next) };
      }),

    setMapColorMode: (mapColorMode) => set({ mapColorMode }),
    setMapFocusPartyId: (mapFocusPartyId) => set({ mapFocusPartyId }),
    setActiveScope: (activeScope) => set({ activeScope }),

    updateNationalPartyShare: (partyId, share) =>
      commit((state) => {
        const val = Math.max(0, Math.min(100, Number(share) || 0));
        const nationalTargetShares = { ...state.nationalTargetShares, [partyId]: val };
        const next = { ...state, nationalTargetShares };
        return { nationalTargetShares, projection: recomputeKktc(next) };
      }, `nat:${partyId}`),

    setNationalSharesBulk: (shares) =>
      commit((state) => {
        const nationalTargetShares = { ...state.nationalTargetShares };
        for (const p of state.parties) {
          if (shares[p.id] !== undefined) {
            nationalTargetShares[p.id] = Math.max(0, Math.min(100, Number(shares[p.id]) || 0));
          }
        }
        const next = { ...state, nationalTargetShares };
        return { nationalTargetShares, projection: recomputeKktc(next) };
      }),

    normalizeNationalShares: () =>
      commit((state) => {
        const visible = state.parties.filter((p) => !p.isHidden);
        const sum = visible.reduce(
          (acc, p) => acc + Math.max(0, state.nationalTargetShares[p.id] ?? 0),
          0
        );
        const nationalTargetShares: Record<string, number> = { ...state.nationalTargetShares };
        if (sum > 0) {
          for (const p of visible) {
            nationalTargetShares[p.id] = Number(
              (((state.nationalTargetShares[p.id] ?? 0) / sum) * 100).toFixed(2)
            );
          }
        }
        const next = { ...state, nationalTargetShares };
        return { nationalTargetShares, projection: recomputeKktc(next) };
      }),

    sendRemainderToOther: () =>
      commit((state) => {
        const otherId = state.parties.find((p) => p.isOther)?.id || 'OTHER';
        const nonOtherSum = state.parties
          .filter((p) => !p.isOther && !p.isHidden)
          .reduce((acc, p) => acc + Math.max(0, state.nationalTargetShares[p.id] ?? 0), 0);
        const nationalTargetShares = {
          ...state.nationalTargetShares,
          [otherId]: Number(Math.max(0, 100 - nonOtherSum).toFixed(2)),
        };
        const next = { ...state, nationalTargetShares };
        return { nationalTargetShares, projection: recomputeKktc(next) };
      }),

    setNationalTurnout: (turnout) =>
      commit((state) => {
        const nationalTargetTurnout = Math.max(10, Math.min(100, turnout));
        const next = { ...state, nationalTargetTurnout };
        return { nationalTargetTurnout, projection: recomputeKktc(next) };
      }, 'nat-turnout'),

    setNationalRegisteredVotersScale: (scaleFactor) =>
      commit((state) => {
        const nationalVoterScaleFactor = Math.max(0.5, Math.min(2.0, Number(scaleFactor) || 1));
        const next = { ...state, nationalVoterScaleFactor };
        return { nationalVoterScaleFactor, projection: recomputeKktc(next) };
      }, 'nat-voters'),

    updateDistrictShare: (districtId, partyId, share) =>
      commit((state) => {
        const val = Math.max(0, Math.min(100, Number(share) || 0));
        const existing =
          state.districtOverrides[districtId]?.partyShares ||
          state.projection.districtResults[districtId]?.partyShares ||
          {};
        const districtOverrides: Record<string, DistrictOverride> = {
          ...state.districtOverrides,
          [districtId]: {
            ...state.districtOverrides[districtId],
            partyShares: { ...existing, [partyId]: val },
            isLocked: true,
          },
        };
        const next = { ...state, districtOverrides };
        return { districtOverrides, projection: recomputeKktc(next) };
      }, `dist:${districtId}:${partyId}`),

    normalizeDistrictShares: (districtId) =>
      commit((state) => {
        const existing =
          state.districtOverrides[districtId]?.partyShares ||
          state.projection.districtResults[districtId]?.partyShares ||
          {};
        const visible = state.parties.filter((p) => !p.isHidden);
        const sum = visible.reduce((acc, p) => acc + Math.max(0, existing[p.id] ?? 0), 0);
        const nextShares: Record<string, number> = { ...existing };
        if (sum > 0) {
          for (const p of visible) {
            nextShares[p.id] = Number((((existing[p.id] ?? 0) / sum) * 100).toFixed(2));
          }
        }
        const districtOverrides: Record<string, DistrictOverride> = {
          ...state.districtOverrides,
          [districtId]: {
            ...state.districtOverrides[districtId],
            partyShares: nextShares,
            isLocked: true,
          },
        };
        const next = { ...state, districtOverrides };
        return { districtOverrides, projection: recomputeKktc(next) };
      }),

    updateDistrictTurnout: (districtId, turnout) =>
      commit((state) => {
        const clamped = Math.max(10, Math.min(100, turnout));
        const districtOverrides: Record<string, DistrictOverride> = {
          ...state.districtOverrides,
          [districtId]: {
            ...state.districtOverrides[districtId],
            turnout: clamped,
            isLocked: true,
          },
        };
        const next = { ...state, districtOverrides };
        return { districtOverrides, projection: recomputeKktc(next) };
      }, `dist-turnout:${districtId}`),

    updateDistrictRegisteredVoters: (districtId, voters) =>
      commit((state) => {
        const clamped = Math.max(0, Math.round(voters));
        const districtOverrides: Record<string, DistrictOverride> = {
          ...state.districtOverrides,
          [districtId]: {
            ...state.districtOverrides[districtId],
            registeredVoters: clamped,
            isLocked: true,
          },
        };
        const next = { ...state, districtOverrides };
        return { districtOverrides, projection: recomputeKktc(next) };
      }, `dist-voters:${districtId}`),

    setPartyTurnoutMultiplier: (partyId, factor) =>
      commit((state) => {
        const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1));
        const partyTurnoutMultipliers = { ...state.partyTurnoutMultipliers, [partyId]: clamped };
        const next = { ...state, partyTurnoutMultipliers };
        return { partyTurnoutMultipliers, projection: recomputeKktc(next) };
      }, `party-mob:${partyId}`),

    resetPartyTurnoutMultipliers: () =>
      commit((state) => {
        const next = { ...state, partyTurnoutMultipliers: {} };
        return { partyTurnoutMultipliers: {}, projection: recomputeKktc(next) };
      }),

    setDistrictTurnoutMultiplier: (districtId, partyId, factor) =>
      commit((state) => {
        const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1));
        const districtTurnoutMultipliers = {
          ...state.districtTurnoutMultipliers,
          [districtId]: {
            ...(state.districtTurnoutMultipliers[districtId] || {}),
            [partyId]: clamped,
          },
        };
        const next = { ...state, districtTurnoutMultipliers };
        return { districtTurnoutMultipliers, projection: recomputeKktc(next) };
      }, `dist-mob:${districtId}:${partyId}`),

    resetDistrictTurnoutMultipliers: (districtId) =>
      commit((state) => {
        const districtTurnoutMultipliers = { ...state.districtTurnoutMultipliers };
        delete districtTurnoutMultipliers[districtId];
        const next = { ...state, districtTurnoutMultipliers };
        return { districtTurnoutMultipliers, projection: recomputeKktc(next) };
      }),

    unlockDistrict: (districtId) =>
      commit((state) => {
        const districtOverrides = { ...state.districtOverrides };
        delete districtOverrides[districtId];
        const next = { ...state, districtOverrides };
        return { districtOverrides, projection: recomputeKktc(next) };
      }),

    resetAllLocks: () =>
      commit((state) => {
        const next = { ...state, districtOverrides: {} };
        return { districtOverrides: {}, projection: recomputeKktc(next) };
      }),

    resetToBaseline: () =>
      commit((state) => {
        const base = getKktcBaseline(state.baselineId);
        const parties = structuredClone(KKTC_DEFAULT_PARTIES);
        const nationalTargetShares = buildNationalDefaults(state.baselineId, parties);
        const next = {
          ...state,
          parties,
          alliances: [],
          swingMode: 'proportional' as SwingMode,
          dhondtMode: '2022_separate' as DHondtMode,
          thresholdPct: 5,
          majorityBonus: initialMajorityBonus,
          nationalTargetShares,
          nationalTargetTurnout: base.nationalBaseTurnout,
          nationalVoterScaleFactor: 1,
          partyTurnoutMultipliers: {},
          districtTurnoutMultipliers: {},
          districtOverrides: {},
          districtMpOverrides: {},
          localBuffs: [],
          jointListRules: [],
        };
        return {
          ...next,
          projection: recomputeKktc(next),
          baselineProjection: computeBaselineRef(next),
        };
      }),

    updateDistrictMpCount: (districtId, mpCount) =>
      commit((state) => {
        const districtMpOverrides = {
          ...state.districtMpOverrides,
          [districtId]: Math.max(1, Math.min(30, mpCount)),
        };
        const next = { ...state, districtMpOverrides };
        return {
          districtMpOverrides,
          projection: recomputeKktc(next),
          baselineProjection: computeBaselineRef(next),
        };
      }),

    addCustomParty: (shortName, fullName, color, allianceId, proxyWeights, options) =>
      commit((state) => {
        const id =
          shortName.toUpperCase().replace(/[^A-Z0-9ĞÜŞİÖÇ]/g, '').slice(0, 8) || `P${Date.now()}`;
        if (state.parties.some((p) => p.id === id)) return state;
        const newParty: PartyConfig = {
          id,
          shortName,
          fullName,
          color,
          allianceId,
          ...(proxyWeights && Object.keys(proxyWeights).length > 0 ? { proxyWeights } : {}),
          ...(options?.logoUrl ? { logoUrl: options.logoUrl } : {}),
          ...(options?.logoPreserveColors ? { logoPreserveColors: true } : {}),
          ...(options?.thresholdExempt ? { thresholdExempt: true } : {}),
          isCustom: true,
        };
        const otherIdx = state.parties.findIndex((p) => p.isOther);
        const parties = [...state.parties];
        if (otherIdx >= 0) parties.splice(otherIdx, 0, newParty);
        else parties.push(newParty);
        const nationalTargetShares = { ...state.nationalTargetShares, [id]: 0 };
        const next = { ...state, parties, nationalTargetShares };
        return {
          parties,
          nationalTargetShares,
          projection: recomputeKktc(next),
        };
      }),

    updatePartyConfig: (partyId, partial) =>
      commit((state) => {
        const parties = state.parties.map((p) => (p.id === partyId ? { ...p, ...partial } : p));
        const next = { ...state, parties };
        return { parties, projection: recomputeKktc(next) };
      }),

    removeCustomParty: (partyId) =>
      commit((state) => {
        const target = state.parties.find((p) => p.id === partyId);
        if (!target || !target.isCustom) return state;
        const parties = state.parties.filter((p) => p.id !== partyId);
        const otherId = parties.find((p) => p.isOther)?.id || 'OTHER';
        const freed = state.nationalTargetShares[partyId] || 0;
        const nationalTargetShares = { ...state.nationalTargetShares };
        delete nationalTargetShares[partyId];
        if (freed > 0) {
          nationalTargetShares[otherId] = Number(
            ((nationalTargetShares[otherId] || 0) + freed).toFixed(2)
          );
        }
        const jointListRules = state.jointListRules.filter(
          (r) => r.sourcePartyId !== partyId && r.targetPartyId !== partyId
        );
        const localBuffs = state.localBuffs.filter(
          (b) => b.targetId !== partyId && b.sourceId !== partyId
        );
        const next = { ...state, parties, nationalTargetShares, jointListRules, localBuffs };
        return {
          parties,
          nationalTargetShares,
          jointListRules,
          localBuffs,
          projection: recomputeKktc(next),
        };
      }),

    togglePartyHidden: (partyId) =>
      commit((state) => {
        const target = state.parties.find((p) => p.id === partyId);
        if (!target || target.isOther || target.isCustom) return state;
        const nextHidden = !target.isHidden;
        const otherId = state.parties.find((p) => p.isOther)?.id || 'OTHER';
        const parties = state.parties.map((p) =>
          p.id === partyId
            ? { ...p, isHidden: nextHidden, ...(nextHidden ? { allianceId: null } : {}) }
            : p
        );
        const nationalTargetShares = { ...state.nationalTargetShares };
        if (nextHidden) {
          const freed = nationalTargetShares[partyId] || 0;
          nationalTargetShares[partyId] = 0;
          if (freed > 0) {
            nationalTargetShares[otherId] = Number(
              ((nationalTargetShares[otherId] || 0) + freed).toFixed(2)
            );
          }
        }
        const next = { ...state, parties, nationalTargetShares };
        return { parties, nationalTargetShares, projection: recomputeKktc(next) };
      }),

    resetPartyColors: () =>
      commit((state) => {
        const parties = state.parties.map((p) =>
          KKTC_PARTY_COLORS[p.id] ? { ...p, color: KKTC_PARTY_COLORS[p.id] } : p
        );
        const next = { ...state, parties };
        return { parties, projection: recomputeKktc(next) };
      }),

    addAlliance: (name, shortName, color) =>
      commit((state) => {
        const id = toAsciiSlug(shortName) || `alliance_${Date.now()}`;
        if (state.alliances.some((a) => a.id === id)) return state;
        const alliances = [...state.alliances, { id, name, shortName, color }];
        const next = { ...state, alliances };
        return { alliances, projection: recomputeKktc(next) };
      }),

    updateAlliance: (id, partial) =>
      commit((state) => {
        const alliances = state.alliances.map((a) => (a.id === id ? { ...a, ...partial } : a));
        const next = { ...state, alliances };
        return { alliances, projection: recomputeKktc(next) };
      }),

    removeAlliance: (id) =>
      commit((state) => {
        const alliances = state.alliances.filter((a) => a.id !== id);
        const parties = state.parties.map((p) =>
          p.allianceId === id ? { ...p, allianceId: null } : p
        );
        const next = { ...state, alliances, parties };
        return { alliances, parties, projection: recomputeKktc(next) };
      }),

    addJointListRule: (rule) =>
      commit((state) => {
        const jointListRules = [
          ...state.jointListRules,
          { ...rule, id: `kjl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` },
        ];
        const next = { ...state, jointListRules };
        return { jointListRules, projection: recomputeKktc(next) };
      }),

    updateJointListRule: (id, partial) =>
      commit((state) => {
        const jointListRules = state.jointListRules.map((r) =>
          r.id === id ? { ...r, ...partial } : r
        );
        const next = { ...state, jointListRules };
        return { jointListRules, projection: recomputeKktc(next) };
      }),

    removeJointListRule: (id) =>
      commit((state) => {
        const jointListRules = state.jointListRules.filter((r) => r.id !== id);
        const next = { ...state, jointListRules };
        return { jointListRules, projection: recomputeKktc(next) };
      }),

    addLocalBuff: (rule) =>
      commit((state) => {
        const nextRule: LocalBuffRule = {
          ...rule,
          bonusPp: Math.max(-30, Math.min(30, rule.bonusPp)),
          id: `kbuff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        };
        const localBuffs = [...state.localBuffs, nextRule];
        const next = { ...state, localBuffs };
        return { localBuffs, projection: recomputeKktc(next) };
      }),

    updateLocalBuff: (id, partial) =>
      commit((state) => {
        const localBuffs = state.localBuffs.map((b) => (b.id === id ? { ...b, ...partial } : b));
        const next = { ...state, localBuffs };
        return { localBuffs, projection: recomputeKktc(next) };
      }),

    removeLocalBuff: (id) =>
      commit((state) => {
        const localBuffs = state.localBuffs.filter((b) => b.id !== id);
        const next = { ...state, localBuffs };
        return { localBuffs, projection: recomputeKktc(next) };
      }),

    toggleLocalBuff: (id) =>
      commit((state) => {
        const localBuffs = state.localBuffs.map((b) =>
          b.id === id ? { ...b, enabled: !b.enabled } : b
        );
        const next = { ...state, localBuffs };
        return { localBuffs, projection: recomputeKktc(next) };
      }),

    undo: () =>
      set((state) => {
        if (state.historyPast.length === 0) return state;
        const target = state.historyPast[state.historyPast.length - 1];
        const historyPast = state.historyPast.slice(0, -1);
        const historyFuture = [captureSnapshot(state), ...state.historyFuture].slice(0, MAX_HISTORY);
        const restored = { ...state, ...target };
        return {
          ...target,
          historyPast,
          historyFuture,
          lastCoalesceKey: null,
          canUndo: historyPast.length > 0,
          canRedo: true,
          projection: recomputeKktc(restored),
          baselineProjection: computeBaselineRef(restored),
        };
      }),

    redo: () =>
      set((state) => {
        if (state.historyFuture.length === 0) return state;
        const target = state.historyFuture[0];
        const historyFuture = state.historyFuture.slice(1);
        const historyPast = [...state.historyPast, captureSnapshot(state)].slice(-MAX_HISTORY);
        const restored = { ...state, ...target };
        return {
          ...target,
          historyPast,
          historyFuture,
          lastCoalesceKey: null,
          canUndo: true,
          canRedo: historyFuture.length > 0,
          projection: recomputeKktc(restored),
          baselineProjection: computeBaselineRef(restored),
        };
      }),

    exportScenarioJson: () => {
      const s = get();
      return JSON.stringify(
        {
          version: 1,
          region: 'KKTC',
          baselineId: s.baselineId,
          swingMode: s.swingMode,
          dhondtMode: s.dhondtMode,
          thresholdPct: s.thresholdPct,
          majorityBonus: s.majorityBonus,
          nationalTargetShares: s.nationalTargetShares,
          nationalTargetTurnout: s.nationalTargetTurnout,
          nationalVoterScaleFactor: s.nationalVoterScaleFactor,
          partyTurnoutMultipliers: s.partyTurnoutMultipliers,
          districtTurnoutMultipliers: s.districtTurnoutMultipliers,
          parties: s.parties,
          alliances: s.alliances,
          districtOverrides: s.districtOverrides,
          districtMpOverrides: s.districtMpOverrides,
          jointListRules: s.jointListRules,
          localBuffs: s.localBuffs,
        },
        null,
        2
      );
    },

    importScenarioJson: (jsonStr) => {
      try {
        const parsed = JSON.parse(jsonStr);
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          parsed.region !== 'KKTC' ||
          !parsed.nationalTargetShares ||
          typeof parsed.nationalTargetShares !== 'object'
        ) {
          return false;
        }
        commit((state) => {
          const validBaselines: KktcBaselineId[] = [
            'kktc_2026_tek_bolge',
            'kktc_2022_tek_bolge',
            'kktc_2022_sandik_bolgesel',
          ];
          const baselineId: KktcBaselineId = validBaselines.includes(parsed.baselineId)
            ? parsed.baselineId
            : state.baselineId;
          const next = {
            ...state,
            baselineId,
            swingMode: parsed.swingMode || state.swingMode,
            dhondtMode: parsed.dhondtMode || state.dhondtMode,
            thresholdPct: parsed.thresholdPct ?? state.thresholdPct,
            majorityBonus: parsed.majorityBonus || state.majorityBonus,
            nationalTargetShares: parsed.nationalTargetShares || state.nationalTargetShares,
            nationalTargetTurnout: parsed.nationalTargetTurnout ?? state.nationalTargetTurnout,
            nationalVoterScaleFactor:
              parsed.nationalVoterScaleFactor ?? state.nationalVoterScaleFactor,
            partyTurnoutMultipliers: parsed.partyTurnoutMultipliers || {},
            districtTurnoutMultipliers: parsed.districtTurnoutMultipliers || {},
            parties: parsed.parties || state.parties,
            alliances: parsed.alliances || state.alliances,
            districtOverrides: parsed.districtOverrides || {},
            districtMpOverrides: parsed.districtMpOverrides || {},
            jointListRules: parsed.jointListRules || [],
            localBuffs: parsed.localBuffs || [],
          };
          return {
            ...next,
            projection: recomputeKktc(next),
            baselineProjection: computeBaselineRef(next),
          };
        });
        return true;
      } catch {
        return false;
      }
    },
  };
});
