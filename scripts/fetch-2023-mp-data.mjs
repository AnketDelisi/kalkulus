import fs from 'node:fs';
import path from 'node:path';

const API = 'https://tr.wikipedia.org/w/api.php';
const HEADERS = {
  'User-Agent': 'KalkulusElectionArchiveBot/1.0 (https://github.com/local/kalkulus; contact@example.com)',
  Accept: 'application/json',
};
const RAW_CACHE_PATH =
  'C:/Users/deneme/.gemini/antigravity/brain/eec03db8-e686-4a64-aebe-13185c80e838/scratch/mp_2023_wiki_raw.json';

const COUNTRY_META = {
  'Almanya': 'DEU',
  'Amerika Birleşik Devletleri': 'USA',
  'Arnavutluk': 'ALB',
  'Avustralya': 'AUS',
  'Avusturya': 'AUT',
  'Azerbaycan': 'AZE',
  'Bahreyn': 'BHR',
  'Belarus': 'BLR',
  'Belçika': 'BEL',
  'Birleşik Arap Emirlikleri': 'ARE',
  'Birleşik Krallık': 'GBR',
  'Bosna Hersek': 'BIH',
  'Brezilya': 'BRA',
  'Bulgaristan': 'BGR',
  'Cezayir': 'DZA',
  'Çekya': 'CZE',
  'Çin': 'CHN',
  'Danimarka': 'DNK',
  'Estonya': 'EST',
  'Fas': 'MAR',
  'Finlandiya': 'FIN',
  'Fransa': 'FRA',
  'Güney Afrika Cumhuriyeti': 'ZAF',
  'Güney Kore': 'KOR',
  'Gürcistan': 'GEO',
  'Hollanda': 'NLD',
  'Irak': 'IRQ',
  'İran': 'IRN',
  'İrlanda': 'IRL',
  'İspanya': 'ESP',
  'İsrail': 'ISR',
  'İsveç': 'SWE',
  'İsviçre': 'CHE',
  'İtalya': 'ITA',
  'Japonya': 'JPN',
  'Kanada': 'CAN',
  'Karadağ': 'MNE',
  'Katar': 'QAT',
  'Kazakistan': 'KAZ',
  'Kırgızistan': 'KGZ',
  'Kosova': 'XKX',
  'Kuveyt': 'KWT',
  'Kuzey Kıbrıs Türk Cumhuriyeti': 'KKTC',
  'Kuzey Makedonya': 'MKD',
  'Libya': 'LBY',
  'Litvanya': 'LTU',
  'Lübnan': 'LBN',
  'Lüksemburg': 'LUX',
  'Macaristan': 'HUN',
  'Malezya': 'MYS',
  'Malta': 'MLT',
  'Mısır': 'EGY',
  'Moldova': 'MDA',
  'Nijerya': 'NGA',
  'Norveç': 'NOR',
  'Özbekistan': 'UZB',
  'Pakistan': 'PAK',
  'Polonya': 'POL',
  'Portekiz': 'PRT',
  'Romanya': 'ROU',
  'Rusya': 'RUS',
  'Sırbistan': 'SRB',
  'Singapur': 'SGP',
  'Slovakya': 'SVK',
  'Suudi Arabistan': 'SAU',
  'Tanzanya': 'TZA',
  'Tayland': 'THA',
  'Türkmenistan': 'TKM',
  'Ukrayna': 'UKR',
  'Umman': 'OMN',
  'Ürdün': 'JOR',
  'Yeni Zelanda': 'NZL',
  'Yunanistan': 'GRC',
};

