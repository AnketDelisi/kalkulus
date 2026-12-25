import { captureScenarioSnapshot } from '../storeHistory';
import { upgradeLegacyDefaultBuff } from '../../data/localBuffDefaults';
import { clearAutoSaveDraft } from '../../utils/scenarioPersistence';
import {
  ensurePresidentialEmpiricalData,
  getCachedBaseline,
  getCachedLocalBaseline,
  getCachedRaw2023,
  getCachedRawBaseline,
  hasCachedLocalBaseline,
  initCoreBaselines,
  loadLocalBaseline,
  loadRawBaseline,
} from '../../data/baselineCache';
import { loadDistricts87Geo, loadProvincesGeo } from '../../data/geoCache';
import { matchSeoRoute } from '../../utils/seoRoutes';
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
  MajorityBonusConfig,
  MapColorMode,
  MapLayerMode,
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
import type { ActiveEditorScope, ElectionStoreState, StoreSliceContext } from '../storeTypes';


type ScenarioAndHistoryKeys =
  | 'baselinesReady'
  | 'canUndo'
  | 'canRedo'
  | 'undo'
  | 'redo'
  | 'initBaselines'
  | 'loadCustomBaseline'
  | 'resetAllLocks'
  | 'resetAllToBaseline'
  | 'exportScenarioJson'
  | 'importScenarioJson';

