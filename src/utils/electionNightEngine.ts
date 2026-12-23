import {
  allocateDistrictSeatsDHondt,
  evaluateNationalThreshold,
  runNationalSystemAllocation,
  type DistrictVoteBundle,
} from '../engine/dhondt';
import type {
  ComputedElectionProjection,
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  DHondtMode,
  ElectionMode,
  JointListRule,
  MajorityBonusConfig,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRoundView,
} from '../types/election';

export type ReportingOrderProfile = 'rural_first' | 'urban_first' | 'balanced';

export type ElectionNightAgency = 'aa' | 'anka' | 'ysk' | 'compare';
export type ElectionNightActiveAgency = Exclude<ElectionNightAgency, 'compare'>;

export type ElectionNightPhase =
  | 'ban'
  | 'anatolia_wave'
  | 'metro_wave'
  | 'abroad_wave'
  | 'final';

export type RaceCallStatus = 'uncalled' | 'too_close' | 'leaning' | 'called';

export interface ElectionNightRow {
  id: string;
  shortName: string;
  fullName: string;
  color: string;
  logoUrl?: string;
  logoPreserveColors?: boolean;
  votes: number;
  share: number;
  seats?: number;
  provincesWon: number;
}

export interface ElectionNightIlceLeader {
  id: string;
  name: string;
  ilId: string;
  leaderId: string;
  color: string;
  openedPct: number;
  marginPct: number;
  countedVotes: number;
  totalVotes: number;
  topEntries: { id: string; shortName: string; color: string; share: number; votes: number }[];
}

export interface ElectionNightProvinceLeader {
  leaderId: string;
  color: string;
  openedPct: number;
  marginPct: number;
  marginVotes: number;
  countedVotes: number;
  totalVotes: number;
  remainingVotes: number;
  callStatus: RaceCallStatus;
  isBuyuksehir: boolean;
  mpCount?: number;
  partySeats?: Record<string, number>;
  topEntries: { id: string; shortName: string; color: string; share: number; votes: number }[];
}

export interface ElectionNightFlip {
  provinceId: string;
  provinceName: string;
  fromId: string;
  fromShort: string;
  fromColor: string;
  toId: string;
  toShort: string;
  toColor: string;
  atPct: number;
  clock: string;
}

export interface ElectionNightEvent {
  id: string;
  atPct: number;
  clock: string;
  severity: 'breaking' | 'call' | 'flip' | 'milestone';
  titleTr: string;
  titleEn: string;
  accentColor: string;
}

export interface ElectionNightSeriesPoint {
  progressPct: number;
  clock: string;
  openedBoxesPct: number;
  shares: Record<string, number>;
  aaShares?: Record<string, number>;
  ankaShares?: Record<string, number>;
  seats?: Record<string, number>;
  aaSeats?: Record<string, number>;
  ankaSeats?: Record<string, number>;
}

export interface ElectionNightProjectedEntry {
  share: number;
  low: number;
  high: number;
}

export interface ElectionNightClockInfo {
  clock: string;
  phase: ElectionNightPhase;
  isBanActive: boolean;
  phaseLabelTr: string;
  phaseLabelEn: string;
}

export interface ElectionNightSnapshot {
  progressPct: number;
  openedBoxesPct: number;
  openedBoxesCount: number;
  totalBoxesCount: number;
  abroadOpenedPct: number;
  abroadCountedVotes: number;
  abroadTotalVotes: number;
  countedValidVotes: number;
  totalValidVotes: number;
  totalSeats: number;
  provinceLeaders: Record<string, ElectionNightProvinceLeader>;
  districtLeaders: Record<string, ElectionNightProvinceLeader>;
  ilceLeaders: Record<string, ElectionNightIlceLeader>;
  projectedFinal: Record<string, ElectionNightProjectedEntry>;
  allianceShares?: Record<string, number>;
  allianceSeats?: Record<string, number>;
  rows: ElectionNightRow[];
}

export interface ElectionNightTimeline {
  series: ElectionNightSeriesPoint[];
  flips: ElectionNightFlip[];
  events: ElectionNightEvent[];
}

const METRO_COASTAL_IL_IDS = new Set([
  '34',
  '06',
  '35',
  '07',
  '16',
  '01',
  '33',
  '48',
  '26',
  '22',
  '59',
  '09',
  '39',
]);

export const WATCHLIST_METRO_IDS = ['34', '06', '35', '16', '07', '01'] as const;

const AVG_VOTERS_PER_BOX = 315;

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatElectionNightClock(timelinePct: number): ElectionNightClockInfo {
  if (timelinePct < 0) {
    // -15 -> 17:00, 0 -> 18:30 (90 minutes)
    const clamped = clamp(timelinePct, -15, 0);
    const totalMinutes = 17 * 60 + Math.round(((clamped + 15) / 15) * 90);
    const hh = Math.floor(totalMinutes / 60) % 24;
    const mm = Math.min(59, totalMinutes % 60);
    return {
      clock: `${pad2(hh)}:${pad2(mm)}`,
      phase: 'ban',
      isBanActive: true,
      phaseLabelTr: 'YSK Yayın Yasağı',
      phaseLabelEn: 'YSK Broadcast Ban',
    };
  }

  const pct = clamp(timelinePct, 0, 100);
  // 0 -> 18:30, 100 -> 02:30 (480 minutes = 4.8 min per %)
  const totalMinutes = 18 * 60 + 30 + Math.round(pct * 4.8);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  const clock = `${pad2(hh)}:${pad2(mm)}`;

  if (pct >= 99.5) {
    return {
      clock,
      phase: 'final',
      isBanActive: false,
      phaseLabelTr: 'Kesin Olmayan Sonuçlar',
      phaseLabelEn: 'Final Unofficial Tally',
    };
  }
  if (pct >= 80) {
    return {
      clock,
      phase: 'abroad_wave',
      isBanActive: false,
      phaseLabelTr: 'Yurt Dışı (ATO) Sayımı',
      phaseLabelEn: 'Abroad (ATO) Count',
    };
  }
  if (pct >= 38) {
    return {
      clock,
      phase: 'metro_wave',
      isBanActive: false,
      phaseLabelTr: 'Büyükşehir Dalgası',
      phaseLabelEn: 'Metro Wave',
    };
  }
  return {
    clock,
    phase: 'anatolia_wave',
    isBanActive: false,
    phaseLabelTr: 'Anadolu Dalgası',
    phaseLabelEn: 'Anatolia Wave',
  };
}

const MAJOR_EU_DIASPORA_IDS = new Set(['DEU', 'FRA', 'NLD', 'BEL', 'AUT', 'GBR', 'CHE']);

function computeVelocityCurve(progressPct: number): number {
  const t = clamp(progressPct / 100, 0, 1);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // Normalized logistic S-curve (slow trickle -> rapid flood -> long tail) blended with linear t
  const k = 7.2;
  const center = 0.42;
  const sig = (x: number) => 1 / (1 + Math.exp(-k * (x - center)));
  const s0 = sig(0);
  const s1 = sig(1);
  const logisticNorm = (sig(t) - s0) / (s1 - s0);
  return clamp(logisticNorm * 0.65 + t * 0.35, 0, 1);
}

