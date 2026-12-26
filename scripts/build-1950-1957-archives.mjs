import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const b61 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1961.json'), 'utf8'));
const official = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/tr-1950-1957-official.json'), 'utf8'));

// Exact historical province merges relative to 1961's 67-province map
const PROV_MERGE_BY_YEAR = {
  1957: {},
  1954: { '02': '44', '54': '41', '50': '51' }, // Adıyaman->Malatya, Sakarya->Kocaeli, Nevşehir->Niğde
  1950: { '02': '44', '54': '41', '50': '51', '64': '43' }, // + Uşak->Kütahya
};

const PARTIES_BY_YEAR = {
  1950: ['DP', 'CHP', 'MP', 'IND', 'OTHER'],
  1954: ['DP', 'CHP', 'CMP', 'KOYLU', 'IND', 'OTHER'],
  1957: ['DP', 'CHP', 'CMP', 'HP', 'IND', 'OTHER'],
};

const NAMES_BY_YEAR = {
  1950: { id: '1950_general', nameTr: '1950 Genel Seçimi', nameEn: '1950 General Election' },
  1954: { id: '1954_general', nameTr: '1954 Genel Seçimi', nameEn: '1954 General Election' },
  1957: { id: '1957_general', nameTr: '1957 Genel Seçimi', nameEn: '1957 General Election' },
};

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
  const rem = targetSum - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - floors[i], w: weights[i] }))
    .sort((a, b) => b.frac - a.frac || b.w - a.w || a.i - b.i);
  for (let k = 0; k < rem; k++) floors[order[k].i]++;
  return floors;
}

for (const year of [1950, 1954, 1957]) {
  const mergeMap = PROV_MERGE_BY_YEAR[year];
  const partyKeys = PARTIES_BY_YEAR[year];
  const yearOfficial = official[year];
  if (!yearOfficial) throw new Error(`Missing official data for ${year}`);

  // Group 1961 provinces & ilçeler into target historical provinces
  const provinces = b61.provinces
    .filter((p) => !mergeMap[p.id])
    .map((p) => ({ ...p, districtIds: [p.id] }));
  const validProvIds = new Set(provinces.map((p) => p.id));

  const ilcelerByProv = new Map();
  for (const pId of validProvIds) ilcelerByProv.set(pId, []);
  for (const ilce of b61.ilceler) {
    const targetIl = mergeMap[ilce.ilId] || ilce.ilId;
    if (!ilcelerByProv.has(targetIl)) ilcelerByProv.set(targetIl, []);
    ilcelerByProv.get(targetIl).push({ ...ilce, ilId: targetIl, districtId: targetIl });
  }

  const districts = [];
  const ilceler = [];
  let natReg = 0;
  let natValid = 0;
  const natVotes = {};
  for (const pk of partyKeys) natVotes[pk] = 0;

  for (const prov of provinces) {
    const rec = yearOfficial.provinces[prov.id];
    if (!rec) {
      throw new Error(`[${year}] Missing official province record for ${prov.id} (${prov.name})`);
    }
    const subIlceler = ilcelerByProv.get(prov.id) || [];
    const weights = subIlceler.map((i) => Math.max(1, i.registeredVoters || 1));
    const regAlloc = apportionInts(weights, rec.registeredVoters);

    const voteSum = Object.values(rec.partyVotes).reduce((a, b) => a + b, 0);
    const shares = {};
    for (const pk of partyKeys) {
      const v = rec.partyVotes[pk] || 0;
      shares[pk] = voteSum > 0 ? Number(((v / voteSum) * 100).toFixed(6)) : 0;
      natVotes[pk] += v;
    }

    const turnoutPct = rec.registeredVoters > 0
      ? Number(Math.min(99, (rec.validVotes / rec.registeredVoters) * 100).toFixed(6))
      : 88;
    natReg += rec.registeredVoters;
    natValid += rec.validVotes;

    districts.push({
      id: prov.id,
      name: prov.name,
      ilId: prov.id,
      mpCount: rec.mpCount,
      kontenjanSeats: 0,
      constituencyThresholdPct: 0,
    });

    for (let i = 0; i < subIlceler.length; i++) {
      const base = subIlceler[i];
      ilceler.push({
        id: base.id,
        name: base.name,
        ilId: prov.id,
        districtId: prov.id,
        registeredVoters: regAlloc[i],
        turnout: turnoutPct,
        validVoteRatio: 100,
        partyShares: shares,
        lat: base.lat,
        lng: base.lng,
      });
    }
  }

  const natShares = {};
  const natTotal = Object.values(natVotes).reduce((a, b) => a + b, 0);
  for (const pk of partyKeys) {
    natShares[pk] = natTotal > 0 ? Number(((natVotes[pk] / natTotal) * 100).toFixed(6)) : 0;
  }

  const dataset = {
    ...NAMES_BY_YEAR[year],
    provinces,
    districts,
    ilceler,
    abroad: {
      registeredVoters: 0,
      turnout: 0,
      validVoteRatio: 100,
      partyShares: {},
    },
    nationalBaseTurnout: natReg > 0 ? Number(((natValid / natReg) * 100).toFixed(4)) : 88,
    nationalBaseShares: natShares,
  };

  const outPath = path.join(ROOT, `src/data/baseline${year}.json`);
  fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
  console.log(
    `Built baseline${year}.json: ${provinces.length} provinces, ${districts.reduce((s, d) => s + d.mpCount, 0)} MPs, ${ilceler.length} ilceler |`,
    Object.fromEntries(Object.entries(natShares).map(([k, v]) => [k, `${v.toFixed(2)}%`]))
  );
}
