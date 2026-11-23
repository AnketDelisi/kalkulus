import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';

const TARGET_YEARS = ['1961', '1965', '1969', '1973', '1977', '1983', '1987'];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function fetchRawBuffer(urlStr) {
  return new Promise((resolve, reject) => {
    const client = urlStr.startsWith('https:') ? https : http;
    const req = client.get(
      urlStr,
      {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        insecureHTTPParser: true,
        timeout: 25000,
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const nextUrl = new URL(res.headers.location, urlStr).toString();
          res.resume();
          resolve(fetchRawBuffer(nextUrl));
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('close', () => resolve(Buffer.concat(chunks)));
        res.on('error', () => resolve(Buffer.concat(chunks)));
      }
    );
    req.on('timeout', () => req.destroy(new Error('Request timeout')));
    req.on('error', reject);
  });
}

async function fetchWithRetry(url, opts, retries = 4) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetch(url, opts);
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`  [retry ${attempt}/${retries}] ${url}: ${err.message}`);
      await sleep(1000 * attempt);
    }
  }
}

async function fetchRawBufferWithRetry(url, retries = 4) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const buf = await fetchRawBuffer(url);
      if (buf.length > 500) return buf;
      throw new Error(`Short buffer (${buf.length} bytes)`);
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`  [retry report ${attempt}/${retries}] ${url}: ${err.message}`);
      await sleep(1000 * attempt);
    }
  }
}

function decodeWin1254(buf) {
  try {
    return new TextDecoder('windows-1254').decode(buf);
  } catch {
    return buf.toString('latin1');
  }
}

