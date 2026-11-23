import {
  DHondtMode,
  HistoricalSubCircleConfig,
  JointListRule,
  MajorityBonusConfig,
  PartyConfig,
} from '../types/election';

export interface DistrictDHondtInput {
  districtId: string;
  mpCount: number;
  partyVotes: Record<string, number>; // Raw valid votes in district (Domestic + Abroad)
  eligiblePartyIds: Set<string>; // Parties that passed the national threshold (either solo or via alliance)
  parties: PartyConfig[];
  dhondtMode: DHondtMode;
  jointListRules: JointListRule[];
  independentSplitWeights?: Record<string, number[]>;
  kontenjanSeats?: number;
  constituencyThresholdPct?: number;
  subCircles?: HistoricalSubCircleConfig[];
}

export interface DistrictDHondtOutput {
  partySeats: Record<string, number>;
  effectivePartyVotes: Record<string, number>;
  lastSeatWinnerPartyId: string;
  lastSeatQuotient: number;
  closestChallengerPartyId: string;
  closestChallengerQuotient: number;
  votesToFlipLastSeat: number;
}

export interface DistrictVoteBundle {
  districtId: string;
  mpCount: number;
  partyVotes: Record<string, number>;
  independentSplitWeights?: Record<string, number[]>;
}

export interface NationalSystemAllocationResult {
  districtOutputs: Record<string, DistrictDHondtOutput>;
  majorityBonusAwarded?: { partyId: string; seats: number };
  milliBakiyeSeats?: Record<string, number>;
}

function isCompetingParty(party: PartyConfig): boolean {
  return !party.isOther && !party.isHidden;
}

/**
 * Evaluates which parties and alliances pass the national threshold (Baraj).
 */
export function evaluateNationalThreshold(
  nationalPartyVotes: Record<string, number>,
  totalValidVotes: number,
  parties: PartyConfig[],
  thresholdPct: number
): {
  allianceVotes: Record<string, number>;
  allianceShares: Record<string, number>;
  alliancePassed: Record<string, boolean>;
  partyPassed: Record<string, boolean>;
  eligiblePartyIds: Set<string>;
} {
  const allianceVotes: Record<string, number> = {};
  const allianceShares: Record<string, number> = {};
  const alliancePassed: Record<string, boolean> = {};
  const partyPassed: Record<string, boolean> = {};
  const eligiblePartyIds = new Set<string>();

  if (totalValidVotes <= 0) {
    return { allianceVotes, allianceShares, alliancePassed, partyPassed, eligiblePartyIds };
  }

  for (const party of parties) {
    if (!isCompetingParty(party)) continue;
    const votes = nationalPartyVotes[party.id] || 0;
    if (party.allianceId) {
      allianceVotes[party.allianceId] = (allianceVotes[party.allianceId] || 0) + votes;
    }
  }

  for (const [allianceId, votes] of Object.entries(allianceVotes)) {
    const share = (votes / totalValidVotes) * 100;
    allianceShares[allianceId] = share;
    alliancePassed[allianceId] = share >= thresholdPct - 1e-9;
  }

  for (const party of parties) {
    if (!isCompetingParty(party)) {
      partyPassed[party.id] = false;
      continue;
    }
    const votes = nationalPartyVotes[party.id] || 0;
    const share = (votes / totalValidVotes) * 100;
    const passedViaAlliance = party.allianceId ? Boolean(alliancePassed[party.allianceId]) : false;
    const passedSolo = Boolean(party.thresholdExempt) || share >= thresholdPct - 1e-9;
    const passed = passedViaAlliance || passedSolo;

    partyPassed[party.id] = passed;
    if (passed) {
      eligiblePartyIds.add(party.id);
    }
  }

  return {
    allianceVotes,
    allianceShares,
    alliancePassed,
    partyPassed,
    eligiblePartyIds,
  };
}

export function applyDistrictJointLists(
  districtId: string,
  mpCount: number,
  partyVotes: Record<string, number>,
  jointListRules: JointListRule[]
): { effectivePartyVotes: Record<string, number>; activeJointRules: JointListRule[] } {
  const effectivePartyVotes: Record<string, number> = { ...partyVotes };
  const activeJointRules = jointListRules.filter((rule) => {
    if (!rule.enabled) return false;
    if (rule.sourcePartyId === rule.targetPartyId) return false;
    return (
      rule.districtIds.includes('ALL') ||
      rule.districtIds.includes(districtId) ||
      (rule.maxDistrictMpThreshold !== undefined &&
        rule.maxDistrictMpThreshold > 0 &&
        mpCount <= rule.maxDistrictMpThreshold)
    );
  });

  for (const rule of activeJointRules) {
    const srcVotes = effectivePartyVotes[rule.sourcePartyId] || 0;
    if (srcVotes > 0) {
      const transferred = Math.round(srcVotes * (rule.transferEfficiency / 100));
      effectivePartyVotes[rule.targetPartyId] =
        (effectivePartyVotes[rule.targetPartyId] || 0) + transferred;
      effectivePartyVotes[rule.sourcePartyId] = 0;
    }
  }

  return { effectivePartyVotes, activeJointRules };
}

function applyReservedSeatTransfers(
  partySeats: Record<string, number>,
  activeJointRules: JointListRule[],
  lastSeatWinnerPartyId: string
): string {
  for (const rule of activeJointRules) {
    if (rule.reservedSeatsPerDistrict > 0) {
      const hostSeats = partySeats[rule.targetPartyId] || 0;
      const transferredSeats = Math.min(hostSeats, rule.reservedSeatsPerDistrict);
      if (transferredSeats > 0) {
        partySeats[rule.targetPartyId] -= transferredSeats;
        partySeats[rule.sourcePartyId] = (partySeats[rule.sourcePartyId] || 0) + transferredSeats;
      }
    }
  }

  if (lastSeatWinnerPartyId && (partySeats[lastSeatWinnerPartyId] || 0) === 0) {
    const appliedRule = activeJointRules.find(
      (r) => r.targetPartyId === lastSeatWinnerPartyId && r.reservedSeatsPerDistrict > 0
    );
    if (appliedRule && (partySeats[appliedRule.sourcePartyId] || 0) > 0) {
      return appliedRule.sourcePartyId;
    }
  }
  return lastSeatWinnerPartyId;
}

