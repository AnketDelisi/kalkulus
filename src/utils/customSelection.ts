import { OFFICIAL_2023_PROVINCE_SEATS } from '../data/official2023Seats';
import type { CustomSelection } from '../store/storeTypes';
import type {
  ComputedElectionProjection,
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  Language,
  PartyConfig,
  PresidentialCandidateConfig,
} from '../types/election';

export function hasCustomSelection(sel?: CustomSelection | null): boolean {
  if (!sel) return false;
  return (
    sel.provinceIds.length > 0 ||
    (sel.districtIds?.length ?? 0) > 0 ||
    sel.ilceIds.length > 0
  );
}

export function getEffectiveSelectionIds(
  sel: CustomSelection,
  ilceResults: Record<string, { ilId?: string; districtId?: string }>,
  districtResults?: Record<string, { ilId: string }>
): { provinceIds: string[]; districtIds: string[]; ilceIds: string[] } {
  const provinceIds = Array.from(new Set(sel.provinceIds));
  const provSet = new Set(provinceIds);

  const districtIds = Array.from(new Set(sel.districtIds || [])).filter((dId) => {
    const parentIlId = districtResults?.[dId]?.ilId;
    if (parentIlId) return !provSet.has(parentIlId);
    if (provSet.has(dId)) return false;
    return !Array.from(provSet).some((pid) => dId.startsWith(`${pid}-`));
  });
  const distSet = new Set(districtIds);

  const ilceIds = Array.from(new Set(sel.ilceIds)).filter((id) => {
    const info = ilceResults[id];
    const parentIlId = info?.ilId;
    const parentDistId = info?.districtId;
    if (parentIlId && provSet.has(parentIlId)) return false;
    if (parentDistId && distSet.has(parentDistId)) return false;
    return !Array.from(provSet).some((pid) => id.startsWith(`${pid}-`));
  });

  return { provinceIds, districtIds, ilceIds };
}

export function formatCustomSelectionLabel(
  sel: CustomSelection,
  provinceNames: Record<string, string>,
  ilceNames: Record<string, string>,
  lang: Language,
  districtNames?: Record<string, string>
): string {
  const labels: string[] = [];
  for (const id of sel.provinceIds) {
    labels.push(provinceNames[id] || id);
  }
  for (const id of sel.districtIds || []) {
    labels.push(districtNames?.[id] || id);
  }
  for (const id of sel.ilceIds) {
    labels.push(ilceNames[id] || id);
  }
  if (labels.length === 0) return '';
  if (labels.length <= 3) return labels.join(' + ');
  const rest = labels.length - 2;
  const distCount = sel.districtIds?.length ?? 0;
  const suffix =
    sel.ilceIds.length === 0 && distCount === 0
      ? lang === 'tr'
        ? `${rest} il`
        : `${rest} prov.`
      : sel.provinceIds.length === 0 && distCount === 0
      ? lang === 'tr'
        ? `${rest} ilçe`
        : `${rest} dist.`
      : lang === 'tr'
      ? `${rest} birim`
      : `${rest} units`;
  return `${labels[0]}, ${labels[1]} + ${suffix}`;
}

/**
 * Formats a human-friendly title for a custom selection, recognizing exact matches
 * to Turkey's 7 official geographical regions (or pairs of regions) when only whole
 * provinces are selected.
 */
export function formatSelectionRegionTitle(params: {
  sel: CustomSelection;
  provinceNames: Record<string, string>;
  ilceNames: Record<string, string>;
  lang: Language;
  districtNames?: Record<string, string>;
  provincesByRegion?: Record<string, string[]>;
}): string {
  const { sel, provinceNames, ilceNames, lang, districtNames, provincesByRegion } = params;
  if (!hasCustomSelection(sel)) return '';

  if (
    provincesByRegion &&
    (sel.districtIds?.length ?? 0) === 0 &&
    sel.ilceIds.length === 0 &&
    sel.provinceIds.length > 0
  ) {
    const selSet = new Set(sel.provinceIds);
    const regionEntries = Object.entries(provincesByRegion).filter(
      ([, ids]) => ids.length > 0
    );

    // Exact match to a single region
    for (const [region, ids] of regionEntries) {
      if (ids.length === selSet.size && ids.every((id) => selSet.has(id))) {
        return lang === 'tr' ? `${region} Bölgesi` : `${region} Region`;
      }
    }

    // Exact disjoint union of 2 regions
    const matchedRegions: string[] = [];
    let matchedCount = 0;
    let allExact = true;
    for (const [region, ids] of regionEntries) {
      const hitCount = ids.filter((id) => selSet.has(id)).length;
      if (hitCount === ids.length) {
        matchedRegions.push(region);
        matchedCount += hitCount;
      } else if (hitCount > 0) {
        allExact = false;
        break;
      }
    }
    if (allExact && matchedRegions.length === 2 && matchedCount === selSet.size) {
      return matchedRegions.join(' + ');
    }
  }

  return formatCustomSelectionLabel(sel, provinceNames, ilceNames, lang, districtNames);
}

