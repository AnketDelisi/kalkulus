import fs from 'node:fs';
import path from 'node:path';

const API = 'https://tr.wikipedia.org/w/api.php';
const HEADERS = {
  'User-Agent': 'KalkulusElectionArchiveBot/1.0 (https://kalkulus.org)',
  Accept: 'application/json',
};

const LOCAL_YEARS = [2004, 1999, 1994, 1989, 1984];
const OUT_PATH = path.resolve('scripts/data/tr-1984-2004-local-ilceler.json');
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
  ['artvin', '08'],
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
  ['aksaray', '68'],
  ['bayburt', '69'],
  ['karaman', '70'],
  ['kirikkale', '71'],
  ['batman', '72'],
  ['sirnak', '73'],
  ['bartin', '74'],
  ['ardahan', '75'],
  ['igdir', '76'],
  ['yalova', '77'],
  ['karabuk', '78'],
  ['kilis', '79'],
  ['osmaniye', '80'],
  ['duzce', '81'],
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

function mapPartyId(year, abbr, fullName) {
  const a = normTr(abbr);
  const f = normTr(fullName);

  if (a === 'akparti' || a === 'akp' || f.includes('adaletvekalkinma')) return 'AKP';
  if (a === 'shp') {
    if (year === 1989) return 'CHP';
    if (year === 1994) return 'SHP';
    if (year === 2004) return 'DEM';
    return 'CHP';
  }
  if (f.includes('sosyaldemokrathalkci')) return year === 1994 ? 'SHP' : 'CHP';
  if (f.includes('sosyaldemokrathalkpartisi')) return year === 2004 ? 'DEM' : 'SHP';
  if (a === 'chp' || f.includes('cumhuriyethalk')) return 'CHP';
  if (a === 'sodep' || f.includes('sosyaldemokrasi')) return year === 1984 ? 'SODEP' : 'CHP';
  if (a === 'hp' || f === 'halkciparti') return year === 1984 ? 'HP' : 'CHP';

  if (a === 'anap' || f.includes('anavatan')) return 'ANAP';
  if (a === 'dsp' || f.includes('demokratiksol')) return 'DSP';
  if (a === 'dyp' || f.includes('dogruyol')) return 'DP';
  if (a === 'dp' || f === 'demokratparti' || f.includes('demokratparti')) return 'DP';
  if (a === 'mhp' || a === 'mcp' || f.includes('milliyetcihareket') || f.includes('milliyetcicalisma')) return 'MHP';
  if (a === 'mdp' || f.includes('milliyetciDemokrasi'.toLowerCase())) return 'MDP';
  if (a === 'rp' || a === 'fp' || a === 'sp' || a === 'saadet' || f.includes('refah') || f.includes('fazilet') || f.includes('saadet')) return 'SAADET';
  if (a === 'hadep' || a === 'dehap' || a === 'hep' || f.includes('halkindemokrasi') || f.includes('demokratikhalk')) return 'DEM';
  if (a === 'bbp' || f.includes('buyukbirlik')) return 'BBP';
  if (a === 'gp' || f.includes('gencparti')) return 'GP';
  if (a === 'idp' || f.includes('islahatcidemokrasi')) return 'IDP';
  if (a === 'ip' || a === 'vp' || f.includes('iscipartisi') || f.includes('vatanpartisi')) return 'VP';
  if (a === 'btp' || f.includes('bagimsizturkiye')) return 'BTP';
  if (a === 'tkp' || f.includes('turkiyekomunist')) return 'TKP';
  if (a === 'odp' || f.includes('ozgurlukvedayanisma')) return 'ODP';
  if (a === 'ytp' || f.includes('yeniturkiye')) return 'YTP';
  if (a === 'mp' || f === 'milletpartisi' || f.includes('milletpartisi')) return 'MP';
  if (a.includes('bgmsz') || a.includes('bagimsiz') || f.includes('bagimsiz')) return 'IND';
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
    .replace(/<span[^>]*class="mw-editsection"[^>]*>[\s\S]*?<\/span>/gi, '')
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
      const res = await fetch(`${API}?${qs}`, { headers: HEADERS });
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
      await sleep(1500 * Math.pow(2, attempt));
    }
  }
}

