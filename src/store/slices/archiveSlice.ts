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
  LocalBaselineId,
  LocalBuffRule,
  LocalProvinceMode,
  LocalReferenceBaseline,
  MajorityBonusConfig,
  PartyConfig,
  PresidentialCandidateConfig,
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
  computeOfficialArchiveProjection,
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
import type { ActiveEditorScope, ElectionStoreState, StoreSliceContext } from '../storeTypes';


type ArchiveKeys =
  | 'activeArchiveId'
  | 'archiveWhatIfParl'
  | 'archiveLoading'
  | 'archiveComparisonId'
  | 'archiveSelfBaselineProjection'
  | 'archiveComparisonProjection'
  | 'archivePresSelfBaselineProjection'
  | 'archivePresComparisonProjection'
  | 'preArchiveSnapshot'
  | 'enterArchiveElection'
  | 'setArchiveComparisonId'
  | 'stepArchiveElection'
  | 'exitArchiveMode';

export function createArchiveSlice({ set, get }: StoreSliceContext): Pick<ElectionStoreState, ArchiveKeys> {
  return {
    activeArchiveId: null,
    archiveWhatIfParl: false,
    archiveLoading: false,
    archiveComparisonId: null,
    archiveSelfBaselineProjection: initialBaselineProjection,
    archiveComparisonProjection: null,
    archivePresSelfBaselineProjection: null,
    archivePresComparisonProjection: null,
    preArchiveSnapshot: null,

  enterArchiveElection: async (id, whatIfParl = false) => {
    set({ archiveLoading: true });
    try {
      const cfg = ARCHIVE_ELECTIONS[id];
      const allowIlce = cfg.hasIlceData !== false;
      const allowAbroadUi = cfg.abroadEnabled && cfg.hasAbroadUiData !== false;
      const rawBase = await loadRawBaseline(cfg.baselineKey);
      const raw = prepareArchiveRaw(cfg, rawBase);
      const hasSpatialOverrides = raw !== rawBase;

      const isArchiveLocalMayoral = cfg.defaultMode === 'local' && !whatIfParl;
      const isArchivePresOrRef = cfg.defaultMode === 'presidential' && Boolean(cfg.presCandidates);
      if (isArchiveLocalMayoral && !hasCachedLocalBaseline('2024_local')) {
        await loadLocalBaseline('2024_local');
      }

      const targetRuntimeMode: ElectionMode = isArchiveLocalMayoral
        ? 'local'
        : isArchivePresOrRef
        ? 'presidential'
        : 'parliamentary';

      // Auto-pair chronological predecessor of compatible runtime mode by default
      let resolvedDefaultCompare: ArchiveComparisonRef = 'self';
      let precomputedCompare: Awaited<ReturnType<typeof computeOfficialArchiveProjection>> | null = null;
      if (cfg.defaultCompareId) {
        const cmpCfg = ARCHIVE_ELECTIONS[cfg.defaultCompareId];
        if (targetRuntimeMode === 'local' && archiveFamily(cmpCfg) === 'local') {
          await loadRawBaseline(cmpCfg.baselineKey);
          resolvedDefaultCompare = cfg.defaultCompareId;
        } else if (
          targetRuntimeMode === 'presidential' &&
          archiveFamily(cmpCfg) === 'presidential'
        ) {
          resolvedDefaultCompare = cfg.defaultCompareId;
          precomputedCompare = await computeOfficialArchiveProjection(cfg.defaultCompareId);
        } else if (
          targetRuntimeMode === 'parliamentary' &&
          (archiveFamily(cmpCfg) === 'parliamentary' || cmpCfg.supportsWhatIfParl)
        ) {
          resolvedDefaultCompare = cfg.defaultCompareId;
          precomputedCompare = await computeOfficialArchiveProjection(cfg.defaultCompareId);
        }
      }

      set((state) => {
        const preArchiveSnapshot =
          state.activeArchiveId === null ? captureScenarioSnapshot(state) : state.preArchiveSnapshot;

        const preserved =
          state.activeArchiveId !== null
            ? remapArchiveScopeAndZoom(
                state.activeScope,
                state.zoomedProvinceId,
                cfg,
                raw,
                targetRuntimeMode
              )
            : { activeScope: { type: 'national' } as ActiveEditorScope, zoomedProvinceId: null };

        const archiveParties = cfg.parties.map((p) => ({ ...p }));
        const archiveAlliances = cfg.alliances.map((a) => ({ ...a }));

        if (isArchiveLocalMayoral) {
          const mayoralRaw = buildArchiveMayoralDataset(raw);
          const localTargetShares: Record<string, number> = {};
          for (const p of archiveParties) {
            localTargetShares[p.id] = mayoralRaw.nationalBaseShares[p.id] ?? 0;
          }
          const sanitizedMapLayer =
            state.mapLayer === '87_district' ||
            state.mapLayer === 'abroad_world' ||
            (state.mapLayer === '973_ilce' && !allowIlce)
              ? ('81_il' as const)
              : state.mapLayer;
          const sanitizedColorMode =
            state.mapColorMode === 'alliance' || state.mapColorMode === 'swing'
              ? ('leader' as const)
              : state.mapColorMode;

          const next = {
            ...state,
            parties: archiveParties,
            alliances: archiveAlliances,
            activeArchiveId: id,
            archiveWhatIfParl: false,
            archiveLoading: false,
            archiveComparisonId: resolvedDefaultCompare,
            archiveComparisonProjection: null,
            archivePresSelfBaselineProjection: null,
            archivePresComparisonProjection: null,
            preArchiveSnapshot,
            customBaseline: mayoralRaw,
            electionMode: 'local' as ElectionMode,
            mapLayer: sanitizedMapLayer,
            mapColorMode: sanitizedColorMode,
            localBaselineId: '2024_local' as LocalBaselineId,
            localSwingMode: 'proportional' as SwingMode,
            localProvinceMode: 'merkez_ilce' as LocalProvinceMode,
            localTargetShares,
            localTargetTurnout: mayoralRaw.nationalBaseTurnout,
            localVoterScaleFactor: 1.0,
            localProvinceOverrides: {},
            localIlceOverrides: {},
            localAllianceRules: [],
            localIncumbency: { intensityPct: 0, provinceBonuses: {} },
            localDefections: {
              ...state.localDefections,
              referenceBaseline: '2024' as LocalReferenceBaseline,
              includeKayyim: false,
              entries: [],
            },
            localPartyTurnoutMultipliers: {},
            localProvinceTurnoutMultipliers: {},
            localBuffs: [],
            customProvinces: [],
            ilceReassignments: {},
            customDistrictSplits: {},
            autoSplitLargeProvinces: false,
            activeScope: preserved.activeScope,
            zoomedProvinceId: preserved.zoomedProvinceId,
            customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
            multiSelectMode: false,
          };
          return { ...next, localProjection: recomputeLocal(next) };
        }

        if (isArchivePresOrRef && cfg.presCandidates) {
          const archivePresCands = cfg.presCandidates.map((c) => ({
            ...c,
            backingPartyIds: [...c.backingPartyIds],
          }));
          const presTargetShares = deriveCandidateSharesFromParties(
            archivePresCands,
            raw.nationalBaseShares
          );
          const rankedCands = [...archivePresCands].sort(
            (a, b) => (presTargetShares[b.id] ?? 0) - (presTargetShares[a.id] ?? 0)
          );
          const f0 = rankedCands[0]?.id ?? archivePresCands[0]?.id ?? 'erdogan';
          const f1 = rankedCands[1]?.id ?? archivePresCands[1]?.id ?? 'kilicdaroglu';
          const sanitizedMapLayer =
            state.mapLayer === '87_district'
              ? ('81_il' as const)
              : state.mapLayer === 'abroad_world' && !allowAbroadUi
              ? ('81_il' as const)
              : state.mapLayer === '973_ilce' && !allowIlce
              ? ('81_il' as const)
              : state.mapLayer;
          const sanitizedColorMode =
            state.mapColorMode === 'alliance' ? ('leader' as const) : state.mapColorMode;

          const next = {
            ...state,
            parties: archiveParties,
            alliances: archiveAlliances,
            activeArchiveId: id,
            archiveWhatIfParl: false,
            archiveLoading: false,
            preArchiveSnapshot,
            electionMode: 'presidential' as ElectionMode,
            mapLayer: sanitizedMapLayer,
            mapColorMode: sanitizedColorMode,
            presBaselineId: 'custom' as BaselineId,
            customBaseline: raw,
            presSwingMode: 'proportional' as SwingMode,
            presCandidates: archivePresCands,
            presTargetShares,
            presTargetTurnout: raw.nationalBaseTurnout,
            presVoterScaleFactor: 1.0,
            presAbroadConfig: {
              ...raw.abroad,
              enabled: cfg.abroadEnabled,
              syncWithNationalSwing: false,
              partyShares: { ...raw.abroad.partyShares },
            },
            presProvinceOverrides: {},
            presIlceOverrides: {},
            presAbroadCountryOverrides: {},
            presCandidateTurnoutMultipliers: {},
            presProvinceTurnoutMultipliers: {},
            localBuffs: [],
            customProvinces: [],
            ilceReassignments: {},
            customDistrictSplits: {},
            autoSplitLargeProvinces: false,
            presTransferFinalists: [f0, f1] as [string, string],
            presTransferMatrix: buildDefaultTransferMatrix(archivePresCands, f0, f1),
            presR2Dynamics: buildDefaultPresidentialR2Dynamics(archivePresCands, true),
            presRoundView: 'round1' as PresidentialRoundView,
            activeScope: preserved.activeScope,
            zoomedProvinceId: preserved.zoomedProvinceId,
            customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
            multiSelectMode: false,
          };
          const selfPresProj = recomputePresidential(next);
          const alignedCmpPres =
            precomputedCompare && precomputedCompare.kind === 'presidential'
              ? alignPresidentialComparison(precomputedCompare.proj, precomputedCompare.cfg, selfPresProj, cfg)
              : null;
          return {
            ...next,
            presidentialProjection: selfPresProj,
            archivePresSelfBaselineProjection: selfPresProj,
            archivePresComparisonProjection: alignedCmpPres,
            archiveComparisonProjection: null,
            archiveComparisonId: alignedCmpPres ? resolvedDefaultCompare : ('self' as ArchiveComparisonRef),
          };
        }

        const parlRaw = cfg.supportsWhatIfParl ? buildArchiveCouncilDataset(raw) : raw;
        const nationalTargetShares: Record<string, number> = {};
        for (const p of archiveParties) {
          nationalTargetShares[p.id] = parlRaw.nationalBaseShares[p.id] ?? 0;
        }
        const sanitizedMapLayer =
          state.mapLayer === 'abroad_world' && !allowAbroadUi
            ? ('87_district' as const)
            : state.mapLayer === '973_ilce' && !allowIlce
            ? ('87_district' as const)
            : state.mapLayer;
        const sanitizedColorMode = state.mapColorMode;

        const next = {
          ...state,
          parties: archiveParties,
          alliances: archiveAlliances,
          activeArchiveId: id,
          archiveWhatIfParl: cfg.supportsWhatIfParl ? whatIfParl : false,
          archiveLoading: false,
          preArchiveSnapshot,
          electionMode: 'parliamentary' as ElectionMode,
          mapLayer: sanitizedMapLayer,
          mapColorMode: sanitizedColorMode,
          baselineId: (id === '2023_general' && !hasSpatialOverrides ? '2023_general' : 'custom') as BaselineId,
          customBaseline: id === '2023_general' && !hasSpatialOverrides ? null : parlRaw,
          swingMode: 'proportional' as SwingMode,
          dhondtMode: cfg.dhondtMode,
          thresholdPct: cfg.thresholdPct,
          nationalTargetShares,
          nationalTargetTurnout: parlRaw.nationalBaseTurnout,
          nationalVoterScaleFactor: 1.0,
          abroadConfig: {
            ...parlRaw.abroad,
            enabled: cfg.abroadEnabled,
            partyShares: { ...parlRaw.abroad.partyShares },
          },
          provinceOverrides: {},
          districtOverrides: {},
          ilceOverrides: {},
          abroadCountryOverrides: {},
          partyTurnoutMultipliers: {},
          provinceTurnoutMultipliers: {},
          jointListRules: [],
          localBuffs: [],
          customProvinces: [],
          ilceReassignments: {},
          customDistrictSplits: {},
          autoSplitLargeProvinces: false,
          activeScope: preserved.activeScope,
          zoomedProvinceId: preserved.zoomedProvinceId,
          customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
          multiSelectMode: false,
        };
        const selfProj = recompute(next);
        const alignedCmpParl =
          precomputedCompare && precomputedCompare.kind === 'parliamentary'
            ? alignParliamentaryComparison(precomputedCompare.proj, precomputedCompare.cfg, selfProj, cfg)
            : null;
        return {
          ...next,
          projection: selfProj,
          archiveSelfBaselineProjection: selfProj,
          archiveComparisonProjection: alignedCmpParl,
          archivePresSelfBaselineProjection: null,
          archivePresComparisonProjection: null,
          baselineProjection: alignedCmpParl ?? selfProj,
          archiveComparisonId: alignedCmpParl ? resolvedDefaultCompare : ('self' as ArchiveComparisonRef),
        };
      });
    } catch {
      set({ archiveLoading: false });
    }
  },

  setArchiveComparisonId: async (compareId) => {
    const curState = get();
    if (!curState.activeArchiveId) return;
    if (compareId === 'self') {
      set((state) => {
        const next = {
          ...state,
          archiveComparisonId: 'self' as ArchiveComparisonRef,
          archiveComparisonProjection: null,
          archivePresComparisonProjection: null,
          baselineProjection: state.archiveSelfBaselineProjection,
        };
        return state.electionMode === 'local'
          ? { ...next, localProjection: recomputeLocal(next) }
          : next;
      });
      return;
    }

    const activeCfg = ARCHIVE_ELECTIONS[curState.activeArchiveId];
    if (curState.electionMode === 'local') {
      if (
        compareId !== curState.activeArchiveId &&
        ARCHIVE_ELECTIONS[compareId]?.defaultMode === 'local'
      ) {
        const cmpCfg = ARCHIVE_ELECTIONS[compareId];
        set({ archiveLoading: true });
        try {
          await loadRawBaseline(cmpCfg.baselineKey);
        } catch {
          set({ archiveLoading: false });
          return;
        }
        set((state) => {
          if (state.activeArchiveId !== activeCfg.id) {
            return { archiveLoading: false };
          }
          const next = { ...state, archiveLoading: false, archiveComparisonId: compareId };
          return { ...next, localProjection: recomputeLocal(next) };
        });
      }
      return;
    }

    set({ archiveLoading: true });
    try {
      const computed = await computeOfficialArchiveProjection(compareId);
      set((state) => {
        if (state.activeArchiveId !== activeCfg.id) {
          return { archiveLoading: false };
        }
        if (state.electionMode === 'presidential' && computed.kind === 'presidential') {
          const selfPres = state.archivePresSelfBaselineProjection ?? state.presidentialProjection;
          const aligned = alignPresidentialComparison(computed.proj, computed.cfg, selfPres, activeCfg);
          return {
            archiveLoading: false,
            archiveComparisonId: compareId,
            archivePresComparisonProjection: aligned,
            archiveComparisonProjection: null,
          };
        }
        if (state.electionMode === 'parliamentary' && computed.kind === 'parliamentary') {
          const aligned = alignParliamentaryComparison(
            computed.proj,
            computed.cfg,
            state.archiveSelfBaselineProjection,
            activeCfg
          );
          return {
            archiveLoading: false,
            archiveComparisonId: compareId,
            archiveComparisonProjection: aligned,
            archivePresComparisonProjection: null,
            baselineProjection: aligned,
          };
        }
        return { archiveLoading: false };
      });
    } catch {
      set({ archiveLoading: false });
    }
  },

  stepArchiveElection: async (delta, categoryFilter = 'all') => {
    const st = get();
    if (!st.activeArchiveId) return;
    const filtered =
      categoryFilter === 'all'
        ? ARCHIVE_ELECTION_LIST
        : ARCHIVE_ELECTION_LIST.filter((e) => e.category === categoryFilter);
    const pool = filtered.length > 0 ? filtered : ARCHIVE_ELECTION_LIST;
    const curIdx = pool.findIndex((e) => e.id === st.activeArchiveId);
    if (curIdx < 0) return;
    // ARCHIVE_ELECTION_LIST is newest -> oldest: delta = -1 steps older (+1 index), +1 steps newer (-1 index).
    const nextIdx = delta < 0 ? curIdx + 1 : curIdx - 1;
    if (nextIdx < 0 || nextIdx >= pool.length) return;
    await get().enterArchiveElection(pool[nextIdx].id, false);
  },

  exitArchiveMode: () =>
    set((state) => {
      const snap = state.preArchiveSnapshot;
      if (!snap) {
        return {
          activeArchiveId: null,
          archiveWhatIfParl: false,
          archiveComparisonId: null,
          archiveComparisonProjection: null,
          archivePresSelfBaselineProjection: null,
          archivePresComparisonProjection: null,
        };
      }
      const nextMapLayer =
        snap.electionMode !== 'parliamentary' && state.mapLayer === '87_district'
          ? ('81_il' as const)
          : snap.electionMode === 'local' && state.mapLayer === 'abroad_world'
          ? ('81_il' as const)
          : state.mapLayer;
      const nextColorMode =
        snap.electionMode !== 'parliamentary' &&
        (state.mapColorMode === 'alliance' || state.mapColorMode === 'swing')
          ? ('leader' as const)
          : snap.electionMode !== 'local' && state.mapColorMode === 'flips'
          ? ('leader' as const)
          : state.mapColorMode;
      const next = {
        ...state,
        ...snap,
        mapLayer: nextMapLayer,
        mapColorMode: nextColorMode,
        customBaseline: null,
        activeArchiveId: null,
        archiveWhatIfParl: false,
        archiveComparisonId: null,
        archiveComparisonProjection: null,
        archivePresSelfBaselineProjection: null,
        archivePresComparisonProjection: null,
        preArchiveSnapshot: null,
        activeScope: { type: 'national' } as ActiveEditorScope,
        zoomedProvinceId: null,
        customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
        multiSelectMode: false,
      };
      return {
        ...next,
        baselineProjection: state.official2023Projection,
        archiveSelfBaselineProjection: state.official2023Projection,
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),
  };
}
