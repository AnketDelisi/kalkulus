import {
  EMPTY_BASELINE_STUB,
  buildBlendedBaseline,
  foldPartyIntoOther,
  buildLocal5050Blend,
  buildThreeWayLocalBlend,
  split2024ChpForYeni,
} from './baselineBuilders';
import { BaselineDataset, BaselineId, LocalBaselineId } from '../types/election';

export type RawBaselineKey =
  | 1950
  | 1954
  | 1957
  | 1961
  | 1965
  | 1969
  | 1973
  | 1977
  | 1983
  | 1987
  | 1991
  | 1995
  | 1999
  | 2002
  | 2007
  | 2009
  | 2011
  | 2014
  | '2015_june'
  | '2015_nov'
  | 2018
  | 2019
  | 2023
  | 2024
  | '1961_senate'
  | '1964_senate'
  | '1966_senate'
  | '1968_senate'
  | '1973_senate'
  | '1975_senate'
  | '1977_senate'
  | '1979_senate'
  | '1961_ref'
  | '1982_ref'
  | '1987_ref'
  | '1988_ref'
  | '2007_ref'
  | '1984_local'
  | '1989_local'
  | '1994_local'
  | '1999_local'
  | '2004_local'
  | '2023_pres_r1'
  | '2023_pres_r2'
  | '2018_pres'
  | '2014_pres'
  | '2017_ref'
  | '2010_ref';
const ALL_RAW_KEYS: RawBaselineKey[] = [
  1950, 1954, 1957, 1961, 1965, 1969, 1973, 1977, 1983, 1987, 1991, 1995, 1999, 2002, 2007, 2009, 2011, 2014, '2015_june', '2015_nov', 2018, 2019, 2023, 2024,
  '1961_senate', '1964_senate', '1966_senate', '1968_senate', '1973_senate', '1975_senate', '1977_senate', '1979_senate',
  '1961_ref', '1982_ref', '1987_ref', '1988_ref', '2007_ref',
  '1984_local', '1989_local', '1994_local', '1999_local', '2004_local',
  '2023_pres_r1', '2023_pres_r2', '2018_pres', '2014_pres', '2017_ref', '2010_ref',
];
type ParlKey = Exclude<BaselineId, 'custom'>;

export interface PresidentialEmpiricalData {
  r1SharesByIlce: Record<string, Record<string, number>>;
  r1AbroadShares: Record<string, number>;
  r2TurnoutDeltaByIlce: Record<string, number>;
}

const rawPromiseCache: Partial<Record<RawBaselineKey, Promise<BaselineDataset>>> = {};
const rawValueCache: Partial<Record<RawBaselineKey, BaselineDataset>> = {};
const parlValueCache: Partial<Record<ParlKey, BaselineDataset>> = {};
const localValueCache: Partial<Record<LocalBaselineId, BaselineDataset>> = {};

let coreInitPromise: Promise<void> | null = null;
let presEmpiricalPromise: Promise<PresidentialEmpiricalData | null> | null = null;
let presEmpiricalCache: PresidentialEmpiricalData | null = null;

/**
 * Dynamically imports and caches a raw election baseline JSON chunk on demand.
 */
