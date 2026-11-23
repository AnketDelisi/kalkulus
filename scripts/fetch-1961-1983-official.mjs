import fs from 'node:fs';
import path from 'node:path';

const YEARS = [1961, 1965, 1969, 1973, 1977, 1983];
const API = 'https://tr.wikipedia.org/w/api.php';
const HEADERS = {
  'User-Agent': 'KalkulusElectionArchiveBot/1.0 (https://github.com/local/kalkulus; contact@example.com)',
  Accept: 'application/json',
};

// All 67 pre-1989 provinces (01..67) with modern + historical names used on tr.wikipedia
const PROVINCES_67 = [
  ['01', ['Adana']],
  ['02', ['Adıyaman']],
  ['03', ['Afyonkarahisar', 'Afyon']],
  ['04', ['Ağrı']],
  ['05', ['Amasya']],
  ['06', ['Ankara']],
  ['07', ['Antalya']],
  ['08', ['Artvin']],
  ['09', ['Aydın']],
  ['10', ['Balıkesir']],
  ['11', ['Bilecik']],
  ['12', ['Bingöl']],
  ['13', ['Bitlis']],
  ['14', ['Bolu']],
  ['15', ['Burdur']],
  ['16', ['Bursa']],
  ['17', ['Çanakkale']],
  ['18', ['Çankırı']],
  ['19', ['Çorum']],
  ['20', ['Denizli']],
  ['21', ['Diyarbakır']],
  ['22', ['Edirne']],
  ['23', ['Elazığ', 'Elâzığ']],
  ['24', ['Erzincan']],
  ['25', ['Erzurum']],
  ['26', ['Eskişehir']],
  ['27', ['Gaziantep']],
  ['28', ['Giresun']],
  ['29', ['Gümüşhane']],
  ['30', ['Hakkari', 'Hakkâri']],
  ['31', ['Hatay']],
  ['32', ['Isparta']],
  ['33', ['Mersin', 'İçel']],
  ['34', ['İstanbul']],
  ['35', ['İzmir']],
  ['36', ['Kars']],
  ['37', ['Kastamonu']],
  ['38', ['Kayseri']],
  ['39', ['Kırklareli']],
  ['40', ['Kırşehir']],
  ['41', ['Kocaeli']],
  ['42', ['Konya']],
  ['43', ['Kütahya']],
  ['44', ['Malatya']],
  ['45', ['Manisa']],
  ['46', ['Kahramanmaraş', 'Maraş']],
  ['47', ['Mardin']],
  ['48', ['Muğla']],
  ['49', ['Muş']],
  ['50', ['Nevşehir']],
  ['51', ['Niğde']],
  ['52', ['Ordu']],
  ['53', ['Rize']],
  ['54', ['Sakarya']],
  ['55', ['Samsun']],
  ['56', ['Siirt']],
  ['57', ['Sinop']],
  ['58', ['Sivas']],
  ['59', ['Tekirdağ']],
  ['60', ['Tokat']],
  ['61', ['Trabzon']],
  ['62', ['Tunceli']],
  ['63', ['Şanlıurfa', 'Urfa']],
  ['64', ['Uşak']],
  ['65', ['Van']],
  ['66', ['Yozgat']],
  ['67', ['Zonguldak']],
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function apiGet(params) {
  const qs = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  const url = `${API}?${qs.toString()}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: HEADERS });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Failed after retries: ${url}`);
}

function foldTr(s) {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/[âä]/g, 'a')
    .replace(/[î]/g, 'i')
    .replace(/[ûü]/g, 'u')
    .replace(/ğ/g, 'g')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');
}

async function fetchCategoryOrSearchTitles(year) {
  const found = new Map(); // normalized title -> real title
  const add = (t) => {
    if (t && t.includes(`${year} Türkiye genel seçimleri`)) {
      found.set(t, t);
    }
  };

  // Try likely category names
  for (const catTitle of [
    `Kategori:İllere göre ${year} Türkiye genel seçimleri`,
    `Kategori:${year} Türkiye genel seçimleri`,
  ]) {
    let cmcontinue;
    do {
      const data = await apiGet({
        action: 'query',
        list: 'categorymembers',
        cmtitle: catTitle,
        cmlimit: '500',
        cmnamespace: '0',
        ...(cmcontinue ? { cmcontinue } : {}),
      });
      for (const m of data.query?.categorymembers || []) add(m.title);
      cmcontinue = data.continue?.cmcontinue;
    } while (cmcontinue);
  }

  // Also fetch links from main article
  const mainTitle = `${year} Türkiye genel seçimleri`;
  let plcontinue;
  do {
    const data = await apiGet({
      action: 'query',
      prop: 'links',
      titles: mainTitle,
      pllimit: '500',
      plnamespace: '0',
      ...(plcontinue ? { plcontinue } : {}),
    });
    const page = data.query?.pages?.[0];
    for (const l of page?.links || []) add(l.title);
    plcontinue = data.continue?.plcontinue;
  } while (plcontinue);

  return [...found.values()];
}

