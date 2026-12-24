import { PartyConfig } from '../types/election';

/**
 * Symmetric pairwise ideological transfer affinity in [0.08, 1.0],
 * calibrated to real Turkish electoral corridors.
 */
const CORRIDOR_AFFINITY_PAIRS: Array<[string, string, number]> = [
  // Conservative / Islamist / Cumhur corridor
  ['AKP', 'YRP', 1.0],
  ['AKP', 'SAADET', 0.95],
  ['AKP', 'BBP', 0.95],
  ['AKP', 'HUDAPAR', 0.9],
  ['AKP', 'MHP', 0.88],
  ['YRP', 'SAADET', 0.95],
  ['YRP', 'HUDAPAR', 0.88],
  ['YRP', 'BBP', 0.85],
  ['SAADET', 'BBP', 0.78],
  ['SAADET', 'DEVA', 0.82],
  ['SAADET', 'HUDAPAR', 0.72],

  // Nationalist corridor
  ['MHP', 'IYI', 0.95],
  ['MHP', 'ZP', 0.95],
  ['MHP', 'A', 0.95],
  ['MHP', 'BBP', 0.92],
  ['IYI', 'ZP', 0.95],
  ['IYI', 'A', 0.95],
  ['ZP', 'A', 0.92],
  ['ZP', 'BBP', 0.8],
  ['A', 'BBP', 0.82],

  // Secular / Center-Left / Opposition corridor
  ['CHP', 'YENI', 1.0],
  ['CHP', 'TIP', 0.9],
  ['CHP', 'MP', 0.85],
  ['CHP', 'IYI', 0.82],
  ['CHP', 'DEVA', 0.75],
  ['YENI', 'TIP', 0.9],
  ['YENI', 'MP', 0.85],
  ['YENI', 'IYI', 0.8],
  ['YENI', 'DEVA', 0.75],
  ['TIP', 'DEM', 0.75],

  // Center-right / liberal swingers
  ['DEVA', 'AKP', 0.75],
  ['DEVA', 'IYI', 0.75],
  ['DP', 'IYI', 0.8],
  ['DP', 'AKP', 0.7],
  ['DP', 'CHP', 0.62],

  // Moderate cross-corridor flows
  ['AKP', 'CHP', 0.42],
  ['AKP', 'YENI', 0.42],
  ['AKP', 'IYI', 0.5],
  ['AKP', 'DEM', 0.45],
  ['CHP', 'DEM', 0.52],
  ['YENI', 'DEM', 0.52],

  // Low opposite-corridor flows
  ['DEM', 'MHP', 0.08],
  ['DEM', 'ZP', 0.08],
  ['DEM', 'IYI', 0.1],
  ['DEM', 'BBP', 0.08],
  ['DEM', 'A', 0.1],
  ['YRP', 'CHP', 0.18],
  ['YRP', 'YENI', 0.18],
  ['YRP', 'TIP', 0.1],
  ['HUDAPAR', 'CHP', 0.12],
  ['HUDAPAR', 'YENI', 0.12],
  ['HUDAPAR', 'TIP', 0.08],
  ['HUDAPAR', 'MHP', 0.12],
  ['HUDAPAR', 'ZP', 0.1],
  ['MHP', 'TIP', 0.12],
];

const AFFINITY_MAP = new Map<string, number>();
for (const [a, b, w] of CORRIDOR_AFFINITY_PAIRS) {
  AFFINITY_MAP.set(`${a}|${b}`, w);
  AFFINITY_MAP.set(`${b}|${a}`, w);
}

export function getPartyCorridorAffinity(fromId: string, toId: string): number {
  if (fromId === toId) return 1.0;
  return AFFINITY_MAP.get(`${fromId}|${toId}`) ?? 0.45;
}

export interface CorridorFlowPlan {
  losers: string[];
  gainers: string[];
  /** rates[loserId][gainerId] = fraction of loser's baseline vote transferred to gainer */
  rates: Record<string, Record<string, number>>;
}

/**
 * Solves a Sinkhorn / biproportional voter-flow matrix between net-losing and net-gaining
 * parties weighted by pairwise Turkish ideological corridor affinities.
 */