function getDivisorForMode(
  mode: '2022_separate' | 'sainte_lague' | 'modified_sainte_lague',
  seatNumber: number
): number {
  if (mode === 'sainte_lague') return 2 * seatNumber - 1;
  if (mode === 'modified_sainte_lague') return seatNumber === 1 ? 1.4 : 2 * seatNumber - 1;
  return seatNumber;
}

function allocateDivisorDistrict(
  mpCount: number,
  effectivePartyVotes: Record<string, number>,
  eligiblePartyIds: Set<string>,
  parties: PartyConfig[],
  divisorMode: '2022_separate' | 'sainte_lague' | 'modified_sainte_lague',
  independentSplitWeights?: Record<string, number[]>
): Omit<DistrictDHondtOutput, 'effectivePartyVotes'> {
  const partySeats: Record<string, number> = {};
  for (const p of parties) partySeats[p.id] = 0;

  let lastSeatWinnerPartyId = '';
  let lastSeatQuotient = 0;
  let closestChallengerPartyId = '';
  let closestChallengerQuotient = 0;
  let votesToFlipLastSeat = 0;

  const competingParties = parties.filter(
    (p) => isCompetingParty(p) && eligiblePartyIds.has(p.id) && (effectivePartyVotes[p.id] || 0) > 0
  );
  if (competingParties.length === 0 || mpCount <= 0) {
    return {
      partySeats,
      lastSeatWinnerPartyId,
      lastSeatQuotient,
      closestChallengerPartyId,
      closestChallengerQuotient,
      votesToFlipLastSeat,
    };
  }

  const allQuotients: { partyId: string; divisor: number; quotient: number; votes: number }[] = [];
  for (const p of competingParties) {
    const v = effectivePartyVotes[p.id] || 0;
    const indWeights = independentSplitWeights?.[p.id];
    if (indWeights) {
      for (const w of indWeights) {
        if (w > 0) {
          allQuotients.push({
            partyId: p.id,
            divisor: 1,
            quotient: v * w,
            votes: Math.round(v * w),
          });
        }
      }
    } else {
      for (let k = 1; k <= mpCount + 1; k++) {
        const div = getDivisorForMode(divisorMode, k);
        allQuotients.push({
          partyId: p.id,
          divisor: div,
          quotient: v / div,
          votes: v,
        });
      }
    }
  }

  allQuotients.sort((a, b) => {
    if (Math.abs(b.quotient - a.quotient) > 1e-6) return b.quotient - a.quotient;
    if (b.votes !== a.votes) return b.votes - a.votes;
    return a.partyId.localeCompare(b.partyId);
  });

  const winningEntries = allQuotients.slice(0, mpCount);
  for (const entry of winningEntries) {
    partySeats[entry.partyId] = (partySeats[entry.partyId] || 0) + 1;
  }

  if (winningEntries.length > 0) {
    const lastWinner = winningEntries[winningEntries.length - 1];
    lastSeatWinnerPartyId = lastWinner.partyId;
    lastSeatQuotient = lastWinner.quotient;
    const lastWinnerVotes = lastWinner.votes;

    let minVotesToFlip = Infinity;
    let bestChallengerId = '';
    let bestChallengerQuotient = 0;

    const eligibleParties = parties.filter((p) => isCompetingParty(p) && eligiblePartyIds.has(p.id));
    for (const p of eligibleParties) {
      if (p.id === lastWinner.partyId) continue;
      const indWeights = independentSplitWeights?.[p.id];
      const v = effectivePartyVotes[p.id] || 0;
      let q: number;
      let diff: number;

      if (indWeights) {
        const nextIdx = partySeats[p.id] || 0;
        if (nextIdx >= indWeights.length) continue;
        const nextW = indWeights[nextIdx];
        if (!nextW || nextW <= 0) continue;
        q = v * nextW;
        diff = Math.max(1, Math.ceil((lastSeatQuotient - q) / nextW));
      } else {
        const nextSeatNum = (partySeats[p.id] || 0) + 1;
        const nextDiv = getDivisorForMode(divisorMode, nextSeatNum);
        q = v / nextDiv;
        const T = lastSeatQuotient * nextDiv;
        const K = Math.round(T);
        let neededVotes: number;
        if (Math.abs(T - K) < 1e-6) {
          let winsTie = false;
          if (K !== lastWinnerVotes) {
            winsTie = K > lastWinnerVotes;
          } else {
            winsTie = p.id.localeCompare(lastWinner.partyId) < 0;
          }
          neededVotes = winsTie ? K : K + 1;
        } else {
          neededVotes = Math.floor(T) + 1;
        }
        diff = Math.max(1, neededVotes - v);
      }

      if (diff < minVotesToFlip || (diff === minVotesToFlip && q > bestChallengerQuotient)) {
        minVotesToFlip = diff;
        bestChallengerId = p.id;
        bestChallengerQuotient = q;
      }
    }

    if (bestChallengerId) {
      closestChallengerPartyId = bestChallengerId;
      closestChallengerQuotient = bestChallengerQuotient;
      votesToFlipLastSeat = minVotesToFlip;
    }
  }

  return {
    partySeats,
    lastSeatWinnerPartyId,
    lastSeatQuotient,
    closestChallengerPartyId,
    closestChallengerQuotient,
    votesToFlipLastSeat,
  };
}

/**
 * Allocates MPs inside a single 1987/1991 Law 3270 circle:
 * 1) Constituency threshold ("çevre barajı") filters district eligibility among nationally eligible parties.
 * 2) Majority-plurality bonus seat(s) ("kontenjan milletvekili") go to #1 list in the circle.
 * 3) Remaining seats (mpCount - kSeats) are distributed via standard D'Hondt.
 */
