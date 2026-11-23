import fs from 'node:fs';
import path from 'node:path';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KalkulusArchive/1.0',
};

const TARGET_CODES = new Set([
  '101', '102',
  '601', '602', '603', '604',
  '1601', '1602',
  '3401', '3402', '3403', '3404', '3405', '3406',
  '3501', '3502', '3503',
  '4201', '4202',
  '4501', '4502',
  '5501', '5502',
  '6701', '6702',
]);

async function fetchTextWin1254(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const peek = buf.toString('latin1').slice(0, 1200).toLowerCase();
      if (peek.includes('utf-8')) return buf.toString('utf8');
      return new TextDecoder('windows-1254').decode(buf);
    } catch (err) {
      if (attempt === 2) throw err;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
}

async function main() {
  const cdx = JSON.parse(fs.readFileSync('scripts/data/ysk_1983_split/cdx_1983.json', 'utf8'));

  // Query CDX on www.tbmm.gov.tr as well (in case 2002-2003 snapshots also captured ilceler/sandik pages)
  let extraCdx = [];
  try {
    const res = await fetch(
      'https://web.archive.org/cdx/search/cdx?url=www.tbmm.gov.tr/develop/owa/secim_sorgu*&filter=statuscode:200&output=json&collapse=urlkey',
      { headers: HEADERS, signal: AbortSignal.timeout(25000) }
    );
    if (res.ok) {
      const rows = await res.json();
      extraCdx = rows.filter((r) => String(r[2] || '').includes('1983'));
    }
  } catch {
    // ignore optional CDX failure
  }

  const allCdx = [...cdx, ...extraCdx];
  const byKey = new Map();
  let cevreleriSnap = null;
  const ilceSnaps = new Map();

  for (const r of allCdx) {
    const [, ts, orig] = r;
    if (!orig) continue;
    if (orig.includes('secim_cevreleri?p_secim_yili=1983')) {
      cevreleriSnap = { ts, orig };
    }
    const mPart = orig.match(/secim_cevresi_partiler\?.*p_il_kodu=(\d+)/);
    if (mPart && TARGET_CODES.has(mPart[1]) && !byKey.has(mPart[1])) {
      byKey.set(mPart[1], { ts, orig });
    }
    const mIlce = orig.match(/ilce.*p_il_kodu=(\d+)|p_il_kodu=(\d+).*ilce/i);
    if (mIlce) {
      const code = mIlce[1] || mIlce[2];
      if (TARGET_CODES.has(code) && !ilceSnaps.has(code)) {
        ilceSnaps.set(code, { ts, orig });
      }
    }
  }

  console.log(`Found cevreleriSnap=${Boolean(cevreleriSnap)}, circleSnaps=${byKey.size}/25, ilceSnaps=${ilceSnaps.size}`);

  const out = { cevreleri: null, circles: {}, ilceCdxCount: ilceSnaps.size };
  if (cevreleriSnap) {
    const u = `https://web.archive.org/web/${cevreleriSnap.ts}id_/${cevreleriSnap.orig}`;
    out.cevreleri = { url: u, html: await fetchTextWin1254(u) };
    console.log(`Fetched secim_cevreleri len=${out.cevreleri.html.length}`);
  }

  for (const code of TARGET_CODES) {
    const snap = byKey.get(code);
    if (!snap) {
      console.log(`[MISSING] code=${code}`);
      continue;
    }
    const u = `https://web.archive.org/web/${snap.ts}id_/${snap.orig}`;
    const html = await fetchTextWin1254(u);
    let ilceHtml = '';
    const iSnap = ilceSnaps.get(code);
    if (iSnap) {
      const iu = `https://web.archive.org/web/${iSnap.ts}id_/${iSnap.orig}`;
      try {
        ilceHtml = await fetchTextWin1254(iu);
      } catch {
        // optional
      }
    }
    out.circles[code] = { url: u, html, ilceHtml };
    console.log(`[${code}] htmlLen=${html.length}${ilceHtml ? `, ilceHtmlLen=${ilceHtml.length}` : ''}`);
  }

  const oldPath = path.resolve('scripts/data/tbmm_1983_circles.json');
  if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);

  const outPath = path.resolve('scripts/data/tbmm_1983_wayback.json');
  fs.writeFileSync(outPath, JSON.stringify(out), 'utf8');
  console.log(`Saved ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
