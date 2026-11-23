import {
  allocateDistrictSeatsDHondt,
  DistrictDHondtOutput,
  DistrictVoteBundle,
  runNationalSystemAllocation,
} from '../engine/dhondt';
import { ProjectionEngineInput, runMultiLayerProjection } from '../engine/swing';
import { ComputedDistrictResult, ComputedElectionProjection } from '../types/election';
import {
  isKktcTekBolgeBaseline,
  KKTC_2022_KARMA_RESIDUAL,
  KktcBaselineId,
} from './kktcData';

export interface KktcProjectionInput extends ProjectionEngineInput {
  baselineId: KktcBaselineId;
}

/**
 * Computes KKTC Cumhuriyet Meclisi (50 MPs across 6 electoral districts).
 * Under true Tek Seçim Bölgesi (`kktc_2026_tek_bolge` and `kktc_2022_tek_bolge`),
 * ballots from all 6 districts form a single island-wide pool driving D'Hondt allocation
 * and island-scale `votesToFlipLastSeat` across every district.
 */
export function runKktcProjection(input: KktcProjectionInput): ComputedElectionProjection {
  const base = runMultiLayerProjection(input);
  if (!isKktcTekBolgeBaseline(input.baselineId)) {
    return base;
  }

  const islandValidVotes = base.totalValidVotes;
  if (islandValidVotes <= 0) {
    return base;
  }

  const hasEnabledJointLists = input.jointListRules.some(
    (r) =>
      r.enabled &&
      r.sourcePartyId &&
      r.targetPartyId &&
      r.sourcePartyId !== r.targetPartyId
  );

  // Avoid double-transferring joint-list votes: get pre-transfer national totals when rules are active
  const rawIslandPartyVotes = hasEnabledJointLists
    ? runMultiLayerProjection({ ...input, jointListRules: [] }).nationalPartyVotes
    : base.nationalPartyVotes;

  const is2022WithKarmaSkew = input.baselineId === 'kktc_2022_tek_bolge';
  const pooledVotesByDistrict: Record<string, Record<string, number>> = {};

  for (const distConfig of input.baseline.districts) {
    const pooled: Record<string, number> = {};
    if (is2022WithKarmaSkew) {
      const residuals = KKTC_2022_KARMA_RESIDUAL[distConfig.id] || {};
      const weighted: Record<string, number> = {};
      let wSum = 0;
      for (const p of input.parties) {
        const w = (rawIslandPartyVotes[p.id] || 0) * (residuals[p.id] ?? 1);
        weighted[p.id] = w;
        wSum += w;
      }
      for (const p of input.parties) {
        pooled[p.id] =
          wSum > 0
            ? Math.round((weighted[p.id] / wSum) * islandValidVotes)
            : Math.round(rawIslandPartyVotes[p.id] || 0);
      }
    } else {
      for (const p of input.parties) {
        pooled[p.id] = Math.round(rawIslandPartyVotes[p.id] || 0);
      }
    }
    pooledVotesByDistrict[distConfig.id] = pooled;
  }

  const eligiblePartyIds = new Set(
    input.parties
      .filter((p) => !p.isOther && !p.isHidden && base.partyPassedThreshold[p.id])
      .map((p) => p.id)
  );

  const isNationalPoolMode =
    input.dhondtMode === 'hare_milli_bakiye' ||
    input.dhondtMode === 'national_pr' ||
    input.dhondtMode === 'majority_bonus';

  const nationalAlloc = isNationalPoolMode
    ? (() => {
        const bundles: DistrictVoteBundle[] = input.baseline.districts.map((dc) => ({
          districtId: dc.id,
          mpCount: input.districtOverrides[dc.id]?.mpCount ?? dc.mpCount,
          partyVotes: pooledVotesByDistrict[dc.id],
          independentSplitWeights: dc.independentSplitWeights,
        }));
        const bundleValidSum = bundles.reduce(
          (acc, b) =>
            acc +
            Object.values(b.partyVotes).reduce((s, v) => s + (v || 0), 0),
          0
        );
        return runNationalSystemAllocation({
          bundles,
          eligiblePartyIds,
          parties: input.parties,
          dhondtMode: input.dhondtMode as
            | 'hare_milli_bakiye'
            | 'national_pr'
            | 'majority_bonus',
          jointListRules: input.jointListRules,
          totalValidVotes: bundleValidSum,
          majorityBonus: input.majorityBonus,
        });
      })()
    : null;

  const nextDistrictResults: Record<string, ComputedDistrictResult> = {
    ...base.districtResults,
  };
  const nextPartyTotalSeats: Record<string, number> = {};
  const nextAllianceTotalSeats: Record<string, number> = {};
  for (const p of input.parties) {
    nextPartyTotalSeats[p.id] = 0;
    if (p.allianceId) nextAllianceTotalSeats[p.allianceId] = 0;
  }

  let nextTotalSeatsAllocated = 0;

  for (const dc of input.baseline.districts) {
    const baseDist = base.districtResults[dc.id];
    if (!baseDist) continue;
    const mpCount = input.districtOverrides[dc.id]?.mpCount ?? dc.mpCount;

    const dhondtOut: DistrictDHondtOutput = nationalAlloc
      ? nationalAlloc.districtOutputs[dc.id]
      : allocateDistrictSeatsDHondt({
          districtId: dc.id,
          mpCount,
          partyVotes: pooledVotesByDistrict[dc.id],
          eligiblePartyIds,
          parties: input.parties,
          dhondtMode: input.dhondtMode,
          jointListRules: input.jointListRules,
          independentSplitWeights: dc.independentSplitWeights,
          kontenjanSeats: dc.kontenjanSeats,
          constituencyThresholdPct: dc.constituencyThresholdPct,
          subCircles: dc.subCircles,
        });

    for (const p of input.parties) {
      const won = dhondtOut.partySeats[p.id] || 0;
      nextPartyTotalSeats[p.id] = (nextPartyTotalSeats[p.id] || 0) + won;
      nextTotalSeatsAllocated += won;
      if (p.allianceId) {
        nextAllianceTotalSeats[p.allianceId] =
          (nextAllianceTotalSeats[p.allianceId] || 0) + won;
      }
    }

    const pctToFlipLastSeat =
      islandValidVotes > 0
        ? (dhondtOut.votesToFlipLastSeat / islandValidVotes) * 100
        : 0;

    nextDistrictResults[dc.id] = {
      ...baseDist,
      mpCount,
      partySeats: dhondtOut.partySeats,
      effectivePartyVotes: dhondtOut.effectivePartyVotes,
      lastSeatWinnerPartyId: dhondtOut.lastSeatWinnerPartyId,
      lastSeatQuotient: dhondtOut.lastSeatQuotient,
      closestChallengerPartyId: dhondtOut.closestChallengerPartyId,
      closestChallengerQuotient: dhondtOut.closestChallengerQuotient,
      votesToFlipLastSeat: dhondtOut.votesToFlipLastSeat,
      pctToFlipLastSeat,
    };
  }

  const nextProvinceResults = { ...base.provinceResults };
  for (const prov of input.baseline.provinces) {
    const baseProv = base.provinceResults[prov.id];
    if (!baseProv) continue;
    const pPartySeats: Record<string, number> = {};
    for (const p of input.parties) pPartySeats[p.id] = 0;
    let pMpCount = 0;
    for (const dId of prov.districtIds) {
      const dRes = nextDistrictResults[dId];
      if (!dRes) continue;
      pMpCount += dRes.mpCount;
      for (const p of input.parties) {
        pPartySeats[p.id] = (pPartySeats[p.id] || 0) + (dRes.partySeats[p.id] || 0);
      }
    }
    nextProvinceResults[prov.id] = {
      ...baseProv,
      mpCount: pMpCount,
      partySeats: pPartySeats,
    };
  }

  const closestDistrictRaces = Object.values(nextDistrictResults)
    .filter((d) => d.votesToFlipLastSeat > 0 && d.closestChallengerPartyId !== '')
    .sort((a, b) => a.votesToFlipLastSeat - b.votesToFlipLastSeat);

  const out: ComputedElectionProjection = {
    ...base,
    partyTotalSeats: nextPartyTotalSeats,
    allianceTotalSeats: nextAllianceTotalSeats,
    totalSeatsAllocated: nextTotalSeatsAllocated,
    districtResults: nextDistrictResults,
    provinceResults: nextProvinceResults,
    closestDistrictRaces,
  };

  delete out.majorityBonusAwarded;
  delete out.milliBakiyeSeats;
  if (nationalAlloc?.majorityBonusAwarded) {
    out.majorityBonusAwarded = nationalAlloc.majorityBonusAwarded;
  }
  if (nationalAlloc?.milliBakiyeSeats) {
    out.milliBakiyeSeats = nationalAlloc.milliBakiyeSeats;
  }

  return out;
}
