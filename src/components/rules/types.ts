import {
  AllianceConfig,
  ComputedElectionProjection,
  DHondtMode,
  JointListRule,
  Language,
  MajorityBonusConfig,
  PartyConfig,
  SwingMode,
} from '../../types/election';

export interface RulesBaselineOption {
  id: string;
  label: string;
  description?: string;
}

export interface RulesAdapter {
  lang: Language;
  baselineId: string;
  baselineOptions: RulesBaselineOption[];
  setBaselineId: (id: string) => void;
  swingMode: SwingMode;
  setSwingMode: (mode: SwingMode) => void;
  dhondtMode: DHondtMode;
  setDHondtMode: (mode: DHondtMode) => void;
  thresholdPct: number;
  setThresholdPct: (pct: number) => void;
  majorityBonus: MajorityBonusConfig;
  setMajorityBonus: (partial: Partial<MajorityBonusConfig>) => void;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  jointListRules: JointListRule[];
  projection: ComputedElectionProjection;
  addCustomParty: (
    shortName: string,
    fullName: string,
    color: string,
    allianceId: string | null,
    proxyWeights?: Record<string, number>,
    options?: { logoUrl?: string; logoPreserveColors?: boolean; thresholdExempt?: boolean }
  ) => void;
  updatePartyConfig: (partyId: string, partial: Partial<PartyConfig>) => void;
  removeCustomParty: (partyId: string) => void;
  togglePartyHidden: (partyId: string) => void;
  resetPartyColors: () => void;
  addAlliance: (name: string, shortName: string, color: string) => void;
  updateAlliance: (
    allianceId: string,
    partial: Partial<Pick<AllianceConfig, 'name' | 'shortName' | 'color'>>
  ) => void;
  removeAlliance: (allianceId: string) => void;
  addJointListRule: (rule: Omit<JointListRule, 'id'>) => void;
  updateJointListRule: (id: string, partial: Partial<JointListRule>) => void;
  removeJointListRule: (id: string) => void;
  updateDistrictMpCount: (districtId: string, mpCount: number) => void;
  defaultNewPartyColor?: string;
}