export interface ParliamentarySelectionSummary {
  label: string;
  provinceIds: string[];
  districtIds: string[];
  ilceIds: string[];
  provinceCount: number;
  districtCount: number;
  ilceCount: number;
  registeredVoters: number;
  totalValidVotes: number;
  turnout: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
  basePartyShares: Record<string, number>;
  hasExactSeats: boolean;
  seatsPartial: boolean;
  partySeats: Record<string, number>;
  baseSeats: Record<string, number>;
  totalSeats: number;
  leadingPartyId: string;
  runnerUpPartyId: string;
}

export function computeParliamentarySelectionSummary(params: {
  selection: CustomSelection;
  projection: ComputedElectionProjection;
  baselineProjection: ComputedElectionProjection;
  parties: PartyConfig[];
  activeArchiveId?: string | null;
  lang: Language;
}): ParliamentarySelectionSummary {
  const { selection, projection, baselineProjection, parties, activeArchiveId, lang } = params;
  const { provinceIds, districtIds, ilceIds } = getEffectiveSelectionIds(
    selection,
    projection.ilceResults,
    projection.districtResults
  );

  const provinceNames: Record<string, string> = {};
  for (const [id, p] of Object.entries(projection.provinceResults)) {
    provinceNames[id] = p.name;
  }
  const districtNames: Record<string, string> = {};
  for (const [id, d] of Object.entries(projection.districtResults)) {
    districtNames[id] = d.name;
  }
  const ilceNames: Record<string, string> = {};
  for (const [id, i] of Object.entries(projection.ilceResults)) {
    ilceNames[id] = i.name;
  }

  let registeredVoters = 0;
  let totalValidVotes = 0;
  let turnoutWeightedSum = 0;
  const partyVotes: Record<string, number> = {};
  const partySeats: Record<string, number> = {};
  const baseSeats: Record<string, number> = {};
  let totalSeats = 0;

  let baseValidVotes = 0;
  const basePartyVotes: Record<string, number> = {};

  for (const p of parties) {
    partyVotes[p.id] = 0;
    basePartyVotes[p.id] = 0;
    partySeats[p.id] = 0;
    baseSeats[p.id] = 0;
  }

  const hasExactSeats = provinceIds.length > 0 || districtIds.length > 0;
  const seatsPartial = hasExactSeats && ilceIds.length > 0;

  for (const ilId of provinceIds) {
    const pRes = projection.provinceResults[ilId];
    if (!pRes) continue;
    registeredVoters += pRes.registeredVoters;
    totalValidVotes += pRes.totalValidVotes;
    turnoutWeightedSum += pRes.turnout * pRes.registeredVoters;
    for (const [pid, v] of Object.entries(pRes.partyVotes)) {
      partyVotes[pid] = (partyVotes[pid] || 0) + v;
    }
    totalSeats += pRes.mpCount;
    for (const [pid, s] of Object.entries(pRes.partySeats)) {
      partySeats[pid] = (partySeats[pid] || 0) + s;
    }
    const refSeats = activeArchiveId
      ? baselineProjection.provinceResults[ilId]?.partySeats ?? {}
      : OFFICIAL_2023_PROVINCE_SEATS[ilId] ??
        baselineProjection.provinceResults[ilId]?.partySeats ??
        {};
    for (const [pid, s] of Object.entries(refSeats)) {
      baseSeats[pid] = (baseSeats[pid] || 0) + s;
    }

    const basePRes = baselineProjection.provinceResults[ilId];
    if (basePRes) {
      baseValidVotes += basePRes.totalValidVotes;
      for (const [pid, v] of Object.entries(basePRes.partyVotes)) {
        basePartyVotes[pid] = (basePartyVotes[pid] || 0) + v;
      }
    }
  }

  for (const dId of districtIds) {
    const dRes = projection.districtResults[dId];
    if (!dRes) continue;
    registeredVoters += dRes.registeredVoters;
    totalValidVotes += dRes.totalValidVotes;
    turnoutWeightedSum += dRes.turnout * dRes.registeredVoters;
    for (const [pid, v] of Object.entries(dRes.totalPartyVotes)) {
      partyVotes[pid] = (partyVotes[pid] || 0) + v;
    }
    totalSeats += dRes.mpCount;
    for (const [pid, s] of Object.entries(dRes.partySeats)) {
      partySeats[pid] = (partySeats[pid] || 0) + s;
    }
    const refSeats: Record<string, number> =
      baselineProjection.districtResults[dId]?.partySeats ?? {};
    for (const [pid, s] of Object.entries(refSeats)) {
      baseSeats[pid] = (baseSeats[pid] || 0) + s;
    }

    const baseDRes = baselineProjection.districtResults[dId];
    if (baseDRes) {
      baseValidVotes += baseDRes.totalValidVotes;
      for (const [pid, v] of Object.entries(baseDRes.totalPartyVotes)) {
        basePartyVotes[pid] = (basePartyVotes[pid] || 0) + v;
      }
    }
  }

  for (const ilceId of ilceIds) {
    const iRes = projection.ilceResults[ilceId];
    if (!iRes) continue;
    registeredVoters += iRes.registeredVoters;
    totalValidVotes += iRes.validVotes;
    turnoutWeightedSum += iRes.turnout * iRes.registeredVoters;
    for (const [pid, v] of Object.entries(iRes.partyVotes)) {
      partyVotes[pid] = (partyVotes[pid] || 0) + v;
    }

    const baseIRes = baselineProjection.ilceResults[ilceId];
    if (baseIRes) {
      baseValidVotes += baseIRes.validVotes;
      for (const [pid, v] of Object.entries(baseIRes.partyVotes)) {
        basePartyVotes[pid] = (basePartyVotes[pid] || 0) + v;
      }
    }
  }

  const partyShares: Record<string, number> = {};
  const basePartyShares: Record<string, number> = {};
  for (const pid of Object.keys({ ...partyVotes, ...basePartyVotes })) {
    partyShares[pid] = totalValidVotes > 0 ? ((partyVotes[pid] || 0) / totalValidVotes) * 100 : 0;
    basePartyShares[pid] =
      baseValidVotes > 0 ? ((basePartyVotes[pid] || 0) / baseValidVotes) * 100 : 0;
  }

  const ranked = Object.entries(partyShares).sort((a, b) => b[1] - a[1]);
  const turnout = registeredVoters > 0 ? turnoutWeightedSum / registeredVoters : 0;

  return {
    label: formatCustomSelectionLabel(
      { provinceIds, districtIds, ilceIds },
      provinceNames,
      ilceNames,
      lang,
      districtNames
    ),
    provinceIds,
    districtIds,
    ilceIds,
    provinceCount: provinceIds.length,
    districtCount: districtIds.length,
    ilceCount: ilceIds.length,
    registeredVoters,
    totalValidVotes,
    turnout,
    partyVotes,
    partyShares,
    basePartyShares,
    hasExactSeats,
    seatsPartial,
    partySeats,
    baseSeats,
    totalSeats,
    leadingPartyId: ranked[0]?.[0] || '',
    runnerUpPartyId: ranked[1]?.[0] || '',
  };
}

