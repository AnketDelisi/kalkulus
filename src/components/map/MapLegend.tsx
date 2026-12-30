import React from 'react';
import {
  ElectionMode,
  Language,
  MapColorMode,
  MapLayerMode,
  PartyConfig,
  PresidentialCandidateConfig,
} from '../../types/election';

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
  return (
  <div className="px-3 sm:px-4 py-2.5 bg-white border-t-[1.5px] border-[#090A0F] flex flex-wrap items-center justify-between gap-2 text-body">
    {mapColorMode === 'margin' ? (
      <div className="flex flex-wrap items-center gap-3 text-micro font-mono">
        <span className="font-bold text-[#090A0F] uppercase">
          {lang === 'tr' ? 'Fark Ölçeği:' : 'Margin Scale:'}
        </span>
        {[
          ['#DC2626', '<%2 Başa baş'],
          ['#F59E0B', '%2–5 Kritik'],
          ['#FDE047', '%5–10 Eğilimli'],
          ['#64748B', '%10–20 Güçlü'],
          ['#1E293B', '>%20 Kale'],
        ].map(([c, lbl]) => (
          <span key={lbl} className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 border border-[#090A0F]" style={{ backgroundColor: c }} />
            <span className="font-semibold text-[#090A0F]">{lbl}</span>
          </span>
        ))}
      </div>
    ) : mapColorMode === 'party_share' && effectiveFocusId ? (
      <div className="flex flex-wrap items-center gap-2.5 text-micro font-mono">
        <span className="font-bold text-[#090A0F]">
          {focusEntityList.find((e) => e.id === effectiveFocusId)?.shortName || effectiveFocusId}:
        </span>
        <span className="text-slate-500">%0</span>
        <div
          className="w-32 h-3 border border-[#090A0F]"
          style={{
            background: `linear-gradient(90deg, #F1F5F9 0%, ${
              focusColorById[effectiveFocusId] || '#090A0F'
            } 100%)`,
          }}
        />
        <span className="text-slate-800 font-bold">%45+</span>
      </div>
    ) : mapColorMode === 'swing' && mapFocusEntityId ? (
      <div className="flex flex-wrap items-center gap-2.5 text-micro font-mono">
        <span className="font-bold text-[#090A0F]">
          {focusEntityList.find((e) => e.id === mapFocusEntityId)?.shortName || mapFocusEntityId}:
        </span>
        <span className="text-orange-700 font-bold">-10pp</span>
        <div
          className="w-36 h-3 border border-[#090A0F]"
          style={{
            background: 'linear-gradient(90deg, #D9480F 0%, #F1F5F9 50%, #0284C7 100%)',
          }}
        />
        <span className="text-sky-700 font-bold">+10pp</span>
      </div>
    ) : mapColorMode === 'turnout' ? (
      <div className="flex flex-wrap items-center gap-2.5 text-micro font-mono">
        <span className="font-bold text-[#090A0F]">
          {lang === 'tr' ? 'Katılım:' : 'Turnout:'}
        </span>
        <span className="text-slate-500">%72</span>
        <div
          className="w-32 h-3 border border-[#090A0F]"
          style={{ background: 'linear-gradient(90deg, #CBD5E1 0%, #090A0F 100%)' }}
        />
        <span className="text-[#090A0F] font-bold">%90+</span>
      </div>
    ) : mapColorMode === 'flips' ? (
      <div className="flex flex-wrap items-center gap-3 text-micro font-mono">
        <span className="font-bold text-[#090A0F] uppercase">
          {lang === 'tr' ? 'El Değişimleri:' : 'Flips:'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 border border-[#090A0F] bg-[#e2e8f0]" />
          <span className="text-slate-600">
            {lang === 'tr' ? 'Değişmedi' : 'Unchanged'}
          </span>
        </span>
        <span className="text-slate-700 font-semibold">
          {lang === 'tr'
            ? 'Renkli: el değiştiren (kazanan parti)'
            : 'Colored: flipped (winning party)'}
        </span>
      </div>
    ) : mapColorMode === 'runner_up' ? (
      <span className="text-micro font-bold uppercase tracking-wider text-slate-500">
        {lang === 'tr' ? '2. Parti/Aday Haritası' : 'Runner-up Map'}
      </span>
    ) : (
      <div />
    )}
    <span className="text-micro text-slate-500 hidden sm:inline font-mono">
      {mapLayer === 'abroad_world'
        ? lang === 'tr'
          ? 'Tıkla: ülke seç ve düzenle · Esc: Ulusal'
          : 'Click: select & edit country · Esc: National'
        : zoomedProvinceId
        ? lang === 'tr'
          ? '← → Plaka · Esc Ulusal · Ctrl+K Ara · Ctrl+Z/Y'
          : '← → Plate · Esc National · Ctrl+K Jump · Ctrl+Z/Y'
        : ilceDrilldownEnabled
        ? lang === 'tr'
          ? 'Tıkla: seç · Çift tıkla: ilçe · Ctrl+K Ara · Esc Ulusal'
          : 'Click: select · Double-click: zoom · Ctrl+K Jump · Esc National'
        : lang === 'tr'
        ? 'Tıkla: seç · Ctrl+K Ara · Esc Ulusal'
        : 'Click: select · Ctrl+K Jump · Esc National'}
    </span>
  </div>
  );
};
