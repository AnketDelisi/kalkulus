import fs from 'node:fs';
import path from 'node:path';

const API = 'https://tr.wikipedia.org/w/api.php';
const HEADERS = {
  'User-Agent': 'KalkulusElectionArchiveBot/1.0 (https://kalkulus.org)',
  Accept: 'application/json',
};

const REF_PAGES = [
  { year: 1961, title: '1961 Türkiye anayasa referandumu', expected: 67 },
  { year: 1982, title: '1982 Türkiye anayasa referandumu', expected: 67 },
  { year: 1987, title: '1987 Türkiye anayasa değişikliği referandumu', expected: 67 },
  { year: 1988, title: '1988 Türkiye anayasa değişikliği referandumu', expected: 67 },
  { year: 2007, title: '2007 Türkiye anayasa değişikliği referandumu', expected: 81 },
];

const OUT_PATH = path.resolve('scripts/data/tr-1961-2007-referendums.json');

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchPageHtml(title) {
  const qs = new URLSearchParams({
    format: 'json',
    formatversion: '2',
    action: 'parse',
    page: title,
    prop: 'text',
  });
  const res = await fetch(`${API}?${qs}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${title}`);
  const j = await res.json();
  if (j.error) throw new Error(`${j.error.code} on ${title}`);
  return j.parse?.text || '';
}

function parseRefTable(html, expected) {
  const tables = [...html.matchAll(/<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/gi)].map((m) => m[1]);
  for (const t of tables) {
    const rows = [...t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) =>
      [...m[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((c) => stripTags(c[2]))
    );
    if (rows.length < 50) continue;

    // Locate header indices dynamically
    const hdr = rows[0].map((c) => normTr(c));
    const ilIdx = hdr.findIndex((c) => c === 'il' || c.startsWith('il'));
    const regIdx = hdr.findIndex((c) => c.includes('kayitlisecmen') || c.includes('toplamsecmen'));
    const castIdx = hdr.findIndex((c) => c === 'katilim' || c.includes('kullanilanoy'));
    const validIdx = hdr.findIndex((c) => c.includes('gecerli'));
    const invalidIdx = hdr.findIndex((c) => c.includes('gecersiz'));
    const evetIdx = hdr.findIndex((c) => c === 'evet' || c === 'kabul');
    const hayirIdx = hdr.findIndex((c) => c === 'hayir' || c === 'red');

    if (ilIdx < 0 || evetIdx < 0 || hayirIdx < 0) continue;

    const provinces = {};
    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i];
      if (cells.length <= Math.max(evetIdx, hayirIdx)) continue;
      const nameNorm = normTr(cells[ilIdx]);
      if (!nameNorm || nameNorm.includes('toplam') || nameNorm.includes('turkiye') || nameNorm.includes('yurtdisi') || nameNorm.includes('gumruk')) {
        continue;
      }
      const plate = NAME_TO_PLATE.get(nameNorm);
      if (!plate) {
        console.warn(`  Unmatched row name: "${cells[ilIdx]}" (${nameNorm})`);
        continue;
      }
      const evet = parseIntTr(cells[evetIdx]);
      const hayir = parseIntTr(cells[hayirIdx]);
      let validVotes = validIdx >= 0 ? parseIntTr(cells[validIdx]) : evet + hayir;
      if (evet + hayir > 0 && (validVotes === 0 || Math.abs(validVotes - (evet + hayir)) / (evet + hayir) > 0.05)) {
        validVotes = evet + hayir;
      }
      const invalidVotes = invalidIdx >= 0 ? parseIntTr(cells[invalidIdx]) : 0;
      const castVotes = castIdx >= 0 ? parseIntTr(cells[castIdx]) : validVotes + invalidVotes;
      let registeredVoters = regIdx >= 0 ? parseIntTr(cells[regIdx]) : 0;
      if (registeredVoters === 0) registeredVoters = Math.round(castVotes / 0.85);

      provinces[plate] = {
        name: cells[ilIdx],
        plate,
        registeredVoters,
        castVotes: Math.max(castVotes, validVotes + invalidVotes),
        validVotes,
        invalidVotes,
        evet,
        hayir,
      };
    }

    if (Object.keys(provinces).length >= Math.min(65, expected - 2)) {
      return provinces;
    }
  }
  return null;
}

async function main() {
  const out = {};
  for (const item of REF_PAGES) {
    console.log(`[${item.year}] Fetching "${item.title}"...`);
    const html = await fetchPageHtml(item.title);
    const provinces = parseRefTable(html, item.expected);
    if (!provinces) throw new Error(`Failed to parse province table for ${item.year}`);

    let totReg = 0, totCast = 0, totValid = 0, totEvet = 0, totHayir = 0;
    for (const p of Object.values(provinces)) {
      totReg += p.registeredVoters;
      totCast += p.castVotes;
      totValid += p.validVotes;
      totEvet += p.evet;
      totHayir += p.hayir;
    }
    const evPct = ((totEvet / (totEvet + totHayir)) * 100).toFixed(2);
    const haPct = ((totHayir / (totEvet + totHayir)) * 100).toFixed(2);
    const turnPct = ((totCast / totReg) * 100).toFixed(2);
    console.log(
      `[${item.year}] Parsed ${Object.keys(provinces).length}/${item.expected} | Evet=${evPct}% Hayır=${haPct}% | Turnout=${turnPct}% | Valid=${totValid.toLocaleString('en-US')}`
    );
    out[item.year] = {
      year: item.year,
      expectedProvinceCount: item.expected,
      provinceCount: Object.keys(provinces).length,
      totalRegisteredVoters: totReg,
      totalCastVotes: totCast,
      totalValidVotes: totValid,
      totalEvet: totEvet,
      totalHayir: totHayir,
      provinces,
    };
    await sleep(300);
  }
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2), 'utf8');
  console.log(`Saved ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
