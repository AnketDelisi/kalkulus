import React from 'react';
import type { ArchiveElectionId } from '../../../types/election';
import { COMPARISON_ARCHIVE_OPTIONS, getComparisonOptionLabel } from '../comparisonInfographicData';
import type {
  InfographicAspect,
  InfographicConfig,
  InfographicGrouping,
  InfographicParliamentStyle,
  InfographicPresRoundMode,
  InfographicTemplate,
} from '../infographicTypes';
import type { InfographicStudioContext } from './studioTypes';

export const StudioLayoutTab: React.FC<{ ctx: InfographicStudioContext }> = ({ ctx }) => {
  const {
    lang,
    electionMode,
    config,
    setConfig,
    presCanHaveRunoff,
    isPresReferendum,
    isPresR2Archive,
    effectiveComparisonId,
    comparisonLoading,
    handleSelectTemplate,
    handleSelectPresRoundMode,
  } = ctx;

  return (
    <>
        {/* TAB 1: LAYOUT & DATA */}
        {(
          <div className="space-y-4">
            {/* Template Picker */}
            <div>
              <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {lang === 'tr' ? 'Şablon Düzeni' : 'Template Layout'}
              </label>
              <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-micro font-bold">
                {(
                  [
                    ['wiki_sheet', lang === 'tr' ? 'Tam Sayfa' : 'Full Sheet'],
                    ['top_cards', lang === 'tr' ? 'Üst Kartlar' : 'Top Cards'],
                    ['dual_summary', lang === 'tr' ? 'İkili Özet' : 'Dual Summary'],
                    ['province_spotlight', lang === 'tr' ? 'İl Sonucu' : 'Province'],
                    ['comparison', lang === 'tr' ? 'Karşılaştırma (Geçmiş Seçim)' : 'Comparison (Past Election)'],
                  ] as [InfographicTemplate, string][]
                ).map(([tId, label], idx) => (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => handleSelectTemplate(tId)}
                    className={`py-2 px-1.5 text-center transition-colors ${
                      idx === 4 ? 'col-span-2 border-t border-[#090A0F]' : ''
                    } ${idx < 4 && idx % 2 === 1 ? 'border-l border-[#090A0F]' : ''} ${
                      idx >= 2 && idx < 4 ? 'border-t border-[#090A0F]' : ''
                    } ${
                      config.template === tId
                        ? 'bg-[#090A0F] text-white'
                        : 'bg-white text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Past Election Picker for Comparison Template */}
            {config.template === 'comparison' && (
              <div className="border-[1.5px] border-[#090A0F] bg-slate-50/70 p-2.5 space-y-1.5">
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-700">
                  {lang === 'tr' ? 'Karşılaştırılacak Geçmiş Seçim' : 'Compare With Past Election'}
                </label>
                <select
                  value={effectiveComparisonId}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      comparisonArchiveId: e.target.value as ArchiveElectionId,
                    }))
                  }
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium bg-white"
                >
                  {COMPARISON_ARCHIVE_OPTIONS.map((id) => (
                    <option key={id} value={id}>
                      {getComparisonOptionLabel(id, lang)}
                    </option>
                  ))}
                </select>
                {comparisonLoading && (
                  <p className="text-[11px] font-mono text-slate-500">
                    {lang === 'tr' ? 'Seçim arşivi yükleniyor...' : 'Loading election archive...'}
                  </p>
                )}
              </div>
            )}

            {/* Presidential Round Switcher */}
            {electionMode === 'presidential' && !isPresReferendum && (
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Cumhurbaşkanlığı Turu' : 'Presidential Round'}
                </label>
                <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-micro font-bold">
                  {(
                    [
                      ['round1', lang === 'tr' ? '1. Tur' : 'Round 1', isPresR2Archive],
                      ['round2', lang === 'tr' ? '2. Tur' : 'Round 2', !presCanHaveRunoff],
                      ['combined', lang === 'tr' ? '1. + 2. Tur' : 'R1 + R2', !presCanHaveRunoff],
                    ] as [InfographicPresRoundMode, string, boolean][]
                  ).map(([rId, label, disabled], idx) => {
                    const active = isPresR2Archive
                      ? rId === 'round2'
                      : (config.presRoundMode ?? 'round1') === rId;
                    return (
                      <button
                        key={rId}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectPresRoundMode(rId)}
                        className={`py-1.5 px-1.5 text-center transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          active
                            ? 'bg-[#090A0F] text-white'
                            : disabled
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                {!presCanHaveRunoff && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    {isPresR2Archive
                      ? lang === 'tr'
                        ? 'Bu arşiv yalnızca 2. tur sonucunu içerir.'
                        : 'This archive contains Round 2 only.'
                      : lang === 'tr'
                      ? '1. turda %50+1 geçildiği için 2. tur devre dışı.'
                      : 'Decided in Round 1 (50%+1 reached).'}
                  </p>
                )}
              </div>
            )}

            {/* Aspect Ratio */}
            <div>
              <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                {lang === 'tr' ? 'En-Boy Oranı' : 'Aspect Ratio'}
              </label>
              <select
                value={config.aspect}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, aspect: e.target.value as InfographicAspect }))
                }
                className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
              >
                <option value="16:10">16:10 (1600×1000)</option>
                <option value="16:9">16:9 (1600×900 · X/Web)</option>
                <option value="4:5">4:5 (1200×1500 · Portre)</option>
                <option value="1:1">1:1 (1200×1200 · Kare)</option>
                <option value="9:16">9:16 (1080×1920 · Reels/Story)</option>
              </select>
            </div>

            {/* Grouping & Parliament Summary Visual */}
            {electionMode === 'parliamentary' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    {lang === 'tr' ? 'Gruplama' : 'Grouping'}
                  </label>
                  <select
                    value={config.grouping}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, grouping: e.target.value as InfographicGrouping }))
                    }
                    className="w-full studio-input border-[#090A0F] px-2 py-1.5 text-body font-medium"
                  >
                    <option value="party">{lang === 'tr' ? 'Parti Bazlı' : 'By Party'}</option>
                    <option value="alliance">{lang === 'tr' ? 'İttifak Blokları' : 'By Alliance'}</option>
                  </select>
                </div>

                {config.template !== 'province_spotlight' &&
                  config.template !== 'top_cards' &&
                  config.template !== 'dual_summary' &&
                  config.template !== 'comparison' && (
                  <div>
                    <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      {lang === 'tr' ? 'Meclis Görünümü' : 'Parliament Style'}
                    </label>
                    <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                      {(
                        [
                          ['hemicycle', lang === 'tr' ? 'Yarım' : 'Arc'],
                          ['bar', lang === 'tr' ? 'Bar' : 'Bar'],
                        ] as [InfographicParliamentStyle, string][]
                      ).map(([st, lbl], idx) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setConfig((p) => ({ ...p, parliamentSummaryStyle: st }))}
                          className={`py-1.5 transition-colors ${
                            idx > 0 ? 'border-l border-[#090A0F]' : ''
                          } ${
                            (config.parliamentSummaryStyle ?? 'hemicycle') === st
                              ? 'bg-[#090A0F] text-white'
                              : 'bg-white text-[#090A0F] hover:bg-slate-100'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Row / Card Cap & Decimal Precision */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Parti / Satır Limiti' : 'Row / Card Cap'}
                </label>
                <select
                  value={config.maxRows ?? 0}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    setConfig((p) => ({ ...p, maxRows: n > 0 ? n : undefined }));
                  }}
                  className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-medium"
                >
                  <option value={0}>{lang === 'tr' ? 'Otomatik' : 'Auto'}</option>
                  <option value={4}>Top 4</option>
                  <option value={6}>Top 6</option>
                  <option value={8}>Top 8</option>
                  <option value={10}>Top 10</option>
                  <option value={12}>Top 12</option>
                </select>
              </div>

              <div>
                <label className="block text-micro font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {lang === 'tr' ? 'Ondalık Basamak' : 'Decimals'}
                </label>
                <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-micro font-mono font-bold">
                  {([1, 2] as const).map((dec, idx) => {
                    const current =
                      config.decimalPlaces ?? (electionMode === 'presidential' ? 2 : 1);
                    return (
                      <button
                        key={dec}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, decimalPlaces: dec }))}
                        className={`py-1.5 transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          current === dec
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {dec === 1 ? '0.0%' : '0.00%'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Cutoff Filter */}
            <div>
              <div className="flex items-center justify-between text-micro font-bold uppercase tracking-wider text-slate-600 mb-1">
                <span>{lang === 'tr' ? 'Alt Sınır (Diğer)' : 'Cutoff Filter'}</span>
                <span className="font-mono text-[#090A0F]">
                  %{config.minVoteCutoffPct.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={3}
                step={0.5}
                value={config.minVoteCutoffPct}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, minVoteCutoffPct: parseFloat(e.target.value) }))
                }
                className="studio-slider w-full"
              />
            </div>

            {/* Visible Modules & Table Columns */}
            <div className="space-y-2 pt-2 border-t border-[#090A0F]/15">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {lang === 'tr' ? 'Modüller & Sütunlar' : 'Modules & Columns'}
              </div>
              <div className="grid grid-cols-2 gap-2 text-micro font-medium">
                {(
                  [
                    ['showMap', lang === 'tr' ? 'Harita Modülü' : 'Show Map', Boolean(config.showMap)],
                    [
                      'showVisualSummary',
                      electionMode === 'presidential'
                        ? lang === 'tr'
                          ? 'Kazanan & %50+1 Barı'
                          : 'Winner & 50%+1 Bar'
                        : lang === 'tr'
                        ? 'Meclis / Özet Bar'
                        : 'Hemicycle / Bar',
                      Boolean(config.showVisualSummary),
                    ],
                    [
                      'showTable',
                      electionMode === 'presidential'
                        ? lang === 'tr'
                          ? 'Aday Tablosu'
                          : 'Candidate Table'
                        : lang === 'tr'
                        ? 'Sonuç Tablosu'
                        : 'Results Table',
                      Boolean(config.showTable),
                    ],
                    [
                      'showPctColumn',
                      lang === 'tr' ? 'Oy % Sütunu' : 'Vote % Column',
                      config.showPctColumn !== false,
                    ],
                    [
                      'showVotesColumn',
                      lang === 'tr' ? 'Oy Sayısı Sütunu' : 'Votes Column',
                      config.showVotesColumn ??
                        (electionMode === 'presidential' &&
                          config.template !== 'province_spotlight'),
                    ],
                    [
                      'showPrimaryStatColumn',
                      electionMode === 'parliamentary'
                        ? lang === 'tr'
                          ? 'MV Sütunu'
                          : 'Seats Column'
                        : lang === 'tr'
                        ? 'İl / İlçe Sütunu'
                        : 'Prov / Dist Col',
                      config.showPrimaryStatColumn !== false,
                    ],
                    [
                      'showDeltaColumn',
                      lang === 'tr' ? '± Fark Sütunu' : '± Delta Column',
                      Boolean(config.showDeltaColumn),
                    ],
                    [
                      'showSeatBars',
                      lang === 'tr' ? 'Tablo Çubukları' : 'Inline Bars',
                      Boolean(config.showSeatBars),
                    ],
                    [
                      'showPartyLogos',
                      electionMode === 'presidential'
                        ? lang === 'tr'
                          ? 'Aday / Parti Logoları'
                          : 'Candidate Logos'
                        : lang === 'tr'
                        ? 'Parti Logoları'
                        : 'Party Logos',
                      Boolean(config.showPartyLogos),
                    ],
                  ] as [keyof InfographicConfig, string, boolean][]
                ).map(([key, label, checked]) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer select-none py-0.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setConfig((p) => ({ ...p, [key]: e.target.checked }))}
                      className="accent-[#090A0F] w-3.5 h-3.5"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

    </>
  );
};
