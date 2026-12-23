import { ElectionMode, LocalBuffRule } from '../types/election';

/**
 * Returns true if the buff rule is enabled and has a non-neutral effect.
 */
export function isBuffRuleEffective(b: LocalBuffRule): boolean {
  if (!b.enabled) return false;
  if (b.effectType === 'multiplier') {
    const m = Number(b.multiplier);
    return Number.isFinite(m) && Math.abs(m - 1) >= 0.005;
  }
  return Math.abs(Number(b.bonusPp) || 0) >= 0.01;
}

/**
 * Returns enabled buff rules matching a specific unit in cascade order:
 * region -> province -> district -> ilce.
 */
export function resolveMatchingBuffs(
  buffs: LocalBuffRule[] | undefined,
  mode: ElectionMode,
  ilId: string,
  districtId: string | undefined,
  ilceId: string,
  region?: string
): LocalBuffRule[] {
  if (!buffs || buffs.length === 0) return [];
  const regionMatches: LocalBuffRule[] = [];
  const provMatches: LocalBuffRule[] = [];
  const distMatches: LocalBuffRule[] = [];
  const ilceMatches: LocalBuffRule[] = [];

  for (const b of buffs) {
    if (b.mode !== mode || !isBuffRuleEffective(b)) continue;
    if (b.unitType === 'region' && region && b.unitId === region) regionMatches.push(b);
    else if (b.unitType === 'province' && b.unitId === ilId) provMatches.push(b);
    else if (b.unitType === 'district' && districtId && b.unitId === districtId) distMatches.push(b);
    else if (b.unitType === 'ilce' && b.unitId === ilceId) ilceMatches.push(b);
  }

  return [...regionMatches, ...provMatches, ...distMatches, ...ilceMatches];
}

/**
 * Estimates an equivalent odds-ratio multiplier from a legacy additive ±pp shift
 * at a given base vote share percentage (rounded to 0.05 and clamped to [0.4, 2.5]).
 */
export function estimateMultiplierFromPp(bonusPp: number, baseSharePct = 20): number {
  const p = Math.max(0.02, Math.min(0.95, baseSharePct / 100));
  const pNext = Math.max(0.005, Math.min(0.98, p + bonusPp / 100));
  const m = (pNext / (1 - pNext)) / (p / (1 - p));
  const rounded = Math.round(m * 20) / 20;
  return Math.max(0.4, Math.min(2.5, rounded));
}

/**
 * Applies additive (+pp / -pp) or odds-ratio multiplier local strength buffs onto a
 * normalized share vector while keeping all shares in [0, 100] and summing strictly to 100.
 */
export function applyLocalBuffsToShares(
  baseShares: Record<string, number>,
  buffs: LocalBuffRule[],
  entityIds: string[]
): Record<string, number> {
  if (buffs.length === 0 || entityIds.length === 0) return baseShares;

  const shares: Record<string, number> = {};
  let initSum = 0;
  for (const id of entityIds) {
    const v = Math.max(0, Number(baseShares[id] ?? 0));
    shares[id] = v;
    initSum += v;
  }
  if (initSum <= 0) return baseShares;
  for (const id of entityIds) {
    shares[id] = (shares[id] / initSum) * 100;
  }

  for (const buff of buffs) {
    if (!isBuffRuleEffective(buff)) continue;
    if (shares[buff.targetId] === undefined) continue;

    const currentTarget = shares[buff.targetId];
    let requested = 0;

    if (buff.effectType === 'multiplier' && buff.multiplier !== undefined) {
      const m = Math.max(0.25, Math.min(4.0, Number(buff.multiplier)));
      const p = currentTarget / 100;
      if (p <= 0 || p >= 1) {
        requested = 0;
      } else {
        const nextTargetPct = ((p * m) / (p * m + (1 - p))) * 100;
        requested = nextTargetPct - currentTarget;
      }
    } else {
      requested = Number(buff.bonusPp) || 0;
    }

    if (Math.abs(requested) < 1e-9) continue;

    if (buff.sourceId && buff.sourceId !== buff.targetId && shares[buff.sourceId] !== undefined) {
      const currentSource = shares[buff.sourceId];
      const actualShift =
        requested > 0
          ? Math.min(requested, currentSource, 100 - currentTarget)
          : -Math.min(Math.abs(requested), currentTarget, 100 - currentSource);
      shares[buff.targetId] = Math.max(0, Math.min(100, currentTarget + actualShift));
      shares[buff.sourceId] = Math.max(0, Math.min(100, currentSource - actualShift));
      continue;
    }

    const nextTarget = Math.max(0, Math.min(99.5, currentTarget + requested));
    const othersSum = 100 - currentTarget;
    if (othersSum <= 0.001) continue;

    const scaleOthers = (100 - nextTarget) / othersSum;
    shares[buff.targetId] = nextTarget;
    for (const id of entityIds) {
      if (id === buff.targetId) continue;
      shares[id] = Math.max(0, shares[id] * scaleOthers);
    }
  }

  const finalSum = entityIds.reduce((s, id) => s + shares[id], 0);
  if (finalSum > 0 && Math.abs(finalSum - 100) > 1e-6) {
    for (const id of entityIds) {
      shares[id] = (shares[id] / finalSum) * 100;
    }
  }
  return shares;
}
