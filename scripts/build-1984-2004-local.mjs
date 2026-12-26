import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const b83 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1983.json'), 'utf8'));
const b91 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1991.json'), 'utf8'));
const b95 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1995.json'), 'utf8'));
const b99 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline1999.json'), 'utf8'));
const b02 = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/baseline2002.json'), 'utf8'));
const localIlceData = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/tr-1984-2004-local-ilceler.json'), 'utf8'));

// Extract exact 1989-1990 merge & province-override maps directly from historicalElectoralRegions.ts
const histSrc = fs.readFileSync(path.join(ROOT, 'src/data/historicalElectoralRegions.ts'), 'utf8');
function pickHistObj(name) {
  const m = histSrc.match(new RegExp(`export const ${name}[^=]*=\\s*(\\{[\\s\\S]*?\\});`));
  if (!m) throw new Error(`Missing ${name} in historicalElectoralRegions.ts`);
  return Function(`return (${m[1]})`)();
}
const LAW_3647_1990 = pickHistObj('LAW_3647_1990_MERGES');
const LAW_3644_1990 = pickHistObj('LAW_3644_1990_MERGES');
const LAW_3578_1989 = pickHistObj('LAW_3578_1989_MERGES');
const ILCE_PROV_OVR_1987 = pickHistObj('ILCE_PROVINCE_OVERRIDES_1987');
const PROV_MERGE_1989 = {
  '81': '14', '80': '01', '79': '27', '78': '67', '77': '34', '76': '36', '75': '36',
  '74': '67', '73': '56', '72': '56', '71': '06', '70': '42', '69': '29', '68': '51',
};
const ILCE_MERGE_1989_FROM_91 = { ...LAW_3647_1990, ...LAW_3644_1990, ...LAW_3578_1989 };

function resolveMerge(id, map) {
  let cur = id;
  const seen = new Set();
  while (map[cur] && !seen.has(cur)) {
    seen.add(cur);
    cur = map[cur];
  }
  return cur;
}

function collapseTemplate1989(src) {
  const provinces = src.provinces
    .filter((p) => !PROV_MERGE_1989[p.id])
    .map((p) => ({ ...p, districtIds: [p.id] }));
  const groups = new Map();
  const order = [];
  for (const ilce of src.ilceler) {
    const targetId = resolveMerge(ilce.id, ILCE_MERGE_1989_FROM_91);
    const targetIl = ILCE_PROV_OVR_1987[targetId] || ILCE_PROV_OVR_1987[ilce.id] || PROV_MERGE_1989[ilce.ilId] || ilce.ilId;
    if (!groups.has(targetId)) {
      groups.set(targetId, { base: ilce.id === targetId ? ilce : null, fallback: ilce, ilId: targetIl, reg: 0 });
      order.push(targetId);
    }
    const g = groups.get(targetId);
    if (ilce.id === targetId) g.base = ilce;
    g.reg += ilce.registeredVoters || 0;
  }
  const ilceler = order.map((id) => {
    const g = groups.get(id);
    const b = g.base || g.fallback;
    return { ...b, id, ilId: g.ilId, districtId: g.ilId, registeredVoters: g.reg };
  });
  return { provinces, ilceler };
}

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

function normTr(s) {
  return String(s || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[ıİ]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[üÜ]/g, 'u')
    .replace(/[öÖ]/g, 'o')
    .replace(/[çÇ]/g, 'c')
    .replace(/[âÂîÎûÛ]/g, (m) => ({ â: 'a', Â: 'a', î: 'i', Î: 'i', û: 'u', Û: 'u' }[m]))
    .replace(/[^a-z0-9]/g, '');
}

