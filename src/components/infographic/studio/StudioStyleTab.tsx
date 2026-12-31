import React from 'react';
import { RotateCcw, Trash2, Upload } from 'lucide-react';
import type {
  InfographicDensity,
  InfographicFontPreset,
  InfographicTheme,
  InfographicTitleAlign,
} from '../infographicTypes';
import type { InfographicStudioContext } from './studioTypes';

const THEME_DEFAULT_BG: Record<InfographicTheme, string> = {
  wiki_light: '#FFFFFF',
  kalkulus_dark: '#090A0F',
  editorial_paper: '#FAF7F0',
  broadcast_slate: '#0D1522',
};

export const StudioStyleTab: React.FC<{ ctx: InfographicStudioContext }> = ({ ctx }) => {
  const {
    lang,
    config,
    setConfig,
    handleResetStyle,
    handleUploadCustomLogo,
    logoInputRef,
    logoError,
  } = ctx;

  return (
    <>
        {/* TAB 3: STYLE, TYPOGRAPHY & BRANDING */}
        {(
          <div className="space-y-4">
            {/* Theme Preset Swatch Cards */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-micro font-bold uppercase tracking-wider text-slate-600">
                  {lang === 'tr' ? 'Tema Paleti' : 'Theme Palette'}
                </label>
                <button
                  type="button"
                  onClick={handleResetStyle}
                  className="text-[11px] font-bold text-slate-600 hover:text-[#090A0F] inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{lang === 'tr' ? 'Stili Sıfırla' : 'Reset Style'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['wiki_light', lang === 'tr' ? 'Açık' : 'Light', '#FFFFFF', '#090A0F'],
                    ['kalkulus_dark', lang === 'tr' ? 'Koyu' : 'Dark', '#090A0F', '#F8FAFC'],
                    ['editorial_paper', lang === 'tr' ? 'Gazete' : 'Paper', '#FAF7F0', '#1C1917'],
                    ['broadcast_slate', lang === 'tr' ? 'Yayın' : 'Broadcast', '#0D1522', '#38BDF8'],
                  ] as [InfographicTheme, string, string, string][]
                ).map(([themeId, label, bgHex, accentHex]) => {
                  const active = config.theme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      onClick={() =>
                        setConfig((p) => ({
                          ...p,
                          theme: themeId,
                          customBgColor: undefined,
                        }))
                      }
                      className={`p-2 border-[1.5px] flex items-center gap-2 text-left text-micro font-bold transition-colors ${
                        active
                          ? 'bg-[#090A0F] text-white border-[#090A0F]'
                          : 'bg-white text-[#090A0F] border-[#090A0F]/30 hover:border-[#090A0F]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 border border-slate-400/60 shrink-0 relative overflow-hidden"
                        style={{ backgroundColor: bgHex }}
                      >
                        <span
                          className="absolute bottom-0 right-0 w-2.5 h-2.5"
                          style={{ backgroundColor: accentHex }}
                        />
                      </span>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Background & Accent Colors */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Arka Plan Rengi' : 'Background'}
                </label>
                <div className="flex items-center gap-1.5 border-[1.5px] border-[#090A0F] bg-white px-1.5 py-1">
                  <input
                    type="color"
                    value={config.customBgColor || THEME_DEFAULT_BG[config.theme]}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, customBgColor: e.target.value }))
                    }
                    className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="font-mono text-[10.5px] text-[#090A0F] flex-1 truncate uppercase">
                    {config.customBgColor || THEME_DEFAULT_BG[config.theme]}
                  </span>
                  {config.customBgColor && (
                    <button
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, customBgColor: undefined }))}
                      className="text-slate-400 hover:text-[#090A0F]"
                      title={lang === 'tr' ? 'Varsayılan' : 'Reset'}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Vurgu Çizgisi' : 'Accent Color'}
                </label>
                <div className="flex items-center gap-1.5 border-[1.5px] border-[#090A0F] bg-white px-1.5 py-1">
                  <input
                    type="color"
                    value={config.customAccentColor || '#090A0F'}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, customAccentColor: e.target.value }))
                    }
                    className="w-6 h-5 p-0 border-0 bg-transparent cursor-pointer shrink-0"
                  />
                  <span className="font-mono text-[10.5px] text-[#090A0F] flex-1 truncate uppercase">
                    {config.customAccentColor || (lang === 'tr' ? 'Parti' : 'Auto')}
                  </span>
                  {config.customAccentColor && (
                    <button
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, customAccentColor: undefined }))}
                      className="text-slate-400 hover:text-[#090A0F]"
                      title={lang === 'tr' ? 'Varsayılan' : 'Reset'}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-micro font-medium">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(config.transparentBg)}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, transparentBg: e.target.checked }))
                  }
                  className="accent-[#090A0F] w-3.5 h-3.5"
                />
                <span>{lang === 'tr' ? 'Şeffaf PNG' : 'Transparent PNG'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showTopRibbon !== false}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, showTopRibbon: e.target.checked }))
                  }
                  className="accent-[#090A0F] w-3.5 h-3.5"
                />
                <span>{lang === 'tr' ? 'Üst Renk Şeridi' : 'Top Ribbon'}</span>
              </label>
            </div>

            {/* Typography & Framing */}
            <div className="space-y-3 pt-2 border-t border-[#090A0F]/15">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Yazı Tipi' : 'Font Preset'}
                </label>
                <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                  {(
                    [
                      ['editorial', 'Editorial'],
                      ['serif', 'Serif'],
                      ['condensed', lang === 'tr' ? 'Dar' : 'Condensed'],
                    ] as [InfographicFontPreset, string][]
                  ).map(([fId, label], idx) => (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, fontPreset: fId }))}
                      className={`py-1.5 transition-colors ${
                        idx > 0 ? 'border-l border-[#090A0F]' : ''
                      } ${
                        (config.fontPreset ?? 'editorial') === fId
                          ? 'bg-[#090A0F] text-white'
                          : 'bg-white text-[#090A0F] hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {lang === 'tr' ? 'Başlık Boyutu' : 'Title Size'}
                  </label>
                  <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                    {([0.85, 1, 1.2] as const).map((sc, idx) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, titleScale: sc }))}
                        className={`py-1.5 transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          (config.titleScale ?? 1) === sc
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {sc === 0.85 ? 'S' : sc === 1 ? 'M' : 'L'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {lang === 'tr' ? 'Hizalama' : 'Title Align'}
                  </label>
                  <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                    {(
                      [
                        ['left', lang === 'tr' ? 'Sol' : 'Left'],
                        ['center', lang === 'tr' ? 'Orta' : 'Center'],
                      ] as [InfographicTitleAlign, string][]
                    ).map(([al, lbl], idx) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, titleAlign: al }))}
                        className={`py-1.5 transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          (config.titleAlign ?? 'left') === al
                            ? 'bg-[#090A0F] text-white'
                            : 'bg-white text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'tr' ? 'Kenar Boşluğu' : 'Margin Density'}
                </label>
                <div className="grid grid-cols-3 border-[1.5px] border-[#090A0F] text-[11px] font-bold">
                  {(
                    [
                      ['compact', lang === 'tr' ? 'Sıkı' : 'Compact'],
                      ['normal', 'Normal'],
                      ['spacious', lang === 'tr' ? 'Ferah' : 'Spacious'],
                    ] as [InfographicDensity, string][]
                  ).map(([dId, lbl], idx) => (
                    <button
                      key={dId}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, paddingDensity: dId }))}
                      className={`py-1.5 transition-colors ${
                        idx > 0 ? 'border-l border-[#090A0F]' : ''
                      } ${
                        (config.paddingDensity ?? 'normal') === dId
                          ? 'bg-[#090A0F] text-white'
                          : 'bg-white text-[#090A0F] hover:bg-slate-100'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Branding / Custom Logo */}
            <div className="space-y-2 pt-2 border-t border-[#090A0F]/15">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {lang === 'tr' ? 'Logo & Filigran' : 'Branding & Logo'}
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none text-micro font-medium">
                <input
                  type="checkbox"
                  checked={config.showWatermark}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, showWatermark: e.target.checked }))
                  }
                  className="accent-[#090A0F] w-3.5 h-3.5"
                />
                <span>{lang === 'tr' ? 'Kalkülüs Logosu' : 'Kalkülüs Logo'}</span>
              </label>

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/jpeg,image/webp"
                onChange={handleUploadCustomLogo}
                className="hidden"
              />
              {config.customLogoDataUri ? (
                <div className="flex items-center justify-between gap-2 p-2 border border-[#090A0F]/30 bg-slate-50/70">
                  <img
                    src={config.customLogoDataUri}
                    alt="Custom logo"
                    className="h-6 max-w-[140px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, customLogoDataUri: undefined }))}
                    className="studio-btn px-2 py-1 text-[11px] text-rose-700 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{lang === 'tr' ? 'Kaldır' : 'Remove'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="w-full studio-btn py-1.5 px-2.5 text-micro font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{lang === 'tr' ? 'Özel Logo Yükle (PNG/SVG)' : 'Upload Custom Logo'}</span>
                </button>
              )}
              {logoError && <p className="text-[11px] text-rose-700 font-medium">{logoError}</p>}
            </div>
          </div>
        )}

    </>
  );
};
