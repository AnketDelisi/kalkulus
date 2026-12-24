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
  LocalProvinceMode,
  MajorityBonusConfig,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRound2Dynamics,
  PresidentialRoundView,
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
  recomputePresidentialWithMeta,
  remapArchiveScopeAndZoom,
  toAsciiSlug,
} from '../storeHelpers';
import type { ElectionStoreState, StoreSliceContext } from '../storeTypes';


type PresidentialKeys =
  | 'presBaselineId'
  | 'presSwingMode'
  | 'presCandidates'
  | 'presTargetShares'
  | 'presTargetTurnout'
  | 'presVoterScaleFactor'
  | 'presAbroadConfig'
  | 'presProvinceOverrides'
  | 'presIlceOverrides'
  | 'presAbroadCountryOverrides'
  | 'presTransferMatrix'
  | 'presTransferFinalists'
  | 'presR2Dynamics'
  | 'presRoundView'
  | 'presCandidateTurnoutMultipliers'
  | 'presProvinceTurnoutMultipliers'
  | 'presidentialProjection'
  | 'setPresCandidateTurnoutMultiplier'
  | 'resetPresCandidateTurnoutMultipliers'
  | 'setPresProvinceTurnoutMultiplier'
  | 'resetPresProvinceTurnoutMultipliers'
  | 'setPresBaselineId'
  | 'setPresSwingMode'
  | 'setPresRoundView'
  | 'updatePresCandidateShare'
  | 'setPresSharesBulk'
  | 'normalizePresCandidateShares'
  | 'sendPresRemainderToOther'
  | 'setPresTurnout'
  | 'setPresRegisteredVoters'
  | 'updatePresAbroadConfig'
  | 'addPresCandidate'
  | 'updatePresCandidate'
  | 'removePresCandidate'
  | 'assignPartyToCandidate'
  | 'syncPresidentialFromParliamentary'
  | 'updatePresTransfer'
  | 'resetPresTransfersToDefault'
  | 'setPresR2Dynamics'
  | 'setPresFinalistR2Dynamic'
  | 'resetPresR2Dynamics'
  | 'updatePresProvinceShare'
  | 'updatePresProvinceTurnoutAndVoters'
  | 'unlockPresProvince'
  | 'updatePresIlceShare'
  | 'updatePresIlceTurnoutAndVoters'
  | 'unlockPresIlce'
  | 'updatePresAbroadCountryShare'
  | 'updatePresAbroadCountryTurnoutAndVoters'
  | 'unlockPresAbroadCountry'
  | 'resetPresidential';