const PROVINCE_NAMES = {
  '01': ['Adana'], '02': ['Adıyaman'], '03': ['Afyonkarahisar', 'Afyon'], '04': ['Ağrı'],
  '05': ['Amasya'], '06': ['Ankara'], '07': ['Antalya'], '08': ['Artvin'],
  '09': ['Aydın'], '10': ['Balıkesir'], '11': ['Bilecik'], '12': ['Bingöl'],
  '13': ['Bitlis'], '14': ['Bolu'], '15': ['Burdur'], '16': ['Bursa'],
  '17': ['Çanakkale'], '18': ['Çankırı'], '19': ['Çorum'], '20': ['Denizli'],
  '21': ['Diyarbakır'], '22': ['Edirne'], '23': ['Elazığ', 'Elâzığ'], '24': ['Erzincan'],
  '25': ['Erzurum'], '26': ['Eskişehir'], '27': ['Gaziantep'], '28': ['Giresun'],
  '29': ['Gümüşhane'], '30': ['Hakkari', 'Hakkâri'], '31': ['Hatay'], '32': ['Isparta'],
  '33': ['Mersin', 'İçel'], '34': ['İstanbul'], '35': ['İzmir'], '36': ['Kars'],
  '37': ['Kastamonu'], '38': ['Kayseri'], '39': ['Kırklareli'], '40': ['Kırşehir'],
  '41': ['Kocaeli'], '42': ['Konya'], '43': ['Kütahya'], '44': ['Malatya'],
  '45': ['Manisa'], '46': ['Kahramanmaraş'], '47': ['Mardin'], '48': ['Muğla'],
  '49': ['Muş'], '50': ['Nevşehir'], '51': ['Niğde'], '52': ['Ordu'],
  '53': ['Rize'], '54': ['Sakarya'], '55': ['Samsun'], '56': ['Siirt'],
  '57': ['Sinop'], '58': ['Sivas'], '59': ['Tekirdağ'], '60': ['Tokat'],
  '61': ['Trabzon'], '62': ['Tunceli'], '63': ['Şanlıurfa'], '64': ['Uşak'],
  '65': ['Van'], '66': ['Yozgat'], '67': ['Zonguldak'], '68': ['Aksaray'],
  '69': ['Bayburt'], '70': ['Karaman'], '71': ['Kırıkkale'], '72': ['Batman'],
  '73': ['Şırnak'], '74': ['Bartın'], '75': ['Ardahan'], '76': ['Iğdır'],
  '77': ['Yalova'], '78': ['Karabük'], '79': ['Kilis'], '80': ['Osmaniye'],
  '81': ['Düzce'],
};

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
  return String(s || '')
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

