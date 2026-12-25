import React, { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  BarChart3,
  Download,
  Globe,
  Image as ImageIcon,
  Lock,
  Map,
  Moon,
  Redo2,
  RotateCcw,
  Settings2,
  Sun,
  Undo2,
} from 'lucide-react';
import { getAppRootUrl, resolveAssetUrl } from '../utils/assetUrl';
import { useKktcStore } from './useKktcStore';

export type KktcWorkspaceTab = 'studio' | 'tables' | 'infographic';

interface KktcHeaderBarProps {
  activeTab: KktcWorkspaceTab;
  onChangeTab: (tab: KktcWorkspaceTab) => void;
  onOpenRulesModal: () => void;
  onOpenScenarioModal: () => void;
}

export const KktcHeaderBar: React.FC<KktcHeaderBarProps> = ({
  activeTab,
  onChangeTab,
  onOpenRulesModal,
  onOpenScenarioModal,
}) => {
  const {

    lang,
    theme,
    districtOverrides,
    canUndo,
    canRedo,
    undo,
    redo,
    setLanguage,
    toggleTheme,
    resetAllLocks,
    resetToBaseline,
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    theme: s.theme,
    districtOverrides: s.districtOverrides,
    canUndo: s.canUndo,
    canRedo: s.canRedo,
    undo: s.undo,
    redo: s.redo,
    setLanguage: s.setLanguage,
    toggleTheme: s.toggleTheme,
    resetAllLocks: s.resetAllLocks,
    resetToBaseline: s.resetToBaseline,
  }))
);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isInput) return;

      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (useKktcStore.getState().canUndo) {
          e.preventDefault();
          useKktcStore.getState().undo();
        }
      } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
        if (useKktcStore.getState().canRedo) {
          e.preventDefault();
          useKktcStore.getState().redo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const totalLocks = Object.values(districtOverrides).filter((o) => o.isLocked).length;

  return (
    <header className="bg-white border-b-[1.5px] border-[#090A0F] sticky top-0 z-30">
      <div className="max-w-[1720px] mx-auto px-2.5 sm:px-5 py-1.5 flex flex-col md:flex-row md:items-center md:justify-between gap-1.5 md:gap-2">
        {/* Top Row: Logo + Jurisdiction Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 w-full md:w-auto">
          <div className="flex items-center gap-2 shrink-0">
            <img
              src={resolveAssetUrl('kalkulus-logo.png')}
              alt="Kalkülüs"
              className="h-6 sm:h-7 w-auto object-contain select-none shrink-0"
            />

            <div
              className="flex items-center border-[1.5px] border-[#090A0F] bg-white text-[11px] font-mono font-bold shrink-0"
              aria-label={lang === 'tr' ? 'Bölge seçimi' : 'Region switcher'}
            >
              <a
                href={getAppRootUrl()}
                className="px-2 py-1 text-[#090A0F] hover:bg-slate-100 whitespace-nowrap transition-colors"
                title={
                  lang === 'tr'
                    ? 'Türkiye Seçim Simülatörüne Dön'
                    : 'Switch to Turkey Simulator'
                }
              >
                TR
              </a>
              <span className="px-2 py-1 border-l border-[#090A0F] bg-[#090A0F] text-white whitespace-nowrap">
                KKTC
              </span>
            </div>
          </div>

          {/* Mobile compact action icons */}
          <div className="flex md:hidden items-center gap-1 shrink-0">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="studio-btn p-1.5 disabled:opacity-35"
              title={lang === 'tr' ? 'Geri al (Ctrl+Z)' : 'Undo'}
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="studio-btn p-1.5 disabled:opacity-35"
              title={lang === 'tr' ? 'Yinele (Ctrl+Y)' : 'Redo'}
              aria-label="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onOpenRulesModal}
              className="studio-btn p-1.5"
              title={lang === 'tr' ? 'İttifak & Kurallar' : 'Alliances & Rules'}
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onOpenScenarioModal}
              className="studio-btn p-1.5"
              title={lang === 'tr' ? 'Senaryo' : 'Scenario'}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetToBaseline}
              className="studio-btn p-1.5 hover:bg-rose-600 hover:border-rose-600 hover:text-white"
              title={lang === 'tr' ? 'Varsayılana dön' : 'Reset to baseline'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={toggleTheme}
              className="studio-btn p-1.5"
              title={theme === 'dark' ? (lang === 'tr' ? 'Açık tema' : 'Light mode') : (lang === 'tr' ? 'Koyu tema' : 'Dark mode')}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => setLanguage(lang === 'tr' ? 'en' : 'tr')}
              className="studio-btn px-1.5 py-1 text-[11px] font-mono font-bold"
              title="Dil / Language"
            >
              {lang.toUpperCase()}
            </button>
          </div>
        </div>

        {/* Center / Mobile Row 2: Workspace Tabs */}
        <nav className="grid grid-cols-3 md:flex items-center border-[1.5px] border-[#090A0F] bg-white text-micro sm:text-body font-medium w-full md:w-auto shrink-0">
          <button
            onClick={() => onChangeTab('studio')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 md:py-1 border-r border-[#090A0F] whitespace-nowrap transition-colors ${
              activeTab === 'studio'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'Harita' : 'Map'}</span>
          </button>

          <button
            onClick={() => onChangeTab('tables')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 md:py-1 border-r border-[#090A0F] whitespace-nowrap transition-colors ${
              activeTab === 'tables'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'Tablolar' : 'Tables'}</span>
          </button>

          <button
            onClick={() => onChangeTab('infographic')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 md:py-1 whitespace-nowrap transition-colors ${
              activeTab === 'infographic'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'İnfografik' : 'Infographic'}</span>
          </button>
        </nav>

        {/* Desktop Right: Undo/Redo + Action Controls */}
        <div className="hidden md:flex items-center gap-1.5 text-micro sm:text-body shrink-0">
          <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="px-2 py-1 border-r border-[#090A0F] hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors disabled:opacity-35 disabled:pointer-events-none"
              title={lang === 'tr' ? 'Geri al (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="px-2 py-1 hover:bg-[#090A0F] hover:text-white text-[#090A0F] transition-colors disabled:opacity-35 disabled:pointer-events-none"
              title={lang === 'tr' ? 'Yinele (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
              aria-label="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {totalLocks > 0 && (
            <button
              onClick={resetAllLocks}
              title={lang === 'tr' ? 'Tüm kilitleri temizle' : 'Clear all locks'}
              className="studio-btn px-2 py-1 bg-amber-400 text-[#090A0F] text-micro font-bold whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="font-mono">{totalLocks}</span>
              <span className="hidden lg:inline">{lang === 'tr' ? 'kilit ×' : 'locks ×'}</span>
            </button>
          )}

          <button
            onClick={onOpenRulesModal}
            className="studio-btn px-2 py-1 text-micro sm:text-body whitespace-nowrap"
            title={lang === 'tr' ? 'İttifak & Kurallar' : 'Alliances & Rules'}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{lang === 'tr' ? 'Kurallar' : 'Rules'}</span>
          </button>

          <button
            onClick={onOpenScenarioModal}
            className="studio-btn px-2 py-1 text-micro sm:text-body whitespace-nowrap"
            title={lang === 'tr' ? 'Senaryo' : 'Scenario'}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{lang === 'tr' ? 'Senaryo' : 'Scenario'}</span>
          </button>

          <button
            onClick={resetToBaseline}
            className="studio-btn px-2 py-1 text-micro sm:text-body hover:bg-rose-600 hover:border-rose-600 hover:text-white whitespace-nowrap"
            title={lang === 'tr' ? 'Varsayılana dön' : 'Reset to baseline'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{lang === 'tr' ? 'Sıfırla' : 'Reset'}</span>
          </button>

          <button
            onClick={toggleTheme}
            className="studio-btn px-2 py-1 text-micro whitespace-nowrap"
            title={theme === 'dark' ? (lang === 'tr' ? 'Açık tema' : 'Light mode') : (lang === 'tr' ? 'Koyu tema' : 'Dark mode')}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={() => setLanguage(lang === 'tr' ? 'en' : 'tr')}
            className="studio-btn px-2 py-1 text-micro font-mono font-bold whitespace-nowrap"
            title="Dil / Language"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang.toUpperCase()}</span>
          </button>
        </div>
      </div>

      {/* Mobile Lock Clear Banner */}
      {totalLocks > 0 && (
        <div className="md:hidden px-2.5 py-1 bg-amber-300 border-t border-[#090A0F] flex items-center justify-between text-micro font-bold text-[#090A0F]">
          <span className="flex items-center gap-1 font-mono">
            <Lock className="w-3 h-3" />
            {totalLocks} {lang === 'tr' ? 'kilitli birim aktif' : 'locked units'}
          </span>
          <button onClick={resetAllLocks} className="underline">
            {lang === 'tr' ? 'Tüm kilitleri aç' : 'Clear all locks'}
          </button>
        </div>
      )}
    </header>
  );
};
