export type ElectionMode = 'parliamentary' | 'presidential' | 'local';
export type ArchiveCategory = 'general' | 'senate' | 'presidential' | 'local' | 'referendum';
export type ArchiveElectionId =
  | '2024_local'
  | '2023_pres_r2'
  | '2023_pres_r1'
  | '2023_general'
  | '2019_local'
  | '2018_pres'
  | '2018_general'
  | '2017_ref'
  | '2015_nov'
  | '2015_june'
  | '2014_pres'
  | '2014_local'
  | '2011_general'
  | '2010_ref'
  | '2009_local'
  | '2007_ref'
  | '2007_general'
  | '2004_local'
  | '2002_general'
  | '1999_local'
  | '1999_general'
  | '1995_general'
  | '1994_local'
  | '1991_general'
  | '1989_local'
  | '1988_ref'
  | '1987_ref'
  | '1987_general'
  | '1984_local'
  | '1983_general'
  | '1982_ref'
  | '1979_senate'
  | '1977_senate'
  | '1977_general'
  | '1975_senate'
  | '1973_senate'
  | '1973_general'
  | '1969_general'
  | '1968_senate'
  | '1966_senate'
  | '1965_general'
  | '1964_senate'
  | '1961_senate'
  | '1961_ref'
  | '1961_general'
  | '1957_general'
  | '1954_general'
  | '1950_general';
export type ArchiveComparisonRef = ArchiveElectionId | 'self';
export type BaselineId = 'blended_90_10' | '2023_general' | 'custom';
export type LocalBaselineId = '2024_local' | 'local_50_30_20' | 'local_50_50';
export type LocalProvinceMode = 'merkez_ilce' | 'province_wide';
export type PresidentialRoundView = 'round1' | 'round2';
export type SwingMode = 'proportional' | 'uniform' | 'log_odds' | 'corridor';
export type DHondtMode =
  | '2022_separate'
  | '2018_alliance'
  | '1987_kontenjan'
  | 'constituency_baraj'
  | 'sainte_lague'
  | 'modified_sainte_lague'
  | 'hare_milli_bakiye'
  | 'national_pr'
  | 'fptp_district'
  | 'majority_bonus';

export interface MajorityBonusConfig {
  mode: 'fixed_seats' | 'guarantee_majority';
  bonusSeats: number;
  minSharePct: number;
}
export type MapLayerMode = '81_il' | '87_district' | '973_ilce' | 'abroad_world';
export type MapColorMode =
  | 'leader'
  | 'runner_up'
  | 'alliance'
  | 'margin'
  | 'party_share'
  | 'swing'
  | 'turnout'
  | 'flips';
export type Language = 'tr' | 'en';

export interface PartyConfig {
  id: string;
  shortName: string;
  fullName: string;
  color: string;
  logoUrl?: string;
  logoPreserveColors?: boolean;
  allianceId: string | null;
  proxyWeights?: Record<string, number>;
  useProxyOverride?: boolean;
  isCustom?: boolean;
  isOther?: boolean;
  isHidden?: boolean;
  thresholdExempt?: boolean;
}

export interface AllianceConfig {
  id: string;
  name: string;
  shortName: string;
  color: string;
}

export type BuffUnitType = 'region' | 'province' | 'district' | 'ilce';
export type BuffEffectType = 'multiplier' | 'additive';

export interface LocalBuffRule {
  id: string;
  enabled: boolean;
  mode: ElectionMode;
  unitType: BuffUnitType;
  unitId: string;
  targetId: string; // partyId (parliamentary/local) or candidateId (presidential)
  sourceId?: string | null; // optional donor party/candidate; null => proportional drain from others
  effectType?: BuffEffectType; // default 'additive' when omitted for backward compatibility
  multiplier?: number; // odds-ratio multiplier in [0.4, 2.5], 1.0 = neutral
  bonusPp: number; // -30..+30 percentage points (legacy / additive mode; 0 for multiplier rules)
  label?: string;
}

export interface JointListRule {
  id: string;
  enabled: boolean;
  sourcePartyId: string; // Party withdrawing its separate list in specified districts
  targetPartyId: string; // Host party whose list they run on
  districtIds: string[]; // Empty array or ['ALL'] or specific district IDs like ['34-1', '06-2']
  maxDistrictMpThreshold?: number; // Optional: apply automatically to districts with <= N MPs
  transferEfficiency: number; // 0 to 100 (%)
  reservedSeatsPerDistrict: number; // Seats transferred back to sourceParty after D'Hondt if targetParty wins enough seats
}