export interface PresidentialRoundSelectionStats {
  registeredVoters: number;
  validVotes: number;
  turnout: number;
  candidateVotes: Record<string, number>;
  candidateShares: Record<string, number>;
  baseCandidateShares: Record<string, number>;
  provincesWon: Record<string, number>;
  ilcelerWon: Record<string, number>;
  winnerId: string;
  runnerUpId: string;
  marginVotes: number;
  marginPct: number;
}

export interface PresidentialSelectionSummary {
  label: string;
  provinceIds: string[];
  districtIds: string[];
  ilceIds: string[];
  provinceCount: number;
  districtCount: number;
  ilceCount: number;
  round1: PresidentialRoundSelectionStats;
  round2: PresidentialRoundSelectionStats;
}

function expandDistrictsToIlceIds(
  districtIds: string[],
  parlIlceResults?: Record<string, { id: string; districtId: string }>
): string[] {
  if (districtIds.length === 0 || !parlIlceResults) return [];
  const dSet = new Set(districtIds);
  const out: string[] = [];
  for (const i of Object.values(parlIlceResults)) {
    if (dSet.has(i.districtId)) out.push(i.id);
  }
  return out;
}

function aggregatePresRound(
  provinceIds: string[],
  expandedIlceIds: string[],
  roundData: ComputedPresidentialProjection['round1'],
  baseRoundData: ComputedPresidentialProjection['round1'] | null | undefined,
  candidates: PresidentialCandidateConfig[]
): PresidentialRoundSelectionStats {
  const provSet = new Set(provinceIds);
  let registeredVoters = 0;
  let validVotes = 0;
  let turnoutWeightedSum = 0;
  let baseValidVotes = 0;
  const candidateVotes: Record<string, number> = {};
  const baseCandidateVotes: Record<string, number> = {};
  const provincesWon: Record<string, number> = {};
  const ilcelerWon: Record<string, number> = {};

  for (const c of candidates) {
    candidateVotes[c.id] = 0;
    baseCandidateVotes[c.id] = 0;
    provincesWon[c.id] = 0;
    ilcelerWon[c.id] = 0;
  }

  for (const ilId of provinceIds) {
    const u = roundData.provinceResults[ilId];
    if (!u) continue;
    registeredVoters += u.registeredVoters;
    validVotes += u.validVotes;
    turnoutWeightedSum += u.turnout * u.registeredVoters;
    for (const [cid, v] of Object.entries(u.candidateVotes)) {
      candidateVotes[cid] = (candidateVotes[cid] || 0) + v;
    }
    if (u.leadingCandidateId) {
      provincesWon[u.leadingCandidateId] = (provincesWon[u.leadingCandidateId] || 0) + 1;
    }
    const bu = baseRoundData?.provinceResults[ilId];
    if (bu) {
      baseValidVotes += bu.validVotes;
      for (const [cid, v] of Object.entries(bu.candidateVotes)) {
        baseCandidateVotes[cid] = (baseCandidateVotes[cid] || 0) + v;
      }
    }
  }

  for (const ilceId of expandedIlceIds) {
    const u = roundData.ilceResults[ilceId];
    if (!u) continue;
    registeredVoters += u.registeredVoters;
    validVotes += u.validVotes;
    turnoutWeightedSum += u.turnout * u.registeredVoters;
    for (const [cid, v] of Object.entries(u.candidateVotes)) {
      candidateVotes[cid] = (candidateVotes[cid] || 0) + v;
    }
    if (u.leadingCandidateId) {
      ilcelerWon[u.leadingCandidateId] = (ilcelerWon[u.leadingCandidateId] || 0) + 1;
    }
    const bu = baseRoundData?.ilceResults[ilceId];
    if (bu) {
      baseValidVotes += bu.validVotes;
      for (const [cid, v] of Object.entries(bu.candidateVotes)) {
        baseCandidateVotes[cid] = (baseCandidateVotes[cid] || 0) + v;
      }
    }
  }

  if (provSet.size > 0) {
    for (const u of Object.values(roundData.ilceResults)) {
      if (u.ilId && provSet.has(u.ilId) && u.leadingCandidateId) {
        ilcelerWon[u.leadingCandidateId] = (ilcelerWon[u.leadingCandidateId] || 0) + 1;
      }
    }
  }

  const candidateShares: Record<string, number> = {};
  const baseCandidateShares: Record<string, number> = {};
  for (const cid of Object.keys({ ...candidateVotes, ...baseCandidateVotes })) {
    candidateShares[cid] = validVotes > 0 ? ((candidateVotes[cid] || 0) / validVotes) * 100 : 0;
    baseCandidateShares[cid] =
      baseValidVotes > 0 ? ((baseCandidateVotes[cid] || 0) / baseValidVotes) * 100 : 0;
  }

  const ranked = Object.entries(candidateShares).sort((a, b) => b[1] - a[1]);
  const winnerId = ranked[0]?.[0] || '';
  const runnerUpId = ranked[1]?.[0] || '';
  const marginPct = (ranked[0]?.[1] ?? 0) - (ranked[1]?.[1] ?? 0);
  const marginVotes = (candidateVotes[winnerId] || 0) - (candidateVotes[runnerUpId] || 0);

  return {
    registeredVoters,
    validVotes,
    turnout: registeredVoters > 0 ? turnoutWeightedSum / registeredVoters : 0,
    candidateVotes,
    candidateShares,
    baseCandidateShares,
    provincesWon,
    ilcelerWon,
    winnerId,
    runnerUpId,
    marginVotes,
    marginPct,
  };
}

