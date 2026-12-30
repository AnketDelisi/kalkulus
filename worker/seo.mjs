import seoManifest from '../src/data/seoRoutes.json' with { type: 'json' };
import { SECURITY_HEADERS, escapeHtmlAttr } from './security.mjs';

export const SEO_LANDING_ROUTES = Object.fromEntries(
  seoManifest.routes.map((entry) => [
    entry.path,
    { title: entry.title, description: entry.description },
  ])
);

export function replaceMetaTag(html, attrName, attrValue, content) {
  const escaped = escapeHtmlAttr(content);
  const re = new RegExp(`<meta[^>]*${attrName}=["']${attrValue}["'][^>]*>`, 'i');
  const tag = `<meta ${attrName}="${attrValue}" content="${escaped}" />`;
  if (re.test(html)) {
    return html.replace(re, tag);
  }
  return html.replace('</head>', `  ${tag}\n</head>`);
}

export function injectRootBase(html) {
  let out = html;
  if (!/<base\s/i.test(out)) {
    out = out.replace(/<head([^>]*)>/i, '<head$1>\n    <base href="/" />');
  }
  out = out.replace(
    /<meta[^>]*name=["']kalkulus-root["'][^>]*>/i,
    '<meta name="kalkulus-root" content="/" />'
  );
  return out;
}

export async function handleSeoLandingRoute(request, env, normalizedPath, isHead) {
  const seoMeta = SEO_LANDING_ROUTES[normalizedPath];
  if (!seoMeta) return null;

  const assetRes = await env.ASSETS.fetch(
    new Request(new URL('/', request.url), { method: 'GET' })
  );
  let html = injectRootBase(await assetRes.text());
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
