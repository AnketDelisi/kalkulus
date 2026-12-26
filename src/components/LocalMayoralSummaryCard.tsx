import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Building2, MapPin } from 'lucide-react';
import { useElectionStore } from '../store/useElectionStore';

export const LocalMayoralSummaryCard: React.FC = () => {
  const {
 lang, parties, localProjection, localProvinceMode, localDefections
} = useElectionStore(
  useShallow((s) => ({
    lang: s.lang,
    parties: s.parties,
    localProjection: s.localProjection,
    localProvinceMode: s.localProvinceMode,
    localDefections: s.localDefections,
  }))
);
  const refYear = localProjection.referenceYear ?? 2024;
  const provValues = Object.values(localProjection.provinceResults);
  const totalProvs = provValues.length || 81;
  const bbCount = provValues.filter((p) => p.isBuyuksehir).length;
  const ilMerkezCount = Math.max(0, totalProvs - bbCount);
  const totalIlces = Object.keys(localProjection.ilceResults).length || 973;

  const orderedParties = parties
    .filter((p) => !p.isOther)
    .map((p) => ({
      party: p,
      summary: localProjection.partySummaries[p.id],
    }))
    .filter((x) => x.summary && (x.summary.totalProvinceWins > 0 || x.summary.ilceWins > 0))
    .sort((a, b) => {
      if (b.summary.totalProvinceWins !== a.summary.totalProvinceWins) {
        return b.summary.totalProvinceWins - a.summary.totalProvinceWins;
      }
      return b.summary.ilceWins - a.summary.ilceWins;
    });

  return (
    <div className="bg-white border-[1.5px] border-[#090A0F] overflow-hidden">
      <div className="px-4 py-3 border-b-[1.5px] border-[#090A0F] flex items-center justify-between gap-2">
        <div>
          <h3 className="text-heading font-semibold text-[#090A0F] tracking-tight">
            {lang === 'tr' ? 'Belediye başkanlıkları özeti' : 'Mayoral summary'}
          </h3>
          <p className="text-micro text-slate-600">
            {localProvinceMode === 'merkez_ilce'
              ? lang === 'tr'
                ? `${bbCount} Büyükşehir (İl) + ${ilMerkezCount} İl (Merkez İlçe) + ${totalIlces} İlçe`
                : `${bbCount} Metropolitan + ${ilMerkezCount} Merkez + ${totalIlces} Districts`
              : lang === 'tr'
              ? `${totalProvs} İl (İl Geneli) + ${totalIlces} İlçe`
              : `${totalProvs} Provinces (Wide) + ${totalIlces} Districts`}
            {' · '}
            <span className="font-semibold text-[#090A0F]">
              {localDefections.referenceBaseline === 'current'
                ? lang === 'tr'
                  ? `Baz: Mevcut Yönetim${localDefections.includeKayyim ? ' (+Kayyım)' : ''}`
                  : `Ref: Current Control${localDefections.includeKayyim ? ' (+Trustees)' : ''}`
                : refYear === 2024
                ? lang === 'tr'
                  ? 'Baz: 31 Mart 2024'
                  : 'Ref: March 2024'
                : lang === 'tr'
                ? `Baz: ${refYear} Yerel`
                : `Ref: ${refYear} Local`}
            </span>
          </p>
        </div>

        <span className="px-2 py-1 text-micro font-mono font-bold bg-[#090A0F] text-white shrink-0">
          {totalProvs} İL / {totalIlces} İLÇE
        </span>
      </div>

      <div className="p-4 space-y-4">
        {/* Provincial Bar */}
        <div>
          <div className="flex items-center justify-between text-micro mb-1">
            <span className="font-semibold text-[#090A0F] flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              {lang === 'tr'
                ? `${totalProvs} İl Belediyesi (${bbCount} BB + ${ilMerkezCount} İl)`
                : `${totalProvs} Provincial Mayoralties`}
            </span>
            <span className="font-mono text-slate-500 tabular-nums">
              {localProjection.flippedProvinceIds.length}{' '}
              {lang === 'tr' ? 'el değiştirme' : 'flips'}
            </span>
          </div>

          <div className="h-5 border border-[#090A0F] flex overflow-hidden bg-slate-100">
            {orderedParties.map(({ party, summary }) => {
              if (summary.totalProvinceWins <= 0) return null;
              return (
                <div
                  key={party.id}
                  style={{
                    width: `${(summary.totalProvinceWins / totalProvs) * 100}%`,
                    backgroundColor: party.color,
                  }}
                  title={`${party.shortName}: ${summary.totalProvinceWins} il (${summary.buyuksehirWins} BB + ${summary.ilMerkezWins} İl)`}
                />
              );
            })}
          </div>
        </div>

        {/* District Bar */}
        <div>
          <div className="flex items-center justify-between text-micro mb-1">
            <span className="font-semibold text-[#090A0F] flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {lang === 'tr'
                ? `${totalIlces} İlçe Belediyesi`
                : `${totalIlces} District Mayoralties`}
            </span>
            <span className="font-mono text-slate-500 tabular-nums">
              {localProjection.flippedIlceIds.length} {lang === 'tr' ? 'el değiştirme' : 'flips'}
            </span>
          </div>

          <div className="h-4 border border-[#090A0F] flex overflow-hidden bg-slate-100">
            {orderedParties.map(({ party, summary }) => {
              if (summary.ilceWins <= 0) return null;
              return (
                <div
                  key={party.id}
                  style={{
                    width: `${(summary.ilceWins / totalIlces) * 100}%`,
                    backgroundColor: party.color,
                  }}
                  title={`${party.shortName}: ${summary.ilceWins} ilçe`}
                />
              );
            })}
          </div>
        </div>

        {/* Compact Scorecard per winning party */}
        <div className="divide-y divide-slate-200 border-t border-slate-200 pt-1">
          {orderedParties.map(({ party, summary }) => {
            const deltaProv = summary.deltaProvinceFrom2024;
            return (
              <div
                key={party.id}
                className="py-1.5 flex items-center justify-between text-body tabular-nums"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 shrink-0 border border-[#090A0F]"
                    style={{ backgroundColor: party.color }}
                  />
                  <span className="font-semibold text-[#090A0F]">{party.shortName}</span>
                  <span className="text-micro font-mono text-slate-500">
                    ({summary.buyuksehirWins} BB + {summary.ilMerkezWins} İl)
                  </span>
                </div>

                <div className="flex items-center gap-3 font-mono text-micro">
                  <span className="font-bold text-[#090A0F] text-body">
                    {summary.totalProvinceWins} {lang === 'tr' ? 'İl' : 'Prov'}
                  </span>
                  <span
                    className={`w-8 text-right font-semibold ${
                      deltaProv > 0
                        ? 'text-emerald-700'
                        : deltaProv < 0
                        ? 'text-rose-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {deltaProv > 0 ? `+${deltaProv}` : deltaProv === 0 ? '0' : deltaProv}
                  </span>
                  <span className="text-slate-600 w-16 text-right">
                    {summary.ilceWins} {lang === 'tr' ? 'ilçe' : 'dist'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