function allocateSingleKontenjanCircle(
  votes: Record<string, number>,
  mpCount: number,
  kontenjanSeats: number,
  constituencyThresholdPct: number,
  parties: PartyConfig[],
  eligiblePartyIds: Set<string>,
  independentSplitWeights?: Record<string, number[]>
): Omit<DistrictDHondtOutput, 'effectivePartyVotes'> {
  const circleSeats: Record<string, number> = {};
  for (const p of parties) {
    circleSeats[p.id] = 0;
  }
  let lastSeatWinnerPartyId = '';
  let lastSeatQuotient = 0;
  let closestChallengerPartyId = '';
  let closestChallengerQuotient = 0;
  let votesToFlipLastSeat = 0;

  interface CircleEntry {
    partyId: string;
    votes: number;
    isSplitInd: boolean;
  }

  const rawEntries: CircleEntry[] = [];
  for (const p of parties) {
    if (!isCompetingParty(p) || !eligiblePartyIds.has(p.id)) continue;
    const v = votes[p.id] || 0;
    if (v <= 0) continue;
    const indWeights = independentSplitWeights?.[p.id];
    if (indWeights && indWeights.length > 0) {
      for (const w of indWeights) {
        if (w > 0) {
          rawEntries.push({
            partyId: p.id,
            votes: Math.round(v * w),
            isSplitInd: true,
          });
        }
      }
    } else {
      rawEntries.push({
        partyId: p.id,
        votes: v,
        isSplitInd: false,
      });
    }
  }

  if (rawEntries.length === 0) {
    return {
      partySeats: circleSeats,
      lastSeatWinnerPartyId,
      lastSeatQuotient,
      closestChallengerPartyId,
      closestChallengerQuotient,
      votesToFlipLastSeat,
    };
  }

  const distValidTotal =
    Object.values(votes).reduce((sum, v) => sum + Math.max(0, v), 0) || 1;
  const thresholded =
    constituencyThresholdPct > 0
      ? rawEntries.filter(
          (e) => (e.votes / distValidTotal) * 100 >= constituencyThresholdPct - 1e-9
        )
      : rawEntries;
  const competing = thresholded.length > 0 ? thresholded : rawEntries;

  const rankedByVotes = [...competing].sort((a, b) => {
    const diff = b.votes - a.votes;
    return diff !== 0 ? diff : a.partyId.localeCompare(b.partyId);
  });

  const kSeats = Math.min(mpCount, Math.max(0, kontenjanSeats));
  if (kSeats > 0 && rankedByVotes[0]) {
    circleSeats[rankedByVotes[0].partyId] = (circleSeats[rankedByVotes[0].partyId] || 0) + kSeats;
  }

  const remSeats = Math.max(0, mpCount - kSeats);
  if (remSeats > 0) {
    const qList: { entryIdx: number; partyId: string; divisor: number; quotient: number; votes: number }[] = [];
    for (let idx = 0; idx < competing.length; idx++) {
      const entry = competing[idx];
      const maxDiv = entry.isSplitInd ? 1 : remSeats + 1;
      for (let d = 1; d <= maxDiv; d++) {
        qList.push({
          entryIdx: idx,
          partyId: entry.partyId,
          divisor: d,
          quotient: entry.votes / d,
          votes: entry.votes,
        });
      }
    }
    qList.sort((a, b) => {
      if (Math.abs(b.quotient - a.quotient) > 1e-6) return b.quotient - a.quotient;
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.partyId.localeCompare(b.partyId);
    });
    const remWinners = qList.slice(0, remSeats);
    const entrySeats = new Array<number>(competing.length).fill(0);
    for (const w of remWinners) {
      circleSeats[w.partyId] = (circleSeats[w.partyId] || 0) + 1;
      entrySeats[w.entryIdx] += 1;
    }
    if (remWinners.length > 0) {
      const lastW = remWinners[remWinners.length - 1];
      lastSeatWinnerPartyId = lastW.partyId;
      lastSeatQuotient = lastW.quotient;
      let minFlip = Infinity;
      let bestChall = '';
      let bestQ = 0;
      for (let idx = 0; idx < competing.length; idx++) {
        const entry = competing[idx];
        if (entry.partyId === lastW.partyId) continue;
        if (entry.isSplitInd && entrySeats[idx] >= 1) continue;
        const v = entry.votes;
        const nextDiv = entry.isSplitInd ? 1 : entrySeats[idx] + 1;
        const q = v / nextDiv;
        const needed = Math.floor(lastSeatQuotient * nextDiv) + 1;
        const diff = Math.max(1, needed - v);
        if (diff < minFlip || (diff === minFlip && q > bestQ)) {
          minFlip = diff;
          bestChall = entry.partyId;
          bestQ = q;
        }
      }
      if (bestChall) {
        closestChallengerPartyId = bestChall;
        closestChallengerQuotient = bestQ;
        votesToFlipLastSeat = minFlip;
      }
    }
  } else if (rankedByVotes[0]) {
    lastSeatWinnerPartyId = rankedByVotes[0].partyId;
    lastSeatQuotient = rankedByVotes[0].votes;
    if (rankedByVotes[1]) {
      closestChallengerPartyId = rankedByVotes[1].partyId;
      closestChallengerQuotient = rankedByVotes[1].votes;
      votesToFlipLastSeat = Math.max(
        1,
        Math.floor((rankedByVotes[0].votes - rankedByVotes[1].votes) / 2) + 1
      );
    }
  }

  return {
    partySeats: circleSeats,
    lastSeatWinnerPartyId,
    lastSeatQuotient,
    closestChallengerPartyId,
    closestChallengerQuotient,
    votesToFlipLastSeat,
  };
}

/**
 * Allocates MPs for a single electoral district using the selected rule.
 */
