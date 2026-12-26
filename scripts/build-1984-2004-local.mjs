import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const b83 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1983.json'), 'utf8'));
const b87 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1987.json'), 'utf8'));
const b95 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1995.json'), 'utf8'));
const b99 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1999.json'), 'utf8'));
const b02 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline2002.json'), 'utf8'));
const localData = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/tr-1984-2004-local.json'), 'utf8'));

// 1994 had 76 provinces (pre-1995 KHK 550: Yalova->34, Karabük->67, Kilis->27)
const PROV_MERGE_1994 = { '77': '34', '78': '67', '79': '27' };
const ILCE_PROV_OVR_1994 = { '77-altinova': '41', '77-armutlu': '16', '78-eskipazar': '18', '78-ovacik': '18' };
const ILCE_MERGE_1994 = {
  '77-altinova': '41-karamursel',
  '77-armutlu': '16-gemlik',
  '77-ciftlikkoy': '77-merkez',
  '77-cinarcik': '77-merkez',
  '77-termal': '77-merkez',
  '79-elbeyli': '79-merkez',
  '79-musabeyli': '79-merkez',
  '79-polateli': '79-merkez',
};

function collapseTemplate1994(src) {
  const provinces = src.provinces
    .filter((p) => !PROV_MERGE_1994[p.id])
    .map((p) => ({ ...p, districtIds: [p.id] }));

  const groups = new Map();
  const order = [];
  for (const ilce of src.ilceler) {
    const targetId = ILCE_MERGE_1994[ilce.id] || ilce.id;
    const targetIl = ILCE_PROV_OVR_1994[ilce.id] || PROV_MERGE_1994[ilce.ilId] || ilce.ilId;
    if (!groups.has(targetId)) {
      groups.set(targetId, { base: ilce, ilId: targetIl, reg: 0 });
      order.push(targetId);
    }
    const g = groups.get(targetId);
    g.reg += ilce.registeredVoters || 0;
  }
  const ilceler = order.map((id) => {
    const g = groups.get(id);
    return { ...g.base, id, ilId: g.ilId, districtId: g.ilId, registeredVoters: g.reg };
  });
  return { provinces, ilceler };
}

const PARTIES_BY_YEAR = {
  2004: ['AKP', 'CHP', 'MHP', 'DP', 'SAADET', 'DEM', 'GP', 'ANAP', 'DSP', 'BBP', 'BTP', 'VP', 'IND', 'OTHER'],
  1999: ['DSP', 'MHP', 'SAADET', 'ANAP', 'DP', 'CHP', 'DEM', 'BBP', 'ODP', 'MP', 'VP', 'IND', 'OTHER'],
  1994: ['SAADET', 'ANAP', 'DP', 'SHP', 'DSP', 'MHP', 'CHP', 'BBP', 'MP', 'VP', 'IND', 'OTHER'],
  1989: ['CHP', 'DP', 'ANAP', 'SAADET', 'DSP', 'MHP', 'IDP', 'IND', 'OTHER'],
  1984: ['ANAP', 'SODEP', 'DP', 'HP', 'MDP', 'SAADET', 'IND', 'OTHER'],
};

const NAMES_BY_YEAR = {
  2004: { id: '2004_local', nameTr: '2004 Yerel Seçimi', nameEn: '2004 Local Election' },
  1999: { id: '1999_local', nameTr: '1999 Yerel Seçimi', nameEn: '1999 Local Election' },
  1994: { id: '1994_local', nameTr: '1994 Yerel Seçimi', nameEn: '1994 Local Election' },
  1989: { id: '1989_local', nameTr: '1989 Yerel Seçimi', nameEn: '1989 Local Election' },
  1984: { id: '1984_local', nameTr: '1984 Yerel Seçimi', nameEn: '1984 Local Election' },
};

