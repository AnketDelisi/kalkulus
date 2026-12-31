import React, { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { PartyLogo } from '../components/PartyLogo';
import { translations } from '../i18n/translations';
import { getContrastTextColor } from '../utils/color';
import { formatInt, formatPct } from '../utils/format';
import { computeHemicycleSeats, getHemicycleLayoutPreset } from '../utils/hemicycleGeometry';
import { useKktcStore } from './useKktcStore';

export const KktcHemicycleCard: React.FC = () => {
  const {
 lang, parties, projection
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    parties: s.parties,
    projection: s.projection,
  }))
);
  const [coalitionIds, setCoalitionIds] = useState<string[]>([]);

  const visibleParties = useMemo(() => parties.filter((p) => !p.isHidden), [parties]);
  const totalSeats = projection.totalSeatsAllocated || 50;
  const majMark = Math.floor(totalSeats / 2) + 1;
  const constMark = Math.ceil((totalSeats * 2) / 3);

  const seatParties = useMemo(
    () =>
      visibleParties
        .filter((p) => (projection.partyTotalSeats[p.id] || 0) > 0)
        .map((p) => ({
          id: p.id,
          shortName: p.shortName,
          color: p.color,
          seats: projection.partyTotalSeats[p.id] || 0,
          share: projection.nationalPartyShares[p.id] || 0,
        }))
        .sort((a, b) => b.seats - a.seats),
    [visibleParties, projection]
  );

  const selectedParties = useMemo(
    () => seatParties.filter((p) => coalitionIds.includes(p.id)),
    [seatParties, coalitionIds]
  );
  const coalitionSeats = selectedParties.reduce((acc, p) => acc + p.seats, 0);
  const coalitionVotePct = selectedParties.reduce((acc, p) => acc + p.share, 0);

  const seatDots = useMemo(() => {
    const groups = seatParties.map((p) => ({
      id: p.id,
      label: p.shortName,
      color: p.color,
      seats: p.seats,
    }));
    const preset = getHemicycleLayoutPreset(Math.max(1, totalSeats));
    return computeHemicycleSeats(groups, {
      ...preset,
      totalSeats: Math.max(1, totalSeats),
    });
  }, [seatParties, totalSeats]);

  return (
    <div className="studio-panel p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between border-b-[1.5px] border-[#090A0F] pb-3">
        <div>
          <div className="eyebrow">{lang === 'tr' ? 'Meclis' : 'Parliament'}</div>
          <h2 className="text-heading font-bold text-[#090A0F]">
            {lang === 'tr' ? 'Cumhuriyet Meclisi' : 'TRNC Assembly'}
          </h2>
        </div>
        <span className="px-3 py-1 bg-[#090A0F] text-white text-body font-bold">
          {totalSeats} {lang === 'tr' ? 'MV' : 'MPs'}
        </span>
      </div>

      {/* Exact Wikimedia Reference 50-Seat Diagram */}
      <div className="flex flex-col items-center py-2 studio-map-grid border border-[#090A0F]/15 p-4">
        <svg viewBox="0 0 420 206" className="w-full h-auto overflow-visible">
          {seatDots.map((dot, idx) => (
            <circle
              key={idx}
              cx={dot.x}
              cy={dot.y}
              r={dot.r}
              fill={dot.color}
              className="transition-colors duration-150"
            >
              <title>{dot.label}</title>
            </circle>
          ))}

          <text
            x="210"
            y="188"
            textAnchor="middle"
            className="fill-[#090A0F] text-[34px] font-bold tracking-tight"
          >
            {totalSeats}
          </text>
        </svg>
      </div>

      {/* Interactive Coalition & Majority Builder (matches Turkey ParliamentHemicycle) */}
      <div className="border border-[#090A0F]/25 bg-slate-50/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#090A0F]">
              {lang === 'tr' ? 'Koalisyon & Çoğunluk Hesaplayıcı' : 'Coalition & Majority Builder'}
            </div>
            <div className="text-[11px] text-slate-500">
              {lang === 'tr'
                ? 'Meclis çoğunluğunu test etmek için partilere tıklayın'
                : 'Click parties to test parliamentary majorities'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedParties.length > 0 && (
              <button
                type="button"
                onClick={() => setCoalitionIds([])}
                className="px-2 py-0.5 text-[11px] font-semibold border border-[#090A0F]/30 bg-white hover:bg-slate-100 text-[#090A0F]"
              >
                {lang === 'tr' ? 'Temizle' : 'Clear'}
              </button>
            )}
            <div className="px-2.5 py-1 bg-[#090A0F] text-white text-micro font-mono font-bold tabular-nums">
              {coalitionSeats} / {totalSeats} MV
              {selectedParties.length > 0 && (
                <span className="text-slate-300 font-normal ml-1.5">
                  ({formatPct(coalitionVotePct, lang, 1)})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {seatParties.map((p) => {
            const active = coalitionIds.includes(p.id);
            const fg = active ? getContrastTextColor(p.color) : undefined;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  setCoalitionIds((prev) =>
                    prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                  )
                }
                className={`inline-flex items-center gap-1.5 px-2 py-1 text-micro font-bold border transition-all ${
                  active
                    ? ''
                    : 'bg-white text-[#090A0F] border-[#090A0F]/30 hover:border-[#090A0F]'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: p.color,
                        color: fg,
                        borderColor: p.color,
                      }
                    : undefined
                }
              >
                {!active && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                )}
                <span>{p.shortName}</span>
                <span className="font-mono opacity-85">{p.seats}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div className="relative h-4 bg-white border border-[#090A0F]/30 flex overflow-hidden">
            {selectedParties.map((p) => (
              <div
                key={p.id}
                style={{ width: `${(p.seats / totalSeats) * 100}%`, backgroundColor: p.color }}
                title={`${p.shortName}: ${p.seats} MV`}
                className="h-full transition-all duration-200"
              />
            ))}
            {[majMark, constMark].map((mark) => (
              <div
                key={mark}
                style={{ left: `${(mark / totalSeats) * 100}%` }}
                className="absolute top-0 bottom-0 w-[1.5px] bg-[#090A0F]/75 pointer-events-none"
                title={`${mark} MV`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono">
            <div className="flex items-center gap-2.5 text-slate-600">
              <span className={coalitionSeats >= majMark ? 'font-bold text-emerald-700' : ''}>
                {majMark} {lang === 'tr' ? 'Salt' : 'Maj.'}
              </span>
              <span className={coalitionSeats >= constMark ? 'font-bold text-emerald-700' : ''}>
                {constMark} {lang === 'tr' ? 'Anayasa' : 'Const.'}
              </span>
            </div>

            <div className="font-bold">
              {coalitionSeats === 0 ? (
                <span className="text-slate-400">
                  {lang === 'tr' ? 'Parti seçilmedi' : 'No party selected'}
                </span>
              ) : coalitionSeats >= constMark ? (
                <span className="text-emerald-700">
                  {lang === 'tr'
                    ? `Anayasa Değişikliği (+${coalitionSeats - constMark})`
                    : `Constitutional (+${coalitionSeats - constMark})`}
                </span>
              ) : coalitionSeats >= majMark ? (
                <span className="text-emerald-700">
                  {lang === 'tr'
                    ? `Salt Çoğunluk (+${coalitionSeats - majMark}) · ${constMark}'e ${
                        constMark - coalitionSeats
                      }`
                    : `Majority (+${coalitionSeats - majMark})`}
                </span>
              ) : (
                <span className="text-amber-700">
                  {lang === 'tr'
                    ? `${majMark}'e ${majMark - coalitionSeats} MV kaldı`
                    : `${majMark - coalitionSeats} short of ${majMark}`}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const KktcResultsTable: React.FC = () => {
  const {
 lang, baselineId, parties, activeScope, projection, baselineProjection
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    baselineId: s.baselineId,
    parties: s.parties,
    activeScope: s.activeScope,
    projection: s.projection,
    baselineProjection: s.baselineProjection,
  }))
);
  const [forceNational, setForceNational] = useState(false);
  const t = translations[lang];

  useEffect(() => {
    setForceNational(false);
  }, [activeScope]);

  const effectiveType = forceNational ? 'national' : activeScope.type;
  const partyById = useMemo(
    () => Object.fromEntries(parties.map((p) => [p.id, p])),
    [parties]
  );

  const scopeView = useMemo(() => {
    if (effectiveType === 'district' && activeScope.type === 'district') {
      const dRes = projection.districtResults[activeScope.districtId];
      if (dRes) {
        const flipCallouts =
          dRes.votesToFlipLastSeat > 0 && dRes.lastSeatWinnerPartyId && dRes.closestChallengerPartyId
            ? [
                {
                  districtName: dRes.name,
                  winnerShort:
                    partyById[dRes.lastSeatWinnerPartyId]?.shortName ?? dRes.lastSeatWinnerPartyId,
                  challengerShort:
                    partyById[dRes.closestChallengerPartyId]?.shortName ??
                    dRes.closestChallengerPartyId,
                  votesToFlip: dRes.votesToFlipLastSeat,
                },
              ]
            : [];
        return {
          isScoped: true,
          title: `${dRes.name} (${dRes.mpCount} MV)`,
          shares: dRes.partyShares,
          votes: dRes.totalPartyVotes,
          seats: dRes.partySeats,
          baseSeats: baselineProjection.districtResults[dRes.id]?.partySeats ?? {},
          totalSeats: dRes.mpCount || 1,
          turnout: dRes.turnout,
          validVotes: dRes.totalValidVotes,
          activePairs: dRes.activeJointListPairs || [],
          flipCallouts,
        };
      }
    }

    return {
      isScoped: false,
      title:
        lang === 'tr'
          ? 'Ulusal oy dağılımı ve milletvekili tablosu'
          : 'National vote share and seat table',
      shares: projection.nationalPartyShares,
      votes: projection.nationalPartyVotes,
      seats: projection.partyTotalSeats,
      baseSeats: baselineProjection.partyTotalSeats,
      totalSeats: projection.totalSeatsAllocated || 50,
      turnout: projection.totalTurnout,
      validVotes: projection.totalValidVotes,
      activePairs: projection.jointListSummary || [],
      flipCallouts: [],
    };
  }, [effectiveType, activeScope, projection, baselineProjection, lang, partyById]);

  const guestsByHost: Record<string, string[]> = {};
  const hostsByGuest: Record<string, string[]> = {};
  for (const pr of scopeView.activePairs) {
    const sShort = partyById[pr.sourcePartyId]?.shortName || pr.sourcePartyId;
    const tShort = partyById[pr.targetPartyId]?.shortName || pr.targetPartyId;
    (guestsByHost[pr.targetPartyId] ||= []).push(sShort);
    (hostsByGuest[pr.sourcePartyId] ||= []).push(tShort);
  }

  return (
    <div className="studio-panel p-5 flex flex-col gap-4">
      <div className="border-b-[1.5px] border-[#090A0F] pb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-heading font-bold text-[#090A0F]">{scopeView.title}</h2>
          <p className="text-micro font-mono text-slate-500 tabular-nums">
            {lang === 'tr' ? 'Geçerli oy:' : 'Valid votes:'}{' '}
            <strong className="text-[#090A0F]">{formatInt(scopeView.validVotes, lang)}</strong>
            {' · '}
            {lang === 'tr' ? 'Katılım:' : 'Turnout:'}{' '}
            <strong className="text-[#090A0F]">{formatPct(scopeView.turnout, lang, 1)}</strong>
          </p>
        </div>

        {activeScope.type !== 'national' && (
          <div className="inline-flex border border-[#090A0F] text-micro font-bold bg-white">
            <button
              type="button"
              onClick={() => setForceNational(false)}
              className={`px-2.5 py-1 transition-colors ${
                !forceNational ? 'bg-[#090A0F] text-white' : 'text-[#090A0F] hover:bg-slate-100'
              }`}
            >
              {lang === 'tr' ? 'Seçili Birim' : 'Selected Unit'}
            </button>
            <button
              type="button"
              onClick={() => setForceNational(true)}
              className={`px-2.5 py-1 border-l border-[#090A0F] transition-colors ${
                forceNational ? 'bg-[#090A0F] text-white' : 'text-[#090A0F] hover:bg-slate-100'
              }`}
            >
              {lang === 'tr' ? 'Ulusal' : 'National'}
            </button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-body border-collapse">
          <thead>
            <tr className="border-b-[1.5px] border-[#090A0F] bg-[#F4F5F7] text-[#090A0F] text-micro font-bold">
              <th className="py-2.5 px-2 text-left">{t.partyCol}</th>
              <th className="py-2.5 px-2 text-right">{t.voteShareCol}</th>
              <th className="py-2.5 px-2 text-right">{t.votesCol}</th>
              <th className="py-2.5 px-2 text-right">{t.seatsCol}</th>
              <th className="py-2.5 px-2 text-right">{lang === 'tr' ? 'Meclis %' : 'Seat %'}</th>
              <th className="py-2.5 px-2 text-right">
                {baselineId === 'kktc_2022_tek_bolge' ? '±2022' : lang === 'tr' ? '±Baz' : '±Base'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#090A0F]/15">
            {parties
              .filter((p) => !p.isHidden)
              .map((p) => {
                const share = scopeView.shares[p.id] || 0;
                const votes = scopeView.votes[p.id] || 0;
                const seats = scopeView.seats[p.id] || 0;
                const baseSeats = scopeView.baseSeats[p.id] ?? 0;
                const seatDiff = seats - baseSeats;
                const guestsHere = guestsByHost[p.id];
                const hostsHere = hostsByGuest[p.id];

                return (
                  <tr key={p.id} className="hover:bg-[#F4F5F7] transition-colors">
                    <td className="py-2.5 px-2 flex items-center gap-2 flex-wrap">
                      <PartyLogo
                        logoUrl={p.logoUrl}
                        color={p.color}
                        preserveColors={p.logoPreserveColors}
                        alt={p.shortName}
                        className="w-5 h-5"
                        fallbackSwatch
                      />
                      <span className="font-bold text-[#090A0F]">{p.shortName}</span>
                      {guestsHere && guestsHere.length > 0 && (
                        <span className="px-1.5 py-0.2 bg-[#F4F5F7] border border-[#090A0F]/35 text-[10px] font-mono font-bold text-[#090A0F]">
                          +{guestsHere.join('+')}
                        </span>
                      )}
                      {hostsHere && hostsHere.length > 0 && (
                        <span className="px-1.5 py-0.2 bg-slate-100 border border-slate-300 text-[10px] font-mono text-slate-600">
                          → {hostsHere.join(', ')}
                        </span>
                      )}
                      <span className="text-slate-500 text-micro truncate max-w-[180px] hidden sm:inline">
                        {p.fullName}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold text-[#090A0F]">
                      {formatPct(share, lang, 2)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-600">
                      {formatInt(votes, lang)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold text-[#090A0F] text-title">
                      {seats}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-500">
                      {formatPct((seats / scopeView.totalSeats) * 100, lang, 1)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold">
                      {seatDiff > 0 ? (
                        <span className="text-emerald-700">+{seatDiff}</span>
                      ) : seatDiff < 0 ? (
                        <span className="text-rose-700">{seatDiff}</span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {scopeView.flipCallouts.length > 0 && (
        <div className="border-t border-slate-200 pt-2.5 flex flex-wrap gap-2">
          {scopeView.flipCallouts.map((fc) => (
            <div
              key={fc.districtName}
              className="text-micro font-mono bg-amber-50 border border-amber-300 px-2.5 py-1 text-[#090A0F]"
            >
              <span className="font-bold">{fc.districtName}:</span>{' '}
              {lang === 'tr' ? 'Son sandalye' : 'Last seat'}{' '}
              <strong>{fc.winnerShort}</strong> → <strong>{fc.challengerShort}</strong>:{' '}
              <span className="font-bold text-amber-800">+{formatInt(fc.votesToFlip, lang)}</span>{' '}
              {lang === 'tr' ? 'oy' : 'votes'}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
