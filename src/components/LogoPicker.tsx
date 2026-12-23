import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Code2, ImagePlus, Search, Shapes, Upload, X } from 'lucide-react';
import { LOGO_CATALOG, LogoCatalogCategory } from '../data/logoCatalog';
import { Language } from '../types/election';
import { getContrastTextColor } from '../utils/color';
import {
  detectLikelyMulticolorSvg,
  encodeSvgToDataUri,
  isSvgDataUrl,
  readAndSanitizeLogoFile,
  sanitizeSvgText,
} from '../utils/svgLogoUtils';
import { PartyLogo } from './PartyLogo';

interface LogoPickerProps {
  logoUrl?: string;
  logoPreserveColors?: boolean;
  color: string;
  lang: Language;
  defaultCategory?: LogoCatalogCategory | 'all';
  onChange: (next: { logoUrl?: string; logoPreserveColors?: boolean }) => void;
  compact?: boolean;
  clearLabel?: string;
}

const POPOVER_W = 340;
const POPOVER_EST_H = 440;

export const LogoPicker: React.FC<LogoPickerProps> = ({
  logoUrl,
  logoPreserveColors = false,
  color,
  lang,
  defaultCategory = 'all',
  onChange,
  compact = false,
  clearLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<LogoCatalogCategory | 'all'>(defaultCategory);
  const [showPasteSvg, setShowPasteSvg] = useState(false);
  const [svgPasteDraft, setSvgPasteDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = Math.min(POPOVER_W, window.innerWidth - 16);
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= POPOVER_EST_H || spaceBelow >= rect.top
        ? Math.max(8, Math.min(window.innerHeight - POPOVER_EST_H - 8, rect.bottom + 6))
        : Math.max(8, rect.top - POPOVER_EST_H - 6);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - w - 8));
    setPos({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const onDocPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        (popoverRef.current?.contains(target) || triggerRef.current?.contains(target))
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setOpen(false);
      }
    };
    const onResize = () => updatePosition();

    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, updatePosition]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return LOGO_CATALOG.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.shortLabel.toLocaleLowerCase('tr-TR').includes(q) ||
        entry.nameTr.toLocaleLowerCase('tr-TR').includes(q) ||
        entry.nameEn.toLowerCase().includes(q) ||
        entry.keywords.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [search, category]);

  const handleFile = async (file: File) => {
    try {
      const res = await readAndSanitizeLogoFile(file, lang);
      setErrorMsg('');
      onChange({
        logoUrl: res.dataUri,
        logoPreserveColors: res.isSvg ? res.isLikelyMulticolor : true,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed');
    }
  };

  const handleApplySvgPaste = () => {
    const clean = sanitizeSvgText(svgPasteDraft);
    if (!clean) {
      setErrorMsg(
        lang === 'tr'
          ? 'Geçersiz SVG kodu. `<svg>...</svg>` biçiminde geçerli bir vektör yapıştırın.'
          : 'Invalid SVG markup. Paste a valid `<svg>...</svg>` snippet.'
      );
      return;
    }
    setErrorMsg('');
    onChange({
      logoUrl: encodeSvgToDataUri(clean),
      logoPreserveColors: detectLikelyMulticolorSvg(clean),
    });
    setShowPasteSvg(false);
    setSvgPasteDraft('');
  };

  const isCustomSvg = isSvgDataUrl(logoUrl);
  const contrastTileInk = getContrastTextColor(color);

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      {logoUrl && !compact && (
        <PartyLogo
          logoUrl={logoUrl}
          color={color}
          preserveColors={logoPreserveColors}
          alt="Logo"
          className="w-6 h-6"
        />
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 border border-[#090A0F] bg-white hover:bg-[#090A0F] hover:text-white transition-colors font-semibold cursor-pointer ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-micro'
        }`}
      >
        {logoUrl && compact ? (
          <PartyLogo
            logoUrl={logoUrl}
            color={color}
            preserveColors={logoPreserveColors}
            alt="Logo"
            className="w-3.5 h-3.5"
          />
        ) : (
          <ImagePlus className="w-3.5 h-3.5" />
        )}
        <span>{lang === 'tr' ? 'Logo Seç / Yükle' : 'Pick / Upload Logo'}</span>
      </button>

      {logoUrl && (
        <button
          type="button"
          onClick={() => onChange({ logoUrl: undefined, logoPreserveColors: undefined })}
          className={`inline-flex items-center gap-1 border border-slate-300 bg-white text-slate-600 hover:text-rose-700 hover:border-rose-600 ${
            compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-micro'
          }`}
          title={clearLabel || (lang === 'tr' ? 'Logoyu kaldır' : 'Clear logo')}
        >
          <X className="w-3 h-3" />
          {!compact && <span>{clearLabel || (lang === 'tr' ? 'Kaldır' : 'Clear')}</span>}
        </button>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              top: pos.top,
              left: pos.left,
              width: Math.min(POPOVER_W, window.innerWidth - 16),
            }}
            className="fixed z-[9999] max-h-[calc(100vh-16px)] overflow-y-auto bg-white border-[1.5px] border-[#090A0F] shadow-[4px_4px_0px_rgba(9,10,15,0.22)] p-3 space-y-2.5 text-micro"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
              <div className="flex items-center gap-1.5 font-bold text-[#090A0F]">
                <Shapes className="w-3.5 h-3.5" />
                <span>{lang === 'tr' ? 'Logo Galerisi & SVG Yükle' : 'SVG Gallery & Upload'}</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-0.5 text-slate-500 hover:text-[#090A0F]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Drag-and-drop / File Upload + Paste SVG Bar */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFile(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleFile(file);
              }}
              className={`border border-dashed p-2 space-y-1.5 transition-colors ${
                isDraggingFile
                  ? 'border-[#090A0F] bg-slate-100'
                  : 'border-[#090A0F]/40 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <label className="inline-flex items-center gap-1 px-2 py-1 border border-[#090A0F] bg-white hover:bg-[#090A0F] hover:text-white cursor-pointer font-semibold transition-colors">
                  <Upload className="w-3 h-3" />
                  <span>{lang === 'tr' ? 'SVG / PNG Yükle' : 'Upload SVG / PNG'}</span>
                  <input
                    type="file"
                    accept=".svg,image/svg+xml,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleFile(file);
                      e.target.value = '';
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowPasteSvg((s) => !s)}
                  className={`inline-flex items-center gap-1 px-2 py-1 border font-semibold transition-colors ${
                    showPasteSvg
                      ? 'bg-[#090A0F] text-white border-[#090A0F]'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-[#090A0F]'
                  }`}
                >
                  <Code2 className="w-3 h-3" />
                  <span>{lang === 'tr' ? 'SVG Kodu Yapıştır' : 'Paste SVG'}</span>
                </button>
              </div>

              <div className="text-[10px] text-slate-500">
                {lang === 'tr'
                  ? 'Sürükle-bırak (.svg, .png, .webp · maks. 250 KB)'
                  : 'Drag & drop (.svg, .png, .webp · max 250 KB)'}
              </div>

              {showPasteSvg && (
                <div className="space-y-1.5 pt-1">
                  <textarea
                    rows={3}
                    value={svgPasteDraft}
                    onChange={(e) => setSvgPasteDraft(e.target.value)}
                    placeholder="<svg viewBox='0 0 100 100'>...</svg>"
                    className="w-full studio-input px-2 py-1 text-[11px] font-mono bg-white"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPasteSvg(false);
                        setSvgPasteDraft('');
                      }}
                      className="px-2 py-0.5 border border-slate-300 bg-white text-[11px]"
                    >
                      {lang === 'tr' ? 'İptal' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplySvgPaste}
                      className="px-2.5 py-0.5 bg-[#090A0F] text-white text-[11px] font-bold"
                    >
                      {lang === 'tr' ? 'SVG Uygula' : 'Apply SVG'}
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && <div className="text-[11px] font-bold text-rose-700">{errorMsg}</div>}
            </div>

            {/* Uploaded SVG Auto-tint / Keep Original Colors Toggle + Dual Preview */}
            {isCustomSvg && (
              <div className="border border-[#090A0F]/25 bg-white p-2 space-y-1.5">
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[#090A0F]">
                  <input
                    type="checkbox"
                    checked={Boolean(logoPreserveColors)}
                    onChange={(e) =>
                      onChange({
                        logoUrl,
                        logoPreserveColors: e.target.checked,
                      })
                    }
                    className="accent-[#090A0F] w-3.5 h-3.5"
                  />
                  <span>
                    {lang === 'tr'
                      ? 'Çok renkli SVG: Orijinal renkleri koru'
                      : 'Keep original SVG colors'}
                  </span>
                </label>

                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <div className="flex items-center gap-1.5 px-2 py-1 border border-slate-300 bg-white">
                    <PartyLogo
                      logoUrl={logoUrl}
                      color={color}
                      preserveColors={logoPreserveColors}
                      alt="White preview"
                      className="w-4 h-4"
                    />
                    <span className="text-slate-600">
                      {lang === 'tr' ? 'Tablo / Açık zemin' : 'Table / Light'}
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1.5 px-2 py-1 border border-[#090A0F]"
                    style={{ backgroundColor: color, color: contrastTileInk }}
                  >
                    <PartyLogo
                      logoUrl={logoUrl}
                      color="#FFFFFF"
                      preserveColors={logoPreserveColors}
                      alt="Tile preview"
                      className="w-4 h-4"
                    />
                    <span className="font-semibold">
                      {lang === 'tr' ? 'Üst Kart' : 'Card Tile'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Search & Category Filter */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'tr' ? 'Verideki 55 logodan ara...' : 'Search 55 built-in SVGs...'}
                  className="w-full studio-input pl-7 pr-2 py-1 text-micro bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', lang === 'tr' ? 'Tümü' : 'All'],
                    ['current', lang === 'tr' ? 'Güncel' : 'Current'],
                    ['historical', lang === 'tr' ? 'Tarihsel' : 'Historical'],
                    ['kktc', 'KKTC'],
                    ['other', lang === 'tr' ? 'Diğer' : 'Other'],
                  ] as [LogoCatalogCategory | 'all', string][]
                ).map(([catId, catLabel]) => (
                  <button
                    key={catId}
                    type="button"
                    onClick={() => setCategory(catId)}
                    className={`px-2 py-0.5 text-[10px] font-bold border transition-colors ${
                      category === catId
                        ? 'bg-[#090A0F] text-white border-[#090A0F]'
                        : 'bg-white text-slate-600 border-slate-300 hover:border-[#090A0F]'
                    }`}
                  >
                    {catLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* 5-column Visual SVG Grid */}
            <div className="grid grid-cols-5 gap-1.5 max-h-[205px] overflow-y-auto pr-0.5">
              {filteredCatalog.map((entry) => {
                const isSelected = logoUrl === entry.logoUrl;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      onChange({ logoUrl: entry.logoUrl, logoPreserveColors: false });
                      setOpen(false);
                    }}
                    title={lang === 'tr' ? entry.nameTr : entry.nameEn}
                    className={`flex flex-col items-center justify-center gap-1 p-1.5 border transition-colors ${
                      isSelected
                        ? 'border-[#090A0F] bg-slate-100 ring-1 ring-[#090A0F]'
                        : 'border-slate-200 bg-white hover:border-[#090A0F] hover:bg-slate-50'
                    }`}
                  >
                    <PartyLogo
                      logoUrl={entry.logoUrl}
                      color={color}
                      alt={entry.shortLabel}
                      className="w-5 h-5"
                    />
                    <span className="text-[9px] font-mono font-bold text-[#090A0F] truncate w-full text-center">
                      {entry.shortLabel}
                    </span>
                  </button>
                );
              })}
              {filteredCatalog.length === 0 && (
                <div className="col-span-5 py-6 text-center text-slate-500 text-micro">
                  {lang === 'tr' ? 'Eşleşen logo bulunamadı' : 'No matching SVGs'}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