export interface IlceData {
  id: string; // e.g., "34-kadikoy"
  name: string; // e.g., "Kadıköy"
  ilId: string; // Plate code "01".."81"
  districtId: string; // Electoral district ID, e.g., "34-1", "06-2", or "01"
  registeredVoters: number; // Seçmen sayısı
  turnout: number; // 0..100 (%)
  validVoteRatio: number; // 0..100 (%), ratio of valid votes to total cast votes
  partyShares: Record<string, number>; // partyId -> percentage (0..100)
  /** Optional official mayoral race party shares for Archive Mayoral Mode */
  mayorPartyShares?: Record<string, number>;
  /** Ratio (0..1) of top single candidate inside OTHER to total OTHER bucket, preventing fragmented losing OTHER candidates from falsely beating #1 */
  otherMaxCandidateRatio?: number;
  mayorOtherMaxCandidateRatio?: number;
  isLocked?: boolean;
  // Geometric coordinates for rapid map rendering and fallback polygons
  lat: number;
  lng: number;
}

export interface HistoricalSubCircleConfig {
  mpCount: number;
  kontenjanSeats: number;
  constituencyThresholdPct: number;
  weight: number;
  partyRelFactors?: Record<string, number>;
}

export interface ElectoralDistrictConfig {
  id: string; // "01".."81", with "34-1", "34-2", "34-3", "06-1", "06-2", "06-3", "35-1", "35-2", "16-1", "16-2"
  ilId: string; // "01".."81"
  name: string; // e.g., "İstanbul 1. Bölge", "Adana"
  mpCount: number; // Number of MPs allocated to this electoral district
  kontenjanSeats?: number;
  constituencyThresholdPct?: number;
  subCircles?: HistoricalSubCircleConfig[];
  isLocked?: boolean;
  lockedShares?: Record<string, number>;
  lockedTurnout?: number;
  lockedRegisteredVoters?: number;
  independentSplitWeights?: Record<string, number[]>;
}

export interface CustomProvinceDef {
  id: string; // e.g. '82', '83'
  plateCode: number; // 82, 83, ...
  name: string; // e.g. 'Tarsus'
  ilceIds: string[]; // 1+ ilçe IDs reassigned from original provinces
  merkezIlceId?: string;
}

export interface CustomDistrictSpec {
  id: string; // e.g. '82-1', '06-1'
  name: string; // e.g. 'Marmara 1. Bölge'
  ilceIds: string[];
}

export interface CustomMapConfig {
  customProvinces: CustomProvinceDef[];
  ilceReassignments: Record<string, string>; // ilceId -> existing target ilId ('01'..'81')
  customDistrictSplits: Record<string, CustomDistrictSpec[]>; // ilId -> custom districts
  autoSplitLargeProvinces: boolean;
}

export type FullTurkeyMapPresetId =
  | '100_il'
  | '7_bolge'
  | '67_il'
  | 'dar_bolge_fptp'
  | 'daraltilmis_bolge';

export interface ProvinceConfig {
  id: string; // "01".."81"
  plateCode: number; // 1..81
  name: string; // e.g., "Adana", "İstanbul"
  region: string; // Marmara, Ege, İç Anadolu, Akdeniz, Karadeniz, Doğu Anadolu, Güneydoğu Anadolu
  districtIds: string[]; // Usually [id], or ["34-1", "34-2", "34-3"]
  /** Optional official Büyükşehir mayoral vote shares for Archive Mayoral Mode */
  mayorPartyShares?: Record<string, number>;
  mayorOtherMaxCandidateRatio?: number;
  lat: number;
  lng: number;
}

export interface AbroadCountryData {
  id: string; // ISO Alpha-3 e.g. "DEU", "USA", "KKTC", or "CUSTOMS"
  atlasName: string | null;
  nameTr: string;
  fullNameTr: string;
  nameEn: string;
  region: string;
  isCustoms: boolean;
  isInset: boolean;
  registeredVoters: number;
  turnout: number;
  validVoteRatio: number;
  validVotes: number;
  invalidVotes: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
}

export interface AbroadCountryResult {
  id: string;
  nameTr: string;
  fullNameTr: string;
  nameEn: string;
  region: string;
  isCustoms: boolean;
  isInset: boolean;
  registeredVoters: number;
  turnout: number;
  validVotes: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
  leadingPartyId: string;
  runnerUpPartyId: string;
  marginVotes: number;
  marginPct: number;
  isLocked: boolean;
}