export function computeNationalCorridorFlowPlan(
  parentBaseShares: Record<string, number>,
  parentTargetShares: Record<string, number>,
  partyIds: string[],
  affinityFn?: (fromId: string, toId: string) => number
): CorridorFlowPlan {
  const losers: string[] = [];
  const gainers: string[] = [];
  const losses: Record<string, number> = {};
  const gains: Record<string, number> = {};

  for (const pid of partyIds) {
    const b = Math.max(0, parentBaseShares[pid] ?? 0);
    const t = Math.max(0, parentTargetShares[pid] ?? b);
    const delta = t - b;
    if (delta < -1e-4) {
      losers.push(pid);
      losses[pid] = -delta;
    } else if (delta > 1e-4) {
      gainers.push(pid);
      gains[pid] = delta;
    }
  }

  const rates: Record<string, Record<string, number>> = {};
  if (losers.length === 0 || gainers.length === 0) {
    return { losers, gainers, rates };
  }

  const resolveAffinity = affinityFn ?? getPartyCorridorAffinity;
  const matrix: number[][] = losers.map((l) =>
    gainers.map((g) => Math.max(1e-6, losses[l] * gains[g] * resolveAffinity(l, g)))
  );

  // 12 Sinkhorn / biproportional scaling iterations
  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < losers.length; i++) {
      let rowSum = 0;
      for (let j = 0; j < gainers.length; j++) rowSum += matrix[i][j];
      if (rowSum > 0) {
        const scale = losses[losers[i]] / rowSum;
        for (let j = 0; j < gainers.length; j++) matrix[i][j] *= scale;
      }
    }
    for (let j = 0; j < gainers.length; j++) {
      let colSum = 0;
      for (let i = 0; i < losers.length; i++) colSum += matrix[i][j];
      if (colSum > 0) {
        const scale = gains[gainers[j]] / colSum;
        for (let i = 0; i < losers.length; i++) matrix[i][j] *= scale;
      }
    }
  }

  for (let i = 0; i < losers.length; i++) {
    const l = losers[i];
    const bL = Math.max(0, parentBaseShares[l] ?? 0);
    rates[l] = {};
    if (bL <= 0.05) continue;
    for (let j = 0; j < gainers.length; j++) {
      const g = gainers[j];
      rates[l][g] = Math.min(0.98, Math.max(0, matrix[i][j] / bL));
    }
  }

  return { losers, gainers, rates };
}

/**
 * Applies a precomputed corridor flow plan to a single geographic unit (ilçe/district),
 * optionally blending with proxy geography for 0%-baseline / proxy-overridden parties.
 */
export function applyCorridorSwingToUnit(
  unitBaseShares: Record<string, number>,
  parentBaseShares: Record<string, number>,
  parentTargetShares: Record<string, number>,
  plan: CorridorFlowPlan,
  parties: PartyConfig[],
  getProxyShareFn: (shares: Record<string, number>, party: PartyConfig) => number
): Record<string, number> {
  const raw: Record<string, number> = {};
  for (const p of parties) {
    raw[p.id] = Math.max(0, unitBaseShares[p.id] ?? 0);
  }

  for (const l of plan.losers) {
    const lRates = plan.rates[l];
    if (!lRates) continue;
    const uL = Math.max(0, unitBaseShares[l] ?? 0);
    if (uL <= 0) continue;

    let outSum = 0;
    for (const g of plan.gainers) {
      outSum += lRates[g] ?? 0;
    }
    if (outSum <= 0) continue;

    const scale = outSum > 0.98 ? 0.98 / outSum : 1.0;
    const totalMoved = uL * outSum * scale;
    raw[l] = Math.max(0, raw[l] - totalMoved);

    for (const g of plan.gainers) {
      const r = (lRates[g] ?? 0) * scale;
      if (r > 0) {
        raw[g] = (raw[g] ?? 0) + uL * r;
      }
    }
  }

  // Blend proxy geography for 0%-baseline or proxy-overridden parties
  for (const p of parties) {
    const uBase = unitBaseShares[p.id] ?? 0;
    const pBase = parentBaseShares[p.id] ?? 0;
    const pTarget = parentTargetShares[p.id] ?? pBase;
    if (
      p.proxyWeights &&
      Object.keys(p.proxyWeights).length > 0 &&
      (p.useProxyOverride || (uBase <= 0.1 && pBase <= 0.1))
    ) {
      const uProxy = getProxyShareFn(unitBaseShares, p);
      const pProxy = getProxyShareFn(parentBaseShares, p);
      if (pProxy > 0.1) {
        const proxyEst = Math.max(0, pTarget * (uProxy / pProxy));
        raw[p.id] = Math.max(0, 0.5 * (raw[p.id] ?? 0) + 0.5 * proxyEst);
      }
    }
  }

  // Normalize to 100
  let sum = 0;
  for (const p of parties) {
    raw[p.id] = Math.max(0, raw[p.id] ?? 0);
    sum += raw[p.id];
  }
  if (sum <= 0) {
    const eq = parties.length > 0 ? 100 / parties.length : 0;
    for (const p of parties) raw[p.id] = eq;
    return raw;
  }
  for (const p of parties) {
    raw[p.id] = (raw[p.id] / sum) * 100;
  }
  return raw;
}
