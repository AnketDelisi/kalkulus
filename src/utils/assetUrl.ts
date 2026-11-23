/**
 * Resolves public asset URLs consistently across nested multi-page routes (such as /kktc/)
 * while leaving data: and http(s): URIs untouched.
 */
export function isDataImageUrl(url?: string): boolean {
  return Boolean(url && /^(data:|https?:\/\/)/i.test(url));
}

export function getAppRootUrl(): string {
  if (typeof document !== 'undefined') {
    const metaRoot = document
      .querySelector('meta[name="kalkulus-root"]')
      ?.getAttribute('content');
    if (metaRoot) return metaRoot.endsWith('/') ? metaRoot : `${metaRoot}/`;
  }
  const viteBase = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  return viteBase.endsWith('/') ? viteBase : `${viteBase}/`;
}

export function resolveAssetUrl(assetPath: string): string {
  if (!assetPath) return assetPath;
  if (isDataImageUrl(assetPath) || assetPath.startsWith('/')) return assetPath;
  const clean = assetPath.replace(/^\.\//, '');
  return `${getAppRootUrl()}${clean}`;
}
