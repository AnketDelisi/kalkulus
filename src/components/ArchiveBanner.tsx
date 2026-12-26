import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  History,
  Landmark,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  ARCHIVE_ELECTIONS,
  ARCHIVE_ELECTION_LIST,
} from '../data/archiveRegistry';
import { loadRawBaseline } from '../data/baselineCache';
import { useElectionStore } from '../store/useElectionStore';
import { ArchiveCategory, ArchiveComparisonRef, ArchiveElectionId } from '../types/election';
import { archiveFamily } from '../utils/archiveCompare';

const CATEGORY_PILLS: Array<{
  key: ArchiveCategory | 'all';
  labelTr: string;
  labelEn: string;
}> = [
  { key: 'all', labelTr: 'Tümü', labelEn: 'All' },
  { key: 'general', labelTr: 'Genel', labelEn: 'General' },
  { key: 'senate', labelTr: 'Senato', labelEn: 'Senate' },
  { key: 'presidential', labelTr: 'CB', labelEn: 'Pres.' },
  { key: 'local', labelTr: 'Yerel', labelEn: 'Local' },
  { key: 'referendum', labelTr: 'Ref.', labelEn: 'Ref.' },
];

const POPOVER_COLUMNS: Array<{
  cat: ArchiveCategory;
  titleTr: string;
  titleEn: string;
}> = [
  { cat: 'general', titleTr: 'Genel Seçimler', titleEn: 'General Elections' },
  { cat: 'senate', titleTr: 'Cumhuriyet Senatosu', titleEn: 'Senate (1961–79)' },
  { cat: 'presidential', titleTr: 'Cumhurbaşkanlığı', titleEn: 'Presidential' },
  { cat: 'local', titleTr: 'Yerel Seçimler', titleEn: 'Local Elections' },
  { cat: 'referendum', titleTr: 'Referandumlar', titleEn: 'Referendums' },
];

