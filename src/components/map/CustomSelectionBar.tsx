import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Image as ImageIcon, Plus, Search, Trash2, X } from 'lucide-react';
import type { GeoCollection } from '../../data/geoCache';
import type { CustomSelection } from '../../store/useElectionStore';
import type { Language } from '../../types/election';
import { hasCustomSelection } from '../../utils/customSelection';

function foldTr(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

const REGION_ORDER = [
  'Marmara',
  'Ege',
  'İç Anadolu',
  'Akdeniz',
  'Karadeniz',
  'Doğu Anadolu',
  'Güneydoğu Anadolu',
];

interface CustomSelectionBarProps {
  lang: Language;
  customSelection: CustomSelection;
  provinceResults: Record<string, { id: string; name: string; plateCode?: number; districtIds?: string[] }>;
  districtResults?: Record<string, { id: string; name: string; ilId: string; mpCount?: number }>;
  ilceResults: Record<string, { id: string; name: string; ilId?: string; districtId?: string }>;
  provincesGeo: GeoCollection | null;
  ilceDrilldownEnabled: boolean;
  compact?: boolean;
  onToggleProvince: (ilId: string) => void;
  onToggleDistrict?: (districtId: string, parentIlId?: string) => void;
  onToggleIlce: (ilceId: string, parentIlId?: string) => void;
  onSetSelection: (selection: CustomSelection) => void;
  onClear: () => void;
  onOpenInfographic?: () => void;
  onCreateProvinceFromSelection?: () => void;
  onReassignSelectionToExisting?: () => void;
}

export const CustomSelectionBar: React.FC<CustomSelectionBarProps> = ({
  lang,
  customSelection,
  provinceResults,
  districtResults,
  ilceResults,
  provincesGeo,
  ilceDrilldownEnabled,
  compact = false,
  onToggleProvince,
  onToggleDistrict,
  onToggleIlce,
  onSetSelection,
  onClear,
  onOpenInfographic,
  onCreateProvinceFromSelection,
  onReassignSelectionToExisting,
}) => {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const hasSel = hasCustomSelection(customSelection);
  const provSet = useMemo(() => new Set(customSelection.provinceIds), [customSelection.provinceIds]);
  const distSet = useMemo(() => new Set(customSelection.districtIds || []), [customSelection.districtIds]);
  const ilceSet = useMemo(() => new Set(customSelection.ilceIds), [customSelection.ilceIds]);

  const multiDistrictProvIds = useMemo(() => {
    const counts: Record<string, number> = {};
    if (districtResults) {
      for (const d of Object.values(districtResults)) {
        counts[d.ilId] = (counts[d.ilId] || 0) + 1;
      }
    }
    const set = new Set<string>();
    for (const [ilId, c] of Object.entries(counts)) {
      if (c > 1) set.add(ilId);
    }
    return set;
  }, [districtResults]);

  const regionPresets = useMemo(() => {
    if (!provincesGeo) return [];
    const byRegion: Record<string, string[]> = {};
    for (const f of provincesGeo.features) {
      const r = f.properties.region;
      const id = f.properties.id;
      if (!r || !provinceResults[id]) continue;
      if (!byRegion[r]) byRegion[r] = [];
      byRegion[r].push(id);
    }
    return REGION_ORDER.filter((r) => byRegion[r]?.length).map((r) => ({
      name: r,
      ids: byRegion[r],
    }));
  }, [provincesGeo, provinceResults]);

  const searchMatches = useMemo(() => {
    const q = foldTr(query);
    if (!q) return [];
    const out: {
      kind: 'province' | 'district' | 'ilce';
      id: string;
      label: string;
      sub?: string;
      ilId?: string;
    }[] = [];

    for (const p of Object.values(provinceResults)) {
      const plate = p.plateCode ? String(p.plateCode).padStart(2, '0') : p.id;
      if (foldTr(p.name).includes(q) || plate === q || String(p.plateCode ?? '') === q) {
        out.push({ kind: 'province', id: p.id, label: p.name, sub: plate });
        // Also surface individual electoral regions for split provinces (İstanbul, Ankara, İzmir, Bursa, etc.)
        if (onToggleDistrict && districtResults && multiDistrictProvIds.has(p.id)) {
          for (const d of Object.values(districtResults)) {
            if (d.ilId === p.id) {
              out.push({
                kind: 'district',
                id: d.id,
                label: d.name,
                sub: d.mpCount ? `${d.mpCount} MV` : lang === 'tr' ? 'Bölge' : 'District',
                ilId: d.ilId,
              });
            }
          }
        }
      }
      if (out.length >= 14) break;
    }

    if (onToggleDistrict && districtResults && out.length < 16) {
      const seen = new Set(out.filter((x) => x.kind === 'district').map((x) => x.id));
      for (const d of Object.values(districtResults)) {
        if (!multiDistrictProvIds.has(d.ilId) || seen.has(d.id)) continue;
        if (foldTr(d.name).includes(q)) {
          out.push({
            kind: 'district',
            id: d.id,
            label: d.name,
            sub: d.mpCount ? `${d.mpCount} MV` : lang === 'tr' ? 'Bölge' : 'District',
            ilId: d.ilId,
          });
        }
        if (out.length >= 16) break;
      }
    }

    if (ilceDrilldownEnabled && out.length < 18) {
      for (const i of Object.values(ilceResults)) {
        if (foldTr(i.name).includes(q)) {
          const parentName = i.ilId ? provinceResults[i.ilId]?.name : undefined;
          out.push({
            kind: 'ilce',
            id: i.id,
            label: i.name,
            sub: parentName ? `${parentName} · ilçe` : 'ilçe',
            ilId: i.ilId,
          });
        }
        if (out.length >= 18) break;
      }
    }
    return out;
  }, [query, provinceResults, districtResults, ilceResults, ilceDrilldownEnabled, multiDistrictProvIds, onToggleDistrict, lang]);

  return (
    <div
      className={`${
        compact
          ? 'p-2.5 bg-slate-50 border border-[#090A0F]/30'
          : 'px-3 sm:px-4 py-2 bg-[#F8FAFC] border-b-[1.5px] border-[#090A0F]'
      } flex flex-col gap-2 text-micro`}
    >
      {/* Top row: Search-add input + Actions */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[200px]">
          <div className="relative flex-1 min-w-[160px] max-w-[300px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onBlur={() => setTimeout(() => setDropdownOpen(false), 160)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder={
                lang === 'tr'
                  ? ilceDrilldownEnabled
                    ? 'İl, bölge veya ilçe ekle (ör. İstanbul 1)...'
                    : 'İl veya bölge ekle...'
                  : 'Add province, region or district...'
              }
              className="w-full pl-7 pr-2 py-1 border border-[#090A0F] bg-white text-micro font-medium text-[#090A0F] focus:outline-none"
            />
            {dropdownOpen && searchMatches.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-0.5 bg-white border-[1.5px] border-[#090A0F] shadow-[3px_3px_0px_rgba(9,10,15,0.18)] z-40 max-h-60 overflow-y-auto">
                {searchMatches.map((m) => {
                  const isAdded =
                    m.kind === 'province'
                      ? provSet.has(m.id)
                      : m.kind === 'district'
                      ? distSet.has(m.id) || Boolean(m.ilId && provSet.has(m.ilId))
                      : ilceSet.has(m.id) || Boolean(m.ilId && provSet.has(m.ilId));
                  return (
                    <button
                      key={`${m.kind}-${m.id}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (m.kind === 'province') {
                          onToggleProvince(m.id);
                        } else if (m.kind === 'district' && onToggleDistrict) {
                          onToggleDistrict(m.id, m.ilId);
                        } else {
                          onToggleIlce(m.id, m.ilId);
                        }
                        setQuery('');
                      }}
                      className={`w-full px-2.5 py-1.5 flex items-center justify-between text-left border-b border-slate-100 last:border-b-0 hover:bg-slate-100 ${
                        isAdded ? 'bg-slate-100 font-bold' : ''
                      }`}
                    >
                      <span className="truncate text-[#090A0F]">
                        {m.kind === 'district' && (
                          <span className="mr-1 px-1 py-0.2 bg-slate-200 text-[9px] font-mono uppercase">
                            {lang === 'tr' ? 'Bölge' : 'Dist'}
                          </span>
                        )}
                        {m.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 shrink-0 ml-2">
                        {m.sub}
                        <Plus className="w-3 h-3" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!hasSel && !compact && (
            <span className="text-slate-500 text-[11px]">
              {lang === 'tr'
                ? 'Haritada il/bölge/ilçelere tıklayın (veya Shift+Tıkla) ya da yukarıdan arayıp ekleyin.'
                : 'Click provinces/regions/districts on the map (or Shift+Click), or search above.'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {(customSelection.ilceIds.length > 0 ||
            customSelection.provinceIds.length >= 2 ||
            (customSelection.districtIds?.length ?? 0) >= 1) &&
            onReassignSelectionToExisting && (
              <button
                type="button"
                onClick={onReassignSelectionToExisting}
                className="px-2.5 py-1 bg-white text-[#090A0F] border-[1.5px] border-[#090A0F] font-bold flex items-center gap-1.5 hover:bg-slate-100 transition-colors"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>{lang === 'tr' ? 'Mevcut İle Ekle' : 'Move to Prov'}</span>
              </button>
            )}
          {(customSelection.ilceIds.length > 0 ||
            customSelection.provinceIds.length >= 2 ||
            (customSelection.districtIds?.length ?? 0) >= 1) &&
            onCreateProvinceFromSelection && (
              <button
                type="button"
                onClick={onCreateProvinceFromSelection}
                className="px-2.5 py-1 bg-white text-[#090A0F] border-[1.5px] border-[#090A0F] font-bold flex items-center gap-1.5 hover:bg-[#090A0F] hover:text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {customSelection.provinceIds.length >= 2 && customSelection.ilceIds.length === 0
                    ? lang === 'tr'
                      ? 'İlleri Birleştir'
                      : 'Merge Provinces'
                    : lang === 'tr'
                    ? 'İl Oluştur / Birleştir'
                    : 'Create / Merge'}
                </span>
              </button>
            )}
          {hasSel && onOpenInfographic && (
            <button
              type="button"
              onClick={onOpenInfographic}
              className="px-2.5 py-1 bg-[#090A0F] text-white border border-[#090A0F] font-bold flex items-center gap-1.5 hover:bg-slate-800 transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'İnfografik Oluştur' : 'Create Infographic'}</span>
            </button>
          )}
          {hasSel && (
            <button
              type="button"
              onClick={onClear}
              className="px-2 py-1 bg-white text-rose-700 border border-[#090A0F] font-bold flex items-center gap-1 hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="w-3 h-3" />
              <span>{lang === 'tr' ? 'Temizle' : 'Clear'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Selected chips */}
      {hasSel && (
        <div className="flex flex-wrap items-center gap-1.5">
          {customSelection.provinceIds.map((ilId) => {
            const p = provinceResults[ilId];
            return (
              <button
                key={`sel-p-${ilId}`}
                type="button"
                onClick={() => onToggleProvince(ilId)}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#090A0F] text-white font-bold border border-[#090A0F] hover:bg-slate-800 transition-colors"
                title={lang === 'tr' ? 'Seçimden çıkar' : 'Remove from selection'}
              >
                <span className="font-mono text-[10px] opacity-75">
                  {p?.plateCode ? String(p.plateCode).padStart(2, '0') : ilId}
                </span>
                <span>{p?.name || ilId}</span>
                <X className="w-3 h-3 opacity-80" />
              </button>
            );
          })}
          {(customSelection.districtIds || []).map((dId) => {
            const d = districtResults?.[dId];
            return (
              <button
                key={`sel-d-${dId}`}
                type="button"
                onClick={() => onToggleDistrict?.(dId, d?.ilId)}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-800 text-white font-bold border border-[#090A0F] hover:bg-slate-700 transition-colors"
                title={lang === 'tr' ? 'Seçim çevre seçiminden çıkar' : 'Remove electoral region'}
              >
                <span className="font-mono text-[9px] uppercase opacity-75">
                  {lang === 'tr' ? 'BÖLGE' : 'REG'}
                </span>
                <span>{d?.name || dId}</span>
                <X className="w-3 h-3 opacity-80" />
              </button>
            );
          })}
          {customSelection.ilceIds.map((ilceId) => {
            const i = ilceResults[ilceId];
            const parentName = i?.ilId ? provinceResults[i.ilId]?.name : undefined;
            return (
              <button
                key={`sel-i-${ilceId}`}
                type="button"
                onClick={() => onToggleIlce(ilceId, i?.ilId)}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white text-[#090A0F] font-bold border border-[#090A0F] hover:bg-slate-100 transition-colors"
                title={lang === 'tr' ? 'Seçimden çıkar' : 'Remove from selection'}
              >
                <span>{i?.name || ilceId}</span>
                {parentName && <span className="text-[10px] font-normal text-slate-500">({parentName})</span>}
                <X className="w-3 h-3" />
              </button>
            );
          })}
        </div>
      )}

      {/* Region preset pills */}
      {!compact && regionPresets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-mono uppercase text-slate-500 mr-1">
            {lang === 'tr' ? 'Bölgeler:' : 'Regions:'}
          </span>
          {regionPresets.map((reg) => {
            const allSelected =
              reg.ids.length > 0 && reg.ids.every((id) => provSet.has(id));
            return (
              <button
                key={reg.name}
                type="button"
                onClick={() =>
                  onSetSelection({
                    provinceIds: allSelected ? [] : reg.ids,
                    districtIds: [],
                    ilceIds: [],
                  })
                }
                className={`px-1.5 py-0.5 border text-[10px] font-semibold transition-colors ${
                  allSelected
                    ? 'bg-[#090A0F] text-white border-[#090A0F]'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#090A0F] hover:text-[#090A0F]'
                }`}
              >
                {reg.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
