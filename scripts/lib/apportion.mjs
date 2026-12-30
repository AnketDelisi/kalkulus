/**
 * Hamilton (largest-remainder) integer apportioning.
 * Distributes `targetSum` integers proportionally to `weights` so the returned
 * array always sums to `Math.max(0, targetSum)` with deterministic tie-breaking.
 */
export function apportionInts(weights, targetSum) {
  const n = weights.length;
  if (n === 0) return [];
  if (targetSum <= 0) return new Array(n).fill(0);

  const totalW = weights.reduce((a, b) => a + b, 0);
  if (totalW <= 0) {
    const out = new Array(n).fill(0);
    for (let i = 0; i < targetSum; i++) out[i % n]++;
    return out;
  }

  const exact = weights.map((w) => (w / totalW) * targetSum);
  const floors = exact.map((e) => Math.floor(e));
  const rem = targetSum - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - floors[i], w: weights[i] }))
    .sort((a, b) => b.frac - a.frac || b.w - a.w || a.i - b.i);

  for (let k = 0; k < rem; k++) {
    floors[order[k].i]++;
  }
  return floors;
}

/**
 * Follows a chained boundary/entity merge map (`child -> parent -> ...`) safely
 * with cycle detection and optional max hop depth.
 */
export function resolveMerge(id, mergeMap, maxDepth = 32) {
  let cur = id;
  const seen = new Set([id]);
  while (mergeMap?.[cur] && !seen.has(mergeMap[cur]) && seen.size < maxDepth) {
    cur = mergeMap[cur];
    seen.add(cur);
  }
  return cur;
}
