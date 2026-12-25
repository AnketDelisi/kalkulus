import React, { useMemo } from 'react';
import { PartyLogo } from '../PartyLogo';
import { NightForecastNeedle } from './NightForecastNeedle';
import type { ElectionMode, Language } from '../../types/election';
import type {
  ElectionNightAgency,
  ElectionNightSnapshot,
} from '../../utils/electionNightEngine';
import { formatPct } from '../../utils/format';
import { computeHemicycleSeats, getHemicycleLayoutPreset } from '../../utils/hemicycleGeometry';

interface NightModeHeroProps {
  lang: Language;
  electionMode: ElectionMode;
  agency: ElectionNightAgency;
  thresholdPct: number;
  isBanActive: boolean;
  effectivePct: number;
  snapshot: ElectionNightSnapshot;
  aaSnapshot?: ElectionNightSnapshot | null;
  ankaSnapshot?: ElectionNightSnapshot | null;
  aaShareById: Record<string, number>;
  ankaShareById: Record<string, number>;
}

export const NightModeHero: React.FC<NightModeHeroProps> = ({
  lang,
  electionMode,
  agency,
  thresholdPct,
  isBanActive,
  effectivePct,
  snapshot,
  aaSnapshot,
  ankaSnapshot,
  aaShareById,
  ankaShareById,
}) => {
  const hemicycleDots = useMemo(() => {
    if (electionMode !== 'parliamentary' || isBanActive) return [];
    const groups = snapshot.rows
      .filter((r) => (r.seats || 0) > 0)
      .map((r) => ({ id: r.id, label: r.shortName, color: r.color, seats: r.seats || 0 }));
    if (groups.length === 0) return [];
    const totalSeats = snapshot.totalSeats || 600;
    const preset = getHemicycleLayoutPreset(totalSeats, 210, 196, 74, 186);
    return computeHemicycleSeats(groups, { ...preset, totalSeats });
  }, [electionMode, isBanActive, snapshot.rows, snapshot.totalSeats]);

  const isCompare = agency === 'compare';
  const totalSeats = snapshot.totalSeats || 600;
  const provCount = Object.keys(snapshot.provinceLeaders).length || 81;

  // Mode header text
  const eyebrowText =
    electionMode === 'presidential'
      ? lang === 'tr'
        ? 'Cumhurbaşkanlığı'
        : 'Presidential'
      : electionMode === 'local'
      ? lang === 'tr'
        ? 'Yerel Seçim'
        : 'Local Election'
      : lang === 'tr'
      ? 'Meclis & Oy Dağılımı'
      : 'Parliament & Standings';

  const titleText =
    isCompare
      ? lang === 'tr'
        ? 'AA vs ANKA'
        : 'AA vs ANKA'
      : electionMode === 'presidential'
      ? lang === 'tr'
        ? 'Canlı Yarış'
        : 'Live Race'
      : electionMode === 'local'
      ? lang === 'tr'
        ? 'İl ve Oy Tablosu'
        : 'Cities & Vote Share'
      : lang === 'tr'
      ? 'TBMM Canlı Dağılımı'
      : 'Live TBMM Allocation';

  const badgeText =
    electionMode === 'parliamentary'
      ? `${totalSeats} ${lang === 'tr' ? 'MV' : 'MPs'}`
      : `${provCount} ${lang === 'tr' ? 'İl' : 'Prov.'}`;

  // Local tallies
  const localTallies = useMemo(() => {
    if (electionMode !== 'local') return null;
    const bb: Record<string, { short: string; color: string; count: number }> = {};
    const il: Record<string, { short: string; color: string; count: number }> = {};
    const entityById = Object.fromEntries(snapshot.rows.map((r) => [r.id, r]));
    if (!isBanActive) {
      for (const info of Object.values(snapshot.provinceLeaders)) {
        if (!info.leaderId || info.openedPct < 2) continue;
        const meta = entityById[info.leaderId];
        if (!meta) continue;
        const target = info.isBuyuksehir ? bb : il;
        if (!target[info.leaderId]) {
          target[info.leaderId] = { short: meta.shortName, color: meta.color, count: 0 };
        }
        target[info.leaderId].count += 1;
      }
    }
    const sortList = (obj: typeof bb) =>
      Object.entries(obj)
        .map(([id, v]) => ({ id, ...v }))
        .sort((a, b) => b.count - a.count);
    return { bb: sortList(bb), il: sortList(il) };
  }, [electionMode, isBanActive, snapshot.provinceLeaders, snapshot.rows]);

  const calledSeatsByParty = useMemo(() => {
    const out: Record<string, number> = {};
    let total = 0;
    if (electionMode === 'parliamentary' && !isBanActive) {
      for (const dist of Object.values(snapshot.districtLeaders)) {
        if (dist.callStatus !== 'called' || !dist.partySeats) continue;
        for (const [pid, s] of Object.entries(dist.partySeats)) {
          if (s > 0) {
            out[pid] = (out[pid] || 0) + s;
            total += s;
          }
        }
      }
    }
    return { byParty: out, total };
  }, [electionMode, isBanActive, snapshot.districtLeaders]);

  const calledProvsCount = useMemo(() => {
    if (isBanActive) return 0;
    return Object.values(snapshot.provinceLeaders).filter((p) => p.callStatus === 'called').length;
  }, [isBanActive, snapshot.provinceLeaders]);

  const leader = snapshot.rows[0];
  const leaderShare = isBanActive ? 0 : leader?.share || 0;
  const above50 = leaderShare > 50;

  return (
    <div className="studio-panel p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b-[1.5px] border-[#090A0F] pb-3">
        <div>
          <div className="eyebrow">{eyebrowText}</div>
          <h2 className="text-heading font-bold text-[#090A0F]">{titleText}</h2>
        </div>
        <span className="px-2.5 py-1 bg-[#090A0F] text-white text-micro font-mono font-bold">
          {badgeText}
        </span>
      </div>

      {/* Mode-Specific Visual */}
      {electionMode === 'parliamentary' && (
        <div className="space-y-2">
          <div className="studio-map-grid border border-[#090A0F]/15 p-3">
            <svg viewBox="0 0 420 206" className="w-full h-auto block max-h-[175px]">
              {hemicycleDots.length === 0 ? (
                <text
                  x="210"
                  y="126"
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[12px]"
                >
                  {lang === 'tr' ? 'Veri bekleniyor' : 'Waiting for counts'}
                </text>
              ) : (
                hemicycleDots.map((dot, idx) => (
                  <circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} fill={dot.color}>
                    <title>{dot.label}</title>
                  </circle>
                ))
              )}
              <text
                x="210"
                y="186"
                textAnchor="middle"
                className="fill-[#090A0F] text-[30px] font-bold font-mono tracking-tight"
              >
                {isBanActive ? '—' : totalSeats}
              </text>
            </svg>
          </div>

          {!isBanActive && leader && (
            <div className="space-y-1">
              <div className="relative h-2.5 bg-slate-100 border border-[#090A0F]/30 overflow-hidden">
                {(() => {
                  let offset = 0;
                  return snapshot.rows
                    .filter((r) => (r.seats || 0) > 0)
                    .map((r) => {
                      const totalS = r.seats || 0;
                      const calledS = Math.min(totalS, calledSeatsByParty.byParty[r.id] || 0);
                      const leadingS = Math.max(0, totalS - calledS);
                      const startOffset = offset;
                      offset += totalS;
                      return (
                        <React.Fragment key={r.id}>
                          {calledS > 0 && (
                            <div
                              className="absolute top-0 bottom-0 transition-all duration-200"
                              style={{
                                left: `${(startOffset / totalSeats) * 100}%`,
                                width: `${(calledS / totalSeats) * 100}%`,
                                backgroundColor: r.color,
                              }}
                              title={`${r.shortName}: ${calledS} ${lang === 'tr' ? 'kesinleşen' : 'called'}`}
                            />
                          )}
                          {leadingS > 0 && (
                            <div
                              className="absolute top-0 bottom-0 transition-all duration-200"
                              style={{
                                left: `${((startOffset + calledS) / totalSeats) * 100}%`,
                                width: `${(leadingS / totalSeats) * 100}%`,
                                backgroundColor: r.color,
                                opacity: 0.42,
                              }}
                              title={`${r.shortName}: ${leadingS} ${lang === 'tr' ? 'önde' : 'leading'}`}
                            />
                          )}
                        </React.Fragment>
                      );
                    });
                })()}
                {[301, 360, 400].map((mark) =>
                  mark < totalSeats ? (
                    <div
                      key={mark}
                      className="absolute top-0 bottom-0 w-px bg-[#090A0F]"
                      style={{ left: `${(mark / totalSeats) * 100}%` }}
                    />
                  ) : null
                )}
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>0</span>
                <span className="text-[#090A0F] font-semibold">301</span>
                <span>360</span>
                <span>400</span>
                <span>{totalSeats}</span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 pt-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2 bg-[#090A0F] inline-block" />
                  {lang === 'tr'
                    ? `Kesinleşen: ${calledSeatsByParty.total} / ${totalSeats} MV`
                    : `Called: ${calledSeatsByParty.total} / ${totalSeats} MPs`}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2 bg-[#090A0F]/40 inline-block" />
                  {lang === 'tr'
                    ? `Önde: ${Math.max(0, totalSeats - calledSeatsByParty.total)} MV`
                    : `Leading: ${Math.max(0, totalSeats - calledSeatsByParty.total)} MPs`}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {electionMode === 'presidential' && (
        <div className="space-y-2 pb-1">
          <div className="flex items-baseline justify-between text-micro font-mono">
            <span className="text-slate-500">
              {isBanActive
                ? lang === 'tr'
                  ? '50%+1 eşiği'
                  : '50%+1 threshold'
                : above50
                ? lang === 'tr'
                  ? '1. Turda Bitiyor'
                  : 'Round 1 Win Pace'
                : lang === 'tr'
                ? '2. Tura Kalıyor'
                : 'Runoff Pace'}
            </span>
            {!isBanActive && (
              <span className="font-bold text-[#090A0F] tabular-nums">
                {above50 ? '+' : ''}
                {(leaderShare - 50).toFixed(2)} pp
              </span>
            )}
          </div>
          <div className="relative h-5 bg-slate-100 border-[1.5px] border-[#090A0F] overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${Math.min(100, (leaderShare / 65) * 100)}%`,
                backgroundColor: leader?.color || '#64748b',
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-[#090A0F]"
              style={{ left: `${(50 / 65) * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-400">
            <span>%0</span>
            <span className="text-[#090A0F] font-semibold">%50+1</span>
            <span>%65</span>
          </div>
        </div>
      )}

      {electionMode === 'local' && localTallies && (
        <div className="space-y-3 pb-1">
          <div className="space-y-1">
            <div className="flex justify-between text-micro font-mono text-slate-500">
              <span>{lang === 'tr' ? 'Büyükşehir' : 'Metro'}</span>
              <span className="text-[#090A0F] font-bold">
                {localTallies.bb.reduce((a, b) => a + b.count, 0)} / 30
              </span>
            </div>
            <div className="flex h-3.5 w-full border border-[#090A0F]/40 bg-slate-100 overflow-hidden">
              {localTallies.bb.map((b) => (
                <div
                  key={b.id}
                  style={{ width: `${(b.count / 30) * 100}%`, backgroundColor: b.color }}
                  title={`${b.short}: ${b.count}`}
                />
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-micro font-mono text-slate-500">
              <span>{lang === 'tr' ? 'İl Belediyesi' : 'Provincial'}</span>
              <span className="text-[#090A0F] font-bold">
                {localTallies.il.reduce((a, b) => a + b.count, 0)} / 51
              </span>
            </div>
            <div className="flex h-3.5 w-full border border-[#090A0F]/40 bg-slate-100 overflow-hidden">
              {localTallies.il.map((b) => (
                <div
                  key={b.id}
                  style={{ width: `${(b.count / 51) * 100}%`, backgroundColor: b.color }}
                  title={`${b.short}: ${b.count}`}
                />
              ))}
            </div>
            {!isBanActive && (
              <div className="text-[10px] font-mono text-slate-600 pt-1">
                {lang === 'tr'
                  ? `Kesinleşen: ${calledProvsCount} / ${provCount} İl`
                  : `Called: ${calledProvsCount} / ${provCount} Prov.`}
              </div>
            )}
          </div>
        </div>
      )}

      {/* AA vs ANKA Opened Header (when comparing) */}
      {isCompare && aaSnapshot && ankaSnapshot && !isBanActive && (
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 border-t border-slate-200 pt-2.5">
          <span>
            AA <strong className="text-[#090A0F]">{formatPct(aaSnapshot.openedBoxesPct, lang, 1)}</strong>
          </span>
          <span>
            ANKA{' '}
            <strong className="text-[#090A0F]">
              {formatPct(ankaSnapshot.openedBoxesPct, lang, 1)}
            </strong>
          </span>
        </div>
      )}

      {/* Calm Editorial Forecast Needle */}
      <NightForecastNeedle
        lang={lang}
        electionMode={electionMode}
        isBanActive={isBanActive}
        snapshot={snapshot}
      />

      {/* Unified Editorial Standings List (All Parties / Candidates) */}
      <div className="border-t border-slate-200 pt-3 space-y-3">
        {snapshot.rows.map((row, idx) => {
          const proj = snapshot.projectedFinal[row.id];
          const aaS = aaShareById[row.id] ?? row.share;
          const ankaS = ankaShareById[row.id] ?? row.share;
          const spread = aaS - ankaS;

          return (
            <div key={row.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-micro">
                <span className="inline-flex items-center gap-2 font-bold text-[#090A0F] min-w-0">
                  <PartyLogo
                    logoUrl={row.logoUrl}
                    color={row.color}
                    alt={row.shortName}
                    preserveColors={row.logoPreserveColors}
                    className="w-4 h-4"
                    fallbackSwatch
                  />
                  <span className="truncate">{row.shortName}</span>
                </span>

                <span className="font-mono tabular-nums text-[#090A0F] inline-flex items-center gap-2 shrink-0">
                  {isCompare && !isBanActive ? (
                    <>
                      <span>{formatPct(aaS, lang, 1)}</span>
                      <span className="text-slate-300">|</span>
                      <span>{formatPct(ankaS, lang, 1)}</span>
                      <span className="text-slate-500 text-[10px] w-9 text-right">
                        {spread >= 0 ? '+' : ''}
                        {spread.toFixed(1)}
                      </span>
                    </>
                  ) : (
                    <>
                      {!isBanActive &&
                        idx < 4 &&
                        effectivePct < 99.5 &&
                        proj && (
                          <span className="hidden sm:inline text-[10px] text-slate-400">
                            {lang === 'tr' ? 'Tah.' : 'Est.'} {formatPct(proj.share, lang, 1)}
                          </span>
                        )}
                      <strong className="font-bold">
                        {isBanActive ? '—' : formatPct(row.share, lang, 2)}
                      </strong>
                      {electionMode === 'parliamentary' ? (
                        <span className="text-slate-500 w-10 text-right">
                          {isBanActive ? '—' : row.seats ?? 0}
                        </span>
                      ) : (
                        <span className="text-slate-500 w-9 text-right">
                          {isBanActive ? 0 : row.provincesWon}
                        </span>
                      )}
                    </>
                  )}
                </span>
              </div>

              <div className="w-full h-1.5 bg-slate-100 overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${isBanActive ? 0 : Math.min(100, row.share)}%`,
                    backgroundColor: row.color,
                  }}
                />
              </div>
            </div>
          );
        })}

        {electionMode === 'parliamentary' && !isBanActive && (
          <div className="pt-1 text-[10px] font-mono text-slate-400 flex justify-between">
            <span>
              {lang === 'tr' ? `Seçim barajı: %${thresholdPct}` : `Threshold: ${thresholdPct}%`}
            </span>
            <span>{lang === 'tr' ? 'Sağ sütun: MV' : 'Right col: MPs'}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default NightModeHero;
