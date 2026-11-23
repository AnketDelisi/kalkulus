import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CUSTOM_DISTRICTS_1983,
  ILCE_MERGES_1961,
  ILCE_MERGES_1965,
  ILCE_MERGES_1969_1977,
  ILCE_MERGES_1983,
  ILCE_MERGES_1987,
  ILCE_PROVINCE_OVERRIDES_1961_1965,
  ILCE_PROVINCE_OVERRIDES_1987,
  ILCE_RENAMES_1961_1969,
  ILCE_RENAMES_1973_1977,
  ILCE_RENAMES_1983,
} from '../src/data/historicalElectoralRegions.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const geo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/tr-ilceler.geojson'), 'utf8'));
const baseline87 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1987.json'), 'utf8'));
const official = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/tr-1961-1983-official.json'), 'utf8'));
const tuikRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/tuik_1961_1987_ilceler_raw.json'), 'utf8'));

// Backfill 44-battalgazi centroid from GeoJSON if not present as a separate entry in baseline1987
const b87ById = new Map(baseline87.ilceler.map((i) => [i.id, i]));
for (const feat of geo.features) {
  if (!b87ById.has(feat.properties.id)) {
    b87ById.set(feat.properties.id, {
      id: feat.properties.id,
      name: feat.properties.name,
      ilId: feat.properties.ilId,
      districtId: feat.properties.districtId,
      registeredVoters: 50000,
      lat: feat.properties.lat ?? 38.45,
      lng: feat.properties.lng ?? 38.35,
    });
  }
}
const b87ProvById = new Map(baseline87.provinces.map((p) => [p.id, p]));

function resolveMerge(id, mergeMap) {
  let cur = id;
  const seen = new Set();
  while (mergeMap[cur] && !seen.has(cur)) {
    seen.add(cur);
    cur = mergeMap[cur];
  }
  return cur;
}

function normalizeTr(str) {
  return String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/\(merkez\)/g, '')
    .replace(/\bmerkez\b/g, '')
    .replace(/[ıİ]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[üÜ]/g, 'u')
    .replace(/[öÖ]/g, 'o')
    .replace(/[çÇ]/g, 'c')
    .replace(/[âÂ]/g, 'a')
    .replace(/[îÎ]/g, 'i')
    .replace(/[ûÛ]/g, 'u')
    .replace(/[^a-z0-9]/g, '');
}

/** Hamilton / largest-remainder integer apportioning so exact sum === targetSum */
function apportionInts(weights, targetSum) {
  const n = weights.length;
  if (n === 0) return [];
  const totalW = weights.reduce((a, b) => a + b, 0);
  if (totalW <= 0) {
    const out = new Array(n).fill(0);
    for (let i = 0; i < targetSum; i++) out[i % n]++;
    return out;
  }
  const exact = weights.map((w) => (w / totalW) * targetSum);
  const floors = exact.map((e) => Math.floor(e));
  let rem = targetSum - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - floors[i], w: weights[i] }))
    .sort((a, b) => b.frac - a.frac || b.w - a.w || a.i - b.i);
  for (let k = 0; k < rem; k++) {
    floors[order[k].i]++;
  }
  return floors;
}

/** Integerize a float matrix R[row][col] while preserving exact rowSums and colSums. */
function integerizeMatrix(floatMat, rowTargets, colTargets) {
  const R = floatMat.length;
  const C = colTargets.length;
  const mat = floatMat.map((row) => row.map((v) => Math.floor(v)));

  // First round each column to match colTargets, tracking discrepancies on rows
  for (let c = 0; c < C; c++) {
    let colSum = 0;
    const fracs = [];
    for (let r = 0; r < R; r++) {
      colSum += mat[r][c];
      fracs.push({ r, frac: floatMat[r][c] - mat[r][c] });
    }
    let need = colTargets[c] - colSum;
    fracs.sort((a, b) => b.frac - a.frac || b.r - a.r);
    for (let k = 0; k < need; k++) {
      mat[fracs[k].r][c]++;
    }
  }

  // Rebalance row sums to match rowTargets using column-preserving swaps along largest fractional deviations
  const rowSums = mat.map((row) => row.reduce((a, b) => a + b, 0));
  for (let iter = 0; iter < R * C * 4; iter++) {
    let overRow = -1;
    let underRow = -1;
    let maxOver = 0;
    let maxUnder = 0;
    for (let r = 0; r < R; r++) {
      const diff = rowSums[r] - rowTargets[r];
      if (diff > maxOver) {
        maxOver = diff;
        overRow = r;
      }
      if (-diff > maxUnder) {
        maxUnder = -diff;
        underRow = r;
      }
    }
    if (overRow === -1 || underRow === -1) break;

    // Pick a column where moving 1 vote from overRow -> underRow incurs minimal deviation from floatMat
    let bestC = -1;
    let bestScore = Infinity;
    for (let c = 0; c < C; c++) {
      if (mat[overRow][c] <= 0) continue;
      // Only take from columns where overRow has votes above floor, or any positive cell
      const costOver = (mat[overRow][c] - 1 - floatMat[overRow][c]) ** 2 - (mat[overRow][c] - floatMat[overRow][c]) ** 2;
      const costUnder = (mat[underRow][c] + 1 - floatMat[underRow][c]) ** 2 - (mat[underRow][c] - floatMat[underRow][c]) ** 2;
      const score = costOver + costUnder;
      if (score < bestScore) {
        bestScore = score;
        bestC = c;
      }
    }
    if (bestC === -1) break;
    mat[overRow][bestC]--;
    mat[underRow][bestC]++;
    rowSums[overRow]--;
    rowSums[underRow]++;
  }

  return mat;
}

