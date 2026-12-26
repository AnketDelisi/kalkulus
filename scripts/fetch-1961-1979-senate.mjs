import fs from 'node:fs';
import path from 'node:path';

const API = 'https://tr.wikipedia.org/w/api.php';
const HEADERS = {
  'User-Agent': 'KalkulusElectionArchiveBot/1.0 (https://kalkulus.org)',
  Accept: 'application/json',
};

const SENATE_YEARS = [1961, 1964, 1966, 1968, 1973, 1975, 1977, 1979];
const OUT_PATH = path.resolve('scripts/data/tr-1961-1979-senate.json');
const CONCURRENCY = 2;
const BATCH_DELAY_MS = 350;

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
  if (a === 'ap' || f.includes('adaletpartisi')) return 'DP';
  if (a === 'chp' || f.includes('cumhuriyethalk')) return 'CHP';
  if (a === 'ckmp' || a === 'mhp' || f.includes('cumhuriyetcikoylumillet') || f.includes('milliyetcihareket')) return 'MHP';
  if (a === 'ytp' || f.includes('yeniturkiye')) return 'YTP';
  if (a === 'msp' || f.includes('milliselamet')) return 'SAADET';
  if (a === 'dp' || f.includes('demokratikparti')) return 'DEMP';
  if (a === 'gp' || a === 'cgp' || f.includes('guvenpartisi')) return 'CGP';
  if (a === 'tbp' || a === 'bp' || f.includes('birlikpartisi')) return 'TBP';
  if (a === 'mp' || f === 'milletpartisi' || f.includes('milletpartisi')) return 'MP';
  if (a === 'tip' || f.includes('turkiyeiscipartisi')) return 'TIP';
  if (a.includes('bgmsz') || a.includes('bagimsiz') || f.includes('bagimsiz')) return 'IND';
  // TSİP, SDP, VP, etc. fold into OTHER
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
    .replace(/<sup[\s\S]*?<\/sup>/gi, '')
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiGet(params, retries = 5) {
  const qs = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${API}?${qs.toString()}`, { headers: HEADERS });
      if (res.status === 429 || res.status >= 500) {
        if (attempt === retries) throw new Error(`HTTP ${res.status} on ${params.page || params.cmtitle}`);
        const retryAfter = Number(res.headers.get('retry-after')) || 0;
        const waitMs = Math.max(retryAfter * 1000, 1500 * Math.pow(2, attempt));
        console.warn(`  [Retry ${attempt + 1}/${retries}] HTTP ${res.status} on ${params.page || params.cmtitle}, waiting ${waitMs}ms`);
        await sleep(waitMs);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} on ${params.page || params.cmtitle}`);
      return res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      const waitMs = 1500 * Math.pow(2, attempt);
      await sleep(waitMs);
    }
  }
}

function parseProvinceHtml(html) {
  const tables = [...html.matchAll(/<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/gi)].map((m) => m[1]);
  if (tables.length === 0) return null;

  let registeredVoters = 0;
  let totalVotes = 0;
  let invalidVotes = 0;
  let totalSeats = 0;
  const partyVotes = {};
  const partySeats = {};
  const rawParties = {};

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

      if (
        (joinedNorm.includes('oyorani') && (joinedNorm.includes('senator') || joinedNorm.includes('oy') || joinedNorm.includes('toplam'))) &&
        !inResults
      ) {
        inResults = true;
        continue;
      }
      if (!inResults) continue;

      const c0 = normTr(cells[0]);
      if (c0 === 'toplam') {
        if (totalVotes === 0) totalVotes = parseIntTr(cells[1]);
        if (cells.length >= 4 && totalSeats === 0) totalSeats = parseIntTr(cells[3]);
        // Peek next row for invalid/blank votes
        if (i + 1 < rows.length) {
          const nextCells = [...rows[i + 1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => stripTags(m[2]));
          const n0 = normTr(nextCells[0]);
          if (n0.includes('gecersiz') || n0.includes('bos')) {
            invalidVotes = parseIntTr(nextCells[1]);
          }
        }
        break;
      }
      if (c0.includes('gecersiz') || c0.includes('bos')) {
        invalidVotes = parseIntTr(cells[1]);
        continue;
      }

      if (cells.length >= 5) {
        const abbr = cells[1];
        const fullName = cells[2];
        const votes = parseIntTr(cells[3]);
        const seats = cells.length >= 6 ? parseIntTr(cells[5]) : 0;
        const pid = mapPartyId(abbr, fullName);
        partyVotes[pid] = (partyVotes[pid] || 0) + votes;
        if (seats > 0) partySeats[pid] = (partySeats[pid] || 0) + seats;
        const rawKey = (abbr || fullName || pid).trim();
        rawParties[rawKey] = (rawParties[rawKey] || 0) + votes;
      }
    }
    if (Object.keys(partyVotes).length > 0) break;
  }

  const voteSum = Object.values(partyVotes).reduce((a, b) => a + b, 0);
  if (totalVotes === 0) totalVotes = voteSum;
  const seatSum = Object.values(partySeats).reduce((a, b) => a + b, 0);
  if (seatSum > 0) totalSeats = seatSum;
  if (totalVotes === 0) return null;
  if (registeredVoters === 0) {
    registeredVoters = Math.round((totalVotes + invalidVotes) / 0.8);
  }
  return { registeredVoters, validVotes: totalVotes, invalidVotes, seatCount: totalSeats, partyVotes, partySeats };
}

