/**
 * Phase 1 reproducible historical ilce consolidation & 2018 Hakkari/Derecik data fix.
 *
 * Updates:
 *   - src/data/baseline2018.json      (973 -> 972: drops duplicate 30-derecik row)
 *   - src/data/baseline2018Pres.json  (973 -> 972: drops 30-derecik & IPF-rescales 4 real Hakkari ilceler)
 *   - src/data/baseline1999.json      (919 -> 917: KHK 584)
 *   - src/data/baseline1995.json      (919 -> 914: Law 4200 + KHK 584)
 *   - src/data/baseline1991.json      (919 -> 891: Law 3806 + Law 3949 + KHK 550 + Law 4200 + KHK 584)
 *   - src/data/baseline1987.json      (920 -> 646: Pre-Law 3392 through KHK 584, same-circle invariant)
 *
 * Usage: node scripts/apply-historical-ilce-merges.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  CUSTOM_DISTRICTS_1987,
  CUSTOM_DISTRICTS_1991,
  ILCE_MERGES_1987,
  ILCE_MERGES_1991,
  ILCE_MERGES_1995,
  ILCE_MERGES_1999,
  ILCE_RENAMES_1987,
  ILCE_RENAMES_1991,
  ILCE_RENAMES_1995,
  ILCE_RENAMES_1999,
} from '../src/data/historicalElectoralRegions.ts';

const DATA_DIR = path.resolve('src/data');
const GEO_ILCELER = JSON.parse(fs.readFileSync(path.resolve('public/tr-ilceler.geojson'), 'utf8'));
const GEO_ILCE_IDS = new Set(GEO_ILCELER.features.map((f) => f.properties.id));

const round4 = (n) => Math.round(n * 10000) / 10000;

function resolveTarget(id, mergeMap) {
  let cur = id;
  const seen = new Set([id]);
  while (mergeMap?.[cur] && !seen.has(mergeMap[cur]) && seen.size < 16) {
    cur = mergeMap[cur];
    seen.add(cur);
  }
  return cur;
}

function normalizeShares4(shares) {
  const keys = Object.keys(shares);
  const out = {};
  let sum = 0;
  for (const k of keys) {
    const v = Math.max(0, round4(shares[k] || 0));
    out[k] = v;
    sum += v;
  }
  if (keys.length > 0 && sum > 0) {
    const maxKey = keys.reduce((a, b) => (out[a] >= out[b] ? a : b));
    out[maxKey] = round4(Math.max(0, out[maxKey] + (100 - sum)));
  }
  return out;
}

function writeBaselineJson(filename, dataset) {
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, `${JSON.stringify(dataset)}\n`, 'utf8');
}

function assertGeoParity(label, ilceler, mergeMap) {
  const expectedGeoIds = new Set();
  for (const id of GEO_ILCE_IDS) {
    expectedGeoIds.add(resolveTarget(id, mergeMap));
  }
  const actualIds = new Set(ilceler.map((x) => x.id));
  if (actualIds.size !== ilceler.length) {
    throw new Error(`${label}: duplicate ilce IDs found`);
  }
  const missing = [...expectedGeoIds].filter((id) => !actualIds.has(id));
  const extra = [...actualIds].filter((id) => !expectedGeoIds.has(id));
  if (missing.length || extra.length) {
    throw new Error(
      `${label}: GeoJSON parity failed (missing=${missing.join(',')}, extra=${extra.join(',')})`
    );
  }
  for (const x of ilceler) {
    if (x.name === 'Merkez' && x.id.split('-')[0] !== x.ilId) {
      throw new Error(`${label}: prohibited Merkez name collision on ${x.id} in il=${x.ilId}`);
    }
  }
}

function fixBaseline2018General() {
  const ds = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'baseline2018.json'), 'utf8'));
  const filtered = ds.ilceler.filter((x) => x.id !== '30-derecik');
  if (filtered.length !== 972) {
    throw new Error(`baseline2018: expected 972 ilceler after dropping 30-derecik, got ${filtered.length}`);
  }
  const hakkariReg = filtered.filter((x) => x.ilId === '30').reduce((s, x) => s + x.registeredVoters, 0);
  if (hakkariReg !== 172840) {
    throw new Error(`baseline2018: expected Hakkari reg=172840, got ${hakkariReg}`);
  }
  const next = { ...ds, ilceler: filtered };
  assertGeoParity('baseline2018', next.ilceler, { '30-derecik': '30-semdinli' });
  writeBaselineJson('baseline2018.json', next);
  console.log(`baseline2018.json: ${ds.ilceler.length} -> ${next.ilceler.length} ilceler (Hakkari reg=${hakkariReg})`);
}

function fixBaseline2018Presidential() {
  const ds = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'baseline2018Pres.json'), 'utf8'));
  const hakkariRows = ds.ilceler.filter((x) => x.ilId === '30');
  const derecik = hakkariRows.find((x) => x.id === '30-derecik');
  if (!derecik) {
    assertGeoParity('baseline2018Pres', ds.ilceler, { '30-derecik': '30-semdinli' });
    console.log(`baseline2018Pres.json: already at ${ds.ilceler.length} ilceler`);
    return;
  }

  let origReg = 0;
  let origCast = 0;
  let origValid = 0;
  const origCandVotes = {};
  for (const row of hakkariRows) {
    const cast = row.registeredVoters * (row.turnout / 100);
    const valid = cast * (row.validVoteRatio / 100);
    origReg += row.registeredVoters;
    origCast += cast;
    origValid += valid;
    for (const [cid, pct] of Object.entries(row.partyShares)) {
      origCandVotes[cid] = (origCandVotes[cid] || 0) + (valid * pct) / 100;
    }
  }

  const realHakkari = hakkariRows.filter((x) => x.id !== '30-derecik');
  const realBaseReg = realHakkari.reduce((s, x) => s + x.registeredVoters, 0);

  // Largest-remainder integer allocation of registeredVoters summing to exact origReg (168,258)
  const scaledExact = realHakkari.map((row) => ({
    row,
    exact: (row.registeredVoters / realBaseReg) * origReg,
  }));
  const floored = scaledExact.map((item) => Math.floor(item.exact));
  let rem = origReg - floored.reduce((a, b) => a + b, 0);
  const remOrder = scaledExact
    .map((item, idx) => ({ idx, frac: item.exact - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < rem; i++) {
    floored[remOrder[i].idx] += 1;
  }

  const preScaledCast = realHakkari.reduce(
    (s, row, idx) => s + floored[idx] * (row.turnout / 100),
    0
  );
  const turnoutScale = origCast / preScaledCast;

  // Iterative Proportional Fitting (raking) on the 4 x 6 valid-vote matrix
  const candIds = Object.keys(origCandVotes);
  const rowValidTargets = realHakkari.map((row, idx) => {
    const t = Math.min(99.99, row.turnout * turnoutScale);
    return floored[idx] * (t / 100) * (row.validVoteRatio / 100);
  });
  const totalRowValid = rowValidTargets.reduce((a, b) => a + b, 0);
  const colTargets = Object.fromEntries(
    candIds.map((cid) => [cid, origCandVotes[cid] * (totalRowValid / origValid)])
  );

  let matrix = realHakkari.map((row, rIdx) => {
    const out = {};
    for (const cid of candIds) {
      out[cid] = Math.max(1e-6, ((row.partyShares[cid] || 0) / 100) * rowValidTargets[rIdx]);
    }
    return out;
  });

  for (let iter = 0; iter < 40; iter++) {
    // Scale columns to match Hakkari provincial candidate vote totals
    for (const cid of candIds) {
      const colSum = matrix.reduce((s, r) => s + r[cid], 0);
      if (colSum > 0) {
        const factor = colTargets[cid] / colSum;
        for (let rIdx = 0; rIdx < matrix.length; rIdx++) {
          matrix[rIdx][cid] *= factor;
        }
      }
    }
    // Scale rows to match each ilce's valid vote total
    for (let rIdx = 0; rIdx < matrix.length; rIdx++) {
      const rowSum = candIds.reduce((s, cid) => s + matrix[rIdx][cid], 0);
      if (rowSum > 0) {
        const factor = rowValidTargets[rIdx] / rowSum;
        for (const cid of candIds) {
          matrix[rIdx][cid] *= factor;
        }
      }
    }
  }

  const updatedById = new Map();
  realHakkari.forEach((row, rIdx) => {
    const rawShares = {};
    for (const cid of candIds) {
      rawShares[cid] = (matrix[rIdx][cid] / rowValidTargets[rIdx]) * 100;
    }
    updatedById.set(row.id, {
      ...row,
      registeredVoters: floored[rIdx],
      turnout: round4(Math.min(99.99, row.turnout * turnoutScale)),
      partyShares: normalizeShares4(rawShares),
    });
  });

  const nextIlceler = ds.ilceler
    .filter((x) => x.id !== '30-derecik')
    .map((x) => updatedById.get(x.id) || x);

  // Verify Hakkari totals & provincial shares preserved
  const newHakkari = nextIlceler.filter((x) => x.ilId === '30');
  const newReg = newHakkari.reduce((s, x) => s + x.registeredVoters, 0);
  if (newReg !== origReg) {
    throw new Error(`baseline2018Pres: Hakkari reg mismatch got=${newReg} exp=${origReg}`);
  }
  let newValid = 0;
  const newCandVotes = {};
  for (const row of newHakkari) {
    const v = row.registeredVoters * (row.turnout / 100) * (row.validVoteRatio / 100);
    newValid += v;
    for (const cid of candIds) {
      newCandVotes[cid] = (newCandVotes[cid] || 0) + (v * row.partyShares[cid]) / 100;
    }
  }
  for (const cid of candIds) {
    const oldPct = (origCandVotes[cid] / origValid) * 100;
    const newPct = (newCandVotes[cid] / newValid) * 100;
    if (Math.abs(oldPct - newPct) > 0.01) {
      throw new Error(`baseline2018Pres: Hakkari share drift on ${cid}: ${oldPct} -> ${newPct}`);
    }
  }

  const next = { ...ds, ilceler: nextIlceler };
  assertGeoParity('baseline2018Pres', next.ilceler, { '30-derecik': '30-semdinli' });
  writeBaselineJson('baseline2018Pres.json', next);
  console.log(
    `baseline2018Pres.json: ${ds.ilceler.length} -> ${next.ilceler.length} ilceler (Hakkari reg=${newReg}, valid=${Math.round(newValid)})`
  );
}

function aggregateBaselineFile({
  filename,
  mergeMap,
  renameMap,
  expectedCount,
  customDistricts = null,
}) {
  const ds = JSON.parse(fs.readFileSync(path.join(DATA_DIR, filename), 'utf8'));

  const customDistByIlce = new Map();
  if (customDistricts) {
    for (const c of customDistricts) {
      for (const id of c.ilceIds) customDistByIlce.set(id, c.id);
    }
  }

  // Record pre-merge district totals for exact conservation checks
  const preDistStats = new Map();
  for (const row of ds.ilceler) {
    const cast = row.registeredVoters * (row.turnout / 100);
    const valid = cast * (row.validVoteRatio / 100);
    if (!preDistStats.has(row.districtId)) {
      preDistStats.set(row.districtId, { reg: 0, valid: 0, partyVotes: {} });
    }
    const st = preDistStats.get(row.districtId);
    st.reg += row.registeredVoters;
    st.valid += valid;
    for (const [pid, pct] of Object.entries(row.partyShares)) {
      st.partyVotes[pid] = (st.partyVotes[pid] || 0) + (valid * pct) / 100;
    }
  }

  const groups = new Map();
  const order = [];
  for (const row of ds.ilceler) {
    const targetId = resolveTarget(row.id, mergeMap);
    if (!groups.has(targetId)) {
      groups.set(targetId, []);
      order.push(targetId);
    }
    groups.get(targetId).push(row);
  }

  const nextIlceler = [];
  for (const targetId of order) {
    const group = groups.get(targetId);
    const base = group.find((g) => g.id === targetId) || group[0];

    for (const child of group) {
      if (child.districtId !== base.districtId) {
        throw new Error(
          `${filename}: cross-circle merge ${child.id}(${child.districtId}) -> ${base.id}(${base.districtId})`
        );
      }
      if (child.ilId !== base.ilId) {
        throw new Error(
          `${filename}: cross-province merge ${child.id}(${child.ilId}) -> ${base.id}(${base.ilId})`
        );
      }
      if (customDistricts && customDistByIlce.get(child.id) !== customDistByIlce.get(base.id)) {
        throw new Error(`${filename}: custom circle mismatch ${child.id} -> ${base.id}`);
      }
    }

    const nextName = renameMap?.[targetId] || base.name;
    if (group.length === 1) {
      nextIlceler.push(nextName === base.name ? base : { ...base, name: nextName });
      continue;
    }

    let sumReg = 0;
    let sumCast = 0;
    let sumValid = 0;
    const weightedShares = {};
    for (const item of group) {
      const cast = item.registeredVoters * (item.turnout / 100);
      const valid = cast * (item.validVoteRatio / 100);
      sumReg += item.registeredVoters;
      sumCast += cast;
      sumValid += valid;
      for (const [pid, pct] of Object.entries(item.partyShares)) {
        weightedShares[pid] = (weightedShares[pid] || 0) + valid * pct;
      }
    }

    const rawMergedShares = {};
    for (const [pid, wSum] of Object.entries(weightedShares)) {
      rawMergedShares[pid] = sumValid > 0 ? wSum / sumValid : base.partyShares[pid] || 0;
    }

    nextIlceler.push({
      ...base,
      id: targetId,
      name: nextName,
      registeredVoters: Math.round(sumReg),
      turnout: sumReg > 0 ? round4((sumCast / sumReg) * 100) : base.turnout,
      validVoteRatio: sumCast > 0 ? round4((sumValid / sumCast) * 100) : base.validVoteRatio,
      partyShares: normalizeShares4(rawMergedShares),
    });
  }

  if (nextIlceler.length !== expectedCount) {
    throw new Error(`${filename}: expected ${expectedCount} ilceler, got ${nextIlceler.length}`);
  }

  // Verify exact conservation of district totals & party shares
  const postDistStats = new Map();
  for (const row of nextIlceler) {
    const cast = row.registeredVoters * (row.turnout / 100);
    const valid = cast * (row.validVoteRatio / 100);
    if (!postDistStats.has(row.districtId)) {
      postDistStats.set(row.districtId, { reg: 0, valid: 0, partyVotes: {} });
    }
    const st = postDistStats.get(row.districtId);
    st.reg += row.registeredVoters;
    st.valid += valid;
    for (const [pid, pct] of Object.entries(row.partyShares)) {
      st.partyVotes[pid] = (st.partyVotes[pid] || 0) + (valid * pct) / 100;
    }
  }

  for (const [distId, pre] of preDistStats.entries()) {
    const post = postDistStats.get(distId);
    if (!post) throw new Error(`${filename}: district ${distId} emptied after merge!`);
    if (post.reg !== pre.reg) {
      throw new Error(`${filename}: district ${distId} reg mismatch ${pre.reg} -> ${post.reg}`);
    }
    for (const pid of Object.keys(pre.partyVotes)) {
      const prePct = (pre.partyVotes[pid] / pre.valid) * 100;
      const postPct = ((post.partyVotes[pid] || 0) / post.valid) * 100;
      if (Math.abs(prePct - postPct) > 0.005) {
        throw new Error(`${filename}: district ${distId} share drift on ${pid}: ${prePct} -> ${postPct}`);
      }
    }
  }

  const next = { ...ds, ilceler: nextIlceler };
  assertGeoParity(filename, next.ilceler, mergeMap);
  writeBaselineJson(filename, next);
  console.log(`${filename}: ${ds.ilceler.length} -> ${next.ilceler.length} ilceler (verified 0-drift)`);
}

fixBaseline2018General();
fixBaseline2018Presidential();

aggregateBaselineFile({
  filename: 'baseline1999.json',
  mergeMap: ILCE_MERGES_1999,
  renameMap: ILCE_RENAMES_1999,
  expectedCount: 917,
});

aggregateBaselineFile({
  filename: 'baseline1995.json',
  mergeMap: ILCE_MERGES_1995,
  renameMap: ILCE_RENAMES_1995,
  expectedCount: 914,
});

aggregateBaselineFile({
  filename: 'baseline1991.json',
  mergeMap: ILCE_MERGES_1991,
  renameMap: ILCE_RENAMES_1991,
  expectedCount: 891,
  customDistricts: CUSTOM_DISTRICTS_1991,
});

aggregateBaselineFile({
  filename: 'baseline1987.json',
  mergeMap: ILCE_MERGES_1987,
  renameMap: ILCE_RENAMES_1987,
  expectedCount: 646,
  customDistricts: CUSTOM_DISTRICTS_1987,
});
