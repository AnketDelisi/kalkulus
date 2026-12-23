import React, { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useElectionStore } from '../store/useElectionStore';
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
  NightNewsFeed,
  NightPinnedProvinceCard,
  NightWatchlistGrid,
} from './night/NightWatchlistAndFeed';

type LeftDeckTab = 'chart' | 'watchlist';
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

  // Clear pinned province/ilçe when switching historical archives so stale IDs never linger
  useEffect(() => {
    setPinnedIlId(null);
    setPinnedIlceId(null);
    setChartScopeMode('auto');
    setRightTab('feed');
  }, [activeArchiveId]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setTimelinePct((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return Math.min(100, Number((prev + speed * 0.45).toFixed(1)));
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed]);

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

  return (
    <div className="space-y-5">
      {/* 1. Calm Editorial Control Bar */}
      <NightBroadcastBar
        lang={lang}
        timelinePct={timelinePct}
        onChangeTimelinePct={(val) => {
          setIsPlaying(false);
          setTimelinePct(val);
        }}
        clockInfo={clockInfo}
        isPlaying={isPlaying}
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
          />

          <div className="studio-panel p-5 space-y-4">
            <div className="flex items-center gap-6 border-b-[1.5px] border-[#090A0F]">
              {(
                [
                  { id: 'chart', labelTr: 'Oy Seyri', labelEn: 'Share Progression' },
                  {
                    id: 'watchlist',
                    labelTr: 'Büyükşehirler & Kritik İller',
                    labelEn: 'Key Metros & Close Races',
                  },
                ] as const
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