export const ArchiveBanner: React.FC = () => {
  const {

    lang,
    activeArchiveId,
    archiveWhatIfParl,
    archiveComparisonId,
    archiveLoading,
    electionMode,
    enterArchiveElection,
    setArchiveComparisonId,
    stepArchiveElection,
    exitArchiveMode,
} = useElectionStore(
  useShallow((s) => ({
    lang: s.lang,
    activeArchiveId: s.activeArchiveId,
    archiveWhatIfParl: s.archiveWhatIfParl,
    archiveComparisonId: s.archiveComparisonId,
    archiveLoading: s.archiveLoading,
    electionMode: s.electionMode,
    enterArchiveElection: s.enterArchiveElection,
    setArchiveComparisonId: s.setArchiveComparisonId,
    stepArchiveElection: s.stepArchiveElection,
    exitArchiveMode: s.exitArchiveMode,
  }))
);

  const [categoryFilter, setCategoryFilter] = useState<ArchiveCategory | 'all'>('all');
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2>(1);
  const [showTimeline, setShowTimeline] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activeArchiveId) return;
    const activeCat = ARCHIVE_ELECTIONS[activeArchiveId]?.category;
    if (categoryFilter !== 'all' && activeCat && activeCat !== categoryFilter) {
      setCategoryFilter('all');
    }
  }, [activeArchiveId, categoryFilter]);

  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [popoverOpen]);

  const filteredList = useMemo(
    () =>
      categoryFilter === 'all'
        ? ARCHIVE_ELECTION_LIST
        : ARCHIVE_ELECTION_LIST.filter((opt) => opt.category === categoryFilter),
    [categoryFilter]
  );

  // Chronological oldest -> newest track for Time-Lapse playback & scrubber
  const playTrack = useMemo(() => {
    const targetCat =
      categoryFilter === 'all' && activeArchiveId
        ? ARCHIVE_ELECTIONS[activeArchiveId]?.category
        : categoryFilter;
    const list =
      targetCat && targetCat !== 'all'
        ? ARCHIVE_ELECTION_LIST.filter((opt) => opt.category === targetCat)
        : ARCHIVE_ELECTION_LIST;
    return [...list].reverse();
  }, [categoryFilter, activeArchiveId]);

  const playIdx = activeArchiveId
    ? playTrack.findIndex((o) => o.id === activeArchiveId)
    : -1;

  // Stop playback when leaving archive mode
  useEffect(() => {
    if (!activeArchiveId && isPlaying) {
      setIsPlaying(false);
    }
  }, [activeArchiveId, isPlaying]);

  // Prefetch next baseline & advance timer during Time-Lapse playback
  useEffect(() => {
    if (!isPlaying || !activeArchiveId || archiveLoading || playTrack.length <= 1) return;
    const nextIdx = playIdx >= 0 ? playIdx + 1 : 0;
    if (nextIdx >= playTrack.length) {
      setIsPlaying(false);
      return;
    }
    const nextOpt = playTrack[nextIdx];
    void loadRawBaseline(nextOpt.baselineKey);
    const delayMs = playSpeed === 2 ? 750 : 1450;
    const timer = window.setTimeout(() => {
      void enterArchiveElection(nextOpt.id, nextOpt.supportsWhatIfParl ? archiveWhatIfParl : false);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeArchiveId, archiveLoading, playTrack, playIdx, playSpeed, archiveWhatIfParl, enterArchiveElection]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (playTrack.length <= 1) return;
    setPopoverOpen(false);
    setShowTimeline(true);
    if (playIdx === -1 || playIdx >= playTrack.length - 1) {
      const first = playTrack[0];
      void enterArchiveElection(first.id, first.supportsWhatIfParl ? archiveWhatIfParl : false);
    }
    setIsPlaying(true);
  };

  if (!activeArchiveId) return null;
  const activeCfg = ARCHIVE_ELECTIONS[activeArchiveId];
  const curIdx = filteredList.findIndex((o) => o.id === activeArchiveId);
  const canStepOlder = curIdx >= 0 && curIdx + 1 < filteredList.length;
  const canStepNewer = curIdx > 0;

  const activeFamily = archiveWhatIfParl ? 'parliamentary' : archiveFamily(activeCfg);
  const comparableOptions = ARCHIVE_ELECTION_LIST.filter((opt) => {
    if (opt.id === activeArchiveId) return false;
    if (electionMode === 'local') {
      return opt.defaultMode === 'local';
    }
    if (activeFamily === 'presidential') {
      return opt.defaultMode === 'presidential';
    }
    return opt.defaultMode === 'parliamentary' || opt.supportsWhatIfParl;
  });

  const selectElection = (opt: (typeof ARCHIVE_ELECTION_LIST)[number]) => {
    setPopoverOpen(false);
    void enterArchiveElection(opt.id, opt.supportsWhatIfParl ? archiveWhatIfParl : false);
  };

  return (
    <div
      ref={containerRef}
      className="mb-4 studio-panel px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 relative"
    >
      {/* Left Cluster: Monochrome Badge, Category Tabs, Chronological Stepper + Active Election Popover Trigger */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5 text-micro font-mono font-bold uppercase tracking-wider text-[#090A0F]">
          <History className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'tr' ? 'Arşiv' : 'Archive'}</span>
        </div>

        {/* Category Filter Tabs */}
        <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white">
          {CATEGORY_PILLS.map((pill, idx) => {
            const active = categoryFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setCategoryFilter(pill.key)}
                className={`px-2 py-1 text-micro font-semibold transition-colors ${
                  idx > 0 ? 'border-l border-[#090A0F]' : ''
                } ${
                  active ? 'bg-[#090A0F] text-white' : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lang === 'tr' ? pill.labelTr : pill.labelEn}
              </button>
            );
          })}
        </div>

        {/* Chronological Stepper + Popover Trigger */}
        <div className="inline-flex items-center border-[1.5px] border-[#090A0F] bg-white">
          <button
            type="button"
            disabled={archiveLoading || !canStepOlder}
            onClick={() => void stepArchiveElection(-1, categoryFilter)}
            title={
              lang === 'tr'
                ? 'Önceki (daha eski) seçime geç (Kısayol: [ )'
                : 'Step to older election (Shortcut: [ )'
            }
            aria-label={lang === 'tr' ? 'Önceki seçim' : 'Older election'}
            className="px-2 py-1 text-[#090A0F] hover:bg-slate-100 disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={archiveLoading}
            aria-expanded={popoverOpen}
            onClick={() => setPopoverOpen((o) => !o)}
            className={`px-2.5 py-1 border-l border-r border-[#090A0F] inline-flex items-center gap-1.5 text-micro font-bold transition-colors whitespace-nowrap ${
              popoverOpen
                ? 'bg-[#090A0F] text-white'
                : 'bg-white text-[#090A0F] hover:bg-slate-100'
            }`}
          >
            <span>{lang === 'tr' ? activeCfg.shortLabelTr : activeCfg.shortLabelEn}</span>
            <span
              className={`hidden md:inline font-mono font-normal ${
                popoverOpen ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              · {lang === 'tr' ? activeCfg.dateLabelTr : activeCfg.dateLabelEn}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                popoverOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <button
            type="button"
            disabled={archiveLoading || !canStepNewer}
            onClick={() => {
              setIsPlaying(false);
              void stepArchiveElection(1, categoryFilter);
            }}
            title={
              lang === 'tr'
                ? 'Sonraki (daha yeni) seçime geç (Kısayol: ] )'
                : 'Step to newer election (Shortcut: ] )'
            }
            aria-label={lang === 'tr' ? 'Sonraki seçim' : 'Newer election'}
            className="px-2 py-1 text-[#090A0F] hover:bg-slate-100 disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 75-Year Time-Lapse Play / Pause + Speed */}
        {playTrack.length > 1 && (
          <div className="inline-flex items-center border-[1.5px] border-[#090A0F] bg-white">
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`px-2 py-1 inline-flex items-center gap-1 text-micro font-bold transition-colors ${
                isPlaying ? 'bg-[#090A0F] text-white' : 'text-[#090A0F] hover:bg-slate-100'
              }`}
              title={
                lang === 'tr'
                  ? 'Zaman Tüneli (seçimleri kronolojik oynat)'
                  : 'Time-Lapse (play elections chronologically)'
              }
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {isPlaying
                  ? lang === 'tr'
                    ? 'Duraklat'
                    : 'Pause'
                  : lang === 'tr'
                  ? 'Oynat'
                  : 'Play'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPlaySpeed((s) => (s === 1 ? 2 : 1))}
              className="px-1.5 py-1 border-l border-[#090A0F] text-[10px] font-mono font-bold text-[#090A0F] hover:bg-slate-100"
              title={lang === 'tr' ? 'Oynatma hızı' : 'Playback speed'}
            >
              {playSpeed}x
            </button>
          </div>
        )}
      </div>

      {/* Right Cluster: Compare, Optional Local What-If Toggle, Reset & Exit */}
      <div className="flex flex-wrap items-center gap-1.5 ml-auto">
        {comparableOptions.length > 0 && (
          <div className="inline-flex items-center gap-1.5 border-[1.5px] border-[#090A0F] bg-white px-2 py-1 text-micro">
            <GitCompareArrows className="w-3.5 h-3.5 text-[#090A0F] shrink-0" />
            <span className="text-slate-500 font-mono hidden sm:inline">
              {lang === 'tr' ? 'Karşılaştır:' : 'Compare:'}
            </span>
            <select
              value={archiveComparisonId || 'self'}
              disabled={archiveLoading}
              onChange={(e) =>
                void setArchiveComparisonId(e.target.value as ArchiveComparisonRef)
              }
              className="bg-transparent text-[#090A0F] font-bold focus:outline-none cursor-pointer pr-1"
            >
              <option value="self">
                {lang === 'tr' ? 'Resmi Sonuç (Kendi Bazı)' : 'Official Result (Self)'}
              </option>
              {comparableOptions.map((opt) => (
                <option key={opt.id} value={opt.id as ArchiveElectionId}>
                  {lang === 'tr' ? `${opt.shortLabelTr}'e göre` : `vs ${opt.shortLabelEn}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {activeCfg?.supportsWhatIfParl && (
          <button
            type="button"
            disabled={archiveLoading}
            onClick={() => void enterArchiveElection(activeArchiveId, !archiveWhatIfParl)}
            className={
              archiveWhatIfParl
                ? 'studio-btn-solid inline-flex items-center gap-1.5 px-2.5 py-1 text-micro'
                : 'studio-btn px-2.5 py-1 text-micro'
            }
            title={
              lang === 'tr'
                ? `${activeCfg.year} yerel meclis oylarıyla 600 MV D’Hondt dağılımını simüle et`
                : `Simulate 600-MP D’Hondt allocation on ${activeCfg.year} local council votes`
            }
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>
              {lang === 'tr' ? "Ya MV Olsaydı? (D'Hondt)" : "What-If 600 MPs (D'Hondt)"}
            </span>
          </button>
        )}

        <button
          type="button"
          disabled={archiveLoading}
          onClick={() => void enterArchiveElection(activeArchiveId, archiveWhatIfParl)}
          className="studio-btn px-2.5 py-1 text-micro"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{lang === 'tr' ? 'Sıfırla' : 'Reset'}</span>
        </button>

        <button
          type="button"
          onClick={exitArchiveMode}
          className="studio-btn-solid inline-flex items-center gap-1.5 px-2.5 py-1 text-micro"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === 'tr' ? 'Güncel Senaryo' : 'Exit Archive'}</span>
        </button>
      </div>

      {/* Compact Time-Lapse Year Scrubber Strip */}
      {(showTimeline || isPlaying) && playTrack.length > 1 && (
        <div className="w-full pt-2 mt-0.5 border-t border-slate-200 flex items-center gap-1 overflow-x-auto pb-0.5">
          {playTrack.map((opt) => {
            const active = opt.id === activeArchiveId;
            return (
              <button
                key={`tl-${opt.id}`}
                type="button"
                disabled={archiveLoading && !active}
                onClick={() => {
                  setIsPlaying(false);
                  void enterArchiveElection(opt.id, opt.supportsWhatIfParl ? archiveWhatIfParl : false);
                }}
                className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-[#090A0F] text-white border-[#090A0F]'
                    : 'bg-white text-slate-600 border-slate-300 hover:border-[#090A0F] hover:text-[#090A0F]'
                }`}
                title={lang === 'tr' ? opt.dateLabelTr : opt.dateLabelEn}
              >
                {opt.deltaLabelTr === '2015 H'
                  ? '15H'
                  : opt.deltaLabelTr === '2015 K'
                  ? '15K'
                  : opt.deltaLabelTr === '2023 1.T'
                  ? '23-1'
                  : opt.deltaLabelTr === '2023 2.T'
                  ? '23-2'
                  : opt.year}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setShowTimeline(false);
            }}
            className="ml-auto px-1.5 py-0.5 text-[10px] text-slate-500 hover:text-[#090A0F] shrink-0"
            aria-label={lang === 'tr' ? 'Zaman şeridini gizle' : 'Hide timeline'}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Categorized 4-Column Archive Election Grid Popover */}
      {popoverOpen && (
        <div
          role="dialog"
          aria-label={lang === 'tr' ? 'Geçmiş Seçim Arşivi' : 'Past Election Archive'}
          className="absolute left-0 right-0 top-full mt-1.5 z-40 studio-panel p-3 sm:p-4 bg-white"
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-200">
            <div className="eyebrow">
              {lang === 'tr'
                ? 'Seçim Arşivi (1950–2024)'
                : 'Election Archive (1950–2024)'}
            </div>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="studio-btn p-1"
              aria-label={lang === 'tr' ? 'Kapat' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {categoryFilter === 'all' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {POPOVER_COLUMNS.map((col) => {
                const items = ARCHIVE_ELECTION_LIST.filter((opt) => opt.category === col.cat);
                return (
                  <div key={col.cat} className="flex flex-col gap-1.5">
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1">
                      {lang === 'tr' ? col.titleTr : col.titleEn}
                    </div>
                    <div className="flex flex-col gap-1 max-h-[420px] overflow-y-auto pr-0.5">
                      {items.map((opt) => {
                        const active = activeArchiveId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={archiveLoading}
                            onClick={() => selectElection(opt)}
                            className={`w-full text-left px-2.5 py-1.5 border transition-colors flex items-center justify-between gap-2 ${
                              active
                                ? 'bg-[#090A0F] text-white border-[#090A0F]'
                                : 'bg-white text-[#090A0F] border-slate-300 hover:border-[#090A0F] hover:bg-slate-50'
                            }`}
                          >
                            <span className="text-micro font-bold">
                              {lang === 'tr' ? opt.shortLabelTr : opt.shortLabelEn}
                            </span>
                            <span
                              className={`text-[10px] font-mono truncate ${
                                active ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {lang === 'tr' ? opt.dateLabelTr : opt.dateLabelEn}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {filteredList.map((opt) => {
                const active = activeArchiveId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={archiveLoading}
                    onClick={() => selectElection(opt)}
                    className={`text-left px-2.5 py-1.5 border transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#090A0F] text-white border-[#090A0F]'
                        : 'bg-white text-[#090A0F] border-slate-300 hover:border-[#090A0F] hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-micro font-bold">
                      {lang === 'tr' ? opt.shortLabelTr : opt.shortLabelEn}
                    </span>
                    <span
                      className={`text-[10px] font-mono truncate ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {lang === 'tr' ? opt.dateLabelTr : opt.dateLabelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
