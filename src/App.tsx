import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { HeaderBar, WorkspaceTab } from './components/HeaderBar';
import { ArchiveBanner } from './components/ArchiveBanner';
import { InputEditorPanel } from './components/InputEditorPanel';
import { MapPanel } from './components/MapPanel';
import { NationalResultsTable, ParliamentHemicycle } from './components/ParliamentHemicycle';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useElectionStore } from './store/useElectionStore';
import { ARCHIVE_ELECTIONS } from './data/archiveRegistry';
import { stepPlateCode } from './utils/plateNavigation';
import {
  loadAutoSaveDraft,
  loadAutoSaveEnabled,
  saveAutoSaveDraft,
} from './utils/scenarioPersistence';

const AllianceAndRulesModal = lazy(() =>
  import('./components/AllianceAndRulesModal').then((m) => ({ default: m.AllianceAndRulesModal }))
);
const ScenarioModal = lazy(() =>
  import('./components/ScenarioModal').then((m) => ({ default: m.ScenarioModal }))
);
const DistrictAndClosestRacesTable = lazy(() =>
  import('./components/DistrictAndClosestRacesTable').then((m) => ({
    default: m.DistrictAndClosestRacesTable,
  }))
);
const PresidentialProvinceRacesTable = lazy(() =>
  import('./components/PresidentialProvinceRacesTable').then((m) => ({
    default: m.PresidentialProvinceRacesTable,
  }))
);
const LocalRacesTable = lazy(() =>
  import('./components/LocalRacesTable').then((m) => ({ default: m.LocalRacesTable }))
);
const PresidentialInputPanel = lazy(() =>
  import('./components/PresidentialInputPanel').then((m) => ({
    default: m.PresidentialInputPanel,
  }))
);
const PresidentialRunoffCard = lazy(() =>
  import('./components/PresidentialRunoffCard').then((m) => ({
    default: m.PresidentialRunoffCard,
  }))
);
const PresidentialResultsTable = lazy(() =>
  import('./components/PresidentialResultsTable').then((m) => ({
    default: m.PresidentialResultsTable,
  }))
);
const LocalMayoralSummaryCard = lazy(() =>
  import('./components/LocalMayoralSummaryCard').then((m) => ({
    default: m.LocalMayoralSummaryCard,
  }))
);
const LocalResultsTable = lazy(() =>
  import('./components/LocalResultsTable').then((m) => ({ default: m.LocalResultsTable }))
);
const InfographicStudio = lazy(() =>
  import('./components/infographic/InfographicStudio').then((m) => ({
    default: m.InfographicStudio,
  }))
);
const HistoricalTrendCard = lazy(() =>
  import('./components/HistoricalTrendCard').then((m) => ({
    default: m.HistoricalTrendCard,
  }))
);
const ElectionNightStudio = lazy(() =>
  import('./components/ElectionNightStudio').then((m) => ({
    default: m.ElectionNightStudio,
  }))
);

const PanelFallback: React.FC<{ lang?: 'tr' | 'en' }> = ({ lang = 'tr' }) => (
  <div className="bg-white border border-[#090A0F] p-6 text-center font-mono text-xs text-slate-500 uppercase tracking-wider">
    {lang === 'tr' ? 'Yükleniyor...' : 'Loading...'}
  </div>
);