export function computePresidentialSelectionSummary(params: {
  selection: CustomSelection;
  presidentialProjection: ComputedPresidentialProjection;
  presBaselineProjection?: ComputedPresidentialProjection | null;
  candidates: PresidentialCandidateConfig[];
  parlIlceResults?: Record<string, { id: string; ilId: string; districtId: string }>;
  parlDistrictResults?: Record<string, { ilId: string; name: string }>;
  lang: Language;
}): PresidentialSelectionSummary {
  const {
    selection,
    presidentialProjection,
    presBaselineProjection,
    candidates,
    parlIlceResults,
    parlDistrictResults,
    lang,
  } = params;

  const ilceLookup: Record<string, { ilId?: string; districtId?: string }> = {};
  for (const [id, u] of Object.entries(presidentialProjection.round1.ilceResults)) {
    ilceLookup[id] = {
      ilId: u.ilId || parlIlceResults?.[id]?.ilId || id.split('-')[0],
      districtId: parlIlceResults?.[id]?.districtId,
    };
  }
  const { provinceIds, districtIds, ilceIds } = getEffectiveSelectionIds(
    selection,
    ilceLookup,
    parlDistrictResults
  );
  const expandedIlceIds = Array.from(
    new Set([...ilceIds, ...expandDistrictsToIlceIds(districtIds, parlIlceResults)])
  );

  const provinceNames: Record<string, string> = {};
  for (const [id, u] of Object.entries(presidentialProjection.round1.provinceResults)) {
    provinceNames[id] = u.name;
  }
  const districtNames: Record<string, string> = {};
  if (parlDistrictResults) {
    for (const [id, d] of Object.entries(parlDistrictResults)) {
      districtNames[id] = d.name;
    }
  }
  const ilceNames: Record<string, string> = {};
  for (const [id, u] of Object.entries(presidentialProjection.round1.ilceResults)) {
    ilceNames[id] = u.name;
  }

  return {
    label: formatCustomSelectionLabel(
      { provinceIds, districtIds, ilceIds },
      provinceNames,
      ilceNames,
      lang,
      districtNames
    ),
    provinceIds,
    districtIds,
    ilceIds,
    provinceCount: provinceIds.length,
    districtCount: districtIds.length,
    ilceCount: ilceIds.length,
    round1: aggregatePresRound(
      provinceIds,
      expandedIlceIds,
      presidentialProjection.round1,
      presBaselineProjection?.round1,
      candidates
    ),
    round2: aggregatePresRound(
      provinceIds,
      expandedIlceIds,
      presidentialProjection.round2,
      presBaselineProjection?.round2,
      candidates
    ),
  };
}

