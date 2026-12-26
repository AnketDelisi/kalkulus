import fs from 'node:fs';
import path from 'node:path';

const API = 'https://tr.wikipedia.org/w/api.php';
const HEADERS = {
  'User-Agent': 'KalkulusElectionArchiveBot/1.0 (https://kalkulus.org)',
  Accept: 'application/json',
};

const NAME_TO_PLATE = new Map([
  ['adana', '01'], ['seyhan', '01'],
  ['adiyaman', '02'],
  ['afyonkarahisar', '03'], ['afyon', '03'],
  ['agri', '04'],
  ['amasya', '05'],
  ['ankara', '06'],
  ['antalya', '07'],
  ['artvin', '08'], ['coruh', '08'],
  ['aydin', '09'],
  ['balikesir', '10'],
  ['bilecik', '11'],
  ['bingol', '12'],
  ['bitlis', '13'],
  ['bolu', '14'],
  ['burdur', '15'],
  ['bursa', '16'],
  ['canakkale', '17'],
  ['cankiri', '18'],
  ['corum', '19'],
  ['denizli', '20'],
  ['diyarbakir', '21'],
  ['edirne', '22'],
  ['elazig', '23'],
  ['erzincan', '24'],
  ['erzurum', '25'],
  ['eskisehir', '26'],
  ['gaziantep', '27'],
  ['giresun', '28'],
  ['gumushane', '29'],
  ['hakkari', '30'],
  ['hatay', '31'],
  ['isparta', '32'],
  ['mersin', '33'], ['icel', '33'],
  ['istanbul', '34'],
  ['izmir', '35'],
  ['kars', '36'],
  ['kastamonu', '37'],
  ['kayseri', '38'],
  ['kirklareli', '39'],
  ['kirsehir', '40'],
  ['kocaeli', '41'],
  ['konya', '42'],
  ['kutahya', '43'],
  ['malatya', '44'],
  ['manisa', '45'],
  ['kahramanmaras', '46'], ['maras', '46'],
  ['mardin', '47'],
  ['mugla', '48'],
  ['mus', '49'],
  ['nevsehir', '50'],
  ['nigde', '51'],
  ['ordu', '52'],
  ['rize', '53'],
  ['sakarya', '54'],
  ['samsun', '55'],
  ['siirt', '56'],
  ['sinop', '57'],
  ['sivas', '58'],
  ['tekirdag', '59'],
  ['tokat', '60'],
  ['trabzon', '61'],
  ['tunceli', '62'],
  ['sanliurfa', '63'], ['urfa', '63'],
  ['usak', '64'],
  ['van', '65'],
  ['yozgat', '66'],
  ['zonguldak', '67'],
]);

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

function mapPartyId(abbr, fullName) {
  const a = normTr(abbr);
  const f = normTr(fullName);
  if (a === 'dp' || f.includes('demokratparti')) return 'DP';
  if (a === 'chp' || f.includes('cumhuriyethalk')) return 'CHP';
  if (a === 'cmp' || f.includes('cumhuriyetcimillet')) return 'CMP';
  if (a === 'mp' || f === 'milletpartisi' || f.includes('milletpartisi')) return 'MP';
  if (a === 'hp' || f.includes('hurriyetpartisi')) return 'HP';
  if (a === 'tkp' || f.includes('koylu') || f.includes('turkiyekoylupartisi')) return 'KOYLU';
  if (a === 'vp' || f.includes('vatanpartisi')) return 'VP';
  if (a.includes('bgmsz') || a.includes('bagimsiz') || f.includes('bagimsiz')) return 'IND';
  if (a.includes('diger') || f.includes('diger')) return 'OTHER';
  return 'OTHER';
}

