import React from 'react';
import { CustomSelectionBar } from '../../map/CustomSelectionBar';
import type {
  InfographicMapColor,
  InfographicMapLayer,
} from '../infographicTypes';
import type { InfographicStudioContext } from './studioTypes';

export const StudioMapTab: React.FC<{ ctx: InfographicStudioContext }> = ({ ctx }) => {
  const {
    lang,
    electionMode,
    config,
    setConfig,
    presRoundView,
    presCanHaveRunoff,
    resolveTexts,
    setCustomTextsEdited,
    customSelection,
    hasCustomSel,
    customSelectionLabel,
    activeProvinceResults,
    activeIlceResults,
    projection,
    toggleCustomSelectionProvince,
    toggleCustomSelectionDistrict,
    toggleCustomSelectionIlce,
    setCustomSelection,
    clearCustomSelection,
    provCount,
    distCount,
    ilceCount,
    ilceDrilldownEnabled,
    abroadUiEnabled,
    provinceList,
    activeProvincesGeo,
  } = ctx;

  return (
    <>
        {/* TAB 2: MAP & REGION */}
        {(
          <div className="space-y-4">
            {/* Custom Region Selection (İl / İlçe) */}
            <div className="space-y-2.5 border border-[#090A0F]/25 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-micro font-bold uppercase tracking-wider text-[#090A0F]">
                  {lang === 'tr' ? 'Bölge Seçimi (İl / İlçe)' : 'Region Selection'}
                </span>
                {hasCustomSel && (
                  <span className="text-[10px] font-mono font-bold text-slate-600 truncate max-w-[140px]">
                    {customSelectionLabel}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 border border-[#090A0F] bg-white text-micro font-bold">
                <button
                  type="button"
                  onClick={() => {
                    const texts = resolveTexts(
                      presCanHaveRunoff ? config.presRoundMode ?? presRoundView : 'round1',
                      false
                    );
                    setCustomTextsEdited(false);
                    setConfig((prev) => ({
                      ...prev,
                      selectionScope: 'all',
                      title: texts.title,
                      subtitle: texts.subtitle,
                    }));
                  }}
                  className={`py-1.5 px-2 transition-colors ${
                    config.selectionScope !== 'custom'
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? 'Tüm Türkiye' : 'All Turkey'}
                </button>
                <button
                  type="button"
                  disabled={!hasCustomSel}
                  onClick={() => {
                    const texts = resolveTexts(
                      presCanHaveRunoff ? config.presRoundMode ?? presRoundView : 'round1',
                      true
                    );
                    setCustomTextsEdited(false);
                    setConfig((prev) => ({
                      ...prev,
                      selectionScope: 'custom',
                      selectionMapFraming: prev.selectionMapFraming ?? 'crop',
                      title: texts.title,
                      subtitle: texts.subtitle,
                    }));
                  }}
                  className={`py-1.5 px-2 border-l border-[#090A0F] transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    config.selectionScope === 'custom' && hasCustomSel
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? 'Özel Seçim' : 'Custom Set'}
                </button>
              </div>

              {config.selectionScope === 'custom' && hasCustomSel && (
                <div className="grid grid-cols-2 border border-[#090A0F] bg-white text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, selectionMapFraming: 'crop' }))}
                    className={`py-1 px-2 transition-colors ${
                      (config.selectionMapFraming ?? 'crop') === 'crop'
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'tr' ? 'Seçimi Kırp' : 'Crop to Set'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, selectionMapFraming: 'highlight' }))
                    }
                    className={`py-1 px-2 border-l border-[#090A0F] transition-colors ${
                      config.selectionMapFraming === 'highlight'
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'tr' ? 'TR’de Vurgula' : 'Highlight on TR'}
                  </button>
                </div>
              )}

              <CustomSelectionBar
                lang={lang}
                customSelection={customSelection}
                provinceResults={activeProvinceResults}
                districtResults={projection.districtResults}
                ilceResults={activeIlceResults}
                provincesGeo={activeProvincesGeo}
                ilceDrilldownEnabled={ilceDrilldownEnabled}
                compact
                onToggleProvince={toggleCustomSelectionProvince}
                onToggleDistrict={toggleCustomSelectionDistrict}
                onToggleIlce={toggleCustomSelectionIlce}
                onSetSelection={setCustomSelection}
                onClear={clearCustomSelection}
              />
            </div>

            {/* Map Layer / Spotlight Province */}
            {config.template === 'dual_summary' ? (
              <div className="border border-[#090A0F]/20 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600 leading-snug">
                {lang === 'tr'
                  ? 'İkili Özet şablonu otomatik olarak İl / Seçim Çevresi (MV daireli) ve İlçe haritalarını yan yana gösterir.'
                  : 'Dual Summary automatically pairs the Province / District (with MP circles) and Sub-district maps side by side.'}
              </div>
            ) : config.template === 'province_spotlight' ? (
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'İl Seçimi (İl Sonucu & İlçe Haritası)' : 'Select Province'}
                </label>
                <select
                  value={config.spotlightProvinceId}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, spotlightProvinceId: e.target.value }))
                  }
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
                >
                  {provinceList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} · {p.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Harita Katmanı' : 'Map Layer'}
                </label>
                <select
                  value={config.mapLayer}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      mapLayer: e.target.value as InfographicMapLayer,
                    }))
                  }
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
                >
                  {electionMode === 'parliamentary' && (
                    <option value="87_district">
                      {lang === 'tr' ? `${distCount} Seçim Çevresi` : `${distCount} Districts`}
                    </option>
                  )}
                  <option value="81_il">
                    {lang === 'tr' ? `${provCount} İl` : `${provCount} Provinces`}
                  </option>
                  {ilceDrilldownEnabled && (
                    <>
                      <option value="973_ilce">
                        {lang === 'tr' ? `${ilceCount} İlçe` : `${ilceCount} Sub-districts`}
                      </option>
                      <option value="dual_il_ilce">
                        {lang === 'tr'
                          ? `İl + ${ilceCount} İlçe (İkili)`
                          : `Province + ${ilceCount} Sub (Dual)`}
                      </option>
                    </>
                  )}
                  {electionMode !== 'local' && abroadUiEnabled && (
                    <option value="abroad_world">
                      {lang === 'tr' ? 'Yurt Dışı (Dünya)' : 'Abroad (World)'}
                    </option>
                  )}
                </select>
              </div>
            )}

            {/* Map Color Mode */}
            <div>
              <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {lang === 'tr' ? 'Renklendirme' : 'Map Coloring'}
              </label>
              <select
                value={config.mapColorMode}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, mapColorMode: e.target.value as InfographicMapColor }))
                }
                className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
              >
                <option value="leader">
                  {lang === 'tr' ? 'Kazanan Parti/Aday' : 'Leading Winner'}
                </option>
                {electionMode === 'parliamentary' && (
                  <option value="alliance">
                    {lang === 'tr' ? 'İttifak Bloğu' : 'Alliance Bloc'}
                  </option>
                )}
                {(electionMode === 'local' ||
                  (electionMode === 'presidential' &&
                    presCanHaveRunoff &&
                    (config.presRoundMode ?? 'round1') !== 'round1')) && (
                  <option value="flips">
                    {lang === 'tr' ? 'El Değiştirenler' : 'Flipped Only'}
                  </option>
                )}
                <option value="margin">
                  {lang === 'tr' ? 'Fark Şiddeti' : 'Victory Margin'}
                </option>
              </select>
            </div>

            {electionMode === 'parliamentary' && (
              <label className="flex items-center gap-2 cursor-pointer select-none text-micro font-medium pt-1 border-t border-[#090A0F]/15">
                <input
                  type="checkbox"
                  checked={config.showSeatCircles}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, showSeatCircles: e.target.checked }))
                  }
                  className="accent-[#090A0F] w-3.5 h-3.5"
                />
                <span>{lang === 'tr' ? 'Haritada MV Daireleri' : 'Seat Circles on Map'}</span>
              </label>
            )}
          </div>
        )}

    </>
  );
};