function summarizeYear(year, provinces, expectedCount) {
  const natVotes = {};
  const natSeats = {};
  let sumValid = 0;
  let sumInvalid = 0;
  let sumReg = 0;
  let sumSeats = 0;
  for (const p of Object.values(provinces)) {
    sumValid += p.validVotes;
    sumInvalid += p.invalidVotes || 0;
    sumReg += p.registeredVoters;
    sumSeats += p.seatCount;
    for (const [k, v] of Object.entries(p.partyVotes)) natVotes[k] = (natVotes[k] || 0) + v;
    for (const [k, v] of Object.entries(p.partySeats)) natSeats[k] = (natSeats[k] || 0) + v;
  }
  return {
    year,
    expectedProvinceCount: expectedCount,
    provinceCount: Object.keys(provinces).length,
    totalSeats: sumSeats,
    totalRegisteredVoters: sumReg,
    totalValidVotes: sumValid,
    totalInvalidVotes: sumInvalid,
    natVotes,
    natSeats,
    provinces,
  };
}

function saveCheckpoint(data) {
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(data, null, 2), 'utf8');
}

async function fetchYear(year, existingYear) {
  const catTitle = `Kategori:İllere göre ${year} Türkiye senato seçimleri`;
  const catData = await apiGet({
    action: 'query',
    list: 'categorymembers',
    cmtitle: catTitle,
    cmlimit: '100',
  });
  const members = catData.query?.categorymembers || [];
  const provinces = { ...(existingYear?.provinces || {}) };
  const doneTitles = new Set(Object.values(provinces).map((p) => p.title));
  const pending = members.filter((m) => !doneTitles.has(m.title));

  console.log(`[${year}] Total=${members.length}, Cached=${doneTitles.size}, Fetching=${pending.length}...`);

  const failed = [];
  for (let i = 0; i < pending.length; i += CONCURRENCY) {
    const batch = pending.slice(i, i + CONCURRENCY);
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
    if (i + CONCURRENCY < pending.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  const summary = summarizeYear(year, provinces, members.length);
  console.log(
    `[${year}] Parsed ${summary.provinceCount}/${members.length} | Seats=${summary.totalSeats} | ValidVotes=${summary.totalValidVotes.toLocaleString('en-US')}`
  );
  console.log(
    `  Shares:`,
    Object.fromEntries(
      Object.entries(summary.natVotes)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => [k, `${((v / summary.totalValidVotes) * 100).toFixed(2)}%`])
    )
  );
  console.log(`  Seats:`, summary.natSeats);
  if (failed.length) console.warn(`  FAILED (${failed.length}):`, failed);
  return summary;
}

async function main() {
  const out = fs.existsSync(OUT_PATH)
    ? JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
    : {};

  for (const yr of SENATE_YEARS) {
    out[yr] = await fetchYear(yr, out[yr]);
    saveCheckpoint(out);
    await sleep(600);
  }
  console.log(`Saved checkpoint to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