export function createScenarioAndHistorySlice({
  set: rawSet,
  get,
  commit,
}: StoreSliceContext): Pick<ElectionStoreState, ScenarioAndHistoryKeys> {
  const set = rawSet;
  return {
    baselinesReady: false,
    canUndo: false,
    canRedo: false,

  undo: () =>
    rawSet((state) => {
      const snap = historyManager.undo(state);
      if (!snap) return state;
      const next = { ...state, ...snap };
      return {
        ...next,
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
        canUndo: historyManager.canUndo,
        canRedo: historyManager.canRedo,
      };
    }),

  redo: () =>
    rawSet((state) => {
      const snap = historyManager.redo(state);
      if (!snap) return state;
      const next = { ...state, ...snap };
      return {
        ...next,
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
        canUndo: historyManager.canUndo,
        canRedo: historyManager.canRedo,
      };
    }),

  initBaselines: async () => {
    // Preload base TopoJSON layers in parallel with core baselines to break the startup waterfall.
    if (typeof window !== 'undefined') {
      void loadProvincesGeo().catch(() => {});
      void loadDistricts87Geo().catch(() => {});
    }
    await initCoreBaselines();
    if (get().baselinesReady) return;
    set((state) => {
      const base = getCachedBaseline(state.baselineId, state.customBaseline);
      const raw23 = getCachedRaw2023();
      const presBase = getCachedBaseline(state.presBaselineId, state.customBaseline);
      const locBase = getCachedLocalBaseline(state.localBaselineId);
      const abroadConfig: AbroadVoteConfig = {
        ...base.abroad,
        partyShares: { ...base.abroad.partyShares },
      };
      const presAbroadConfig: AbroadVoteConfig = {
        ...presBase.abroad,
        partyShares: { ...presBase.abroad.partyShares },
      };
      const nextState = {
        ...state,
        baselinesReady: true,
        nationalTargetTurnout: base.nationalBaseTurnout,
        abroadConfig,
        presTargetTurnout: presBase.nationalBaseTurnout,
        presAbroadConfig,
        localTargetTurnout: locBase.nationalBaseTurnout,
      };
      const baselineProjection = runMultiLayerProjection({
        baseline: raw23,
        parties: state.parties,
        alliances: state.alliances,
        swingMode: 'proportional',
        dhondtMode: state.dhondtMode,
        thresholdPct: state.thresholdPct,
        nationalTargetShares: { ...raw23.nationalBaseShares },
        nationalTargetTurnout: raw23.nationalBaseTurnout,
        nationalVoterScaleFactor: 1.0,
        abroadConfig: { ...raw23.abroad, partyShares: { ...raw23.abroad.partyShares } },
        ilceOverrides: {},
        districtOverrides: {},
        provinceOverrides: {},
        jointListRules: [],
      });
      return {
        ...nextState,
        baselineProjection,
        official2023Projection: baselineProjection,
        projection: recompute(nextState),
        presidentialProjection: recomputePresidential(nextState),
        localProjection: recomputeLocal(nextState),
      };
    });
    // Hydrate the 430 KB presidential empirical anchors in the background after first paint.
    void ensurePresidentialEmpiricalData()
      .then(() => {
        set((s) => ({
          presidentialProjection: recomputePresidential(s),
        }));
      })
      .catch(() => {});
    // Hydrate programmatic SEO landing routes (/genel, /cumhurbaskanligi, /yerel, /arsiv/:slug)
    if (typeof window !== 'undefined') {
      const seoMatch = matchSeoRoute(window.location.pathname);
      if (seoMatch?.kind === 'mode') {
        get().setElectionMode(seoMatch.mode);
      } else if (seoMatch?.kind === 'archive') {
        void get().enterArchiveElection(seoMatch.archiveId);
      }
    }
  },

  loadCustomBaseline: (dataset) =>
    set((state) => {
      const nextShares: Record<string, number> = {};
      for (const p of state.parties) {
        nextShares[p.id] = dataset.nationalBaseShares[p.id] ?? 0;
      }
      const nextState = {
        ...state,
        baselineId: 'custom' as BaselineId,
        customBaseline: dataset,
        nationalTargetShares: nextShares,
        nationalTargetTurnout: dataset.nationalBaseTurnout,
        nationalVoterScaleFactor: 1.0,
        abroadConfig: { ...dataset.abroad },
        provinceOverrides: {},
        districtOverrides: {},
        ilceOverrides: {},
        abroadCountryOverrides: {},
      };
      const proj = recompute(nextState);
      return {
        ...nextState,
        projection: proj,
        baselineProjection: proj,
      };
    }),

  resetAllLocks: () =>
    commit((state) => {
      if (state.electionMode === 'presidential') {
        const next = {
          ...state,
          presProvinceOverrides: {},
          presIlceOverrides: {},
          presAbroadCountryOverrides: {},
        };
        return {
          presProvinceOverrides: {},
          presIlceOverrides: {},
          presAbroadCountryOverrides: {},
          presidentialProjection: recomputePresidential(next),
        };
      }
      if (state.electionMode === 'local') {
        const next = { ...state, localProvinceOverrides: {}, localIlceOverrides: {} };
        return {
          localProvinceOverrides: {},
          localIlceOverrides: {},
          localProjection: recomputeLocal(next),
        };
      }
      const next = {
        ...state,
        provinceOverrides: {},
        districtOverrides: {},
        ilceOverrides: {},
        abroadCountryOverrides: {},
      };
      return {
        provinceOverrides: {},
        districtOverrides: {},
        ilceOverrides: {},
        abroadCountryOverrides: {},
        projection: recompute(next),
      };
    }),

  resetAllToBaseline: () => {
    clearAutoSaveDraft();
    const activeArchiveId = get().activeArchiveId;
    if (activeArchiveId) {
      void get().enterArchiveElection(activeArchiveId, get().archiveWhatIfParl);
      return;
    }
    const mode = get().electionMode;
    const cur = get();
    const hasCustomMap =
      cur.customProvinces.length > 0 ||
      Object.keys(cur.ilceReassignments).length > 0 ||
      Object.keys(cur.customDistrictSplits).length > 0 ||
      cur.autoSplitLargeProvinces;
    if (mode === 'presidential') {
      if (hasCustomMap) get().clearCustomProvinces();
      get().resetPresidential();
      clearAutoSaveDraft();
      return;
    }
    if (mode === 'local') {
      if (hasCustomMap) get().clearCustomProvinces();
      get().resetLocal();
      clearAutoSaveDraft();
      return;
    }
    commit((state) => {
      const base = getActiveBaseline(state.baselineId, state.customBaseline);
      const restoredParties = DEFAULT_PARTIES.map((p) => ({ ...p }));
      const restoredAlliances = DEFAULT_ALLIANCES.map((a) => ({ ...a }));
      const nationalTargetShares: Record<string, number> = {};
      for (const p of restoredParties) {
        nationalTargetShares[p.id] = DEFAULT_TARGET_SHARES[p.id] ?? 0;
      }
      const abroadConfig: AbroadVoteConfig = {
        ...base.abroad,
        partyShares: { ...base.abroad.partyShares },
      };
      const next = {
        ...state,
        parties: restoredParties,
        alliances: restoredAlliances,
        swingMode: 'corridor' as const,
        dhondtMode: '2022_separate' as const,
        thresholdPct: 7,
        customProvinces: [],
        ilceReassignments: {},
        customDistrictSplits: {},
        autoSplitLargeProvinces: false,
        activeScope: { type: 'national' as const },
        zoomedProvinceId: null,
        customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
        nationalTargetShares,
        nationalTargetTurnout: base.nationalBaseTurnout,
        nationalVoterScaleFactor: 1.0,
        abroadConfig,
        provinceOverrides: {},
        districtOverrides: {},
        ilceOverrides: {},
        abroadCountryOverrides: {},
        partyTurnoutMultipliers: {},
        provinceTurnoutMultipliers: {},
        jointListRules: [],
        localBuffs: [
          ...state.localBuffs.filter((b) => b.mode !== 'parliamentary'),
          ...buildDefaultLocalBuffs(),
        ],
        buffPreserveNational: true,
      };
      return {
        ...next,
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    });
    clearAutoSaveDraft();
  },

  exportScenarioJson: () => {
    const s = get();
    return JSON.stringify(
      {
        version: '2.1',
        electionMode: s.electionMode,
        baselineId: s.baselineId,
        parties: s.parties,
        alliances: s.alliances,
        swingMode: s.swingMode,
        dhondtMode: s.dhondtMode,
        thresholdPct: s.thresholdPct,
        majorityBonus: s.majorityBonus,
        nationalTargetShares: s.nationalTargetShares,
        nationalTargetTurnout: s.nationalTargetTurnout,
        nationalVoterScaleFactor: s.nationalVoterScaleFactor,
        abroadConfig: s.abroadConfig,
        provinceOverrides: s.provinceOverrides,
        districtOverrides: s.districtOverrides,
        ilceOverrides: s.ilceOverrides,
        abroadCountryOverrides: s.abroadCountryOverrides,
        jointListRules: s.jointListRules,
        localBuffs: s.localBuffs,
        buffPreserveNational: s.buffPreserveNational,
        customProvinces: s.customProvinces,
        ilceReassignments: s.ilceReassignments,
        customDistrictSplits: s.customDistrictSplits,
        autoSplitLargeProvinces: s.autoSplitLargeProvinces,
        partyTurnoutMultipliers: s.partyTurnoutMultipliers,
        provinceTurnoutMultipliers: s.provinceTurnoutMultipliers,
        presidential: {
          baselineId: s.presBaselineId,
          swingMode: s.presSwingMode,
          candidates: s.presCandidates,
          targetShares: s.presTargetShares,
          targetTurnout: s.presTargetTurnout,
          voterScaleFactor: s.presVoterScaleFactor,
          abroadConfig: s.presAbroadConfig,
          provinceOverrides: s.presProvinceOverrides,
          ilceOverrides: s.presIlceOverrides,
          abroadCountryOverrides: s.presAbroadCountryOverrides,
          transferMatrix: s.presTransferMatrix,
          round2Dynamics: s.presR2Dynamics,
          roundView: s.presRoundView,
          candidateTurnoutMultipliers: s.presCandidateTurnoutMultipliers,
          provinceTurnoutMultipliers: s.presProvinceTurnoutMultipliers,
        },
        local: {
          baselineId: s.localBaselineId,
          swingMode: s.localSwingMode,
          provinceMode: s.localProvinceMode,
          targetShares: s.localTargetShares,
          targetTurnout: s.localTargetTurnout,
          voterScaleFactor: s.localVoterScaleFactor,
          provinceOverrides: s.localProvinceOverrides,
          ilceOverrides: s.localIlceOverrides,
          allianceRules: s.localAllianceRules,
          incumbency: s.localIncumbency,
          defections: s.localDefections,
          partyTurnoutMultipliers: s.localPartyTurnoutMultipliers,
          provinceTurnoutMultipliers: s.localProvinceTurnoutMultipliers,
        },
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
        parsed.region === 'KKTC' ||
        !parsed.nationalTargetShares ||
        typeof parsed.nationalTargetShares !== 'object'
      ) {
        return false;
      }
      set((state) => {
        const pres = parsed.presidential || {};
        const loc = parsed.local || {};
        const validModes: ElectionMode[] = ['parliamentary', 'presidential', 'local'];
        const electionMode: ElectionMode = validModes.includes(parsed.electionMode)
          ? parsed.electionMode
          : state.electionMode;
        const validLayers: MapLayerMode[] = ['81_il', '87_district', '973_ilce', 'abroad_world'];
        const rawLayer: MapLayerMode = validLayers.includes(parsed.mapLayer)
          ? parsed.mapLayer
          : state.mapLayer;
        const mapLayer: MapLayerMode =
          electionMode !== 'parliamentary' && rawLayer === '87_district'
            ? '81_il'
            : electionMode === 'local' && rawLayer === 'abroad_world'
            ? '81_il'
            : rawLayer;
        const validColorModes: MapColorMode[] = [
          'leader',
          'runner_up',
          'alliance',
          'margin',
          'party_share',
          'swing',
          'turnout',
          'flips',
        ];
        const rawColorMode: MapColorMode = validColorModes.includes(parsed.mapColorMode)
          ? parsed.mapColorMode
          : state.mapColorMode;
        const mapColorMode: MapColorMode =
          electionMode !== 'parliamentary' && (rawColorMode === 'alliance' || rawColorMode === 'swing')
            ? 'leader'
            : electionMode !== 'local' && rawColorMode === 'flips'
            ? 'leader'
            : rawColorMode;
        const nextBaselineId: BaselineId =
          parsed.baselineId ||
          (state.activeArchiveId !== null && state.baselineId === 'custom'
            ? 'blended_90_10'
            : state.baselineId);
        const nextPresBaselineId: BaselineId =
          pres.baselineId ||
          (state.activeArchiveId !== null && state.presBaselineId === 'custom'
            ? 'blended_90_10'
            : state.presBaselineId);
        const nextLocalId: LocalBaselineId = loc.baselineId || state.localBaselineId;
        const next = {
          ...state,
          electionMode,
          mapLayer,
          mapColorMode,
          activeArchiveId: null,
          archiveWhatIfParl: false,
          archiveComparisonId: null,
          archiveComparisonProjection: null,
          archivePresSelfBaselineProjection: null,
          archivePresComparisonProjection: null,
          preArchiveSnapshot: null,
          customBaseline: null,
          activeScope: { type: 'national' } as ActiveEditorScope,
          zoomedProvinceId: null,
          baselineId: nextBaselineId,
          parties: parsed.parties || state.parties,
          alliances: parsed.alliances || state.alliances,
          swingMode: parsed.swingMode || state.swingMode,
          dhondtMode: parsed.dhondtMode || state.dhondtMode,
          thresholdPct: parsed.thresholdPct ?? state.thresholdPct,
          majorityBonus: parsed.majorityBonus || state.majorityBonus,
          nationalTargetShares: parsed.nationalTargetShares,
          nationalTargetTurnout: parsed.nationalTargetTurnout ?? state.nationalTargetTurnout,
          nationalVoterScaleFactor: parsed.nationalVoterScaleFactor ?? 1.0,
          abroadConfig: parsed.abroadConfig || state.abroadConfig,
          provinceOverrides: parsed.provinceOverrides || {},
          districtOverrides: parsed.districtOverrides || {},
          ilceOverrides: parsed.ilceOverrides || {},
          abroadCountryOverrides: parsed.abroadCountryOverrides || {},
          jointListRules: parsed.jointListRules || [],
          localBuffs: Array.isArray(parsed.localBuffs)
            ? parsed.localBuffs.map(upgradeLegacyDefaultBuff)
            : [],
          buffPreserveNational:
            parsed.buffPreserveNational !== undefined
              ? Boolean(parsed.buffPreserveNational)
              : true,
          customProvinces: Array.isArray(parsed.customProvinces) ? parsed.customProvinces : [],
          ilceReassignments:
            parsed.ilceReassignments && typeof parsed.ilceReassignments === 'object'
              ? parsed.ilceReassignments
              : {},
          customDistrictSplits:
            parsed.customDistrictSplits && typeof parsed.customDistrictSplits === 'object'
              ? parsed.customDistrictSplits
              : {},
          autoSplitLargeProvinces: Boolean(parsed.autoSplitLargeProvinces),
          partyTurnoutMultipliers: parsed.partyTurnoutMultipliers || {},
          provinceTurnoutMultipliers: parsed.provinceTurnoutMultipliers || {},
          localPartyTurnoutMultipliers: loc.partyTurnoutMultipliers || {},
          localProvinceTurnoutMultipliers: loc.provinceTurnoutMultipliers || {},
          presCandidateTurnoutMultipliers: pres.candidateTurnoutMultipliers || {},
          presProvinceTurnoutMultipliers: pres.provinceTurnoutMultipliers || {},
          presBaselineId: nextPresBaselineId,
          presSwingMode: pres.swingMode || state.presSwingMode,
          presCandidates: pres.candidates || state.presCandidates,
          presTargetShares: pres.targetShares || state.presTargetShares,
          presTargetTurnout: pres.targetTurnout ?? state.presTargetTurnout,
          presVoterScaleFactor: pres.voterScaleFactor ?? 1.0,
          presAbroadConfig: pres.abroadConfig || state.presAbroadConfig,
          presProvinceOverrides: pres.provinceOverrides || {},
          presIlceOverrides: pres.ilceOverrides || {},
          presAbroadCountryOverrides: pres.abroadCountryOverrides || {},
          presTransferMatrix: pres.transferMatrix || state.presTransferMatrix,
          presR2Dynamics: pres.round2Dynamics || state.presR2Dynamics,
          presRoundView: pres.roundView || state.presRoundView,
          localBaselineId: nextLocalId,
          localSwingMode: loc.swingMode || state.localSwingMode,
          localProvinceMode: loc.provinceMode || state.localProvinceMode,
          localTargetShares: loc.targetShares || state.localTargetShares,
          localTargetTurnout: loc.targetTurnout ?? state.localTargetTurnout,
          localVoterScaleFactor: loc.voterScaleFactor ?? 1.0,
          localProvinceOverrides: loc.provinceOverrides || {},
          localIlceOverrides: loc.ilceOverrides || {},
          localAllianceRules: loc.allianceRules || state.localAllianceRules,
          localIncumbency: loc.incumbency || state.localIncumbency,
          localDefections: loc.defections || state.localDefections,
        };
        const presidentialProjection = recomputePresidential(next);
        let baselineProjection = state.baselineProjection;
        if (
          next.baselineId !== state.baselineId ||
          state.activeArchiveId !== null ||
          state.customBaseline !== null
        ) {
          const base = getActiveBaseline(next.baselineId, null);
          baselineProjection = runMultiLayerProjection({
            baseline: base,
            parties: next.parties,
            alliances: next.alliances,
            swingMode: 'proportional',
            dhondtMode: next.dhondtMode,
            thresholdPct: next.thresholdPct,
            majorityBonus: next.majorityBonus,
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
        }
        return {
          ...next,
          baselineProjection,
          projection: recompute(next),
          presidentialProjection,
          localProjection: recomputeLocal(next),
        };
      });
      const resolvedLocalId = get().localBaselineId;
      if (!hasCachedLocalBaseline(resolvedLocalId)) {
        set({ localBaselineLoading: true });
        void loadLocalBaseline(resolvedLocalId)
          .then(() => {
            if (get().localBaselineId !== resolvedLocalId) return;
            set((curr) => ({ localProjection: recomputeLocal(curr), localBaselineLoading: false }));
          })
          .catch(() => {
            set({ localBaselineLoading: false });
          });
      }
      return true;
    } catch {
      return false;
    }
  },
  };
}
