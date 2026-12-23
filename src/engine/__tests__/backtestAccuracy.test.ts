import { describe, expect, it } from 'vitest';
import baseline2015JuneJson from '../../data/baseline2015June.json';
import baseline2015NovJson from '../../data/baseline2015Nov.json';
import baseline2018Json from '../../data/baseline2018.json';
import baseline2023Json from '../../data/baseline2023.json';
import baseline2024Json from '../../data/baseline2024.json';
import {
  AllianceConfig,
  BaselineDataset,
  DHondtMode,
  PartyConfig,
  SwingMode,
} from '../../types/election';
import { runMultiLayerProjection } from '../swing';

const baseline2015June = baseline2015JuneJson as unknown as BaselineDataset;
const baseline2015Nov = baseline2015NovJson as unknown as BaselineDataset;
const baseline2018 = baseline2018Json as unknown as BaselineDataset;
const baseline2023 = baseline2023Json as unknown as BaselineDataset;
const baseline2024 = baseline2024Json as unknown as BaselineDataset;

function makeParty(
  id: string,
  allianceId: string | null = null,
  options?: { isOther?: boolean; proxyWeights?: Record<string, number> }
): PartyConfig {
  return {
    id,
    shortName: id,
    fullName: id,
    color: '#64748B',
    allianceId,
    isOther: options?.isOther,
    proxyWeights: options?.proxyWeights,
  };
}

function buildTargetSharesForParties(
  baseShares: Record<string, number>,
  parties: PartyConfig[]
): Record<string, number> {
  const out: Record<string, number> = {};
  const knownIds = new Set(parties.filter((p) => !p.isOther).map((p) => p.id));
  let otherTotal = 0;

  for (const [pid, val] of Object.entries(baseShares)) {
    const num = Number(val) || 0;
    if (knownIds.has(pid)) {
      out[pid] = num;
    } else {
      otherTotal += num;
    }
  }

  for (const p of parties) {
    if (p.isOther) {
      out[p.id] = otherTotal;
    } else if (out[p.id] === undefined) {
      out[p.id] = 0;
    }
  }

  return out;
}

function foldBaselineForParties(
  ds: BaselineDataset,
  parties: PartyConfig[]
): BaselineDataset {
  const knownIds = new Set(parties.filter((p) => !p.isOther).map((p) => p.id));
  const otherId = parties.find((p) => p.isOther)?.id;
  const foldMap = (shares: Record<string, number>): Record<string, number> => {
    const out: Record<string, number> = {};
    let otherSum = 0;
    for (const [pid, val] of Object.entries(shares)) {
      const num = Number(val) || 0;
      if (knownIds.has(pid)) {
        out[pid] = num;
      } else if (otherId) {
        otherSum += num;
      }
    }
    if (otherId) out[otherId] = otherSum;
    for (const p of parties) {
      if (out[p.id] === undefined) out[p.id] = 0;
    }
    return out;
  };

  return {
    ...ds,
    nationalBaseShares: foldMap(ds.nationalBaseShares),
    abroad: {
      ...ds.abroad,
      partyShares: foldMap(ds.abroad.partyShares),
    },
    ilceler: ds.ilceler.map((i) => ({
      ...i,
      partyShares: foldMap(i.partyShares),
    })),
  };
}

interface BacktestPairSpec {
  name: string;
  source: BaselineDataset;
  target: BaselineDataset;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  dhondtMode: DHondtMode;
  thresholdPct: number;
  evaluateSeats: boolean;
  disableAbroad?: boolean;
}

interface BacktestResultRow {
  pair: string;
  swingMode: SwingMode;
  matchedIlceler: number;
  matchedDistricts: number;
  totalSeatsActual: number | null;
  totalSeatsProjected: number | null;
  maxNationalDriftPp: number;
  meanNationalDriftPp: number;
  ilceMaePp: number;
  ilceRmsePp: number;
  provWinnerAccPct: number;
  ilceWinnerAccPct: number;
  districtSeatsMisallocated: number | null;
  nationalSeatError: number | null;
  partySeatDiffs: Record<string, { actual: number; projected: number; diff: number }>;
}