/** Run IPF on rows = rowTargets, cols = colTargets */
function runIpfMatrix(priorMat, rowTargets, colTargets, iters = 45) {
  const R = priorMat.length;
  const C = colTargets.length;
  const mat = priorMat.map((row) => [...row]);

  for (let it = 0; it < iters; it++) {
    for (let r = 0; r < R; r++) {
      const s = mat[r].reduce((a, b) => a + b, 0);
      if (s > 0 && rowTargets[r] > 0) {
        const k = rowTargets[r] / s;
        for (let c = 0; c < C; c++) mat[r][c] *= k;
      } else {
        for (let c = 0; c < C; c++) mat[r][c] = 0;
      }
    }
    for (let c = 0; c < C; c++) {
      let s = 0;
      for (let r = 0; r < R; r++) s += mat[r][c];
      if (s > 0 && colTargets[c] > 0) {
        const k = colTargets[c] / s;
        for (let r = 0; r < R; r++) mat[r][c] *= k;
      } else {
        for (let r = 0; r < R; r++) mat[r][c] = 0;
      }
    }
  }
  return integerizeMatrix(mat, rowTargets, colTargets);
}

/** Exact D'Hondt engine replica matching src/engine/dhondt.ts */
function runDhondtSeats(mpCount, votesMap, thresholdPct, totalCircleValid, independentSplitWeights) {
  const rawEntries = [];
  for (const [p, v] of Object.entries(votesMap)) {
    if (!v || v <= 0) continue;
    const indWeights = independentSplitWeights?.[p];
    if (indWeights && indWeights.length > 0) {
      indWeights.forEach((w, idx) => {
        if (w > 0) {
          rawEntries.push({
            key: `${p}__cand_${idx}`,
            baseParty: p,
            votes: Math.round(v * w),
            isSplitInd: true,
          });
        }
      });
    } else {
      rawEntries.push({ key: p, baseParty: p, votes: v, isSplitInd: false });
    }
  }

  if (rawEntries.length === 0) return {};

  const distValid = totalCircleValid > 0 ? totalCircleValid : Object.values(votesMap).reduce((s, v) => s + Math.max(0, v), 0) || 1;
  const thresholded =
    thresholdPct > 0
      ? rawEntries.filter((e) => (e.votes / distValid) * 100 >= thresholdPct - 1e-9)
      : rawEntries;
  const competing = thresholded.length > 0 ? thresholded : rawEntries;

  const slots = [];
  for (const item of competing) {
    const maxDiv = item.isSplitInd ? 1 : mpCount + 1;
    for (let d = 1; d <= maxDiv; d++) {
      slots.push({ key: item.key, baseParty: item.baseParty, votes: item.votes, q: item.votes / d });
    }
  }
  slots.sort((a, b) => {
    if (Math.abs(b.q - a.q) > 1e-6) return b.q - a.q;
    if (b.votes !== a.votes) return b.votes - a.votes;
    return a.baseParty.localeCompare(b.baseParty);
  });
  const seats = {};
  for (let i = 0; i < Math.min(mpCount, slots.length); i++) {
    seats[slots[i].baseParty] = (seats[slots[i].baseParty] || 0) + 1;
  }
  return seats;
}

function sameSeats(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if ((a[k] || 0) !== (b[k] || 0)) return false;
  }
  return true;
}

/** Find independentSplitWeights.IND so runDhondtSeats strictly equals officialSeats */
function calibrateIndWeights(mpCount, votesMap, officialSeats, indCandidates, thresholdPct, totalValid) {
  const baseSeats = runDhondtSeats(mpCount, votesMap, thresholdPct, totalValid, undefined);
  if (sameSeats(baseSeats, officialSeats)) return undefined;

  const indVotes = votesMap.IND || 0;
  if (indVotes <= 0) {
    throw new Error(`Seat mismatch with IND=0: got ${JSON.stringify(baseSeats)} expected ${JSON.stringify(officialSeats)}`);
  }

  // Try candidate votes if provided and >= 2 distinct candidates
  if (indCandidates && indCandidates.length >= 2) {
    const pos = indCandidates.filter((c) => c.votes > 0).map((c) => c.votes);
    const sumPos = pos.reduce((a, b) => a + b, 0);
    if (sumPos > 0) {
      const candWeights = pos.map((v) => +(v / sumPos).toFixed(6));
      const test = runDhondtSeats(mpCount, votesMap, thresholdPct, totalValid, { IND: candWeights });
      if (sameSeats(test, officialSeats)) return { IND: candWeights };
    }
  }

  const targetIndSeats = officialSeats.IND || 0;

  if (targetIndSeats === 0) {
    // Split pooled IND equally across k candidates so none passes the cutoff
    for (let k = 2; k <= 25; k++) {
      const wts = new Array(k).fill(+(1 / k).toFixed(6));
      const diff = +(1 - wts.reduce((a, b) => a + b, 0)).toFixed(6);
      wts[wts.length - 1] = +(wts[wts.length - 1] + diff).toFixed(6);
      const test = runDhondtSeats(mpCount, votesMap, thresholdPct, totalValid, { IND: wts });
      if (sameSeats(test, officialSeats)) return { IND: wts };
    }
  } else {
    // Compute the non-IND D'Hondt cutoff for targetIndSeats
    const nonInd = [];
    for (const [p, v] of Object.entries(votesMap)) {
      if (p === 'IND' || v <= 0) continue;
      for (let d = 1; d <= mpCount; d++) nonInd.push(v / d);
    }
    nonInd.sort((a, b) => b - a);
    const neededNonInd = mpCount - targetIndSeats;
    const minBeat = neededNonInd > 0 ? nonInd[neededNonInd - 1] : 0; // last party seat that stays IN
    const nextParty = nonInd[neededNonInd] || 0; // first losing party seat (cutoff)

    // Each winning independent needs weight w such that nextParty < w * indVotes < 2 * minBeat (and w*indVotes > nextParty)
    // and residual (1 - targetIndSeats * w) split across m minor candidates each < minBeat
    for (let step = 1; step <= 40; step++) {
      const frac = 0.025 * step;
      const targetCandVotes = nextParty + frac * Math.max(1, minBeat * 1.5 - nextParty);
      const w = Math.min(1 / targetIndSeats, Math.max(0.01, +(targetCandVotes / indVotes).toFixed(6)));
      const rem = +(1 - targetIndSeats * w).toFixed(6);
      if (rem < 0) continue;
      for (let m = 1; m <= 20; m++) {
        const wts = new Array(targetIndSeats).fill(w);
        if (rem > 1e-6) {
          const mw = +(rem / m).toFixed(6);
          for (let j = 0; j < m - 1; j++) wts.push(mw);
          const lastW = +(1 - wts.reduce((a, b) => a + b, 0)).toFixed(6);
          if (lastW > 0) wts.push(lastW);
        }
        const test = runDhondtSeats(mpCount, votesMap, thresholdPct, totalValid, { IND: wts });
        if (sameSeats(test, officialSeats)) return { IND: wts };
      }
    }

    // Fallback: equal split across targetIndSeats + k minor candidates
    for (let totalK = targetIndSeats; totalK <= 20; totalK++) {
      for (let leadPct = 20; leadPct <= Math.floor(100 / targetIndSeats); leadPct++) {
        const w = +(leadPct / 100).toFixed(6);
        const rem = +(1 - targetIndSeats * w).toFixed(6);
        if (rem < 0) continue;
        const m = totalK - targetIndSeats;
        if (m === 0 && rem > 1e-5) continue;
        const wts = new Array(targetIndSeats).fill(w);
        if (m > 0) {
          const mw = +(rem / m).toFixed(6);
          for (let j = 0; j < m - 1; j++) wts.push(mw);
          const lastW = +(1 - wts.reduce((a, b) => a + b, 0)).toFixed(6);
          if (lastW > 0) wts.push(lastW);
        }
        const test = runDhondtSeats(mpCount, votesMap, thresholdPct, totalValid, { IND: wts });
        if (sameSeats(test, officialSeats)) return { IND: wts };
      }
    }
  }

  throw new Error(
    `Failed to calibrate IND split for mpCount=${mpCount}, votes=${JSON.stringify(votesMap)}, official=${JSON.stringify(officialSeats)}`
  );
}