export interface LocalSelectionSummary {
  label: string;
  provinceIds: string[];
  districtIds: string[];
  ilceIds: string[];
  provinceCount: number;
  districtCount: number;
  ilceCount: number;
  registeredVoters: number;
  validVotes: number;
  turnout: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
  provincesWon: Record<string, number>;
  ilcelerWon: Record<string, number>;
  totalProvinceWins: number;
  totalIlceWins: number;
  winnerPartyId: string;
  runnerUpPartyId: string;
}

export function computeLocalSelectionSummary(params: {
  selection: CustomSelection;
  localProjection: ComputedLocalProjection;
  parties: PartyConfig[];
  parlIlceResults?: Record<string, { id: string; ilId: string; districtId: string }>;
  parlDistrictResults?: Record<string, { ilId: string; name: string }>;
  lang: Language;
}): LocalSelectionSummary {
  const { selection, localProjection, parties, parlIlceResults, parlDistrictResults, lang } = params;

  const ilceLookup: Record<string, { ilId?: string; districtId?: string }> = {};
  for (const [id, i] of Object.entries(localProjection.ilceResults)) {
    ilceLookup[id] = {
      ilId: i.ilId,
      districtId: parlIlceResults?.[id]?.districtId,
    };
  }
  const { provinceIds, districtIds, ilceIds } = getEffectiveSelectionIds(
    selection,
    ilceLookup,
    parlDistrictResults
  );
  const expandedIlceIds = Array.from(
    new Set([...ilceIds, ...expandDistrictsToIlceIds(districtIds, parlIlceResults)])
  );
  const provSet = new Set(provinceIds);

  const provinceNames: Record<string, string> = {};
  for (const [id, p] of Object.entries(localProjection.provinceResults)) {
    provinceNames[id] = p.name;
  }
  const districtNames: Record<string, string> = {};
  if (parlDistrictResults) {
    for (const [id, d] of Object.entries(parlDistrictResults)) {
      districtNames[id] = d.name;
    }
  }
  const ilceNames: Record<string, string> = {};
  for (const [id, i] of Object.entries(localProjection.ilceResults)) {
    ilceNames[id] = i.name;
  }

  let registeredVoters = 0;
  let validVotes = 0;
  let turnoutWeightedSum = 0;
  const partyVotes: Record<string, number> = {};
  const provincesWon: Record<string, number> = {};
  const ilcelerWon: Record<string, number> = {};
  let totalProvinceWins = 0;
  let totalIlceWins = 0;

  for (const p of parties) {
    partyVotes[p.id] = 0;
    provincesWon[p.id] = 0;
    ilcelerWon[p.id] = 0;
  }

  for (const ilId of provinceIds) {
    const pRes = localProjection.provinceResults[ilId];
    if (!pRes) continue;
    registeredVoters += pRes.registeredVoters;
    validVotes += pRes.validVotes;
    turnoutWeightedSum += pRes.turnout * pRes.registeredVoters;
    for (const [pid, v] of Object.entries(pRes.partyVotes)) {
      partyVotes[pid] = (partyVotes[pid] || 0) + v;
    }
    if (pRes.winnerPartyId) {
      provincesWon[pRes.winnerPartyId] = (provincesWon[pRes.winnerPartyId] || 0) + 1;
      totalProvinceWins++;
    }
  }

  for (const ilceId of expandedIlceIds) {
    const iRes = localProjection.ilceResults[ilceId];
    if (!iRes) continue;
    registeredVoters += iRes.registeredVoters;
    validVotes += iRes.validVotes;
    turnoutWeightedSum += iRes.turnout * iRes.registeredVoters;
    for (const [pid, v] of Object.entries(iRes.partyVotes)) {
      partyVotes[pid] = (partyVotes[pid] || 0) + v;
    }
    if (iRes.winnerPartyId) {
      ilcelerWon[iRes.winnerPartyId] = (ilcelerWon[iRes.winnerPartyId] || 0) + 1;
      totalIlceWins++;
    }
  }

  if (provSet.size > 0) {
    for (const iRes of Object.values(localProjection.ilceResults)) {
      if (provSet.has(iRes.ilId) && iRes.winnerPartyId) {
        ilcelerWon[iRes.winnerPartyId] = (ilcelerWon[iRes.winnerPartyId] || 0) + 1;
        totalIlceWins++;
      }
    }
  }

  const partyShares: Record<string, number> = {};
  for (const [pid, v] of Object.entries(partyVotes)) {
    partyShares[pid] = validVotes > 0 ? (v / validVotes) * 100 : 0;
  }
  const ranked = Object.entries(partyShares).sort((a, b) => b[1] - a[1]);

  return {
    label: formatCustomSelectionLabel(
      { provinceIds, districtIds, ilceIds },
      provinceNames,
      ilceNames,
      lang,
      districtNames
    ),
    provinceIds,
    districtIds,
    ilceIds,
    provinceCount: provinceIds.length,
    districtCount: districtIds.length,
    ilceCount: ilceIds.length,
    registeredVoters,
    validVotes,
    turnout: registeredVoters > 0 ? turnoutWeightedSum / registeredVoters : 0,
    partyVotes,
    partyShares,
    provincesWon,
    ilcelerWon,
    totalProvinceWins,
    totalIlceWins,
    winnerPartyId: ranked[0]?.[0] || '',
    runnerUpPartyId: ranked[1]?.[0] || '',
  };
}
