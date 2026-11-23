import fs from 'node:fs';
import path from 'node:path';

const rawWiki = JSON.parse(fs.readFileSync('scripts/data/wiki_1961_1983_raw.json', 'utf8'));
const outDir = path.resolve('scripts/data/ysk_1983_split');
fs.mkdirSync(outDir, { recursive: true });

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KalkulusArchive/1.0',
};

const SPLIT_ILS = ['01', '06', '16', '34', '35', '42', '45', '55', '67'];

async function downloadFile(url, destPath) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

async function main() {
  // 1. Download YSK PDFs referenced in Wikipedia for all 9 split provinces
  for (const il of SPLIT_ILS) {
    const text = rawWiki.years['1983'].provinces[il].text;
    const m = text.match(/https:\/\/web\.archive\.org\/web\/\d+\/https?:\/\/www\.ysk\.gov\.tr\/[^\s|<}\]]+\.pdf/i);
    if (!m) {
      console.log(`[PDF ${il}] No Wayback YSK PDF link in wikitext`);
      continue;
    }
    // Use id_ flag so Wayback serves raw PDF bytes instead of toolbar HTML wrapper
    const rawPdfUrl = m[0].replace(/\/web\/(\d+)\//, '/web/$1id_/');
    const dest = path.join(outDir, `${il}.pdf`);
    try {
      const len = await downloadFile(rawPdfUrl, dest);
      const magic = fs.readFileSync(dest).slice(0, 5).toString();
      console.log(`[PDF ${il}] Downloaded ${len} bytes (magic=${JSON.stringify(magic)}) from ${rawPdfUrl}`);
    } catch (e) {
      console.log(`[PDF ${il}] Failed: ${e.message} (${rawPdfUrl})`);
    }
  }

  // 2. Query Wayback CDX for 1983 secim_sorgu pages
  const cdxUrl =
    'https://web.archive.org/cdx/search/cdx?url=www5.tbmm.gov.tr/develop/owa/secim_sorgu*&filter=statuscode:200&output=json&collapse=urlkey';
  try {
    const res = await fetch(cdxUrl, { headers: HEADERS, signal: AbortSignal.timeout(25000) });
    if (res.ok) {
      const rows = await res.json();
      const hits1983 = rows.filter((r) => String(r[2] || '').includes('1983'));
      fs.writeFileSync(path.join(outDir, 'cdx_1983.json'), JSON.stringify(hits1983, null, 2));
      console.log(`[CDX] Total rows=${rows.length}, 1983 rows=${hits1983.length}`);
    } else {
      console.log(`[CDX] HTTP ${res.status}`);
    }
  } catch (e) {
    console.log(`[CDX] Failed: ${e.message}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