export function allocateDistrictSeatsDHondt(input: DistrictDHondtInput): DistrictDHondtOutput {
  const {
    districtId,
    mpCount,
    partyVotes,
    eligiblePartyIds,
    parties,
    dhondtMode,
    jointListRules,
  } = input;

  const { effectivePartyVotes, activeJointRules } = applyDistrictJointLists(
    districtId,
    mpCount,
    partyVotes,
    jointListRules
  );
  const partySeats: Record<string, number> = {};
  for (const p of parties) {
    partySeats[p.id] = 0;
  }

  if (mpCount <= 0) {
    return {
      partySeats,
      effectivePartyVotes,
      lastSeatWinnerPartyId: '',
      lastSeatQuotient: 0,
      closestChallengerPartyId: '',
      closestChallengerQuotient: 0,
      votesToFlipLastSeat: 0,
    };
  }

  let lastSeatWinnerPartyId = '';
  let lastSeatQuotient = 0;
  let closestChallengerPartyId = '';
  let closestChallengerQuotient = 0;
  let votesToFlipLastSeat = 0;

  if (
    dhondtMode === '2022_separate' ||
    dhondtMode === 'sainte_lague' ||
    dhondtMode === 'modified_sainte_lague'
  ) {
    const out = allocateDivisorDistrict(
      mpCount,
      effectivePartyVotes,
      eligiblePartyIds,
      parties,
      dhondtMode,
      input.independentSplitWeights
    );
    Object.assign(partySeats, out.partySeats);
    lastSeatWinnerPartyId = out.lastSeatWinnerPartyId;
    lastSeatQuotient = out.lastSeatQuotient;
    closestChallengerPartyId = out.closestChallengerPartyId;
    closestChallengerQuotient = out.closestChallengerQuotient;
    votesToFlipLastSeat = out.votesToFlipLastSeat;
  } else if (dhondtMode === 'fptp_district') {
    const eligibleParties = parties.filter((p) => isCompetingParty(p) && eligiblePartyIds.has(p.id));
    const ranked = eligibleParties
      .filter((p) => (effectivePartyVotes[p.id] || 0) > 0)
      .sort((a, b) => {
        const diff = (effectivePartyVotes[b.id] || 0) - (effectivePartyVotes[a.id] || 0);
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
      });
    if (ranked[0]) {
      const winner = ranked[0];
      const v1 = effectivePartyVotes[winner.id] || 0;
      partySeats[winner.id] = mpCount;
      lastSeatWinnerPartyId = winner.id;
      lastSeatQuotient = v1;

      const runner =
        ranked[1] || eligibleParties.find((p) => p.id !== winner.id);
      if (runner) {
        const v2 = effectivePartyVotes[runner.id] || 0;
        closestChallengerPartyId = runner.id;
        closestChallengerQuotient = v2;
        votesToFlipLastSeat = Math.max(1, Math.floor((v1 - v2) / 2) + 1);
      }
    }
  } else if (dhondtMode === '1987_kontenjan') {
    if (input.subCircles && input.subCircles.length > 0) {
      let bestFlip = Infinity;
      for (const circle of input.subCircles) {
        const circleVotes: Record<string, number> = {};
        for (const p of parties) {
          const factor = circle.partyRelFactors?.[p.id] ?? 1;
          circleVotes[p.id] = Math.round((effectivePartyVotes[p.id] || 0) * circle.weight * factor);
        }
        const res = allocateSingleKontenjanCircle(
          circleVotes,
          circle.mpCount,
          circle.kontenjanSeats,
          circle.constituencyThresholdPct,
          parties,
          eligiblePartyIds
        );
        for (const p of parties) {
          partySeats[p.id] = (partySeats[p.id] || 0) + (res.partySeats[p.id] || 0);
        }
        if (res.lastSeatWinnerPartyId && (res.votesToFlipLastSeat < bestFlip || bestFlip === Infinity)) {
          bestFlip = res.votesToFlipLastSeat;
          lastSeatWinnerPartyId = res.lastSeatWinnerPartyId;
          lastSeatQuotient = res.lastSeatQuotient;
          closestChallengerPartyId = res.closestChallengerPartyId;
          closestChallengerQuotient = res.closestChallengerQuotient;
          votesToFlipLastSeat = res.votesToFlipLastSeat;
        }
      }
    } else {
      const defaultKontenjan = mpCount >= 5 ? 1 : 0;
      const defaultConstituencyBaraj = Math.min(25, 100 / Math.max(1, mpCount));
      const res = allocateSingleKontenjanCircle(
        effectivePartyVotes,
        mpCount,
        input.kontenjanSeats ?? defaultKontenjan,
        input.constituencyThresholdPct ?? defaultConstituencyBaraj,
        parties,
        eligiblePartyIds,
        input.independentSplitWeights
      );
      for (const p of parties) {
        partySeats[p.id] = res.partySeats[p.id] || 0;
      }
      lastSeatWinnerPartyId = res.lastSeatWinnerPartyId;
      lastSeatQuotient = res.lastSeatQuotient;
      closestChallengerPartyId = res.closestChallengerPartyId;
      closestChallengerQuotient = res.closestChallengerQuotient;
      votesToFlipLastSeat = res.votesToFlipLastSeat;
    }
  } else if (dhondtMode === 'constituency_baraj') {
    const defaultConstituencyBaraj = 100 / Math.max(1, mpCount);
    const res = allocateSingleKontenjanCircle(
      effectivePartyVotes,
      mpCount,
      0,
      input.constituencyThresholdPct ?? defaultConstituencyBaraj,
      parties,
      eligiblePartyIds,
      input.independentSplitWeights
    );
    for (const p of parties) {
      partySeats[p.id] = res.partySeats[p.id] || 0;
    }
    lastSeatWinnerPartyId = res.lastSeatWinnerPartyId;
    lastSeatQuotient = res.lastSeatQuotient;
    closestChallengerPartyId = res.closestChallengerPartyId;
    closestChallengerQuotient = res.closestChallengerQuotient;
    votesToFlipLastSeat = res.votesToFlipLastSeat;
  } else {
    // 2018 Alliance Pool D'Hondt Mode (fallback also for uncoordinated calls):
    const blocVotes: Record<string, number> = {};
    const blocParties: Record<string, string[]> = {};

    for (const p of parties) {
      if (!isCompetingParty(p) || !eligiblePartyIds.has(p.id)) continue;
      const v = effectivePartyVotes[p.id] || 0;
      if (v <= 0) continue;
      const blocId = p.allianceId ? `alliance:${p.allianceId}` : `party:${p.id}`;
      blocVotes[blocId] = (blocVotes[blocId] || 0) + v;
      if (!blocParties[blocId]) blocParties[blocId] = [];
      blocParties[blocId].push(p.id);
    }

    const blocQuotients: { blocId: string; divisor: number; quotient: number; votes: number }[] = [];
    for (const [blocId, v] of Object.entries(blocVotes)) {
      for (let d = 1; d <= mpCount + 1; d++) {
        blocQuotients.push({ blocId, divisor: d, quotient: v / d, votes: v });
      }
    }
    blocQuotients.sort((a, b) => {
      if (Math.abs(b.quotient - a.quotient) > 1e-6) return b.quotient - a.quotient;
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.blocId.localeCompare(b.blocId);
    });

    const blocSeats: Record<string, number> = {};
    const winningBlocs = blocQuotients.slice(0, mpCount);
    for (const entry of winningBlocs) {
      blocSeats[entry.blocId] = (blocSeats[entry.blocId] || 0) + 1;
    }

    for (const [blocId, seatsWon] of Object.entries(blocSeats)) {
      if (seatsWon <= 0) continue;
      const memberIds = blocParties[blocId] || [];
      if (memberIds.length === 1) {
        partySeats[memberIds[0]] = seatsWon;
      } else {
        const internalQ: { partyId: string; divisor: number; quotient: number; votes: number }[] = [];
        for (const pid of memberIds) {
          const pv = effectivePartyVotes[pid] || 0;
          for (let d = 1; d <= seatsWon; d++) {
            internalQ.push({ partyId: pid, divisor: d, quotient: pv / d, votes: pv });
          }
        }
        internalQ.sort((a, b) => {
          if (Math.abs(b.quotient - a.quotient) > 1e-6) return b.quotient - a.quotient;
          if (b.votes !== a.votes) return b.votes - a.votes;
          return a.partyId.localeCompare(b.partyId);
        });
        for (const w of internalQ.slice(0, seatsWon)) {
          partySeats[w.partyId] = (partySeats[w.partyId] || 0) + 1;
        }
      }
    }

    const flatPartyQ: { partyId: string; divisor: number; quotient: number; votes: number }[] = [];
    for (const p of parties) {
      if (!isCompetingParty(p) || !eligiblePartyIds.has(p.id)) continue;
      const v = effectivePartyVotes[p.id] || 0;
      const s = partySeats[p.id] || 0;
      if (s > 0) {
        flatPartyQ.push({ partyId: p.id, divisor: s, quotient: v / s, votes: v });
      }
    }
    flatPartyQ.sort((a, b) => {
      if (Math.abs(a.quotient - b.quotient) > 1e-6) return a.quotient - b.quotient;
      if (a.votes !== b.votes) return a.votes - b.votes;
      return a.partyId.localeCompare(b.partyId);
    });
    let lastWinnerVotes = 0;
    if (flatPartyQ.length > 0) {
      lastSeatWinnerPartyId = flatPartyQ[0].partyId;
      lastSeatQuotient = flatPartyQ[0].quotient;
      lastWinnerVotes = flatPartyQ[0].votes;
    }

    let minVotesToFlip = Infinity;
    let bestChallengerId = '';
    let bestChallengerQuotient = 0;

    for (const p of parties) {
      if (!isCompetingParty(p) || !eligiblePartyIds.has(p.id) || p.id === lastSeatWinnerPartyId) continue;
      const v = effectivePartyVotes[p.id] || 0;
      const nextDiv = (partySeats[p.id] || 0) + 1;
      const q = v / nextDiv;
      const T = lastSeatQuotient * nextDiv;
      const K = Math.round(T);
      let needed: number;
      if (Math.abs(T - K) < 1e-6) {
        let winsTie = false;
        if (K !== lastWinnerVotes) {
          winsTie = K > lastWinnerVotes;
        } else {
          winsTie = p.id.localeCompare(lastSeatWinnerPartyId) < 0;
        }
        needed = winsTie ? K : K + 1;
      } else {
        needed = Math.floor(T) + 1;
      }
      const diff = Math.max(1, needed - v);
      if (diff < minVotesToFlip || (diff === minVotesToFlip && q > bestChallengerQuotient)) {
        minVotesToFlip = diff;
        bestChallengerId = p.id;
        bestChallengerQuotient = q;
      }
    }

    if (bestChallengerId) {
      closestChallengerPartyId = bestChallengerId;
      closestChallengerQuotient = bestChallengerQuotient;
      votesToFlipLastSeat = minVotesToFlip;
    }
  }

  lastSeatWinnerPartyId = applyReservedSeatTransfers(
    partySeats,
    activeJointRules,
    lastSeatWinnerPartyId
  );

  return {
    partySeats,
    effectivePartyVotes,
    lastSeatWinnerPartyId,
    lastSeatQuotient,
    closestChallengerPartyId,
    closestChallengerQuotient,
    votesToFlipLastSeat,
  };
}

