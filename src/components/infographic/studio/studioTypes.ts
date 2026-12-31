import React from 'react';
import { GeoCollection } from '../../../data/geoCache';
import type { CustomSelection } from '../../../store/storeTypes';
import type {
  ArchiveElectionId,
  ElectionMode,
  Language,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRoundView,
  ComputedElectionProjection,
  ComputedPresidentialProjection,
  ComputedLocalProjection,
} from '../../../types/election';
import type { ResolvedComparisonArchive } from '../comparisonInfographicData';
import type {
  InfographicConfig,
  InfographicDataModel,
  InfographicPresRoundMode,
  InfographicTemplate,
} from '../infographicTypes';

export interface InfographicStudioContext {
  lang: Language;
  electionMode: ElectionMode;
  activeArchiveId: ArchiveElectionId | null;
  config: InfographicConfig;
  setConfig: React.Dispatch<React.SetStateAction<InfographicConfig>>;
  parties: PartyConfig[];
  presCandidates: PresidentialCandidateConfig[];
  presRoundView: PresidentialRoundView;
  presCanHaveRunoff: boolean;
  isPresReferendum: boolean;
  isPresR2Archive: boolean;
  effectiveComparisonId: ArchiveElectionId;
  comparisonLoading: boolean;
  comparisonError: string | null;
  comparisonArchiveData: ResolvedComparisonArchive | null;
  loadComparisonArchive: (id: ArchiveElectionId) => void;
  handleSelectTemplate: (template: InfographicTemplate) => void;
  handleSelectPresRoundMode: (mode: InfographicPresRoundMode) => void;
  resolveTexts: (
    presRound: InfographicPresRoundMode,
    useCustomRegion: boolean
  ) => { title: string; subtitle: string };
  setCustomTextsEdited: React.Dispatch<React.SetStateAction<boolean>>;
  customSelection: CustomSelection;
  hasCustomSel: boolean;
  customSelectionLabel: string;
  provincesByRegion: Record<string, string[]>;
  activeProvinceResults:
    | ComputedElectionProjection['provinceResults']
    | ComputedPresidentialProjection['round1']['provinceResults']
    | ComputedLocalProjection['provinceResults'];
  activeIlceResults:
    | ComputedElectionProjection['ilceResults']
    | ComputedPresidentialProjection['round1']['ilceResults']
    | ComputedLocalProjection['ilceResults'];
  projection: ComputedElectionProjection;
  toggleCustomSelectionProvince: (ilId: string) => void;
  toggleCustomSelectionDistrict: (districtId: string) => void;
  toggleCustomSelectionIlce: (ilceId: string) => void;
  setCustomSelection: (next: CustomSelection) => void;
  clearCustomSelection: () => void;
  provCount: number;
  distCount: number;
  ilceCount: number;
  ilceDrilldownEnabled: boolean;
  abroadUiEnabled: boolean;
  provinceList: { id: string; name: string }[];
  handleResetStyle: () => void;
  handleUploadCustomLogo: (e: React.ChangeEvent<HTMLInputElement>) => void;
  logoInputRef: React.RefObject<HTMLInputElement>;
  logoError: string | null;
  handleSyncTexts: () => void;
  exportScale: 1 | 2 | 3;
  setExportScale: React.Dispatch<React.SetStateAction<1 | 2 | 3>>;
  isExporting: boolean;
  exportBlocked: boolean;
  copiedBanner: boolean;
  exportError: string | null;
  setExportError: React.Dispatch<React.SetStateAction<string | null>>;
  handleDownloadPng: () => Promise<void>;
  handleDownloadSvg: () => void;
  handleCopyClipboard: () => Promise<void>;
  svgRef: React.RefObject<SVGSVGElement>;
  finalDataModel: InfographicDataModel;
  activeProvincesGeo: GeoCollection | null;
  activeDistricts87Geo: GeoCollection | null;
  activeIlcelerGeo: GeoCollection | null;
  comparisonGeo: {
    provincesGeo: GeoCollection | null;
    districts87Geo: GeoCollection | null;
    ilcelerGeo: GeoCollection | null;
  } | null;
  worldGeo: GeoCollection | null;
  logosLoadedTick: number;
}
