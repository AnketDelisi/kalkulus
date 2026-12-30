import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeXml } from './lib/text.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const manifestPath = resolve(repoRoot, 'src/data/seoRoutes.json');
const sitemapPath = resolve(repoRoot, 'public/sitemap.xml');

/**
 * Builds deterministic XML sitemap markup from a parsed `seoRoutes.json` manifest.
 */
export function generateSitemapXml(manifest) {
  const baseUrl = String(manifest?.baseUrl || 'https://kalkulus.org').replace(/\/+$/, '');
  const entries = [
    ...(Array.isArray(manifest?.staticPages) ? manifest.staticPages : []),
    ...(Array.isArray(manifest?.routes) ? manifest.routes : []),
  ];

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map((entry) => {
      const loc = `${baseUrl}${entry.path}`;
      return `  <url><loc>${escapeXml(loc)}</loc><lastmod>${escapeXml(entry.lastmod)}</lastmod><changefreq>${escapeXml(entry.changefreq)}</changefreq><priority>${escapeXml(entry.priority)}</priority></url>`;
    }),
    '</urlset>',
    '',
  ];

  return { xml: lines.join('\n'), count: entries.length };
}

function runCli() {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const { xml, count } = generateSitemapXml(manifest);

  if (process.argv.includes('--check')) {
    const existing = readFileSync(sitemapPath, 'utf8');
    if (existing !== xml) {
      console.error('public/sitemap.xml is out of sync with src/data/seoRoutes.json. Run: npm run build:seo');
      process.exit(1);
    }
    console.log(`SEO check passed: ${count} URLs in sync.`);
  } else {
    writeFileSync(sitemapPath, xml, 'utf8');
    console.log(`Generated public/sitemap.xml with ${count} URLs from src/data/seoRoutes.json.`);
  }
}

const isDirectRun =
  Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runCli();
}