export function loadRawBaseline(key: RawBaselineKey): Promise<BaselineDataset> {
  const existing = rawPromiseCache[key];
  if (existing) return existing;

  const loader =
    key === 2023
      ? import('./baseline2023.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2024
      ? import('./baseline2024.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2019
      ? import('./baseline2019.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2018
      ? import('./baseline2018.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2015_nov'
      ? import('./baseline2015Nov.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2015_june'
      ? import('./baseline2015June.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2014
      ? import('./baseline2014.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2011
      ? import('./baseline2011.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2009
      ? import('./baseline2009.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2007
      ? import('./baseline2007.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 2002
      ? import('./baseline2002.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1999
      ? import('./baseline1999.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1995
      ? import('./baseline1995.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1991
      ? import('./baseline1991.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1987
      ? import('./baseline1987.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1983
      ? import('./baseline1983.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1977
      ? import('./baseline1977.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1973
      ? import('./baseline1973.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1969
      ? import('./baseline1969.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1965
      ? import('./baseline1965.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1961
      ? import('./baseline1961.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1957
      ? import('./baseline1957.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1954
      ? import('./baseline1954.json').then((m) => m.default as unknown as BaselineDataset)
      : key === 1950
      ? import('./baseline1950.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1979_senate'
      ? import('./baseline1979Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1977_senate'
      ? import('./baseline1977Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1975_senate'
      ? import('./baseline1975Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1973_senate'
      ? import('./baseline1973Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1968_senate'
      ? import('./baseline1968Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1966_senate'
      ? import('./baseline1966Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1964_senate'
      ? import('./baseline1964Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1961_senate'
      ? import('./baseline1961Senate.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2007_ref'
      ? import('./baseline2007Ref.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1988_ref'
      ? import('./baseline1988Ref.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1987_ref'
      ? import('./baseline1987Ref.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1982_ref'
      ? import('./baseline1982Ref.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1961_ref'
      ? import('./baseline1961Ref.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2004_local'
      ? import('./baseline2004Local.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1999_local'
      ? import('./baseline1999Local.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1994_local'
      ? import('./baseline1994Local.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1989_local'
      ? import('./baseline1989Local.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '1984_local'
      ? import('./baseline1984Local.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2023_pres_r1'
      ? import('./baseline2023PresR1.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2023_pres_r2'
      ? import('./baseline2023PresR2.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2018_pres'
      ? import('./baseline2018Pres.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2014_pres'
      ? import('./baseline2014Pres.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2017_ref'
      ? import('./baseline2017Ref.json').then((m) => m.default as unknown as BaselineDataset)
      : key === '2010_ref'
      ? import('./baseline2010Ref.json').then((m) => m.default as unknown as BaselineDataset)
      : Promise.reject(new Error(`Unknown baseline key: ${key}`));

  const wrapped = loader
    .then((ds) => {
      rawValueCache[key] = ds;
      return ds;
    })
    .catch((err) => {
      delete rawPromiseCache[key];
      throw err;
    });
  rawPromiseCache[key] = wrapped;
  return wrapped;
}

/**
 * Loads the initial 2023 + 2024 chunks in parallel and populates all derived
 * parliamentary and 2024-derived local baselines (deferring 2019 until needed).
 */
export function initCoreBaselines(): Promise<void> {
  if (coreInitPromise) return coreInitPromise;

  coreInitPromise = Promise.all([loadRawBaseline(2023), loadRawBaseline(2024)])
    .then(([b23, b24]) => {
      const b23Live = foldPartyIntoOther(b23, 'MP');
      parlValueCache['2023_general'] = b23Live;
      parlValueCache['blended_90_10'] = buildBlendedBaseline(b23Live, b24, 0.9, 0.1);

      const loc24 = split2024ChpForYeni(b24);
      localValueCache['2024_local'] = loc24;
      localValueCache['local_50_50'] = buildLocal5050Blend(b23Live, loc24);
    })
    .catch((err) => {
      coreInitPromise = null;
      throw err;
    });
  return coreInitPromise;
}

export function getCachedRawBaseline(key: RawBaselineKey): BaselineDataset | undefined {
  return rawValueCache[key];
}

export function getCachedPresidentialEmpiricalData(): PresidentialEmpiricalData | null {
  return presEmpiricalCache;
}

export function ensurePresidentialEmpiricalData(): Promise<PresidentialEmpiricalData | null> {
  if (presEmpiricalCache) return Promise.resolve(presEmpiricalCache);
  if (presEmpiricalPromise) return presEmpiricalPromise;

  presEmpiricalPromise = Promise.all([
    loadRawBaseline('2023_pres_r1'),
    loadRawBaseline('2023_pres_r2'),
  ])
    .then(([r1, r2]) => {
      const r1SharesByIlce: Record<string, Record<string, number>> = {};
      const r1TurnoutByIlce: Record<string, number> = {};
      for (const ilce of r1.ilceler) {
        r1SharesByIlce[ilce.id] = ilce.partyShares;
        r1TurnoutByIlce[ilce.id] = ilce.turnout;
      }
      const r2TurnoutDeltaByIlce: Record<string, number> = {};
      for (const ilce of r2.ilceler) {
        const r1T = r1TurnoutByIlce[ilce.id];
        if (r1T !== undefined) {
          const delta = ilce.turnout - r1T;
          r2TurnoutDeltaByIlce[ilce.id] = Math.max(-12, Math.min(4, delta));
        }
      }
      presEmpiricalCache = {
        r1SharesByIlce,
        r1AbroadShares: { ...r1.abroad.partyShares },
        r2TurnoutDeltaByIlce,
      };
      return presEmpiricalCache;
    })
    .catch(() => {
      presEmpiricalPromise = null;
      return null;
    });
  return presEmpiricalPromise;
}

/**
 * Purges memory caches for testing or dynamic cache reload workflows.
 */
export function clearBaselineCache(): void {
  for (const k of ALL_RAW_KEYS) {
    delete rawPromiseCache[k];
    delete rawValueCache[k];
  }
  delete parlValueCache['2023_general'];
  delete parlValueCache['blended_90_10'];
  delete localValueCache['2024_local'];
  delete localValueCache['local_50_50'];
  delete localValueCache['local_50_30_20'];
  coreInitPromise = null;
  presEmpiricalPromise = null;
  presEmpiricalCache = null;
}

export async function loadParliamentaryBaseline(id: ParlKey): Promise<BaselineDataset> {
  if (parlValueCache[id]) return parlValueCache[id]!;
  await initCoreBaselines();
  return parlValueCache[id]!;
}

export async function loadLocalBaseline(id: LocalBaselineId): Promise<BaselineDataset> {
  if (localValueCache[id]) return localValueCache[id]!;
  await initCoreBaselines();
  if (localValueCache[id]) return localValueCache[id]!;

  if (id === 'local_50_30_20') {
    const [b23, b19] = await Promise.all([loadRawBaseline(2023), loadRawBaseline(2019)]);
    const b23Live = foldPartyIntoOther(b23, 'MP');
    const loc24 = localValueCache['2024_local']!;
    const blend = buildThreeWayLocalBlend(loc24, b23Live, b19, 0.5, 0.3, 0.2);
    localValueCache['local_50_30_20'] = blend;
    return blend;
  }

  return localValueCache['2024_local']!;
}

export function hasCachedBaseline(
  id: BaselineId,
  custom: BaselineDataset | null
): boolean {
  if (id === 'custom' && custom) return true;
  if (id === '2023_general') return Boolean(parlValueCache['2023_general']);
  return Boolean(parlValueCache['blended_90_10']);
}

export function hasCachedLocalBaseline(id: LocalBaselineId): boolean {
  return Boolean(localValueCache[id]);
}

export function getCachedBaseline(
  id: BaselineId,
  custom: BaselineDataset | null
): BaselineDataset {
  if (id === 'custom' && custom) return custom;
  if (id === '2023_general') return parlValueCache['2023_general'] || EMPTY_BASELINE_STUB;
  return parlValueCache['blended_90_10'] || EMPTY_BASELINE_STUB;
}

export function getCachedLocalBaseline(id: LocalBaselineId): BaselineDataset {
  return (
    localValueCache[id] ||
    localValueCache['2024_local'] ||
    EMPTY_BASELINE_STUB
  );
}

export function getCachedRaw2023(): BaselineDataset {
  return (
    parlValueCache['2023_general'] ||
    (rawValueCache[2023] ? foldPartyIntoOther(rawValueCache[2023]!, 'MP') : EMPTY_BASELINE_STUB)
  );
}

export { EMPTY_BASELINE_STUB };