function evaluateBacktestPair(
  spec: BacktestPairSpec,
  swingMode: SwingMode
): BacktestResultRow {
  const foldedTarget = foldBaselineForParties(spec.target, spec.parties);
  const foldedSource = foldBaselineForParties(spec.source, spec.parties);

  const targetShares = buildTargetSharesForParties(foldedTarget.nationalBaseShares, spec.parties);
  const targetAbroadConfig = spec.disableAbroad
    ? { ...foldedTarget.abroad, enabled: false }
    : foldedTarget.abroad;

  const actualProj = runMultiLayerProjection({
    baseline: foldedTarget,
    parties: spec.parties,
    alliances: spec.alliances,
    swingMode,
    dhondtMode: spec.dhondtMode,
    thresholdPct: spec.thresholdPct,
    nationalTargetShares: targetShares,
    nationalTargetTurnout: foldedTarget.nationalBaseTurnout,
    nationalVoterScaleFactor: 1.0,
    abroadConfig: targetAbroadConfig,
    ilceOverrides: {},
    districtOverrides: {},
    provinceOverrides: {},
    jointListRules: [],
  });

  // Align source district MP counts to target district MP counts where IDs match
  // so seat errors measure swing/geography accuracy rather than census reapportionment.
  const targetMpByDist: Record<string, number> = {};
  for (const d of foldedTarget.districts) {
    targetMpByDist[d.id] = d.mpCount;
  }
  const alignedSource: BaselineDataset = {
    ...foldedSource,
    districts: foldedSource.districts.map((d) =>
      targetMpByDist[d.id] !== undefined ? { ...d, mpCount: targetMpByDist[d.id] } : d
    ),
    abroad: spec.disableAbroad
      ? { ...foldedSource.abroad, enabled: false }
      : {
          ...foldedSource.abroad,
          registeredVoters: foldedTarget.abroad.registeredVoters,
          turnout: foldedTarget.abroad.turnout,
        },
  };

  const proj = runMultiLayerProjection({
    baseline: alignedSource,
    parties: spec.parties,
    alliances: spec.alliances,
    swingMode,
    dhondtMode: spec.dhondtMode,
    thresholdPct: spec.thresholdPct,
    nationalTargetShares: targetShares,
    nationalTargetTurnout: foldedTarget.nationalBaseTurnout,
    nationalVoterScaleFactor: 1.0,
    abroadConfig: {
      ...alignedSource.abroad,
      syncWithNationalSwing: true,
    },
    ilceOverrides: {},
    districtOverrides: {},
    provinceOverrides: {},
    jointListRules: [],
  });

  // 1. National target drift across non-other parties
  const nonOtherParties = spec.parties.filter((p) => !p.isOther);
  let maxNationalDriftPp = 0;
  let sumDrift = 0;
  for (const p of nonOtherParties) {
    const targetVal = targetShares[p.id] ?? 0;
    const projVal = proj.nationalPartyShares[p.id] ?? 0;
    const d = Math.abs(projVal - targetVal);
    if (d > maxNationalDriftPp) maxNationalDriftPp = d;
    sumDrift += d;
  }
  const meanNationalDriftPp =
    nonOtherParties.length > 0 ? sumDrift / nonOtherParties.length : 0;

  // 2. İlçe-level vote error across major parties (>= 1% in target)
  const majorParties = nonOtherParties.filter((p) => (targetShares[p.id] ?? 0) >= 1.0);
  let matchedIlceler = 0;
  let ilceWinnerMatches = 0;
  let absErrSum = 0;
  let sqErrSum = 0;
  let errCount = 0;

  for (const [ilceId, actualIlce] of Object.entries(actualProj.ilceResults)) {
    const projIlce = proj.ilceResults[ilceId];
    if (!projIlce) continue;
    matchedIlceler += 1;
    if (projIlce.leadingPartyId === actualIlce.leadingPartyId) {
      ilceWinnerMatches += 1;
    }
    for (const p of majorParties) {
      const diff = (projIlce.partyShares[p.id] ?? 0) - (actualIlce.partyShares[p.id] ?? 0);
      absErrSum += Math.abs(diff);
      sqErrSum += diff * diff;
      errCount += 1;
    }
  }

  const ilceMaePp = errCount > 0 ? absErrSum / errCount : 0;
  const ilceRmsePp = errCount > 0 ? Math.sqrt(sqErrSum / errCount) : 0;
  const ilceWinnerAccPct = matchedIlceler > 0 ? (ilceWinnerMatches / matchedIlceler) * 100 : 0;

  // 3. Province winner accuracy
  let matchedProvs = 0;
  let provWinnerMatches = 0;
  for (const [ilId, actualProv] of Object.entries(actualProj.provinceResults)) {
    const projProv = proj.provinceResults[ilId];
    if (!projProv) continue;
    matchedProvs += 1;
    if (projProv.leadingPartyId === actualProv.leadingPartyId) {
      provWinnerMatches += 1;
    }
  }
  const provWinnerAccPct = matchedProvs > 0 ? (provWinnerMatches / matchedProvs) * 100 : 0;

  // 4. Seat allocation errors across matched districts
  let matchedDistricts = 0;
  let districtSeatsMisallocated: number | null = null;
  let nationalSeatError: number | null = null;
  const partySeatDiffs: Record<string, { actual: number; projected: number; diff: number }> = {};

  if (spec.evaluateSeats) {
    let distAbsSeatSum = 0;
    for (const [distId, actualDist] of Object.entries(actualProj.districtResults)) {
      const projDist = proj.districtResults[distId];
      if (!projDist) continue;
      matchedDistricts += 1;
      for (const p of nonOtherParties) {
        const aS = actualDist.partySeats[p.id] ?? 0;
        const pS = projDist.partySeats[p.id] ?? 0;
        distAbsSeatSum += Math.abs(pS - aS);
      }
    }
    districtSeatsMisallocated = distAbsSeatSum / 2;

    let natAbsSeatSum = 0;
    for (const p of nonOtherParties) {
      const aS = actualProj.partyTotalSeats[p.id] ?? 0;
      const pS = proj.partyTotalSeats[p.id] ?? 0;
      natAbsSeatSum += Math.abs(pS - aS);
      if (aS > 0 || pS > 0) {
        partySeatDiffs[p.id] = { actual: aS, projected: pS, diff: pS - aS };
      }
    }
    nationalSeatError = natAbsSeatSum / 2;
  } else {
    matchedDistricts = Object.keys(actualProj.districtResults).filter(
      (id) => Boolean(proj.districtResults[id])
    ).length;
  }

  return {
    pair: spec.name,
    swingMode,
    matchedIlceler,
    matchedDistricts,
    totalSeatsActual: spec.evaluateSeats ? actualProj.totalSeatsAllocated : null,
    totalSeatsProjected: spec.evaluateSeats ? proj.totalSeatsAllocated : null,
    maxNationalDriftPp,
    meanNationalDriftPp,
    ilceMaePp,
    ilceRmsePp,
    provWinnerAccPct,
    ilceWinnerAccPct,
    districtSeatsMisallocated,
    nationalSeatError,
    partySeatDiffs,
  };
}