function cleanWikiText(raw) {
  let s = String(raw || '');
  s = s.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
  s = s.replace(/<ref[^>]*\/\s*>/gi, '');
  s = s.replace(/<[^>]+>/g, ' ');
  s = s.replace(/\{\{[^{}]*\}\}/g, (m) => {
    const parts = m.slice(2, -2).split('|');
    return parts.length > 1 ? parts[parts.length - 1] : '';
  });
  s = s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2');
  s = s.replace(/\[\[([^\]]+)\]\]/g, '$1');
  s = s.replace(/'''?/g, '');
  s = s.replace(/&nbsp;/gi, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

function parseTrInt(raw) {
  const txt = cleanWikiText(raw).replace(/\s+/g, '');
  if (!txt) return null;
  if (/^\d{1,3}(?:\.\d{3})+$/.test(txt) || /^\d+$/.test(txt)) {
    const n = parseInt(txt.replace(/\./g, ''), 10);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseTrPct(raw) {
  const txt = cleanWikiText(raw).replace(/%/g, '').replace(/\s+/g, '').replace(',', '.');
  if (!txt) return null;
  const n = parseFloat(txt);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

function parseSecimTablosuForMp(tableText) {
  const rows = tableText.split(/\|-[^\n]*/);
  let validVotes = 0;
  let mpVotes = 0;
  let mpShare = 0;
  let foundMp = false;

  for (const row of rows) {
    const lines = row
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('|') || l.startsWith('!'));

    if (/'''?\s*(?:Geçerli oy|Toplam)\s*'''?/i.test(row) || row.includes("'''Toplam'''")) {
      for (const l of lines) {
        const cell = l.replace(/^[|!]+/, '').split('||')[0];
        const v = parseTrInt(cell);
        if (v !== null && v > validVotes) {
          validVotes = v;
          break;
        }
      }
      continue;
    }

    if (/Memleket\s*Partisi|\bMEMLEKET\b/i.test(cleanWikiText(row))) {
      foundMp = true;
      const partyIdx = lines.findIndex((l) => /Memleket\s*Partisi|\bMEMLEKET\b/i.test(cleanWikiText(l)));
      for (let j = partyIdx + 1; j < lines.length; j++) {
        const rawCell = lines[j].replace(/^\|+/, '').trim();
        if (!rawCell || rawCell.includes('yüzde') || rawCell.includes('rowspan')) continue;
        const intVal = parseTrInt(rawCell);
        if (intVal !== null && mpVotes === 0) {
          mpVotes = intVal;
          continue;
        }
        const pctVal = parseTrPct(rawCell);
        if (pctVal !== null && mpVotes > 0 && mpShare === 0 && pctVal <= 25) {
          mpShare = pctVal;
        }
      }
    }
  }

  if (mpVotes > 0 && validVotes > 0 && mpShare === 0) {
    mpShare = Number(((mpVotes / validVotes) * 100).toFixed(4));
  }
  return { foundMp, mpVotes, validVotes, mpShare };
}

function splitWikiRowCells(rowText) {
  const cells = [];
  const rawLines = rowText.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('|') || l.startsWith('!'));
  for (const line of rawLines) {
    const isHeader = line.startsWith('!');
    const content = line.slice(1);
    const sep = isHeader && content.includes('!!') ? '!!' : '||';
    for (const part of content.split(sep)) {
      let attrs = '';
      let val = part;
      // Only treat single '|' inside a cell as attributes if before links/templates
      const barMatch = part.match(/^([^[\]{}\n]*?\b(?:colspan|rowspan|style|align|class|width)\b[^[\]{}\n]*)\|([\s\S]*)$/i);
      if (barMatch) {
        attrs = barMatch[1];
        val = barMatch[2];
      }
      const colspanM = attrs.match(/colspan\s*=\s*["']?(\d+)/i);
      const rowspanM = attrs.match(/rowspan\s*=\s*["']?(\d+)/i);
      cells.push({
        isHeader,
        colspan: colspanM ? parseInt(colspanM[1], 10) : 1,
        rowspan: rowspanM ? parseInt(rowspanM[1], 10) : 1,
        raw: val,
        text: cleanWikiText(val),
      });
    }
  }
  return cells;
}

function isPresidentialTable(wikitext) {
  return /Kılıçdaroğlu|Sinan\s*Oğan|Cumhurbaşkanlığı/i.test(cleanWikiText(wikitext));
}

function isParliamentarySectionOrTable(wikitext) {
  const clean = cleanWikiText(wikitext);
  return (
    /Memleket|MEMLEKET|\bMP\b/.test(clean) &&
    (/AK Parti|Adalet ve Kalkınma|\bCHP\b|Cumhuriyet Halk|Yeşil Sol|\bMHP\b|\bİYİ\b/i.test(clean)) &&
    !isPresidentialTable(clean)
  );
}

function matchCellToIlce(cell, validIlceFoldMap) {
  if (!cell) return null;
  const f1 = foldTr(cell.text);
  if (validIlceFoldMap.has(f1)) return validIlceFoldMap.get(f1);
  if (f1 === 'kdzeregli' || f1 === 'karadenizeregli') {
    if (validIlceFoldMap.has('eregli')) return validIlceFoldMap.get('eregli');
  }
  const raw = String(cell.raw || '');
  for (const wm of raw.matchAll(/\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]/g)) {
    const baseTarget = wm[1].split(',')[0].trim();
    const fTarget = foldTr(baseTarget);
    if (validIlceFoldMap.has(fTarget)) return validIlceFoldMap.get(fTarget);
    if (fTarget === 'karadenizeregli' && validIlceFoldMap.has('eregli')) {
      return validIlceFoldMap.get('eregli');
    }
  }
  return null;
}

function parseWikitableIlcelerForMp(tableText, validIlceFoldMap) {
  const results = {};
  if (!isParliamentarySectionOrTable(tableText)) return results;

  const rawRows = tableText.split(/\n\s*\|-[^\n]*/).slice(1);
  if (rawRows.length < 3) return results;

  // Build 2D header/data matrix accounting for rowspan/colspan in header rows
  const grid = [];
  const occupied = [];
  for (let r = 0; r < rawRows.length; r++) {
    const rowCells = splitWikiRowCells(rawRows[r]);
    if (rowCells.length === 0) continue;
    const gRow = (occupied[r] ||= []);
    let col = 0;
    for (const cell of rowCells) {
      while (gRow[col] !== undefined) col++;
      for (let dr = 0; dr < cell.rowspan; dr++) {
        const targetR = (occupied[r + dr] ||= []);
        for (let dc = 0; dc < cell.colspan; dc++) {
          targetR[col + dc] = cell;
        }
      }
      col += cell.colspan;
    }
    grid.push(gRow);
  }

  // Case A: Districts are rows, parties are columns
  const headerRows = grid.slice(0, Math.min(3, grid.length));
  const maxCols = Math.max(...headerRows.map((r) => r.length), 0);

  let mpVoteCol = -1;
  let mpPctCol = -1;
  let validCol = -1;
  let dataStartRow = 1;

  for (let r = 0; r < headerRows.length; r++) {
    for (let c = 0; c < maxCols; c++) {
      const txt = headerRows[r][c]?.text || '';
      const folded = foldTr(txt);
      if (
        (folded === 'memleket' || folded === 'mp' || folded.includes('memleketpartisi')) &&
        mpVoteCol < 0
      ) {
        mpVoteCol = c;
        if (r + 1 < headerRows.length) {
          const sub0 = foldTr(headerRows[r + 1][c]?.text || '');
          const sub1 = foldTr(headerRows[r + 1][c + 1]?.text || '');
          if (sub0 === 'oy' || sub0 === 'oysayisi' || sub0 === 'sayi') {
            dataStartRow = Math.max(dataStartRow, r + 2);
            if (sub1 === '' || sub1 === 'yuzde' || headerRows[r + 1][c + 1]?.text.includes('%')) {
              mpPctCol = c + 1;
            }
          }
        }
      }
      if (
        (folded === 'gecerlioy' ||
          folded === 'toplamgecerlioy' ||
          folded === 'toplamoy' ||
          (folded === 'toplam' && c > 0)) &&
        validCol < 0
      ) {
        validCol = c;
      }
    }
  }

  if (mpVoteCol >= 0) {
    for (let r = dataStartRow; r < grid.length; r++) {
      const row = grid[r];
      const nFold = foldTr(row[0]?.text || '');
      if (!nFold || nFold === 'oy' || nFold === 'yuzde') continue;
      const matchedId = matchCellToIlce(row[0], validIlceFoldMap);
      if (!matchedId) continue;

      const mpVotes = parseTrInt(row[mpVoteCol]?.raw || '');
      const validVotes = validCol >= 0 ? parseTrInt(row[validCol]?.raw || '') : null;
      const explicitPct = mpPctCol >= 0 ? parseTrPct(row[mpPctCol]?.raw || '') : null;

      let effValid = validVotes;
      if ((!effValid || effValid <= 0) && mpVotes !== null) {
        let sumCols = 0;
        for (let c = 1; c < row.length; c++) {
          const hTop = foldTr(headerRows[0]?.[c]?.text || '');
          const hSub = foldTr(headerRows[1]?.[c]?.text || '');
          if (hTop.includes('katilim') || hTop.includes('kayitli') || hTop.includes('secmen') || hTop.includes('gecersiz')) continue;
          if (hSub.includes('yuzde') || headerRows[1]?.[c]?.text.includes('%')) continue;
          if (c > 1 && headerRows[0]?.[c] === headerRows[0]?.[c - 1]) continue;
          const v = parseTrInt(row[c]?.raw || '');
          if (v !== null && v > 0) sumCols += v;
        }
        if (sumCols >= mpVotes && sumCols > 0) effValid = sumCols;
      }

      if (mpVotes !== null || explicitPct !== null) {
        const share =
          mpVotes !== null && effValid && effValid > 0
            ? Number(((mpVotes / effValid) * 100).toFixed(4))
            : explicitPct ?? 0;
        results[matchedId] = {
          mpVotes: mpVotes ?? 0,
          validVotes: effValid ?? 0,
          mpShare: share,
        };
      }
    }
    if (Object.keys(results).length > 0) return results;
  }

  // Case B: Transposed table — rows are Parties, columns are İlçeler
  let ilceCols = {}; // colIndex -> ilceId
  let headerRowIdx = -1;
  for (let r = 0; r < Math.min(3, grid.length); r++) {
    const hits = {};
    for (let c = 1; c < grid[r].length; c++) {
      const id = matchCellToIlce(grid[r][c], validIlceFoldMap);
      if (id && !hits[c]) hits[c] = id;
    }
    if (Object.keys(hits).length >= 2) {
      ilceCols = hits;
      headerRowIdx = r;
      break;
    }
  }
  if (headerRowIdx >= 0) {
    let mpRow = null;
    let totalRow = null;
    for (let r = headerRowIdx + 1; r < grid.length; r++) {
      const label = foldTr(grid[r][0]?.text || '');
      if (label === 'memleket' || label === 'memleketpartisi' || label === 'mp') {
        mpRow = grid[r];
      }
      if (label === 'toplam' || label === 'gecerlioy' || label === 'toplamgecerlioy') {
        totalRow = grid[r];
      }
    }
    if (mpRow) {
      for (const [colIdxStr, ilceId] of Object.entries(ilceCols)) {
        const c = Number(colIdxStr);
        const mpV = parseTrInt(mpRow[c]?.raw || '');
        let totV = totalRow ? parseTrInt(totalRow[c]?.raw || '') : null;
        if (!totV || totV <= 0) {
          let s = 0;
          for (let r = headerRowIdx + 1; r < grid.length; r++) {
            const lbl = foldTr(grid[r][0]?.text || '');
            if (!lbl || lbl.includes('katilim') || lbl.includes('kayitli') || lbl.includes('gecersiz') || lbl.includes('toplam')) continue;
            const v = parseTrInt(grid[r][c]?.raw || '');
            if (v !== null && v > 0) s += v;
          }
          if (s > 0) totV = s;
        }
        if (mpV !== null && totV && totV > 0) {
          results[ilceId] = {
            mpVotes: mpV,
            validVotes: totV,
            mpShare: Number(((mpV / totV) * 100).toFixed(4)),
          };
        }
      }
    }
  }

  return results;
}

async function discoverProvince2023Titles() {
  const discovered = new Set();
  for (const catTitle of [
    'Kategori:İllere göre 2023 Türkiye genel seçimleri',
    'Kategori:İllere göre 2023 Türkiye cumhurbaşkanlığı ve genel seçimleri',
    'Kategori:2023 Türkiye genel seçimleri',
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
      for (const m of data.query?.categorymembers || []) {
        if (m.title && m.title.includes('2023')) discovered.add(m.title);
      }
      cmcontinue = data.continue?.cmcontinue;
    } while (cmcontinue);
  }

  // Also grab links from main election page
  let plcontinue;
  do {
    const data = await apiGet({
      action: 'query',
      prop: 'links',
      titles: '2023 Türkiye genel seçimleri',
      pllimit: '500',
      plnamespace: '0',
      ...(plcontinue ? { plcontinue } : {}),
    });
    const page = data.query?.pages?.[0];
    for (const l of page?.links || []) {
      if (l.title && l.title.includes('2023')) discovered.add(l.title);
    }
    plcontinue = data.continue?.plcontinue;
  } while (plcontinue);

  const byProvId = {};
  const arr = [...discovered];
  for (const [ilId, aliases] of Object.entries(PROVINCE_NAMES)) {
    const fAliases = aliases.map(foldTr);
    const match = arr.find((t) => {
      const m = t.match(/^(.+?)'(?:da|de|ta|te)\s+2023\s+Türkiye\s+(?:cumhurbaşkanlığı\s+ve\s+)?genel seçimleri$/i);
      return m && fAliases.includes(foldTr(m[1]));
    });
    if (match) byProvId[ilId] = match;
  }

  // Probe locative patterns for any missing provinces
  const missing = Object.keys(PROVINCE_NAMES).filter((id) => !byProvId[id]);
  if (missing.length > 0) {
    const candidates = [];
    for (const id of missing) {
      for (const name of PROVINCE_NAMES[id]) {
        for (const sfx of ['da', 'de', 'ta', 'te']) {
          candidates.push({ id, title: `${name}'${sfx} 2023 Türkiye cumhurbaşkanlığı ve genel seçimleri` });
          candidates.push({ id, title: `${name}'${sfx} 2023 Türkiye genel seçimleri` });
        }
      }
    }
    const chunk = 40;
    for (let i = 0; i < candidates.length; i += chunk) {
      const b = candidates.slice(i, i + chunk);
      const data = await apiGet({
        action: 'query',
        titles: b.map((x) => x.title).join('|'),
        redirects: '1',
      });
      const existing = new Set((data.query?.pages || []).filter((p) => !p.missing).map((p) => p.title));
      const rMap = Object.fromEntries((data.query?.redirects || []).map((r) => [r.from, r.to]));
      for (const item of b) {
        const resolved = rMap[item.title] || item.title;
        if (existing.has(resolved) && !byProvId[item.id]) {
          byProvId[item.id] = resolved;
        }
      }
    }
  }
  return byProvId;
}

async function fetchPagesWikitext(titles) {
  const out = {};
  const chunk = 20;
  for (let i = 0; i < titles.length; i += chunk) {
    const batch = titles.slice(i, i + chunk);
    const data = await apiGet({
      action: 'query',
      prop: 'revisions',
      rvprop: 'content',
      rvslots: 'main',
      redirects: '1',
      titles: batch.join('|'),
    });
    const rMap = Object.fromEntries((data.query?.redirects || []).map((r) => [r.from, r.to]));
    const nMap = Object.fromEntries((data.query?.normalized || []).map((n) => [n.from, n.to]));
    const pagesByTitle = {};
    for (const p of data.query?.pages || []) {
      if (!p.missing) {
        const text = p.revisions?.[0]?.slots?.main?.content ?? p.revisions?.[0]?.content ?? '';
        pagesByTitle[p.title] = text;
      }
    }
    for (const req of batch) {
      const n1 = nMap[req] || req;
      const r1 = rMap[n1] || n1;
      if (pagesByTitle[r1]) out[req] = pagesByTitle[r1];
    }
    await sleep(120);
  }
  return out;
}

const ABROAD_TITLE = '2023 Türkiye cumhurbaşkanlığı ve genel seçimlerinde yurt dışı oyları';
const GUMRUK_TITLE = '2023 Türkiye cumhurbaşkanlığı ve genel seçimlerinde gümrük oyları';

async function main() {
  const isOffline = process.argv.includes('--offline');
  let rawCache = fs.existsSync(RAW_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(RAW_CACHE_PATH, 'utf8'))
    : null;

  if (!isOffline) {
    let provTitleMap = rawCache?.provTitleMap || {};
    if (Object.keys(provTitleMap).length < 81) {
      console.log('Discovering 2023 Wikipedia province pages...');
      provTitleMap = await discoverProvince2023Titles();
      console.log(`Discovered ${Object.keys(provTitleMap).length}/81 province pages.`);
    }
    const existingPages = rawCache?.pages || {};
    const wantedTitles = [
      '2023 Türkiye genel seçimleri',
      ABROAD_TITLE,
      GUMRUK_TITLE,
      ...Object.values(provTitleMap),
    ];
    const missingTitles = wantedTitles.filter((t) => !existingPages[t]);
    if (missingTitles.length > 0) {
      console.log(`Fetching wikitext for ${missingTitles.length} missing Wikipedia pages...`);
      const fetched = await fetchPagesWikitext(missingTitles);
      Object.assign(existingPages, fetched);
    }
    rawCache = { fetchedAt: new Date().toISOString(), provTitleMap, pages: existingPages };
    fs.mkdirSync(path.dirname(RAW_CACHE_PATH), { recursive: true });
    fs.writeFileSync(RAW_CACHE_PATH, JSON.stringify(rawCache));
  }

  const base23 = JSON.parse(fs.readFileSync(path.resolve('src/data/baseline2023.json'), 'utf8'));
  const { provTitleMap, pages } = rawCache;

  // 1. Abroad countries + Customs
  const wtAbroad = pages[ABROAD_TITLE] || '';
  const wtGumruk = pages[GUMRUK_TITLE] || '';

  const pickParliamentarySecimTablosu = (secText) => {
    for (const m of secText.matchAll(/\{\{Seçim tablosu\}\}([\s\S]*?)\|\}/g)) {
      if (!isPresidentialTable(m[1]) && isParliamentarySectionOrTable(m[1])) {
        return parseSecimTablosuForMp(m[1]);
      }
    }
    return null;
  };

  const abroadCountries = {};
  const sectionRe = /^===\s*\{\{bayraksimge\|[^}]+\}\}\s*\[\[([^\]]+)\]\]\s*===$/gm;
  const matches = [...wtAbroad.matchAll(sectionRe)];
  for (let i = 0; i < matches.length; i++) {
    const trName = matches[i][1].split('|')[0].trim();
    const id = COUNTRY_META[trName];
    if (!id) continue;
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : wtAbroad.indexOf('== Kaynakça ==');
    const secText = wtAbroad.slice(start, end >= 0 ? end : wtAbroad.length);
    const parsed = pickParliamentarySecimTablosu(secText);
    if (parsed) {
      abroadCountries[id] = parsed;
    }
  }

  let customs = { foundMp: false, mpVotes: 0, validVotes: 0, mpShare: 0 };
  if (wtGumruk) {
    const idxStart = wtGumruk.indexOf('== Toplu sonuçlar ==');
    const idxEnd = wtGumruk.indexOf('==Karayolları');
    const gumSec = wtGumruk.slice(idxStart >= 0 ? idxStart : 0, idxEnd >= 0 ? idxEnd : wtGumruk.length);
    customs = pickParliamentarySecimTablosu(gumSec) || customs;
  }

  // 2. National MP benchmark
  const wtNational = pages['2023 Türkiye genel seçimleri'] || '';
  let national = { foundMp: false, mpVotes: 0, validVotes: 0, mpShare: 0 };
  const natRowMatch = wtNational.match(
    /\[\[Memleket Partisi\]\][^\n]*\|\|\s*([0-9.]+)\s*\|\|\s*([0-9,]+)\s*\|\|\s*([0-9.]+)\s*\|\|\s*([0-9,]+)\s*\|\|\s*([0-9.]+)\s*\|\|\s*([0-9,]+)/i
  );
  if (natRowMatch) {
    const domV = parseTrInt(natRowMatch[1]) || 0;
    const abrV = parseTrInt(natRowMatch[3]) || 0;
    const totV = parseTrInt(natRowMatch[5]) || 0;
    const totPct = parseTrPct(natRowMatch[6]) || 0;
    national = {
      foundMp: true,
      domesticMpVotes: domV,
      abroadMpVotes: abrV,
      mpVotes: totV,
      validVotes: 54442588,
      mpShare: totPct,
    };
  }

  // 3. Province & ilce parsing
  const provinces = {};
  const ilceler = {};

  for (const [ilId, title] of Object.entries(provTitleMap)) {
    const wt = pages[title] || '';
    const provIlces = base23.ilceler.filter((i) => i.ilId === ilId);
    const validIlceFoldMap = new Map();
    for (const ilc of provIlces) {
      validIlceFoldMap.set(foldTr(ilc.name), ilc.id);
      if (ilc.name === 'Merkez') {
        for (const alias of PROVINCE_NAMES[ilId] || []) {
          validIlceFoldMap.set(foldTr(alias), ilc.id);
          validIlceFoldMap.set(foldTr(`${alias} Merkez`), ilc.id);
        }
      }
      // Common compound Turkish ilçe aliases
      if (ilc.id === '55-19-mayis') validIlceFoldMap.set('ondokuzmayis', ilc.id);
    }

    // Check parliamentary {{Seçim tablosu}} blocks in this province page (skip presidential!)
    let provMpVotes = 0;
    let provValidVotes = 0;
    const regionTotals = [];
    for (const m of wt.matchAll(/\{\{Seçim tablosu\}\}([\s\S]*?)\|\}/g)) {
      if (isPresidentialTable(m[1])) continue;
      if (!isParliamentarySectionOrTable(m[1])) continue;
      const parsed = parseSecimTablosuForMp(m[1]);
      if (parsed.validVotes > 0) {
        regionTotals.push(parsed);
      }
    }
    if (regionTotals.length > 0) {
      // Pick the largest table as overall province total (or sum if multiple district-only tables)
      const sorted = [...regionTotals].sort((a, b) => b.validVotes - a.validVotes);
      provValidVotes = sorted[0].validVotes;
      provMpVotes = sorted[0].mpVotes;
    }

    const provIlceResults = {};
    for (const wm of wt.matchAll(/\{\|[^\n]*wikitable[\s\S]*?\|\}/gi)) {
      const parsedMap = parseWikitableIlcelerForMp(wm[0], validIlceFoldMap);
      Object.assign(provIlceResults, parsedMap);
    }

    // Track province summary
    const provShare =
      provValidVotes > 0 ? Number(((provMpVotes / provValidVotes) * 100).toFixed(4)) : 0;
    provinces[ilId] = {
      title,
      mpVotes: provMpVotes,
      validVotes: provValidVotes,
      mpShare: provShare,
      matchedIlces: Object.keys(provIlceResults).length,
      totalIlces: provIlces.length,
    };

    Object.assign(ilceler, provIlceResults);
  }

  const out = {
    fetchedAt: rawCache.fetchedAt,
    national,
    abroadTotalMpVotes:
      Object.values(abroadCountries).reduce((s, x) => s + (x.mpVotes || 0), 0) + customs.mpVotes,
    abroadCountries,
    customs,
    provinces,
    ilceler,
  };

  fs.writeFileSync(path.resolve('scripts/data/mp_2023_raw.json'), JSON.stringify(out, null, 2));
  console.log('Saved scripts/data/mp_2023_raw.json');
  console.log(`National MP: ${national.mpVotes} / ${national.validVotes} (${national.mpShare}%)`);
  console.log(
    `Abroad countries matched: ${Object.keys(abroadCountries).length}/73, Customs MP: ${customs.mpVotes}, Total Abroad+Customs MP: ${out.abroadTotalMpVotes}`
  );
  const totalMatchedIlces = Object.keys(ilceler).length;
  const totalIlceMpVotes = Object.values(ilceler).reduce((s, x) => s + (x.mpVotes || 0), 0);
  const totalProvMpVotes = Object.values(provinces).reduce((s, x) => s + (x.mpVotes || 0), 0);
  console.log(
    `Matched provinces: ${Object.keys(provinces).length}/81 (sum prov MP votes=${totalProvMpVotes}), Matched ilces: ${totalMatchedIlces}/${base23.ilceler.length} (sum ilce MP votes=${totalIlceMpVotes})`
  );
  const missingProvs = Object.entries(provinces).filter(([, p]) => p.matchedIlces < p.totalIlces);
  if (missingProvs.length > 0) {
    console.log(
      'Provinces with partial/zero ilce matches:',
      missingProvs.slice(0, 20).map(([id, p]) => `${id}:${p.matchedIlces}/${p.totalIlces}(${p.mpShare}%)`).join(', ')
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
