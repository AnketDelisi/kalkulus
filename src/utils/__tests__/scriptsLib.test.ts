import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');

interface ApportionModule {
  apportionInts(weights: number[], targetSum: number): number[];
  resolveMerge(id: string, mergeMap: Record<string, string> | undefined, maxDepth?: number): string;
}

interface TextModule {
  normTr(input: unknown): string;
  parseIntTr(input: unknown): number;
  stripHtmlTags(
    html: unknown,
    options?: { stripSup?: boolean; stripEditSection?: boolean }
  ): string;
  escapeXml(input: unknown): string;
}

interface HttpModule {
  sleep(ms: number): Promise<void>;
  withRetry<T>(
    fn: (attempt: number) => Promise<T>,
    opts?: { retries?: number; baseDelayMs?: number; sleepFn?: (ms: number) => Promise<void> }
  ): Promise<T>;
}

interface BuildSeoModule {
  generateSitemapXml(manifest: {
    baseUrl?: string;
    staticPages?: Array<{ path: string; lastmod: string; changefreq: string; priority: string }>;
    routes?: Array<{ path: string; lastmod: string; changefreq: string; priority: string }>;
  }): { xml: string; count: number };
}

async function loadScriptModule<T>(relPath: string): Promise<T> {
  return (await import(resolve(repoRoot, relPath))) as T;
}

describe('scripts/lib/apportion.mjs', () => {
  it('apportions integers proportionally with exact sum invariant and deterministic ties', async () => {
    const { apportionInts } = await loadScriptModule<ApportionModule>('scripts/lib/apportion.mjs');

    expect(apportionInts([], 100)).toEqual([]);
    expect(apportionInts([10, 20, 30], 0)).toEqual([0, 0, 0]);
    expect(apportionInts([10, 20, 30], -5)).toEqual([0, 0, 0]);

    // Zero total weights distribute round-robin
    expect(apportionInts([0, 0, 0], 5)).toEqual([2, 2, 1]);

    // Largest remainder preserves exact sum
    const out = apportionInts([1, 1, 1], 10);
    expect(out.reduce((a, b) => a + b, 0)).toBe(10);
    expect(out).toEqual([4, 3, 3]);

    // Larger weight breaks fractional ties
    const weighted = apportionInts([50, 30, 20], 101);
    expect(weighted.reduce((a, b) => a + b, 0)).toBe(101);
    expect(weighted).toEqual([51, 30, 20]);
  });

  it('resolves multi-hop merge chains safely with cycle and depth guards', async () => {
    const { resolveMerge } = await loadScriptModule<ApportionModule>('scripts/lib/apportion.mjs');

    expect(resolveMerge('81', undefined)).toBe('81');
    expect(resolveMerge('81', { '81': '14' })).toBe('14');
    expect(resolveMerge('A', { A: 'B', B: 'C', C: 'D' })).toBe('D');
    // Cycle guard terminates cleanly without infinite loop
    expect(resolveMerge('A', { A: 'B', B: 'A' })).toBe('B');
    // Respects maxDepth cap
    expect(resolveMerge('A', { A: 'B', B: 'C', C: 'D' }, 2)).toBe('B');
  });
});

describe('scripts/lib/text.mjs', () => {
  it('folds Turkish, Latin, and circumflex characters into lowercase ASCII keys', async () => {
    const { normTr } = await loadScriptModule<TextModule>('scripts/lib/text.mjs');

    expect(normTr('İstanbul')).toBe('istanbul');
    expect(normTr('İSTANBUL')).toBe('istanbul');
    expect(normTr('Iğdır')).toBe('igdir');
    expect(normTr('IĞDIR')).toBe('igdir');
    expect(normTr('Şanlıurfa')).toBe('sanliurfa');
    expect(normTr('Çanakkale')).toBe('canakkale');
    expect(normTr('Kâğıthane')).toBe('kagithane');
    expect(normTr('Hakkâri / Yüksekova')).toBe('hakkariyuksekova');
    expect(normTr('')).toBe('');
    expect(normTr(null)).toBe('');
  });

  it('parses Turkish formatted integer counts and handles non-numeric strings', async () => {
    const { parseIntTr } = await loadScriptModule<TextModule>('scripts/lib/text.mjs');

    expect(parseIntTr('1.234.567')).toBe(1234567);
    expect(parseIntTr('42 500')).toBe(42500);
    expect(parseIntTr('0')).toBe(0);
    expect(parseIntTr('—')).toBe(0);
    expect(parseIntTr(null)).toBe(0);
  });

  it('strips scripts, styles, hidden spans, optional sup/editsection tags, and escapes XML', async () => {
    const { stripHtmlTags, escapeXml } = await loadScriptModule<TextModule>('scripts/lib/text.mjs');

    const raw =
      '<style>.x{}</style><script>alert(1)</script><b>CHP</b><sup>[1]</sup>' +
      '<span style="display:none">hidden</span>' +
      '<span class="mw-editsection">[değiştir]</span>&nbsp;1.200&amp;5';

    expect(stripHtmlTags(raw, { stripSup: true, stripEditSection: true })).toBe('CHP 1.200&5');
    expect(stripHtmlTags(raw, { stripSup: false, stripEditSection: true })).toBe('CHP [1] 1.200&5');
    expect(escapeXml(`<a href="x&y">'z'</a>`)).toBe('&lt;a href=&quot;x&amp;y&quot;&gt;&apos;z&apos;&lt;/a&gt;');
  });
});

describe('scripts/lib/http.mjs', () => {
  it('retries transient failures up to the limit and resolves on recovery', async () => {
    const { withRetry } = await loadScriptModule<HttpModule>('scripts/lib/http.mjs');

    const delays: number[] = [];
    let calls = 0;
    const result = await withRetry(
      async (attempt) => {
        calls = attempt;
        if (attempt < 3) throw new Error(`transient_${attempt}`);
        return 'ok';
      },
      {
        retries: 4,
        baseDelayMs: 100,
        sleepFn: async (ms) => {
          delays.push(ms);
        },
      }
    );

    expect(result).toBe('ok');
    expect(calls).toBe(3);
    expect(delays).toEqual([100, 200]);

    await expect(
      withRetry(
        async () => {
          throw new Error('permanent_fail');
        },
        {
          retries: 2,
          baseDelayMs: 50,
          sleepFn: async () => {},
        }
      )
    ).rejects.toThrow('permanent_fail');
  });
});

describe('scripts/build-seo.mjs', () => {
  it('generates XML matching public/sitemap.xml from src/data/seoRoutes.json without side effects', async () => {
    const { generateSitemapXml } = await loadScriptModule<BuildSeoModule>('scripts/build-seo.mjs');

    const manifest = JSON.parse(readFileSync(resolve(repoRoot, 'src/data/seoRoutes.json'), 'utf8'));
    const diskSitemap = readFileSync(resolve(repoRoot, 'public/sitemap.xml'), 'utf8');

    const { xml, count } = generateSitemapXml(manifest);
    expect(count).toBe(53);
    expect(xml).toBe(diskSitemap);

    const escaped = generateSitemapXml({
      baseUrl: 'https://example.org/',
      staticPages: [{ path: '/a?x=1&y=2', lastmod: '2026-12-31', changefreq: 'weekly', priority: '1.0' }],
      routes: [],
    });
    expect(escaped.count).toBe(1);
    expect(escaped.xml).toContain('https://example.org/a?x=1&amp;y=2');
  });
});
