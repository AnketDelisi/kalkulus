import { buildDescription, buildOgSvg, sanitizeShareSummary } from './og.mjs';
import { handlePollsRequest } from './polls.mjs';
import {
  MAX_PAYLOAD_BYTES,
  ONE_YEAR_SECONDS,
  SECURITY_HEADERS,
  checkShareRateLimit,
  decodeBase64ToBytes,
  escapeHtmlAttr,
  generateShortId,
  isAllowedShareOrigin,
  jsonResponse,
  readStreamWithByteLimit,
} from './security.mjs';
import { handleSeoLandingRoute, injectRootBase, replaceMetaTag } from './seo.mjs';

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
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'X-Robots-Tag': 'noindex, nofollow',
            ...SECURITY_HEADERS,
          },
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
      return handlePollsRequest(env, isHead);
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
      let html = injectRootBase(await assetRes.text());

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
    if (isRead) {
      const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
      const seoRes = await handleSeoLandingRoute(request, env, normalizedPath, isHead);
      if (seoRes) return seoRes;
    }

    return env.ASSETS.fetch(request);
  },
};
