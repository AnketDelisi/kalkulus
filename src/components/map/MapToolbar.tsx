import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Download,
  Globe2,
  Layers,
  MousePointer2,
  Paintbrush,
  Pin,
  RotateCcw,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ABROAD_COUNTRY_BY_ID } from '../../data/abroadCountries';
import { ActiveEditorScope } from '../../store/useElectionStore';
import {
  ArchiveElectionId,
  ElectionMode,
  Language,
  MapColorMode,
  MapLayerMode,
  PresidentialRoundView,
} from '../../types/election';
import { stepPlateCode } from '../../utils/plateNavigation';

interface MapToolbarProps {
  lang: Language;
  t: { colorLeader: string; colorAlliance: string; colorTurnout: string };
  electionMode: ElectionMode;
  activeArchiveId: ArchiveElectionId | null;
  activeScope: ActiveEditorScope;
  zoomedProvinceId: string | null;
  isWorldView: boolean;
  mapLayer: MapLayerMode;
  mapColorMode: MapColorMode;
  mapFocusEntityId: string | null;
  effectiveFocusId: string;
  focusEntityList: { id: string; shortName: string }[];
  hasRunoff: boolean;
  presRoundView: PresidentialRoundView;
  activePresBaseRound: boolean;
  ilceDrilldownEnabled: boolean;
  showSeatCircles: boolean;
  hoverDockedCorner: boolean;
  isMapReady: boolean;
  provCount: number;
  distCount: number;
  ilceCount: number;
  compareLabel: string;
  referenceBaseline: string | undefined;
  referenceYear: number | undefined;
  selectedProvResult: { id: string; name: string; districtIds: string[]; mpCount?: number } | null;
  selectedDistrictName: string | undefined;
  selectedIlceResult: { name: string } | null;
  setActiveScope: (scope: ActiveEditorScope) => void;
  setZoomedProvinceId: (ilId: string | null) => void;
  setMapLayer: (layer: MapLayerMode) => void;
  setMapColorMode: (mode: MapColorMode) => void;
  setMapFocusEntityId: (entityId: string | null) => void;
  setPresRoundView: (view: PresidentialRoundView) => void;
  setShowSeatCircles: React.Dispatch<React.SetStateAction<boolean>>;
  setHoverDockedCorner: React.Dispatch<React.SetStateAction<boolean>>;
  handleExportPng: () => void;
  multiSelectMode: boolean;
  selectionCount: number;
  setMultiSelectMode: (enabled: boolean) => void;
  customProvinceCount?: number;
  onOpenCustomProvinces?: () => void;
  brushMode?: boolean;
  onToggleBrushMode?: () => void;
}