function cleanHtmlText(str) {
  return str
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseOracleReportHtml(html) {
  const trBlocks = [...html.matchAll(/<tr\s+valign=top>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);

  let columns = null;
  const rows = [];

  for (const tr of trBlocks) {
    if (/Kay.tl.\s*se.men/i.test(tr.replace(/&nbsp;/gi, ' '))) {
      const tdMatches = [...tr.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => cleanHtmlText(m[1]));
      const nonEmpty = tdMatches.filter((t) => t.length > 0);
      columns = nonEmpty;
      continue;
    }

    if (!columns) continue;

    const tds = [...tr.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)].map((m) => ({
      attrs: m[1],
      raw: m[2],
      text: cleanHtmlText(m[2]),
    }));

    const coloredTds = tds.filter((td) => /color=["']?#7f0000["']?/i.test(td.raw));
    if (coloredTds.length === 0) continue;

    const isTopLevel = /width=95\b/i.test(tds[0]?.attrs || '') && cleanHtmlText(tds[0]?.raw || '').length > 0;
    const isIlceRow = /colspan=2\b/i.test(tds[0]?.attrs || '') && cleanHtmlText(tds[1]?.raw || '').length > 0;

    if (!isTopLevel && !isIlceRow) continue;

    const label = isTopLevel ? tds[0].text : tds[1].text;
    const startIdx = isTopLevel ? 4 : 3;

    const numValues = [];
    for (let i = startIdx; i < tds.length; i += 2) {
      const valStr = tds[i].text.replace(/[^\d-]/g, '');
      numValues.push(valStr ? Number(valStr) : 0);
    }

    const partyCols = columns.slice(4);
    const parties = {};
    for (let p = 0; p < partyCols.length; p++) {
      parties[partyCols[p]] = numValues[3 + p] ?? 0;
    }

    rows.push({
      type: isTopLevel ? (label.toLowerCase().startsWith('türkiye') ? 'country' : 'province') : 'ilce',
      name: label,
      registeredVoters: numValues[0] ?? 0,
      turnout: numValues[1] ?? 0,
      validVotes: numValues[2] ?? 0,
      parties,
    });
  }

  return { columns, rows };
}

async function openYearSession(year) {
  const baseUrl = 'https://biruni.tuik.gov.tr/secimdagitimapp';
  const r0 = await fetchWithRetry(`${baseUrl}/secim.zul`, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const rawCookies = r0.headers.getSetCookie ? r0.headers.getSetCookie() : [r0.headers.get('set-cookie')];
  const cookieHeader = rawCookies
    .filter(Boolean)
    .map((c) => c.split(';')[0])
    .join('; ');
  const html = await r0.text();

  const dtid = html.match(/z\.dtid=["']([^"']+)["']/)?.[1];
  const pfx = html.match(/id="(z_[a-z0-9]+_)0"/)?.[1];

  async function zkau(params) {
    const body = new URLSearchParams({ dtid, ...params }).toString();
    const res = await fetchWithRetry(`${baseUrl}/zkau`, {
      method: 'POST',
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Cookie: cookieHeader,
      },
      body,
    });
    return res.text();
  }

  const resp1 = await zkau({
    'cmd.0': 'onSelect',
    'uuid.0': `${pfx}7`,
    'data.0': `${pfx}p3`,
  });

  const yearMatches = [...resp1.matchAll(/<tr id="(z_[a-z0-9]+_[a-z0-9]+)"[^>]*>\s*<td[^>]*>([^<]+)/g)];
  const yearId = yearMatches.find((m) => m[2].trim() === year)?.[1];
  if (!yearId) {
    throw new Error(`Year ${year} not found in listbox 72`);
  }

  await zkau({
    'cmd.0': 'onCheck',
    'uuid.0': `${pfx}g2`,
    'data.0': 'true',
  });

  const respYear = await zkau({
    'cmd.0': 'onSelect',
    'uuid.0': `${pfx}72`,
    'data.0': yearId,
  });

  const provMatches = [...respYear.matchAll(/<tr id="(z_[a-z0-9]+_[a-z0-9]+)"[^>]*>\s*<td[^>]*>([^<]+)/g)];
  return { pfx, zkau, provMatches };
}

async function scrapeYear(year, existingYearData, saveCheckpoint) {
  let session = await openYearSession(year);
  console.log(`[${year}] Found ${session.provMatches.length} electoral circles/provinces`);

  const yearData = existingYearData || {
    year,
    columns: null,
    country: null,
    provinces: {},
  };

  for (let i = 0; i < session.provMatches.length; i++) {
    const provRawName = session.provMatches[i][2].trim();
    if (yearData.provinces[provRawName]?.ilceler?.length > 0) {
      continue;
    }

    let success = false;
    for (let attempt = 1; attempt <= 3 && !success; attempt++) {
      try {
        const provItemId = session.provMatches[i][1];
        const respReport = await session.zkau({
          'cmd.0': 'onSelect',
          'uuid.0': `${session.pfx}b2`,
          'data.0': provItemId,
          'cmd.1': 'onClick',
          'uuid.1': `${session.pfx}e3`,
        });

        const redirectUrl = respReport.match(/<d>(https?:\/\/rapory\.tuik\.gov\.tr\/[^<]+)<\/d>/)?.[1];
        if (!redirectUrl) {
          throw new Error(`No redirect URL for ${provRawName}: ${respReport.slice(0, 200)}`);
        }

        const buf = await fetchRawBufferWithRetry(redirectUrl);
        const repHtml = decodeWin1254(buf);
        const parsed = parseOracleReportHtml(repHtml);

        if (!parsed.columns || parsed.rows.length === 0) {
          throw new Error(`Empty parsed report for ${provRawName}`);
        }

        if (!yearData.columns && parsed.columns) {
          yearData.columns = parsed.columns;
        }

        const countryRow = parsed.rows.find((r) => r.type === 'country');
        if (countryRow && !yearData.country) {
          yearData.country = countryRow;
        }

        const provRow = parsed.rows.find((r) => r.type === 'province');
        const ilceRows = parsed.rows.filter((r) => r.type === 'ilce');

        yearData.provinces[provRawName] = {
          name: provRawName,
          summary: provRow || null,
          ilceler: ilceRows,
        };
        success = true;
      } catch (err) {
        console.warn(`  [${year}] Error on ${provRawName} (attempt ${attempt}/3): ${err.message}. Re-opening session...`);
        await sleep(1500 * attempt);
        session = await openYearSession(year);
      }
    }

    if (!success) {
      throw new Error(`[${year}] Failed to fetch ${provRawName} after 3 session retries`);
    }

    if ((i + 1) % 10 === 0 || i === session.provMatches.length - 1) {
      saveCheckpoint(yearData);
      console.log(`  [${year}] ${i + 1}/${session.provMatches.length} (${provRawName}: ${yearData.provinces[provRawName].ilceler.length} ilçeler)`);
    }
  }

  saveCheckpoint(yearData);
  return yearData;
}

async function main() {
  const outPath = 'scripts/data/tuik_1961_1987_ilceler_raw.json';
  const existing = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : {};

  for (const year of TARGET_YEARS) {
    const existingProvs = Object.keys(existing[year]?.provinces || {}).length;
    if (existingProvs >= 67) {
      console.log(`[${year}] Already complete (${existingProvs} provinces)`);
      continue;
    }
    await scrapeYear(year, existing[year], (yd) => {
      existing[year] = yd;
      fs.writeFileSync(outPath, JSON.stringify(existing, null, 2));
    });
  }

  for (const y of TARGET_YEARS) {
    const d = existing[y];
    const provs = Object.values(d.provinces);
    const totalIlces = provs.reduce((acc, p) => acc + p.ilceler.length, 0);
    console.log(`Summary ${y}: ${provs.length} circles/provinces, ${totalIlces} ilçe rows, parties: ${d.columns?.slice(4).join(', ')}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