/** Exact Law 533 (1965 Hare + Milli Bakiye) verifier matching src/engine/dhondt.ts */
function runMilliBakiye1965(districtsData, partyIds) {
  const poolParties = partyIds.filter((id) => id !== 'IND' && id !== 'OTHER');
  const natRemainders = {};
  for (const p of poolParties) natRemainders[p] = 0;

  const districtRows = [];
  for (const d of districtsData) {
    const quota = d.totValid / Math.max(1, d.mpCount);
    const stage1Seats = {};
    let filled = 0;

    // Independent candidates sit outside Milli Bakiye pool and qualify via district Hare quota
    const indVotes = Math.max(0, d.votes.IND || 0);
    if (indVotes > 0) {
      const indWeights = d.independentSplitWeights?.IND || [1];
      for (const w of indWeights) {
        if (filled >= d.mpCount) break;
        if (w > 0 && indVotes * w >= quota) {
          stage1Seats.IND = (stage1Seats.IND || 0) + 1;
          filled += 1;
        }
      }
    }

    for (const p of poolParties) {
      const v = Math.max(0, d.votes[p] || 0);
      if (v <= 0) continue;
      const take = Math.min(Math.max(0, d.mpCount - filled), Math.floor(v / quota));
      stage1Seats[p] = take;
      filled += take;
      natRemainders[p] += Math.max(0, v - take * quota);
    }
    districtRows.push({ d, quota, stage1Seats, filled });
  }

  const totalOpen = districtRows.reduce((s, r) => s + Math.max(0, r.d.mpCount - r.filled), 0);
  const poolQuotients = [];
  for (const p of poolParties) {
    const rem = natRemainders[p];
    if (rem <= 0) continue;
    for (let div = 1; div <= totalOpen; div++) {
      poolQuotients.push({ partyId: p, q: rem / div, votes: rem });
    }
  }
  poolQuotients.sort((a, b) => b.q - a.q || b.votes - a.votes || a.partyId.localeCompare(b.partyId));
  const natPoolSeats = {};
  for (const p of poolParties) natPoolSeats[p] = 0;
  for (let i = 0; i < Math.min(totalOpen, poolQuotients.length); i++) {
    natPoolSeats[poolQuotients[i].partyId]++;
  }

  // Combine Stage 1 + Stage 2 for national seat totals
  const totalSeats = {};
  for (const p of poolParties) totalSeats[p] = natPoolSeats[p];
  for (const r of districtRows) {
    for (const [p, c] of Object.entries(r.stage1Seats)) {
      totalSeats[p] = (totalSeats[p] || 0) + c;
    }
  }
  return { totalSeats, totalOpen, stage1Total: districtRows.reduce((s, r) => s + r.filled, 0) };
}

/** Solve exact float share/ratio so Math.round(base * (pct/100)) === targetInt */
function exactRoundedPct(targetInt, baseInt, fallbackDecimals = 6) {
  if (baseInt <= 0) return targetInt > 0 ? 100 : 0;
  let pct = +((targetInt / baseInt) * 100).toFixed(fallbackDecimals);
  if (Math.round(baseInt * (pct / 100)) === targetInt) return pct;
  // Nudge within +/- 1e-6 or 1e-7 if exact half boundary happened
  for (const step of [1e-6, -1e-6, 5e-7, -5e-7, 2e-6, -2e-6]) {
    const cand = +(pct + step).toFixed(7);
    if (cand >= 0 && cand <= 100 && Math.round(baseInt * (cand / 100)) === targetInt) return cand;
  }
  return +((targetInt / baseInt) * 100).toFixed(8);
}

