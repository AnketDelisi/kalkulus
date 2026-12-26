import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const b61 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1961.json'), 'utf8'));
const b65 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1965.json'), 'utf8'));
const b73 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1973.json'), 'utf8'));
const senateData = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/tr-1961-1979-senate.json'), 'utf8'));

const TEMPLATE_BY_YEAR = {
  1961: b61,
  1964: b61,
  1966: b65,
  1968: b65,
  1973: b73,
  1975: b73,
  1977: b73,
  1979: b73,
};

const PARTIES_BY_YEAR = {
  1961: ['DP', 'CHP', 'MHP', 'YTP', 'IND', 'OTHER'],
  1964: ['DP', 'CHP', 'MHP', 'MP', 'YTP', 'IND', 'OTHER'],
  1966: ['DP', 'CHP', 'MP', 'YTP', 'TIP', 'MHP', 'IND', 'OTHER'],
  1968: ['DP', 'CHP', 'CGP', 'MP', 'TIP', 'MHP', 'IND', 'OTHER'],
  1973: ['CHP', 'DP', 'SAADET', 'DEMP', 'CGP', 'MHP', 'TBP', 'MP', 'IND', 'OTHER'],
  1975: ['CHP', 'DP', 'SAADET', 'DEMP', 'CGP', 'MHP', 'TBP', 'IND', 'OTHER'],
  1977: ['CHP', 'DP', 'SAADET', 'MHP', 'CGP', 'DEMP', 'TBP', 'TIP', 'IND', 'OTHER'],
  1979: ['DP', 'CHP', 'SAADET', 'MHP', 'CGP', 'TBP', 'TIP', 'IND', 'OTHER'],
};

const NAMES_BY_YEAR = {
  1961: { id: '1961_senate', nameTr: '1961 Cumhuriyet Senatosu Seçimi', nameEn: '1961 Senate Election' },
  1964: { id: '1964_senate', nameTr: '1964 Cumhuriyet Senatosu Seçimi', nameEn: '1964 Senate Election' },
  1966: { id: '1966_senate', nameTr: '1966 Cumhuriyet Senatosu Seçimi', nameEn: '1966 Senate Election' },
  1968: { id: '1968_senate', nameTr: '1968 Cumhuriyet Senatosu Seçimi', nameEn: '1968 Senate Election' },
  1973: { id: '1973_senate', nameTr: '1973 Cumhuriyet Senatosu Seçimi', nameEn: '1973 Senate Election' },
  1975: { id: '1975_senate', nameTr: '1975 Cumhuriyet Senatosu Seçimi', nameEn: '1975 Senate Election' },
  1977: { id: '1977_senate', nameTr: '1977 Cumhuriyet Senatosu Seçimi', nameEn: '1977 Senate Election' },
  1979: { id: '1979_senate', nameTr: '1979 Cumhuriyet Senatosu Seçimi', nameEn: '1979 Senate Election' },
};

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

for (const year of [1961, 1964, 1966, 1968, 1973, 1975, 1977, 1979]) {
  const template = TEMPLATE_BY_YEAR[year];
  const partyKeys = PARTIES_BY_YEAR[year];
  const yearRec = senateData[year];
  if (!yearRec) throw new Error(`Missing senate data for ${year}`);

  // Ensure every party key present in the data is captured (fold unlisted small parties into OTHER)
  const allowedSet = new Set(partyKeys);

  const provinces = template.provinces.map((p) => ({ ...p, districtIds: [p.id] }));
  const ilcelerByProv = new Map();
  for (const p of provinces) ilcelerByProv.set(p.id, []);
  for (const ilce of template.ilceler) {
    if (!ilcelerByProv.has(ilce.ilId)) ilcelerByProv.set(ilce.ilId, []);
    ilcelerByProv.get(ilce.ilId).push(ilce);
  }

  const districts = [];
  const ilceler = [];
  let natReg = 0;
  let natCast = 0;
  let natValid = 0;
  const natVotes = {};
  for (const pk of partyKeys) natVotes[pk] = 0;
  let votingProvs = 0;
  let totalSeats = 0;

  for (const prov of provinces) {
    const rec = yearRec.provinces[prov.id];
    const subIlceler = ilcelerByProv.get(prov.id) || [];

    if (!rec) {
      // Non-voting province in partial renewal cycle
      districts.push({
        id: prov.id,
        name: prov.name,
        ilId: prov.id,
        mpCount: 0,
        kontenjanSeats: 0,
        constituencyThresholdPct: 0,
      });
      for (const base of subIlceler) {
        ilceler.push({
          id: base.id,
          name: base.name,
          ilId: prov.id,
          districtId: prov.id,
          registeredVoters: 0,
          turnout: 0,
          validVoteRatio: 0,
          partyShares: {},
          lat: base.lat,
          lng: base.lng,
        });
      }
      continue;
    }

    votingProvs++;
    totalSeats += rec.seatCount;
    const weights = subIlceler.map((i) => Math.max(1, i.registeredVoters || 1));
    const regAlloc = apportionInts(weights, rec.registeredVoters);

    const bucketedVotes = {};
    for (const pk of partyKeys) bucketedVotes[pk] = 0;
    for (const [k, v] of Object.entries(rec.partyVotes)) {
      const targetKey = allowedSet.has(k) ? k : 'OTHER';
      bucketedVotes[targetKey] += v;
    }

    const voteSum = Object.values(bucketedVotes).reduce((a, b) => a + b, 0);
    const shares = {};
    for (const pk of partyKeys) {
      const v = bucketedVotes[pk] || 0;
      shares[pk] = voteSum > 0 ? Number(((v / voteSum) * 100).toFixed(6)) : 0;
      natVotes[pk] += v;
    }

    const invalidVotes = rec.invalidVotes || 0;
    const castVotes = rec.validVotes + invalidVotes;
    const turnoutPct = rec.registeredVoters > 0
      ? Number(Math.min(99.5, (castVotes / rec.registeredVoters) * 100).toFixed(6))
      : 80;
    const validRatioPct = castVotes > 0
      ? Number(Math.min(100, (rec.validVotes / castVotes) * 100).toFixed(6))
      : 100;

    natReg += rec.registeredVoters;
    natCast += castVotes;
    natValid += rec.validVotes;

    districts.push({
      id: prov.id,
      name: prov.name,
      ilId: prov.id,
      mpCount: rec.seatCount,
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
        validVoteRatio: validRatioPct,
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
    nationalBaseTurnout: natReg > 0 ? Number(((natCast / natReg) * 100).toFixed(4)) : 80,
    nationalBaseShares: natShares,
  };

  const outPath = path.join(ROOT, `src/data/baseline${year}Senate.json`);
  fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
  console.log(
    `Built baseline${year}Senate.json: ${votingProvs}/${provinces.length} voting provs, ${totalSeats} senators, ${ilceler.length} ilceler |`,
    Object.fromEntries(Object.entries(natShares).map(([k, v]) => [k, `${v.toFixed(2)}%`]))
  );
}
