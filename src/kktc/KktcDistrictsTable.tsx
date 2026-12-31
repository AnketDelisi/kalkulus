import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { AlertTriangle, Lock, Search, Table2, ZoomIn } from 'lucide-react';
import { getContrastTextColor } from '../utils/color';
import { formatInt, formatPct } from '../utils/format';
import { isKktcTekBolgeBaseline } from './kktcData';
import { useKktcStore } from './useKktcStore';

type DistrictsTab = 'districts' | 'closest';

export const KktcDistrictsTable: React.FC<{ onSelectAndGoToMap?: () => void }> = ({
  onSelectAndGoToMap,
}) => {
  const {

    lang,
    baselineId,
    parties,
    baselineProjection,
    districtOverrides,
    projection,
    setActiveScope,
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    baselineId: s.baselineId,
    parties: s.parties,
    baselineProjection: s.baselineProjection,
    districtOverrides: s.districtOverrides,
    projection: s.projection,
    setActiveScope: s.setActiveScope,
  }))
);

  const [activeTab, setActiveTab] = useState<DistrictsTab>('districts');
  const [searchQuery, setSearchQuery] = useState('');

  const partyMap = useMemo(
    () => Object.fromEntries(parties.map((p) => [p.id, p])),
    [parties]
  );

  const competingParties = useMemo(
    () => parties.filter((p) => !p.isOther && !p.isHidden),
    [parties]
  );

  const districts = useMemo(
    () =>
      Object.values(projection.districtResults).sort((a, b) =>
        a.id.localeCompare(b.id, 'tr')
      ),
    [projection.districtResults]
  );

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('tr');

  const filteredDistricts = useMemo(() => {
    if (!normalizedQuery) return districts;
    return districts.filter(
      (d) =>
        d.name.toLocaleLowerCase('tr').includes(normalizedQuery) ||
        d.id.toLocaleLowerCase('tr').includes(normalizedQuery) ||
        (partyMap[d.leadingPartyId]?.shortName || '')
          .toLocaleLowerCase('tr')
          .includes(normalizedQuery)
    );
  }, [districts, normalizedQuery, partyMap]);

  const closestRaces = useMemo(() => {
    const list = projection.closestDistrictRaces || [];
    if (!normalizedQuery) return list;
    return list.filter((d) => {
      const w = partyMap[d.lastSeatWinnerPartyId]?.shortName || '';
      const c = partyMap[d.closestChallengerPartyId]?.shortName || '';
      return (
        d.name.toLocaleLowerCase('tr').includes(normalizedQuery) ||
        d.id.toLocaleLowerCase('tr').includes(normalizedQuery) ||
        w.toLocaleLowerCase('tr').includes(normalizedQuery) ||
        c.toLocaleLowerCase('tr').includes(normalizedQuery)
      );
    });
  }, [projection.closestDistrictRaces, normalizedQuery, partyMap]);

  const handleFocusDistrict = (districtId: string) => {
    setActiveScope({ type: 'district', districtId });
    onSelectAndGoToMap?.();
  };

  return (
    <div className="studio-panel p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex border-[1.5px] border-[#090A0F] bg-[#F4F5F7] text-body font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('districts')}
            className={`px-3.5 py-2 inline-flex items-center gap-1.5 transition-colors ${
              activeTab === 'districts'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-200'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>
              {lang === 'tr'
                ? `Seçim Çevreleri (${districts.length})`
                : `Electoral Districts (${districts.length})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('closest')}
            className={`px-3.5 py-2 border-l-[1.5px] border-[#090A0F] inline-flex items-center gap-1.5 transition-colors ${
              activeTab === 'closest'
                ? 'bg-[#090A0F] text-white'
                : 'text-[#090A0F] hover:bg-slate-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {lang === 'tr'
                ? `En Yakın Yarışlar (${projection.closestDistrictRaces.length})`
                : `Closest Races (${projection.closestDistrictRaces.length})`}
            </span>
          </button>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === 'tr'
                ? 'İlçe veya parti ara...'
                : 'Search district or party...'
            }
            className="w-full studio-input pl-9 pr-3 py-1.5 text-body"
          />
        </div>
      </div>

      {activeTab === 'districts' ? (
        <div className="overflow-x-auto max-h-[580px] border-[1.5px] border-[#090A0F]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#090A0F] text-white studio-dark-surface z-10 text-micro font-medium">
              <tr>
                <th className="py-2.5 px-3">
                  {lang === 'tr' ? 'İlçe' : 'District'}
                </th>
                <th className="py-2.5 px-2.5 text-right">MV</th>
                <th className="py-2.5 px-2.5 text-right">
                  {lang === 'tr' ? 'Katılım' : 'Turnout'}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {lang === 'tr' ? 'Geçerli Oy' : 'Valid'}
                </th>
                <th className="py-2.5 px-2.5">
                  {lang === 'tr' ? 'Birinci' : 'Leader'}
                </th>
                <th className="py-2.5 px-2.5">
                  {lang === 'tr' ? 'Sandalye Dağılımı' : 'Seat Breakdown'}
                </th>
                {competingParties.map((p) => (
                  <th key={p.id} className="py-2.5 px-2 text-right font-mono">
                    {p.shortName}
                  </th>
                ))}
                <th className="py-2.5 px-2.5 text-right">
                  {lang === 'tr' ? 'Son MV Eşiği' : 'Last Seat Flip'}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {lang === 'tr' ? 'Odak' : 'Focus'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-body">
              {filteredDistricts.map((d) => {
                const lead = partyMap[d.leadingPartyId];
                const baselineLeadId = baselineProjection.districtResults[d.id]?.leadingPartyId;
                const flippedLeader = baselineLeadId && baselineLeadId !== d.leadingPartyId;
                const isLocked = Boolean(districtOverrides[d.id]?.isLocked);
                const seatEntries = Object.entries(d.partySeats)
                  .filter(([, s]) => s > 0)
                  .sort((a, b) => b[1] - a[1]);
                const flipWinner = partyMap[d.lastSeatWinnerPartyId];
                const flipChallenger = partyMap[d.closestChallengerPartyId];

                return (
                  <tr
                    key={d.id}
                    onClick={() => handleFocusDistrict(d.id)}
                    className="hover:bg-[#F4F5F7] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-micro px-1.5 py-0.5 bg-[#090A0F] text-white font-bold">
                          {d.id}
                        </span>
                        <span className="font-bold text-[#090A0F]">{d.name}</span>
                        {isLocked && (
                          <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                        )}
                        {flippedLeader && (
                          <span className="px-1.5 py-0.5 text-micro font-mono font-bold border border-[#090A0F] bg-[#F4F5F7] text-[#090A0F]">
                            {lang === 'tr' ? 'EL DEĞİŞTİRDİ' : 'FLIP'}
                          </span>
                        )}
                        {d.activeJointListPairs && d.activeJointListPairs.length > 0 && (
                          <span className="px-1.5 py-0.5 bg-[#F4F5F7] border border-[#090A0F]/35 text-micro font-mono text-[#090A0F]">
                            {d.activeJointListPairs
                              .map(
                                (pr) =>
                                  `${partyMap[pr.sourcePartyId]?.shortName || pr.sourcePartyId}→${
                                    partyMap[pr.targetPartyId]?.shortName || pr.targetPartyId
                                  }`
                              )
                              .join(', ')}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#090A0F]">
                      {d.mpCount}
                    </td>

                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-700">
                      {formatPct(d.turnout, lang, 1)}
                    </td>

                    <td className="py-2.5 px-2.5 text-right font-mono text-slate-600">
                      {formatInt(d.totalValidVotes, lang)}
                    </td>

                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      {lead && (
                        <span
                          className="inline-block px-2 py-0.5 text-micro font-bold border border-[#090A0F]"
                          style={{
                            backgroundColor: lead.color,
                            color: getContrastTextColor(lead.color),
                          }}
                        >
                          {lead.shortName} · {formatPct(d.partyShares[lead.id] || 0, lang, 1)}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <div className="flex items-center flex-wrap gap-1">
                        {seatEntries.map(([pid, s]) => {
                          const p = partyMap[pid];
                          if (!p) return null;
                          return (
                            <span
                              key={pid}
                              className="px-1.5 py-0.5 text-micro font-bold border border-[#090A0F]"
                              style={{
                                backgroundColor: p.color,
                                color: getContrastTextColor(p.color),
                              }}
                            >
                              {p.shortName} {s}
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    {competingParties.map((p) => {
                      const sh = d.partyShares[p.id] || 0;
                      const seats = d.partySeats[p.id] || 0;
                      return (
                        <td
                          key={p.id}
                          className="py-2.5 px-2 text-right font-mono text-micro tabular-nums whitespace-nowrap"
                        >
                          <span className="font-semibold text-[#090A0F]">{sh.toFixed(1)}%</span>
                          {seats > 0 && (
                            <span className="ml-1 font-bold text-slate-500">({seats})</span>
                          )}
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-2.5 text-right font-mono text-micro whitespace-nowrap">
                      {d.votesToFlipLastSeat > 0 && flipWinner && flipChallenger ? (
                        <span>
                          <strong>{flipWinner.shortName}</strong> →{' '}
                          <strong>{flipChallenger.shortName}</strong>{' '}
                          <span className="text-amber-700 font-bold">
                            +{formatInt(d.votesToFlipLastSeat, lang)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFocusDistrict(d.id);
                        }}
                        className="studio-btn px-2 py-0.5 text-micro inline-flex items-center gap-1"
                      >
                        <ZoomIn className="w-3 h-3" />
                        <span>{lang === 'tr' ? 'Harita' : 'Map'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredDistricts.length === 0 && (
                <tr>
                  <td
                    colSpan={8 + competingParties.length}
                    className="py-8 text-center text-slate-500 font-mono text-micro"
                  >
                    {lang === 'tr'
                      ? 'Aramayla eşleşen seçim çevresi bulunamadı.'
                      : 'No matching electoral districts found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[580px] border-[1.5px] border-[#090A0F]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#090A0F] text-white studio-dark-surface z-10 text-micro font-medium">
              <tr>
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">
                  {lang === 'tr' ? 'İlçe' : 'District'}
                </th>
                <th className="py-2.5 px-2.5 text-right">MV</th>
                <th className="py-2.5 px-2.5">
                  {lang === 'tr' ? 'Son Sandalyeyi Alan' : 'Last Seat Winner'}
                </th>
                <th className="py-2.5 px-2.5">
                  {lang === 'tr' ? 'En Yakın Rakip' : 'Closest Challenger'}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {isKktcTekBolgeBaseline(baselineId)
                    ? lang === 'tr'
                      ? 'Ada Geneli Eşik (Oy)'
                      : 'Island Votes to Flip'
                    : lang === 'tr'
                    ? 'Değişim Eşiği (Oy)'
                    : 'Votes to Flip'}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {isKktcTekBolgeBaseline(baselineId)
                    ? lang === 'tr'
                      ? 'Ada Oyu %'
                      : '% of Island Votes'
                    : lang === 'tr'
                    ? 'Geçerli Oy %'
                    : '% of Valid'}
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  {lang === 'tr' ? 'Odak' : 'Focus'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white text-body">
              {closestRaces.map((d, idx) => {
                const winner = partyMap[d.lastSeatWinnerPartyId];
                const challenger = partyMap[d.closestChallengerPartyId];
                const pctOfValid = d.pctToFlipLastSeat;

                return (
                  <tr
                    key={d.id}
                    onClick={() => handleFocusDistrict(d.id)}
                    className="hover:bg-[#F4F5F7] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono text-micro text-slate-500 font-bold">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-micro px-1.5 py-0.5 bg-[#090A0F] text-white font-bold">
                          {d.id}
                        </span>
                        <span className="font-bold text-[#090A0F]">{d.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#090A0F]">
                      {d.mpCount}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      {winner && (
                        <span
                          className="inline-block px-2 py-0.5 text-micro font-bold border border-[#090A0F]"
                          style={{
                            backgroundColor: winner.color,
                            color: getContrastTextColor(winner.color),
                          }}
                        >
                          {winner.shortName} · {d.partySeats[winner.id] || 0} MV
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      {challenger && (
                        <span
                          className="inline-block px-2 py-0.5 text-micro font-bold border border-[#090A0F]"
                          style={{
                            backgroundColor: challenger.color,
                            color: getContrastTextColor(challenger.color),
                          }}
                        >
                          {challenger.shortName} · {d.partySeats[challenger.id] || 0} MV
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono font-bold text-amber-700 whitespace-nowrap">
                      +{formatInt(d.votesToFlipLastSeat, lang)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono text-micro text-slate-600 whitespace-nowrap">
                      {pctOfValid.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFocusDistrict(d.id);
                        }}
                        className="studio-btn px-2 py-0.5 text-micro inline-flex items-center gap-1"
                      >
                        <ZoomIn className="w-3 h-3" />
                        <span>{lang === 'tr' ? 'Harita' : 'Map'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {closestRaces.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 font-mono text-micro">
                    {lang === 'tr'
                      ? 'En yakın yarış bulunamadı.'
                      : 'No close races found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