function computeAbroadCountryOpenFraction(
  progressPct: number,
  countryId: string,
  isCustoms: boolean
): number {
  if (progressPct <= 0) return 0;
  if (progressPct >= 100) return 1;
  const h = deterministicHash(`abroad:${countryId}`);
  if (isCustoms) {
    // Customs gates arrive earliest (62% -> 84%)
    const start = 62 + h * 6;
    const end = 78 + h * 6;
    return clamp((progressPct - start) / Math.max(1, end - start), 0, 1);
  }
  if (MAJOR_EU_DIASPORA_IDS.has(countryId)) {
    // Major Western European diplomatic pouches arrive in mid-late staggered waves (74% -> 96%)
    const start = 74 + h * 8;
    const end = 88 + h * 8;
    return clamp((progressPct - start) / Math.max(1, end - start), 0, 1);
  }
  // Distant consulates arrive last (82% -> 100%)
  const start = 82 + h * 8;
  const end = 94 + h * 6;
  return clamp((progressPct - start) / Math.max(1, end - start), 0, 1);
}

function computeAbroadOpenFraction(progressPct: number): number {
  if (progressPct < 75) return 0;
  if (progressPct >= 100) return 1;
  return clamp((progressPct - 75) / 25, 0, 1);
}

function computeUnitOpenFraction(
  progressPct: number,
  unitId: string,
  ilId: string,
  registeredVoters: number,
  minVoters: number,
  maxVoters: number,
  orderProfile: ReportingOrderProfile,
  agency: ElectionNightActiveAgency,
  finalMarginPct: number
): number {
  if (progressPct <= 0) return 0;
  if (progressPct >= 100) return 1;

  const jitter = deterministicHash(`${agency}:${unitId}`);
  const span = Math.max(1, maxVoters - minVoters);
  const normSize = clamp((registeredVoters - minVoters) / span, 0, 1);
  const isMetroCoastal = METRO_COASTAL_IL_IDS.has(ilId);

  let openOffset: number;
  if (agency === 'aa') {
    // AA front-loads rural/Anatolian boxes, metro & coastal boxes arrive later
    openOffset = normSize * 0.65 + (isMetroCoastal ? 0.28 : 0) + jitter * 0.22;
  } else if (agency === 'anka') {
    // ANKA front-loads urban/coastal observer boxes, rural boxes catch up later
    openOffset = (1 - normSize) * 0.58 + (isMetroCoastal ? 0 : 0.26) + jitter * 0.22;
  } else {
    // YSK uses the user-selectable reporting order profile
    if (orderProfile === 'rural_first') {
      openOffset = normSize * 0.72 + jitter * 0.28;
    } else if (orderProfile === 'urban_first') {
      openOffset = (1 - normSize) * 0.72 + jitter * 0.28;
    } else {
      openOffset = jitter;
    }
  }

  const vel = computeVelocityCurve(progressPct);
  let frac = clamp(vel * 1.48 - openOffset * 0.48, 0, 1);

  // Contested / Objected Boxes (İtirazlı Sandıklar) stall in tight large races
  if (finalMarginPct < 4.0 && registeredVoters > 40000) {
    const cap = progressPct < 86 ? 0.86 : 0.86 + clamp((progressPct - 86) / 14, 0, 1) * 0.14;
    frac = Math.min(frac, cap);
  }

  return clamp(frac, 0, 1);
}

function determineRaceCallStatus(
  openedPct: number,
  marginPct: number,
  marginVotes: number,
  remainingVotes: number
): RaceCallStatus {
  if (openedPct < 8) return 'uncalled';
  if (openedPct >= 99.5) return 'called';
  if (marginVotes > remainingVotes || (openedPct >= 28 && marginVotes > remainingVotes * 0.62)) {
    return 'called';
  }
  if (openedPct >= 20 && marginPct <= 3.0) {
    return 'too_close';
  }
  return 'leaning';
}

export type ElectionNightChartScope =
  | { type: 'national' }
  | { type: 'province'; ilId: string }
  | { type: 'ilce'; ilceId: string };

export interface PreparedElectionNightUnit {
  id: string;
  name: string;
  ilId: string;
  districtId: string;
  registeredVoters: number;
  validVotes: number;
  votesEntries: [string, number][];
  finalMarginPct: number;
  normSize: number;
}

export interface PreparedElectionNightContext {
  entityList: (PartyConfig | PresidentialCandidateConfig)[];
  entityMap: Record<
    string,
    { id: string; shortName: string; fullName: string; color: string; isOther: boolean }
  >;
  unitList: PreparedElectionNightUnit[];
  minV: number;
  maxV: number;
  domesticTotalReg: number;
  domesticTotalValid: number;
  provTotalValid: Record<string, number>;
  distTotalValid: Record<string, number>;
  abroadTotalReg: number;
  abroadTotalVotes: number;
  abroadVotesById: Record<string, number>;
  totalReg: number;
  totalValid: number;
  ruralAffinity: Record<string, number>;
}

export interface ElectionNightInput {
  progressPct: number;
  orderProfile: ReportingOrderProfile;
  agency?: ElectionNightActiveAgency;
  electionMode: ElectionMode;
  parties: PartyConfig[];
  presCandidates: PresidentialCandidateConfig[];
  presRoundView: PresidentialRoundView;
  dhondtMode: DHondtMode;
  thresholdPct: number;
  majorityBonus: MajorityBonusConfig;
  jointListRules?: JointListRule[];
  includeIlceLeaders?: boolean;
  onlyIlceId?: string;
  prepared?: PreparedElectionNightContext;
  projection: ComputedElectionProjection;
  presidentialProjection: ComputedPresidentialProjection;
  localProjection: ComputedLocalProjection;
}

