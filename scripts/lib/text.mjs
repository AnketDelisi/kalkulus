const CIRCUMFLEX_MAP = {
  â: 'a',
  Â: 'a',
  ä: 'a',
  Ä: 'a',
  î: 'i',
  Î: 'i',
  û: 'u',
  Û: 'u',
};

/**
 * Folds Turkish, Latin, and circumflex characters into lowercase ASCII `[a-z0-9]`
 * for deterministic province/ilçe/party key matching across historical sources.
 */
export function normTr(input) {
  return String(input ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLocaleLowerCase('tr-TR')
    .replace(/\u0307/g, '')
    .replace(/[ıİ]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[üÜ]/g, 'u')
    .replace(/[öÖ]/g, 'o')
    .replace(/[çÇ]/g, 'c')
    .replace(/[âÂäÄîÎûÛ]/g, (ch) => CIRCUMFLEX_MAP[ch] || ch)
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Extracts a base-10 non-negative integer from Turkish formatted counts
 * (e.g. `"1.234.567"` or `"42 500"` -> `1234567`, `42500`; non-numeric -> `0`).
 */
export function parseIntTr(input) {
  const digits = String(input ?? '').replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

/**
 * Strips scripts, styles, hidden spans, optional footnotes/edit controls,
 * and remaining HTML tags from scraped election tables.
 */
export function stripHtmlTags(html, options = {}) {
  const { stripSup = true, stripEditSection = false } = options;
  let out = String(html ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '');

  if (stripSup) {
    out = out.replace(/<sup[\s\S]*?<\/sup>/gi, '');
  }

  out = out.replace(/<span[^>]*style="[^"]*display\s*:\s*none[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '');

  if (stripEditSection) {
    out = out.replace(/<span[^>]*class="mw-editsection"[^>]*>[\s\S]*?<\/span>/gi, '');
  }

  return out
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#\d+;/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Escapes XML special characters for safe sitemap and SVG generation.
 */
export function escapeXml(input) {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
