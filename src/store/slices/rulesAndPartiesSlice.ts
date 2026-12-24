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
  CustomDistrictSpec,
  CustomProvinceDef,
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
import { getCachedGeoLayer } from '../../data/geoCache';
import {
  applyCustomMapToBaseline,
  buildFullTurkeyMapPreset,
  buildIlceAdjacencyMap,
  reconcileCustomProvincesOnSave,
} from '../../utils/customProvinces';
import type { ElectionStoreState, StoreSliceContext } from '../storeTypes';


type RulesAndPartiesKeys =
  | 'parties'
  | 'alliances'
  | 'jointListRules'
  | 'localBuffs'
  | 'buffPreserveNational'
  | 'customProvinces'
  | 'ilceReassignments'
  | 'customDistrictSplits'
  | 'autoSplitLargeProvinces'
  | 'addCustomParty'
  | 'updatePartyConfig'
  | 'removeCustomParty'
  | 'togglePartyHidden'
  | 'resetPartyColors'
  | 'addAlliance'
  | 'updateAlliance'
  | 'removeAlliance'
  | 'addJointListRule'
  | 'updateJointListRule'
  | 'removeJointListRule'
  | 'addLocalBuff'
  | 'updateLocalBuff'
  | 'removeLocalBuff'
  | 'toggleLocalBuff'
  | 'clearLocalBuffsForUnit'
  | 'setLocalBuffsEnabledForTarget'
  | 'setAllLocalBuffsEnabled'
  | 'setBuffPreserveNational'
  | 'resetLocalBuffsToDefault'
  | 'addCustomProvince'
  | 'updateCustomProvince'
  | 'removeCustomProvince'
  | 'reassignIlcesToProvince'
  | 'setProvinceDistrictSplit'
  | 'setAutoSplitLargeProvinces'
  | 'applyFullTurkeyMapPreset'
  | 'paintIlceToDistrict'
  | 'createBrushDistrict'
  | 'clearCustomProvinces';

function resolveUnmodifiedBaseline(state: Pick<
  ElectionStoreState,
  'activeArchiveId' | 'customBaseline' | 'electionMode' | 'localBaselineId' | 'baselineId'
>): BaselineDataset {
  if (state.activeArchiveId && state.customBaseline) {
    return state.customBaseline;
  }
  if (state.electionMode === 'local') {
    return getCachedLocalBaseline(state.localBaselineId);
  }
  return getActiveBaseline(state.baselineId, state.customBaseline);
}