export function prepareElectionNightContext(
  input: Pick<
    ElectionNightInput,
    | 'electionMode'
    | 'parties'
    | 'presCandidates'
    | 'presRoundView'
    | 'projection'
    | 'presidentialProjection'
    | 'localProjection'
  >
): PreparedElectionNightContext {
  const {
    electionMode,
    parties,
    presCandidates,
    presRoundView,
    projection,
    presidentialProjection,
    localProjection,
  } = input;

  const entityList = electionMode === 'presidential' ? presCandidates : parties;
  const entityMap = Object.fromEntries(
    entityList.map((e) => [
      e.id,
      {
        id: e.id,
        shortName: e.shortName,
        fullName: 'fullName' in e ? e.fullName : e.name,
        color: e.color,
        isOther: Boolean(e.isOther),
      },
    ])
  );

  const rawUnits: {
    id: string;
    name: string;
    ilId: string;
    districtId: string;
    registeredVoters: number;
    validVotes: number;
    votesById: Record<string, number>;
  }[] = [];

  if (electionMode === 'presidential') {
    const r =
      presidentialProjection.decidedInRound === 2 && presRoundView === 'round2'
        ? presidentialProjection.round2
        : presidentialProjection.round1;
    const ilceVals = Object.values(r.ilceResults);
    if (ilceVals.length > 0) {
      for (const u of ilceVals) {
        rawUnits.push({
          id: u.id,
          name: u.name,
          ilId: u.ilId || u.id.split('-')[0],
          districtId: u.ilId || u.id.split('-')[0],
          registeredVoters: u.registeredVoters,
          validVotes: u.validVotes,
          votesById: u.candidateVotes,
        });
      }
    } else {
      for (const p of Object.values(r.provinceResults)) {
        rawUnits.push({
          id: p.id,
          name: p.name,
          ilId: p.id,
          districtId: p.id,
          registeredVoters: p.registeredVoters,
          validVotes: p.validVotes,
          votesById: p.candidateVotes,
        });
      }
    }
  } else if (electionMode === 'local') {
    const ilceVals = Object.values(localProjection.ilceResults);
    if (ilceVals.length > 0) {
      for (const u of ilceVals) {
        rawUnits.push({
          id: u.id,
          name: u.name,
          ilId: u.ilId,
          districtId: u.ilId,
          registeredVoters: u.registeredVoters,
          validVotes: u.validVotes,
          votesById: u.partyVotes,
        });
      }
    } else {
      for (const p of Object.values(localProjection.provinceResults)) {
        rawUnits.push({
          id: p.id,
          name: p.name,
          ilId: p.id,
          districtId: p.id,
          registeredVoters: p.registeredVoters,
          validVotes: p.validVotes,
          votesById: p.partyVotes,
        });
      }
    }
  } else {
    const ilceVals = Object.values(projection.ilceResults);
    if (ilceVals.length > 0) {
      for (const u of ilceVals) {
        rawUnits.push({
          id: u.id,
          name: u.name,
          ilId: u.ilId,
          districtId: u.districtId,
          registeredVoters: u.registeredVoters,
          validVotes: u.validVotes,
          votesById: u.partyVotes,
        });
      }
    } else {
      for (const d of Object.values(projection.districtResults)) {
        rawUnits.push({
          id: d.id,
          name: d.name,
          ilId: d.ilId,
          districtId: d.id,
          registeredVoters: d.registeredVoters,
          validVotes: d.domesticValidVotes || d.totalValidVotes,
          votesById:
            d.domesticPartyVotes && Object.keys(d.domesticPartyVotes).length > 0
              ? d.domesticPartyVotes
              : d.totalPartyVotes,
        });
      }
    }
  }

  let minV = Infinity;
  let maxV = 0;
  let domesticTotalReg = 0;
  let domesticTotalValid = 0;
  const provTotalValid: Record<string, number> = {};
  const distTotalValid: Record<string, number> = {};

  for (const u of rawUnits) {
    if (u.registeredVoters < minV) minV = u.registeredVoters;
    if (u.registeredVoters > maxV) maxV = u.registeredVoters;
    domesticTotalReg += u.registeredVoters;
    domesticTotalValid += u.validVotes;
    provTotalValid[u.ilId] = (provTotalValid[u.ilId] || 0) + u.validVotes;
    distTotalValid[u.districtId] = (distTotalValid[u.districtId] || 0) + u.validVotes;
  }
  if (!Number.isFinite(minV)) minV = 0;
  const span = Math.max(1, maxV - minV);

  const unitList: PreparedElectionNightUnit[] = rawUnits.map((u) => {
    const votesEntries: [string, number][] = [];
    let maxUv = 0;
    let secondUv = 0;
    let sumUv = 0;
    for (const [eid, v] of Object.entries(u.votesById)) {
      if (v <= 0) continue;
      votesEntries.push([eid, v]);
      sumUv += v;
      if (v > maxUv) {
        secondUv = maxUv;
        maxUv = v;
      } else if (v > secondUv) {
        secondUv = v;
      }
    }
    return {
      id: u.id,
      name: u.name,
      ilId: u.ilId,
      districtId: u.districtId,
      registeredVoters: u.registeredVoters,
      validVotes: u.validVotes,
      votesEntries,
      finalMarginPct: sumUv > 0 ? ((maxUv - secondUv) / sumUv) * 100 : 100,
      normSize: clamp((u.registeredVoters - minV) / span, 0, 1),
    };
  });

  // Abroad / Diaspora totals (Parliamentary & Presidential only)
  let abroadTotalReg = 0;
  let abroadTotalVotes = 0;
  const abroadVotesById: Record<string, number> = {};

  if (electionMode === 'parliamentary') {
    abroadTotalReg = projection.abroadRegisteredVoters || 0;
    abroadTotalVotes = projection.abroadValidVotes || 0;
    for (const [pid, v] of Object.entries(projection.abroadPartyVotes || {})) {
      abroadVotesById[pid] = v;
    }
    for (const d of Object.values(projection.districtResults)) {
      const added = d.abroadValidVotesAdded || 0;
      if (added > 0) {
        provTotalValid[d.ilId] = (provTotalValid[d.ilId] || 0) + added;
        distTotalValid[d.id] = (distTotalValid[d.id] || 0) + added;
      }
    }
  } else if (electionMode === 'presidential') {
    const r =
      presidentialProjection.decidedInRound === 2 && presRoundView === 'round2'
        ? presidentialProjection.round2
        : presidentialProjection.round1;
    abroadTotalVotes = r.abroadValidVotes || 0;
    abroadTotalReg = Math.max(0, (r.totalRegisteredVoters || 0) - domesticTotalReg);
    for (const cs of r.candidateSummaries) {
      if (cs.abroadVotes > 0) {
        abroadVotesById[cs.candidateId] = cs.abroadVotes;
      }
    }
  }

  // Compute data-driven ruralAffinity per entity once (smallest 30% vs largest 30%)
  const ruralAffinity: Record<string, number> = {};
  if (unitList.length >= 4) {
    const sortedBySize = [...unitList].sort((a, b) => a.registeredVoters - b.registeredVoters);
    const k = Math.max(1, Math.floor(sortedBySize.length * 0.3));
    const smallSlice = sortedBySize.slice(0, k);
    const largeSlice = sortedBySize.slice(sortedBySize.length - k);

    let smallTotal = 0;
    let largeTotal = 0;
    const smallVotes: Record<string, number> = {};
    const largeVotes: Record<string, number> = {};
    for (const u of smallSlice) {
      smallTotal += u.validVotes;
      for (const [eid, v] of u.votesEntries) {
        smallVotes[eid] = (smallVotes[eid] || 0) + v;
      }
    }
    for (const u of largeSlice) {
      largeTotal += u.validVotes;
      for (const [eid, v] of u.votesEntries) {
        largeVotes[eid] = (largeVotes[eid] || 0) + v;
      }
    }
    for (const e of entityList) {
      const sr = smallTotal > 0 ? (smallVotes[e.id] || 0) / smallTotal : 0;
      const su = largeTotal > 0 ? (largeVotes[e.id] || 0) / largeTotal : 0;
      const denom = Math.max(0.01, sr + su);
      ruralAffinity[e.id] = clamp((sr - su) / denom, -0.45, 0.45);
    }
  }

  return {
    entityList,
    entityMap,
    unitList,
    minV,
    maxV,
    domesticTotalReg,
    domesticTotalValid,
    provTotalValid,
    distTotalValid,
    abroadTotalReg,
    abroadTotalVotes,
    abroadVotesById,
    totalReg: domesticTotalReg + abroadTotalReg,
    totalValid: domesticTotalValid + abroadTotalVotes,
    ruralAffinity,
  };
}

