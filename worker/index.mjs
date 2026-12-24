const SHORT_ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SHORT_ID_LENGTH = 8;
const MAX_PAYLOAD_BYTES = 512 * 1024;
const ONE_YEAR_SECONDS = 31536000;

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
      const name = escapeXml(String(item.name || '').slice(0, 14));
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
      const share = `%${formatSharePct(it.share)}`;
      if (mode === 'parliamentary' && Number.isFinite(Number(it.seats))) {
        return `${it.name}: ${it.seats} MV (${share})`;
      }
      if (mode === 'local' && Number.isFinite(Number(it.seats))) {
        return `${it.name}: ${it.seats} İl (${share})`;
      }
      return `${it.name}: ${share}`;
    })
    .join(' · ');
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, origin, hostname } = url;

    // Enforce HTTPS for production hostnames
    if (
      url.protocol === 'http:' &&
      (hostname === 'kalkulus.org' || hostname === 'www.kalkulus.org')
    ) {
      return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301);
    }

    const isRead = request.method === 'GET' || request.method === 'HEAD';
    const isHead = request.method === 'HEAD';

    // POST /api/share
    if (pathname === '/api/share' && request.method === 'POST') {
      if (!env.SCENARIOS) {
        return jsonResponse({ error: 'KV_NOT_CONFIGURED' }, 503);
      }
      const rawText = await request.text();
      if (rawText.length > MAX_PAYLOAD_BYTES) {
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
        !payload.scenario.nationalTargetShares
      ) {
        return jsonResponse({ error: 'INVALID_SCENARIO' }, 400);
      }

      const id = generateShortId();
      const title =
        typeof payload.title === 'string' && payload.title.trim()
          ? payload.title.trim().slice(0, 80)
          : 'Kalkülüs Seçim Projeksiyonu';
      const summary =
        payload.summary && typeof payload.summary === 'object' ? payload.summary : null;

      const record = {
        id,
        title,
        summary,
        scenario: payload.scenario,
        createdAt: new Date().toISOString(),
      };

      await env.SCENARIOS.put(`s:${id}`, JSON.stringify(record), {
        expirationTtl: ONE_YEAR_SECONDS,
      });

      return jsonResponse({ id, url: `${origin}/s/${id}` }, 201);
    }

    // GET/HEAD /api/share/:id
    const apiMatch = pathname.match(/^\/api\/share\/([a-zA-Z0-9_-]{4,24})\/?$/);
    if (apiMatch && isRead) {
      if (!env.SCENARIOS) {
        return jsonResponse({ error: 'KV_NOT_CONFIGURED' }, 503);
      }
      const id = apiMatch[1];
      const stored = await env.SCENARIOS.get(`s:${id}`);
      if (!stored) {
        return jsonResponse({ error: 'NOT_FOUND' }, 404);
      }
      return new Response(isHead ? null : stored, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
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

      if (record) {
        const ogTitle = `${record.title} — KALKÜLÜS`;
        const ogDesc = buildDescription(record);
        const ogUrl = `${origin}/s/${id}`;
        const ogImg = `${origin}/og-image.png?v=2`;

        html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtmlAttr(ogTitle)}</title>`);
        html = replaceMetaTag(html, 'property', 'og:title', ogTitle);
        html = replaceMetaTag(html, 'property', 'og:description', ogDesc);
        html = replaceMetaTag(html, 'property', 'og:url', ogUrl);
        html = replaceMetaTag(html, 'property', 'og:image', ogImg);
        html = replaceMetaTag(html, 'name', 'twitter:title', ogTitle);
        html = replaceMetaTag(html, 'name', 'twitter:description', ogDesc);
        html = replaceMetaTag(html, 'name', 'twitter:image', ogImg);
      }

      return new Response(isHead ? null : html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