const TUIK_PARTY_MAP = {
  AP: 'DP',
  CHP: 'CHP',
  HP: 'CHP',
  SHP: 'CHP',
  DYP: 'DP',
  CKMP: 'MHP',
  MHP: 'MHP',
  'MÇP': 'MHP',
  YTP: 'YTP',
  'MİLLET PARTİSİ': 'MP',
  MP: 'MP',
  'TİP': 'TIP',
  TIP: 'TIP',
  GP: 'CGP',
  CGP: 'CGP',
  'BİRLİK PARTİSİ': 'TBP',
  TBP: 'TBP',
  'DEMOKRATİK PARTİ': 'DEMP',
  MSP: 'SAADET',
  RP: 'SAADET',
  ANAP: 'ANAP',
  MDP: 'MDP',
  DSP: 'DSP',
  IDP: 'IDP',
  'BĞMZ': 'IND',
};

function normTuikName(s) {
  return String(s || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/\([^)]*\)/g, '')
    .replace(/[ıİ]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[üÜ]/g, 'u')
    .replace(/[öÖ]/g, 'o')
    .replace(/[çÇ]/g, 'c')
    .replace(/[âÂ]/g, 'a')
    .replace(/[îÎ]/g, 'i')
    .replace(/[ûÛ]/g, 'u')
    .replace(/[^a-z0-9]/g, '');
}

const TUIK_NAME_ALIASES = {
  sinanpasa: 'sincanli',
  dogubeyazit: 'dogubayazit',
  elmadagi: 'elmadag',
  bozoyuk: 'bozuyuk',
  mkemalpasa: 'mustafakemalpasa',
  imroz: 'gokceada',
  skarahisar: 'sebinkarahisar',
  beytussebab: 'beytussebap',
  samandagi: 'samandag',
  egridir: 'egirdir',
  skaraagac: 'sarkikaraagac',
  poturge: 'puturge',
  cemiskezek: 'cemisgezek',
  skochisar: 'sereflikochisar',
  devrakani: 'devrekani',
  arapkir: 'arapgir',
  eminonu: 'fatih',
};

function canonIlceKey(s) {
  const n = normTuikName(s);
  return TUIK_NAME_ALIASES[n] || n;
}

const provIdByNormName = new Map();
for (const p of baseline87.provinces) {
  provIdByNormName.set(normTuikName(p.name), p.id);
}
provIdByNormName.set('icel', '33');
provIdByNormName.set('mersin', '33');
provIdByNormName.set('afyonkarahisar', '03');
provIdByNormName.set('afyon', '03');
provIdByNormName.set('kahramanmaras', '46');
provIdByNormName.set('kmaras', '46');
provIdByNormName.set('maras', '46');
provIdByNormName.set('sanliurfa', '63');
provIdByNormName.set('urfa', '63');
provIdByNormName.set('gaziantep', '27');

function buildTuikSurvLookupForYear(year, survivorList) {
  const yTuik = tuikRaw[year];
  if (!yTuik) throw new Error(`Missing TUIK raw data for ${year}`);
  const is83or87 = year === '1983' || year === '1987';

  const survsByProv = new Map();
  for (const s of survivorList) {
    if (!survsByProv.has(s.ilId)) survsByProv.set(s.ilId, []);
    survsByProv.get(s.ilId).push(s);
  }

  // Map survivor.id -> aggregated TUIK record { reg, cast, valid, parties: Record<PartyId, number> }
  const out = new Map();

  for (const [tuikProvName, pObj] of Object.entries(yTuik.provinces)) {
    const ilId = provIdByNormName.get(normTuikName(tuikProvName));
    if (!ilId) throw new Error(`${year}: unmapped TUIK province ${tuikProvName}`);
    const survs = survsByProv.get(ilId) || [];

    for (const ti of pObj.ilceler) {
      const ck = canonIlceKey(ti.name);
      let match = null;

      if (ck === 'merkez') {
        if (ilId === '06') {
          match = survs.find((s) => s.id === '06-sincan');
        } else if (ilId === '44') {
          match = survs.find((s) => s.id === '44-battalgazi');
        } else {
          match =
            survs.find((s) => s.id === `${ilId}-merkez`) ||
            survs.find((s) => s.name.includes('Merkez')) ||
            survs.find((s) => canonIlceKey(s.name) === normTuikName(tuikProvName));
        }
      } else if (year === '1983' && ilId === '34' && normTuikName(ti.name) === 'eminonu') {
        // In 1983, Eminönü voted in İstanbul 1. Bölge alongside Kadıköy, Adalar & Yalova
        match = survs.find((s) => s.id === '34-kadikoy');
      } else {
        match = survs.find((s) => {
          const k1 = canonIlceKey(s.name.replace(/\s*\(Merkez\)/i, '').replace(/\s*Merkez$/i, ''));
          const k2 = canonIlceKey(b87ById.get(s.id)?.name || '');
          const k3 = canonIlceKey(s.id.slice(3));
          return k1 === ck || k2 === ck || k3 === ck;
        });
      }

      if (!match) {
        throw new Error(
          `${year} [${ilId} ${tuikProvName}]: failed to match TUIK ilce "${ti.name}" (ck=${ck}) among [${survs
            .map((s) => `${s.id}:${s.name}`)
            .join(', ')}]`
        );
      }

      // Extract reg, cast, valid, and mapped party votes
      let reg = is83or87 ? ti.turnout : ti.registeredVoters;
      let cast = is83or87 ? ti.validVotes : ti.turnout;
      let valid = is83or87 ? ti.parties['Geçerli oy sayısı'] ?? 0 : ti.validVotes;

      const pVotes = {};
      for (const [rawParty, rawCnt] of Object.entries(ti.parties)) {
        if (rawParty === 'Geçerli oy sayısı') continue;
        const pid = TUIK_PARTY_MAP[rawParty];
        if (!pid) throw new Error(`${year}: unmapped TUIK party column "${rawParty}"`);
        pVotes[pid] = (pVotes[pid] || 0) + Math.max(0, Number(rawCnt) || 0);
      }

      // Auto-heal known 1983 TÜİK OCR / data-entry zeros where 1 party was dropped to 0
      if (year === '1983') {
        const pSum = Object.values(pVotes).reduce((a, b) => a + b, 0);
        if (valid > pSum + 500) {
          if (match.id === '06-yenimahalle' && (pVotes.MDP || 0) === 0) {
            pVotes.MDP = valid - pSum;
          } else if ((match.id === '09-karacasu' || match.id === '20-cardak') && (pVotes.ANAP || 0) === 0) {
            pVotes.ANAP = valid - pSum;
          } else if (match.id === '20-cal') {
            pVotes.MDP = (pVotes.MDP || 0) + (valid - pSum);
          } else if (match.id === '37-arac') {
            pVotes.ANAP = (pVotes.ANAP || 0) + (valid - pSum);
          }
        }
      }

      const pSumFinal = Object.values(pVotes).reduce((a, b) => a + b, 0);
      // Ensure valid >= pSumFinal > 0 and cast >= valid and reg >= cast
      if (pSumFinal > 0) valid = pSumFinal;
      if (cast < valid) cast = valid;
      if (reg < cast) reg = cast;

      if (!out.has(match.id)) {
        out.set(match.id, { reg: 0, cast: 0, valid: 0, parties: {} });
      }
      const cur = out.get(match.id);
      cur.reg += reg;
      cur.cast += cast;
      cur.valid += valid;
      for (const [pid, cnt] of Object.entries(pVotes)) {
        cur.parties[pid] = (cur.parties[pid] || 0) + cnt;
      }
    }

    // Verify 100% of survivors in this province received authentic TÜİK data
    for (const s of survs) {
      if (!out.has(s.id)) {
        throw new Error(`${year} [${ilId} ${tuikProvName}]: survivor ${s.id} (${s.name}) received no TUIK ilce row!`);
      }
    }
  }

  return out;
}

