import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { matchSeoRoute } from '../seoRoutes';
import { normalizeTr } from '../text';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');

interface WorkerModule {
  default: {
    fetch(request: Request, env: Record<string, unknown>): Promise<Response>;
  };
}

async function loadWorker(): Promise<WorkerModule['default']> {
  const workerPath = resolve(repoRoot, 'worker/index.mjs');
  const mod = (await import(workerPath)) as WorkerModule;
  return mod.default;
}

function createMockEnv() {
  const kvMap = new Map<string, string | Uint8Array>();
  const baseHtml = `<!doctype html>
<html lang="tr">
  <head>
    <title>KALKÜLÜS - Türkiye Seçim Projeksiyonu</title>
    <meta name="description" content="Default desc" />
    <meta name="robots" content="index, follow" />
    <meta name="kalkulus-root" content="/" />
    <link rel="canonical" href="https://kalkulus.org/" />
    <meta property="og:title" content="Default" />
    <meta property="og:description" content="Default desc" />
    <meta property="og:url" content="https://kalkulus.org/" />
    <meta property="og:image" content="https://kalkulus.org/og-image.png?v=2" />
    <meta name="twitter:title" content="Default" />
    <meta name="twitter:description" content="Default desc" />
    <meta name="twitter:image" content="https://kalkulus.org/og-image.png?v=2" />
  </head>
  <body><div id="root"></div></body>
</html>`;

  return {
    kvMap,
    SCENARIOS: {
      async put(key: string, value: string | Uint8Array) {
        if (typeof value === 'string') {
          kvMap.set(key, value);
        } else {
          kvMap.set(key, new Uint8Array(value));
        }
      },
      async get(key: string, type?: string) {
        const val = kvMap.get(key);
        if (val === undefined) return null;
        if (type === 'arrayBuffer') return val instanceof Uint8Array ? val.slice().buffer : null;
        return typeof val === 'string' ? val : null;
      },
    },
    ASSETS: {
      async fetch(req: Request) {
        const url = new URL(req.url);
        if (url.pathname === '/' || url.pathname === '/index.html') {
          return new Response(baseHtml, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
        return new Response('Not found', { status: 404 });
      },
    },
  };
}

describe('Turkish search normalization', () => {
  it('matches Turkish dotted/dotless I and diacritics reliably', () => {
    expect(normalizeTr('İstanbul')).toBe('istanbul');
    expect(normalizeTr('İSTANBUL')).toBe('istanbul');
    expect(normalizeTr('Iğdır')).toBe('igdir');
    expect(normalizeTr('IĞDIR')).toBe('igdir');
    expect(normalizeTr('Şanlıurfa')).toBe('sanliurfa');
    expect(normalizeTr('Çanakkale')).toBe('canakkale');
    expect(normalizeTr('Gümüşhane')).toBe('gumushane');
    expect(normalizeTr('Ödemiş')).toBe('odemis');
  });
});

describe('SEO route parity across manifest, client matcher, worker, and sitemap', () => {
  it('keeps all 48 archive slugs and 3 mode routes in 1-to-1 sync with seoRoutes.json', async () => {
    const manifest = JSON.parse(
      readFileSync(resolve(repoRoot, 'src/data/seoRoutes.json'), 'utf8')
    ) as {
      routes: Array<{ path: string; kind: 'mode' | 'archive'; mode?: string; archiveId?: string }>;
    };
    const sitemapSrc = readFileSync(resolve(repoRoot, 'public/sitemap.xml'), 'utf8');

    const manifestArchiveRoutes = manifest.routes
      .filter((r) => r.kind === 'archive')
      .map((r) => r.path)
      .sort();
    const sitemapArchiveRoutes = [...sitemapSrc.matchAll(/kalkulus\.org(\/arsiv\/[^<]+)/g)]
      .map((m) => m[1])
      .sort();

    expect(manifestArchiveRoutes.length).toBe(48);
    expect(sitemapArchiveRoutes).toEqual(manifestArchiveRoutes);

    for (const route of manifest.routes) {
      const matched = matchSeoRoute(route.path);
      expect(matched).not.toBeNull();
      if (route.kind === 'mode') {
        expect(matched).toEqual({ kind: 'mode', mode: route.mode });
      } else {
        expect(matched).toEqual({ kind: 'archive', archiveId: route.archiveId });
      }
      expect(sitemapSrc).toContain(`https://kalkulus.org${route.path}`);
    }

    const worker = await loadWorker();
    const env = createMockEnv();
    for (const route of ['/genel', '/cumhurbaskanligi', '/yerel', '/arsiv/1950-genel', '/arsiv/2024-yerel']) {
      const res = await worker.fetch(new Request(`https://kalkulus.org${route}`), env);
      expect(res.status).toBe(200);
    }
  });
});

describe('Cloudflare Worker share, OG, security, and archive routes', () => {
  it('preserves party/candidate names across POST /api/share, GET /s/:id, and GET /og/:id.svg', async () => {
    const worker = await loadWorker();
    const env = createMockEnv();

    const shareReq = new Request('https://kalkulus.org/api/share', {
      method: 'POST',
      headers: {
        Origin: 'https://kalkulus.org',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '198.51.100.10',
      },
      body: JSON.stringify({
        title: 'Test Senaryosu',
        summary: {
          mode: 'parliamentary',
          items: [
            { name: 'CHP', color: '#E30A17', share: 36.4, seats: 245 },
            { name: 'AKP', color: '#F59300', share: 34.1, seats: 220 },
          ],
        },
        scenario: {
          nationalTargetShares: { CHP: 36.4, AKP: 34.1 },
        },
      }),
    });

    const shareRes = await worker.fetch(shareReq, env);
    expect(shareRes.status).toBe(201);
    const created = (await shareRes.json()) as { id: string; url: string };
    expect(created.id).toMatch(/^[a-z0-9]{8}$/);
    expect(created.url).toBe(`https://kalkulus.org/s/${created.id}`);

    const pageRes = await worker.fetch(
      new Request(`https://kalkulus.org/s/${created.id}`, { method: 'GET' }),
      env
    );
    expect(pageRes.status).toBe(200);
    expect(pageRes.headers.get('X-Frame-Options')).toBe('DENY');
    const html = await pageRes.text();
    expect(html).toContain('CHP: 245 MV (%36,4)');
    expect(html).toContain('AKP: 220 MV (%34,1)');
    expect(html).not.toContain('undefined:');

    const svgRes = await worker.fetch(
      new Request(`https://kalkulus.org/og/${created.id}.svg`, { method: 'GET' }),
      env
    );
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(svgRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    const svg = await svgRes.text();
    expect(svg).toContain('>CHP<');
    expect(svg).toContain('>AKP<');
  });

  it('rejects POST /api/share without allowed Origin and enforces rate limit', async () => {
    const worker = await loadWorker();
    const env = createMockEnv();

    const noOriginRes = await worker.fetch(
      new Request('https://kalkulus.org/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario: { nationalTargetShares: { CHP: 50 } } }),
      }),
      env
    );
    expect(noOriginRes.status).toBe(403);

    const ip = '198.51.100.99';
    let lastStatus = 0;
    let retryAfter: string | null = null;
    for (let i = 0; i < 21; i++) {
      const res = await worker.fetch(
        new Request('https://kalkulus.org/api/share', {
          method: 'POST',
          headers: {
            Origin: 'https://kalkulus.org',
            'Content-Type': 'application/json',
            'CF-Connecting-IP': ip,
          },
          body: JSON.stringify({ scenario: { nationalTargetShares: { CHP: 50 } } }),
        }),
        env
      );
      lastStatus = res.status;
      retryAfter = res.headers.get('Retry-After');
    }
    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
  });

  it('serves newly synced historical archive routes and security headers on /api/polls', async () => {
    const worker = await loadWorker();
    const env = createMockEnv();

    for (const route of ['/arsiv/1950-genel', '/arsiv/1961-senato', '/arsiv/1989-yerel', '/arsiv/2007-referandum']) {
      const res = await worker.fetch(new Request(`https://kalkulus.org${route}`), env);
      expect(res.status).toBe(200);
      expect(res.headers.get('X-Frame-Options')).toBe('DENY');
      const html = await res.text();
      expect(html).toContain(`https://kalkulus.org${route}`);
    }

    const pollsRes = await worker.fetch(new Request('https://kalkulus.org/api/polls'), env);
    expect(pollsRes.status).toBe(200);
    expect(pollsRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(pollsRes.headers.get('X-Frame-Options')).toBe('DENY');
  });
});