function getTemplate(year) {
  if (year === 2004) return { provinces: b02.provinces, ilceler: b02.ilceler };
  if (year === 1999) return { provinces: b99.provinces, ilceler: b99.ilceler };
  if (year === 1994) return collapseTemplate1994(b95);
  if (year === 1989) return { provinces: b87.provinces, ilceler: b87.ilceler };
  return { provinces: b83.provinces, ilceler: b83.ilceler };
}

function apportionInts(weights, targetSum) {
  const n = weights.length;
  if (n === 0 || targetSum <= 0) return new Array(n).fill(0);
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

for (const year of [2004, 1999, 1994, 1989, 1984]) {
  const tmpl = getTemplate(year);
  const partyKeys = PARTIES_BY_YEAR[year];
  const allowedSet = new Set(partyKeys);
  const yrRec = localData[year];
  if (!yrRec) throw new Error(`Missing local data for ${year}`);

  const provinces = tmpl.provinces.map((p) => ({ ...p, districtIds: [p.id] }));
  const ilcelerByProv = new Map();
  for (const p of provinces) ilcelerByProv.set(p.id, []);
  for (const ilce of tmpl.ilceler) {
    if (!ilcelerByProv.has(ilce.ilId)) ilcelerByProv.set(ilce.ilId, []);
    ilcelerByProv.get(ilce.ilId).push(ilce);
  }

  const districts = [];
  const ilceler = [];
  let natReg = 0;
  let natCast = 0;
  const natVotes = {};
  for (const pk of partyKeys) natVotes[pk] = 0;

  for (const prov of provinces) {
    const rec = yrRec.provinces[prov.id];
    if (!rec) throw new Error(`[${year}] Missing province ${prov.id} (${prov.name})`);
    const subIlceler = ilcelerByProv.get(prov.id) || [];
    const weights = subIlceler.map((i) => Math.max(1, i.registeredVoters || 1));
    const regAlloc = apportionInts(weights, rec.registeredVoters);

    const bucketed = {};
    for (const pk of partyKeys) bucketed[pk] = 0;
    for (const [k, v] of Object.entries(rec.partyVotes)) {
      const target = allowedSet.has(k) ? k : 'OTHER';
      bucketed[target] += v;
    }

    const voteSum = Object.values(bucketed).reduce((a, b) => a + b, 0);
    const shares = {};
    for (const pk of partyKeys) {
      const v = bucketed[pk] || 0;
      shares[pk] = voteSum > 0 ? Number(((v / voteSum) * 100).toFixed(6)) : 0;
      natVotes[pk] += v;
    }

    const invalidVotes = rec.invalidVotes || 0;
    const castVotes = rec.validVotes + invalidVotes;
    const turnoutPct = rec.registeredVoters > 0
      ? Number(Math.min(99.5, (castVotes / rec.registeredVoters) * 100).toFixed(6))
      : 82;
    const validRatioPct = castVotes > 0
      ? Number(Math.min(100, (rec.validVotes / castVotes) * 100).toFixed(6))
      : 100;

    natReg += rec.registeredVoters;
    natCast += castVotes;

    districts.push({
      id: prov.id,
      name: prov.name,
      ilId: prov.id,
      mpCount: 0,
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
        validVoteRatio: validRatioPct,
        partyShares: shares,
        mayorPartyShares: shares,
        lat: base.lat,
        lng: base.lng,
      });
    }
  }

  const natTotal = Object.values(natVotes).reduce((a, b) => a + b, 0);
  const natShares = {};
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
    nationalBaseShares: natShares,
    mayorNationalBaseShares: natShares,
    nationalBaseTurnout: natReg > 0 ? Number(((natCast / natReg) * 100).toFixed(4)) : 82,
  };

  const outPath = path.join(ROOT, `src/data/baseline${year}Local.json`);
  fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
  console.log(
    `Built baseline${year}Local.json: ${provinces.length} provs, ${ilceler.length} ilceler |`,
    Object.fromEntries(
      Object.entries(natShares)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => [k, `${v.toFixed(2)}%`])
    )
  );
}