export function computeElectionNightSnapshot(input: ElectionNightInput): ElectionNightSnapshot {
  const {
    progressPct: rawProgress,
    orderProfile,
    agency = 'ysk',
    electionMode,
    parties,
    presRoundView,
    dhondtMode,
    thresholdPct,
    majorityBonus,
    jointListRules = [],
    includeIlceLeaders = true,
    onlyIlceId,
    projection,
    presidentialProjection,
    localProjection,
  } = input;

  const progressPct = clamp(rawProgress, 0, 100);
  const ctx = input.prepared ?? prepareElectionNightContext(input);
  const {
    entityList,
    entityMap,
    unitList,
    minV,
    maxV,
    domesticTotalValid,
    provTotalValid,
    distTotalValid,
    abroadTotalReg,
    abroadTotalVotes,
    abroadVotesById,
    totalReg,
    totalValid,
    ruralAffinity,
  } = ctx;

  const skewStrength =
    agency === 'aa'
      ? 0.24
      : agency === 'anka'
      ? -0.16
      : orderProfile === 'rural_first'
      ? 0.14
      : orderProfile === 'urban_first'
      ? -0.14
      : 0;

  let openedRegSum = 0;
  let countedValid = 0;
  const natVotes: Record<string, number> = {};
  const provVotes: Record<string, Record<string, number>> = {};
  const provOpenedReg: Record<string, number> = {};
  const provTotalReg: Record<string, number> = {};
  const distVotes: Record<string, Record<string, number>> = {};
  const distOpenedReg: Record<string, number> = {};
  const distTotalReg: Record<string, number> = {};

  for (const e of entityList) natVotes[e.id] = 0;

  const ilceLeaders: Record<string, ElectionNightIlceLeader> = {};

  for (const u of unitList) {
    const frac = computeUnitOpenFraction(
      progressPct,
      u.id,
      u.ilId,
      u.registeredVoters,
      minV,
      maxV,
      orderProfile,
      agency,
      u.finalMarginPct
    );
    const openedReg = u.registeredVoters * frac;
    openedRegSum += openedReg;

    provTotalReg[u.ilId] = (provTotalReg[u.ilId] || 0) + u.registeredVoters;
    provOpenedReg[u.ilId] = (provOpenedReg[u.ilId] || 0) + openedReg;
    distTotalReg[u.districtId] = (distTotalReg[u.districtId] || 0) + u.registeredVoters;
    distOpenedReg[u.districtId] = (distOpenedReg[u.districtId] || 0) + openedReg;

    if (!provVotes[u.ilId]) provVotes[u.ilId] = {};
    if (!distVotes[u.districtId]) distVotes[u.districtId] = {};

    let unitCountedSum = 0;
    const unitCountedVotes: [string, number][] = [];
    if (frac > 0) {
      const targetUnitVotes = u.validVotes * frac;
      countedValid += targetUnitVotes;

      const applySkew = skewStrength !== 0 && frac < 1;
      let rawSum = 0;
      const weighted: [string, number][] = [];

      if (applySkew) {
        for (const [eid, v] of u.votesEntries) {
          const aff = ruralAffinity[eid] || 0;
          const w = Math.max(0, v * frac * (1 + (1 - frac) * skewStrength * aff));
          rawSum += w;
          weighted.push([eid, w]);
        }
      }

      const normFactor = applySkew && rawSum > 0 ? targetUnitVotes / rawSum : 1;
      const trackUnit = includeIlceLeaders && (!onlyIlceId || u.id === onlyIlceId);

      if (applySkew && rawSum > 0) {
        for (const [eid, rawCv] of weighted) {
          const cv = rawCv * normFactor;
          if (cv <= 0) continue;
          natVotes[eid] = (natVotes[eid] || 0) + cv;
          provVotes[u.ilId][eid] = (provVotes[u.ilId][eid] || 0) + cv;
          distVotes[u.districtId][eid] = (distVotes[u.districtId][eid] || 0) + cv;
          if (trackUnit) {
            unitCountedSum += cv;
            unitCountedVotes.push([eid, cv]);
          }
        }
      } else {
        for (const [eid, v] of u.votesEntries) {
          const cv = v * frac;
          if (cv <= 0) continue;
          natVotes[eid] = (natVotes[eid] || 0) + cv;
          provVotes[u.ilId][eid] = (provVotes[u.ilId][eid] || 0) + cv;
          distVotes[u.districtId][eid] = (distVotes[u.districtId][eid] || 0) + cv;
          if (trackUnit) {
            unitCountedSum += cv;
            unitCountedVotes.push([eid, cv]);
          }
        }
      }
    }

    if (includeIlceLeaders && (!onlyIlceId || u.id === onlyIlceId)) {
      unitCountedVotes.sort((a, b) => b[1] - a[1]);
      const lId = unitCountedVotes[0]?.[0] || '';
      const lShare = unitCountedSum > 0 ? (unitCountedVotes[0][1] / unitCountedSum) * 100 : 0;
      const rShare =
        unitCountedSum > 0 && unitCountedVotes[1]
          ? (unitCountedVotes[1][1] / unitCountedSum) * 100
          : 0;
      const openedPct = clamp(frac * 100, 0, 100);
      ilceLeaders[u.id] = {
        id: u.id,
        name: u.name,
        ilId: u.ilId,
        leaderId: openedPct >= 2 ? lId : '',
        color: openedPct >= 2 && entityMap[lId] ? entityMap[lId].color : '#cbd5e1',
        openedPct,
        marginPct: Math.max(0, lShare - rShare),
        countedVotes: Math.round(unitCountedSum),
        totalVotes: Math.round(u.validVotes),
        topEntries: unitCountedVotes.slice(0, 4).map(([eid, cv]) => ({
          id: eid,
          shortName: entityMap[eid]?.shortName || eid,
          color: entityMap[eid]?.color || '#94a3b8',
          share: unitCountedSum > 0 ? (cv / unitCountedSum) * 100 : 0,
          votes: Math.round(cv),
        })),
      };
    }
  }

  // Country-by-country diaspora waves (customs -> EU hubs -> distant consulates)
  let abroadCountedVotes = 0;
  let abroadFrac = 0;

  if (abroadTotalVotes > 0) {
    if (electionMode === 'parliamentary') {
      const countryEntries = Object.values(projection.abroadCountryResults || {});
      if (countryEntries.length > 0 && progressPct < 100) {
        let countrySumValid = 0;
        let countrySumCounted = 0;
        const countryPartyCounted: Record<string, number> = {};
        for (const c of countryEntries) {
          countrySumValid += c.validVotes || 0;
          const cf = computeAbroadCountryOpenFraction(progressPct, c.id, Boolean(c.isCustoms));
          if (cf <= 0) continue;
          countrySumCounted += (c.validVotes || 0) * cf;
          for (const [pid, pv] of Object.entries(c.partyVotes || {})) {
            countryPartyCounted[pid] = (countryPartyCounted[pid] || 0) + pv * cf;
          }
        }
        const scaleToTotal = countrySumValid > 0 ? abroadTotalVotes / countrySumValid : 0;
        abroadCountedVotes = countrySumCounted * scaleToTotal;
        abroadFrac = abroadTotalVotes > 0 ? clamp(abroadCountedVotes / abroadTotalVotes, 0, 1) : 0;
        if (abroadCountedVotes > 0) {
          openedRegSum += abroadTotalReg * abroadFrac;
          countedValid += abroadCountedVotes;
          for (const [pid, pv] of Object.entries(countryPartyCounted)) {
            natVotes[pid] = (natVotes[pid] || 0) + pv * scaleToTotal;
          }
          for (const d of Object.values(projection.districtResults)) {
            if (!distVotes[d.id]) distVotes[d.id] = {};
            if (!provVotes[d.ilId]) provVotes[d.ilId] = {};
            for (const [pid, v] of Object.entries(d.abroadPartyVotes || {})) {
              const cv = v * abroadFrac;
              distVotes[d.id][pid] = (distVotes[d.id][pid] || 0) + cv;
              provVotes[d.ilId][pid] = (provVotes[d.ilId][pid] || 0) + cv;
            }
          }
        }
      } else {
        abroadFrac = computeAbroadOpenFraction(progressPct);
        abroadCountedVotes = abroadTotalVotes * abroadFrac;
        if (abroadFrac > 0) {
          openedRegSum += abroadTotalReg * abroadFrac;
          countedValid += abroadCountedVotes;
          for (const [eid, v] of Object.entries(abroadVotesById)) {
            natVotes[eid] = (natVotes[eid] || 0) + v * abroadFrac;
          }
          for (const d of Object.values(projection.districtResults)) {
            if (!distVotes[d.id]) distVotes[d.id] = {};
            if (!provVotes[d.ilId]) provVotes[d.ilId] = {};
            for (const [pid, v] of Object.entries(d.abroadPartyVotes || {})) {
              const cv = v * abroadFrac;
              distVotes[d.id][pid] = (distVotes[d.id][pid] || 0) + cv;
              provVotes[d.ilId][pid] = (provVotes[d.ilId][pid] || 0) + cv;
            }
          }
        }
      }
    } else if (electionMode === 'presidential') {
      const r =
        presidentialProjection.decidedInRound === 2 && presRoundView === 'round2'
          ? presidentialProjection.round2
          : presidentialProjection.round1;
      const countryEntries = Object.values(r.abroadCountryResults || {});
      if (countryEntries.length > 0 && progressPct < 100) {
        let countrySumValid = 0;
        let countrySumCounted = 0;
        const countryCandCounted: Record<string, number> = {};
        for (const c of countryEntries) {
          countrySumValid += c.validVotes || 0;
          const isCustoms =
            c.id === 'CUSTOMS' || /custom|gümrük/i.test(c.name || '');
          const cf = computeAbroadCountryOpenFraction(progressPct, c.id, isCustoms);
          if (cf <= 0) continue;
          countrySumCounted += (c.validVotes || 0) * cf;
          for (const [cid, cv] of Object.entries(c.candidateVotes || {})) {
            countryCandCounted[cid] = (countryCandCounted[cid] || 0) + cv * cf;
          }
        }
        const scaleToTotal = countrySumValid > 0 ? abroadTotalVotes / countrySumValid : 0;
        abroadCountedVotes = countrySumCounted * scaleToTotal;
        abroadFrac = abroadTotalVotes > 0 ? clamp(abroadCountedVotes / abroadTotalVotes, 0, 1) : 0;
        if (abroadCountedVotes > 0) {
          openedRegSum += abroadTotalReg * abroadFrac;
          countedValid += abroadCountedVotes;
          for (const [cid, cv] of Object.entries(countryCandCounted)) {
            natVotes[cid] = (natVotes[cid] || 0) + cv * scaleToTotal;
          }
        }
      } else {
        abroadFrac = computeAbroadOpenFraction(progressPct);
        abroadCountedVotes = abroadTotalVotes * abroadFrac;
        if (abroadFrac > 0) {
          openedRegSum += abroadTotalReg * abroadFrac;
          countedValid += abroadCountedVotes;
          for (const [eid, v] of Object.entries(abroadVotesById)) {
            natVotes[eid] = (natVotes[eid] || 0) + v * abroadFrac;
          }
        }
      }
    }
  }

  const buildUnitLeader = (
    unitVotes: Record<string, number>,
    tReg: number,
    oReg: number,
    unitTotalValid: number,
    isBuyuksehir: boolean
  ): ElectionNightProvinceLeader => {
    const openedPct = clamp((oReg / Math.max(1, tReg)) * 100, 0, 100);
    const pSum = Object.values(unitVotes).reduce((a, b) => a + b, 0);
    const ranked = Object.entries(unitVotes)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);

    const leaderId = ranked[0]?.[0] || '';
    const leaderVotes = ranked[0]?.[1] || 0;
    const runnerVotes = ranked[1]?.[1] || 0;
    const leaderShare = pSum > 0 ? (leaderVotes / pSum) * 100 : 0;
    const runnerShare = pSum > 0 ? (runnerVotes / pSum) * 100 : 0;
    const marginPct = Math.max(0, leaderShare - runnerShare);
    const marginVotes = Math.max(0, Math.round(leaderVotes - runnerVotes));
    const totalVotes = Math.max(Math.round(pSum), Math.round(unitTotalValid));
    const remainingVotes = Math.max(0, Math.round(totalVotes - pSum));
    const callStatus = determineRaceCallStatus(openedPct, marginPct, marginVotes, remainingVotes);

    return {
      leaderId: openedPct >= 2 ? leaderId : '',
      color: openedPct >= 2 && entityMap[leaderId] ? entityMap[leaderId].color : '#cbd5e1',
      openedPct,
      marginPct,
      marginVotes,
      countedVotes: Math.round(pSum),
      totalVotes,
      remainingVotes,
      callStatus,
      isBuyuksehir,
      topEntries: ranked.slice(0, 4).map(([eid, v]) => ({
        id: eid,
        shortName: entityMap[eid]?.shortName || eid,
        color: entityMap[eid]?.color || '#94a3b8',
        share: pSum > 0 ? (v / pSum) * 100 : 0,
        votes: Math.round(v),
      })),
    };
  };

  // Live Parliamentary seat allocation with full alliance & electoral system parity
  const partySeats: Record<string, number> = {};
  const allianceSeats: Record<string, number> = {};
  let allianceShares: Record<string, number> | undefined;
  const provSeats: Record<string, Record<string, number>> = {};
  const provMpCount: Record<string, number> = {};
  const distSeats: Record<string, Record<string, number>> = {};
  const distMpCount: Record<string, number> = {};
  let totalSeats = 0;

  if (electionMode === 'parliamentary') {
    const thresholdEval = evaluateNationalThreshold(
      natVotes,
      countedValid,
      parties,
      thresholdPct
    );
    allianceShares = thresholdEval.allianceShares;

    const districtList = Object.values(projection.districtResults);
    for (const d of districtList) {
      if (d.mpCount <= 0) continue;
      totalSeats += d.mpCount;
      distMpCount[d.id] = d.mpCount;
      provMpCount[d.ilId] = (provMpCount[d.ilId] || 0) + d.mpCount;
    }

    if (countedValid > 0) {
      const isNationalPoolMode =
        dhondtMode === 'hare_milli_bakiye' ||
        dhondtMode === 'national_pr' ||
        dhondtMode === 'majority_bonus';

      const partyAllianceMap: Record<string, string | null> = {};
      for (const p of parties) partyAllianceMap[p.id] = p.allianceId || null;

      const recordDistrictOutput = (dId: string, ilId: string, outSeats: Record<string, number>) => {
        distSeats[dId] = {};
        if (!provSeats[ilId]) provSeats[ilId] = {};
        for (const [pid, s] of Object.entries(outSeats)) {
          if (s <= 0) continue;
          partySeats[pid] = (partySeats[pid] || 0) + s;
          distSeats[dId][pid] = (distSeats[dId][pid] || 0) + s;
          provSeats[ilId][pid] = (provSeats[ilId][pid] || 0) + s;
          const aId = partyAllianceMap[pid];
          if (aId) {
            allianceSeats[aId] = (allianceSeats[aId] || 0) + s;
          }
        }
      };

      if (isNationalPoolMode) {
        const bundles: DistrictVoteBundle[] = districtList
          .filter((d) => d.mpCount > 0)
          .map((d) => ({
            districtId: d.id,
            mpCount: d.mpCount,
            partyVotes: distVotes[d.id] || {},
          }));
        const natRes = runNationalSystemAllocation({
          bundles,
          eligiblePartyIds: thresholdEval.eligiblePartyIds,
          parties,
          dhondtMode,
          jointListRules,
          totalValidVotes: countedValid,
          majorityBonus,
        });
        for (const d of districtList) {
          if (d.mpCount <= 0) continue;
          const out = natRes.districtOutputs[d.id];
          if (out) {
            recordDistrictOutput(d.id, d.ilId, out.partySeats);
          }
        }
      } else {
        for (const d of districtList) {
          if (d.mpCount <= 0) continue;
          const dVotes = distVotes[d.id] || {};
          if (Object.values(dVotes).reduce((a, b) => a + b, 0) <= 0) continue;
          const alloc = allocateDistrictSeatsDHondt({
            districtId: d.id,
            mpCount: d.mpCount,
            partyVotes: dVotes,
            eligiblePartyIds: thresholdEval.eligiblePartyIds,
            parties,
            dhondtMode,
            jointListRules,
          });
          recordDistrictOutput(d.id, d.ilId, alloc.partySeats);
        }
      }
    }
  }

  // Province leaders
  const provincesWon: Record<string, number> = {};
  const provinceLeaders: Record<string, ElectionNightProvinceLeader> = {};

  const provKeys =
    electionMode === 'presidential'
      ? Object.keys(presidentialProjection.round1.provinceResults)
      : electionMode === 'local'
      ? Object.keys(localProjection.provinceResults)
      : Object.keys(projection.provinceResults);

  for (const ilId of provKeys) {
    const isBuyuksehir = Boolean(localProjection.provinceResults[ilId]?.isBuyuksehir);
    const leader = buildUnitLeader(
      provVotes[ilId] || {},
      provTotalReg[ilId] || 1,
      provOpenedReg[ilId] || 0,
      provTotalValid[ilId] || 0,
      isBuyuksehir
    );
    if (electionMode === 'parliamentary') {
      leader.mpCount = provMpCount[ilId] ?? projection.provinceResults[ilId]?.mpCount ?? 0;
      leader.partySeats = provSeats[ilId] || {};
    }
    if (leader.leaderId && leader.openedPct >= 2) {
      provincesWon[leader.leaderId] = (provincesWon[leader.leaderId] || 0) + 1;
    }
    provinceLeaders[ilId] = leader;
  }

  // District leaders (87 electoral regions in Parliamentary mode; mirrors provinceLeaders otherwise)
  const districtLeaders: Record<string, ElectionNightProvinceLeader> = {};
  if (electionMode === 'parliamentary') {
    for (const d of Object.values(projection.districtResults)) {
      const isBuyuksehir = Boolean(localProjection.provinceResults[d.ilId]?.isBuyuksehir);
      const leader = buildUnitLeader(
        distVotes[d.id] || {},
        distTotalReg[d.id] || 1,
        distOpenedReg[d.id] || 0,
        distTotalValid[d.id] || 0,
        isBuyuksehir
      );
      leader.mpCount = distMpCount[d.id] ?? d.mpCount;
      leader.partySeats = distSeats[d.id] || {};
      districtLeaders[d.id] = leader;
    }
  } else {
    Object.assign(districtLeaders, provinceLeaders);
  }

  const openedBoxesPct = totalReg > 0 ? clamp((openedRegSum / totalReg) * 100, 0, 100) : 0;
  const totalBoxesCount = Math.max(1, Math.round(totalReg / AVG_VOTERS_PER_BOX));
  const openedBoxesCount =
    progressPct >= 100
      ? totalBoxesCount
      : Math.min(totalBoxesCount, Math.round((openedBoxesPct / 100) * totalBoxesCount));

  // Post-stratified final projection ("Tahmini Sonuç") with finite-population 1/√n uncertainty
  const projectedFinal: Record<string, ElectionNightProjectedEntry> = {};
  const fOpened = clamp(openedBoxesPct / 100, 0.005, 1);
  const uncertaintyHalf =
    progressPct >= 99.9
      ? 0
      : Number(
          clamp(
            Math.sqrt((1 - fOpened) / Math.max(0.04, fOpened)) * 1.35 + (1 - fOpened) * 1.4,
            0.1,
            6.5
          ).toFixed(2)
        );

  if (countedValid > 0) {
    let expectedWeightSum = 0;
    const weightedShares: Record<string, number> = {};
    for (const e of entityList) weightedShares[e.id] = 0;

    for (const ilId of provKeys) {
      const pInfo = provinceLeaders[ilId];
      const expected = provTotalValid[ilId] || 0;
      if (!pInfo || pInfo.openedPct < 3 || pInfo.countedVotes <= 0 || expected <= 0) continue;
      expectedWeightSum += expected;
      const pVotes = provVotes[ilId] || {};
      const pSum = Object.values(pVotes).reduce((a, b) => a + b, 0);
      if (pSum <= 0) continue;
      for (const [eid, v] of Object.entries(pVotes)) {
        weightedShares[eid] = (weightedShares[eid] || 0) + (v / pSum) * expected;
      }
    }

    const totalExpected = domesticTotalValid || 1;
    const coverage = clamp(expectedWeightSum / totalExpected, 0, 1);

    for (const e of entityList) {
      const currentNatShare = ((natVotes[e.id] || 0) / countedValid) * 100;
      const postStratShare =
        expectedWeightSum > 0 ? ((weightedShares[e.id] || 0) / expectedWeightSum) * 100 : currentNatShare;
      // Blend toward exact counted national share as boxes near 100%
      const est =
        progressPct >= 99.9
          ? currentNatShare
          : postStratShare * coverage * (1 - abroadFrac * 0.5) +
            currentNatShare * (1 - coverage * (1 - abroadFrac * 0.5));
      projectedFinal[e.id] = {
        share: clamp(est, 0, 100),
        low: clamp(est - uncertaintyHalf, 0, 100),
        high: clamp(est + uncertaintyHalf, 0, 100),
      };
    }
  }

  const rows: ElectionNightRow[] = entityList
    .map((e) => {
      const votes = Math.round(natVotes[e.id] || 0);
      return {
        id: e.id,
        shortName: e.shortName,
        fullName: 'fullName' in e ? e.fullName : e.name,
        color: e.color,
        logoUrl: e.logoUrl,
        logoPreserveColors: e.logoPreserveColors,
        votes,
        share: countedValid > 0 ? (votes / countedValid) * 100 : 0,
        seats: electionMode === 'parliamentary' ? partySeats[e.id] || 0 : undefined,
        provincesWon: provincesWon[e.id] || 0,
      };
    })
    .filter((r) => !entityMap[r.id]?.isOther || r.votes > 0)
    .sort((a, b) => {
      if (electionMode === 'parliamentary' && (b.seats || 0) !== (a.seats || 0)) {
        return (b.seats || 0) - (a.seats || 0);
      }
      return b.share - a.share;
    });

  return {
    progressPct,
    openedBoxesPct,
    openedBoxesCount,
    totalBoxesCount,
    abroadOpenedPct: abroadTotalVotes > 0 ? abroadFrac * 100 : 0,
    abroadCountedVotes: Math.round(abroadCountedVotes),
    abroadTotalVotes: Math.round(abroadTotalVotes),
    countedValidVotes: Math.round(countedValid),
    totalValidVotes: Math.round(totalValid),
    totalSeats,
    provinceLeaders,
    districtLeaders,
    ilceLeaders,
    projectedFinal,
    allianceShares,
    allianceSeats: electionMode === 'parliamentary' ? allianceSeats : undefined,
    rows,
  };
}