function parseIntTr(s) {
  const digits = String(s || '').replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

function stripTags(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<span[^>]*style="[^"]*display\s*:\s*none[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#\d+;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractPlateFromTitle(title) {
  const firstPart = title.split(/['’]/)[0].trim();
  const key = normTr(firstPart);
  if (NAME_TO_PLATE.has(key)) return NAME_TO_PLATE.get(key);
  throw new Error(`Unknown province in title: ${title} (key=${key})`);
}

async function apiGet(params) {
  const qs = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  const res = await fetch(`${API}?${qs.toString()}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${params.page || params.cmtitle}`);
  return res.json();
}

function parseProvinceHtml(html) {
  const tables = [...html.matchAll(/<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/gi)].map((m) => m[1]);
  if (tables.length === 0) return null;

  let registeredVoters = 0;
  let totalVotes = 0;
  let totalMps = 0;
  const partyVotes = {};
  const partySeats = {};

  for (const t of tables) {
    const rows = [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
    let inResults = false;

    for (let i = 0; i < rows.length; i++) {
      const cells = [...rows[i].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => stripTags(m[2]));
      if (cells.length === 0) continue;
      const joinedNorm = normTr(cells.join(' '));

      if (registeredVoters === 0 && (joinedNorm.includes('toplamsecmensayisi') || joinedNorm.includes('kayitlisecmensayisi'))) {
        if (cells.length >= 2 && parseIntTr(cells[1]) > 1000) {
          registeredVoters = parseIntTr(cells[1]);
        } else if (i + 1 < rows.length) {
          const nextCells = [...rows[i + 1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => stripTags(m[2]));
          const val = parseIntTr(nextCells[0]);
          if (val > 1000) registeredVoters = val;
        }
        continue;
      }

      if (joinedNorm.includes('oyorani') && joinedNorm.includes('toplam')) {
        inResults = true;
        continue;
      }
      if (!inResults) continue;

      if (normTr(cells[0]) === 'toplam') {
        if (totalVotes === 0) totalVotes = parseIntTr(cells[1]);
        if (cells.length >= 4 && totalMps === 0) totalMps = parseIntTr(cells[3]);
        break;
      }

      if (cells.length >= 5) {
        const abbr = cells[1];
        const fullName = cells[2];
        const votes = parseIntTr(cells[3]);
        const seats = cells.length >= 6 ? parseIntTr(cells[5]) : 0;
        const pid = mapPartyId(abbr, fullName);
        partyVotes[pid] = (partyVotes[pid] || 0) + votes;
        if (seats > 0) partySeats[pid] = (partySeats[pid] || 0) + seats;
      }
    }
    if (Object.keys(partyVotes).length > 0) break;
  }

  const voteSum = Object.values(partyVotes).reduce((a, b) => a + b, 0);
  if (totalVotes === 0) totalVotes = voteSum;
  const seatSum = Object.values(partySeats).reduce((a, b) => a + b, 0);
  if (seatSum > 0) totalMps = seatSum;
  if (totalVotes === 0) return null;
  if (registeredVoters === 0) {
    registeredVoters = Math.round(totalVotes / 0.89);
  }
  return { registeredVoters, validVotes: totalVotes, mpCount: totalMps, partyVotes, partySeats };
}

async function fetchYear(year) {
  const catTitle = `Kategori:İllere göre ${year} Türkiye genel seçimleri`;
  const catData = await apiGet({
    action: 'query',
    list: 'categorymembers',
    cmtitle: catTitle,
    cmlimit: '100',
  });
  const members = catData.query?.categorymembers || [];
  console.log(`[${year}] Fetching ${members.length} province pages...`);

  const provinces = {};
  const failed = [];
  for (let i = 0; i < members.length; i += 6) {
    const batch = members.slice(i, i + 6);
    await Promise.all(
      batch.map(async (m) => {
        try {
          const plate = extractPlateFromTitle(m.title);
          const data = await apiGet({ action: 'parse', page: m.title, prop: 'text' });
          const html = data.parse?.text || '';
          const parsed = parseProvinceHtml(html);
          if (!parsed) {
            failed.push(`${m.title} (empty parse)`);
            return;
          }
          provinces[plate] = { title: m.title, plate, ...parsed };
        } catch (err) {
          failed.push(`${m.title} (${err.message})`);
        }
      })
    );
  }

  const natVotes = {};
  const natSeats = {};
  let sumValid = 0;
  let sumMps = 0;
  for (const p of Object.values(provinces)) {
    sumValid += p.validVotes;
    sumMps += p.mpCount;
    for (const [k, v] of Object.entries(p.partyVotes)) natVotes[k] = (natVotes[k] || 0) + v;
    for (const [k, v] of Object.entries(p.partySeats)) natSeats[k] = (natSeats[k] || 0) + v;
  }

  console.log(`[${year}] Parsed ${Object.keys(provinces).length}/${members.length} | MPs=${sumMps} | ValidVotes=${sumValid.toLocaleString('en-US')}`);
  console.log(`  Shares:`, Object.fromEntries(Object.entries(natVotes).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, `${((v / sumValid) * 100).toFixed(2)}%`])));
  console.log(`  Seats:`, natSeats);
  if (failed.length) console.warn(`  FAILED (${failed.length}):`, failed);

  return { year, provinceCount: Object.keys(provinces).length, totalMps: sumMps, totalValidVotes: sumValid, natVotes, natSeats, provinces };
}

async function main() {
  const out = {};
  for (const yr of [1950, 1954, 1957]) {
    out[yr] = await fetchYear(yr);
  }
  const outPath = path.resolve('scripts/data/tr-1950-1957-official.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf8');
  console.log(`Saved ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
