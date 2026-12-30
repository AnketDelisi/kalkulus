const SHORT_ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SHORT_ID_LENGTH = 8;
const MAX_PAYLOAD_BYTES = 512 * 1024;
const MAX_POLLS_CSV_BYTES = 2 * 1024 * 1024;
const ONE_YEAR_SECONDS = 31536000;
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
};
const ALLOWED_SHARE_ORIGINS = new Set([
  'https://kalkulus.org',
  'https://www.kalkulus.org',
]);
const SHARE_RATE_LIMIT_WINDOW_MS = 60_000;
const SHARE_RATE_LIMIT_MAX_REQUESTS = 20;
const shareRateLimitStore = new Map();

function isAllowedShareOrigin(originHeader) {
  if (!originHeader) return false;
  if (ALLOWED_SHARE_ORIGINS.has(originHeader)) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(originHeader);
}

function checkShareRateLimit(clientKey, now = Date.now()) {
  if (shareRateLimitStore.size > 2000) {
    for (const [k, entry] of shareRateLimitStore.entries()) {
      if (now >= entry.resetAt) shareRateLimitStore.delete(k);
    }
  }
  const current = shareRateLimitStore.get(clientKey);
  if (!current || now >= current.resetAt) {
    shareRateLimitStore.set(clientKey, { count: 1, resetAt: now + SHARE_RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= SHARE_RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function decodeBase64ToBytes(b64) {
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function readStreamWithByteLimit(stream, maxBytes) {
  if (!stream) return '';
  const reader = stream.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

function sanitizeShareSummary(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const mode =
    raw.mode === 'presidential' || raw.mode === 'local' || raw.mode === 'parliamentary'
      ? raw.mode
      : 'parliamentary';
  const items = Array.isArray(raw.items)
    ? raw.items.slice(0, 8).map((it) => {
        if (!it || typeof it !== 'object') return null;
        const shareNum = Number(it.share);
        const seatsNum = it.seats !== undefined ? Number(it.seats) : undefined;
        const displayName = String(it.name ?? it.label ?? it.shortName ?? '').slice(0, 24);
        return {
          name: displayName,
          label: String(it.label ?? displayName).slice(0, 24),
          shortName: String(it.shortName ?? displayName).slice(0, 24),
          color: safeColor(it.color),
          share: Number.isFinite(shareNum) ? Math.max(0, Math.min(100, Number(shareNum.toFixed(2)))) : 0,
          ...(seatsNum !== undefined && Number.isFinite(seatsNum)
            ? { seats: Math.max(0, Math.min(600, Math.round(seatsNum))) }
            : {}),
        };
      }).filter(Boolean)
    : [];
  return { mode, items };
}

function generateShortId() {
  const bytes = new Uint8Array(SHORT_ID_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += SHORT_ID_ALPHABET[bytes[i] % SHORT_ID_ALPHABET.length];
  }
  return out;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeHtmlAttr(str) {
  return escapeXml(str);
}

function safeColor(color) {
  return /^#[0-9a-fA-F]{3,8}$/.test(String(color ?? '')) ? color : '#090A0F';
}

function formatSharePct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return '0.0';
  return n.toFixed(1).replace('.', ',');
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function buildOgSvg(record, id) {
  const title = record?.title ? String(record.title).slice(0, 64) : 'Kalkülüs — Seçim Projeksiyonu';
  const summary = record?.summary || {};
  const modeLabel =
    summary.mode === 'presidential'
      ? 'CUMHURBAŞKANLIĞI PROJEKSİYONU'
      : summary.mode === 'local'
      ? 'YEREL SEÇİM PROJEKSİYONU'
      : 'TBMM GENEL SEÇİM PROJEKSİYONU';
  const items = Array.isArray(summary.items) ? summary.items.slice(0, 5) : [];
  const maxShare = items.reduce((m, it) => Math.max(m, Number(it.share) || 0), 1);

  let barsSvg = '';
  if (items.length === 0) {
    barsSvg = `
      <text x="64" y="340" font-family="ui-sans-serif, system-ui, sans-serif" font-size="30" font-weight="700" fill="#090A0F">
        81 İl · 87 Seçim Çevresi · 973 İlçe · D'Hondt Simülatörü
      </text>
      <text x="64" y="388" font-family="ui-monospace, SFMono-Regular, monospace" font-size="22" fill="#475569">
        kalkulus.org — İnteraktif Türkiye &amp; KKTC Seçim Analiz Stüdyosu
      </text>
    `;
  } else {
    items.forEach((item, idx) => {
      const y = 248 + idx * 62;
      const name = escapeXml(String(item.name || item.shortName || item.label || '').slice(0, 14));
      const color = safeColor(item.color);
      const share = Number(item.share) || 0;
      const seats = Number.isFinite(Number(item.seats)) ? Number(item.seats) : null;
      const barWidth = Math.max(18, Math.round((share / maxShare) * 620));
      const statRight =
        seats !== null && summary.mode === 'parliamentary'
          ? `${seats} MV`
          : seats !== null && summary.mode === 'local'
          ? `${seats} İL`
          : `%${formatSharePct(share)}`;
      const statSub =
        seats !== null && (summary.mode === 'parliamentary' || summary.mode === 'local')
          ? `%${formatSharePct(share)}`
          : '';

      barsSvg += `
        <rect x="64" y="${y}" width="12" height="40" fill="${color}" />
        <text x="90" y="${y + 29}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="24" font-weight="800" fill="#090A0F">${name}</text>
        <rect x="260" y="${y + 5}" width="620" height="30" fill="#E2E8F0" />
        <rect x="260" y="${y + 5}" width="${barWidth}" height="30" fill="${color}" />
        <text x="910" y="${y + 29}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="26" font-weight="800" fill="#090A0F">${escapeXml(statRight)}</text>
        ${
          statSub
            ? `<text x="1136" y="${y + 28}" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="20" font-weight="600" fill="#475569">${escapeXml(statSub)}</text>`
            : ''
        }
      `;
    });
  }

  const footerUrl = id ? `kalkulus.org/s/${escapeXml(id)}` : 'kalkulus.org';
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FAF7F0" />
  <rect x="20" y="20" width="1160" height="590" fill="#FFFFFF" stroke="#090A0F" stroke-width="4" />
  <rect x="20" y="20" width="1160" height="84" fill="#090A0F" />
  <text x="64" y="73" font-family="ui-sans-serif, system-ui, sans-serif" font-size="30" font-weight="900" letter-spacing="4" fill="#FFFFFF">KALKÜLÜS</text>
  <text x="1136" y="70" text-anchor="end" font-family="ui-monospace, SFMono-Regular, monospace" font-size="18" font-weight="700" letter-spacing="1.5" fill="#CBD5E1">${escapeXml(modeLabel)}</text>
  <text x="64" y="176" font-family="ui-sans-serif, system-ui, sans-serif" font-size="40" font-weight="900" fill="#090A0F">${escapeXml(title)}</text>
  <line x1="64" y1="206" x2="1136" y2="206" stroke="#090A0F" stroke-width="2" />
  ${barsSvg}
  <line x1="64" y1="556" x2="1136" y2="556" stroke="#CBD5E1" stroke-width="1.5" />
  <text x="64" y="586" font-family="ui-monospace, SFMono-Regular, monospace" font-size="18" font-weight="700" fill="#090A0F">${footerUrl}</text>
  <text x="1136" y="586" text-anchor="end" font-family="ui-sans-serif, system-ui, sans-serif" font-size="17" font-weight="600" fill="#64748B">Türkiye Seçim Projeksiyon Stüdyosu</text>
</svg>`;
}

function buildDescription(record) {
  const items = Array.isArray(record?.summary?.items) ? record.summary.items.slice(0, 4) : [];
  if (items.length === 0) {
    return '81 il, 87 seçim çevresi ve 973 ilçe verisiyle interaktif Türkiye seçim projeksiyonu.';
  }
  const mode = record?.summary?.mode;
  return items
    .map((it) => {
      const displayName = String(it.name || it.shortName || it.label || '').trim() || '—';
      const share = `%${formatSharePct(it.share)}`;
      if (mode === 'parliamentary' && Number.isFinite(Number(it.seats))) {
        return `${displayName}: ${it.seats} MV (${share})`;
      }
      if (mode === 'local' && Number.isFinite(Number(it.seats))) {
        return `${displayName}: ${it.seats} İl (${share})`;
      }
      return `${displayName}: ${share}`;
    })
    .join(' · ');
}

const POLL_PARTY_COLUMNS = [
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

function parseCsvRows(rawText) {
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

function parsePollNumber(val) {
  const cleaned = String(val ?? '')
    .trim()
    .replace(/%/g, '')
    .replace(/\s+/g, '')
    .replace(/,/g, '.');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : undefined;
}

function csvToPollRecords(csvText) {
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

function replaceMetaTag(html, attrName, attrValue, content) {
  const escaped = escapeHtmlAttr(content);
  const re = new RegExp(
    `<meta[^>]*${attrName}=["']${attrValue}["'][^>]*>`,
    'i'
  );
  const tag = `<meta ${attrName}="${attrValue}" content="${escaped}" />`;
  if (re.test(html)) {
    return html.replace(re, tag);
  }
  return html.replace('</head>', `  ${tag}\n</head>`);
}

const SEO_LANDING_ROUTES = {
  '/genel': {
    title: 'Genel Seçim Simülatörü (TBMM 600 MV) — KALKÜLÜS',
    description:
      "81 il, 87 seçim çevresi, 973 ilçe ve yurt dışı sandıklarıyla D'Hondt milletvekili dağılımı, ittifak, baraj ve Hybrid Koridor Akışı simülatörü.",
  },
  '/cumhurbaskanligi': {
    title: 'Cumhurbaşkanlığı Seçim Simülatörü (1. ve 2. Tur) — KALKÜLÜS',
    description:
      'Aday bazlı hibrit coğrafya, 1. turda %50+1 hesabı ve 2. tur oy geçiş matrisi ile Türkiye Cumhurbaşkanlığı seçim simülasyonu.',
  },
  '/yerel': {
    title: 'Yerel Seçim Simülatörü (81 İl & 973 İlçe) — KALKÜLÜS',
    description:
      '30 büyükşehir, 51 il ve 973 ilçe belediyesi için yerel ittifak, başkan devamlılığı ve oy kayma simülasyonu.',
  },
  '/arsiv/2024-yerel': {
    title: '2024 Yerel Seçim Sonuçları & İnteraktif Harita — KALKÜLÜS',
    description: '2024 Mahalli İdareler Seçimi il ve 973 ilçe sonuçları, harita katmanları ve ne-olurdu simülasyonu.',
  },
  '/arsiv/2023-genel': {
    title: '2023 Genel Seçim Sonuçları (600 MV) & Harita — KALKÜLÜS',
    description: '14 Mayıs 2023 Milletvekili Genel Seçimi 87 seçim çevresi, 973 ilçe ve yurt dışı sonuçları.',
  },
  '/arsiv/2023-cb-1': {
    title: '2023 Cumhurbaşkanlığı 1. Tur Sonuçları & Harita — KALKÜLÜS',
    description: '14 Mayıs 2023 Cumhurbaşkanlığı Seçimi 1. tur il, ilçe ve yurt dışı sonuçları.',
  },
  '/arsiv/2023-cb-2': {
    title: '2023 Cumhurbaşkanlığı 2. Tur Sonuçları & Harita — KALKÜLÜS',
    description: '28 Mayıs 2023 Cumhurbaşkanlığı Seçimi 2. tur Erdoğan–Kılıçdaroğlu sonuçları ve karşılaştırma haritası.',
  },
  '/arsiv/2019-yerel': {
    title: '2019 Yerel Seçim Sonuçları & İnteraktif Harita — KALKÜLÜS',
    description: '2019 Yerel Seçimleri (23 Haziran İstanbul dahil) il ve ilçe sonuçları ile interaktif harita.',
  },
  '/arsiv/2018-genel': {
    title: '2018 Genel Seçim Sonuçları (600 MV) & Harita — KALKÜLÜS',
    description: '24 Haziran 2018 Milletvekili Genel Seçimi ittifak ve D\'Hondt sonuçları.',
  },
  '/arsiv/2018-cb': {
    title: '2018 Cumhurbaşkanlığı Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '24 Haziran 2018 Cumhurbaşkanlığı Seçimi 81 il ve ilçe bazlı sonuçları.',
  },
  '/arsiv/2017-referandum': {
    title: '2017 Anayasa Referandumu Sonuçları & Harita — KALKÜLÜS',
    description: '16 Nisan 2017 halkoylaması Evet/Hayır il, ilçe ve yurt dışı haritası.',
  },
  '/arsiv/2015-kasim': {
    title: 'Kasım 2015 Genel Seçim Sonuçları (550 MV) — KALKÜLÜS',
    description: '1 Kasım 2015 Milletvekili Genel Seçimi 85 seçim çevresi ve 550 milletvekili dağılımı.',
  },
  '/arsiv/2015-haziran': {
    title: 'Haziran 2015 Genel Seçim Sonuçları (550 MV) — KALKÜLÜS',
    description: '7 Haziran 2015 Milletvekili Genel Seçimi 85 seçim çevresi ve ilçe sonuçları.',
  },
  '/arsiv/2014-cb': {
    title: '2014 Cumhurbaşkanlığı Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '10 Ağustos 2014 Cumhurbaşkanlığı Seçimi il ve ilçe bazlı sonuçları.',
  },
  '/arsiv/2014-yerel': {
    title: '2014 Yerel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '30 Mart 2014 Mahalli İdareler Seçimi il ve ilçe sonuçları.',
  },
  '/arsiv/2011-genel': {
    title: '2011 Genel Seçim Sonuçları (550 MV) & Harita — KALKÜLÜS',
    description: '12 Haziran 2011 Milletvekili Genel Seçimi 85 seçim çevresi sonuçları.',
  },
  '/arsiv/2010-referandum': {
    title: '2010 Anayasa Referandumu Sonuçları & Harita — KALKÜLÜS',
    description: '12 Eylül 2010 halkoylaması Evet/Hayır il ve ilçe sonuçları.',
  },
  '/arsiv/2009-yerel': {
    title: '2009 Yerel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '29 Mart 2009 Mahalli İdareler Seçimi il ve ilçe sonuçları.',
  },
  '/arsiv/2007-referandum': {
    title: '2007 Anayasa Referandumu Sonuçları & Harita — KALKÜLÜS',
    description: '21 Ekim 2007 halkoylaması Evet/Hayır 81 il sonuçları ve haritası.',
  },
  '/arsiv/2007-genel': {
    title: '2007 Genel Seçim Sonuçları (550 MV) & Harita — KALKÜLÜS',
    description: '22 Temmuz 2007 Milletvekili Genel Seçimi il ve ilçe sonuçları.',
  },
  '/arsiv/2004-yerel': {
    title: '2004 Yerel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '28 Mart 2004 Mahalli İdareler Seçimi il ve ilçe belediye başkanlığı sonuçları.',
  },
  '/arsiv/2002-genel': {
    title: '2002 Genel Seçim Sonuçları (550 MV) & Harita — KALKÜLÜS',
    description: '3 Kasım 2002 Milletvekili Genel Seçimi %10 barajlı 550 sandalye dağılımı.',
  },
  '/arsiv/1999-yerel': {
    title: '1999 Yerel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '18 Nisan 1999 Mahalli İdareler Seçimi il ve ilçe belediye başkanlığı sonuçları.',
  },
  '/arsiv/1999-genel': {
    title: '1999 Genel Seçim Sonuçları (550 MV) & Harita — KALKÜLÜS',
    description: '18 Nisan 1999 Milletvekili Genel Seçimi il ve ilçe sonuçları.',
  },
  '/arsiv/1995-genel': {
    title: '1995 Genel Seçim Sonuçları (550 MV) & Harita — KALKÜLÜS',
    description: '24 Aralık 1995 Milletvekili Genel Seçimi il ve ilçe sonuçları.',
  },
  '/arsiv/1994-yerel': {
    title: '1994 Yerel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '27 Mart 1994 Mahalli İdareler Seçimi il ve ilçe belediye başkanlığı sonuçları.',
  },
  '/arsiv/1991-genel': {
    title: '1991 Genel Seçim Sonuçları (450 MV, 107 Çevre) — KALKÜLÜS',
    description: '20 Ekim 1991 Milletvekili Genel Seçimi 74 il ve 107 seçim çevresi sonuçları.',
  },
  '/arsiv/1989-yerel': {
    title: '1989 Yerel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '26 Mart 1989 Mahalli İdareler Seçimi il ve ilçe belediye başkanlığı sonuçları.',
  },
  '/arsiv/1988-referandum': {
    title: '1988 Anayasa Referandumu Sonuçları & Harita — KALKÜLÜS',
    description: '25 Eylül 1988 halkoylaması Evet/Hayır 67 il sonuçları ve haritası.',
  },
  '/arsiv/1987-referandum': {
    title: '1987 Anayasa Referandumu Sonuçları & Harita — KALKÜLÜS',
    description: '6 Eylül 1987 siyasi yasaklar halkoylaması Evet/Hayır 67 il sonuçları ve haritası.',
  },
  '/arsiv/1987-genel': {
    title: '1987 Genel Seçim Sonuçları (450 MV, 104 Çevre) — KALKÜLÜS',
    description: '29 Kasım 1987 Milletvekili Genel Seçimi 67 il, 104 seçim çevresi ve kontenjan sonuçları.',
  },
  '/arsiv/1984-yerel': {
    title: '1984 Yerel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '25 Mart 1984 Mahalli İdareler Seçimi 67 il ve ilçe belediye başkanlığı sonuçları.',
  },
  '/arsiv/1983-genel': {
    title: '1983 Genel Seçim Sonuçları (399 MV) & Harita — KALKÜLÜS',
    description: '6 Kasım 1983 Milletvekili Genel Seçimi 67 il ve 83 seçim çevresi sonuçları.',
  },
  '/arsiv/1982-referandum': {
    title: '1982 Anayasa Referandumu Sonuçları & Harita — KALKÜLÜS',
    description: '7 Kasım 1982 Anayasa halkoylaması Evet/Hayır 67 il sonuçları ve haritası.',
  },
  '/arsiv/1979-senato': {
    title: '1979 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '14 Ekim 1979 Cumhuriyet Senatosu üçte bir yenileme seçimi il sonuçları.',
  },
  '/arsiv/1977-senato': {
    title: '1977 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '5 Haziran 1977 Cumhuriyet Senatosu üçte bir yenileme seçimi il sonuçları.',
  },
  '/arsiv/1977-genel': {
    title: '1977 Genel Seçim Sonuçları (450 MV) & Harita — KALKÜLÜS',
    description: '5 Haziran 1977 Milletvekili Genel Seçimi 67 il sonuçları.',
  },
  '/arsiv/1975-senato': {
    title: '1975 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '12 Ekim 1975 Cumhuriyet Senatosu üçte bir yenileme seçimi il sonuçları.',
  },
  '/arsiv/1973-senato': {
    title: '1973 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '14 Ekim 1973 Cumhuriyet Senatosu üçte bir yenileme seçimi il sonuçları.',
  },
  '/arsiv/1973-genel': {
    title: '1973 Genel Seçim Sonuçları (450 MV) & Harita — KALKÜLÜS',
    description: '14 Ekim 1973 Milletvekili Genel Seçimi 67 il sonuçları.',
  },
  '/arsiv/1969-genel': {
    title: '1969 Genel Seçim Sonuçları (450 MV) & Harita — KALKÜLÜS',
    description: '12 Ekim 1969 Milletvekili Genel Seçimi 67 il sonuçları.',
  },
  '/arsiv/1968-senato': {
    title: '1968 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '2 Haziran 1968 Cumhuriyet Senatosu üçte bir yenileme seçimi il sonuçları.',
  },
  '/arsiv/1966-senato': {
    title: '1966 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '5 Haziran 1966 Cumhuriyet Senatosu üçte bir yenileme seçimi il sonuçları.',
  },
  '/arsiv/1965-genel': {
    title: '1965 Genel Seçim Sonuçları (Milli Bakiye, 450 MV) — KALKÜLÜS',
    description: '10 Ekim 1965 Milletvekili Genel Seçimi 533 sayılı kanun Milli Bakiye sonuçları.',
  },
  '/arsiv/1964-senato': {
    title: '1964 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '7 Haziran 1964 Cumhuriyet Senatosu üçte bir yenileme seçimi il sonuçları.',
  },
  '/arsiv/1961-senato': {
    title: '1961 Cumhuriyet Senatosu Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '15 Ekim 1961 Cumhuriyet Senatosu seçimi 67 il sonuçları.',
  },
  '/arsiv/1961-referandum': {
    title: '1961 Anayasa Referandumu Sonuçları & Harita — KALKÜLÜS',
    description: '9 Temmuz 1961 Anayasa halkoylaması Evet/Hayır 67 il sonuçları ve haritası.',
  },
  '/arsiv/1961-genel': {
    title: '1961 Genel Seçim Sonuçları (450 MV) & Harita — KALKÜLÜS',
    description: '15 Ekim 1961 Milletvekili Genel Seçimi 67 il sonuçları.',
  },
  '/arsiv/1957-genel': {
    title: '1957 Genel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '27 Ekim 1957 Milletvekili Genel Seçimi 67 il sonuçları ve haritası.',
  },
  '/arsiv/1954-genel': {
    title: '1954 Genel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '2 Mayıs 1954 Milletvekili Genel Seçimi il sonuçları ve haritası.',
  },
  '/arsiv/1950-genel': {
    title: '1950 Genel Seçim Sonuçları & Harita — KALKÜLÜS',
    description: '14 Mayıs 1950 Milletvekili Genel Seçimi il sonuçları ve haritası.',
  },
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, origin, hostname } = url;

    // Enforce HTTPS for production hostnames
    if (
      url.protocol === 'http:' &&
      (hostname === 'kalkulus.org' ||
        hostname === 'www.kalkulus.org' ||
        hostname === 'anket.kalkulus.org')
    ) {
      return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301);
    }

    const isRead = request.method === 'GET' || request.method === 'HEAD';
    const isHead = request.method === 'HEAD';

    // Subdomain routing: anket.kalkulus.org -> /anket/index.html (gated noindex until launch)
    if (
      (hostname === 'anket.kalkulus.org' && isRead && (pathname === '/' || pathname === '/index.html')) ||
      (isRead && (pathname === '/anket' || pathname === '/anket/' || pathname === '/anket/index.html'))
    ) {
      const assetRes = await env.ASSETS.fetch(
        new Request(new URL('/anket/index.html', request.url), { method: 'GET' })
      );
      if (!assetRes.ok) {
        return new Response(isHead ? null : 'Not found', {
          status: 404,
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', ...SECURITY_HEADERS },
        });
      }
      const html = await assetRes.text();
      return new Response(isHead ? null : html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Robots-Tag': 'noindex, nofollow',
          ...SECURITY_HEADERS,
        },
      });
    }

    // GET/HEAD /api/polls — live Google Sheet CSV feed with 15-min edge cache & fallback
    if (pathname === '/api/polls' && isRead) {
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
          : jsonResponse(
              { source: 'bundled', polls: null },
              200,
              { 'Cache-Control': 'public, max-age=60' }
            );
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
            : jsonResponse(
                { source: 'fallback', polls: null },
                200,
                { 'Cache-Control': 'no-store' }
              );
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
          : jsonResponse(
              { source: 'fallback', polls: null },
              200,
              { 'Cache-Control': 'no-store' }
            );
      }
    }

    // POST /api/share
    if (pathname === '/api/share' && request.method === 'POST') {
      if (!env.SCENARIOS) {
        return jsonResponse({ error: 'KV_NOT_CONFIGURED' }, 503);
      }
      const originHeader = request.headers.get('Origin');
      if (!isAllowedShareOrigin(originHeader)) {
        return jsonResponse({ error: 'FORBIDDEN_ORIGIN' }, 403);
      }
      const clientKey =
        request.headers.get('CF-Connecting-IP') ||
        request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
        'unknown';
      const rateCheck = checkShareRateLimit(clientKey);
      if (!rateCheck.allowed) {
        return jsonResponse(
          { error: 'RATE_LIMITED' },
          429,
          { 'Retry-After': String(rateCheck.retryAfterSec) }
        );
      }
      const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
      if (!contentType.startsWith('application/json')) {
        return jsonResponse({ error: 'UNSUPPORTED_MEDIA_TYPE' }, 415);
      }
      const contentLength = Number(request.headers.get('Content-Length'));
      if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
        return jsonResponse({ error: 'PAYLOAD_TOO_LARGE' }, 413);
      }
      const rawText = await readStreamWithByteLimit(request.body, MAX_PAYLOAD_BYTES);
      if (rawText === null) {
        return jsonResponse({ error: 'PAYLOAD_TOO_LARGE' }, 413);
      }
      let payload;
      try {
        payload = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: 'INVALID_JSON' }, 400);
      }
      if (
        !payload ||
        typeof payload !== 'object' ||
        !payload.scenario ||
        typeof payload.scenario !== 'object' ||
        Array.isArray(payload.scenario) ||
        !payload.scenario.nationalTargetShares ||
        typeof payload.scenario.nationalTargetShares !== 'object' ||
        Array.isArray(payload.scenario.nationalTargetShares) ||
        Object.keys(payload.scenario.nationalTargetShares).length > 200
      ) {
        return jsonResponse({ error: 'INVALID_SCENARIO' }, 400);
      }

      const id = generateShortId();
      const title =
        typeof payload.title === 'string' && payload.title.trim()
          ? payload.title.trim().slice(0, 80)
          : 'Kalkülüs Seçim Projeksiyonu';
      const summary = sanitizeShareSummary(payload.summary);
      let ogBytes = null;
      if (
        typeof payload.ogPngBase64 === 'string' &&
        payload.ogPngBase64.length > 0 &&
        payload.ogPngBase64.length <= 180000 &&
        payload.ogPngBase64.startsWith('iVBORw0KGgo')
      ) {
        ogBytes = decodeBase64ToBytes(payload.ogPngBase64);
      }

      const record = {
        id,
        title,
        summary,
        hasOgPng: Boolean(ogBytes),
        scenario: payload.scenario,
        createdAt: new Date().toISOString(),
      };

      try {
        await env.SCENARIOS.put(`s:${id}`, JSON.stringify(record), {
          expirationTtl: ONE_YEAR_SECONDS,
        });
        if (ogBytes) {
          await env.SCENARIOS.put(`og:${id}`, ogBytes, {
            expirationTtl: ONE_YEAR_SECONDS,
          });
        }
      } catch (err) {
        console.error(JSON.stringify({ event: 'kv_put_error', route: '/api/share', msg: String(err) }));
        return jsonResponse({ error: 'STORAGE_UNAVAILABLE' }, 503);
      }

      return jsonResponse({ id, url: `${origin}/s/${id}` }, 201);
    }

    // GET/HEAD /api/share/:id
    const apiMatch = pathname.match(/^\/api\/share\/([a-zA-Z0-9_-]{4,24})\/?$/);
    if (apiMatch && isRead) {
      if (!env.SCENARIOS) {
        return jsonResponse({ error: 'KV_NOT_CONFIGURED' }, 503);
      }
      const id = apiMatch[1];
      let stored = null;
      try {
        stored = await env.SCENARIOS.get(`s:${id}`);
      } catch (err) {
        console.error(JSON.stringify({ event: 'kv_get_error', route: '/api/share/:id', id, msg: String(err) }));
        return jsonResponse({ error: 'STORAGE_UNAVAILABLE' }, 503);
      }
      if (!stored) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      return new Response(isHead ? null : stored, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=86400, immutable',
          ...SECURITY_HEADERS,
        },
      });
    }

    // GET/HEAD /og/:id.png — dynamic raster OpenGraph card for X/WhatsApp/Telegram
    const ogPngMatch = pathname.match(/^\/og\/([a-zA-Z0-9_-]{4,24})\.png$/);
    if (ogPngMatch && isRead) {
      const id = ogPngMatch[1];
      if (env.SCENARIOS) {
        try {
          const buf = await env.SCENARIOS.get(`og:${id}`, 'arrayBuffer');
          if (buf && buf.byteLength > 0) {
            return new Response(isHead ? null : buf, {
              status: 200,
              headers: {
                'Content-Type': 'image/png',
                'Cache-Control': 'public, max-age=31536000, immutable',
                ...SECURITY_HEADERS,
              },
            });
          }
        } catch (err) {
          console.error(JSON.stringify({ event: 'kv_get_error', route: '/og/:id.png', id, msg: String(err) }));
        }
      }
      return env.ASSETS.fetch(
        new Request(new URL('/og-image.png', request.url), { method: request.method })
      );
    }

    // GET/HEAD /og/:id.svg
    const ogMatch = pathname.match(/^\/og\/([a-zA-Z0-9_-]{4,24})\.svg$/);
    if (ogMatch && isRead) {
      const id = ogMatch[1];
      let record = null;
      if (env.SCENARIOS) {
        try {
          const raw = await env.SCENARIOS.get(`s:${id}`);
          if (raw) record = JSON.parse(raw);
        } catch {
          record = null;
        }
      }
      return new Response(isHead ? null : buildOgSvg(record, record ? id : ''), {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': record ? 'public, max-age=86400' : 'public, max-age=300',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          ...SECURITY_HEADERS,
        },
      });
    }

    // GET/HEAD /s/:id — serve SPA index.html with injected OpenGraph metadata
    const sharePageMatch = pathname.match(/^\/s\/([a-zA-Z0-9_-]{4,24})\/?$/);
    if (sharePageMatch && isRead) {
      const id = sharePageMatch[1];
      const assetRes = await env.ASSETS.fetch(
        new Request(new URL('/', request.url), { method: 'GET' })
      );
      let html = await assetRes.text();

      // Ensure relative Vite assets (./assets/*, ./logos/*, ./tr-*.topo.json) resolve from root "/"
      if (!/<base\s/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, '<head$1>\n    <base href="/" />');
      }
      html = html.replace(
        /<meta[^>]*name=["']kalkulus-root["'][^>]*>/i,
        '<meta name="kalkulus-root" content="/" />'
      );

      let record = null;
      if (env.SCENARIOS) {
        try {
          const raw = await env.SCENARIOS.get(`s:${id}`);
          if (raw) record = JSON.parse(raw);
        } catch {
          record = null;
        }
      }

      const shareUrl = `${origin}/s/${id}`;
      html = html.replace(
        /<meta[^>]*name=["']robots["'][^>]*>/i,
        '<meta name="robots" content="noindex, follow" />'
      );
      html = html.replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/i,
        `<link rel="canonical" href="${escapeHtmlAttr(shareUrl)}" />`
      );

      if (record) {
        const ogTitle = `${record.title} — KALKÜLÜS`;
        const ogDesc = buildDescription(record);
        const ogImg = record.hasOgPng
          ? `${origin}/og/${id}.png`
          : `${origin}/og-image.png?v=2`;

        html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtmlAttr(ogTitle)}</title>`);
        html = replaceMetaTag(html, 'property', 'og:title', ogTitle);
        html = replaceMetaTag(html, 'property', 'og:description', ogDesc);
        html = replaceMetaTag(html, 'property', 'og:url', shareUrl);
        html = replaceMetaTag(html, 'property', 'og:image', ogImg);
        html = replaceMetaTag(html, 'name', 'twitter:title', ogTitle);
        html = replaceMetaTag(html, 'name', 'twitter:description', ogDesc);
        html = replaceMetaTag(html, 'name', 'twitter:image', ogImg);
      }

      return new Response(isHead ? null : html, {
        status: record ? 200 : 404,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Robots-Tag': 'noindex, follow',
          ...SECURITY_HEADERS,
        },
      });
    }

    // GET/HEAD programmatic SEO landing routes (/genel, /cumhurbaskanligi, /yerel, /arsiv/:slug)
    const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    const seoMeta = SEO_LANDING_ROUTES[normalizedPath];
    if (seoMeta && isRead) {
      const assetRes = await env.ASSETS.fetch(
        new Request(new URL('/', request.url), { method: 'GET' })
      );
      let html = await assetRes.text();
      if (!/<base\s/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, '<head$1>\n    <base href="/" />');
      }
      html = html.replace(
        /<meta[^>]*name=["']kalkulus-root["'][^>]*>/i,
        '<meta name="kalkulus-root" content="/" />'
      );
      const canonicalUrl = `https://kalkulus.org${normalizedPath}`;
      html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtmlAttr(seoMeta.title)}</title>`);
      html = html.replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/i,
        `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`
      );
      html = replaceMetaTag(html, 'name', 'description', seoMeta.description);
      html = replaceMetaTag(html, 'property', 'og:title', seoMeta.title);
      html = replaceMetaTag(html, 'property', 'og:description', seoMeta.description);
      html = replaceMetaTag(html, 'property', 'og:url', canonicalUrl);
      html = replaceMetaTag(html, 'name', 'twitter:title', seoMeta.title);
      html = replaceMetaTag(html, 'name', 'twitter:description', seoMeta.description);
      return new Response(isHead ? null : html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, must-revalidate',
          ...SECURITY_HEADERS,
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