export interface AbroadVoteConfig {
  enabled: boolean;
  syncWithNationalSwing: boolean;
  registeredVoters: number;
  turnout: number; // 0..100 (%)
  validVoteRatio: number; // 0..100 (%)
  partyShares: Record<string, number>; // partyId -> percentage (0..100)
}

export interface BaselineDataset {
  id: BaselineId | LocalBaselineId | string;
  nameTr: string;
  nameEn: string;
  provinces: ProvinceConfig[];
  districts: ElectoralDistrictConfig[];
  ilceler: IlceData[];
  abroad: AbroadVoteConfig;
  nationalBaseShares: Record<string, number>;
  /** Optional weighted national mayoral baseline shares for Archive Mayoral Mode */
  mayorNationalBaseShares?: Record<string, number>;
  nationalBaseTurnout: number;
}

export interface ComputedIlceResult {
  id: string;
  name: string;
  ilId: string;
  districtId: string;
  registeredVoters: number;
  turnout: number;
  totalVotesCast: number;
  validVotes: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
  leadingPartyId: string;
  runnerUpPartyId: string;
  marginVotes: number;
  marginPct: number;
  isLocked: boolean;
}

export interface DHondtQuotientEntry {
  partyId: string;
  divisor: number;
  quotient: number;
  rank: number;
  wonSeat: boolean;
}

export interface JointListTransferRecord {
  sourcePartyId: string;
  targetPartyId: string;
  transferredVotes: number;
}

export interface ComputedDistrictResult {
  id: string;
  ilId: string;
  name: string;
  mpCount: number;
  registeredVoters: number;
  turnout: number;
  domesticValidVotes: number;
  abroadValidVotesAdded: number;
  totalValidVotes: number;
  domesticPartyVotes: Record<string, number>;
  abroadPartyVotes: Record<string, number>;
  totalPartyVotes: Record<string, number>;
  effectivePartyVotes: Record<string, number>; // After joint list transfers
  partyShares: Record<string, number>; // Domestic + Abroad valid vote %
  domesticPartyShares: Record<string, number>;
  partySeats: Record<string, number>; // Final seats after D'Hondt & joint list reservations
  leadingPartyId: string;
  runnerUpPartyId: string;
  marginPct: number;
  lastSeatWinnerPartyId: string;
  lastSeatQuotient: number;
  closestChallengerPartyId: string;
  closestChallengerQuotient: number;
  votesToFlipLastSeat: number;
  pctToFlipLastSeat: number;
  isLocked: boolean;
  activeJointListPairs?: JointListTransferRecord[];
}

export interface ComputedProvinceResult {
  id: string;
  plateCode: number;
  name: string;
  mpCount: number;
  registeredVoters: number;
  turnout: number;
  domesticValidVotes: number;
  abroadValidVotesAdded: number;
  totalValidVotes: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
  partySeats: Record<string, number>;
  leadingPartyId: string;
  runnerUpPartyId: string;
  marginPct: number;
  districtIds: string[];
  activeJointListPairs?: JointListTransferRecord[];
}

export interface ComputedElectionProjection {
  domesticRegisteredVoters: number;
  domesticVotesCast: number;
  domesticValidVotes: number;
  domesticTurnout: number;
  abroadRegisteredVoters: number;
  abroadValidVotes: number;
  totalRegisteredVoters: number;
  totalValidVotes: number;
  totalTurnout: number;
  nationalPartyVotes: Record<string, number>; // Domestic + Abroad
  nationalPartyShares: Record<string, number>; // 0..100
  domesticPartyVotes: Record<string, number>;
  domesticPartyShares: Record<string, number>;
  abroadPartyVotes: Record<string, number>;
  abroadPartyShares: Record<string, number>;
  allianceVotes: Record<string, number>;
  allianceShares: Record<string, number>;
  alliancePassedThreshold: Record<string, boolean>;
  partyPassedThreshold: Record<string, boolean>;
  partyTotalSeats: Record<string, number>;
  allianceTotalSeats: Record<string, number>;
  totalSeatsAllocated: number;
  ilceResults: Record<string, ComputedIlceResult>;
  districtResults: Record<string, ComputedDistrictResult>;
  provinceResults: Record<string, ComputedProvinceResult>;
  abroadCountryResults: Record<string, AbroadCountryResult>;
  closestDistrictRaces: ComputedDistrictResult[];
  majorityBonusAwarded?: { partyId: string; seats: number };
  milliBakiyeSeats?: Record<string, number>;
  jointListSummary?: {
    sourcePartyId: string;
    targetPartyId: string;
    districtCount: number;
    transferredVotes: number;
  }[];
}

