import seoManifest from '../data/seoRoutes.json';
import type { ArchiveElectionId, ElectionMode } from '../types/election';

export type MatchedSeoRoute =
  | { kind: 'mode'; mode: ElectionMode }
  | { kind: 'archive'; archiveId: ArchiveElectionId };

interface SeoRouteEntry {
  path: string;
  kind: 'mode' | 'archive';
  mode?: ElectionMode;
  archiveId?: ArchiveElectionId;
  title: string;
  description: string;
}

const MODE_ROUTE_MAP: Record<string, ElectionMode> = {};
const ARCHIVE_SLUG_MAP: Record<string, ArchiveElectionId> = {};

for (const entry of seoManifest.routes as SeoRouteEntry[]) {
  if (entry.kind === 'mode' && entry.mode) {
    MODE_ROUTE_MAP[entry.path] = entry.mode;
  } else if (entry.kind === 'archive' && entry.archiveId && entry.path.startsWith('/arsiv/')) {
    ARCHIVE_SLUG_MAP[entry.path.slice('/arsiv/'.length)] = entry.archiveId;
  }
}

export function matchSeoRoute(pathname: string): MatchedSeoRoute | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const mode = MODE_ROUTE_MAP[clean];
  if (mode) return { kind: 'mode', mode };
  if (clean.startsWith('/arsiv/')) {
    const slug = clean.slice('/arsiv/'.length);
    const archiveId = ARCHIVE_SLUG_MAP[slug];
    if (archiveId) return { kind: 'archive', archiveId };
  }
  return null;
}