const BACKTEST_PAIRS: BacktestPairSpec[] = [
  {
    name: '2015 June → 2015 Nov',
    source: baseline2015June,
    target: baseline2015Nov,
    parties: [
      makeParty('AKP'),
      makeParty('CHP'),
      makeParty('MHP'),
      makeParty('DEM'),
      makeParty('SAADET'),
      makeParty('BBP'),
      makeParty('VP'),
      makeParty('DP'),
      makeParty('OTHER', null, { isOther: true }),
    ],
    alliances: [],
    dhondtMode: '2022_separate',
    thresholdPct: 10,
    evaluateSeats: true,
  },
  {
    name: '2015 Nov → 2018',
    source: baseline2015Nov,
    target: baseline2018,
    parties: [
      makeParty('AKP', 'cumhur'),
      makeParty('MHP', 'cumhur'),
      makeParty('CHP', 'millet'),
      makeParty('IYI', 'millet', { proxyWeights: { MHP: 0.65, CHP: 0.35 } }),
      makeParty('SAADET', 'millet'),
      makeParty('DEM'),
      makeParty('HUDAPAR'),
      makeParty('VP'),
      makeParty('OTHER', null, { isOther: true }),
    ],
    alliances: [
      { id: 'cumhur', name: 'Cumhur', shortName: 'CUMHUR', color: '#F59E0B' },
      { id: 'millet', name: 'Millet', shortName: 'MİLLET', color: '#DC2626' },
    ],
    dhondtMode: '2018_alliance',
    thresholdPct: 10,
    evaluateSeats: true,
  },
  {
    name: '2018 → 2023',
    source: baseline2018,
    target: baseline2023,
    parties: [
      makeParty('AKP', 'cumhur'),
      makeParty('MHP', 'cumhur'),
      makeParty('BBP', 'cumhur', { proxyWeights: { AKP: 0.5, MHP: 0.5 } }),
      makeParty('CHP', 'millet'),
      makeParty('IYI', 'millet'),
      makeParty('DEM', 'emek'),
      makeParty('TIP', 'emek', { proxyWeights: { CHP: 0.6, DEM: 0.4 } }),
      makeParty('YRP', null, { proxyWeights: { AKP: 0.6, SAADET: 0.4 } }),
      makeParty('ZP', null, { proxyWeights: { MHP: 0.5, IYI: 0.5 } }),
      makeParty('OTHER', null, { isOther: true }),
    ],
    alliances: [
      { id: 'cumhur', name: 'Cumhur', shortName: 'CUMHUR', color: '#F59E0B' },
      { id: 'millet', name: 'Millet', shortName: 'MİLLET', color: '#DC2626' },
      { id: 'emek', name: 'Emek', shortName: 'EMEK', color: '#7C3AED' },
    ],
    dhondtMode: '2022_separate',
    thresholdPct: 7,
    evaluateSeats: true,
  },
  {
    name: '2023 → 2024 (Local Votes)',
    source: baseline2023,
    target: baseline2024,
    parties: [
      makeParty('AKP'),
      makeParty('CHP'),
      makeParty('MHP'),
      makeParty('IYI'),
      makeParty('DEM'),
      makeParty('YRP'),
      makeParty('ZP'),
      makeParty('TIP'),
      makeParty('SAADET'),
      makeParty('BBP'),
      makeParty('HUDAPAR'),
      makeParty('DEVA'),
      makeParty('DP'),
      makeParty('OTHER', null, { isOther: true }),
    ],
    alliances: [],
    dhondtMode: '2022_separate',
    thresholdPct: 0,
    evaluateSeats: false,
    disableAbroad: true,
  },
];

