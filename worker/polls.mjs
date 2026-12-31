import { SECURITY_HEADERS, jsonResponse, readStreamWithByteLimit } from './security.mjs';

export const MAX_POLLS_CSV_BYTES = 2 * 1024 * 1024;

export const POLL_PARTY_COLUMNS = [
  'AKP',
  'YENI',
  'DEM',
  'MHP',
  'IYI',
  'CHP',
  'A',
  'ZP',
  'YRP',
  'TIP',
  'BBP',
  'SAADET',
  'OTHER',
];

export function parseCsvRows(rawText) {
  const text = String(rawText ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function parsePollNumber(val) {
  const cleaned = String(val ?? '')
    .trim()
    .replace(/%/g, '')
    .replace(/\s+/g, '')
    .replace(/,/g, '.');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

export function csvToPollRecords(csvText) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
  const idx = new Map();
  header.forEach((h, i) => {
    if (h) idx.set(h, i);
  });

  const getCol = (r, name) => {
    const i = idx.get(name.toLowerCase());
    return i !== undefined ? String(r[i] ?? '').trim() : '';
  };

  const polls = [];
  for (let rIdx = 1; rIdx < rows.length; rIdx++) {
    const r = rows[rIdx];
    const pollsterId = getCol(r, 'pollsterId');
    if (!pollsterId) continue;

    const shares = {};
    for (const pid of POLL_PARTY_COLUMNS) {
      const val = parsePollNumber(getCol(r, pid));
      if (val !== undefined && val >= 0) {
        shares[pid] = val;
      }
    }
    if (Object.keys(shares).length === 0) continue;

    const id = getCol(r, 'id') || `${pollsterId}_${rIdx}`;
    const startDate = getCol(r, 'startDate');
    const endDate = getCol(r, 'endDate');
    const publishedDate = getCol(r, 'publishedDate') || endDate;
    const sampleSize = Math.round(parsePollNumber(getCol(r, 'sampleSize')) ?? 0);
    const provinceCount = Math.round(parsePollNumber(getCol(r, 'provinceCount')) ?? 0);
    const method = getCol(r, 'method') || 'CATI';
    const undecidedPct = parsePollNumber(getCol(r, 'undecidedPct'));
    const rawHandling = getCol(r, 'undecidedHandling');
    const undecidedHandling =
      rawHandling === 'kalkulus_distributed' || rawHandling === 'firm_distributed'
        ? rawHandling
        : undefined;
    const sourceName = getCol(r, 'sourceName') || pollsterId;
    const sourceUrl = getCol(r, 'sourceUrl') || undefined;
    const notesTr = getCol(r, 'notesTr') || undefined;

    const record = {
      id,
      pollsterId,
      startDate,
      endDate,
      publishedDate,
      sampleSize,
      provinceCount,
      method,
      sourceName,
      shares,
    };
    if (undecidedPct !== undefined) record.undecidedPct = undecidedPct;
    if (undecidedHandling) record.undecidedHandling = undecidedHandling;
    if (sourceUrl) record.sourceUrl = sourceUrl;
    if (notesTr) record.notesTr = notesTr;
    polls.push(record);
  }
  return polls;
}

export async function handlePollsRequest(env, isHead) {
  if (!env.POLLS_CSV_URL) {
    return isHead
      ? new Response(null, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=60',
            ...SECURITY_HEADERS,
          },
        })
      : jsonResponse({ source: 'bundled', polls: null }, 200, {
          'Cache-Control': 'public, max-age=60',
        });
  }

  try {
    const sheetRes = await fetch(env.POLLS_CSV_URL, {
      cf: { cacheTtl: 900, cacheEverything: true },
    });
    if (!sheetRes.ok) {
      throw new Error(`SHEET_HTTP_${sheetRes.status}`);
    }
    const csvText = await readStreamWithByteLimit(sheetRes.body, MAX_POLLS_CSV_BYTES);
    if (csvText === null) {
      throw new Error('SHEET_CSV_TOO_LARGE');
    }
    const polls = csvToPollRecords(csvText);
    if (polls.length === 0) {
      return isHead
        ? new Response(null, {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
              ...SECURITY_HEADERS,
            },
          })
        : jsonResponse({ source: 'fallback', polls: null }, 200, {
            'Cache-Control': 'no-store',
          });
    }
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=900',
      ...SECURITY_HEADERS,
    };
    if (isHead) return new Response(null, { status: 200, headers });
    return jsonResponse(
      {
        source: 'sheet',
        updatedAt: new Date().toISOString(),
        count: polls.length,
        polls,
      },
      200,
      headers
    );
  } catch {
    return isHead
      ? new Response(null, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...SECURITY_HEADERS,
          },
        })
      : jsonResponse({ source: 'fallback', polls: null }, 200, {
          'Cache-Control': 'no-store',
        });
  }
}
