import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..');
const manifestPath = resolve(repoRoot, 'src/data/seoRoutes.json');
const sitemapPath = resolve(repoRoot, 'public/sitemap.xml');

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const baseUrl = String(manifest.baseUrl || 'https://kalkulus.org').replace(/\/+$/, '');

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const entries = [
  ...(Array.isArray(manifest.staticPages) ? manifest.staticPages : []),
  ...(Array.isArray(manifest.routes) ? manifest.routes : []),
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

const output = lines.join('\n');

if (process.argv.includes('--check')) {
  const existing = readFileSync(sitemapPath, 'utf8');
  if (existing !== output) {
    console.error('public/sitemap.xml is out of sync with src/data/seoRoutes.json. Run: npm run build:seo');
    process.exit(1);
  }
  console.log(`SEO check passed: ${entries.length} URLs in sync.`);
} else {
  writeFileSync(sitemapPath, output, 'utf8');
  console.log(`Generated public/sitemap.xml with ${entries.length} URLs from src/data/seoRoutes.json.`);
}
