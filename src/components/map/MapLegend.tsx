import React from 'react';
import { getStudioDict } from '../../i18n/studio';
import {
  ElectionMode,
  Language,
  MapColorMode,
  MapLayerMode,
  PartyConfig,
  PresidentialCandidateConfig,
} from '../../types/election';
import { MapLegendBar } from '../shared/MapLegendBar';

interface MapLegendProps {
  lang: Language;
  electionMode: ElectionMode;
  mapColorMode: MapColorMode;
  mapLayer: MapLayerMode;
  mapFocusEntityId: string | null;
  effectiveFocusId: string;
  focusEntityList: { id: string; shortName: string }[];
  focusColorById: Record<string, string>;
  parties: PartyConfig[];
  presCandidates: PresidentialCandidateConfig[];
  zoomedProvinceId: string | null;
  ilceDrilldownEnabled: boolean;
}

export const MapLegend: React.FC<MapLegendProps> = ({
  lang,
  electionMode: _electionMode,
  mapColorMode,
  mapLayer,
  mapFocusEntityId,
  effectiveFocusId,
  focusEntityList,
  focusColorById,
  parties,
  presCandidates,
  zoomedProvinceId,
  ilceDrilldownEnabled,
}) => {
  void parties;
  void presCandidates;
  const s = getStudioDict(lang);

  const hintText =
    mapLayer === 'abroad_world'
      ? s.legendHintAbroad
      : zoomedProvinceId
      ? s.legendHintZoomed
      : ilceDrilldownEnabled
      ? s.legendHintDrilldown
      : s.legendHintDefault;

  return (
    <MapLegendBar
      lang={lang}
      mapColorMode={mapColorMode}
      mapFocusEntityId={mapFocusEntityId}
      effectiveFocusId={effectiveFocusId}
      focusEntityList={focusEntityList}
      focusColorById={focusColorById}
      partyShareMaxLabel="%45+"
      turnoutMinLabel="%72"
      turnoutMaxLabel="%90+"
      hintText={hintText}
    />
  );
};
