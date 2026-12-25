import React, { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useElectionStore } from '../store/useElectionStore';
import { renderShareOgPngBase64 } from '../utils/ogCardRenderer';
import {
  type ElectionNightActiveAgency,
  type ElectionNightAgency,
  type ElectionNightChartScope,
  type ElectionNightRow,
  type ReportingOrderProfile,
  computeElectionNightScopedSeries,
  computeElectionNightSnapshot,
  computeElectionNightTimeline,
  formatElectionNightClock,
  prepareElectionNightContext,
} from '../utils/electionNightEngine';
import { NightBroadcastBar } from './night/NightBroadcastBar';
import { NightMapPanel } from './night/NightMapPanel';
import { NightModeHero } from './night/NightModeHero';
import { NightShareChart } from './night/NightShareChart';
import {
  type NightBiggestSwingRow,
  NightBiggestSwingsTable,
  NightNewsFeed,
  NightPinnedProvinceCard,
  NightWatchlistGrid,
} from './night/NightWatchlistAndFeed';

type LeftDeckTab = 'chart' | 'watchlist' | 'swings';
type RightRailTab = 'feed' | 'province';

export const ElectionNightStudio: React.FC = () => {
  const {
    lang,
    activeArchiveId,
    electionMode,
    parties,
    presCandidates,
    presRoundView,
    dhondtMode,
    thresholdPct,
    majorityBonus,
    jointListRules,
    projection,
    official2023Projection,
    presidentialProjection,
    localProjection,
  } = useElectionStore(
    useShallow((s) => ({
      lang: s.lang,
      activeArchiveId: s.activeArchiveId,
      electionMode: s.electionMode,
      parties: s.parties,
      presCandidates: s.presCandidates,
      presRoundView: s.presRoundView,
      dhondtMode: s.dhondtMode,
      thresholdPct: s.thresholdPct,
      majorityBonus: s.majorityBonus,
      jointListRules: s.jointListRules,
      projection: s.projection,
      official2023Projection: s.official2023Projection,
      presidentialProjection: s.presidentialProjection,
      localProjection: s.localProjection,
    }))
  );

  // Start right after 18:30 YSK ban lift so live data is visible immediately
  const [timelinePct, setTimelinePct] = useState<number>(5);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2 | 5>(2);
  const [agency, setAgency] = useState<ElectionNightAgency>('aa');
  const [orderProfile, setOrderProfile] = useState<ReportingOrderProfile>('rural_first');
  const [pinnedIlId, setPinnedIlId] = useState<string | null>(null);
  const [pinnedIlceId, setPinnedIlceId] = useState<string | null>(null);
  const [chartScopeMode, setChartScopeMode] = useState<'auto' | 'national'>('auto');
  const [leftTab, setLeftTab] = useState<LeftDeckTab>('chart');
  const [rightTab, setRightTab] = useState<RightRailTab>('feed');
  const [dropMode, setDropMode] = useState<'stream' | 'batch'>('stream');
  const [obsFullscreen, setObsFullscreen] = useState<boolean>(false);
  const [hideChromeInObs, setHideChromeInObs] = useState<boolean>(false);

  useEffect(() => {
    if (!obsFullscreen) {
      setHideChromeInObs(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setObsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [obsFullscreen]);

  // Director keyboard shortcuts (Space play/pause, arrows ±5%, F fullscreen, H hide chrome in OBS)
  useEffect(() => {
    const onDirectorKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target?.isContentEditable) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setTimelinePct((prev) => (prev >= 100 ? 0 : prev));
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setTimelinePct((prev) => Math.max(-15, prev - 5));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setTimelinePct((prev) => Math.min(100, prev + 5));
      } else if (e.key === 'f' || e.key === 'F') {
        setObsFullscreen((v) => !v);
      } else if ((e.key === 'h' || e.key === 'H') && obsFullscreen) {
        setHideChromeInObs((v) => !v);
      }
    };
    window.addEventListener('keydown', onDirectorKey);
    return () => window.removeEventListener('keydown', onDirectorKey);
  }, [obsFullscreen]);

  // Clear pinned province/ilçe when switching historical archives so stale IDs never linger
  useEffect(() => {
    setPinnedIlId(null);
    setPinnedIlceId(null);
    setChartScopeMode('auto');
    setRightTab('feed');
  }, [activeArchiveId]);

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = dropMode === 'batch' ? 900 : 100;
    const step = dropMode === 'batch' ? speed * 2.2 : speed * 0.45;
    const timer = window.setInterval(() => {
      setTimelinePct((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return Math.min(100, Number((prev + step).toFixed(1)));
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, dropMode]);

  const handleSelectPinnedIl = (ilId: string | null, ilceId?: string | null) => {
    setPinnedIlId(ilId);
    setPinnedIlceId(ilId ? ilceId ?? null : null);
    setChartScopeMode('auto');
    setRightTab(ilId ? 'province' : 'feed');
  };

  const handleSelectIlce = (ilceId: string | null) => {
    setPinnedIlceId(ilceId);
    setChartScopeMode('auto');
  };

  const clockInfo = useMemo(() => formatElectionNightClock(timelinePct), [timelinePct]);
  const effectivePct = clockInfo.isBanActive ? 0 : Math.max(0, timelinePct);
  const activeEngineAgency: ElectionNightActiveAgency = agency === 'compare' ? 'aa' : agency;

  const preparedContext = useMemo(
    () =>
      prepareElectionNightContext({
        electionMode,
        parties,
        presCandidates,
        presRoundView,
        projection,
        presidentialProjection,
        localProjection,
      }),
    [
      electionMode,
      parties,
      presCandidates,
      presRoundView,
      projection,
      presidentialProjection,
      localProjection,
    ]
  );

  const engineBaseInput = useMemo(
    () => ({
      orderProfile,
      agency: activeEngineAgency,
      electionMode,
      parties,
      presCandidates,
      presRoundView,
      dhondtMode,
      thresholdPct,
      majorityBonus,
      jointListRules,
      prepared: preparedContext,
      projection,
      presidentialProjection,
      localProjection,
    }),
    [
      orderProfile,
      activeEngineAgency,
      electionMode,
      parties,
      presCandidates,
      presRoundView,
      dhondtMode,
      thresholdPct,
      majorityBonus,
      jointListRules,
      preparedContext,
      projection,
      presidentialProjection,
      localProjection,
    ]
  );

  const snapshot = useMemo(
    () => computeElectionNightSnapshot({ ...engineBaseInput, progressPct: effectivePct }),
    [engineBaseInput, effectivePct]
  );

  const needDualSnapshots = agency === 'compare' || pinnedIlId !== null;
  const aaSnapshot = useMemo(() => {
    if (!needDualSnapshots) return null;
    if (activeEngineAgency === 'aa') return snapshot;
    return computeElectionNightSnapshot({
      ...engineBaseInput,
      agency: 'aa',
      includeIlceLeaders: false,
      progressPct: effectivePct,
    });
  }, [needDualSnapshots, activeEngineAgency, snapshot, engineBaseInput, effectivePct]);

  const ankaSnapshot = useMemo(() => {
    if (!needDualSnapshots) return null;
    if (activeEngineAgency === 'anka') return snapshot;
    return computeElectionNightSnapshot({
      ...engineBaseInput,
      agency: 'anka',
      includeIlceLeaders: false,
      progressPct: effectivePct,
    });
  }, [needDualSnapshots, activeEngineAgency, snapshot, engineBaseInput, effectivePct]);

  const includeCompareSeries = agency === 'compare';

  const timeline = useMemo(
    () => computeElectionNightTimeline(engineBaseInput, includeCompareSeries),
    [engineBaseInput, includeCompareSeries]
  );

  const provNameById = useMemo(() => {
    const src =
      electionMode === 'presidential'
        ? presidentialProjection.round1.provinceResults
        : electionMode === 'local'
        ? localProjection.provinceResults
        : projection.provinceResults;
    const m: Record<string, string> = {};
    for (const [id, p] of Object.entries(src)) m[id] = p.name;
    return m;
  }, [electionMode, projection, presidentialProjection, localProjection]);

  const districtNameById = useMemo(() => {
    const m: Record<string, string> = {};
    for (const [id, d] of Object.entries(projection.districtResults)) m[id] = d.name;
    return m;
  }, [projection]);

  const logoById = useMemo(() => {
    const src = electionMode === 'presidential' ? presCandidates : parties;
    const m: Record<string, { logoUrl?: string; logoPreserveColors?: boolean }> = {};
    for (const e of src) {
      m[e.id] = { logoUrl: e.logoUrl, logoPreserveColors: e.logoPreserveColors };
    }
    return m;
  }, [electionMode, parties, presCandidates]);

  const latestEvent = useMemo(() => {
    if (clockInfo.isBanActive) return null;
    const passed = timeline.events.filter((e) => e.atPct <= effectivePct);
    return passed.length > 0 ? passed[passed.length - 1] : null;
  }, [clockInfo.isBanActive, timeline.events, effectivePct]);

  const recentFlippedIds = useMemo(() => {
    if (clockInfo.isBanActive) return new Set<string>();
    const s = new Set<string>();
    for (const f of timeline.flips) {
      if (f.atPct <= effectivePct && effectivePct - f.atPct <= 10) {
        s.add(f.provinceId);
      }
    }
    return s;
  }, [clockInfo.isBanActive, timeline.flips, effectivePct]);

  const aaShareById = useMemo(() => {
    const m: Record<string, number> = {};
    if (aaSnapshot) for (const r of aaSnapshot.rows) m[r.id] = r.share;
    return m;
  }, [aaSnapshot]);

  const ankaShareById = useMemo(() => {
    const m: Record<string, number> = {};
    if (ankaSnapshot) for (const r of ankaSnapshot.rows) m[r.id] = r.share;
    return m;
  }, [ankaSnapshot]);

  const activeRightTab: RightRailTab =
    rightTab === 'province' && !pinnedIlId ? 'feed' : rightTab;
  const pinnedInfo = pinnedIlId ? snapshot.provinceLeaders[pinnedIlId] : null;
  const pinnedIlceInfo = pinnedIlceId ? snapshot.ilceLeaders[pinnedIlceId] : null;
  const pinnedIlceler = useMemo(() => {
    if (!pinnedIlId) return [];
    return Object.values(snapshot.ilceLeaders).filter((u) => u.ilId === pinnedIlId);
  }, [pinnedIlId, snapshot.ilceLeaders]);

  // Key strictly on stable primitive IDs so scopedSeries never recomputes on playback ticks!
  const chartScope: ElectionNightChartScope = useMemo(() => {
    if (chartScopeMode === 'national') return { type: 'national' };
    if (pinnedIlceId) return { type: 'ilce', ilceId: pinnedIlceId };
    if (pinnedIlId) return { type: 'province', ilId: pinnedIlId };
    return { type: 'national' };
  }, [chartScopeMode, pinnedIlceId, pinnedIlId]);

  const scopedSeries = useMemo(() => {
    if (chartScope.type === 'national') return null;
    return computeElectionNightScopedSeries(engineBaseInput, chartScope, includeCompareSeries);
  }, [engineBaseInput, chartScope, includeCompareSeries]);

  const chartSeries = scopedSeries ?? timeline.series;

  const chartTopRows: ElectionNightRow[] = useMemo(() => {
    if (chartScope.type === 'province' && pinnedInfo) {
      return pinnedInfo.topEntries.map((e) => ({
        id: e.id,
        shortName: e.shortName,
        fullName: e.shortName,
        color: e.color,
        votes: e.votes,
        share: e.share,
        seats: electionMode === 'parliamentary' ? pinnedInfo.partySeats?.[e.id] ?? 0 : undefined,
        provincesWon: 0,
      }));
    }
    if (chartScope.type === 'ilce' && pinnedIlceInfo) {
      return pinnedIlceInfo.topEntries.map((e) => ({
        id: e.id,
        shortName: e.shortName,
        fullName: e.shortName,
        color: e.color,
        votes: e.votes,
        share: e.share,
        provincesWon: 0,
      }));
    }
    return snapshot.rows;
  }, [chartScope.type, pinnedInfo, pinnedIlceInfo, electionMode, snapshot.rows]);

  const chartTotalSeats =
    chartScope.type === 'province' && pinnedInfo?.mpCount
      ? pinnedInfo.mpCount
      : snapshot.totalSeats;

  const scopeBreadcrumbs = useMemo(() => {
    if (!pinnedIlId) return undefined;
    const crumbs = [
      {
        label: lang === 'tr' ? 'Türkiye' : 'Turkey',
        active: chartScope.type === 'national',
        onClick: () => setChartScopeMode('national'),
      },
      {
        label: provNameById[pinnedIlId] || pinnedIlId,
        active: chartScope.type === 'province',
        onClick: () => {
          setPinnedIlceId(null);
          setChartScopeMode('auto');
        },
      },
    ];
    if (pinnedIlceId && pinnedIlceInfo) {
      crumbs.push({
        label: pinnedIlceInfo.name,
        active: chartScope.type === 'ilce',
        onClick: () => setChartScopeMode('auto'),
      });
    }
    return crumbs;
  }, [pinnedIlId, pinnedIlceId, pinnedIlceInfo, chartScope.type, lang, provNameById]);

  const provinceSwingData = useMemo(() => {
    const isLiveParl = !activeArchiveId && electionMode === 'parliamentary';
    if (!isLiveParl) return { byId: undefined, rows: [] as NightBiggestSwingRow[] };
    const partyById = Object.fromEntries(parties.map((p) => [p.id, p]));
    const cumhurIds = new Set(['AKP', 'MHP', 'BBP', 'HUDAPAR', 'YRP']);
    const byId: Record<
      string,
      { deltaPp: number; gainerColor: string; gainerShort: string; direction: 'left' | 'right' }
    > = {};
    const rows: NightBiggestSwingRow[] = [];

    for (const [ilId, info] of Object.entries(snapshot.provinceLeaders)) {
      const baseProv = official2023Projection.provinceResults[ilId];
      const top = info.topEntries[0];
      if (!baseProv || !top) continue;
      // Treat YENI as CHP continuity in live mode
      const baseLeaderId = baseProv.leadingPartyId;
      const effectiveBaseLeader =
        baseLeaderId === 'CHP' && top.id === 'YENI' ? 'YENI' : baseLeaderId;
      const baseParty = partyById[effectiveBaseLeader] || partyById[baseLeaderId];
      const baseShare =
        top.id === 'YENI'
          ? (baseProv.partyShares.YENI ?? 0) + (baseProv.partyShares.CHP ?? 0)
          : baseProv.partyShares[top.id] ?? 0;
      const deltaPp = Number((top.share - baseShare).toFixed(1));
      const direction: 'left' | 'right' = cumhurIds.has(top.id) ? 'right' : 'left';
      byId[ilId] = {
        deltaPp,
        gainerColor: top.color,
        gainerShort: top.shortName,
        direction,
      };
      if (info.openedPct >= 25) {
        rows.push({
          id: ilId,
          name: provNameById[ilId] || ilId,
          openedPct: info.openedPct,
          baseLeaderShort: baseParty?.shortName || baseLeaderId,
          baseLeaderColor: baseParty?.color || '#64748B',
          liveLeaderShort: top.shortName,
          liveLeaderColor: top.color,
          liveShare: top.share,
          deltaPp,
          flipped: Boolean(effectiveBaseLeader && effectiveBaseLeader !== top.id),
        });
      }
    }

    rows.sort((a, b) => Math.abs(b.deltaPp) - Math.abs(a.deltaPp));
    return { byId, rows: rows.slice(0, 8) };
  }, [activeArchiveId, electionMode, parties, snapshot.provinceLeaders, official2023Projection, provNameById]);

  const handleDownloadSnapshotPng = () => {
    const title = `Seçim Gecesi · ${clockInfo.clock} · Açılan %${snapshot.openedBoxesPct.toFixed(1)}`;
    const items = snapshot.rows.slice(0, 5).map((r) => ({
      name: r.shortName,
      color: r.color,
      share: Number(r.share.toFixed(2)),
      seats:
        electionMode === 'parliamentary'
          ? r.seats
          : electionMode === 'local'
          ? r.provincesWon
          : undefined,
    }));
    const b64 = renderShareOgPngBase64(title, { mode: electionMode, items });
    if (!b64) return;
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${b64}`;
    link.download = `kalkulus-secim-gecesi-${clockInfo.clock.replace(':', '')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className={
        obsFullscreen
          ? 'fixed inset-0 z-40 bg-[#F4F5F7] dark:bg-[#0D1117] overflow-y-auto p-4 sm:p-6 space-y-5'
          : 'space-y-5'
      }
    >
      {/* 1. Calm Editorial Control Bar */}
      {!(obsFullscreen && hideChromeInObs) ? (
        <NightBroadcastBar
          lang={lang}
          timelinePct={timelinePct}
          onChangeTimelinePct={(val) => {
            setIsPlaying(false);
            setTimelinePct(val);
          }}
          clockInfo={clockInfo}
          isPlaying={isPlaying}
          dropMode={dropMode}
          onChangeDropMode={setDropMode}
          isObsFullscreen={obsFullscreen}
          onToggleObsFullscreen={() => setObsFullscreen((v) => !v)}
          onDownloadSnapshotPng={handleDownloadSnapshotPng}
          onTogglePlay={() => {
            if (timelinePct >= 100) setTimelinePct(0);
            setIsPlaying((p) => !p);
          }}
          onReset={() => {
            setIsPlaying(false);
            setTimelinePct(0);
          }}
          onReplayFromBan={() => {
            setTimelinePct(-15);
            setIsPlaying(true);
          }}
          onSkipBan={() => setTimelinePct(5)}
          speed={speed}
          onChangeSpeed={setSpeed}
          agency={agency}
          onChangeAgency={setAgency}
          orderProfile={orderProfile}
          onChangeOrderProfile={setOrderProfile}
          snapshot={snapshot}
          latestEvent={latestEvent}
        />
      ) : (
        <button
          type="button"
          onClick={() => setHideChromeInObs(false)}
          className="fixed top-3 right-3 z-50 px-2.5 py-1 bg-[#090A0F]/80 text-white text-micro font-mono font-bold hover:bg-[#090A0F]"
        >
          {lang === 'tr' ? 'H: Kontrolleri Göster' : 'H: Show Controls'}
        </button>
      )}

      {/* Lower-Third Breaking / Flip / Call Chyron */}
      {!clockInfo.isBanActive &&
        latestEvent &&
        (latestEvent.severity === 'flip' ||
          latestEvent.severity === 'call' ||
          latestEvent.severity === 'breaking') && (
          <div className="studio-dark-surface bg-[#090A0F] text-white border-[1.5px] border-[#090A0F] px-4 py-2 flex flex-wrap items-center gap-3 text-micro">
            <span
              className="px-2 py-0.5 font-mono font-bold text-[10px] uppercase text-white shrink-0"
              style={{ backgroundColor: latestEvent.accentColor || '#DC2626' }}
            >
              {latestEvent.severity === 'flip'
                ? lang === 'tr'
                  ? 'EL DEĞİŞTİRDİ'
                  : 'FLIP'
                : latestEvent.severity === 'call'
                ? lang === 'tr'
                  ? 'KESİNLEŞTİ ✓'
                  : 'CALLED ✓'
                : lang === 'tr'
                ? 'SON DAKİKA'
                : 'BREAKING'}
            </span>
            <span className="font-mono text-slate-300 shrink-0">{latestEvent.clock}</span>
            <span className="font-bold text-white truncate">
              {lang === 'tr' ? latestEvent.titleTr : latestEvent.titleEn}
            </span>
          </div>
        )}

      {/* 2. Spacious 2-Column Editorial Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 cols: Map + Quiet Tabbed Analytics */}
        <div className="lg:col-span-8 space-y-5">
          <NightMapPanel
            lang={lang}
            activeArchiveId={activeArchiveId}
            electionMode={electionMode}
            clockInfo={clockInfo}
            isBanActive={clockInfo.isBanActive}
            onSkipBan={() => setTimelinePct(5)}
            snapshot={snapshot}
            recentFlippedIds={recentFlippedIds}
            pinnedIlId={pinnedIlId}
            onSelectPinnedIl={handleSelectPinnedIl}
            provNameById={provNameById}
            districtNameById={districtNameById}
            agency={agency}
            orderProfile={orderProfile}
            provinceSwingById={provinceSwingData.byId}
          />

          <div className="studio-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-6 border-b-[1.5px] border-[#090A0F]">
              {(
                [
                  { id: 'chart' as const, labelTr: 'Oy Seyri', labelEn: 'Share Progression' },
                  {
                    id: 'watchlist' as const,
                    labelTr: 'Büyükşehirler & Kritik İller',
                    labelEn: 'Key Metros & Close Races',
                  },
                  ...(provinceSwingData.byId
                    ? [
                        {
                          id: 'swings' as const,
                          labelTr: "2023'ten Kaymalar",
                          labelEn: 'Biggest Swings',
                        },
                      ]
                    : []),
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeftTab(tab.id)}
                  className={`pb-2.5 text-body font-bold transition-colors border-b-2 -mb-[1.5px] ${
                    leftTab === tab.id
                      ? 'border-[#090A0F] text-[#090A0F]'
                      : 'border-transparent text-slate-400 hover:text-[#090A0F]'
                  }`}
                >
                  {lang === 'tr' ? tab.labelTr : tab.labelEn}
                </button>
              ))}
            </div>

            {leftTab === 'chart' ? (
              <NightShareChart
                lang={lang}
                electionMode={electionMode}
                agency={agency}
                thresholdPct={thresholdPct}
                totalSeats={chartTotalSeats}
                progressPct={effectivePct}
                series={chartSeries}
                topRows={chartTopRows}
                scopeType={chartScope.type}
                scopeBreadcrumbs={scopeBreadcrumbs}
                embedded
              />
            ) : leftTab === 'swings' && provinceSwingData.byId ? (
              <NightBiggestSwingsTable
                lang={lang}
                isBanActive={clockInfo.isBanActive}
                rows={provinceSwingData.rows}
                pinnedIlId={pinnedIlId}
                onSelectPinnedIl={(ilId) => handleSelectPinnedIl(ilId, null)}
              />
            ) : (
              <NightWatchlistGrid
                lang={lang}
                electionMode={electionMode}
                isBanActive={clockInfo.isBanActive}
                snapshot={snapshot}
                provNameById={provNameById}
                pinnedIlId={pinnedIlId}
                onSelectPinnedIl={handleSelectPinnedIl}
              />
            )}
          </div>
        </div>

        {/* Right 4 cols: Unified Mode Hero + Standings | Wire & Selected Province */}
        <div className="lg:col-span-4 space-y-5">
          <NightModeHero
            lang={lang}
            electionMode={electionMode}
            agency={agency}
            thresholdPct={thresholdPct}
            isBanActive={clockInfo.isBanActive}
            effectivePct={effectivePct}
            snapshot={snapshot}
            aaSnapshot={aaSnapshot}
            ankaSnapshot={ankaSnapshot}
            aaShareById={aaShareById}
            ankaShareById={ankaShareById}
          />

          <div className="studio-panel p-5 space-y-4">
            <div className="flex items-center gap-6 border-b-[1.5px] border-[#090A0F]">
              <button
                type="button"
                onClick={() => setRightTab('feed')}
                className={`pb-2.5 text-body font-bold transition-colors border-b-2 -mb-[1.5px] ${
                  activeRightTab === 'feed'
                    ? 'border-[#090A0F] text-[#090A0F]'
                    : 'border-transparent text-slate-400 hover:text-[#090A0F]'
                }`}
              >
                {lang === 'tr' ? 'Gelişmeler' : 'Updates'}
              </button>
              {pinnedIlId && (
                <button
                  type="button"
                  onClick={() => setRightTab('province')}
                  className={`pb-2.5 text-body font-bold transition-colors border-b-2 -mb-[1.5px] truncate ${
                    activeRightTab === 'province'
                      ? 'border-[#090A0F] text-[#090A0F]'
                      : 'border-transparent text-slate-400 hover:text-[#090A0F]'
                  }`}
                >
                  {provNameById[pinnedIlId] || pinnedIlId}
                </button>
              )}
            </div>

            {activeRightTab === 'feed' ? (
              <NightNewsFeed
                lang={lang}
                isBanActive={clockInfo.isBanActive}
                progressPct={effectivePct}
                events={timeline.events}
                flips={timeline.flips}
              />
            ) : pinnedIlId && pinnedInfo ? (
              <NightPinnedProvinceCard
                lang={lang}
                electionMode={electionMode}
                ilId={pinnedIlId}
                name={provNameById[pinnedIlId] || pinnedIlId}
                info={pinnedInfo}
                ilceler={pinnedIlceler}
                selectedIlceId={pinnedIlceId}
                onSelectIlce={handleSelectIlce}
                aaInfo={aaSnapshot?.provinceLeaders[pinnedIlId]}
                ankaInfo={ankaSnapshot?.provinceLeaders[pinnedIlId]}
                logoById={logoById}
                onClose={() => handleSelectPinnedIl(null)}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ElectionNightStudio;
