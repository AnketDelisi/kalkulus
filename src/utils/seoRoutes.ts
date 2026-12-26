import type { ArchiveElectionId, ElectionMode } from '../types/election';

export type MatchedSeoRoute =
  | { kind: 'mode'; mode: ElectionMode }
  | { kind: 'archive'; archiveId: ArchiveElectionId };

const MODE_ROUTE_MAP: Record<string, ElectionMode> = {
  '/genel': 'parliamentary',
  '/cumhurbaskanligi': 'presidential',
  '/yerel': 'local',
};

const ARCHIVE_SLUG_MAP: Record<string, ArchiveElectionId> = {
  '2024-yerel': '2024_local',
  '2023-genel': '2023_general',
  '2023-cb-1': '2023_pres_r1',
  '2023-cb-2': '2023_pres_r2',
  '2019-yerel': '2019_local',
  '2018-genel': '2018_general',
  '2018-cb': '2018_pres',
  '2017-referandum': '2017_ref',
  '2015-kasim': '2015_nov',
  '2015-haziran': '2015_june',
  '2014-cb': '2014_pres',
  '2014-yerel': '2014_local',
  '2011-genel': '2011_general',
  '2010-referandum': '2010_ref',
  '2009-yerel': '2009_local',
  '2007-referandum': '2007_ref',
  '2007-genel': '2007_general',
  '2004-yerel': '2004_local',
  '2002-genel': '2002_general',
  '1999-yerel': '1999_local',
  '1999-genel': '1999_general',
  '1995-genel': '1995_general',
  '1994-yerel': '1994_local',
  '1991-genel': '1991_general',
  '1989-yerel': '1989_local',
  '1988-referandum': '1988_ref',
  '1987-referandum': '1987_ref',
  '1987-genel': '1987_general',
  '1984-yerel': '1984_local',
  '1983-genel': '1983_general',
  '1982-referandum': '1982_ref',
  '1979-senato': '1979_senate',
  '1977-senato': '1977_senate',
  '1977-genel': '1977_general',
  '1975-senato': '1975_senate',
  '1973-senato': '1973_senate',
  '1973-genel': '1973_general',
  '1969-genel': '1969_general',
  '1968-senato': '1968_senate',
  '1966-senato': '1966_senate',
  '1965-genel': '1965_general',
  '1964-senato': '1964_senate',
  '1961-senato': '1961_senate',
  '1961-referandum': '1961_ref',
  '1961-genel': '1961_general',
  '1957-genel': '1957_general',
  '1954-genel': '1954_general',
  '1950-genel': '1950_general',
};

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