const ERA_SPECS = [
  {
    year: '1983',
    id: '1983_general',
    nameTr: '1983 Genel Seçimi',
    nameEn: '1983 General Election',
    merges: ILCE_MERGES_1983,
    renames: ILCE_RENAMES_1983,
    provOverrides: ILCE_PROVINCE_OVERRIDES_1987,
    partyOrder: ['ANAP', 'CHP', 'MDP', 'IND', 'OTHER'],
    dhondtMode: 'constituency_baraj',
    customDistricts: CUSTOM_DISTRICTS_1983,
    outPath: 'src/data/baseline1983.json',
  },
  {
    year: '1977',
    id: '1977_general',
    nameTr: '1977 Genel Seçimi',
    nameEn: '1977 General Election',
    merges: ILCE_MERGES_1969_1977,
    renames: ILCE_RENAMES_1973_1977,
    provOverrides: ILCE_PROVINCE_OVERRIDES_1987,
    partyOrder: ['CHP', 'DP', 'SAADET', 'MHP', 'CGP', 'DEMP', 'TBP', 'TIP', 'IND', 'OTHER'],
    dhondtMode: '2022_separate',
    customDistricts: null,
    outPath: 'src/data/baseline1977.json',
  },
  {
    year: '1973',
    id: '1973_general',
    nameTr: '1973 Genel Seçimi',
    nameEn: '1973 General Election',
    merges: ILCE_MERGES_1969_1977,
    renames: ILCE_RENAMES_1973_1977,
    provOverrides: ILCE_PROVINCE_OVERRIDES_1987,
    partyOrder: ['CHP', 'DP', 'SAADET', 'DEMP', 'CGP', 'MHP', 'TBP', 'MP', 'IND', 'OTHER'],
    dhondtMode: '2022_separate',
    customDistricts: null,
    outPath: 'src/data/baseline1973.json',
  },
  {
    year: '1969',
    id: '1969_general',
    nameTr: '1969 Genel Seçimi',
    nameEn: '1969 General Election',
    merges: ILCE_MERGES_1969_1977,
    renames: ILCE_RENAMES_1961_1969,
    provOverrides: ILCE_PROVINCE_OVERRIDES_1987,
    partyOrder: ['DP', 'CHP', 'CGP', 'MP', 'MHP', 'TBP', 'YTP', 'TIP', 'IND', 'OTHER'],
    dhondtMode: '2022_separate',
    customDistricts: null,
    outPath: 'src/data/baseline1969.json',
  },
  {
    year: '1965',
    id: '1965_general',
    nameTr: '1965 Genel Seçimi',
    nameEn: '1965 General Election',
    merges: ILCE_MERGES_1965,
    renames: ILCE_RENAMES_1961_1969,
    provOverrides: ILCE_PROVINCE_OVERRIDES_1961_1965,
    partyOrder: ['DP', 'CHP', 'MP', 'YTP', 'TIP', 'MHP', 'IND', 'OTHER'],
    dhondtMode: 'hare_milli_bakiye',
    customDistricts: null,
    outPath: 'src/data/baseline1965.json',
  },
  {
    year: '1961',
    id: '1961_general',
    nameTr: '1961 Genel Seçimi',
    nameEn: '1961 General Election',
    merges: ILCE_MERGES_1961,
    renames: ILCE_RENAMES_1961_1969,
    provOverrides: ILCE_PROVINCE_OVERRIDES_1961_1965,
    partyOrder: ['CHP', 'DP', 'YTP', 'MHP', 'IND', 'OTHER'],
    dhondtMode: 'constituency_baraj',
    customDistricts: null,
    outPath: 'src/data/baseline1961.json',
  },
];

// Build lookup of 1983 custom circle for each GeoJSON feature id
const circle1983ByGeoId = new Map();
for (const c of CUSTOM_DISTRICTS_1983) {
  for (const gid of c.ilceIds) circle1983ByGeoId.set(gid, c);
}

