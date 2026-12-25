import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { PartyLogo } from '../PartyLogo';
import type { ElectionMode, Language } from '../../types/election';
import {
  WATCHLIST_METRO_IDS,
  type ElectionNightEvent,
  type ElectionNightFlip,
  type ElectionNightIlceLeader,
  type ElectionNightProvinceLeader,
  type ElectionNightSnapshot,
  type RaceCallStatus,
} from '../../utils/electionNightEngine';
import { formatInt, formatPct } from '../../utils/format';

function getCallText(status: RaceCallStatus, lang: Language): string {
  if (status === 'called') return lang === 'tr' ? 'Kesinleşti' : 'Called';
  if (status === 'too_close') return lang === 'tr' ? 'Kritik' : 'Too close';
  if (status === 'leaning') return lang === 'tr' ? 'Önde' : 'Leading';
  return lang === 'tr' ? 'Bekleniyor' : 'Pending';
}

interface NightWatchlistGridProps {
  lang: Language;
  electionMode: ElectionMode;
  isBanActive: boolean;
  snapshot: ElectionNightSnapshot;
  provNameById: Record<string, string>;
  pinnedIlId: string | null;
  onSelectPinnedIl: (ilId: string) => void;
}

export const NightWatchlistGrid: React.FC<NightWatchlistGridProps> = ({
  lang,
  electionMode,
  isBanActive,
  snapshot,
  provNameById,
  pinnedIlId,
  onSelectPinnedIl,
}) => {
  const metroCards = useMemo(
    () =>
      WATCHLIST_METRO_IDS.map((id) => ({
        id,
        name: provNameById[id] || id,
        info: snapshot.provinceLeaders[id],
      })).filter((m) => Boolean(m.info)),
    [provNameById, snapshot.provinceLeaders]
  );

  const closestRaces = useMemo(() => {
    if (isBanActive) return [];
    const metroSet = new Set<string>(WATCHLIST_METRO_IDS);
    return Object.entries(snapshot.provinceLeaders)
      .filter(
        ([id, info]) =>
          !metroSet.has(id) &&
          info.openedPct >= 10 &&
          info.callStatus !== 'called' &&
          info.topEntries.length >= 2
      )
      .sort((a, b) => a[1].marginPct - b[1].marginPct)
      .slice(0, 4)
      .map(([id, info]) => ({ id, name: provNameById[id] || id, info }));
  }, [isBanActive, snapshot.provinceLeaders, provNameById]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {metroCards.map(({ id, name, info }) => {
          const top1 = info.topEntries[0];
          const top2 = info.topEntries[1];
          const isPinned = pinnedIlId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPinnedIl(id)}
              className={`text-left p-3 border transition-colors bg-white hover:bg-slate-50 ${
                isPinned ? 'border-[#090A0F] border-[1.5px]' : 'border-[#090A0F]/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-body font-bold text-[#090A0F] truncate">
                  {name}
                  {electionMode === 'parliamentary' && (info.mpCount ?? 0) > 0 && (
                    <span className="ml-1.5 text-[10px] font-mono font-normal text-slate-400">
                      {info.mpCount} MV
                    </span>
                  )}
                </span>
                <span className="text-micro font-mono text-slate-500 tabular-nums shrink-0">
                  {isBanActive ? '%0' : formatPct(info.openedPct, lang, 0)}
                </span>
              </div>

              {isBanActive || !top1 ? (
                <div className="text-micro font-mono text-slate-400">
                  {lang === 'tr' ? 'Veri bekleniyor' : 'Waiting for counts'}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-micro font-mono">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#090A0F]">
                      <span
                        className="w-2 h-2 inline-block"
                        style={{ backgroundColor: top1.color }}
                      />
                      {top1.shortName}
                    </span>
                    <span className="font-bold tabular-nums text-[#090A0F]">
                      {formatPct(top1.share, lang, 1)}
                      {electionMode === 'parliamentary' && (info.partySeats?.[top1.id] ?? 0) > 0 && (
                        <span className="ml-1 text-slate-500 font-normal">
                          ({info.partySeats?.[top1.id]})
                        </span>
                      )}
                    </span>
                  </div>
                  {top2 && (
                    <div className="flex items-center justify-between text-micro font-mono text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 inline-block"
                          style={{ backgroundColor: top2.color }}
                        />
                        {top2.shortName}
                      </span>
                      <span className="tabular-nums">
                        {formatPct(top2.share, lang, 1)}
                        {electionMode === 'parliamentary' && (info.partySeats?.[top2.id] ?? 0) > 0 && (
                          <span className="ml-1">({info.partySeats?.[top2.id]})</span>
                        )}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-slate-100 text-[10px] font-mono text-slate-500">
                    <span className={info.callStatus === 'too_close' ? 'font-bold text-[#090A0F]' : ''}>
                      {getCallText(info.callStatus, lang)}
                    </span>
                    <span className="tabular-nums">+{info.marginPct.toFixed(1)} pp</span>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {closestRaces.length > 0 && (
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="eyebrow">
            {lang === 'tr' ? 'En Yakın Yarışlar' : 'Closest Undecided Races'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {closestRaces.map(({ id, name, info }) => {
              const top1 = info.topEntries[0];
              const top2 = info.topEntries[1];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectPinnedIl(id)}
                  className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-[#090A0F]/20 text-left"
                >
                  <div className="min-w-0">
                    <div className="text-micro font-bold text-[#090A0F] truncate">{name}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      %{info.openedPct.toFixed(0)} · {top1?.shortName} / {top2?.shortName}
                    </div>
                  </div>
                  <span className="font-mono text-micro font-bold text-[#090A0F] tabular-nums shrink-0">
                    +{info.marginPct.toFixed(1)} pp
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface NightNewsFeedProps {
  lang: Language;
  isBanActive: boolean;
  progressPct: number;
  events: ElectionNightEvent[];
  flips: ElectionNightFlip[];
}

type FeedFilter = 'all' | 'flips' | 'calls';

export const NightNewsFeed: React.FC<NightNewsFeedProps> = ({
  lang,
  isBanActive,
  progressPct,
  events,
  flips,
}) => {
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');

  const visibleEvents = useMemo(() => {
    if (isBanActive) return [];
    return events
      .filter((e) => e.atPct <= progressPct)
      .filter((e) => {
        if (feedFilter === 'flips') return e.severity === 'flip';
        if (feedFilter === 'calls') return e.severity === 'call' || e.severity === 'milestone';
        return true;
      })
      .reverse()
      .slice(0, 18);
  }, [isBanActive, events, progressPct, feedFilter]);

  const visibleFlipsCount = useMemo(
    () => (isBanActive ? 0 : flips.filter((f) => f.atPct <= progressPct).length),
    [isBanActive, flips, progressPct]
  );

  return (
    <div className="space-y-3">
      {/* Quiet Monochrome Filter Row */}
      <div className="flex items-center gap-4 border-b border-slate-200 pb-2 text-micro font-mono">
        {(
          [
            { id: 'all', labelTr: 'Tümü', labelEn: 'All' },
            {
              id: 'flips',
              labelTr: `Değişim (${visibleFlipsCount})`,
              labelEn: `Flips (${visibleFlipsCount})`,
            },
            { id: 'calls', labelTr: 'Kararlar', labelEn: 'Calls' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFeedFilter(tab.id)}
            className={`transition-colors ${
              feedFilter === tab.id
                ? 'font-bold text-[#090A0F] underline underline-offset-4'
                : 'text-slate-400 hover:text-[#090A0F]'
            }`}
          >
            {lang === 'tr' ? tab.labelTr : tab.labelEn}
          </button>
        ))}
      </div>

      {/* Clean Newspaper Wire */}
      {visibleEvents.length === 0 ? (
        <p className="text-micro text-slate-500 py-4">
          {isBanActive
            ? lang === 'tr'
              ? 'Yayın yasağı 18:30 itibarıyla kalktığında gelişmeler burada listelenecek.'
              : 'Updates will appear here once the broadcast ban lifts at 18:30.'
            : lang === 'tr'
            ? 'Bu görünümde henüz kayıt yok.'
            : 'No entries in this view yet.'}
        </p>
      ) : (
        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
          {visibleEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex items-start gap-2.5 border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
            >
              <span className="font-mono text-[11px] text-slate-400 w-10 shrink-0 tabular-nums pt-0.5">
                {ev.clock}
              </span>
              <span
                className="w-2 h-2 mt-1.5 shrink-0"
                style={{ backgroundColor: ev.accentColor }}
              />
              <p className="text-micro leading-snug text-[#090A0F] flex-1">
                {lang === 'tr' ? ev.titleTr : ev.titleEn}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface NightPinnedProvinceCardProps {
  lang: Language;
  electionMode: ElectionMode;
  ilId: string;
  name: string;
  info: ElectionNightProvinceLeader;
  ilceler: ElectionNightIlceLeader[];
  selectedIlceId?: string | null;
  onSelectIlce?: (ilceId: string | null) => void;
  aaInfo?: ElectionNightProvinceLeader | null;
  ankaInfo?: ElectionNightProvinceLeader | null;
  logoById: Record<string, { logoUrl?: string; logoPreserveColors?: boolean }>;
  onClose: () => void;
}

export const NightPinnedProvinceCard: React.FC<NightPinnedProvinceCardProps> = ({
  lang,
  electionMode,
  ilId,
  name,
  info,
  ilceler,
  selectedIlceId,
  onSelectIlce,
  aaInfo,
  ankaInfo,
  logoById,
  onClose,
}) => {
  const [ilceQuery, setIlceQuery] = useState('');

  const filteredIlceler = useMemo(() => {
    const q = ilceQuery.trim().toLocaleLowerCase('tr-TR');
    const sorted = [...ilceler].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    if (!q) return sorted;
    return sorted.filter((u) => u.name.toLocaleLowerCase('tr-TR').includes(q));
  }, [ilceler, ilceQuery]);

  // Show ilçeler section only when there are real sub-province units (avoid repeating single province fallback)
  const showIlcelerSection =
    ilceler.length > 1 || (ilceler.length === 1 && ilceler[0].id !== ilId);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="eyebrow">
            {ilId}
            {electionMode === 'parliamentary' && (info.mpCount ?? 0) > 0
              ? ` · ${info.mpCount} MV`
              : ''}{' '}
            · {getCallText(info.callStatus, lang)}
          </div>
          <h4 className="text-heading font-bold text-[#090A0F] truncate">{name}</h4>
          <div className="text-micro font-mono text-slate-500 mt-0.5 tabular-nums">
            {formatPct(info.openedPct, lang, 1)} {lang === 'tr' ? 'açıldı' : 'counted'} ·{' '}
            {formatInt(info.countedVotes, lang)} / {formatInt(info.totalVotes, lang)}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="studio-btn p-1 shrink-0"
          title={lang === 'tr' ? 'Kapat' : 'Close'}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2.5">
        {info.topEntries.map((t) => {
          const logoMeta = logoById[t.id];
          const seats =
            electionMode === 'parliamentary' ? info.partySeats?.[t.id] ?? 0 : 0;
          return (
            <div key={t.id} className="space-y-1">
              <div className="flex items-center justify-between text-micro font-mono">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#090A0F]">
                  <PartyLogo
                    logoUrl={logoMeta?.logoUrl}
                    color={t.color}
                    alt={t.shortName}
                    preserveColors={logoMeta?.logoPreserveColors}
                    className="w-4 h-4"
                    fallbackSwatch
                  />
                  {t.shortName}
                </span>
                <span className="tabular-nums text-[#090A0F]">
                  <strong>{formatPct(t.share, lang, 2)}</strong>
                  {electionMode === 'parliamentary' && seats > 0 && (
                    <span className="ml-1.5 font-bold text-[#090A0F]">{seats} MV</span>
                  )}{' '}
                  <span className="text-slate-400">({formatInt(t.votes, lang)})</span>
                </span>
              </div>
              <div className="h-1.5 bg-slate-100 overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{ width: `${Math.min(100, t.share)}%`, backgroundColor: t.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-micro font-mono text-slate-500 border-t border-slate-200 pt-2.5">
        <span>{lang === 'tr' ? 'Kalan tahmini oy' : 'Est. remaining votes'}</span>
        <strong className="text-[#090A0F] tabular-nums">
          {formatInt(info.remainingVotes, lang)}
        </strong>
      </div>

      {aaInfo && ankaInfo && (
        <div className="border-t border-slate-200 pt-3 grid grid-cols-2 gap-3 text-micro font-mono">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
              AA · {formatPct(aaInfo.openedPct, lang, 0)}
            </div>
            {aaInfo.topEntries.slice(0, 2).map((e) => (
              <div key={e.id} className="flex justify-between text-[#090A0F]">
                <span>{e.shortName}</span>
                <strong>{formatPct(e.share, lang, 1)}</strong>
              </div>
            ))}
          </div>
          <div className="border-l border-slate-200 pl-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
              ANKA · {formatPct(ankaInfo.openedPct, lang, 0)}
            </div>
            {ankaInfo.topEntries.slice(0, 2).map((e) => (
              <div key={e.id} className="flex justify-between text-[#090A0F]">
                <span>{e.shortName}</span>
                <strong>{formatPct(e.share, lang, 1)}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Clean İlçe Breakdown */}
      {showIlcelerSection && (
        <div className="border-t border-slate-200 pt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="eyebrow">
              {lang === 'tr' ? `İlçeler (${ilceler.length})` : `İlçeler (${ilceler.length})`}
            </span>
          </div>
          {ilceler.length > 8 && (
            <input
              type="text"
              value={ilceQuery}
              onChange={(e) => setIlceQuery(e.target.value)}
              placeholder={lang === 'tr' ? 'İlçe ara...' : 'Search ilçe...'}
              className="studio-input w-full px-2.5 py-1 text-micro"
            />
          )}
          <div className="max-h-[210px] overflow-y-auto pr-1 divide-y divide-slate-100">
            {filteredIlceler.map((u) => {
              const top = u.topEntries[0];
              const isSelected = selectedIlceId === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSelectIlce?.(isSelected ? null : u.id)}
                  className={`w-full py-1.5 flex items-center justify-between gap-2 text-micro font-mono text-left transition-colors ${
                    isSelected
                      ? 'bg-slate-100 border-l-2 border-[#090A0F] px-1.5'
                      : 'hover:bg-slate-50 px-1'
                  }`}
                >
                  <span
                    className={`font-sans truncate ${
                      isSelected ? 'font-bold text-[#090A0F]' : 'font-medium text-[#090A0F]'
                    }`}
                  >
                    {u.name}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-slate-400 text-[10px]">
                      %{u.openedPct.toFixed(0)}
                    </span>
                    {top ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#090A0F]">
                        <span
                          className="w-2 h-2 inline-block shrink-0"
                          style={{ backgroundColor: top.color }}
                        />
                        {top.shortName} {formatPct(top.share, lang, 1)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export interface NightBiggestSwingRow {
  id: string;
  name: string;
  openedPct: number;
  baseLeaderShort: string;
  baseLeaderColor: string;
  liveLeaderShort: string;
  liveLeaderColor: string;
  liveShare: number;
  deltaPp: number;
  flipped: boolean;
}

interface NightBiggestSwingsTableProps {
  lang: Language;
  isBanActive: boolean;
  rows: NightBiggestSwingRow[];
  pinnedIlId: string | null;
  onSelectPinnedIl: (ilId: string) => void;
}

export const NightBiggestSwingsTable: React.FC<NightBiggestSwingsTableProps> = ({
  lang,
  isBanActive,
  rows,
  pinnedIlId,
  onSelectPinnedIl,
}) => {
  if (isBanActive) {
    return (
      <div className="py-8 text-center text-micro font-mono text-slate-400">
        {lang === 'tr' ? 'Yayın yasağı kalktığında kaymalar hesaplanır.' : 'Swings appear after the ban lifts.'}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="py-8 text-center text-micro font-mono text-slate-400">
        {lang === 'tr'
          ? 'En az %25 sandık açılan iller burada sıralanır.'
          : 'Provinces with ≥25% opened appear here.'}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-micro border-collapse">
        <thead>
          <tr className="border-b-[1.5px] border-[#090A0F] font-mono text-[10px] uppercase text-slate-500">
            <th className="py-2 pr-2">{lang === 'tr' ? 'İl' : 'Province'}</th>
            <th className="py-2 px-2 text-right">{lang === 'tr' ? 'Açılan' : 'In'}</th>
            <th className="py-2 px-2">2023</th>
            <th className="py-2 px-2">{lang === 'tr' ? 'Bu Gece' : 'Tonight'}</th>
            <th className="py-2 pl-2 text-right">{lang === 'tr' ? 'Kayma' : 'Swing'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={() => onSelectPinnedIl(row.id)}
              className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                pinnedIlId === row.id ? 'bg-slate-100' : ''
              }`}
            >
              <td className="py-2 pr-2 font-bold text-[#090A0F] whitespace-nowrap">
                {row.name}
                {row.flipped && (
                  <span className="ml-1.5 px-1 py-0.5 bg-[#090A0F] text-white text-[9px] font-mono uppercase">
                    {lang === 'tr' ? 'DEĞİŞTİ' : 'FLIP'}
                  </span>
                )}
              </td>
              <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500">
                {formatPct(row.openedPct, lang, 0)}
              </td>
              <td className="py-2 px-2 whitespace-nowrap font-mono">
                <span className="inline-flex items-center gap-1 text-slate-700">
                  <span
                    className="w-2 h-2 inline-block shrink-0"
                    style={{ backgroundColor: row.baseLeaderColor }}
                  />
                  {row.baseLeaderShort}
                </span>
              </td>
              <td className="py-2 px-2 whitespace-nowrap font-mono">
                <span className="inline-flex items-center gap-1 font-bold text-[#090A0F]">
                  <span
                    className="w-2 h-2 inline-block shrink-0"
                    style={{ backgroundColor: row.liveLeaderColor }}
                  />
                  {row.liveLeaderShort} {formatPct(row.liveShare, lang, 1)}
                </span>
              </td>
              <td className="py-2 pl-2 text-right font-mono font-bold tabular-nums text-[#090A0F] whitespace-nowrap">
                {row.deltaPp >= 0 ? '+' : ''}
                {row.deltaPp.toFixed(1)} pp
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
