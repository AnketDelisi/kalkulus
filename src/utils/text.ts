/**
 * Normalizes Turkish and Latin strings for diacritic-insensitive search matching
 * (handles İ/I/ı, Ş/ş, Ç/ç, Ğ/ğ, Ö/ö, Ü/ü consistently across locales).
 */
export function normalizeTr(input: string): string {
  return input
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .toLowerCase()
    .trim();
}

/**
 * Converts a Turkish/Latin string into a lowercase alphanumeric ASCII slug
 * (used for custom party and candidate identifiers).
 */
export function toAsciiSlug(input: string): string {
  return normalizeTr(input).replace(/[^a-z0-9]/g, '');
}