// Historical ilçe name aliases (modern normalized key -> alternative Wikipedia heading keys)
const ALIASES = {
  sincanli: ['sinanpasa', 'sincanli'],
  sinanpasa: ['sincanli', 'sinanpasa'],
  kazan: ['kahramankazan', 'kazan'],
  kahramankazan: ['kazan', 'kahramankazan'],
  yenihisar: ['didim', 'yenihisar'],
  didim: ['yenihisar', 'didim'],
  eyupsultan: ['eyup', 'eyupsultan'],
  eyup: ['eyupsultan', 'eyup'],
  buyukorhan: ['orhan', 'buyukorhan'],
  dogubayazit: ['dogubeyazit', 'dogubayazit'],
  dogubeyazit: ['dogubayazit', 'dogubeyazit'],
  marmaraereglisi: ['marmaraeregli', 'marmaraereglisi'],
  sereflikochisar: ['sereflikochisar', 'kochisar'],
  bozuyuk: ['bozhuyuk', 'bozuyuk'],
  yenipazar: ['yenipazar'],
  pazar: ['pazar'],
  onikişubat: ['kahramanmaras', 'maras', 'merkez'],
  onikisubat: ['kahramanmaras', 'maras', 'merkez'],
  dulkadiroglu: ['kahramanmaras', 'maras', 'merkez'],
  demre: ['kale', 'demre'],
  '19mayis': ['ondokuzmayis', '19mayis'],
  ondokuzmayis: ['ondokuzmayis', '19mayis'],
  artuklu: ['mardin', 'artuklu', 'merkez'],
  mardin: ['mardin', 'artuklu', 'merkez'],
  eyyubiye: ['sanliurfa', 'urfa', 'merkez'],
  haliliye: ['sanliurfa', 'urfa', 'merkez'],
  karakopru: ['sanliurfa', 'urfa', 'merkez'],
  ipekyolu: ['van', 'merkez'],
  tusba: ['van', 'merkez'],
  antakya: ['hatay', 'antakya', 'merkez'],
  defne: ['hatay', 'antakya', 'merkez'],
  adapazari: ['sakarya', 'adapazari', 'merkez'],
  izmit: ['kocaeli', 'izmit', 'merkez'],
  pamukkale: ['denizli', 'merkez'],
  merkezefendi: ['denizli', 'merkez'],
  yunusemre: ['manisa', 'merkez'],
  sehzadeler: ['manisa', 'merkez'],
  karesi: ['balikesir', 'merkez'],
  altieylul: ['balikesir', 'merkez'],
  altinordu: ['ordu', 'merkez'],
  ortahisar: ['trabzon', 'merkez'],
  suleymanpasa: ['tekirdag', 'merkez'],
  mentese: ['mugla', 'merkez'],
  efeler: ['aydin', 'merkez'],
  muratpasa: ['antalya', 'merkez'],
  konyaalti: ['antalya', 'merkez'],
  kepez: ['antalya', 'merkez'],
  sur: ['diyarbakir', 'merkez'],
  yakutiye: ['erzurum', 'merkez'],
  odunpazari: ['eskisehir', 'merkez'],
  tepebasi: ['eskisehir', 'merkez'],
  sahinbey: ['gaziantep', 'merkez'],
  sehitkamil: ['gaziantep', 'merkez'],
  akdeniz: ['mersin', 'icel', 'merkez'],
  toroslar: ['mersin', 'icel', 'merkez'],
  yenisehir: ['mersin', 'icel', 'diyarbakir', 'merkez'],
  mezitli: ['mersin', 'icel', 'merkez'],
  kocasinan: ['kayseri', 'merkez'],
  melikgazi: ['kayseri', 'merkez'],
  meram: ['konya', 'merkez'],
  selcuklu: ['konya', 'merkez'],
  karatay: ['konya', 'merkez'],
  ilkadim: ['samsun', 'merkez'],
  atakum: ['samsun', 'merkez'],
  canik: ['samsun', 'merkez'],
  tekkekoy: ['samsun', 'merkez'],
  battalgazi: ['malatya', 'eskimalatya', 'merkez'],
  yesilyurt: ['malatya', 'yesilyurt', 'merkez'],
  osmangazi: ['bursa', 'merkez'],
  yildirim: ['bursa', 'merkez'],
  nilufer: ['bursa', 'merkez'],
  konak: ['izmir', 'merkez'],
  bornova: ['izmir', 'bornova'],
  karsiyaka: ['izmir', 'karsiyaka'],
  seyhan: ['adana', 'seyhan', 'merkez'],
  yuregir: ['adana', 'yuregir', 'merkez'],
  cankaya: ['ankara', 'cankaya', 'merkez'],
  altindag: ['ankara', 'altindag', 'merkez'],
  kecioren: ['ankara', 'kecioren', 'merkez'],
  yenimahalle: ['ankara', 'yenimahalle', 'merkez'],
  mamak: ['ankara', 'mamak', 'merkez'],
  eminonu: ['fatih', 'eminonu'],
  fatih: ['fatih', 'eminonu'],
  bahcelievler: ['bakirkoy', 'bahcelievler'],
  bagcilar: ['bakirkoy', 'bagcilar'],
  avcilar: ['kucukcekmece', 'avcilar'],
  gungoren: ['bakirkoy', 'gungoren'],
  esenler: ['bakirkoy', 'esenler'],
  sultanbeyli: ['kartal', 'sultanbeyli'],
  pendik: ['kartal', 'pendik'],
  umraniye: ['uskudar', 'umraniye'],
  tuzla: ['kartal', 'tuzla'],
  maltepe: ['kartal', 'maltepe'],
  bayrampasa: ['eyup', 'bayrampasa'],
  kagithane: ['sisli', 'kagithane'],
  buyukcekmece: ['catalca', 'buyukcekmece'],
  kucukcekmece: ['bakirkoy', 'kucukcekmece'],
  beykoz: ['beykoz'],
  korkuteli: ['korkuteli'],
  uluborlu: ['uluborlu'],
  akkus: ['akkus'],
  altinyayla: ['altinyayla', 'dirmil'],
  akkisla: ['akkisla'],
  koyulhisar: ['koyulhisar'],
  seydisehir: ['seydisehir'],
  beysehir: ['beysehir'],
  alaca: ['alaca'],
  alacati: ['alacati'],
  kucukkuyu: ['kucukkuyu'],
  ozalp: ['ozalp'],
  eruh: ['eruh'],
  pervari: ['pervari'],
  siirt: ['siirt', 'merkez'],
  icel: ['mersin', 'icel', 'merkez'],
  mersin: ['mersin', 'icel', 'merkez'],
  afyon: ['afyonkarahisar', 'afyon', 'merkez'],
  afyonkarahisar: ['afyonkarahisar', 'afyon', 'merkez'],
  sanliurfa: ['sanliurfa', 'urfa', 'merkez'],
  urfa: ['sanliurfa', 'urfa', 'merkez'],
  kahramanmaras: ['kahramanmaras', 'maras', 'merkez'],
  maras: ['kahramanmaras', 'maras', 'merkez'],
  mardinemin: ['mardin'],
  cizre: ['cizre'],
  idil: ['idil'],
  silopi: ['silopi'],
  beytussebap: ['beytussebap'],
  uludere: ['uludere'],
  baskale: ['baskale'],
  gurpinar: ['gurpinar'],
  gezgor: ['gevas'],
  gevas: ['gevas'],
  catak: ['catak'],
  muradiye: ['muradiye'],
  saray: ['saray'],
  yuksekova: ['yuksekova'],
  semdinli: ['semdinli'],
  cukurca: ['cukurca'],
  kilis: ['kilis', 'merkez'],
  karabuk: ['karabuk', 'merkez'],
  yalova: ['yalova', 'merkez'],
  duzce: ['duzce', 'merkez'],
  osmaniye: ['osmaniye', 'merkez'],
  bartin: ['bartin', 'merkez'],
  ardahan: ['ardahan', 'merkez'],
  igdir: ['igdir', 'merkez'],
  sirnak: ['sirnak', 'merkez'],
  batman: ['batman', 'merkez'],
  kirikkale: ['kirikkale', 'merkez'],
  karaman: ['karaman', 'merkez'],
  bayburt: ['bayburt', 'merkez'],
  aksaray: ['aksaray', 'merkez'],
  // Handle metro ilçeler whose old name had a slightly different spelling
  kars: ['kars', 'merkez'],
  artvin: ['artvin', 'merkez'],
  bolu: ['bolu', 'merkez'],
  izmir: ['izmir', 'merkez'],
  istanbul: ['istanbul', 'merkez'],
  ankara: ['ankara', 'merkez'],
  adana: ['adana', 'merkez'],
  bursa: ['bursa', 'merkez'],
  aydin: ['aydin', 'merkez'],
  mugla: ['mugla', 'merkez'],
  tekirdag: ['tekirdag', 'merkez'],
  balikesir: ['balikesir', 'merkez'],
  manisa: ['manisa', 'merkez'],
  denizli: ['denizli', 'merkez'],
  trabzon: ['trabzon', 'merkez'],
  ordu: ['ordu', 'merkez'],
  sakarya: ['sakarya', 'adapazari', 'merkez'],
  kocaeli: ['kocaeli', 'izmit', 'merkez'],
  hatay: ['hatay', 'antakya', 'merkez'],
  gaziantep: ['gaziantep', 'merkez'],
  kayseri: ['kayseri', 'merkez'],
  konya: ['konya', 'merkez'],
  samsun: ['samsun', 'merkez'],
  erzurum: ['erzurum', 'merkez'],
  diyarbakir: ['diyarbakir', 'merkez'],
  antalya: ['antalya', 'merkez'],
  eskisehir: ['eskisehir', 'merkez'],
  malatya: ['malatya', 'merkez'],
  van: ['van', 'merkez'],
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
  if (year === 1989) return collapseTemplate1989(b91);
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

function computeShares(rawPartyVotes, partyKeys, allowedSet) {
  const bucketed = {};
  for (const pk of partyKeys) bucketed[pk] = 0;
  for (const [k, v] of Object.entries(rawPartyVotes || {})) {
    const target = allowedSet.has(k) ? k : 'OTHER';
    bucketed[target] += v;
  }
  const voteSum = Object.values(bucketed).reduce((a, b) => a + b, 0);
  const shares = {};
  for (const pk of partyKeys) {
    const v = bucketed[pk] || 0;
    shares[pk] = voteSum > 0 ? Number(((v / voteSum) * 100).toFixed(6)) : 0;
  }
  return { shares, bucketed, voteSum };
}

function matchIlce(baseIlce, provName, scrapedIlceler) {
  const map = new Map();
  for (const item of scrapedIlceler) {
    const k = normTr(item.name);
    if (!map.has(k)) map.set(k, item);
  }

  const slugNorm = normTr(baseIlce.id.split('-').slice(1).join(''));
  const nameNorm = normTr(baseIlce.name);
  const provNorm = normTr(provName);

  const candidates = new Set([nameNorm, slugNorm]);
  if (nameNorm === 'merkez' || slugNorm === 'merkez') {
    candidates.add('merkez');
    candidates.add(provNorm);
    for (const a of ALIASES[provNorm] || []) candidates.add(a);
  }
  if (baseIlce.id === '77-merkez') candidates.add('yalova');
  if (baseIlce.id === '79-merkez') candidates.add('kilis');
  if (baseIlce.id === '71-merkez') candidates.add('kirikkale');
  if (baseIlce.id === '70-merkez') candidates.add('karaman');
  if (baseIlce.id === '41-i-zmit') { candidates.add('izmit'); candidates.add('kocaeli'); }
  if (baseIlce.id === '55-i-lkadim') { candidates.add('ilkadim'); candidates.add('samsun'); }
  if (baseIlce.id === '54-adapazari') { candidates.add('adapazari'); candidates.add('sakarya'); }
  for (const a of ALIASES[nameNorm] || []) candidates.add(a);
  for (const a of ALIASES[slugNorm] || []) candidates.add(a);

  for (const c of candidates) {
    if (map.has(c)) return map.get(c);
  }

  // Fuzzy fallback: prefix match for headings like "Merkez (Adıyaman)" or "Sincanlı (Sinanpaşa)"
  for (const item of scrapedIlceler) {
    const kn = normTr(item.name);
    for (const c of candidates) {
      if (c.length >= 4 && (kn.startsWith(c) || kn.includes(c))) {
        return item;
      }
    }
  }
  return null;
}

for (const year of [2004, 1999, 1994, 1989, 1984]) {
  const tmpl = getTemplate(year);
  const partyKeys = PARTIES_BY_YEAR[year];
  const allowedSet = new Set(partyKeys);
  const yrRec = localIlceData[year];
  if (!yrRec) throw new Error(`Missing local ilce data for ${year}`);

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

  let matchedCount = 0;
  const unmatched = [];

  const provincesOut = [];
  for (const prov of provinces) {
    const pWrap = yrRec.provinces[prov.id];
    if (!pWrap) throw new Error(`[${year}] Missing province ${prov.id} (${prov.name})`);
    const provRec = pWrap.province;
    const scrapedList = pWrap.ilceler || [];

    const { shares: provShares, bucketed: provBucketed } = computeShares(provRec.partyVotes, partyKeys, allowedSet);
    provincesOut.push({ ...prov, mayorPartyShares: provShares });
    for (const pk of partyKeys) natVotes[pk] += provBucketed[pk] || 0;

    const provInvalid = provRec.invalidVotes || 0;
    const provCast = provRec.validVotes + provInvalid;
    const provTurnout = provRec.registeredVoters > 0
      ? Number(Math.min(99.5, (provCast / provRec.registeredVoters) * 100).toFixed(6))
      : 82;
    const provValidRatio = provCast > 0
      ? Number(Math.min(100, (provRec.validVotes / provCast) * 100).toFixed(6))
      : 100;

    natReg += provRec.registeredVoters;
    natCast += provCast;

    const subIlceler = ilcelerByProv.get(prov.id) || [];
    const weights = subIlceler.map((i) => Math.max(1, i.registeredVoters || 1));
    const fallbackRegAlloc = apportionInts(weights, provRec.registeredVoters);

    districts.push({
      id: prov.id,
      name: prov.name,
      ilId: prov.id,
      mpCount: 0,
    });

    for (let i = 0; i < subIlceler.length; i++) {
      const base = subIlceler[i];
      const hit = matchIlce(base, prov.name, scrapedList);

      if (hit) {
        matchedCount++;
        const { shares } = computeShares(hit.partyVotes, partyKeys, allowedSet);
        const inv = hit.invalidVotes || 0;
        const cast = hit.validVotes + inv;
        const turnout = hit.registeredVoters > 0
          ? Number(Math.min(99.5, (cast / hit.registeredVoters) * 100).toFixed(6))
          : provTurnout;
        const validRatio = cast > 0
          ? Number(Math.min(100, (hit.validVotes / cast) * 100).toFixed(6))
          : 100;

        ilceler.push({
          id: base.id,
          name: base.name,
          ilId: prov.id,
          districtId: prov.id,
          registeredVoters: hit.registeredVoters || fallbackRegAlloc[i],
          turnout,
          validVoteRatio: validRatio,
          partyShares: shares,
          mayorPartyShares: shares,
          lat: base.lat,
          lng: base.lng,
        });
      } else {
        unmatched.push(`${base.id} (${base.name})`);
        ilceler.push({
          id: base.id,
          name: base.name,
          ilId: prov.id,
          districtId: prov.id,
          registeredVoters: fallbackRegAlloc[i],
          turnout: provTurnout,
          validVoteRatio: provValidRatio,
          partyShares: provShares,
          mayorPartyShares: provShares,
          lat: base.lat,
          lng: base.lng,
        });
      }
    }
  }

  const natTotal = Object.values(natVotes).reduce((a, b) => a + b, 0);
  const natShares = {};
  for (const pk of partyKeys) {
    natShares[pk] = natTotal > 0 ? Number(((natVotes[pk] / natTotal) * 100).toFixed(6)) : 0;
  }

  const dataset = {
    ...NAMES_BY_YEAR[year],
    provinces: provincesOut,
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
  const pct = ((matchedCount / ilceler.length) * 100).toFixed(1);
  console.log(`Built baseline${year}Local.json: matched ${matchedCount}/${ilceler.length} ilçeler (${pct}%)`);
  if (unmatched.length) {
    console.log(`  Unmatched (${unmatched.length}):`, unmatched.slice(0, 30).join(', '));
  }
}