export function computeElectionNightTimeline(
  input: Omit<ElectionNightInput, 'progressPct'>,
  includeAgencyComparison = true
): ElectionNightTimeline {
  const activeAgency: ElectionNightActiveAgency = input.agency ?? 'ysk';
  const prepared = input.prepared ?? prepareElectionNightContext(input);
  const entityList = prepared.entityList;
  const entityMap = Object.fromEntries(
    entityList.map((e) => [e.id, { shortName: e.shortName, color: e.color }])
  );
  const provNames: Record<string, string> = {};
  const srcProvs =
    input.electionMode === 'presidential'
      ? input.presidentialProjection.round1.provinceResults
      : input.electionMode === 'local'
      ? input.localProjection.provinceResults
      : input.projection.provinceResults;
  for (const [id, p] of Object.entries(srcProvs)) provNames[id] = p.name;

  const series: ElectionNightSeriesPoint[] = [];
  const flips: ElectionNightFlip[] = [];
  const events: ElectionNightEvent[] = [
    {
      id: 'milestone-ban-lifted',
      atPct: 0,
      clock: '18:30',
      severity: 'milestone',
      titleTr: 'YSK yayın yasağını kaldırdı — ilk sandık verileri gelmeye başladı',
      titleEn: 'YSK lifted the broadcast ban — initial ballot counts are arriving',
      accentColor: '#e11d48',
    },
  ];

  const prevLeader: Record<string, string> = {};
  const calledMetros = new Set<string>();
  const metroSet = new Set<string>(WATCHLIST_METRO_IDS);
  const thresholdState: Record<string, boolean> = {};
  let runoffLeaderAbove50: boolean | null = null;
  let metroWaveLogged = false;
  let abroadWaveLogged = false;

  for (let pct = 5; pct <= 100; pct += 5) {
    const snap = computeElectionNightSnapshot({
      ...input,
      prepared,
      agency: activeAgency,
      includeIlceLeaders: false,
      progressPct: pct,
    });
    const { clock } = formatElectionNightClock(pct);

    const shares: Record<string, number> = {};
    const seats: Record<string, number> | undefined =
      input.electionMode === 'parliamentary' ? {} : undefined;
    for (const r of snap.rows) {
      shares[r.id] = Number(r.share.toFixed(2));
      if (seats) seats[r.id] = r.seats ?? 0;
    }

    let aaShares: Record<string, number> | undefined;
    let ankaShares: Record<string, number> | undefined;
    let aaSeats: Record<string, number> | undefined;
    let ankaSeats: Record<string, number> | undefined;

    if (includeAgencyComparison) {
      const aaSnap =
        activeAgency === 'aa'
          ? snap
          : computeElectionNightSnapshot({
              ...input,
              prepared,
              agency: 'aa',
              includeIlceLeaders: false,
              progressPct: pct,
            });
      const ankaSnap =
        activeAgency === 'anka'
          ? snap
          : computeElectionNightSnapshot({
              ...input,
              prepared,
              agency: 'anka',
              includeIlceLeaders: false,
              progressPct: pct,
            });
      aaShares = {};
      ankaShares = {};
      if (input.electionMode === 'parliamentary') {
        aaSeats = {};
        ankaSeats = {};
      }
      for (const r of aaSnap.rows) {
        aaShares[r.id] = Number(r.share.toFixed(2));
        if (aaSeats) aaSeats[r.id] = r.seats ?? 0;
      }
      for (const r of ankaSnap.rows) {
        ankaShares[r.id] = Number(r.share.toFixed(2));
        if (ankaSeats) ankaSeats[r.id] = r.seats ?? 0;
      }
    }

    series.push({
      progressPct: pct,
      clock,
      openedBoxesPct: Number(snap.openedBoxesPct.toFixed(1)),
      shares,
      aaShares,
      ankaShares,
      seats,
      aaSeats,
      ankaSeats,
    });

    if (!metroWaveLogged && pct >= 40) {
      metroWaveLogged = true;
      events.push({
        id: 'milestone-metro-wave',
        atPct: pct,
        clock,
        severity: 'milestone',
        titleTr: 'Büyükşehir sandıklarında yoğun veri girişi başladı (İstanbul, Ankara, İzmir)',
        titleEn: 'Heavy reporting wave underway in major metros (Istanbul, Ankara, Izmir)',
        accentColor: '#2563eb',
      });
    }

    if (!abroadWaveLogged && pct >= 65 && snap.abroadTotalVotes > 0) {
      abroadWaveLogged = true;
      events.push({
        id: 'milestone-abroad-wave',
        atPct: pct,
        clock,
        severity: 'breaking',
        titleTr: 'Gümrük kapıları ve ilk yurt dışı sandıkları sisteme giriliyor',
        titleEn: 'Customs gates & first abroad ballot boxes entering the tally',
        accentColor: '#d97706',
      });
    }

    // Track province flips & major metro calls
    for (const [ilId, info] of Object.entries(snap.provinceLeaders)) {
      if (!info.leaderId) continue;
      const old = prevLeader[ilId];
      if (old && old !== info.leaderId) {
        const fromMeta = entityMap[old];
        const toMeta = entityMap[info.leaderId];
        flips.push({
          provinceId: ilId,
          provinceName: provNames[ilId] || ilId,
          fromId: old,
          fromShort: fromMeta?.shortName || old,
          fromColor: fromMeta?.color || '#64748b',
          toId: info.leaderId,
          toShort: toMeta?.shortName || info.leaderId,
          toColor: toMeta?.color || '#090A0F',
          atPct: pct,
          clock,
        });
        if (metroSet.has(ilId) || info.marginPct <= 8 || flips.length <= 16) {
          events.push({
            id: `flip-${ilId}-${pct}`,
            atPct: pct,
            clock,
            severity: 'flip',
            titleTr: `${provNames[ilId] || ilId} el değiştirdi: ${fromMeta?.shortName || old} → ${toMeta?.shortName || info.leaderId} (%${info.openedPct.toFixed(0)} açıldı)`,
            titleEn: `${provNames[ilId] || ilId} flipped: ${fromMeta?.shortName || old} → ${toMeta?.shortName || info.leaderId} (${info.openedPct.toFixed(0)}% counted)`,
            accentColor: toMeta?.color || '#090A0F',
          });
        }
      }
      prevLeader[ilId] = info.leaderId;

      if (metroSet.has(ilId) && info.callStatus === 'called' && !calledMetros.has(ilId)) {
        calledMetros.add(ilId);
        const lMeta = entityMap[info.leaderId];
        events.push({
          id: `call-${ilId}-${pct}`,
          atPct: pct,
          clock,
          severity: 'call',
          titleTr: `${provNames[ilId] || ilId} kesinleşti: ${lMeta?.shortName || info.leaderId} önde (%${info.openedPct.toFixed(0)} açıldı)`,
          titleEn: `${provNames[ilId] || ilId} called for ${lMeta?.shortName || info.leaderId} (${info.openedPct.toFixed(0)}% counted)`,
          accentColor: lMeta?.color || '#16a34a',
        });
      }
    }

    // Track Parliamentary threshold crossings (excluding tiny noise)
    if (input.electionMode === 'parliamentary' && pct >= 15) {
      for (const r of snap.rows.slice(0, 8)) {
        if (r.share < input.thresholdPct - 1.5 && r.share > input.thresholdPct + 1.5) continue;
        const above = r.share >= input.thresholdPct;
        const prev = thresholdState[r.id];
        if (prev !== undefined && prev !== above) {
          events.push({
            id: `baraj-${r.id}-${pct}`,
            atPct: pct,
            clock,
            severity: 'breaking',
            titleTr: above
              ? `${r.shortName} %${input.thresholdPct} barajını aştı (%${r.share.toFixed(2)})`
              : `${r.shortName} %${input.thresholdPct} barajının altına geriledi (%${r.share.toFixed(2)})`,
            titleEn: above
              ? `${r.shortName} crossed above the ${input.thresholdPct}% threshold (${r.share.toFixed(2)}%)`
              : `${r.shortName} dropped below the ${input.thresholdPct}% threshold (${r.share.toFixed(2)}%)`,
            accentColor: r.color,
          });
        }
        thresholdState[r.id] = above;
      }
    }

    // Track Presidential 50%+1 crossings
    if (input.electionMode === 'presidential' && pct >= 15 && snap.rows[0]) {
      const top = snap.rows[0];
      const above50 = top.share > 50;
      if (runoffLeaderAbove50 !== null && runoffLeaderAbove50 !== above50) {
        events.push({
          id: `runoff-${pct}`,
          atPct: pct,
          clock,
          severity: 'breaking',
          titleTr: above50
            ? `${top.shortName} %50+1 eşiğini aştı (%${top.share.toFixed(2)}) — 1. turda bitiyor`
            : `${top.shortName} %50'nin altına indi (%${top.share.toFixed(2)}) — 2. tur senaryosu`,
          titleEn: above50
            ? `${top.shortName} topped 50%+1 (${top.share.toFixed(2)}%) — Round 1 win pace`
            : `${top.shortName} fell below 50% (${top.share.toFixed(2)}%) — heading to Round 2`,
          accentColor: above50 ? '#16a34a' : '#e11d48',
        });
      }
      runoffLeaderAbove50 = above50;
    }
  }

  events.push({
    id: 'milestone-final',
    atPct: 100,
    clock: '02:30',
    severity: 'milestone',
    titleTr: 'Tüm sandıklar ve yurt dışı oyları sayıldı — kesin olmayan sonuçlar',
    titleEn: 'All domestic and abroad ballot boxes counted — final unofficial tally',
    accentColor: '#16a34a',
  });

  return { series, flips, events };
}