describe('Historical Backtest Accuracy Benchmark', () => {
  it('benchmarks proportional, uniform, log_odds, and corridor swing across 4 real Turkish election pairs', () => {
    const rows: BacktestResultRow[] = [];
    for (const pair of BACKTEST_PAIRS) {
      for (const mode of ['proportional', 'uniform', 'log_odds', 'corridor'] as SwingMode[]) {
        const res = evaluateBacktestPair(pair, mode);
        rows.push(res);

        expect(res.matchedIlceler).toBeGreaterThan(950);
        expect(Number.isFinite(res.maxNationalDriftPp)).toBe(true);
        expect(res.maxNationalDriftPp).toBeLessThan(0.05);
        expect(Number.isFinite(res.ilceMaePp)).toBe(true);
        expect(Number.isFinite(res.ilceRmsePp)).toBe(true);
        expect(res.provWinnerAccPct).toBeGreaterThan(0);
        expect(res.ilceWinnerAccPct).toBeGreaterThan(0);

        if (pair.evaluateSeats) {
          expect(res.totalSeatsActual).toBeGreaterThanOrEqual(550);
          expect(res.totalSeatsProjected).toBeGreaterThanOrEqual(550);
          expect(res.districtSeatsMisallocated).not.toBeNull();
          expect(res.nationalSeatError).not.toBeNull();
        }
      }
    }

    const summary = rows.map((r) => ({
      Pair: r.pair,
      Mode: r.swingMode,
      'İlçe N': r.matchedIlceler,
      'Max Drift (pp)': r.maxNationalDriftPp.toFixed(2),
      'Mean Drift (pp)': r.meanNationalDriftPp.toFixed(2),
      'İlçe MAE (pp)': r.ilceMaePp.toFixed(2),
      'İlçe RMSE (pp)': r.ilceRmsePp.toFixed(2),
      'İl Win %': r.provWinnerAccPct.toFixed(1),
      'İlçe Win %': r.ilceWinnerAccPct.toFixed(1),
      'Dist Seat Err': r.districtSeatsMisallocated ?? '—',
      'Nat Seat Err': r.nationalSeatError ?? '—',
    }));

    console.log('\n=== KALKÜLÜS 4-WAY HISTORICAL BACKTEST SCOREBOARD (ALL UPGRADES) ===');
    console.table(summary);

    for (const r of rows) {
      if (Object.keys(r.partySeatDiffs).length > 0) {
        const diffStr = Object.entries(r.partySeatDiffs)
          .map(([pid, d]) => `${pid}: ${d.projected}/${d.actual} (${d.diff >= 0 ? '+' : ''}${d.diff})`)
          .join(' | ');
        console.log(`[${r.pair} · ${r.swingMode}] ${diffStr}`);
      }
    }
  });
});
