import React from 'react';
import { getCommonDict } from '../../i18n/common';
import type { Language, MapColorMode } from '../../types/election';

export interface LegendEntityChip {
  id: string;
  shortName: string;
  color?: string;
}

export interface MapLegendBarProps {
  lang: Language;
  mapColorMode: MapColorMode;
  mapFocusEntityId: string | null;
  effectiveFocusId: string;
  focusEntityList: LegendEntityChip[];
  focusColorById: Record<string, string>;
  partyShareMaxLabel?: string;
  turnoutMinLabel?: string;
  turnoutMaxLabel?: string;
  showEntityChipsInDefault?: boolean;
  hintText: string;
}

export const MapLegendBar: React.FC<MapLegendBarProps> = ({
  lang,
  mapColorMode,
  mapFocusEntityId,
  effectiveFocusId,
  focusEntityList,
  focusColorById,
  partyShareMaxLabel = '%45+',
  turnoutMinLabel = '%72',
  turnoutMaxLabel = '%90+',
  showEntityChipsInDefault = false,
  hintText,
}) => {
  const c = getCommonDict(lang);
  const marginBuckets: ReadonlyArray<readonly [string, string]> = [
    ['#DC2626', c.marginTossup],
    ['#F59E0B', c.marginCritical],
    ['#FDE047', c.marginLean],
    ['#64748B', c.marginStrong],
    ['#1E293B', c.marginSafe],
  ];

  return (
    <div className="px-3 sm:px-4 py-2.5 bg-white border-t-[1.5px] border-[#090A0F] flex flex-wrap items-center justify-between gap-2 text-body">
      {mapColorMode === 'margin' ? (
        <div className="flex flex-wrap items-center gap-3 text-micro font-mono">
          <span className="font-bold text-[#090A0F] uppercase">{c.marginScale}</span>
          {marginBuckets.map(([color, lbl]) => (
            <span key={color} className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 border border-[#090A0F]" style={{ backgroundColor: color }} />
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
          <span className="text-slate-800 font-bold">{partyShareMaxLabel}</span>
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
          <span className="font-bold text-[#090A0F]">{c.turnout}</span>
          <span className="text-slate-500">{turnoutMinLabel}</span>
          <div
            className="w-32 h-3 border border-[#090A0F]"
            style={{ background: 'linear-gradient(90deg, #CBD5E1 0%, #090A0F 100%)' }}
          />
          <span className="text-[#090A0F] font-bold">{turnoutMaxLabel}</span>
        </div>
      ) : mapColorMode === 'flips' ? (
        <div className="flex flex-wrap items-center gap-3 text-micro font-mono">
          <span className="font-bold text-[#090A0F] uppercase">{c.flips}</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 border border-[#090A0F] bg-[#e2e8f0]" />
            <span className="text-slate-600">{c.unchanged}</span>
          </span>
          <span className="text-slate-700 font-semibold">{c.flippedLegend}</span>
        </div>
      ) : showEntityChipsInDefault ? (
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {mapColorMode === 'runner_up' && (
            <span className="text-micro font-bold uppercase tracking-wider text-slate-500 mr-1">
              {c.runnerUpShort}
            </span>
          )}
          {focusEntityList.map((p) => (
            <div key={p.id} className="flex items-center gap-1.5">
              <span
                className="w-3 h-3 border border-[#090A0F]"
                style={{ backgroundColor: p.color || focusColorById[p.id] || '#64748B' }}
              />
              <span className="font-bold text-[#090A0F] text-micro">{p.shortName}</span>
            </div>
          ))}
        </div>
      ) : mapColorMode === 'runner_up' ? (
        <span className="text-micro font-bold uppercase tracking-wider text-slate-500">
          {c.runnerUpMap}
        </span>
      ) : (
        <div />
      )}

      <span className="text-micro text-slate-500 hidden sm:inline font-mono">{hintText}</span>
    </div>
  );
};