export function createRulesAndPartiesSlice({ commit }: StoreSliceContext): Pick<ElectionStoreState, RulesAndPartiesKeys> {
  return {
    parties: DEFAULT_PARTIES,
    alliances: DEFAULT_ALLIANCES,
    jointListRules: [],
    localBuffs: initialLocalBuffs,
    buffPreserveNational: true,
    customProvinces: [],
    ilceReassignments: {},
    customDistrictSplits: {},
    autoSplitLargeProvinces: false,

  addCustomParty: (shortName, fullName, color, allianceId, proxyWeights, options) =>
    commit((state) => {
      const id = shortName.toUpperCase().replace(/[^A-Z0-9ĞÜŞİÖÇ]/g, '').slice(0, 8) || `P${Date.now()}`;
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
      // Insert right before OTHER
      const otherIdx = state.parties.findIndex((p) => p.isOther);
      const parties = [...state.parties];
      if (otherIdx >= 0) {
        parties.splice(otherIdx, 0, newParty);
      } else {
        parties.push(newParty);
      }
      const nationalTargetShares = { ...state.nationalTargetShares, [id]: 0 };
      const localTargetShares = { ...state.localTargetShares, [id]: 0 };
      const next = { ...state, parties, nationalTargetShares, localTargetShares };
      return {
        parties,
        nationalTargetShares,
        localTargetShares,
        projection: recompute(next),
        localProjection: recomputeLocal(next),
      };
    }),

  updatePartyConfig: (partyId, partial) => {
    const keys = Object.keys(partial);
    const isCosmeticOnly =
      keys.length > 0 &&
      keys.every((k) => k === 'name' || k === 'shortName' || k === 'color' || k === 'logoUrl');
    commit(
      (state) => {
        const parties = state.parties.map((p) => (p.id === partyId ? { ...p, ...partial } : p));
        if (isCosmeticOnly) {
          return { parties };
        }
        const next = { ...state, parties };
        return {
          parties,
          projection: recompute(next),
          localProjection: recomputeLocal(next),
        };
      },
      isCosmeticOnly ? `party-cosmetic-${partyId}` : undefined
    );
  },

  removeCustomParty: (partyId) =>
    commit((state) => {
      const target = state.parties.find((p) => p.id === partyId);
      if (!target || !target.isCustom) return state;
      const parties = state.parties.filter((p) => p.id !== partyId);
      const otherId = parties.find((p) => p.isOther)?.id || 'OTHER';
      const freedNat = state.nationalTargetShares[partyId] || 0;
      const nationalTargetShares = { ...state.nationalTargetShares };
      delete nationalTargetShares[partyId];
      if (freedNat > 0) {
        nationalTargetShares[otherId] = Number(((nationalTargetShares[otherId] || 0) + freedNat).toFixed(2));
      }
      const freedLoc = state.localTargetShares[partyId] || 0;
      const localTargetShares = { ...state.localTargetShares };
      delete localTargetShares[partyId];
      if (freedLoc > 0) {
        localTargetShares[otherId] = Number(((localTargetShares[otherId] || 0) + freedLoc).toFixed(2));
      }
      const abroadPartyShares = { ...state.abroadConfig.partyShares };
      const freedAbroad = abroadPartyShares[partyId] || 0;
      delete abroadPartyShares[partyId];
      if (freedAbroad > 0) {
        abroadPartyShares[otherId] = Number(((abroadPartyShares[otherId] || 0) + freedAbroad).toFixed(2));
      }
      const abroadConfig = { ...state.abroadConfig, partyShares: abroadPartyShares };
      const partyTurnoutMultipliers = { ...state.partyTurnoutMultipliers };
      delete partyTurnoutMultipliers[partyId];
      const localPartyTurnoutMultipliers = { ...state.localPartyTurnoutMultipliers };
      delete localPartyTurnoutMultipliers[partyId];
      const jointListRules = state.jointListRules.filter(
        (r) => r.sourcePartyId !== partyId && r.targetPartyId !== partyId
      );
      const localAllianceRules = state.localAllianceRules.filter(
        (r) => r.sourcePartyId !== partyId && r.targetPartyId !== partyId
      );
      const localBuffs = state.localBuffs.filter((b) => b.targetId !== partyId && b.sourceId !== partyId);
      const presCandidates = state.presCandidates.map((c) => ({
        ...c,
        backingPartyIds: c.backingPartyIds.filter((pid) => pid !== partyId),
      }));
      const next = {
        ...state,
        parties,
        nationalTargetShares,
        localTargetShares,
        abroadConfig,
        partyTurnoutMultipliers,
        localPartyTurnoutMultipliers,
        jointListRules,
        localAllianceRules,
        localBuffs,
        presCandidates,
      };
      const presidentialProjection = recomputePresidential(next);
      return {
        parties,
        nationalTargetShares,
        localTargetShares,
        abroadConfig,
        partyTurnoutMultipliers,
        localPartyTurnoutMultipliers,
        jointListRules,
        localAllianceRules,
        localBuffs,
        presCandidates,
        presTransferMatrix: next.presTransferMatrix,
        presTransferFinalists: next.presTransferFinalists,
        projection: recompute(next),
        localProjection: recomputeLocal(next),
        presidentialProjection,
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
      const localTargetShares = { ...state.localTargetShares };
      if (nextHidden) {
        const freed = nationalTargetShares[partyId] || 0;
        nationalTargetShares[partyId] = 0;
        if (freed > 0) {
          nationalTargetShares[otherId] = Number(((nationalTargetShares[otherId] || 0) + freed).toFixed(2));
        }
        const freedLocal = localTargetShares[partyId] || 0;
        localTargetShares[partyId] = 0;
        if (freedLocal > 0) {
          localTargetShares[otherId] = Number(((localTargetShares[otherId] || 0) + freedLocal).toFixed(2));
        }
      }
      const next = { ...state, parties, nationalTargetShares, localTargetShares };
      return {
        parties,
        nationalTargetShares,
        localTargetShares,
        projection: recompute(next),
        localProjection: recomputeLocal(next),
      };
    }),

  resetPartyColors: () =>
    commit((state) => {
      const sourceParties = state.activeArchiveId
        ? ARCHIVE_ELECTIONS[state.activeArchiveId]?.parties ?? DEFAULT_PARTIES
        : DEFAULT_PARTIES;
      const defaultColorById: Record<string, string> = {};
      for (const p of sourceParties) defaultColorById[p.id] = p.color;
      const parties = state.parties.map((p) =>
        defaultColorById[p.id] ? { ...p, color: defaultColorById[p.id] } : p
      );
      const next = { ...state, parties };
      const presidentialProjection = recomputePresidential(next);
      return {
        parties,
        presTransferMatrix: next.presTransferMatrix,
        presTransferFinalists: next.presTransferFinalists,
        projection: recompute(next),
        presidentialProjection,
        localProjection: recomputeLocal(next),
      };
    }),

  addAlliance: (name, shortName, color) =>
    commit((state) => {
      const id = toAsciiSlug(shortName) || `alliance_${Date.now()}`;
      if (state.alliances.some((a) => a.id === id)) return state;
      const alliances = [...state.alliances, { id, name, shortName, color }];
      const next = { ...state, alliances };
      return { alliances, projection: recompute(next) };
    }),

  updateAlliance: (id, partial) =>
    commit((state) => {
      const alliances = state.alliances.map((a) => (a.id === id ? { ...a, ...partial } : a));
      const next = { ...state, alliances };
      return { alliances, projection: recompute(next) };
    }),

  removeAlliance: (id) =>
    commit((state) => {
      const alliances = state.alliances.filter((a) => a.id !== id);
      const parties = state.parties.map((p) => (p.allianceId === id ? { ...p, allianceId: null } : p));
      const next = { ...state, alliances, parties };
      return { alliances, parties, projection: recompute(next) };
    }),

  addJointListRule: (rule) =>
    commit((state) => {
      const jointListRules = [
        ...state.jointListRules,
        { ...rule, id: `jl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` },
      ];
      const next = { ...state, jointListRules };
      return { jointListRules, projection: recompute(next) };
    }),

  updateJointListRule: (id, partial) =>
    commit((state) => {
      const jointListRules = state.jointListRules.map((r) => (r.id === id ? { ...r, ...partial } : r));
      const next = { ...state, jointListRules };
      return { jointListRules, projection: recompute(next) };
    }),

  removeJointListRule: (id) =>
    commit((state) => {
      const jointListRules = state.jointListRules.filter((r) => r.id !== id);
      const next = { ...state, jointListRules };
      return { jointListRules, projection: recompute(next) };
    }),

  addLocalBuff: (rule) =>
    commit((state) => {
      const clampedBonus = Math.max(-30, Math.min(30, rule.bonusPp));
      const clampedMultiplier =
        rule.multiplier !== undefined
          ? Math.max(0.4, Math.min(2.5, rule.multiplier))
          : undefined;
      const nextRule: LocalBuffRule = {
        ...rule,
        bonusPp: clampedBonus,
        ...(clampedMultiplier !== undefined ? { multiplier: clampedMultiplier } : {}),
        id: `buff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      };
      const localBuffs = [...state.localBuffs, nextRule];
      const next = { ...state, localBuffs };
      if (nextRule.mode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (nextRule.mode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }),

  updateLocalBuff: (id, partial) =>
    commit((state) => {
      let targetMode: ElectionMode | null = null;
      const localBuffs = state.localBuffs.map((b) => {
        if (b.id !== id) return b;
        targetMode = b.mode;
        const nextBonus =
          partial.bonusPp !== undefined ? Math.max(-30, Math.min(30, partial.bonusPp)) : b.bonusPp;
        const nextMultiplier =
          partial.multiplier !== undefined
            ? Math.max(0.4, Math.min(2.5, partial.multiplier))
            : b.multiplier;
        return {
          ...b,
          ...partial,
          bonusPp: nextBonus,
          ...(nextMultiplier !== undefined ? { multiplier: nextMultiplier } : {}),
        };
      });
      const next = { ...state, localBuffs };
      if (targetMode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (targetMode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }, `buff_update_${id}`),

  removeLocalBuff: (id) =>
    commit((state) => {
      const existing = state.localBuffs.find((b) => b.id === id);
      const localBuffs = state.localBuffs.filter((b) => b.id !== id);
      const next = { ...state, localBuffs };
      if (existing?.mode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (existing?.mode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }),

  toggleLocalBuff: (id) =>
    commit((state) => {
      const existing = state.localBuffs.find((b) => b.id === id);
      const localBuffs = state.localBuffs.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b));
      const next = { ...state, localBuffs };
      if (existing?.mode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (existing?.mode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }),

  clearLocalBuffsForUnit: (mode, unitType, unitId) =>
    commit((state) => {
      const localBuffs = state.localBuffs.filter(
        (b) => !(b.mode === mode && b.unitType === unitType && b.unitId === unitId)
      );
      const next = { ...state, localBuffs };
      if (mode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (mode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }),

  setLocalBuffsEnabledForTarget: (mode, targetId, enabled) =>
    commit((state) => {
      const localBuffs = state.localBuffs.map((b) =>
        b.mode === mode && b.targetId === targetId ? { ...b, enabled } : b
      );
      const next = { ...state, localBuffs };
      if (mode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (mode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }),

  setAllLocalBuffsEnabled: (mode, enabled) =>
    commit((state) => {
      const localBuffs = state.localBuffs.map((b) =>
        b.mode === mode ? { ...b, enabled } : b
      );
      const next = { ...state, localBuffs };
      if (mode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (mode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }),

  setBuffPreserveNational: (enabled) =>
    commit((state) => {
      const next = { ...state, buffPreserveNational: enabled };
      return {
        buffPreserveNational: enabled,
        projection: recompute(next),
        localProjection: recomputeLocal(next),
        presidentialProjection: recomputePresidential(next),
      };
    }),

  resetLocalBuffsToDefault: () =>
    commit((state) => {
      const mode = state.electionMode;
      const otherModeBuffs = state.localBuffs.filter((b) => b.mode !== mode);
      const localBuffs =
        mode === 'parliamentary'
          ? [...otherModeBuffs, ...buildDefaultLocalBuffs()]
          : otherModeBuffs;
      const next = { ...state, localBuffs };
      if (mode === 'presidential') {
        return { localBuffs, presidentialProjection: recomputePresidential(next) };
      }
      if (mode === 'local') {
        return { localBuffs, localProjection: recomputeLocal(next) };
      }
      return { localBuffs, projection: recompute(next) };
    }),

  addCustomProvince: (def) =>
    commit((state) => {
      const customProvinces = reconcileCustomProvincesOnSave(state.customProvinces, def);
      const next = { ...state, customProvinces };
      const projection = recompute(next);
      const scopeHit =
        (state.activeScope.type === 'province' && !projection.provinceResults[state.activeScope.ilId]) ||
        (state.activeScope.type === 'district' && !projection.districtResults[state.activeScope.districtId]);
      const nextActiveScope = scopeHit ? ({ type: 'national' } as const) : state.activeScope;
      const nextZoomed =
        state.zoomedProvinceId && !projection.provinceResults[state.zoomedProvinceId]
          ? null
          : state.zoomedProvinceId;
      const nextCustomSelection = {
        provinceIds: state.customSelection.provinceIds.filter((pid) => Boolean(projection.provinceResults[pid])),
        districtIds: state.customSelection.districtIds.filter((did) => Boolean(projection.districtResults[did])),
        ilceIds: state.customSelection.ilceIds,
      };
      return {
        customProvinces,
        activeScope: nextActiveScope,
        zoomedProvinceId: nextZoomed,
        customSelection: nextCustomSelection,
        projection,
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  updateCustomProvince: (id, partial) =>
    commit((state) => {
      const target = state.customProvinces.find((cp) => cp.id === id);
      if (!target) return state;
      const saved = { ...target, ...partial, id };
      const customProvinces = reconcileCustomProvincesOnSave(state.customProvinces, saved, id);
      const next = { ...state, customProvinces };
      const projection = recompute(next);
      const scopeHit =
        (state.activeScope.type === 'province' && !projection.provinceResults[state.activeScope.ilId]) ||
        (state.activeScope.type === 'district' && !projection.districtResults[state.activeScope.districtId]);
      const nextActiveScope = scopeHit ? ({ type: 'national' } as const) : state.activeScope;
      const nextZoomed =
        state.zoomedProvinceId && !projection.provinceResults[state.zoomedProvinceId]
          ? null
          : state.zoomedProvinceId;
      const nextCustomSelection = {
        provinceIds: state.customSelection.provinceIds.filter((pid) => Boolean(projection.provinceResults[pid])),
        districtIds: state.customSelection.districtIds.filter((did) => Boolean(projection.districtResults[did])),
        ilceIds: state.customSelection.ilceIds,
      };
      return {
        customProvinces,
        activeScope: nextActiveScope,
        zoomedProvinceId: nextZoomed,
        customSelection: nextCustomSelection,
        projection,
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  removeCustomProvince: (id) =>
    commit((state) => {
      const customProvinces = state.customProvinces.filter((cp) => cp.id !== id);
      const scopeHit =
        (state.activeScope.type === 'province' && state.activeScope.ilId === id) ||
        (state.activeScope.type === 'district' && state.activeScope.districtId === id);
      const nextActiveScope = scopeHit ? ({ type: 'national' } as const) : state.activeScope;
      const nextZoomed = state.zoomedProvinceId === id ? null : state.zoomedProvinceId;
      const nextCustomSelection = {
        provinceIds: state.customSelection.provinceIds.filter((pid) => pid !== id),
        districtIds: state.customSelection.districtIds.filter((did) => did !== id),
        ilceIds: state.customSelection.ilceIds,
      };
      const next = {
        ...state,
        customProvinces,
        activeScope: nextActiveScope,
        zoomedProvinceId: nextZoomed,
        customSelection: nextCustomSelection,
      };
      return {
        customProvinces,
        activeScope: nextActiveScope,
        zoomedProvinceId: nextZoomed,
        customSelection: nextCustomSelection,
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  reassignIlcesToProvince: (targetIlId, ilceIds) =>
    commit((state) => {
      const moveSet = new Set(ilceIds);
      if (moveSet.size === 0) return state;

      // Remove moved ilçeler from any custom provinces; drop empty custom provinces
      const nextCustomProvinces = state.customProvinces
        .map((cp) => {
          const remaining = cp.ilceIds.filter((id) => !moveSet.has(id));
          if (remaining.length === cp.ilceIds.length) return cp;
          if (remaining.length === 0) return null;
          return {
            ...cp,
            ilceIds: remaining,
            merkezIlceId:
              cp.merkezIlceId && remaining.includes(cp.merkezIlceId)
                ? cp.merkezIlceId
                : remaining[0],
          };
        })
        .filter((cp): cp is NonNullable<typeof cp> => cp !== null);

      const base = resolveUnmodifiedBaseline(state);
      const origIlById = new Map(base.ilceler.map((i) => [i.id, i.ilId]));

      const nextReassignments = { ...state.ilceReassignments };
      for (const id of moveSet) {
        if (origIlById.get(id) === targetIlId) {
          // Moving back home — no override needed
          delete nextReassignments[id];
        } else {
          nextReassignments[id] = targetIlId;
        }
      }

      const next = {
        ...state,
        customProvinces: nextCustomProvinces,
        ilceReassignments: nextReassignments,
      };
      const projection = recompute(next);
      const scopeHit =
        (state.activeScope.type === 'province' && !projection.provinceResults[state.activeScope.ilId]) ||
        (state.activeScope.type === 'district' && !projection.districtResults[state.activeScope.districtId]);
      const nextActiveScope = scopeHit ? ({ type: 'national' } as const) : state.activeScope;
      const nextZoomed =
        state.zoomedProvinceId && !projection.provinceResults[state.zoomedProvinceId]
          ? null
          : state.zoomedProvinceId;
      const nextCustomSelection = {
        provinceIds: state.customSelection.provinceIds.filter((pid) => Boolean(projection.provinceResults[pid])),
        districtIds: state.customSelection.districtIds.filter((did) => Boolean(projection.districtResults[did])),
        ilceIds: state.customSelection.ilceIds,
      };
      return {
        customProvinces: nextCustomProvinces,
        ilceReassignments: nextReassignments,
        activeScope: nextActiveScope,
        zoomedProvinceId: nextZoomed,
        customSelection: nextCustomSelection,
        projection,
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  setProvinceDistrictSplit: (ilId, districts) =>
    commit((state) => {
      const nextSplits = { ...state.customDistrictSplits };
      if (!districts || districts.length === 0) {
        delete nextSplits[ilId];
      } else {
        nextSplits[ilId] = districts;
      }
      const next = { ...state, customDistrictSplits: nextSplits };
      const projection = recompute(next);
      const scopeHit =
        state.activeScope.type === 'district' && !projection.districtResults[state.activeScope.districtId];
      const nextActiveScope = scopeHit ? ({ type: 'national' } as const) : state.activeScope;
      return {
        customDistrictSplits: nextSplits,
        activeScope: nextActiveScope,
        projection,
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  setAutoSplitLargeProvinces: (enabled) =>
    commit((state) => {
      const next = { ...state, autoSplitLargeProvinces: enabled };
      const projection = recompute(next);
      const scopeHit =
        state.activeScope.type === 'district' && !projection.districtResults[state.activeScope.districtId];
      const nextActiveScope = scopeHit ? ({ type: 'national' } as const) : state.activeScope;
      return {
        autoSplitLargeProvinces: enabled,
        activeScope: nextActiveScope,
        projection,
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  applyFullTurkeyMapPreset: (presetId) =>
    commit((state) => {
      const base = resolveUnmodifiedBaseline(state);
      const adj = buildIlceAdjacencyMap(getCachedGeoLayer('ilceler'));
      const cfg = buildFullTurkeyMapPreset(presetId, base, adj);
      const nextDhondtMode =
        presetId === 'dar_bolge_fptp' ? ('fptp_district' as const) : state.dhondtMode;
      const nextMapLayer =
        (presetId === 'dar_bolge_fptp' || presetId === 'daraltilmis_bolge') &&
        state.electionMode === 'parliamentary'
          ? ('87_district' as const)
          : state.mapLayer;
      const next = {
        ...state,
        customProvinces: cfg.customProvinces,
        ilceReassignments: cfg.ilceReassignments,
        customDistrictSplits: cfg.customDistrictSplits,
        autoSplitLargeProvinces: cfg.autoSplitLargeProvinces,
        dhondtMode: nextDhondtMode,
        mapLayer: nextMapLayer,
        activeScope: { type: 'national' } as const,
        zoomedProvinceId: null,
        customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
      };
      return {
        customProvinces: cfg.customProvinces,
        ilceReassignments: cfg.ilceReassignments,
        customDistrictSplits: cfg.customDistrictSplits,
        autoSplitLargeProvinces: cfg.autoSplitLargeProvinces,
        dhondtMode: nextDhondtMode,
        mapLayer: nextMapLayer,
        activeScope: { type: 'national' } as const,
        zoomedProvinceId: null,
        customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  paintIlceToDistrict: (ilceId, targetDistrictId) =>
    commit((state) => {
      const rawBase = resolveUnmodifiedBaseline(state);
      const currentCfg = {
        customProvinces: state.customProvinces,
        ilceReassignments: state.ilceReassignments,
        customDistrictSplits: state.customDistrictSplits,
        autoSplitLargeProvinces: state.autoSplitLargeProvinces,
      };
      const resolvedBase = applyCustomMapToBaseline(rawBase, currentCfg);
      const srcIlce = resolvedBase.ilceler.find((i) => i.id === ilceId);
      const dstDist = resolvedBase.districts.find((d) => d.id === targetDistrictId);
      if (!srcIlce || !dstDist || srcIlce.districtId === targetDistrictId) return state;

      const srcProvId = srcIlce.ilId;
      const dstProvId = dstDist.ilId;
      const nextSplits: Record<string, CustomDistrictSpec[]> = { ...state.customDistrictSplits };

      const materializeProv = (provId: string): CustomDistrictSpec[] => {
        if (nextSplits[provId] && nextSplits[provId].length > 0) {
          return nextSplits[provId].map((s) => ({ ...s, ilceIds: [...s.ilceIds] }));
        }
        return resolvedBase.districts
          .filter((d) => d.ilId === provId)
          .map((d) => ({
            id: d.id,
            name: d.name,
            ilceIds: resolvedBase.ilceler
              .filter((i) => i.districtId === d.id)
              .map((i) => i.id),
          }));
      };

      const srcSpecs = materializeProv(srcProvId)
        .map((s) => ({ ...s, ilceIds: s.ilceIds.filter((id) => id !== ilceId) }))
        .filter((s) => s.ilceIds.length > 0);
      if (srcSpecs.length > 0) nextSplits[srcProvId] = srcSpecs;
      else delete nextSplits[srcProvId];

      let dstSpecs = srcProvId === dstProvId ? srcSpecs : materializeProv(dstProvId);
      const dstIdx = dstSpecs.findIndex((s) => s.id === targetDistrictId);
      if (dstIdx >= 0) {
        if (!dstSpecs[dstIdx].ilceIds.includes(ilceId)) {
          dstSpecs[dstIdx] = {
            ...dstSpecs[dstIdx],
            ilceIds: [...dstSpecs[dstIdx].ilceIds, ilceId],
          };
        }
      } else {
        dstSpecs = [
          ...dstSpecs,
          { id: dstDist.id, name: dstDist.name, ilceIds: [ilceId] },
        ];
      }
      nextSplits[dstProvId] = dstSpecs;

      let nextCustomProvinces = state.customProvinces;
      let nextReassignments = state.ilceReassignments;
      if (srcProvId !== dstProvId) {
        const dstIsCustom = state.customProvinces.some((cp) => cp.id === dstProvId);
        nextCustomProvinces = state.customProvinces
          .map((cp) => {
            const cleaned = cp.ilceIds.filter((id) => id !== ilceId);
            if (cp.id === dstProvId) {
              return { ...cp, ilceIds: [...cleaned, ilceId] };
            }
            return cleaned.length > 0 ? { ...cp, ilceIds: cleaned } : null;
          })
          .filter((cp): cp is CustomProvinceDef => cp !== null);

        nextReassignments = { ...state.ilceReassignments };
        if (dstIsCustom) {
          delete nextReassignments[ilceId];
        } else {
          const origIlce = rawBase.ilceler.find((i) => i.id === ilceId);
          if (origIlce?.ilId === dstProvId) delete nextReassignments[ilceId];
          else nextReassignments[ilceId] = dstProvId;
        }
      }

      const next = {
        ...state,
        customProvinces: nextCustomProvinces,
        ilceReassignments: nextReassignments,
        customDistrictSplits: nextSplits,
      };
      return {
        customProvinces: nextCustomProvinces,
        ilceReassignments: nextReassignments,
        customDistrictSplits: nextSplits,
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),

  createBrushDistrict: (ilceId, customName) => {
    let createdId: string | null = null;
    commit((state) => {
      const rawBase = resolveUnmodifiedBaseline(state);
      const currentCfg = {
        customProvinces: state.customProvinces,
        ilceReassignments: state.ilceReassignments,
        customDistrictSplits: state.customDistrictSplits,
        autoSplitLargeProvinces: state.autoSplitLargeProvinces,
      };
      const resolvedBase = applyCustomMapToBaseline(rawBase, currentCfg);
      const srcIlce = resolvedBase.ilceler.find((i) => i.id === ilceId);
      if (!srcIlce) return state;

      const provId = srcIlce.ilId;
      const provObj = resolvedBase.provinces.find((p) => p.id === provId);
      const origProvObj = rawBase.provinces.find(
        (p) => p.id === rawBase.ilceler.find((i) => i.id === ilceId)?.ilId
      );
      const existingSpecs: CustomDistrictSpec[] =
        state.customDistrictSplits[provId] && state.customDistrictSplits[provId].length > 0
          ? state.customDistrictSplits[provId].map((s) => ({ ...s, ilceIds: [...s.ilceIds] }))
          : resolvedBase.districts
              .filter((d) => d.ilId === provId)
              .map((d) => ({
                id: d.id,
                name: d.name,
                ilceIds: resolvedBase.ilceler
                  .filter((i) => i.districtId === d.id)
                  .map((i) => i.id),
              }));

      const trimmed = customName?.trim();
      const defaultName =
        srcIlce.name === 'Merkez'
          ? `${origProvObj?.name || provObj?.name || provId} Merkez`
          : srcIlce.name;
      const existingIds = new Set(resolvedBase.districts.map((d) => d.id));
      let n = existingSpecs.length + 1;
      let newId = `${provId}-b${n}`;
      while (existingIds.has(newId)) {
        n += 1;
        newId = `${provId}-b${n}`;
      }
      createdId = newId;

      const nextSpecs = existingSpecs
        .map((s) => ({ ...s, ilceIds: s.ilceIds.filter((id) => id !== ilceId) }))
        .filter((s) => s.ilceIds.length > 0);
      nextSpecs.push({ id: newId, name: trimmed || defaultName, ilceIds: [ilceId] });

      const nextSplits = { ...state.customDistrictSplits, [provId]: nextSpecs };
      const next = { ...state, customDistrictSplits: nextSplits };
      return {
        customDistrictSplits: nextSplits,
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    });
    return createdId;
  },

  clearCustomProvinces: () =>
    commit((state) => {
      const totalSplitDistricts = Object.values(state.customDistrictSplits).reduce(
        (sum, list) => sum + list.length,
        0
      );
      const shouldResetFptp =
        state.dhondtMode === 'fptp_district' && totalSplitDistricts >= 120;
      const nextDhondtMode = shouldResetFptp ? ('2022_separate' as const) : state.dhondtMode;
      const next = {
        ...state,
        customProvinces: [],
        ilceReassignments: {},
        customDistrictSplits: {},
        autoSplitLargeProvinces: false,
        dhondtMode: nextDhondtMode,
        activeScope: { type: 'national' } as const,
        zoomedProvinceId: null,
        customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
      };
      return {
        customProvinces: [],
        ilceReassignments: {},
        customDistrictSplits: {},
        autoSplitLargeProvinces: false,
        dhondtMode: nextDhondtMode,
        activeScope: { type: 'national' } as const,
        zoomedProvinceId: null,
        customSelection: { provinceIds: [], districtIds: [], ilceIds: [] },
        projection: recompute(next),
        presidentialProjection: recomputePresidential(next),
        localProjection: recomputeLocal(next),
      };
    }),
  };
}
