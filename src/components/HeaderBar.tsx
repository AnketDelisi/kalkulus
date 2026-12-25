import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  BarChart3,
  Download,
  Globe,
  History,
  Image as ImageIcon,
  Lock,
  Map,
  Moon,
  Radio,
  Redo2,
  RotateCcw,
  Settings2,
  Share2,
  Sun,
  Undo2,
} from 'lucide-react';
import { translations } from '../i18n/translations';
import { useElectionStore } from '../store/useElectionStore';
import { ElectionMode } from '../types/election';
import { resolveAssetUrl } from '../utils/assetUrl';

export type WorkspaceTab = 'studio' | 'tables' | 'infographic' | 'night';

interface HeaderBarProps {
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
  onOpenRulesModal: () => void;
  onOpenScenarioModal: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeTab,
  onChangeTab,
  onOpenRulesModal,
  onOpenScenarioModal,
}) => {
  const {

    lang,
    theme,
    electionMode,
    provinceOverrides,
    districtOverrides,
    ilceOverrides,
    abroadCountryOverrides,
    presProvinceOverrides,
    presIlceOverrides,
    presAbroadCountryOverrides,
    localProvinceOverrides,
    localIlceOverrides,
    canUndo,
    canRedo,
    activeArchiveId,
    undo,
    redo,
    setLanguage,
    toggleTheme,
    setElectionMode,
    enterArchiveElection,
    exitArchiveMode,
    resetAllLocks,
    resetAllToBaseline,
} = useElectionStore(
  useShallow((s) => ({
    lang: s.lang,
    theme: s.theme,
    electionMode: s.electionMode,
    provinceOverrides: s.provinceOverrides,
    districtOverrides: s.districtOverrides,
    ilceOverrides: s.ilceOverrides,
    abroadCountryOverrides: s.abroadCountryOverrides,
    presProvinceOverrides: s.presProvinceOverrides,
    presIlceOverrides: s.presIlceOverrides,
    presAbroadCountryOverrides: s.presAbroadCountryOverrides,
    localProvinceOverrides: s.localProvinceOverrides,
    localIlceOverrides: s.localIlceOverrides,
    canUndo: s.canUndo,
    canRedo: s.canRedo,
    activeArchiveId: s.activeArchiveId,
    undo: s.undo,
    redo: s.redo,
    setLanguage: s.setLanguage,
    toggleTheme: s.toggleTheme,
    setElectionMode: s.setElectionMode,
    enterArchiveElection: s.enterArchiveElection,
    exitArchiveMode: s.exitArchiveMode,
    resetAllLocks: s.resetAllLocks,
    resetAllToBaseline: s.resetAllToBaseline,
  }))
);

  const t = translations[lang];

  const totalLocks =
    electionMode === 'presidential'
      ? Object.values(presProvinceOverrides).filter((o) => o.isLocked).length +
        Object.values(presIlceOverrides).filter((o) => o.isLocked).length +
        Object.values(presAbroadCountryOverrides).filter((o) => o.isLocked).length
      : electionMode === 'local'
      ? Object.values(localProvinceOverrides).filter((o) => o.isLocked).length +
        Object.values(localIlceOverrides).filter((o) => o.isLocked).length
      : Object.values(provinceOverrides).filter((o) => o.isLocked).length +
        Object.values(districtOverrides).filter((o) => o.isLocked).length +
        Object.values(ilceOverrides).filter((o) => o.isLocked).length +
        Object.values(abroadCountryOverrides).filter((o) => o.isLocked).length;

  const modeOptions: { id: ElectionMode; labelTr: string; shortTr: string; labelEn: string; shortEn: string }[] = [
    { id: 'parliamentary', labelTr: 'Genel', shortTr: 'Genel', labelEn: 'Parliament', shortEn: 'Parl' },
    { id: 'presidential', labelTr: 'Cumhurbaşkanı', shortTr: 'CB', labelEn: 'Presidential', shortEn: 'Pres' },
    { id: 'local', labelTr: 'Yerel', shortTr: 'Yerel', labelEn: 'Local', shortEn: 'Local' },
  ];

  const tablesTabLabel = lang === 'tr' ? 'Tablolar' : 'Tables';

  return (
    <header className="bg-white border-b-[1.5px] border-[#090A0F] sticky top-0 z-30">
      <div className="max-w-[1720px] mx-auto px-2.5 sm:px-5 py-1.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-1.5 xl:gap-2">
        {/* Top Row (Mobile/Tablet: Row 1; Desktop xl+: Left + Right combined cleanly) */}
        <div className="flex flex-wrap items-center justify-between gap-y-1.5 gap-x-2 w-full xl:w-auto">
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
              <span className="px-2 py-1 bg-[#090A0F] text-white whitespace-nowrap">
                TR
              </span>
              <a
                href={resolveAssetUrl('kktc/')}
                className="px-2 py-1 border-l border-[#090A0F] text-[#090A0F] hover:bg-slate-100 whitespace-nowrap transition-colors"
                title={
                  lang === 'tr'
                    ? 'KKTC Cumhuriyet Meclisi Simülatörüne Git'
                    : 'Switch to TRNC (KKTC) Simulator'
                }
              >
                KKTC
              </a>
            </div>

            <div
              className="flex items-center border-[1.5px] border-[#090A0F] bg-white text-micro font-semibold"
              role="tablist"
              aria-label={lang === 'tr' ? 'Seçim türü' : 'Election mode'}
            >
              {modeOptions.map((opt, idx) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={electionMode === opt.id}
                  onClick={() => setElectionMode(opt.id)}
                  className={`px-2 py-1 whitespace-nowrap transition-colors min-h-[30px] sm:min-h-0 ${
                    idx < modeOptions.length - 1 ? 'border-r border-[#090A0F]' : ''
                  } ${
                    electionMode === opt.id
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  <span className="sm:hidden">{lang === 'tr' ? opt.shortTr : opt.shortEn}</span>
                  <span className="hidden sm:inline">{lang === 'tr' ? opt.labelTr : opt.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Mobile/Tablet compact action icons on Row 1 right */}
          <div className="flex xl:hidden items-center gap-1 shrink-0">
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
            {electionMode !== 'presidential' && (
              <button
                onClick={onOpenRulesModal}
                className="studio-btn p-1.5"
                title={t.rulesAndAlliancesBtn}
              >
                <Settings2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={onOpenScenarioModal}
              className="studio-btn p-1.5"
              title={t.exportImportBtn}
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetAllToBaseline}
              className="studio-btn p-1.5 hover:bg-rose-600 hover:border-rose-600 hover:text-white"
              title={t.resetToBaseline}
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

        {/* Center / Mobile+Tablet Row 2: Workspace Tabs */}
        <nav className="flex items-center overflow-x-auto border-[1.5px] border-[#090A0F] bg-white text-micro sm:text-body font-medium w-full xl:w-auto shrink-0">
          <button
            onClick={() => {
              if (activeArchiveId) exitArchiveMode();
              onChangeTab('studio');
            }}
            className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 xl:py-1 border-r border-[#090A0F] whitespace-nowrap transition-colors ${
              activeTab === 'studio' && !activeArchiveId
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <Map className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'tr' ? 'Harita' : 'Map'}</span>
          </button>

          <button
            onClick={() => onChangeTab('tables')}
            className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 xl:py-1 border-r border-[#090A0F] whitespace-nowrap transition-colors ${
              activeTab === 'tables'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            <span>{tablesTabLabel}</span>
          </button>

          <button
            onClick={() => onChangeTab('infographic')}
            className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 xl:py-1 border-r border-[#090A0F] whitespace-nowrap transition-colors ${
              activeTab === 'infographic'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'tr' ? 'İnfografik' : 'Infographic'}</span>
          </button>

          <button
            onClick={() => onChangeTab('night')}
            className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 xl:py-1 border-r border-[#090A0F] whitespace-nowrap transition-colors ${
              activeTab === 'night'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'tr' ? 'Seçim Gecesi' : 'Election Night'}</span>
          </button>

          <button
            onClick={() => {
              onChangeTab('studio');
              if (!activeArchiveId) {
                void enterArchiveElection('2023_general');
              }
            }}
            className={`flex-1 flex items-center justify-center gap-1 px-2 py-2 xl:py-1 whitespace-nowrap transition-colors ${
              activeArchiveId && activeTab === 'studio'
                ? 'bg-[#090A0F] text-white font-semibold'
                : activeArchiveId
                ? 'bg-slate-100 text-[#090A0F] font-bold'
                : 'text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'tr' ? 'Arşiv' : 'Archive'}</span>
            {activeArchiveId && activeTab !== 'studio' && (
              <span className="w-1.5 h-1.5 bg-[#090A0F] inline-block" />
            )}
          </button>
        </nav>

        {/* Desktop Right: Undo/Redo + Action Controls */}
        <div className="hidden xl:flex items-center gap-1.5 text-micro sm:text-body shrink-0">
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
              title={t.resetAllLocks}
              className="studio-btn px-2 py-1 bg-amber-400 text-[#090A0F] text-micro font-bold whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="font-mono">{totalLocks}</span>
              <span className="hidden lg:inline">{lang === 'tr' ? 'kilit ×' : 'locks ×'}</span>
            </button>
          )}

          {electionMode !== 'presidential' && (
            <button
              onClick={onOpenRulesModal}
              className="studio-btn px-2 py-1 text-micro sm:text-body whitespace-nowrap"
              title={t.rulesAndAlliancesBtn}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">
                {electionMode === 'local'
                  ? lang === 'tr'
                    ? 'İttifak'
                    : 'Alliances'
                  : lang === 'tr'
                  ? 'Kurallar'
                  : 'Rules'}
              </span>
            </button>
          )}

          <button
            onClick={onOpenScenarioModal}
            className="studio-btn px-2 py-1 text-micro sm:text-body bg-[#090A0F] text-white border-[#090A0F] hover:opacity-90 whitespace-nowrap"
            title={lang === 'tr' ? 'Kısa linkle paylaş (/s/:id)' : 'Share short link (/s/:id)'}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{lang === 'tr' ? 'Paylaş' : 'Share'}</span>
          </button>

          <button
            onClick={onOpenScenarioModal}
            className="studio-btn px-2 py-1 text-micro sm:text-body whitespace-nowrap"
            title={t.exportImportBtn}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{lang === 'tr' ? 'Senaryo' : 'Scenario'}</span>
          </button>

          <button
            onClick={resetAllToBaseline}
            className="studio-btn px-2 py-1 text-micro sm:text-body hover:bg-rose-600 hover:border-rose-600 hover:text-white whitespace-nowrap"
            title={t.resetToBaseline}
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

      {/* Mobile Lock Clear Banner when locks exist */}
      {totalLocks > 0 && (
        <div className="xl:hidden px-2.5 py-1 bg-amber-300 border-t border-[#090A0F] flex items-center justify-between text-micro font-bold text-[#090A0F]">
          <span className="flex items-center gap-1 font-mono">
            <Lock className="w-3 h-3" />
            {totalLocks} {lang === 'tr' ? 'kilitli birim aktif' : 'locked units'}
          </span>
          <button onClick={resetAllLocks} className="underline">
            {t.resetAllLocks}
          </button>
        </div>
      )}
    </header>
  );
};
