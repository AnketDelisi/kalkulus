const RELOAD_STORAGE_KEY = 'kalkulus_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const name =
    typeof error === 'object' && 'name' in error && typeof (error as { name?: unknown }).name === 'string'
      ? (error as { name: string }).name
      : '';
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string'
      ? (error as { message: string }).message
      : '';

  if (name === 'ChunkLoadError') return true;
  const hay = msg.toLowerCase();
  return (
    hay.includes('failed to fetch dynamically imported module') ||
    hay.includes('importing a module script failed') ||
    hay.includes('error loading dynamically imported module') ||
    hay.includes('unable to preload css') ||
    hay.includes('chunkloaderror')
  );
}

/**
 * Triggers a one-time page reload when a stale tab tries to fetch a deleted
 * post-deploy Vite chunk. Cooldown prevents infinite reload loops when offline.
 */
export function attemptChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(RELOAD_STORAGE_KEY);
    const last = raw ? Number(raw) : 0;
    const now = Date.now();
    if (Number.isFinite(last) && last > 0 && now - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function installViteChunkRecovery(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    if (attemptChunkReload()) {
      event.preventDefault();
    }
  });
}