function finalizeNationalDistrictMetrics(
  parties: PartyConfig[],
  eligiblePartyIds: Set<string>,
  effectivePartyVotes: Record<string, number>,
  partySeats: Record<string, number>,
  activeJointRules: JointListRule[]
): DistrictDHondtOutput {
  const competing = parties.filter((p) => isCompetingParty(p) && eligiblePartyIds.has(p.id));
  const winners: { partyId: string; quotient: number; votes: number }[] = [];
  for (const p of competing) {
    const s = partySeats[p.id] || 0;
    const v = effectivePartyVotes[p.id] || 0;
    if (s > 0) {
      winners.push({ partyId: p.id, quotient: v / s, votes: v });
    }
  }
  winners.sort((a, b) => a.quotient - b.quotient || a.votes - b.votes || a.partyId.localeCompare(b.partyId));

  let lastSeatWinnerPartyId = winners[0]?.partyId || '';
  const lastSeatQuotient = winners[0]?.quotient || 0;
  const lastWinnerVotes = winners[0]?.votes || 0;

  let minFlip = Infinity;
  let closestChallengerPartyId = '';
  let closestChallengerQuotient = 0;

  if (lastSeatWinnerPartyId && lastSeatQuotient > 0) {
    for (const p of competing) {
      if (p.id === lastSeatWinnerPartyId) continue;
      const v = effectivePartyVotes[p.id] || 0;
      const nextDiv = (partySeats[p.id] || 0) + 1;
      const q = v / nextDiv;
      const T = lastSeatQuotient * nextDiv;
      const K = Math.round(T);
      let needed: number;
      if (Math.abs(T - K) < 1e-6) {
        const winsTie = K !== lastWinnerVotes ? K > lastWinnerVotes : p.id.localeCompare(lastSeatWinnerPartyId) < 0;
        needed = winsTie ? K : K + 1;
      } else {
        needed = Math.floor(T) + 1;
      }
      const diff = Math.max(1, needed - v);
      if (diff < minFlip || (diff === minFlip && q > closestChallengerQuotient)) {
        minFlip = diff;
        closestChallengerPartyId = p.id;
        closestChallengerQuotient = q;
      }
    }
  }

  lastSeatWinnerPartyId = applyReservedSeatTransfers(
    partySeats,
    activeJointRules,
    lastSeatWinnerPartyId
  );

  return {
    partySeats,
    effectivePartyVotes,
    lastSeatWinnerPartyId,
    lastSeatQuotient,
    closestChallengerPartyId,
    closestChallengerQuotient,
    votesToFlipLastSeat: Number.isFinite(minFlip) ? minFlip : 0,
  };
}

