import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const b61 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1961.json'), 'utf8'));
const b83 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1983.json'), 'utf8'));
const b87 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1987.json'), 'utf8'));
const b07 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline2007.json'), 'utf8'));
const refData = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/tr-1961-2007-referendums.json'), 'utf8'));

const TEMPLATE_BY_YEAR = {
  1961: b61,
  1982: b83,
  1987: b87,
  1988: b87,
  2007: b07,
};

const NAMES_BY_YEAR = {
  1961: { id: '1961_ref', nameTr: '1961 Anayasa Referandumu', nameEn: '1961 Constitutional Referendum' },
  1982: { id: '1982_ref', nameTr: '1982 Anayasa Referandumu', nameEn: '1982 Constitutional Referendum' },
  1987: { id: '1987_ref', nameTr: '1987 Anayasa Referandumu', nameEn: '1987 Constitutional Referendum' },
  1988: { id: '1988_ref', nameTr: '1988 Anayasa Referandumu', nameEn: '1988 Constitutional Referendum' },
  2007: { id: '2007_ref', nameTr: '2007 Anayasa Referandumu', nameEn: '2007 Constitutional Referendum' },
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

for (const year of [1961, 1982, 1987, 1988, 2007]) {
  const template = TEMPLATE_BY_YEAR[year];
  const yrRec = refData[year];
  if (!yrRec) throw new Error(`Missing ref data for ${year}`);

  // Group districts/provinces by ilId (each province is 1 unit in referendum)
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
  let natEvet = 0;
  let natHayir = 0;

  for (const prov of provinces) {
    const rec = yrRec.provinces[prov.id];
    if (!rec) throw new Error(`[${year}] Missing province ${prov.id} (${prov.name})`);
    const subIlceler = ilcelerByProv.get(prov.id) || [];
    const weights = subIlceler.map((i) => Math.max(1, i.registeredVoters || 1));
    const regAlloc = apportionInts(weights, rec.registeredVoters);

    const voteSum = rec.evet + rec.hayir;
    const evPct = voteSum > 0 ? Number(((rec.evet / voteSum) * 100).toFixed(6)) : 50;
    const haPct = Number((100 - evPct).toFixed(6));
    const turnoutPct = rec.registeredVoters > 0
      ? Number(Math.min(99.9, (rec.castVotes / rec.registeredVoters) * 100).toFixed(6))
      : 85;
    const validRatioPct = rec.castVotes > 0
      ? Number(Math.min(100, (voteSum / rec.castVotes) * 100).toFixed(6))
      : 100;

    natReg += rec.registeredVoters;
    natCast += rec.castVotes;
    natEvet += rec.evet;
    natHayir += rec.hayir;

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
        partyShares: { EVET: evPct, HAYIR: haPct },
        lat: base.lat,
        lng: base.lng,
      });
    }
  }

  const natTotal = natEvet + natHayir;
  const natEvetPct = natTotal > 0 ? Number(((natEvet / natTotal) * 100).toFixed(4)) : 50;
  const natHayirPct = Number((100 - natEvetPct).toFixed(4));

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
    nationalBaseShares: { EVET: natEvetPct, HAYIR: natHayirPct },
    nationalBaseTurnout: natReg > 0 ? Number(((natCast / natReg) * 100).toFixed(4)) : 85,
  };

  const outPath = path.join(ROOT, `src/data/baseline${year}Ref.json`);
  fs.writeFileSync(outPath, JSON.stringify(dataset), 'utf8');
  console.log(
    `Built baseline${year}Ref.json: ${provinces.length} provs, ${ilceler.length} ilceler | Evet=${natEvetPct.toFixed(2)}% Hayır=${natHayirPct.toFixed(2)}% | Turnout=${dataset.nationalBaseTurnout.toFixed(2)}%`
  );
}