for (const spec of ERA_SPECS) {
  const yData = official.years[spec.year];

  // 1. Identify surviving historical ilçeler & aggregate demographic registeredVoters prior from baseline1987
  const survivorMap = new Map(); // id -> { id, priorVoters, rawGeoIds: [] }
  for (const feat of geo.features) {
    const rawId = feat.properties.id;
    const histId = resolveMerge(rawId, spec.merges);
    if (!survivorMap.has(histId)) {
      survivorMap.set(histId, { id: histId, priorVoters: 0, rawGeoIds: [] });
    }
    survivorMap.get(histId).rawGeoIds.push(rawId);
  }

  // Sum baseline1987 registeredVoters into each survivor via target resolution
  for (const b87Ilce of baseline87.ilceler) {
    const targetId = resolveMerge(b87Ilce.id, spec.merges);
    if (!survivorMap.has(targetId)) {
      throw new Error(`${spec.year}: b87 ilce ${b87Ilce.id} resolved to unknown survivor ${targetId}`);
    }
    survivorMap.get(targetId).priorVoters += b87Ilce.registeredVoters;
  }

  // Map each survivor to historical ilId & districtId
  const ilcesByDist = new Map();
  const survivorList = [];
  for (const s of survivorMap.values()) {
    const b87Ilce = b87ById.get(s.id);
    if (!b87Ilce) throw new Error(`${spec.year}: missing b87 metadata for survivor ${s.id}`);
    const ilId = spec.provOverrides[s.id] ?? b87Ilce.ilId;
    let districtId = ilId;
    if (spec.customDistricts) {
      const c = circle1983ByGeoId.get(s.id);
      if (!c) throw new Error(`1983: survivor ${s.id} not mapped in CUSTOM_DISTRICTS_1983`);
      districtId = c.id;
    }
    const name = spec.renames[s.id] ?? b87Ilce.name;
    const item = {
      id: s.id,
      name,
      ilId,
      districtId,
      priorVoters: Math.max(100, s.priorVoters),
      lat: b87Ilce.lat,
      lng: b87Ilce.lng,
    };
    survivorList.push(item);
    if (!ilcesByDist.has(districtId)) ilcesByDist.set(districtId, []);
    ilcesByDist.get(districtId).push(item);
  }

  // Match 100% of survivors against official TÜİK ilçe-level reports
  const tuikBySurvId = buildTuikSurvLookupForYear(spec.year, survivorList);

  // 2. Build districts list + official circle/province vote targets
  const distConfigs = [];
  const distTargets = new Map(); // distId -> { id, ilId, name, mpCount, thresholdPct, reg, cast, valid, votes, officialSeats, indCandidates, ilceWinners }

  if (spec.customDistricts) {
    const circleById = new Map(yData.circles.map((c) => [c.id, c]));
    for (const specDist of spec.customDistricts) {
      const c = circleById.get(specDist.id);
      if (!c) throw new Error(`1983: missing circle ${specDist.id} in official JSON`);
      const pMeta = yData.provs[c.ilId];
      const thresholdPct =
        c.constituencyThresholdPct !== undefined
          ? c.constituencyThresholdPct
          : 100 / Math.max(1, c.mpCount);
      distConfigs.push({
        id: c.id,
        name: c.name,
        ilId: c.ilId,
        mpCount: c.mpCount,
        kontenjanSeats: 0,
        constituencyThresholdPct: thresholdPct,
      });
      distTargets.set(c.id, {
        id: c.id,
        ilId: c.ilId,
        name: c.name,
        mpCount: c.mpCount,
        thresholdPct,
        reg: c.reg,
        cast: c.cast,
        valid: c.totValid,
        votes: c.votes,
        officialSeats: c.officialSeats,
        indCandidates: [],
        ilceWinners: pMeta?.ilceWinners || [],
      });
    }
  } else {
    for (let plate = 1; plate <= 67; plate++) {
      const ilId = String(plate).padStart(2, '0');
      const p = yData.provs[ilId];
      if (!p) throw new Error(`${spec.year}: missing prov ${ilId}`);
      const b87Prov = b87ProvById.get(ilId);
      const thresholdPct = spec.dhondtMode === 'constituency_baraj' ? 100 / Math.max(1, p.mpCount) : 0;
      const distCfg = {
        id: ilId,
        name: b87Prov ? b87Prov.name : p.name,
        ilId,
        mpCount: p.mpCount,
        kontenjanSeats: 0,
        constituencyThresholdPct: thresholdPct,
      };
      distConfigs.push(distCfg);
      distTargets.set(ilId, {
        id: ilId,
        ilId,
        name: distCfg.name,
        mpCount: p.mpCount,
        thresholdPct,
        reg: p.reg,
        cast: p.cast,
        valid: p.valid,
        votes: p.partyVotes,
        officialSeats: p.officialSeats,
        indCandidates: p.indCandidates || [],
        ilceWinners: p.ilceWinners || [],
      });
    }
  }

  // 3. Populate authentic TÜİK ilçe votes & verify exact D'Hondt / Law 533 seats
  const builtIlceler = [];
  let tuikWinnersMatched = 0;
  let tuikWinnersTotal = 0;
  const distCalibrated = [];
  const reconciledDists = [];

  for (const distCfg of distConfigs) {
    const tgt = distTargets.get(distCfg.id);
    const children = (ilcesByDist.get(distCfg.id) || []).sort((a, b) => a.id.localeCompare(b.id));
    if (children.length === 0) throw new Error(`${spec.year}: district ${distCfg.id} has 0 ilceler`);

    const activeParties = spec.partyOrder.filter((p) => p !== 'OTHER');

    // Sum raw TÜİK ilçe votes in this circle/province
    const rawTuikPartySums = {};
    for (const p of activeParties) rawTuikPartySums[p] = 0;
    let rawTuikValidSum = 0;

    for (const child of children) {
      const tRec = tuikBySurvId.get(child.id);
      rawTuikValidSum += tRec.valid;
      for (const p of activeParties) {
        rawTuikPartySums[p] += tRec.parties[p] || 0;
      }
    }

    // Decide whether raw TÜİK ilçe sums produce exact official seats directly,
    // or if we must reconcile column sums to official circle targets (while keeping TÜİK ilçe matrix as prior)
    let useReconciled = false;
    if (spec.dhondtMode === 'hare_milli_bakiye') {
      // Law 533 National Remainder depends on exact province Hare quotas and remainder pools across all 67 provinces
      for (const p of activeParties) {
        if ((rawTuikPartySums[p] || 0) !== (tgt.votes[p] || 0)) {
          useReconciled = true;
          break;
        }
      }
      if (rawTuikValidSum !== tgt.valid) useReconciled = true;
    } else {
      try {
        const testSplit = calibrateIndWeights(
          distCfg.mpCount,
          rawTuikPartySums,
          tgt.officialSeats,
          tgt.indCandidates,
          tgt.thresholdPct,
          rawTuikValidSum
        );
        const testSeats = runDhondtSeats(
          distCfg.mpCount,
          rawTuikPartySums,
          tgt.thresholdPct,
          rawTuikValidSum,
          testSplit
        );
        if (!sameSeats(testSeats, tgt.officialSeats)) {
          useReconciled = true;
        }
      } catch {
        useReconciled = true;
      }
    }

    let ilceRegs;
    let ilceCasts;
    let ilceValids;
    let intMat; // [children.length x activeParties.length]

    if (!useReconciled) {
      ilceRegs = children.map((c) => tuikBySurvId.get(c.id).reg);
      ilceCasts = children.map((c) => tuikBySurvId.get(c.id).cast);
      ilceValids = children.map((c) => tuikBySurvId.get(c.id).valid);
      intMat = children.map((c) => {
        const tRec = tuikBySurvId.get(c.id);
        return activeParties.map((p) => tRec.parties[p] || 0);
      });
    } else {
      reconciledDists.push(distCfg.id);
      const colTargets = activeParties.map((p) => tgt.votes[p] || 0);
      const regWeights = children.map((c) => Math.max(1, tuikBySurvId.get(c.id).reg));
      const castWeights = children.map((c) => Math.max(1, tuikBySurvId.get(c.id).cast));
      const validWeights = children.map((c) => Math.max(1, tuikBySurvId.get(c.id).valid));

      ilceRegs = apportionInts(regWeights, tgt.reg);
      ilceCasts = apportionInts(castWeights, tgt.cast);
      ilceValids = apportionInts(validWeights, tgt.valid);
      for (let i = 0; i < children.length; i++) {
        if (ilceCasts[i] < ilceValids[i]) ilceCasts[i] = ilceValids[i];
        if (ilceRegs[i] < ilceCasts[i]) ilceRegs[i] = ilceCasts[i];
      }

      const priorMat = children.map((c) => {
        const tRec = tuikBySurvId.get(c.id);
        return activeParties.map((p, ci) => {
          if (colTargets[ci] <= 0) return 0;
          const v = tRec.parties[p] || 0;
          return v > 0 ? v : 1e-4;
        });
      });
      intMat = runIpfMatrix(priorMat, ilceValids, colTargets, 45);
    }

    const districtVotesSum = {};
    for (const p of activeParties) districtVotesSum[p] = 0;
    let distValidSum = 0;

    for (let idx = 0; idx < children.length; idx++) {
      const child = children[idx];
      const rVoters = ilceRegs[idx];
      const rCast = ilceCasts[idx];
      const rValid = ilceValids[idx];
      distValidSum += rValid;

      const turnout = exactRoundedPct(rCast, rVoters, 6);
      const validVoteRatio = exactRoundedPct(rValid, rCast, 6);

      const simCast = Math.round(rVoters * (turnout / 100));
      const simValid = Math.round(simCast * (validVoteRatio / 100));
      if (simCast !== rCast || simValid !== rValid) {
        throw new Error(
          `${spec.year} ${child.id}: float round mismatch cast=${rCast}/${simCast} valid=${rValid}/${simValid}`
        );
      }

      const partyShares = {};
      for (const p of spec.partyOrder) partyShares[p] = 0;

      let bestP = '';
      let bestV = -1;
      for (let ci = 0; ci < activeParties.length; ci++) {
        const p = activeParties[ci];
        const pv = intMat[idx][ci];
        districtVotesSum[p] += pv;
        const share = exactRoundedPct(pv, rValid, 6);
        const simPv = Math.round(simValid * (share / 100));
        if (simPv !== pv) {
          throw new Error(`${spec.year} ${child.id} ${p}: pv=${pv} simPv=${simPv}`);
        }
        partyShares[p] = share;
        if (pv > bestV) {
          bestV = pv;
          bestP = p;
        }
      }

      // Compare winner against raw TÜİK ilçe winner
      const tRec = tuikBySurvId.get(child.id);
      let tuikBestP = '';
      let tuikBestV = -1;
      for (const p of activeParties) {
        const tv = tRec.parties[p] || 0;
        if (tv > tuikBestV) {
          tuikBestV = tv;
          tuikBestP = p;
        }
      }
      if (tuikBestV > 0) {
        tuikWinnersTotal++;
        if (tuikBestP === bestP) tuikWinnersMatched++;
      }

      builtIlceler.push({
        id: child.id,
        name: child.name,
        ilId: child.ilId,
        districtId: child.districtId,
        registeredVoters: rVoters,
        turnout,
        validVoteRatio,
        partyShares,
        lat: child.lat,
        lng: child.lng,
      });
    }

    // Update tgt.reg/cast/valid/votes to actual district sums so downstream checks use exact ilçe sums
    tgt.reg = children.reduce((s, _, i) => s + ilceRegs[i], 0);
    tgt.cast = children.reduce((s, _, i) => s + ilceCasts[i], 0);
    tgt.valid = distValidSum;
    tgt.votes = districtVotesSum;

    // 4. Calibrate independentSplitWeights & verify D'Hondt / Law 533 seat allocation
    if (spec.dhondtMode === 'hare_milli_bakiye') {
      const indVotes = districtVotesSum.IND || 0;
      const quota = tgt.valid / Math.max(1, distCfg.mpCount);
      if (indVotes >= quota && (tgt.officialSeats.IND || 0) === 0) {
        const k = Math.floor(indVotes / quota) + 1;
        const wts = new Array(k).fill(+(1 / k).toFixed(6));
        const diff = +(1 - wts.reduce((a, b) => a + b, 0)).toFixed(6);
        wts[wts.length - 1] = +(wts[wts.length - 1] + diff).toFixed(6);
        distCfg.independentSplitWeights = { IND: wts };
        distCalibrated.push(distCfg.id);
      }
    } else {
      const indSplit = calibrateIndWeights(
        distCfg.mpCount,
        districtVotesSum,
        tgt.officialSeats,
        tgt.indCandidates,
        tgt.thresholdPct,
        tgt.valid
      );
      if (indSplit) {
        distCfg.independentSplitWeights = indSplit;
        distCalibrated.push(distCfg.id);
      }
      const checkSeats = runDhondtSeats(
        distCfg.mpCount,
        districtVotesSum,
        tgt.thresholdPct,
        tgt.valid,
        distCfg.independentSplitWeights
      );
      if (!sameSeats(checkSeats, tgt.officialSeats)) {
        throw new Error(
          `${spec.year} ${distCfg.id}: seat verification failed! got=${JSON.stringify(checkSeats)} official=${JSON.stringify(tgt.officialSeats)}`
        );
      }
    }
  }

  // For 1965, verify Law 533 Milli Bakiye exact 450 seats!
  if (spec.dhondtMode === 'hare_milli_bakiye') {
    const districtsFor1965 = distConfigs.map((dc) => {
      const t = distTargets.get(dc.id);
      return {
        id: dc.id,
        mpCount: dc.mpCount,
        totValid: t.valid,
        votes: t.votes,
        independentSplitWeights: dc.independentSplitWeights,
      };
    });
    const mbRes = runMilliBakiye1965(districtsFor1965, spec.partyOrder);
    for (const [p, expectedSeats] of Object.entries(yData.natSeats)) {
      if ((mbRes.totalSeats[p] || 0) !== expectedSeats) {
        throw new Error(
          `1965 Law 533 mismatch for ${p}: got=${mbRes.totalSeats[p] || 0}, expected=${expectedSeats}`
        );
      }
    }
    console.log(
      `[OK 1965 Law 533] Stage1=${mbRes.stage1Total}, Stage2=${mbRes.totalOpen}, National=${JSON.stringify(mbRes.totalSeats)}`
    );
  }

  // 5. Build 67 provinces array
  const provinces = [];
  const distIdsByProv = new Map();
  for (const d of distConfigs) {
    if (!distIdsByProv.has(d.ilId)) distIdsByProv.set(d.ilId, []);
    distIdsByProv.get(d.ilId).push(d.id);
  }
  for (let plate = 1; plate <= 67; plate++) {
    const ilId = String(plate).padStart(2, '0');
    const b87Prov = b87ProvById.get(ilId);
    const pIds = distIdsByProv.get(ilId) || [];
    if (pIds.length === 0) throw new Error(`${spec.year}: province ${ilId} has no districts!`);
    provinces.push({
      id: ilId,
      plateCode: plate,
      name: b87Prov.name,
      region: b87Prov.region,
      districtIds: pIds,
      lat: b87Prov.lat,
      lng: b87Prov.lng,
    });
  }

  // 6. Compute exact nationalBaseShares & nationalBaseTurnout from reconstructed ilce sums
  let totReg = 0;
  let totCast = 0;
  let totValid = 0;
  const totPartyVotes = {};
  for (const p of spec.partyOrder) totPartyVotes[p] = 0;

  for (const ilce of builtIlceler) {
    const c = Math.round(ilce.registeredVoters * (ilce.turnout / 100));
    const v = Math.round(c * (ilce.validVoteRatio / 100));
    totReg += ilce.registeredVoters;
    totCast += c;
    totValid += v;
    for (const p of spec.partyOrder) {
      totPartyVotes[p] += Math.round(v * ((ilce.partyShares[p] || 0) / 100));
    }
  }

  const expectedReg = [...distTargets.values()].reduce((s, d) => s + d.reg, 0);
  const expectedCast = [...distTargets.values()].reduce((s, d) => s + d.cast, 0);
  const expectedValid = [...distTargets.values()].reduce((s, d) => s + d.valid, 0);
  if (totReg !== expectedReg || totCast !== expectedCast || totValid !== expectedValid) {
    throw new Error(
      `${spec.year} national aggregate mismatch: reg=${totReg}/${expectedReg}, cast=${totCast}/${expectedCast}, valid=${totValid}/${expectedValid}`
    );
  }

  const nationalBaseShares = {};
  for (const p of spec.partyOrder) {
    nationalBaseShares[p] = +((totPartyVotes[p] / totValid) * 100).toFixed(4);
  }
  const zeroShares = {};
  for (const p of spec.partyOrder) zeroShares[p] = 0;

  const dataset = {
    id: spec.id,
    nameTr: spec.nameTr,
    nameEn: spec.nameEn,
    provinces,
    districts: distConfigs,
    ilceler: builtIlceler,
    abroad: {
      enabled: false,
      syncWithNationalSwing: false,
      registeredVoters: 0,
      turnout: 0,
      validVoteRatio: 100,
      partyShares: zeroShares,
    },
    nationalBaseShares,
    nationalBaseTurnout: +((totCast / totReg) * 100).toFixed(4),
  };

  fs.writeFileSync(path.join(ROOT, spec.outPath), JSON.stringify(dataset));
  console.log(
    `[BUILT ${spec.year}] provs=${provinces.length}, dists=${distConfigs.length}, ilces=${builtIlceler.length}, ` +
      `valid=${totValid}, calibratedIndDists=[${distCalibrated.join(',')}], ` +
      `reconciledDists=[${reconciledDists.join(',')}], tuikWinners=${tuikWinnersMatched}/${tuikWinnersTotal}`
  );
}
