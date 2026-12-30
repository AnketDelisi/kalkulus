import React, { Suspense, lazy, useEffect, useState } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { KktcHeaderBar, KktcWorkspaceTab } from './KktcHeaderBar';
import { KktcInputPanel } from './KktcInputPanel';
import { KktcMapPanel } from './KktcMapPanel';
import { KktcHemicycleCard, KktcResultsTable } from './KktcParliamentPanel';
import { useKktcStore } from './useKktcStore';

const KktcRulesModal = lazy(() =>
  import('./KktcRulesModal').then((m) => ({ default: m.KktcRulesModal }))
);
const KktcScenarioModal = lazy(() =>
  import('./KktcScenarioModal').then((m) => ({ default: m.KktcScenarioModal }))
);
const KktcDistrictsTable = lazy(() =>
  import('./KktcDistrictsTable').then((m) => ({ default: m.KktcDistrictsTable }))
);
const KktcInfographicStudio = lazy(() =>
  import('./KktcInfographicStudio').then((m) => ({ default: m.KktcInfographicStudio }))
);

const PanelFallback: React.FC<{ lang?: 'tr' | 'en' }> = ({ lang = 'tr' }) => (
  <div className="bg-white border border-[#090A0F] p-6 text-center font-mono text-xs text-slate-500 uppercase tracking-wider">
    {lang === 'tr' ? 'Yükleniyor...' : 'Loading...'}
  </div>
);

export const KktcApp: React.FC = () => {
  const lang = useKktcStore((s) => s.lang);
  const theme = useKktcStore((s) => s.theme);
  const [activeTab, setActiveTab] = useState<KktcWorkspaceTab>('studio');
  const [mobileStudioView, setMobileStudioView] = useState<'map' | 'inputs' | 'summary'>('map');
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'tr'
        ? "KALKÜLÜS KKTC — Cumhuriyet Meclisi Seçim Simülatörü (50 MV · D'Hondt)"
        : "KALKÜLÜS TRNC — Parliament Election Simulator (50 MPs · D'Hondt)";
  }, [lang]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        const isEditing = tag === 'input' || tag === 'textarea' || tag === 'select';
        if (rulesModalOpen) setRulesModalOpen(false);
        else if (scenarioModalOpen) setScenarioModalOpen(false);
        else if (!isEditing) useKktcStore.getState().setActiveScope({ type: 'national' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rulesModalOpen, scenarioModalOpen]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#090A0F]">
      <KktcHeaderBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenRulesModal={() => setRulesModalOpen(true)}
        onOpenScenarioModal={() => setScenarioModalOpen(true)}
      />

      <main className="flex-1 max-w-[1680px] w-full mx-auto px-2.5 sm:px-6 py-3 sm:py-5">
        <ErrorBoundary>
          {activeTab === 'studio' && (
            <>
              <div className="lg:hidden mb-3 grid grid-cols-3 border-[1.5px] border-[#090A0F] bg-white text-micro font-bold sticky top-[88px] z-20 shadow-[2px_2px_0px_rgba(9,10,15,0.12)]">
                {(
                  [
                    ['map', lang === 'tr' ? 'Harita' : 'Map'],
                    ['inputs', lang === 'tr' ? 'Veri Girişi' : 'Inputs'],
                    ['summary', lang === 'tr' ? 'Meclis & Tablo' : 'Parliament'],
                  ] as const
                ).map(([viewKey, label], idx) => (
                  <button
                    key={viewKey}
                    type="button"
                    onClick={() => setMobileStudioView(viewKey)}
                    className={`py-2 px-2 text-center transition-colors ${
                      idx > 0 ? 'border-l border-[#090A0F]' : ''
                    } ${
                      mobileStudioView === viewKey
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
                <div
                  className={`lg:col-span-4 flex flex-col gap-5 ${
                    mobileStudioView === 'map' ? 'hidden lg:flex' : 'flex'
                  }`}
                >
                  <div className={mobileStudioView === 'inputs' ? 'block' : 'hidden lg:block'}>
                    <KktcInputPanel />
                  </div>
                  <div className={mobileStudioView === 'summary' ? 'block' : 'hidden lg:block'}>
                    <KktcHemicycleCard />
                  </div>
                </div>
                <div
                  className={`lg:col-span-8 flex flex-col gap-5 ${
                    mobileStudioView === 'inputs' ? 'hidden lg:flex' : 'flex'
                  }`}
                >
                  <div id="studio-map-panel" className={mobileStudioView === 'map' ? 'block' : 'hidden lg:block'}>
                    <KktcMapPanel onEditUnitMobile={() => setMobileStudioView('inputs')} />
                  </div>
                  <div className={mobileStudioView === 'summary' ? 'block' : 'hidden lg:block'}>
                    <KktcResultsTable />
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'tables' && (
            <Suspense fallback={<PanelFallback lang={lang} />}>
              <div className="flex flex-col gap-5">
                <KktcDistrictsTable onSelectAndGoToMap={() => setActiveTab('studio')} />
                <KktcResultsTable />
              </div>
            </Suspense>
          )}

          {activeTab === 'infographic' && (
            <Suspense fallback={<PanelFallback lang={lang} />}>
              <KktcInfographicStudio />
            </Suspense>
          )}
        </ErrorBoundary>
      </main>


      {rulesModalOpen && (
        <ErrorBoundary>
          <Suspense fallback={null}>
            <KktcRulesModal
              isOpen={rulesModalOpen}
              onClose={() => setRulesModalOpen(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}
      {scenarioModalOpen && (
        <ErrorBoundary>
          <Suspense fallback={null}>
            <KktcScenarioModal
              isOpen={scenarioModalOpen}
              onClose={() => setScenarioModalOpen(false)}
            />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
};

export default KktcApp;