export function computeElectionNightScopedSeries(
  input: Omit<ElectionNightInput, 'progressPct'>,
  scope: Exclude<ElectionNightChartScope, { type: 'national' }>,
  includeAgencyComparison = true
): ElectionNightSeriesPoint[] {
  const activeAgency: ElectionNightActiveAgency = input.agency ?? 'ysk';
  const prepared = input.prepared ?? prepareElectionNightContext(input);
  const points: ElectionNightSeriesPoint[] = [];

  const extractShares = (
    snap: ElectionNightSnapshot
  ): { shares: Record<string, number>; openedBoxesPct: number; seats?: Record<string, number> } => {
    if (scope.type === 'province') {
      const p = snap.provinceLeaders[scope.ilId];
      const shares: Record<string, number> = {};
      if (p) {
        for (const e of p.topEntries) shares[e.id] = Number(e.share.toFixed(2));
      }
      const seats =
        input.electionMode === 'parliamentary' && p?.partySeats
          ? { ...p.partySeats }
          : undefined;
      return {
        shares,
        openedBoxesPct: Number((p?.openedPct ?? 0).toFixed(1)),
        seats,
      };
    }
    const u = snap.ilceLeaders[scope.ilceId];
    const shares: Record<string, number> = {};
    if (u) {
      for (const e of u.topEntries) shares[e.id] = Number(e.share.toFixed(2));
    }
    return {
      shares,
      openedBoxesPct: Number((u?.openedPct ?? 0).toFixed(1)),
    };
  };

  for (let pct = 5; pct <= 100; pct += 5) {
    const snapOpts =
      scope.type === 'ilce'
        ? { includeIlceLeaders: true, onlyIlceId: scope.ilceId }
        : { includeIlceLeaders: false };

    const mainSnap = computeElectionNightSnapshot({
      ...input,
      prepared,
      ...snapOpts,
      agency: activeAgency,
      progressPct: pct,
    });
    const mainData = extractShares(mainSnap);
    const { clock } = formatElectionNightClock(pct);

    let aaShares: Record<string, number> | undefined;
    let ankaShares: Record<string, number> | undefined;
    let aaSeats: Record<string, number> | undefined;
    let ankaSeats: Record<string, number> | undefined;

    if (includeAgencyComparison) {
      const aaSnap =
        activeAgency === 'aa'
          ? mainSnap
          : computeElectionNightSnapshot({
              ...input,
              prepared,
              ...snapOpts,
              agency: 'aa',
              progressPct: pct,
            });
      const ankaSnap =
        activeAgency === 'anka'
          ? mainSnap
          : computeElectionNightSnapshot({
              ...input,
              prepared,
              ...snapOpts,
              agency: 'anka',
              progressPct: pct,
            });
      const aaData = extractShares(aaSnap);
      const ankaData = extractShares(ankaSnap);
      aaShares = aaData.shares;
      ankaShares = ankaData.shares;
      if (scope.type === 'province' && input.electionMode === 'parliamentary') {
        aaSeats = aaData.seats;
        ankaSeats = ankaData.seats;
      }
    }

    points.push({
      progressPct: pct,
      clock,
      openedBoxesPct: mainData.openedBoxesPct,
      shares: mainData.shares,
      aaShares,
      ankaShares,
      seats: mainData.seats,
      aaSeats,
      ankaSeats,
    });
  }

  return points;
}

export function computeElectionNightFlipTimeline(
  input: Omit<ElectionNightInput, 'progressPct'>
): ElectionNightFlip[] {
  return computeElectionNightTimeline(input, false).flips;
}