export function createPresidentialSlice({ set, commit }: StoreSliceContext): Pick<ElectionStoreState, PresidentialKeys> {
  return {
    presBaselineId: 'blended_90_10',
    presSwingMode: 'corridor',
    presCandidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
    presTargetShares: initialPresTargetShares,
    presTargetTurnout: initialBaseline.nationalBaseTurnout,
    presVoterScaleFactor: 1.0,
    presAbroadConfig: initialPresAbroadConfig,
    presProvinceOverrides: {},
    presIlceOverrides: {},
    presAbroadCountryOverrides: {},
    presTransferMatrix: initialPresTransferMatrix,
    presTransferFinalists: ['imamoglu', 'erdogan'],
    presR2Dynamics: initialPresR2Dynamics,
    presRoundView: 'round1',
    presCandidateTurnoutMultipliers: {},
    presProvinceTurnoutMultipliers: {},
    presidentialProjection: initialPresidentialProjection,

  setPresCandidateTurnoutMultiplier: (candidateId, factor) =>
    commit((state) => {
      const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1.0));
      const presCandidateTurnoutMultipliers = { ...state.presCandidateTurnoutMultipliers, [candidateId]: clamped };
      const next = { ...state, presCandidateTurnoutMultipliers };
      return { presCandidateTurnoutMultipliers, presidentialProjection: recomputePresidential(next) };
    }, `pres-turnout:${candidateId}`),

  resetPresCandidateTurnoutMultipliers: () =>
    commit((state) => {
      const next = { ...state, presCandidateTurnoutMultipliers: {} };
      return { presCandidateTurnoutMultipliers: {}, presidentialProjection: recomputePresidential(next) };
    }),

  setPresProvinceTurnoutMultiplier: (ilId, candidateId, factor) =>
    commit((state) => {
      const clamped = Math.max(0.5, Math.min(1.5, Number(factor) || 1.0));
      const prevProv = state.presProvinceTurnoutMultipliers[ilId] || {};
      const presProvinceTurnoutMultipliers = {
        ...state.presProvinceTurnoutMultipliers,
        [ilId]: { ...prevProv, [candidateId]: clamped },
      };
      const next = { ...state, presProvinceTurnoutMultipliers };
      return { presProvinceTurnoutMultipliers, presidentialProjection: recomputePresidential(next) };
    }, `pres-prov-turnout:${ilId}:${candidateId}`),

  resetPresProvinceTurnoutMultipliers: (ilId) =>
    commit((state) => {
      const presProvinceTurnoutMultipliers = { ...state.presProvinceTurnoutMultipliers };
      delete presProvinceTurnoutMultipliers[ilId];
      const next = { ...state, presProvinceTurnoutMultipliers };
      return { presProvinceTurnoutMultipliers, presidentialProjection: recomputePresidential(next) };
    }),

  setPresBaselineId: (id) =>
    set((state) => {
      const base = getActiveBaseline(id, state.customBaseline);
      const next = {
        ...state,
        presBaselineId: id,
        presTargetTurnout: base.nationalBaseTurnout,
        presVoterScaleFactor: 1.0,
        presAbroadConfig: { ...base.abroad, partyShares: { ...base.abroad.partyShares } },
        presProvinceOverrides: {},
        presIlceOverrides: {},
        presAbroadCountryOverrides: {},
      };
      const presidentialProjection = recomputePresidential(next);
      return { ...next, presidentialProjection };
    }),

  setPresSwingMode: (mode) =>
    set((state) => {
      const next = { ...state, presSwingMode: mode };
      const res = recomputePresidentialWithMeta(next);
      return {
        presSwingMode: mode,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }),

  setPresRoundView: (view) =>
    set((state) => {
      const isRef = Boolean(state.activeArchiveId && state.activeArchiveId.endsWith('_ref'));
      const noRunoff = isRef || state.presidentialProjection.decidedInRound === 1;
      return { presRoundView: view === 'round2' && noRunoff ? 'round1' : view };
    }),

  updatePresCandidateShare: (candidateId, share) =>
    commit((state) => {
      const clamped = Math.max(0, Math.min(100, Number(share) || 0));
      const presTargetShares = { ...state.presTargetShares, [candidateId]: clamped };
      const next = { ...state, presTargetShares };
      const res = recomputePresidentialWithMeta(next);
      return {
        ...next,
        presTargetShares,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }, `pres-share:${candidateId}`),

  setPresSharesBulk: (shares) =>
    commit((state) => {
      const presTargetShares = { ...shares };
      const next = { ...state, presTargetShares };
      const res = recomputePresidentialWithMeta(next);
      return {
        ...next,
        presTargetShares,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }),

  normalizePresCandidateShares: () =>
    set((state) => {
      const pseudo = state.presCandidates.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        fullName: c.name,
        color: c.color,
        allianceId: null,
        isOther: c.isOther,
      }));
      const normalized = normalizeSharesTo100(state.presTargetShares, pseudo);
      const rounded: Record<string, number> = {};
      for (const c of state.presCandidates) {
        rounded[c.id] = Number((normalized[c.id] || 0).toFixed(2));
      }
      const next = { ...state, presTargetShares: rounded };
      const res = recomputePresidentialWithMeta(next);
      return {
        ...next,
        presTargetShares: rounded,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }),

  sendPresRemainderToOther: () =>
    set((state) => {
      const pseudo = state.presCandidates.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        fullName: c.name,
        color: c.color,
        allianceId: null,
        isOther: c.isOther,
      }));
      const filled = sendRemainderToOther(state.presTargetShares, pseudo);
      const next = { ...state, presTargetShares: filled };
      const res = recomputePresidentialWithMeta(next);
      return {
        ...next,
        presTargetShares: filled,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }),

  setPresTurnout: (turnout) =>
    set((state) => {
      const val = Math.max(0, Math.min(100, Number(turnout) || 0));
      const next = { ...state, presTargetTurnout: val };
      const presidentialProjection = recomputePresidential(next);
      return { ...next, presTargetTurnout: val, presidentialProjection };
    }),

  setPresRegisteredVoters: (totalVoters) =>
    set((state) => {
      const baseDom = getActiveBaseline(state.presBaselineId, state.customBaseline).ilceler.reduce(
        (s, i) => s + i.registeredVoters,
        0
      );
      const factor = baseDom > 0 ? Math.max(0.1, totalVoters / baseDom) : 1.0;
      const next = { ...state, presVoterScaleFactor: factor };
      const presidentialProjection = recomputePresidential(next);
      return { ...next, presVoterScaleFactor: factor, presidentialProjection };
    }),

  updatePresAbroadConfig: (partial) =>
    set((state) => {
      const presAbroadConfig = { ...state.presAbroadConfig, ...partial };
      const next = { ...state, presAbroadConfig };
      const presidentialProjection = recomputePresidential(next);
      return { ...next, presAbroadConfig, presidentialProjection };
    }),

  addPresCandidate: (name, shortName, color, options) =>
    set((state) => {
      if (state.presCandidates.length >= 9) return state;
      const id = toAsciiSlug(shortName).slice(0, 10) || `cand_${Date.now()}`;
      if (state.presCandidates.some((c) => c.id === id)) return state;
      const newCand: PresidentialCandidateConfig = {
        id,
        name: name.trim() || shortName,
        shortName: shortName.trim().toUpperCase(),
        color,
        ...(options?.logoUrl ? { logoUrl: options.logoUrl } : {}),
        ...(options?.logoPreserveColors ? { logoPreserveColors: true } : {}),
        backingPartyIds: [],
      };
      const otherIdx = state.presCandidates.findIndex((c) => c.isOther);
      const presCandidates = [...state.presCandidates];
      if (otherIdx >= 0) {
        presCandidates.splice(otherIdx, 0, newCand);
      } else {
        presCandidates.push(newCand);
      }
      const presTargetShares = { ...state.presTargetShares, [id]: 0 };
      const next = { ...state, presCandidates, presTargetShares };
      const presidentialProjection = recomputePresidential(next);
      return { ...next, presCandidates, presTargetShares, presidentialProjection };
    }),

  updatePresCandidate: (candidateId, partial) =>
    set((state) => {
      const presCandidates = state.presCandidates.map((c) =>
        c.id === candidateId ? { ...c, ...partial } : c
      );
      const next = { ...state, presCandidates };
      const presidentialProjection = recomputePresidential(next);
      return { ...next, presCandidates, presidentialProjection };
    }),

  removePresCandidate: (candidateId) =>
    set((state) => {
      const nonOther = state.presCandidates.filter((c) => !c.isOther);
      const target = state.presCandidates.find((c) => c.id === candidateId);
      if (!target || target.isOther || nonOther.length <= 2) return state;

      const otherCand = state.presCandidates.find((c) => c.isOther) || nonOther.find((c) => c.id !== candidateId)!;
      const freedShare = state.presTargetShares[candidateId] ?? 0;
      const presCandidates = state.presCandidates
        .filter((c) => c.id !== candidateId)
        .map((c) =>
          c.id === otherCand.id
            ? { ...c, backingPartyIds: [...c.backingPartyIds, ...target.backingPartyIds] }
            : c
        );
      const presTargetShares = { ...state.presTargetShares };
      delete presTargetShares[candidateId];
      presTargetShares[otherCand.id] = Number(
        ((presTargetShares[otherCand.id] ?? 0) + freedShare).toFixed(2)
      );
      const presCandidateTurnoutMultipliers = { ...state.presCandidateTurnoutMultipliers };
      delete presCandidateTurnoutMultipliers[candidateId];
      const presProvinceTurnoutMultipliers: Record<string, Record<string, number>> = {};
      for (const [ilId, provMap] of Object.entries(state.presProvinceTurnoutMultipliers)) {
        const nextProv = { ...provMap };
        delete nextProv[candidateId];
        if (Object.keys(nextProv).length > 0) {
          presProvinceTurnoutMultipliers[ilId] = nextProv;
        }
      }
      const localBuffs = state.localBuffs.filter(
        (b) => !(b.mode === 'presidential' && (b.targetId === candidateId || b.sourceId === candidateId))
      );
      const presTransferMatrix = { ...state.presTransferMatrix };
      delete presTransferMatrix[candidateId];
      const next = {
        ...state,
        presCandidates,
        presTargetShares,
        presCandidateTurnoutMultipliers,
        presProvinceTurnoutMultipliers,
        localBuffs,
        presTransferMatrix,
      };
      const res = recomputePresidentialWithMeta(next);
      return {
        ...next,
        presCandidates,
        presTargetShares,
        presCandidateTurnoutMultipliers,
        presProvinceTurnoutMultipliers,
        localBuffs,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }),

  assignPartyToCandidate: (partyId, targetCandidateId) =>
    set((state) => {
      const presCandidates = state.presCandidates.map((c) => {
        const filtered = c.backingPartyIds.filter((pid) => pid !== partyId);
        if (c.id === targetCandidateId) {
          return { ...c, backingPartyIds: [...filtered, partyId] };
        }
        return { ...c, backingPartyIds: filtered };
      });
      const next = { ...state, presCandidates };
      const res = recomputePresidentialWithMeta(next);
      return {
        ...next,
        presCandidates,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }),

  syncPresidentialFromParliamentary: () =>
    set((state) => {
      const presTargetShares = deriveCandidateSharesFromParties(
        state.presCandidates,
        state.nationalTargetShares
      );
      const next = { ...state, presTargetShares };
      const res = recomputePresidentialWithMeta(next);
      return {
        ...next,
        presTargetShares,
        presTransferMatrix: res.presTransferMatrix,
        presTransferFinalists: res.presTransferFinalists,
        presidentialProjection: res.projection,
      };
    }),

  updatePresTransfer: (eliminatedId, partial) =>
    set((state) => {
      const [firstId, secondId] = state.presidentialProjection.topTwoCandidateIds;
      const current = state.presTransferMatrix[eliminatedId] || {
        toFirstPct: 40,
        toSecondPct: 40,
        abstainPct: 20,
      };
      let toFirstPct = Math.max(0, Math.min(100, partial.toFirstPct ?? current.toFirstPct));
      let toSecondPct = Math.max(0, Math.min(100, partial.toSecondPct ?? current.toSecondPct));
      let abstainPct = Math.max(0, Math.min(100, partial.abstainPct ?? current.abstainPct));

      // Keep total at 100 by adjusting the non-edited slices cleanly
      if (partial.toFirstPct !== undefined) {
        const rem = 100 - toFirstPct;
        const origOther = current.toSecondPct + current.abstainPct;
        if (origOther > 0) {
          toSecondPct = Math.round(rem * (current.toSecondPct / origOther));
          abstainPct = Math.max(0, rem - toSecondPct);
        } else {
          toSecondPct = rem;
          abstainPct = 0;
        }
      } else if (partial.toSecondPct !== undefined) {
        const rem = 100 - toSecondPct;
        const origOther = current.toFirstPct + current.abstainPct;
        if (origOther > 0) {
          toFirstPct = Math.round(rem * (current.toFirstPct / origOther));
          abstainPct = Math.max(0, rem - toFirstPct);
        } else {
          toFirstPct = rem;
          abstainPct = 0;
        }
      } else if (partial.abstainPct !== undefined) {
        const active = 100 - abstainPct;
        const origActive = current.toFirstPct + current.toSecondPct;
        if (origActive > 0) {
          toFirstPct = Math.round(active * (current.toFirstPct / origActive));
          toSecondPct = Math.max(0, active - toFirstPct);
        } else {
          toFirstPct = Math.floor(active / 2);
          toSecondPct = active - toFirstPct;
        }
      }

      const presTransferMatrix = {
        ...state.presTransferMatrix,
        [eliminatedId]: { toFirstPct, toSecondPct, abstainPct },
      };
      // Ensure top 2 keys stay preserved in case caller changed matrix
      void firstId;
      void secondId;
      const next = { ...state, presTransferMatrix };
      return { presTransferMatrix, presidentialProjection: recomputePresidential(next) };
    }),

  resetPresTransfersToDefault: () =>
    set((state) => {
      const [firstId, secondId] = state.presidentialProjection.topTwoCandidateIds;
      const presTransferMatrix = buildDefaultTransferMatrix(
        state.presCandidates,
        firstId,
        secondId
      );
      const next = { ...state, presTransferMatrix };
      return { presTransferMatrix, presidentialProjection: recomputePresidential(next) };
    }),

  setPresR2Dynamics: (partial) =>
    set((state) => {
      const presR2Dynamics = { ...state.presR2Dynamics, ...partial };
      const next = { ...state, presR2Dynamics };
      return { presR2Dynamics, presidentialProjection: recomputePresidential(next) };
    }),

  setPresFinalistR2Dynamic: (candidateId, partial) =>
    set((state) => {
      const cur = state.presR2Dynamics.finalistDynamics[candidateId] || {
        retentionPct: 100,
        mobilizationPct: 0,
      };
      const presR2Dynamics: PresidentialRound2Dynamics = {
        ...state.presR2Dynamics,
        finalistDynamics: {
          ...state.presR2Dynamics.finalistDynamics,
          [candidateId]: {
            retentionPct: Math.min(105, Math.max(70, partial.retentionPct ?? cur.retentionPct)),
            mobilizationPct: Math.min(15, Math.max(0, partial.mobilizationPct ?? cur.mobilizationPct)),
          },
        },
      };
      const next = { ...state, presR2Dynamics };
      return { presR2Dynamics, presidentialProjection: recomputePresidential(next) };
    }),

  resetPresR2Dynamics: (neutral = false) =>
    set((state) => {
      const presR2Dynamics = buildDefaultPresidentialR2Dynamics(state.presCandidates, neutral);
      const next = { ...state, presR2Dynamics };
      return { presR2Dynamics, presidentialProjection: recomputePresidential(next) };
    }),

  updatePresProvinceShare: (ilId, candidateId, share) =>
    set((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.presProvinceOverrides[ilId]?.partyShares ||
        state.presidentialProjection.round1.provinceResults[ilId]?.candidateShares ||
        {};
      const presProvinceOverrides: Record<string, ProvinceOverride> = {
        ...state.presProvinceOverrides,
        [ilId]: {
          ...state.presProvinceOverrides[ilId],
          partyShares: { ...existing, [candidateId]: val },
          isLocked: true,
        },
      };
      const next = { ...state, presProvinceOverrides };
      return { presProvinceOverrides, presidentialProjection: recomputePresidential(next) };
    }),

  updatePresProvinceTurnoutAndVoters: (ilId, turnout, registeredVoters) =>
    commit((state) => {
      const current = state.presProvinceOverrides[ilId] || { isLocked: true };
      const presProvinceOverrides: Record<string, ProvinceOverride> = {
        ...state.presProvinceOverrides,
        [ilId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters:
            registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, presProvinceOverrides };
      return { presProvinceOverrides, presidentialProjection: recomputePresidential(next) };
    }, `pres-prov-tv:${ilId}`),

  unlockPresProvince: (ilId) =>
    set((state) => {
      const presProvinceOverrides = { ...state.presProvinceOverrides };
      delete presProvinceOverrides[ilId];
      const next = { ...state, presProvinceOverrides };
      return { presProvinceOverrides, presidentialProjection: recomputePresidential(next) };
    }),

  updatePresIlceShare: (ilceId, candidateId, share) =>
    set((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.presIlceOverrides[ilceId]?.partyShares ||
        state.presidentialProjection.round1.ilceResults[ilceId]?.candidateShares ||
        {};
      const presIlceOverrides: Record<string, IlceOverride> = {
        ...state.presIlceOverrides,
        [ilceId]: {
          ...state.presIlceOverrides[ilceId],
          partyShares: { ...existing, [candidateId]: val },
          isLocked: true,
        },
      };
      const next = { ...state, presIlceOverrides };
      return { presIlceOverrides, presidentialProjection: recomputePresidential(next) };
    }),

  updatePresIlceTurnoutAndVoters: (ilceId, turnout, registeredVoters) =>
    commit((state) => {
      const current = state.presIlceOverrides[ilceId] || { isLocked: true };
      const presIlceOverrides: Record<string, IlceOverride> = {
        ...state.presIlceOverrides,
        [ilceId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters:
            registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, presIlceOverrides };
      return { presIlceOverrides, presidentialProjection: recomputePresidential(next) };
    }, `pres-ilce-tv:${ilceId}`),

  unlockPresIlce: (ilceId) =>
    commit((state) => {
      const presIlceOverrides = { ...state.presIlceOverrides };
      delete presIlceOverrides[ilceId];
      const next = { ...state, presIlceOverrides };
      return { presIlceOverrides, presidentialProjection: recomputePresidential(next) };
    }),

  updatePresAbroadCountryShare: (countryId, candidateId, share) =>
    commit((state) => {
      const val = Math.max(0, Math.min(100, Number(share) || 0));
      const existing =
        state.presAbroadCountryOverrides[countryId]?.partyShares ||
        state.presidentialProjection.round1.abroadCountryResults[countryId]?.candidateShares ||
        {};
      const presAbroadCountryOverrides: Record<string, ProvinceOverride> = {
        ...state.presAbroadCountryOverrides,
        [countryId]: {
          ...state.presAbroadCountryOverrides[countryId],
          partyShares: { ...existing, [candidateId]: val },
          isLocked: true,
        },
      };
      const next = { ...state, presAbroadCountryOverrides };
      return { presAbroadCountryOverrides, presidentialProjection: recomputePresidential(next) };
    }, `pres-abroad-c:${countryId}:${candidateId}`),

  updatePresAbroadCountryTurnoutAndVoters: (countryId, turnout, registeredVoters) =>
    commit((state) => {
      const current = state.presAbroadCountryOverrides[countryId] || { isLocked: true };
      const presAbroadCountryOverrides: Record<string, ProvinceOverride> = {
        ...state.presAbroadCountryOverrides,
        [countryId]: {
          ...current,
          turnout: turnout !== undefined ? turnout : current.turnout,
          registeredVoters:
            registeredVoters !== undefined ? registeredVoters : current.registeredVoters,
          isLocked: true,
        },
      };
      const next = { ...state, presAbroadCountryOverrides };
      return { presAbroadCountryOverrides, presidentialProjection: recomputePresidential(next) };
    }, `pres-abroad-ctv:${countryId}`),

  unlockPresAbroadCountry: (countryId) =>
    commit((state) => {
      const presAbroadCountryOverrides = { ...state.presAbroadCountryOverrides };
      delete presAbroadCountryOverrides[countryId];
      const next = { ...state, presAbroadCountryOverrides };
      return { presAbroadCountryOverrides, presidentialProjection: recomputePresidential(next) };
    }),

  resetPresidential: () =>
    commit((state) => {
      const base = getActiveBaseline(state.presBaselineId, state.customBaseline);
      const presCandidates = DEFAULT_PRESIDENTIAL_CANDIDATES;
      const presTargetShares = deriveCandidateSharesFromParties(
        presCandidates,
        DEFAULT_TARGET_SHARES
      );
      const presTransferMatrix = buildDefaultTransferMatrix(
        presCandidates,
        'imamoglu',
        'erdogan'
      );
      const presR2Dynamics = buildDefaultPresidentialR2Dynamics(presCandidates);
      const next = {
        ...state,
        presSwingMode: 'corridor' as SwingMode,
        presCandidates,
        presTargetShares,
        presTargetTurnout: base.nationalBaseTurnout,
        presVoterScaleFactor: 1.0,
        presAbroadConfig: { ...base.abroad, partyShares: { ...base.abroad.partyShares } },
        presProvinceOverrides: {},
        presIlceOverrides: {},
        presAbroadCountryOverrides: {},
        presCandidateTurnoutMultipliers: {},
        presProvinceTurnoutMultipliers: {},
        presTransferMatrix,
        presTransferFinalists: ['imamoglu', 'erdogan'] as [string, string] | null,
        presR2Dynamics,
        presRoundView: 'round1' as PresidentialRoundView,
        localBuffs: state.localBuffs.filter((b) => b.mode !== 'presidential'),
      };
      const presidentialProjection = recomputePresidential(next);
      return { ...next, presidentialProjection };
    }),
  };
}