// ================================
// PRESIDENTIAL ELECTION TYPES
// ================================

export interface PresidentialCandidateConfig {
  id: string;
  name: string;
  shortName: string;
  color: string;
  logoUrl?: string;
  logoPreserveColors?: boolean;
  backingPartyIds: string[];
  isOther?: boolean;
}

/**
 * Second-round vote transfer split for an eliminated 1st-round candidate.
 * Values represent percentages (0..100) summing to 100.
 */
export interface PresidentialTransferSplit {
  toFirstPct: number;
  toSecondPct: number;
  abstainPct: number;
}

export interface FinalistR2Dynamic {
  /** % of Round 1 voters who turn out again in Round 2 (70..105). Default 100. */
  retentionPct: number;
  /** % of Round 1 non-voters newly mobilized for this finalist in Round 2 (0..15). Default 0. */
  mobilizationPct: number;
}

export interface PresidentialRound2Dynamics {
  /** Per-candidate R2 turnout retention & non-voter mobilization (used if candidate reaches R2) */
  finalistDynamics: Record<string, FinalistR2Dynamic>;
  /** 0..100: how strongly ilçe-level eliminated transfers tilt toward the locally stronger finalist */
  geographicTransferTilt: number;
  /** 0.50..1.50: independent Round 2 multiplier for abroad turnout */
  abroadRound2TurnoutMultiplier: number;
  /** 0..100: empirical 2023 R1->R2 ilçe turnout-delta curve intensity (default 65; 0 = flat) */
  empiricalTurnoutCurvePct?: number;
}

export interface PresidentialCandidateSummary {
  candidateId: string;
  votes: number;
  share: number;
  domesticVotes: number;
  abroadVotes: number;
  provincesWon: number;
  ilcelerWon: number;
}

export interface PresidentialUnitResult {
  id: string;
  name: string;
  ilId?: string;
  plateCode?: number;
  registeredVoters: number;
  turnout: number;
  validVotes: number;
  candidateVotes: Record<string, number>;
  candidateShares: Record<string, number>;
  leadingCandidateId: string;
  runnerUpCandidateId: string;
  marginVotes: number;
  marginPct: number;
  isLocked?: boolean;
}

export interface PresidentialRoundResult {
  round: 1 | 2;
  totalRegisteredVoters: number;
  totalValidVotes: number;
  domesticValidVotes: number;
  abroadValidVotes: number;
  turnout: number;
  candidateSummaries: PresidentialCandidateSummary[];
  leadingCandidateId: string;
  runnerUpCandidateId: string;
  marginVotes: number;
  marginPct: number;
  hasAbsoluteMajority: boolean; // > 50% + 1 in Round 1
  provinceResults: Record<string, PresidentialUnitResult>;
  ilceResults: Record<string, PresidentialUnitResult>;
  abroadCountryResults: Record<string, PresidentialUnitResult>;
  closestProvinces: PresidentialUnitResult[];
}

export interface ComputedPresidentialProjection {
  decidedInRound: 1 | 2;
  topTwoCandidateIds: [string, string];
  winnerCandidateId: string;
  round1: PresidentialRoundResult;
  round2: PresidentialRoundResult;
  flippedProvinceIds: string[]; // Provinces changing winner from Round 1 to Round 2
}

// ================================
// LOCAL ELECTION TYPES
// ================================

export type LocalRuleMode = 'withdrawal' | 'tactical_soft';

export interface LocalAllianceRule {
  id: string;
  name: string;
  enabled: boolean;
  /** 'withdrawal' removes sourceParty completely; 'tactical_soft' shifts voters in competitive races while keeping sourceParty on ballot */
  mode?: LocalRuleMode;
  sourcePartyId: string;
  targetPartyId: string;
  /** Province IDs ("01".."81") eligible for this rule. Empty => all (or none when applyNationwide is false). */
  provinceIds: string[];
  /** When true (useful for tactical_soft), rule applies across all 81 provinces where margin <= maxMarginTriggerPct */
  applyNationwide?: boolean;
  /** Percentage of eligible sourceParty votes transferring to targetParty (0..100). */
  transferEfficiency: number;
  /** Percentage of shifting voters who stay home instead of voting for targetParty (0..100). */
  abstainPct?: number;
  /** tactical_soft only: max preliminary |leader - runnerUp| pp gap at which tactical shift begins (default 12) */
  maxMarginTriggerPct?: number;
  /** tactical_soft only: minimum % of sourceParty's base votes retained on the ballot (default 30) */
  retainFloorPct?: number;
}