export const MapToolbar: React.FC<MapToolbarProps> = ({
  lang,
  t,
  electionMode,
  activeArchiveId,
  activeScope,
  zoomedProvinceId,
  isWorldView,
  mapLayer,
  mapColorMode,
  mapFocusEntityId,
  effectiveFocusId,
  focusEntityList,
  hasRunoff,
  presRoundView,
  activePresBaseRound,
  ilceDrilldownEnabled,
  showSeatCircles,
  hoverDockedCorner,
  isMapReady,
  provCount,
  distCount,
  ilceCount,
  compareLabel,
  referenceBaseline,
  referenceYear,
  selectedProvResult,
  selectedDistrictName,
  selectedIlceResult,
  setActiveScope,
  setZoomedProvinceId,
  setMapLayer,
  setMapColorMode,
  setMapFocusEntityId,
  setPresRoundView,
  setShowSeatCircles,
  setHoverDockedCorner,
  handleExportPng,
  multiSelectMode,
  selectionCount,
  setMultiSelectMode,
  customProvinceCount = 0,
  onOpenCustomProvinces,
  brushMode = false,
  onToggleBrushMode,
}) => {
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const viewMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!viewMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (viewMenuRef.current && !viewMenuRef.current.contains(e.target as Node)) {
        setViewMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [viewMenuOpen]);

  const canShowSeatCircles =
    electionMode === 'parliamentary' &&
    !zoomedProvinceId &&
    !isWorldView &&
    (mapLayer === '87_district' || mapLayer === '81_il');

  const hasCustomViewSettings = hoverDockedCorner || (canShowSeatCircles && !showSeatCircles);

  const layerOptions = (
    electionMode === 'parliamentary'
      ? [
          ['87_district', lang === 'tr' ? `${distCount} bölge` : `${distCount} dist`],
          ['81_il', lang === 'tr' ? `${provCount} il` : `${provCount} prov`],
          ...(ilceDrilldownEnabled
            ? [['973_ilce', lang === 'tr' ? `${ilceCount} ilçe` : `${ilceCount} sub`]]
            : []),
        ]
      : [
          ['81_il', lang === 'tr' ? `${provCount} il` : `${provCount} prov`],
          ...(ilceDrilldownEnabled
            ? [['973_ilce', lang === 'tr' ? `${ilceCount} ilçe` : `${ilceCount} sub`]]
            : []),
        ]
  ) as [MapLayerMode, string][];

  return (
    <div className="px-3 sm:px-4 py-2.5 border-b-[1.5px] border-[#090A0F] flex flex-wrap items-center justify-between gap-2.5 bg-white">
      {/* Interactive Breadcrumb Trail */}
      <div className="flex flex-wrap items-center gap-1.5 text-body font-medium">
        <button
          onClick={() => {
            setZoomedProvinceId(null);
            if (mapLayer === 'abroad_world') {
              setMapLayer(electionMode === 'parliamentary' ? '87_district' : '81_il');
            }
            setActiveScope({ type: 'national' });
          }}
          className={`px-2 py-1 border transition-colors ${
            !zoomedProvinceId && !isWorldView && activeScope.type === 'national'
              ? 'bg-[#090A0F] text-white border-[#090A0F]'
              : 'border-transparent text-slate-600 hover:border-[#090A0F] hover:text-[#090A0F]'
          }`}
        >
          {lang === 'tr' ? 'Türkiye' : 'Turkey'}
        </button>

        {isWorldView && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <button
              onClick={() => setActiveScope({ type: 'abroad' })}
              className={`px-2 py-1 border transition-colors ${
                activeScope.type !== 'abroadCountry'
                  ? 'bg-[#090A0F] text-white border-[#090A0F]'
                  : 'border-transparent text-slate-700 hover:border-[#090A0F]'
              }`}
            >
              {lang === 'tr' ? 'Yurt Dışı' : 'Abroad'}
            </button>
            {activeScope.type === 'abroadCountry' && ABROAD_COUNTRY_BY_ID[activeScope.countryId] && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="px-2 py-1 bg-[#090A0F] text-white">
                  {lang === 'tr'
                    ? ABROAD_COUNTRY_BY_ID[activeScope.countryId].nameTr
                    : ABROAD_COUNTRY_BY_ID[activeScope.countryId].nameEn}
                </span>
              </>
            )}
          </>
        )}

        {selectedProvResult && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <button
              onClick={() => {
                setActiveScope({ type: 'province', ilId: selectedProvResult.id });
              }}
              className={`px-2 py-1 border transition-colors ${
                (activeScope.type === 'province' ||
                  (activeScope.type === 'district' && selectedProvResult.districtIds.length <= 1)) &&
                !selectedIlceResult
                  ? 'bg-[#090A0F] text-white border-[#090A0F]'
                  : 'border-transparent text-slate-700 hover:border-[#090A0F]'
              }`}
            >
              <span className="font-mono">{selectedProvResult.id}</span> · {selectedProvResult.name}
              {electionMode === 'parliamentary' ? ` (${selectedProvResult.mpCount} MV)` : ''}
            </button>
          </>
        )}

        {electionMode === 'parliamentary' &&
          activeScope.type === 'district' &&
          selectedProvResult &&
          selectedProvResult.districtIds.length > 1 && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="px-2 py-1 bg-[#090A0F] text-white">{selectedDistrictName}</span>
            </>
          )}

        {selectedIlceResult && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="px-2 py-1 bg-[#090A0F] text-white">{selectedIlceResult.name}</span>
          </>
        )}

        {ilceDrilldownEnabled && selectedProvResult && !zoomedProvinceId && (
          <button
            onClick={() => setZoomedProvinceId(selectedProvResult.id)}
            className="ml-2 studio-btn px-2.5 py-1 text-micro"
          >
            <ZoomIn className="w-3 h-3" />
            <span>{lang === 'tr' ? 'İlçe sınırlarına yakınlaş' : 'Zoom to districts'}</span>
          </button>
        )}

        {zoomedProvinceId && (
          <div className="ml-1 inline-flex items-center gap-1">
            <div className="inline-flex border border-[#090A0F] bg-white">
              <button
                type="button"
                onClick={() => {
                  const prev = stepPlateCode(zoomedProvinceId, -1, provCount);
                  setZoomedProvinceId(prev);
                  setActiveScope({ type: 'province', ilId: prev });
                }}
                className="px-1.5 py-1 hover:bg-[#090A0F] hover:text-white transition-colors flex items-center gap-0.5 text-micro font-mono font-bold"
                title={lang === 'tr' ? 'Önceki plaka (←)' : 'Previous plate (←)'}
              >
                <ChevronLeft className="w-3 h-3" />
                <span>{stepPlateCode(zoomedProvinceId, -1, provCount)}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = stepPlateCode(zoomedProvinceId, 1, provCount);
                  setZoomedProvinceId(next);
                  setActiveScope({ type: 'province', ilId: next });
                }}
                className="px-1.5 py-1 border-l border-[#090A0F] hover:bg-[#090A0F] hover:text-white transition-colors flex items-center gap-0.5 text-micro font-mono font-bold"
                title={lang === 'tr' ? 'Sonraki plaka (→)' : 'Next plate (→)'}
              >
                <span>{stepPlateCode(zoomedProvinceId, 1, provCount)}</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <button
              onClick={() => setZoomedProvinceId(null)}
              className="studio-btn px-2.5 py-1 text-micro"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{lang === 'tr' ? 'Tüm Türkiye haritası' : 'All Turkey map'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Right Toolbar: Layer Toggle + Round Switch + Color Mode */}
      <div className="flex flex-wrap items-center gap-2 text-body">
        {electionMode === 'presidential' && hasRunoff && (
          <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-micro font-bold">
            {(['round1', 'round2'] as const).map((rv, idx) => (
              <button
                key={rv}
                onClick={() => setPresRoundView(rv)}
                className={`px-2.5 py-1 transition-colors ${
                  idx > 0 ? 'border-l border-[#090A0F]' : ''
                } ${
                  presRoundView === rv
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {rv === 'round1'
                  ? lang === 'tr'
                    ? '1. Tur'
                    : 'Round 1'
                  : lang === 'tr'
                  ? '2. Tur'
                  : 'Round 2'}
              </button>
            ))}
          </div>
        )}

        {isWorldView ? (
          <div className="studio-dark-surface inline-flex items-center gap-2 border-[1.5px] border-[#090A0F] bg-[#090A0F] text-white px-2.5 py-1 text-micro font-bold">
            <Globe2 className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'Yurt Dışı & Gümrük' : 'Abroad & Customs'}</span>
            <button
              type="button"
              onClick={() => {
                setActiveScope({ type: 'national' });
                setMapLayer(electionMode === 'parliamentary' ? '87_district' : '81_il');
              }}
              className="ml-1 px-1.5 py-0.5 bg-white text-[#090A0F] hover:bg-slate-200 transition-colors"
            >
              {lang === 'tr' ? 'Türkiye Haritası' : 'Turkey Map'}
            </button>
          </div>
        ) : (
          <div className="inline-flex flex-wrap border-[1.5px] border-[#090A0F] bg-white text-micro font-medium">
            {layerOptions.map(([lKey, label], idx) => (
              <button
                key={lKey}
                onClick={() => {
                  setMapLayer(lKey);
                  if (lKey !== '973_ilce') setZoomedProvinceId(null);
                }}
                className={`px-2 sm:px-2.5 py-1.5 sm:py-1 transition-colors flex items-center gap-1 ${
                  idx > 0 ? 'border-l border-[#090A0F]' : ''
                } ${
                  mapLayer === lKey && !zoomedProvinceId
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}

        <select
          value={mapColorMode}
          onChange={(e) => setMapColorMode(e.target.value as MapColorMode)}
          className="studio-input border-[#090A0F] px-2.5 py-1 text-micro font-medium text-[#090A0F] cursor-pointer"
        >
          <option value="leader">
            {electionMode === 'presidential'
              ? lang === 'tr'
                ? 'Kazanan aday'
                : 'Leading candidate'
              : t.colorLeader}
          </option>
          <option value="runner_up">
            {electionMode === 'presidential'
              ? lang === 'tr'
                ? 'İkinci aday'
                : 'Runner-up candidate'
              : lang === 'tr'
              ? 'İkinci parti'
              : 'Runner-up party'}
          </option>
          {electionMode === 'parliamentary' && <option value="alliance">{t.colorAlliance}</option>}
          {(electionMode === 'local' ||
            electionMode === 'parliamentary' ||
            Boolean(activeArchiveId)) && (
            <option value="flips">
              {electionMode === 'local'
                ? referenceBaseline === 'current'
                  ? lang === 'tr'
                    ? 'Mevcut yönetimden el değiştirenler'
                    : 'Flipped from current control'
                  : lang === 'tr'
                  ? `${referenceYear ?? 2024}'ten el değiştirenler`
                  : `Flipped from ${referenceYear ?? 2024}`
                : !activeArchiveId && electionMode === 'parliamentary'
                ? lang === 'tr'
                  ? "2023'ten el değiştirenler"
                  : 'Flipped from 2023'
                : lang === 'tr'
                ? `${compareLabel}'e göre el değiştirenler`
                : `Flipped vs ${compareLabel}`}
            </option>
          )}
          <option value="margin">{lang === 'tr' ? 'Başa baş / Fark' : 'Battleground margin'}</option>
          <option value="party_share">
            {electionMode === 'presidential'
              ? lang === 'tr'
                ? 'Aday yoğunluğu'
                : 'Candidate heatmap'
              : lang === 'tr'
              ? 'Parti yoğunluğu'
              : 'Party heatmap'}
          </option>
          {(electionMode === 'parliamentary' || activePresBaseRound) && (
            <option value="swing">{lang === 'tr' ? 'Salınım (±pp)' : 'Swing (±pp)'}</option>
          )}
          <option value="turnout">{t.colorTurnout}</option>
        </select>

        {(mapColorMode === 'party_share' ||
          (mapColorMode === 'swing' &&
            (electionMode === 'parliamentary' || activePresBaseRound))) && (
          <select
            value={mapColorMode === 'party_share' ? effectiveFocusId : mapFocusEntityId || ''}
            onChange={(e) => setMapFocusEntityId(e.target.value || null)}
            className="studio-input border-[#090A0F] px-2 py-1 text-micro font-bold text-[#090A0F] cursor-pointer"
            title={lang === 'tr' ? 'Haritada odaklanılacak parti/aday' : 'Focus party/candidate'}
          >
            {mapColorMode === 'swing' && (
              <option value="">{lang === 'tr' ? 'En büyük artış' : 'Top positive swing'}</option>
            )}
            {focusEntityList.map((e) => (
              <option key={e.id} value={e.id}>
                {e.shortName}
              </option>
            ))}
          </select>
        )}

        {!isWorldView && (
          <button
            type="button"
            onClick={() => setMultiSelectMode(!multiSelectMode)}
            className={`px-2.5 py-1 border-[1.5px] border-[#090A0F] text-micro font-bold flex items-center gap-1.5 transition-colors ${
              multiSelectMode || selectionCount > 0
                ? 'bg-[#090A0F] text-white'
                : 'bg-white text-[#090A0F] hover:bg-slate-100'
            }`}
            title={
              lang === 'tr'
                ? 'Çoklu il/ilçe seçim aracını aç/kapat (veya Shift+Tıkla)'
                : 'Toggle multi-select mode for provinces/districts (or Shift+Click)'
            }
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>
              {lang === 'tr' ? 'Çoklu Seçim' : 'Multi-Select'}
              {selectionCount > 0 ? ` (${selectionCount})` : ''}
            </span>
          </button>
        )}

        {!isWorldView && onOpenCustomProvinces && (
          <button
            type="button"
            onClick={onOpenCustomProvinces}
            className={`px-2.5 py-1 border-[1.5px] border-[#090A0F] text-micro font-bold flex items-center gap-1.5 transition-colors ${
              customProvinceCount > 0
                ? 'bg-[#090A0F] text-white'
                : 'bg-white text-[#090A0F] hover:bg-slate-100'
            }`}
            title={
              lang === 'tr'
                ? 'İlçelerden yeni il oluştur veya illeri birleştir (600 MV YSK ile yeniden dağıtılır)'
                : 'Create new provinces from ilçeler or merge provinces (600 MPs reapportioned via YSK)'
            }
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {lang === 'tr' ? 'İl Düzenle' : 'Edit Provs'}
              {customProvinceCount > 0 ? ` (${provCount})` : ''}
            </span>
          </button>
        )}

        {!isWorldView &&
          ilceDrilldownEnabled &&
          electionMode === 'parliamentary' &&
          onToggleBrushMode &&
          (brushMode || customProvinceCount > 0) && (
            <button
              type="button"
              onClick={onToggleBrushMode}
              className={`px-2.5 py-1 border-[1.5px] border-[#090A0F] text-micro font-bold flex items-center gap-1.5 transition-colors ${
                brushMode
                  ? 'bg-[#090A0F] text-white'
                  : 'bg-white text-[#090A0F] hover:bg-slate-100'
              }`}
              title={
                lang === 'tr'
                  ? 'Haritada ilçeleri tıklayarak seçim çevrelerine boya'
                  : 'Paint ilçeler directly into constituencies on the map'
              }
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'Boya' : 'Brush'}</span>
            </button>
          )}

        <div ref={viewMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setViewMenuOpen((o) => !o)}
            aria-expanded={viewMenuOpen}
            aria-haspopup="menu"
            className={`px-2.5 py-1 border-[1.5px] border-[#090A0F] text-micro font-medium flex items-center gap-1.5 transition-colors ${
              viewMenuOpen
                ? 'bg-[#090A0F] text-white studio-dark-surface hover:bg-slate-800'
                : 'bg-white text-[#090A0F] hover:bg-slate-100'
            }`}
            title={
              lang === 'tr'
                ? 'Harita görünüm ayarları ve PNG dışa aktarma'
                : 'Map display options and PNG export'
            }
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{lang === 'tr' ? 'Görünüm' : 'View'}</span>
            {hasCustomViewSettings && (
              <span
                className={`w-1.5 h-1.5 shrink-0 ${
                  viewMenuOpen ? 'bg-amber-400' : 'bg-amber-500'
                }`}
              />
            )}
            <ChevronDown
              className={`w-3 h-3 transition-transform ${viewMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {viewMenuOpen && (
            <div
              role="menu"
              className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-64 bg-white border-[1.5px] border-[#090A0F] shadow-[4px_4px_0px_rgba(9,10,15,0.16)] z-40 py-1"
            >
              <div className="px-3 pt-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                {lang === 'tr' ? 'Harita Görünümü' : 'Map Display'}
              </div>

              {canShowSeatCircles && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={showSeatCircles}
                  onClick={() => setShowSeatCircles((s) => !s)}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-micro font-medium text-[#090A0F] hover:bg-slate-100 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <CircleDot className="w-3.5 h-3.5 text-slate-500" />
                    <span>{lang === 'tr' ? 'MV daireleri' : 'Seat circles'}</span>
                  </span>
                  <span
                    className={`w-3.5 h-3.5 border-[1.5px] flex items-center justify-center shrink-0 ${
                      showSeatCircles
                        ? 'bg-[#090A0F] border-[#090A0F] text-white'
                        : 'border-slate-400 bg-white'
                    }`}
                  >
                    {showSeatCircles && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                  </span>
                </button>
              )}

              <div className="px-3 py-2 flex items-center justify-between gap-2 text-micro">
                <span className="font-medium text-[#090A0F] whitespace-nowrap">
                  {lang === 'tr' ? 'Sonuç kartı' : 'Hover card'}
                </span>
                <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setHoverDockedCorner(false)}
                    className={`px-2 py-0.5 flex items-center gap-1 transition-colors ${
                      !hoverDockedCorner
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    <MousePointer2 className="w-3 h-3" />
                    <span>{lang === 'tr' ? 'İmleçte' : 'Cursor'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHoverDockedCorner(true)}
                    className={`px-2 py-0.5 border-l border-[#090A0F] flex items-center gap-1 transition-colors ${
                      hoverDockedCorner
                        ? 'bg-[#090A0F] text-white'
                        : 'text-[#090A0F] hover:bg-slate-100'
                    }`}
                  >
                    <Pin className="w-3 h-3" />
                    <span>{lang === 'tr' ? 'Köşe' : 'Docked'}</span>
                  </button>
                </div>
              </div>

              <div className="my-1 border-t border-slate-200" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleExportPng();
                  setViewMenuOpen(false);
                }}
                disabled={!isMapReady}
                className="w-full px-3 py-2 flex items-center gap-2 text-left text-micro font-medium text-[#090A0F] hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:pointer-events-none"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'tr' ? 'Haritayı PNG indir' : 'Export map as PNG'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
