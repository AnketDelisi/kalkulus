import type { ArchiveElectionId } from '../../types/election';

export type InfographicTemplate =
  | 'wiki_sheet'
  | 'social_card'
  | 'province_spotlight'
  | 'top_cards'
  | 'dual_summary'
  | 'comparison';
export type InfographicTheme =
  | 'wiki_light'
  | 'kalkulus_dark'
  | 'editorial_paper'
  | 'broadcast_slate';
export type InfographicFontPreset = 'editorial' | 'serif' | 'condensed';
export type InfographicTitleAlign = 'left' | 'center';
export type InfographicDensity = 'compact' | 'normal' | 'spacious';
export type InfographicParliamentStyle = 'hemicycle' | 'bar';
export type InfographicAspect = '16:10' | '16:9' | '4:5' | '1:1' | '9:16';
export type InfographicGrouping = 'party' | 'alliance';
export type InfographicPresRoundMode = 'round1' | 'round2' | 'combined';
export type InfographicMapLayer =
  | '81_il'
  | '87_district'
  | '973_ilce'
  | 'dual_il_ilce'
  | 'abroad_world';
export type InfographicMapColor = 'leader' | 'alliance' | 'margin' | 'flips';

export interface InfographicConfig {
  template: InfographicTemplate;
  theme: InfographicTheme;
  aspect: InfographicAspect;
  grouping: InfographicGrouping;
  presRoundMode?: InfographicPresRoundMode;
  mapLayer: InfographicMapLayer;
  mapColorMode: InfographicMapColor;
  spotlightProvinceId: string;
  comparisonArchiveId?: ArchiveElectionId;
  selectionScope?: 'all' | 'custom';
  selectionMapFraming?: 'crop' | 'highlight';
  minVoteCutoffPct: number;
  showMap: boolean;
  showSeatCircles: boolean;
  showIstanbulInset?: boolean;
  showPartyLogos: boolean;
  showVisualSummary: boolean;
  showTable: boolean;
  showDeltaColumn: boolean;
  showSeatBars: boolean;
  showWatermark: boolean;
  title: string;
  subtitle: string;
  footerNote: string;
  // Style & Branding
  customBgColor?: string;
  customAccentColor?: string;
  transparentBg?: boolean;
  showTopRibbon?: boolean;
  customLogoDataUri?: string;
  // Data & Layout Controls
  maxRows?: number;
  showVotesColumn?: boolean;
  showPctColumn?: boolean;
  showPrimaryStatColumn?: boolean;
  decimalPlaces?: 1 | 2;
  parliamentSummaryStyle?: InfographicParliamentStyle;
  // Typography & Framing
  fontPreset?: InfographicFontPreset;
  titleScale?: 0.85 | 1 | 1.2;
  titleAlign?: InfographicTitleAlign;
  paddingDensity?: InfographicDensity;
}

export interface InfographicRow {
  id: string;
  shortName: string;
  fullName: string;
  color: string;
  logoUrl?: string;
  logoPreserveColors?: boolean;
  backingPartyLabels?: string[];
  allianceId?: string | null;
  allianceName?: string;
  votes: number;
  share: number;
  primaryStat?: number; // MPs (parl), Provinces won (pres), Total provinces won (local)
  secondaryStat?: number; // İlçeler won (local / pres), etc.
  r2Votes?: number;
  r2Share?: number;
  r2ProvincesWon?: number;
  r2IlcelerWon?: number;
  presStatus?: 'won_r1' | 'won_r2' | 'finalist' | 'eliminated';
  deltaShare?: number; // pp delta vs baseline / R1
  deltaPrimary?: number; // seat or province delta vs baseline / R1
  isWinner?: boolean;
}

export interface InfographicPresSummary {
  decidedInRound: 1 | 2;
  canHaveRunoff: boolean;
  isReferendum: boolean;
  winnerId: string;
  winnerShortName: string;
  winnerFullName: string;
  winnerColor: string;
  winnerLogoUrl?: string;
  winnerLogoPreserveColors?: boolean;
  winnerShare: number;
  winnerVotes: number;
  marginPct: number;
  marginVotes: number;
  r1Turnout: number;
  r1ValidVotes: number;
  r2Turnout?: number;
  r2ValidVotes?: number;
  r1Rows: InfographicRow[];
  r2Rows?: InfographicRow[];
  finalistIds?: [string, string];
  deltaRefLabel?: string;
}

export interface InfographicComparisonRow {
  id: string;
  shortName: string;
  color: string;
  logoUrl?: string;
  logoPreserveColors?: boolean;
  leftShare: number;
  rightShare: number;
  deltaShare: number;
  leftPrimary?: number;
  rightPrimary?: number;
  deltaPrimary?: number;
}

export interface InfographicComparisonSideRow {
  id: string;
  shortName: string;
  color: string;
  logoUrl?: string;
  logoPreserveColors?: boolean;
  share: number;
  primaryStat?: number;
  deltaShare?: number;
  deltaPrimary?: number;
  isWinner?: boolean;
}

export interface InfographicComparisonModel {
  archiveId: ArchiveElectionId;
  leftLabel: string;
  rightLabel: string;
  leftTurnoutPct: number;
  hasPrimaryStat: boolean;
  primaryUnitLabel: string;
  leftProvinceFillById: Record<string, string>;
  leftDistrictFillById: Record<string, string>;
  leftIlceFillById: Record<string, string>;
  leftPartyColorMap: Record<string, string>;
  leftProvinceSeatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>;
  leftDistrictSeatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>;
  leftHasSeatCircles: boolean;
  flippedCount: number;
  totalUnits: number;
  flipUnitLabel: string;
  rows: InfographicComparisonRow[];
  leftRows: InfographicComparisonSideRow[];
  rightRows: InfographicComparisonSideRow[];
}

export interface InfographicDataModel {
  mode: 'parliamentary' | 'presidential' | 'local';
  modeBadge: string;
  turnoutPct: number;
  totalValidVotes: number;
  majorityTarget?: number; // e.g., 301 for TBMM
  parliamentLabel?: string;
  decidedLabel?: string;
  presRoundMode?: InfographicPresRoundMode;
  isReferendum?: boolean;
  deltaRefLabel?: string;
  presSummary?: InfographicPresSummary;
  rows: InfographicRow[];
  totalPrimaryCount: number;
  // Color resolution keyed by entity id (ilId, districtId, ilceId)
  provinceFillById: Record<string, string>;
  districtFillById: Record<string, string>;
  ilceFillById: Record<string, string>;
  abroadCountryFillById?: Record<string, string>;
  // Seat circle data for parliamentary 81_il / 87_district maps
  partyColorMap: Record<string, string>;
  provinceSeatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>;
  districtSeatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>;
  // Selected Province Spotlight data (full İl-level breakdown!)
  spotlightProvinceName?: string;
  spotlightProvinceLeader?: { shortName: string; color: string; share: number };
  spotlightProvinceValidVotes?: number;
  spotlightProvinceTurnout?: number;
  spotlightProvinceMpCount?: number;
  spotlightRows: InfographicRow[];
  isCustomSelection?: boolean;
  customSelectionLabel?: string;
  customSelectionHasExactSeats?: boolean;
  comparison?: InfographicComparisonModel;
}