function buildLocativeCandidates(name, year) {
  return ['da', 'de', 'ta', 'te'].map((sfx) => `${name}'${sfx} ${year} Türkiye genel seçimleri`);
}

function matchProvinceToTitle(provAliases, candidateTitles, year) {
  const aliasFolded = provAliases.map((a) => foldTr(a));
  for (const title of candidateTitles) {
    const m = title.match(/^(.+?)'(?:da|de|ta|te)\s+(\d{4})\s+Türkiye genel seçimleri$/i);
    if (!m || Number(m[2]) !== year) continue;
    const prefix = foldTr(m[1]);
    if (aliasFolded.includes(prefix)) return title;
  }
  return null;
}

async function fetchContentsBatch(titles) {
  const results = {};
  const chunkSize = 40;
  for (let i = 0; i < titles.length; i += chunkSize) {
    const batch = titles.slice(i, i + chunkSize);
    const data = await apiGet({
      action: 'query',
      prop: 'revisions',
      rvprop: 'content',
      rvslots: 'main',
      redirects: '1',
      titles: batch.join('|'),
    });
    const redirectMap = {};
    for (const r of data.query?.redirects || []) redirectMap[r.from] = r.to;
    const normMap = {};
    for (const n of data.query?.normalized || []) normMap[n.from] = n.to;

    const pagesByTitle = {};
    for (const p of data.query?.pages || []) {
      if (!p.missing) {
        const text = p.revisions?.[0]?.slots?.main?.content ?? p.revisions?.[0]?.content ?? '';
        pagesByTitle[p.title] = { title: p.title, pageid: p.pageid, text };
      }
    }
    for (const req of batch) {
      const n1 = normMap[req] || req;
      const r1 = redirectMap[n1] || n1;
      if (pagesByTitle[r1]) results[req] = pagesByTitle[r1];
    }
  }
  return results;
}

async function main() {
  const out = { fetchedAt: new Date().toISOString(), years: {} };

  for (const year of YEARS) {
    const mainTitle = `${year} Türkiye genel seçimleri`;
    const discovered = await fetchCategoryOrSearchTitles(year);
    const provMap = {};
    const unresolved = [];

    for (const [ilId, aliases] of PROVINCES_67) {
      const matched = matchProvinceToTitle(aliases, discovered, year);
      if (matched) {
        provMap[ilId] = matched;
      } else {
        unresolved.push([ilId, aliases]);
      }
    }

    // Search/probe unresolved provinces via Wikipedia search + suffix candidates
    if (unresolved.length > 0) {
      const probeTitles = [];
      for (const [, aliases] of unresolved) {
        for (const a of aliases) probeTitles.push(...buildLocativeCandidates(a, year));
      }
      const probed = await fetchContentsBatch(probeTitles);
      for (const [ilId, aliases] of unresolved) {
        let hit = null;
        for (const a of aliases) {
          for (const cand of buildLocativeCandidates(a, year)) {
            if (probed[cand]) {
              hit = probed[cand].title;
              break;
            }
          }
          if (hit) break;
        }
        if (!hit) {
          const sr = await apiGet({
            action: 'query',
            list: 'search',
            srsearch: `${aliases[0]} ${year} Türkiye genel seçimleri`,
            srlimit: '10',
          });
          for (const item of sr.query?.search || []) {
            if (matchProvinceToTitle(aliases, [item.title], year)) {
              hit = item.title;
              break;
            }
          }
        }
        if (!hit) {
          throw new Error(`Could not resolve Wikipedia title for ${year} il ${ilId} (${aliases.join('/')})`);
        }
        provMap[ilId] = hit;
      }
    }

    const titlesToFetch = [mainTitle, ...Object.values(provMap)];
    const fetched = await fetchContentsBatch(titlesToFetch);

    if (!fetched[mainTitle]) {
      throw new Error(`Missing main article for ${year}: ${mainTitle}`);
    }

    const provinces = {};
    for (const [ilId] of PROVINCES_67) {
      const title = provMap[ilId];
      const page = fetched[title];
      if (!page || !page.text) {
        throw new Error(`Empty wikitext for ${year} il ${ilId} (${title})`);
      }
      provinces[ilId] = page;
    }

    out.years[year] = {
      main: fetched[mainTitle],
      provinces,
    };
    console.log(`[${year}] Fetched main + ${Object.keys(provinces).length}/67 province articles`);
  }

  const outPath = path.resolve('scripts/data/wiki_1961_1983_raw.json');
  fs.writeFileSync(outPath, JSON.stringify(out), 'utf8');
  console.log(`Saved raw Wikipedia payload to ${outPath} (${(fs.statSync(outPath).size / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
