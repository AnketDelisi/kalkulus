import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Pipette, RotateCcw } from 'lucide-react';
import { Language } from '../types/election';
import {
  CURATED_POLITICAL_SWATCHES,
  findSimilarColorEntry,
  getContrastRatio,
  getContrastTextColor,
  hexToHsv,
  hsvToHex,
  normalizeHex,
} from '../utils/color';
import { PartyLogo } from './PartyLogo';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  lang: Language;
  size?: 'xs' | 'sm' | 'md';
  label?: string;
  logoUrl?: string;
  logoPreserveColors?: boolean;
  defaultColor?: string;
  existingColors?: ReadonlyArray<{ id: string; label: string; color: string }>;
  excludeId?: string;
  title?: string;
  className?: string;
}

const POPOVER_W = 280;
const POPOVER_EST_H = 390;

const SIZE_CLASSES: Record<NonNullable<ColorPickerProps['size']>, string> = {
  xs: 'w-5 h-5',
  sm: 'w-6 h-6',
  md: 'w-9 h-9',
};

export const ColorPicker: React.FC<ColorPickerProps> = ({
  value,
  onChange,
  lang,
  size = 'sm',
  label,
  logoUrl,
  logoPreserveColors = false,
  defaultColor,
  existingColors = [],
  excludeId,
  title,
  className = '',
}) => {
  const normalizedValue = normalizeHex(value) ?? '#090A0F';
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(normalizedValue));
  const [hexDraft, setHexDraft] = useState(normalizedValue);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);
  const isDraggingSv = useRef(false);
  const isDraggingHue = useRef(false);

  // Sync external color edits without clobbering hue when s===0 or v===0
  useEffect(() => {
    const curHex = hsvToHex(hsv.h, hsv.s, hsv.v);
    if (curHex !== normalizedValue) {
      setHsv(hexToHsv(normalizedValue));
    }
    setHexDraft(normalizedValue);
  }, [normalizedValue]);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= POPOVER_EST_H || spaceBelow >= rect.top
        ? Math.max(8, Math.min(window.innerHeight - POPOVER_EST_H - 8, rect.bottom + 6))
        : Math.max(8, rect.top - POPOVER_EST_H - 6);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_W - 8));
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
    const onWindowChange = () => updatePosition();

    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onWindowChange);
    window.addEventListener('scroll', onWindowChange, true);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onWindowChange);
      window.removeEventListener('scroll', onWindowChange, true);
    };
  }, [open, updatePosition]);

  const applyHsv = useCallback(
    (next: { h: number; s: number; v: number }) => {
      setHsv(next);
      const hex = hsvToHex(next.h, next.s, next.v);
      setHexDraft(hex);
      onChange(hex);
    },
    [onChange]
  );

  const handleSvPointer = useCallback(
    (clientX: number, clientY: number) => {
      const box = svBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const s = Math.round(Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * 100);
      const v = Math.round(Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height)) * 100);
      applyHsv({ ...hsv, s, v });
    },
    [hsv, applyHsv]
  );

  const handleHuePointer = useCallback(
    (clientX: number) => {
      const bar = hueBarRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      const h = Math.round(Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * 360);
      applyHsv({ ...hsv, h: h === 360 ? 359 : h });
    },
    [hsv, applyHsv]
  );

  const similarEntry = useMemo(
    () => findSimilarColorEntry(normalizedValue, existingColors, excludeId, 45),
    [normalizedValue, existingColors, excludeId]
  );

  const contrastInk = getContrastTextColor(normalizedValue);
  const contrastRatio = getContrastRatio(normalizedValue, contrastInk);
  const canReset = Boolean(
    defaultColor && normalizeHex(defaultColor) && normalizeHex(defaultColor) !== normalizedValue
  );
  const hasEyeDropper =
    typeof window !== 'undefined' && 'EyeDropper' in (window as unknown as Record<string, unknown>);

  const handleEyeDropper = async () => {
    try {
      const Ctor = (
        window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }
      ).EyeDropper;
      if (!Ctor) return;
      const res = await new Ctor().open();
      const norm = normalizeHex(res.sRGBHex);
      if (norm) {
        setHsv(hexToHsv(norm));
        setHexDraft(norm);
        onChange(norm);
      }
    } catch {
      // User cancelled EyeDropper
    }
  };

  const handleHexChange = (raw: string) => {
    setHexDraft(raw.toUpperCase());
    const clean = raw.trim().replace(/^#/, '');
    if (/^[0-9A-Fa-f]{6}$/.test(clean)) {
      const norm = `#${clean.toUpperCase()}`;
      setHsv(hexToHsv(norm));
      onChange(norm);
    }
  };

  const handleHexBlur = () => {
    const norm = normalizeHex(hexDraft);
    if (norm) {
      setHsv(hexToHsv(norm));
      setHexDraft(norm);
      onChange(norm);
    } else {
      setHexDraft(normalizedValue);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={title || (lang === 'tr' ? `Renk seç (${normalizedValue})` : `Pick color (${normalizedValue})`)}
        aria-label={title || (lang === 'tr' ? 'Renk seçici' : 'Color picker')}
        className={`${SIZE_CLASSES[size]} border-[1.5px] border-[#090A0F] shrink-0 cursor-pointer transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#090A0F] focus:ring-offset-1 ${className}`}
        style={{ backgroundColor: normalizedValue }}
      />

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: pos.top, left: pos.left, width: POPOVER_W }}
            className="fixed z-[9999] max-h-[calc(100vh-16px)] overflow-y-auto bg-white border-[1.5px] border-[#090A0F] shadow-[4px_4px_0px_rgba(9,10,15,0.22)] p-3 space-y-2.5 select-none"
          >
            {/* 2D Saturation / Value Canvas */}
            <div
              ref={svBoxRef}
              onPointerDown={(e) => {
                isDraggingSv.current = true;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                handleSvPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (isDraggingSv.current) handleSvPointer(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                isDraggingSv.current = false;
                try {
                  (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              }}
              className="relative h-32 w-full border border-[#090A0F] cursor-crosshair touch-none"
              style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
            >
              <div
                className="absolute inset-0"
                style={{ background: 'linear-gradient(to right, #FFFFFF, rgba(255,255,255,0))' }}
              />
              <div
                className="absolute inset-0"
                style={{ background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))' }}
              />
              <div
                className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white shadow-[0_0_0_1.5px_#090A0F] pointer-events-none"
                style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%`, backgroundColor: normalizedValue }}
              />
            </div>

            {/* Hue Slider */}
            <div
              ref={hueBarRef}
              onPointerDown={(e) => {
                isDraggingHue.current = true;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                handleHuePointer(e.clientX);
              }}
              onPointerMove={(e) => {
                if (isDraggingHue.current) handleHuePointer(e.clientX);
              }}
              onPointerUp={(e) => {
                isDraggingHue.current = false;
                try {
                  (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              }}
              className="relative h-3.5 w-full border border-[#090A0F] cursor-ew-resize touch-none"
              style={{
                background:
                  'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
              }}
            >
              <div
                className="absolute top-[-2px] bottom-[-2px] w-2 -ml-1 bg-white border border-[#090A0F] pointer-events-none"
                style={{ left: `${(hsv.h / 360) * 100}%` }}
              />
            </div>

            {/* Curated Political Map Swatches */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {lang === 'tr' ? 'Harita Paleti' : 'Map Palette'}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {CURATED_POLITICAL_SWATCHES.map((sw) => {
                  const isActive = normalizeHex(sw.hex) === normalizedValue;
                  const tickInk = getContrastTextColor(sw.hex);
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => {
                        const norm = normalizeHex(sw.hex) ?? sw.hex;
                        setHsv(hexToHsv(norm));
                        setHexDraft(norm);
                        onChange(norm);
                      }}
                      title={`${lang === 'tr' ? sw.nameTr : sw.nameEn} (${sw.hex})`}
                      className={`h-6 w-full border flex items-center justify-center transition-transform hover:scale-105 ${
                        isActive ? 'border-[#090A0F] ring-1 ring-[#090A0F]' : 'border-[#090A0F]/35'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {isActive && <Check className="w-3 h-3" style={{ color: tickInk }} />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* HEX Input + EyeDropper + Reset */}
            <div className="flex items-center gap-1.5">
              <span
                className="w-6 h-7 border border-[#090A0F] shrink-0"
                style={{ backgroundColor: normalizedValue }}
              />
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => handleHexChange(e.target.value)}
                onBlur={handleHexBlur}
                maxLength={7}
                className="flex-1 min-w-0 studio-input px-2 py-1 text-micro font-mono font-bold uppercase bg-white"
                placeholder="#RRGGBB"
              />
              {hasEyeDropper && (
                <button
                  type="button"
                  onClick={handleEyeDropper}
                  title={lang === 'tr' ? 'Ekrandan renk al' : 'Eyedropper'}
                  className="p-1.5 border border-[#090A0F] bg-white hover:bg-[#090A0F] hover:text-white transition-colors"
                >
                  <Pipette className="w-3.5 h-3.5" />
                </button>
              )}
              {canReset && defaultColor && (
                <button
                  type="button"
                  onClick={() => {
                    const norm = normalizeHex(defaultColor) ?? normalizedValue;
                    setHsv(hexToHsv(norm));
                    setHexDraft(norm);
                    onChange(norm);
                  }}
                  title={lang === 'tr' ? 'Varsayılan renge dön' : 'Reset to default'}
                  className="p-1.5 border border-[#090A0F] bg-white hover:bg-[#090A0F] hover:text-white transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Live Contrast & Logo Preview */}
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200 text-[10px]">
              <div
                className="px-2 py-1 border border-[#090A0F] flex items-center justify-between font-mono font-bold"
                style={{ backgroundColor: normalizedValue, color: contrastInk }}
              >
                <span className="truncate">{label || 'AB'}</span>
                <span className="opacity-85">{contrastRatio.toFixed(1)}:1</span>
              </div>
              <div className="px-2 py-1 border border-slate-300 bg-white flex items-center gap-1.5 min-w-0">
                <PartyLogo
                  logoUrl={logoUrl}
                  color={normalizedValue}
                  preserveColors={logoPreserveColors}
                  alt={label || 'Logo'}
                  className="w-3.5 h-3.5"
                  fallbackSwatch
                />
                <span className="font-bold text-[#090A0F] truncate">{label || normalizedValue}</span>
              </div>
            </div>

            {/* Duplicate / Colliding Color Warning */}
            {similarEntry && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-50 border border-amber-600/40 text-[10px] font-semibold text-amber-900">
                <AlertTriangle className="w-3 h-3 shrink-0 text-amber-700" />
                <span
                  className="w-2.5 h-2.5 border border-[#090A0F] shrink-0"
                  style={{ backgroundColor: similarEntry.color }}
                />
                <span className="truncate">
                  {lang === 'tr'
                    ? `Benzer renk: ${similarEntry.label}`
                    : `Similar to ${similarEntry.label}`}
                </span>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
