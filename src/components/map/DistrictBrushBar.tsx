import React, { useMemo } from 'react';
import { Check, MousePointerClick, Paintbrush, Plus } from 'lucide-react';
import type { ComputedDistrictResult, Language, PartyConfig } from '../../types/election';
import { formatInt } from '../../utils/format';

export type DistrictBrushTool = 'paint' | 'pick' | 'new_district';

interface DistrictBrushBarProps {
  lang: Language;
  districtResults: Record<string, ComputedDistrictResult>;
  parties: PartyConfig[];
  targetDistrictId: string | null;
  brushTool: DistrictBrushTool;
  onSelectTargetDistrict: (districtId: string) => void;
  onChangeTool: (tool: DistrictBrushTool) => void;
  onClose: () => void;
}

export const DistrictBrushBar: React.FC<DistrictBrushBarProps> = ({
  lang,
  districtResults,
  parties,
  targetDistrictId,
  brushTool,
  onSelectTargetDistrict,
  onChangeTool,
  onClose,
}) => {
  const partyColorById = useMemo(
    () => Object.fromEntries(parties.map((p) => [p.id, p.color])),
    [parties]
  );

  const sortedDistricts = useMemo(
    () =>
      Object.values(districtResults).sort((a, b) =>
        a.name.localeCompare(b.name, lang === 'tr' ? 'tr' : 'en')
      ),
    [districtResults, lang]
  );

  const activeDistrict = targetDistrictId ? districtResults[targetDistrictId] : undefined;
  const activeColor = activeDistrict
    ? partyColorById[activeDistrict.leadingPartyId] || '#64748b'
    : '#64748b';

  return (
    <div className="px-3 sm:px-4 py-2 bg-[#F8FAFC] border-b-[1.5px] border-[#090A0F] flex flex-wrap items-center justify-between gap-2 text-micro">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#090A0F] text-white font-bold uppercase text-[10px] tracking-wider shrink-0">
          <Paintbrush className="w-3 h-3" />
          <span>{lang === 'tr' ? 'Bölge Fırçası' : 'District Brush'}</span>
        </span>

        {/* Active Target District Selector */}
        <div className="inline-flex items-center gap-1.5 border-[1.5px] border-[#090A0F] bg-white px-2 py-1 min-w-0 max-w-[280px]">
          <span
            className="w-2.5 h-2.5 shrink-0 border border-[#090A0F]/30"
            style={{ backgroundColor: activeColor }}
          />
          <select
            value={targetDistrictId || ''}
            onChange={(e) => {
              if (e.target.value) {
                onSelectTargetDistrict(e.target.value);
                onChangeTool('paint');
              }
            }}
            className="bg-transparent font-bold text-[#090A0F] focus:outline-none truncate max-w-[220px] cursor-pointer"
            aria-label={lang === 'tr' ? 'Hedef seçim çevresi' : 'Target constituency'}
          >
            {sortedDistricts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.mpCount} MV)
              </option>
            ))}
          </select>
        </div>

        {activeDistrict && (
          <span className="font-mono text-[11px] text-slate-600 whitespace-nowrap">
            <strong className="text-[#090A0F]">{activeDistrict.mpCount} MV</strong> ·{' '}
            {formatInt(activeDistrict.registeredVoters, lang)}{' '}
            {lang === 'tr' ? 'seçmen' : 'voters'}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onChangeTool(brushTool === 'pick' ? 'paint' : 'pick')}
          className={`px-2 py-1 border-[1.5px] border-[#090A0F] font-bold inline-flex items-center gap-1 transition-colors ${
            brushTool === 'pick'
              ? 'bg-[#090A0F] text-white'
              : 'bg-white text-[#090A0F] hover:bg-slate-100'
          }`}
          title={
            lang === 'tr'
              ? 'Haritadan bölge seç (kısayol: Alt+Tıkla)'
              : 'Pick constituency from map (shortcut: Alt+Click)'
          }
        >
          <MousePointerClick className="w-3.5 h-3.5" />
          <span>{lang === 'tr' ? 'Bölge Seç' : 'Pick District'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTool(brushTool === 'new_district' ? 'paint' : 'new_district')}
          className={`px-2 py-1 border-[1.5px] border-[#090A0F] font-bold inline-flex items-center gap-1 transition-colors ${
            brushTool === 'new_district'
              ? 'bg-[#090A0F] text-white'
              : 'bg-white text-[#090A0F] hover:bg-slate-100'
          }`}
          title={
            lang === 'tr'
              ? 'Tıklanan ilçeyi yeni bir seçim çevresi olarak ayır'
              : 'Carve the clicked ilçe into a brand-new constituency'
          }
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{lang === 'tr' ? 'Yeni Bölge' : 'New District'}</span>
        </button>

        <span className="hidden xl:inline text-[11px] text-slate-500 px-1">
          {brushTool === 'pick'
            ? lang === 'tr'
              ? 'Seçmek için ilçeye tıklayın'
              : 'Click an ilçe to pick its district'
            : brushTool === 'new_district'
            ? lang === 'tr'
              ? 'Yeni bölge için ilçeye tıklayın'
              : 'Click an ilçe to start a new district'
            : lang === 'tr'
            ? 'İlçelere tıklayarak boyayın · Alt+Tıkla seç'
            : 'Click ilçeler to paint · Alt+Click to pick'}
        </span>

        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 border-[1.5px] border-[#090A0F] bg-[#090A0F] text-white font-bold inline-flex items-center gap-1 hover:bg-slate-800 transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{lang === 'tr' ? 'Bitir' : 'Done'}</span>
        </button>
      </div>
    </div>
  );
};