/**
 * Coordinates national-level seat allocation systems across all districts:
 * - `hare_milli_bakiye`: 1965 Turkey Hare District Quota + National Remainder Pool
 * - `national_pr`: Single National Constituency D'Hondt apportioned cleanly to districts
 * - `majority_bonus`: District D'Hondt with fixed or 50%+1 Majority Bonus seats for #1 party
 */
export function runNationalSystemAllocation(input: {
  bundles: DistrictVoteBundle[];
  eligiblePartyIds: Set<string>;
  parties: PartyConfig[];
  dhondtMode: 'hare_milli_bakiye' | 'national_pr' | 'majority_bonus';
  jointListRules: JointListRule[];
  totalValidVotes: number;
  majorityBonus?: MajorityBonusConfig;
}): NationalSystemAllocationResult {
  const {
    bundles,
    eligiblePartyIds,
    parties,
    dhondtMode,
    jointListRules,
    totalValidVotes,
    majorityBonus,
  } = input;

  const competingParties = parties.filter((p) => isCompetingParty(p) && eligiblePartyIds.has(p.id));

  const prepped = bundles.map((b) => {
    const { effectivePartyVotes, activeJointRules } = applyDistrictJointLists(
      b.districtId,
      b.mpCount,
      b.partyVotes,
      jointListRules
    );
    const partySeats: Record<string, number> = {};
    for (const p of parties) partySeats[p.id] = 0;
    return {
      ...b,
      effectivePartyVotes,
      activeJointRules,
      partySeats,
    };
  });

  const districtOutputs: Record<string, DistrictDHondtOutput> = {};
  const totalSeatsAll = prepped.reduce((s, d) => s + Math.max(0, d.mpCount), 0);

  if (competingParties.length === 0 || totalSeatsAll <= 0) {
    for (const d of prepped) {
      districtOutputs[d.districtId] = {
        partySeats: d.partySeats,
        effectivePartyVotes: d.effectivePartyVotes,
        lastSeatWinnerPartyId: '',
        lastSeatQuotient: 0,
        closestChallengerPartyId: '',
        closestChallengerQuotient: 0,
        votesToFlipLastSeat: 0,
      };
    }
    return { districtOutputs };
  }

  if (dhondtMode === 'hare_milli_bakiye') {
    const poolPartiesRaw = competingParties.filter((p) => p.id !== 'IND' && !p.thresholdExempt);
    const poolParties = poolPartiesRaw.length > 0 ? poolPartiesRaw : competingParties;
    const indParties = competingParties.filter((p) => p.id === 'IND' || Boolean(p.thresholdExempt));

    const natRemainders: Record<string, number> = {};
    const natTotalPartyVotes: Record<string, number> = {};
    const milliBakiyeSeats: Record<string, number> = {};
    for (const p of parties) {
      natRemainders[p.id] = 0;
      natTotalPartyVotes[p.id] = 0;
      milliBakiyeSeats[p.id] = 0;
    }

    const openSeatsByDist: Record<string, number> = {};
    const remRatioByDistParty: Record<string, number> = {};
    let totalOpen = 0;

    for (const d of prepped) {
      if (d.mpCount <= 0) {
        openSeatsByDist[d.districtId] = 0;
        continue;
      }
      const distAllValidVotes = Object.values(d.effectivePartyVotes).reduce(
        (s, v) => s + Math.max(0, v || 0),
        0
      );
      if (distAllValidVotes <= 0) {
        openSeatsByDist[d.districtId] = d.mpCount;
        totalOpen += d.mpCount;
        continue;
      }
      // Law 533 Stage 1 quota uses total district valid votes / district seats
      const quota = distAllValidVotes / d.mpCount;
      let distAssigned = 0;

      for (const p of indParties) {
        if (poolParties.includes(p)) continue;
        const v = Math.max(0, d.effectivePartyVotes[p.id] || 0);
        if (v <= 0) continue;
        const indWeights = d.independentSplitWeights?.[p.id] || [1];
        for (const w of indWeights) {
          if (distAssigned >= d.mpCount) break;
          if (w > 0 && v * w >= quota) {
            d.partySeats[p.id] = (d.partySeats[p.id] || 0) + 1;
            distAssigned += 1;
          }
        }
      }

      for (const p of poolParties) {
        const v = Math.max(0, d.effectivePartyVotes[p.id] || 0);
        natTotalPartyVotes[p.id] = (natTotalPartyVotes[p.id] || 0) + v;
        if (v <= 0) continue;
        const cap = Math.max(0, d.mpCount - distAssigned);
        const direct = Math.min(cap, Math.floor(v / quota));
        d.partySeats[p.id] = direct;
        distAssigned += direct;
        const remVotes = Math.max(0, v - direct * quota);
        natRemainders[p.id] += remVotes;
        remRatioByDistParty[`${d.districtId}::${p.id}`] = remVotes / quota;
      }
      const open = Math.max(0, d.mpCount - distAssigned);
      openSeatsByDist[d.districtId] = open;
      totalOpen += open;
    }

    if (totalOpen > 0) {
      // Law 533 Stage 2 (Millî Bakiye): distribute unfilled seats across national remainders via D'Hondt
      const mbQuotients: { partyId: string; q: number }[] = [];
      for (const p of poolParties) {
        const rem = natRemainders[p.id] || 0;
        if (rem <= 0) continue;
        for (let k = 1; k <= totalOpen; k++) {
          mbQuotients.push({ partyId: p.id, q: rem / k });
        }
      }
      if (mbQuotients.length === 0) {
        for (const p of poolParties) {
          const tv = natTotalPartyVotes[p.id] || 1;
          for (let k = 1; k <= totalOpen; k++) {
            mbQuotients.push({ partyId: p.id, q: tv / k });
          }
        }
      }
      mbQuotients.sort(
        (a, b) =>
          b.q - a.q ||
          (natRemainders[b.partyId] || 0) - (natRemainders[a.partyId] || 0) ||
          (natTotalPartyVotes[b.partyId] || 0) - (natTotalPartyVotes[a.partyId] || 0) ||
          a.partyId.localeCompare(b.partyId)
      );
      for (let i = 0; i < totalOpen && i < mbQuotients.length; i++) {
        milliBakiyeSeats[mbQuotients[i].partyId] += 1;
      }

      // Map Milli Bakiye seats cleanly into open district slots so district sums match exact mpCount
      const remPool = { ...milliBakiyeSeats };
      const pairs: { districtId: string; partyId: string; score: number }[] = [];
      for (const d of prepped) {
        if ((openSeatsByDist[d.districtId] || 0) <= 0) continue;
        for (const p of poolParties) {
          if ((remPool[p.id] || 0) <= 0) continue;
          if ((d.effectivePartyVotes[p.id] || 0) <= 0) continue;
          pairs.push({
            districtId: d.districtId,
            partyId: p.id,
            score: remRatioByDistParty[`${d.districtId}::${p.id}`] || 0,
          });
        }
      }
      pairs.sort(
        (a, b) =>
          b.score - a.score ||
          a.districtId.localeCompare(b.districtId) ||
          a.partyId.localeCompare(b.partyId)
      );
      for (const pair of pairs) {
        if (openSeatsByDist[pair.districtId] > 0 && remPool[pair.partyId] > 0) {
          const dist = prepped.find((x) => x.districtId === pair.districtId)!;
          dist.partySeats[pair.partyId] += 1;
          openSeatsByDist[pair.districtId] -= 1;
          remPool[pair.partyId] -= 1;
        }
      }
      // Guarantee exact exhaustion even on edge ties or sparse-candidate districts
      for (const d of prepped) {
        while (openSeatsByDist[d.districtId] > 0) {
          const nextParty =
            poolParties.find((p) => remPool[p.id] > 0 && (d.effectivePartyVotes[p.id] || 0) > 0) ||
            poolParties.find((p) => remPool[p.id] > 0);
          if (!nextParty) break;
          d.partySeats[nextParty.id] += 1;
          openSeatsByDist[d.districtId] -= 1;
          remPool[nextParty.id] -= 1;
        }
      }
    }

    for (const d of prepped) {
      districtOutputs[d.districtId] = finalizeNationalDistrictMetrics(
        parties,
        eligiblePartyIds,
        d.effectivePartyVotes,
        d.partySeats,
        d.activeJointRules
      );
    }
    return { districtOutputs, milliBakiyeSeats };
  }

  if (dhondtMode === 'national_pr') {
    const natVotes: Record<string, number> = {};
    for (const p of competingParties) natVotes[p.id] = 0;
    for (const d of prepped) {
      for (const p of competingParties) {
        natVotes[p.id] += Math.max(0, d.effectivePartyVotes[p.id] || 0);
      }
    }

    const quotients: { partyId: string; q: number; v: number }[] = [];
    for (const p of competingParties) {
      const v = natVotes[p.id] || 0;
      if (v <= 0) continue;
      for (let k = 1; k <= totalSeatsAll; k++) {
        quotients.push({ partyId: p.id, q: v / k, v });
      }
    }
    quotients.sort((a, b) => b.q - a.q || b.v - a.v || a.partyId.localeCompare(b.partyId));

    const partyRem: Record<string, number> = {};
    for (const p of competingParties) partyRem[p.id] = 0;
    for (const win of quotients.slice(0, totalSeatsAll)) {
      partyRem[win.partyId] += 1;
    }

    const distRem: Record<string, number> = {};
    const distEligSum: Record<string, number> = {};
    for (const d of prepped) {
      distRem[d.districtId] = Math.max(0, d.mpCount);
      distEligSum[d.districtId] =
        competingParties.reduce((s, p) => s + Math.max(0, d.effectivePartyVotes[p.id] || 0), 0) || 1;
    }

    // Assign exact national seats across districts greedily by highest unmet local seat share
    for (let step = 0; step < totalSeatsAll; step++) {
      let bestD: (typeof prepped)[0] | null = null;
      let bestPId = '';
      let bestScore = -Infinity;

      for (const d of prepped) {
        if (distRem[d.districtId] <= 0) continue;
        const totV = distEligSum[d.districtId];
        for (const p of competingParties) {
          if (partyRem[p.id] <= 0) continue;
          const v = Math.max(0, d.effectivePartyVotes[p.id] || 0);
          const expectedLocal = (v / totV) * d.mpCount;
          const score = expectedLocal - (d.partySeats[p.id] || 0);
          if (
            score > bestScore + 1e-9 ||
            (Math.abs(score - bestScore) <= 1e-9 &&
              v > (bestD?.effectivePartyVotes[bestPId] || -1))
          ) {
            bestScore = score;
            bestD = d;
            bestPId = p.id;
          }
        }
      }
      if (!bestD || !bestPId) break;
      bestD.partySeats[bestPId] += 1;
      distRem[bestD.districtId] -= 1;
      partyRem[bestPId] -= 1;
    }

    for (const d of prepped) {
      districtOutputs[d.districtId] = finalizeNationalDistrictMetrics(
        parties,
        eligiblePartyIds,
        d.effectivePartyVotes,
        d.partySeats,
        d.activeJointRules
      );
    }
    return { districtOutputs };
  }

  // Majority Bonus (Çoğunluk Primi):
  const natVotes: Record<string, number> = {};
  for (const p of competingParties) natVotes[p.id] = 0;
  for (const d of prepped) {
    for (const p of competingParties) {
      natVotes[p.id] += Math.max(0, d.effectivePartyVotes[p.id] || 0);
    }
  }
  const rankedNat = [...competingParties].sort(
    (a, b) => (natVotes[b.id] || 0) - (natVotes[a.id] || 0) || a.id.localeCompare(b.id)
  );
  const leaderParty = rankedNat[0];
  const leaderSharePct =
    leaderParty && totalValidVotes > 0 ? ((natVotes[leaderParty.id] || 0) / totalValidVotes) * 100 : 0;

  const bonusCfg: MajorityBonusConfig = majorityBonus ?? {
    mode: 'fixed_seats',
    bonusSeats: Math.max(1, Math.round(totalSeatsAll * 0.08)),
    minSharePct: 25,
  };

  // Baseline standard district D'Hondt seats
  const baselineDistSeats: Record<string, Record<string, number>> = {};
  const baselineTotals: Record<string, number> = {};
  for (const p of competingParties) baselineTotals[p.id] = 0;

  for (const d of prepped) {
    const out = allocateDivisorDistrict(
      d.mpCount,
      d.effectivePartyVotes,
      eligiblePartyIds,
      parties,
      '2022_separate',
      d.independentSplitWeights
    );
    baselineDistSeats[d.districtId] = out.partySeats;
    for (const p of competingParties) {
      baselineTotals[p.id] += out.partySeats[p.id] || 0;
    }
  }

  const allocateWithReservedBonus = (bonusCount: number) => {
    const compPool = Math.max(0, totalSeatsAll - bonusCount);
    const distRows = prepped.map((d) => {
      const exact = totalSeatsAll > 0 ? compPool * (d.mpCount / totalSeatsAll) : 0;
      const compMp = Math.min(d.mpCount, Math.floor(exact));
      return { d, compMp, frac: exact - compMp };
    });
    let compAssigned = distRows.reduce((s, r) => s + r.compMp, 0);
    distRows.sort(
      (a, b) =>
        b.frac - a.frac || b.d.mpCount - a.d.mpCount || a.d.districtId.localeCompare(b.d.districtId)
    );
    for (let i = 0; compAssigned < compPool && i < distRows.length; i++) {
      if (distRows[i].compMp < distRows[i].d.mpCount) {
        distRows[i].compMp += 1;
        compAssigned += 1;
      }
    }

    let awardedBonusCount = 0;
    let leaderTotal = 0;
    const tempSeatsByDist: Record<string, Record<string, number>> = {};

    for (const row of distRows) {
      const { d, compMp } = row;
      const bonusHere = Math.max(0, d.mpCount - compMp);
      const out = allocateDivisorDistrict(
        compMp,
        d.effectivePartyVotes,
        eligiblePartyIds,
        parties,
        '2022_separate',
        d.independentSplitWeights
      );
      const seats = { ...out.partySeats };
      if (bonusHere > 0 && leaderParty) {
        seats[leaderParty.id] = (seats[leaderParty.id] || 0) + bonusHere;
        awardedBonusCount += bonusHere;
      }
      if (leaderParty) {
        leaderTotal += seats[leaderParty.id] || 0;
      }
      tempSeatsByDist[d.districtId] = seats;
    }

    return { awardedBonusCount, leaderTotal, tempSeatsByDist };
  };

  let desiredBonus = 0;
  let chosenAllocation: ReturnType<typeof allocateWithReservedBonus> | null = null;

  if (leaderParty && leaderSharePct >= bonusCfg.minSharePct - 1e-9) {
    if (bonusCfg.mode === 'guarantee_majority') {
      const majTarget = Math.floor(totalSeatsAll / 2) + 1;
      if ((baselineTotals[leaderParty.id] || 0) < majTarget) {
        let lo = 1;
        let hi = Math.min(totalSeatsAll, majTarget);
        let bestAlloc = allocateWithReservedBonus(hi);
        let bestB = hi;
        while (lo <= hi) {
          const mid = Math.floor((lo + hi) / 2);
          const trial = allocateWithReservedBonus(mid);
          if (trial.leaderTotal >= majTarget) {
            bestAlloc = trial;
            bestB = mid;
            hi = mid - 1;
          } else {
            lo = mid + 1;
          }
        }
        desiredBonus = bestB;
        chosenAllocation = bestAlloc;
      }
    } else {
      desiredBonus = Math.min(
        Math.max(0, totalSeatsAll - 1),
        Math.max(0, Math.round(bonusCfg.bonusSeats))
      );
      if (desiredBonus > 0) {
        chosenAllocation = allocateWithReservedBonus(desiredBonus);
      }
    }
  }

  if (!leaderParty || desiredBonus <= 0 || !chosenAllocation) {
    for (const d of prepped) {
      const seats = { ...baselineDistSeats[d.districtId] };
      districtOutputs[d.districtId] = finalizeNationalDistrictMetrics(
        parties,
        eligiblePartyIds,
        d.effectivePartyVotes,
        seats,
        d.activeJointRules
      );
    }
    return { districtOutputs };
  }

  for (const d of prepped) {
    const seats = chosenAllocation.tempSeatsByDist[d.districtId] || {
      ...baselineDistSeats[d.districtId],
    };
    districtOutputs[d.districtId] = finalizeNationalDistrictMetrics(
      parties,
      eligiblePartyIds,
      d.effectivePartyVotes,
      seats,
      d.activeJointRules
    );
  }

  return {
    districtOutputs,
    majorityBonusAwarded:
      chosenAllocation.awardedBonusCount > 0
        ? { partyId: leaderParty.id, seats: chosenAllocation.awardedBonusCount }
        : undefined,
  };
}