function parseSingleResultsTable(year, tableHtml) {
  const rows = [...tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) =>
    [...m[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((c) => stripTags(c[2]))
  );
  let registeredVoters = 0;
  let totalVotes = 0;
  let invalidVotes = 0;
  let inResults = false;
  let voteColOffset = 0;
  const partyVotes = {};

  for (let i = 0; i < rows.length; i++) {
    const cells = rows[i];
    if (cells.length === 0) continue;
    const joinedNorm = normTr(cells.join(' '));

    if (registeredVoters === 0 && (joinedNorm.includes('toplamsecmensayisi') || joinedNorm.includes('kayitlisecmensayisi'))) {
      if (cells.length >= 2 && parseIntTr(cells[1]) > 50) {
        registeredVoters = parseIntTr(cells[1]);
      } else if (i + 1 < rows.length) {
        const val = parseIntTr(rows[i + 1][0]);
        if (val > 50) registeredVoters = val;
      }
      continue;
    }

    if (!inResults && joinedNorm.includes('oysayisi') && joinedNorm.includes('oyorani') && !joinedNorm.includes('belde') && !joinedNorm.includes('kazananparti')) {
      inResults = true;
      voteColOffset = cells.some((c) => normTr(c) === 'aday') ? 1 : 0;
      continue;
    }
    if (!inResults) continue;

    const c0 = normTr(cells[0]);
    if (c0 === 'toplam') {
      totalVotes = parseIntTr(cells[1]);
      if (i + 1 < rows.length) {
        const n0 = normTr(rows[i + 1][0]);
        if (n0.includes('gecersiz') || n0.includes('bos')) {
          invalidVotes = parseIntTr(rows[i + 1][1]);
        }
      }
      break;
    }
    if (c0.includes('gecersiz') || c0.includes('bos')) {
      invalidVotes = parseIntTr(cells[1]);
      continue;
    }
    if (c0.includes('katilim') || c0.includes('kullanilan')) continue;

    const needLen = 4 + voteColOffset;
    if (cells.length >= needLen) {
      const abbr = cells[1];
      const fullName = cells[2];
      const vIdx = 3 + voteColOffset;
      const votes = parseIntTr(cells[vIdx]);
      if (votes > 0 || normTr(abbr) !== '') {
        const pid = mapPartyId(year, abbr, fullName);
        partyVotes[pid] = (partyVotes[pid] || 0) + votes;
      }
    }
  }

  const voteSum = Object.values(partyVotes).reduce((a, b) => a + b, 0);
  if (voteSum === 0) return null;
  if (totalVotes === 0 || Math.abs(totalVotes - voteSum) / voteSum > 0.05) {
    totalVotes = voteSum;
  }
  if (registeredVoters === 0) {
    registeredVoters = Math.round((totalVotes + invalidVotes) / 0.8);
  }
  return { registeredVoters, validVotes: totalVotes, invalidVotes, partyVotes };
}

function parseProvinceWithIlceler(year, html) {
  const tokens = [...html.matchAll(/<(h[234])\b[^>]*>([\s\S]*?)<\/\1>|<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/gi)];
  let province = null;
  const ilceler = [];
  let lastH2 = '';
  let lastH3 = '';
  let lastLevel = '';
  let lastHeading = '';

  for (const m of tokens) {
    if (m[1]) {
      const tag = m[1].toLowerCase();
      const text = stripTags(m[2]);
      lastLevel = tag;
      lastHeading = text;
      if (tag === 'h2') {
        lastH2 = text;
        lastH3 = '';
      } else if (tag === 'h3') {
        lastH3 = text;
      }
      continue;
    }

    const tblHtml = m[3];
    const normLast = normTr(lastHeading);
    // Skip belde summary tables
    if (lastLevel === 'h4' || normLast.includes('belde')) continue;

    const parsed = parseSingleResultsTable(year, tblHtml);
    if (!parsed) continue;

    if (!province) {
      province = parsed;
      // On non-metro provinces where the first table is under an h3 matching the province center (e.g. Amasya Merkez -> <h3>Amasya</h3>), also record it as an ilçe!
      if (lastLevel === 'h3' && lastH3) {
        ilceler.push({ name: lastH3, ...parsed });
      }
    } else if (lastLevel === 'h3' && lastH3) {
      ilceler.push({ name: lastH3, ...parsed });
    } else if (lastLevel === 'h2' && lastH2 && !normTr(lastH2).includes('buyuksehir') && !normTr(lastH2).includes('genel') && !normTr(lastH2).includes('ilce') && !normTr(lastH2).includes('sonuc')) {
      ilceler.push({ name: lastH2, ...parsed });
    }
  }

  if (!province) return null;
  return { province, ilceler };
}

function saveCheckpoint(data) {
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(data), 'utf8');
}

async function fetchYear(year, existingYear) {
  const catTitle = `Kategori:İllere göre ${year} Türkiye yerel seçimleri`;
  const catData = await apiGet({
    action: 'query',
    list: 'categorymembers',
    cmtitle: catTitle,
    cmlimit: '100',
  });
  const members = (catData.query?.categorymembers || []).filter((m) => m.ns === 0);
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
          const parsed = parseProvinceWithIlceler(year, html);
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
    if (i + CONCURRENCY < pending.length) await sleep(BATCH_DELAY_MS);
  }

  const totalIlceTables = Object.values(provinces).reduce((s, p) => s + (p.ilceler?.length || 0), 0);
  console.log(`[${year}] Parsed ${Object.keys(provinces).length}/${members.length} provinces | ${totalIlceTables} ilçe tables`);
  if (failed.length) console.warn(`  FAILED (${failed.length}):`, failed);
  return { year, provinceCount: Object.keys(provinces).length, totalIlceTables, provinces };
}

async function main() {
  const out = fs.existsSync(OUT_PATH)
    ? JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
    : {};

  for (const yr of LOCAL_YEARS) {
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