export const App: React.FC = () => {
  const electionMode = useElectionStore((s) => s.electionMode);
  const activeArchiveId = useElectionStore((s) => s.activeArchiveId);
  const baselinesReady = useElectionStore((s) => s.baselinesReady);
  const lang = useElectionStore((s) => s.lang);
  const theme = useElectionStore((s) => s.theme);
  const restoredDraftRef = useRef(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [mobileStudioView, setMobileStudioView] = useState<'map' | 'inputs' | 'summary'>('map');
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);
  const [sharedBanner, setSharedBanner] = useState<{ title: string; error?: boolean } | null>(null);

  // Sync Studio Dark Mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Restore shared scenario (/s/:id) or last auto-saved draft once baselines finish loading
  useEffect(() => {
    if (!baselinesReady) return;
    if (!restoredDraftRef.current) {
      restoredDraftRef.current = true;
      const shareMatch =
        typeof window !== 'undefined'
          ? window.location.pathname.match(/^\/s\/([a-zA-Z0-9_-]{4,24})\/?$/)
          : null;
      if (shareMatch) {
        const shareId = shareMatch[1];
        void fetch(`/api/share/${shareId}`)
          .then(async (res) => {
            if (!res.ok) throw new Error('NOT_FOUND');
            const data = await res.json();
            if (data?.scenario) {
              const ok = useElectionStore
                .getState()
                .importScenarioJson(JSON.stringify(data.scenario));
              if (ok) {
                setSharedBanner({
                  title: String(data.title || shareId),
                });
                return;
              }
            }
            throw new Error('INVALID');
          })
          .catch(() => {
            setSharedBanner({
              title:
                useElectionStore.getState().lang === 'tr'
                  ? 'Paylaşılan senaryo bulunamadı veya yüklenemedi.'
                  : 'Shared scenario not found or could not be loaded.',
              error: true,
            });
          });
      } else if (loadAutoSaveEnabled()) {
        const draft = loadAutoSaveDraft();
        if (draft) {
          try {
            useElectionStore.getState().importScenarioJson(draft);
          } catch {
            // Ignore invalid draft
          }
        }
      }
    }
    let timer: number | null = null;
    const unsub = useElectionStore.subscribe((state) => {
      if (!state.baselinesReady || state.activeArchiveId || !loadAutoSaveEnabled()) {
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        return;
      }
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        const latest = useElectionStore.getState();
        if (!latest.baselinesReady || latest.activeArchiveId || !loadAutoSaveEnabled()) return;
        saveAutoSaveDraft(latest.exportScenarioJson());
      }, 1200);
    });
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      unsub();
    };
  }, [baselinesReady]);

  useEffect(() => {
    const getScrollBehavior = (): ScrollBehavior =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
        ? 'auto'
        : 'smooth';

    const onFocusMap = () => {
      setActiveTab('studio');
      setMobileStudioView('map');
      requestAnimationFrame(() => {
        const el = document.getElementById('studio-map-panel');
        el?.scrollIntoView({ behavior: getScrollBehavior(), block: 'nearest' });
      });
    };
    window.addEventListener('kalkulus:focus-map', onFocusMap);

    const onOpenInfographicSelection = () => {
      setActiveTab('infographic');
      window.scrollTo({ top: 0, behavior: getScrollBehavior() });
    };
    window.addEventListener('kalkulus:open-infographic-selection', onOpenInfographicSelection);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditing =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (rulesModalOpen) {
          setRulesModalOpen(false);
          return;
        }
        if (scenarioModalOpen) {
          setScenarioModalOpen(false);
          return;
        }
        if (!isEditing) {
          const st = useElectionStore.getState();
          st.setActiveScope({ type: 'national' });
          st.setZoomedProvinceId(null);
        }
        return;
      }

      if (isEditing) return;

      if (e.key === '/') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('kalkulus:open-jump-search'));
        return;
      }

      if ((e.key === '[' || e.key === ']') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const st = useElectionStore.getState();
        if (st.activeArchiveId) {
          e.preventDefault();
          void st.stepArchiveElection(e.key === ']' ? 1 : -1);
          return;
        }
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        const st = useElectionStore.getState();
        if (st.zoomedProvinceId) {
          e.preventDefault();
          const delta: 1 | -1 = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
          const activeProvs =
            st.electionMode === 'presidential'
              ? st.presidentialProjection.round1.provinceResults
              : st.electionMode === 'local'
              ? st.localProjection.provinceResults
              : st.projection.provinceResults;
          const maxPlate = Object.keys(activeProvs).length || 81;
          const nextIlId = stepPlateCode(st.zoomedProvinceId, delta, maxPlate);
          st.setZoomedProvinceId(nextIlId);
          st.setActiveScope({ type: 'province', ilId: nextIlId });
        }
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('kalkulus:open-jump-search'));
      } else if (key === 'z' && !e.shiftKey) {
        const st = useElectionStore.getState();
        if (st.canUndo) {
          e.preventDefault();
          st.undo();
        }
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        const st = useElectionStore.getState();
        if (st.canRedo) {
          e.preventDefault();
          st.redo();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('kalkulus:focus-map', onFocusMap);
      window.removeEventListener('kalkulus:open-infographic-selection', onOpenInfographicSelection);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [rulesModalOpen, scenarioModalOpen]);

  useEffect(() => {
    document.documentElement.lang = lang;

    if (sharedBanner && !sharedBanner.error) {
      document.title = `${sharedBanner.title} — KALKÜLÜS`;
    } else if (activeArchiveId && ARCHIVE_ELECTIONS[activeArchiveId]) {
      const meta = ARCHIVE_ELECTIONS[activeArchiveId];
      document.title =
        lang === 'tr'
          ? `${meta.dateLabelTr} — KALKÜLÜS`
          : `${meta.dateLabelEn} — KALKÜLÜS`;
    } else if (electionMode === 'presidential') {
      document.title =
        lang === 'tr'
          ? 'Cumhurbaşkanlığı Seçim Simülatörü — KALKÜLÜS'
          : 'Presidential Election Simulator — KALKÜLÜS';
    } else if (electionMode === 'local') {
      document.title =
        lang === 'tr'
          ? 'Yerel Seçim Simülatörü — KALKÜLÜS'
          : 'Local Election Simulator — KALKÜLÜS';
    } else {
      document.title =
        lang === 'tr'
          ? 'KALKÜLÜS - Türkiye Seçim Projeksiyonu'
          : 'KALKÜLÜS - Turkey Election Projection';
    }

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        lang === 'tr'
          ? "Türkiye için interaktif seçim simülatörü: 81 il, 87 seçim çevresi, 973 ilçe ve yurt dışı oylarıyla D'Hondt milletvekili dağılımı, Cumhurbaşkanlığı 2. tur, yerel seçim projeksiyonu ve 1950–2024 seçim arşivi."
          : "Interactive Turkey election simulator: 81 provinces, 87 electoral districts, 973 ilçeler and abroad votes with D'Hondt seat allocation, Presidential runoff, local projections and 1950–2024 election archive."
      );
    }
  }, [lang, electionMode, activeArchiveId, sharedBanner]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#090A0F]">
      {/* High-Contrast Monochrome & Neon Signal Studio Header */}
      <HeaderBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenRulesModal={() => setRulesModalOpen(true)}
        onOpenScenarioModal={() => setScenarioModalOpen(true)}
      />

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto px-2.5 sm:px-6 py-3 sm:py-5">
        <ErrorBoundary>
          {!baselinesReady ? (
            <div className="bg-white border-2 border-[#090A0F] p-12 text-center font-mono text-xs uppercase tracking-widest text-slate-600">
              {lang === 'tr'
                ? '973 ilçe seçim verisi hazırlanıyor...'
                : 'Loading 973-district election baselines...'}
            </div>
          ) : (
            <>
              <ArchiveBanner />
              {sharedBanner && (
                <div
                  className={`mb-3 px-3.5 py-2 border-[1.5px] flex items-center justify-between gap-3 text-micro font-bold ${
                    sharedBanner.error
                      ? 'bg-rose-50 border-rose-700 text-rose-900'
                      : 'bg-[#090A0F] border-[#090A0F] text-white'
                  }`}
                >
                  <span className="truncate">
                    {sharedBanner.error
                      ? sharedBanner.title
                      : lang === 'tr'
                      ? `Paylaşılan senaryo yüklendi: ${sharedBanner.title}`
                      : `Loaded shared scenario: ${sharedBanner.title}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSharedBanner(null)}
                    className="px-2 py-0.5 border border-current text-[10px] uppercase tracking-wider shrink-0 hover:opacity-75"
                  >
                    {lang === 'tr' ? 'Kapat' : 'Dismiss'}
                  </button>
                </div>
              )}
              {activeTab === 'studio' && (
                <>
                  {/* Mobile (< lg) Above-the-Fold Quick Switcher: Map first! */}
                  <div className="lg:hidden mb-3 grid grid-cols-3 border-[1.5px] border-[#090A0F] bg-white text-micro font-bold sticky top-[88px] z-20 shadow-[2px_2px_0px_rgba(9,10,15,0.12)]">
                    {(
                      [
                        ['map', lang === 'tr' ? 'Harita' : 'Map'],
                        ['inputs', lang === 'tr' ? 'Veri Girişi' : 'Inputs'],
                        [
                          'summary',
                          electionMode === 'parliamentary'
                            ? lang === 'tr'
                              ? 'Meclis & Tablo'
                              : 'Parliament'
                            : lang === 'tr'
                            ? 'Özet & Tablo'
                            : 'Summary',
                        ],
                      ] as const
                    ).map(([k, lbl], idx) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setMobileStudioView(k)}
                        className={`py-2 px-2 text-center transition-colors ${
                          idx > 0 ? 'border-l border-[#090A0F]' : ''
                        } ${
                          mobileStudioView === k
                            ? 'bg-[#090A0F] text-white'
                            : 'text-[#090A0F] hover:bg-slate-100'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
                    {/* Left Sidebar (4 cols on desktop): Mode Input + Mode Summary Card */}
                    <div
                      className={`lg:col-span-4 flex flex-col gap-5 ${
                        mobileStudioView === 'map' ? 'hidden lg:flex' : 'flex'
                      }`}
                    >
                      <div className={mobileStudioView === 'inputs' ? 'block' : 'hidden lg:block'}>
                        {electionMode === 'presidential' ? (
                          <Suspense fallback={<PanelFallback lang={lang} />}>
                            <PresidentialInputPanel />
                          </Suspense>
                        ) : (
                          <InputEditorPanel />
                        )}
                      </div>
                      <div className={mobileStudioView === 'summary' ? 'block' : 'hidden lg:block'}>
                        {electionMode === 'presidential' ? (
                          <Suspense fallback={<PanelFallback lang={lang} />}>
                            <PresidentialRunoffCard />
                          </Suspense>
                        ) : electionMode === 'local' ? (
                          <Suspense fallback={<PanelFallback lang={lang} />}>
                            <LocalMayoralSummaryCard />
                          </Suspense>
                        ) : (
                          <ParliamentHemicycle />
                        )}
                      </div>
                    </div>

                    {/* Right Main Stage (8 cols on desktop): Map + Mode Results Table */}
                    <div
                      className={`lg:col-span-8 flex flex-col gap-5 ${
                        mobileStudioView === 'inputs' ? 'hidden lg:flex' : 'flex'
                      }`}
                    >
                      <div id="studio-map-panel" className={mobileStudioView === 'map' ? 'block' : 'hidden lg:block'}>
                        <MapPanel onEditUnitMobile={() => setMobileStudioView('inputs')} />
                      </div>
                      <div className={mobileStudioView === 'summary' ? 'block' : 'hidden lg:block'}>
                        {electionMode === 'presidential' ? (
                          <Suspense fallback={<PanelFallback lang={lang} />}>
                            <PresidentialResultsTable />
                          </Suspense>
                        ) : electionMode === 'local' ? (
                          <Suspense fallback={<PanelFallback lang={lang} />}>
                            <LocalResultsTable />
                          </Suspense>
                        ) : (
                          <NationalResultsTable />
                        )}
                      </div>
                      {activeArchiveId && (
                        <div className={mobileStudioView === 'summary' ? 'block' : 'hidden lg:block'}>
                          <Suspense fallback={<PanelFallback lang={lang} />}>
                            <HistoricalTrendCard />
                          </Suspense>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'tables' && (
                <Suspense fallback={<PanelFallback lang={lang} />}>
                  {electionMode === 'presidential' ? (
                    <PresidentialProvinceRacesTable onSelectAndGoToMap={() => setActiveTab('studio')} />
                  ) : electionMode === 'local' ? (
                    <LocalRacesTable onSelectAndGoToMap={() => setActiveTab('studio')} />
                  ) : (
                    <DistrictAndClosestRacesTable onSelectAndGoToMap={() => setActiveTab('studio')} />
                  )}
                </Suspense>
              )}

              {activeTab === 'infographic' && (
                <Suspense fallback={<PanelFallback lang={lang} />}>
                  <InfographicStudio />
                </Suspense>
              )}

              {activeTab === 'night' && (
                <Suspense fallback={<PanelFallback lang={lang} />}>
                  <ElectionNightStudio />
                </Suspense>
              )}
            </>
          )}
        </ErrorBoundary>
      </main>

      {/* Modals */}
      {rulesModalOpen && (
        <ErrorBoundary>
          <Suspense fallback={null}>
            <AllianceAndRulesModal
              isOpen={rulesModalOpen}
              onClose={() => setRulesModalOpen(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}
      {scenarioModalOpen && (
        <ErrorBoundary>
          <Suspense fallback={null}>
            <ScenarioModal
              isOpen={scenarioModalOpen}
              onClose={() => setScenarioModalOpen(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
};

export default App;
