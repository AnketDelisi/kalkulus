import { getCachedRawBaseline, loadRawBaseline } from '../data/baselineCache';
import { ARCHIVE_ELECTIONS, ArchiveElectionConfig } from '../data/archiveRegistry';
import { WINNERS_2024_ILCELER, WINNERS_2024_PROVINCES } from '../data/local2024Winners';
import { WINNERS_2019_ILCELER, WINNERS_2019_PROVINCES } from '../data/local2019Winners';
import { WINNERS_2014_ILCELER, WINNERS_2014_PROVINCES } from '../data/local2014Winners';
import { WINNERS_2009_ILCELER, WINNERS_2009_PROVINCES } from '../data/local2009Winners';
import {
  buildDefaultPresidentialR2Dynamics,
  buildDefaultTransferMatrix,
  deriveCandidateSharesFromParties,
} from '../data/presidentialDefaults';
import { computePresidentialProjection } from '../engine/presidential';
import { runMultiLayerProjection } from '../engine/swing';
import type { ActiveEditorScope } from '../store/storeTypes';
import type {
  ArchiveElectionId,
  BaselineDataset,
  ComputedElectionProjection,
  ComputedPresidentialProjection,
  ElectionMode,
} from '../types/election';
import { prepareArchiveRaw } from './archiveCompare';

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