export interface LocalProvinceBonus {
  partyId: string;
  /** Percentage-point shift added before province renormalization (-15 .. +25) */
  bonusPp: number;
  note?: string;
}

export interface LocalIncumbencyConfig {
  /** Global multiplier in % (0 = off, 100 = calibrated baseline, max 150) */
  intensityPct: number;
  /** Map of provinceId ("01".."81") -> strong-candidate/incumbent bonus */
  provinceBonuses: Record<string, LocalProvinceBonus>;
}

export type LocalReferenceBaseline = 'current' | '2024';

export interface LocalDefectionEntry {
  id: string;
  unitType: 'province' | 'ilce';
  unitId: string;
  unitName: string;
  kind: 'defection' | 'kayyim';
  fromPartyId: string;
  /** Destination party ID ('AKP', 'YENI', or 'OTHER' for independent / kayyım) */
  toPartyId: string;
  enabled: boolean;
  /** Optional per-entry override (0..100%) on how much personal incumbency follows the mayor */
  personalCarryoverPct?: number;
  /** Optional per-entry override (pp) on anti-defection backlash against toPartyId */
  backlashPp?: number;
  note?: string;
}

export interface LocalDefectionConfig {
  /** Which baseline drives ± deltas & flipped indicators ('current' = after defections, default) */
  referenceBaseline: LocalReferenceBaseline;
  /** Toggle whether trustee-appointed (kayyım) seats override elected holders in 'current' mode */
  includeKayyim: boolean;
  /** Global multiplier (0..100%) for personal vote carryover when a mayor defects across blocs */
  carryoverPct: number;
  /** Global anti-defection backlash (0..8 pp) subtracted from cross-bloc defector destination */
  backlashPp: number;
  entries: LocalDefectionEntry[];
}

export interface ComputedLocalIlceResult {
  id: string;
  name: string;
  ilId: string;
  isMerkez: boolean;
  registeredVoters: number;
  turnout: number;
  validVotes: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
  winnerPartyId: string;
  runnerUpPartyId: string;
  marginVotes: number;
  marginPct: number;
  baseline2024WinnerPartyId: string;
  flippedFrom2024: boolean;
  isLocked: boolean;
}

export interface ComputedLocalProvinceResult {
  id: string;
  plateCode: number;
  name: string;
  isBuyuksehir: boolean;
  merkezIlceId: string | null;
  countingBasis: LocalProvinceMode; // Whether this winner reflects province-wide or Merkez ilçe
  registeredVoters: number;
  turnout: number;
  validVotes: number;
  partyVotes: Record<string, number>;
  partyShares: Record<string, number>;
  winnerPartyId: string;
  runnerUpPartyId: string;
  marginVotes: number;
  marginPct: number;
  winner2024PartyId: string;
  flippedFrom2024: boolean;
}

export interface LocalPartySeatSummary {
  partyId: string;
  nationalVotes: number;
  nationalShare: number;
  buyuksehirWins: number;
  ilMerkezWins: number;
  totalProvinceWins: number;
  ilceWins: number;
  deltaProvinceFrom2024: number;
  deltaIlceFrom2024: number;
}

export interface ComputedLocalProjection {
  referenceBaseline: LocalReferenceBaseline;
  /** Optional historical election year displayed on delta labels (defaults to 2024) */
  referenceYear?: 2009 | 2014 | 2019 | 2024;
  totalRegisteredVoters: number;
  totalVotesCast: number;
  totalValidVotes: number;
  turnout: number;
  nationalPartyVotes: Record<string, number>;
  nationalPartyShares: Record<string, number>;
  partySummaries: Record<string, LocalPartySeatSummary>;
  provinceResults: Record<string, ComputedLocalProvinceResult>; // 81 provinces (30 BB + 51 İl)
  ilceResults: Record<string, ComputedLocalIlceResult>; // 973 ilçeler
  flippedProvinceIds: string[];
  flippedIlceIds: string[];
  closestProvinces: ComputedLocalProvinceResult[];
  closestIlces: ComputedLocalIlceResult[];
}
