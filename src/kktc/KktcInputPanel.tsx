import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BatchedRangeSlider } from '../components/BatchedRangeSlider';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  Sparkles,
  TableProperties,
  Unlock,
  Users,
} from 'lucide-react';
import { PartyLogo } from '../components/PartyLogo';
import { PollQuickEntryModal } from '../components/PollQuickEntryModal';
import { TurnoutMobilizationDrawer } from '../components/TurnoutMobilizationDrawer';
import { translations } from '../i18n/translations';
import { SwingMode } from '../types/election';
import { formatInt, formatPct } from '../utils/format';
import { KktcBaselineId, getKktcBaseline, isKktcTekBolgeBaseline } from './kktcData';
import { useKktcStore } from './useKktcStore';

export const KktcInputPanel: React.FC = () => {
  const {

    lang,
    baselineId,
    swingMode,
    parties,
    nationalTargetShares,
    nationalTargetTurnout,
    districtOverrides,
    activeScope,
    projection,
    baselineProjection,
    partyTurnoutMultipliers,
    districtTurnoutMultipliers,
    setBaselineId,
    setSwingMode,
    setActiveScope,
    updateNationalPartyShare,
    setNationalSharesBulk,
    normalizeNationalShares,
    sendRemainderToOther,
    setNationalTurnout,
    setNationalRegisteredVotersScale,
    updateDistrictShare,
    normalizeDistrictShares,
    updateDistrictTurnout,
    updateDistrictRegisteredVoters,
    setPartyTurnoutMultiplier,
    resetPartyTurnoutMultipliers,
    setDistrictTurnoutMultiplier,
    resetDistrictTurnoutMultipliers,
    unlockDistrict,
} = useKktcStore(
  useShallow((s) => ({
    lang: s.lang,
    baselineId: s.baselineId,
    swingMode: s.swingMode,
    parties: s.parties,
    nationalTargetShares: s.nationalTargetShares,
    nationalTargetTurnout: s.nationalTargetTurnout,
    districtOverrides: s.districtOverrides,
    activeScope: s.activeScope,
    projection: s.projection,
    baselineProjection: s.baselineProjection,
    partyTurnoutMultipliers: s.partyTurnoutMultipliers,
    districtTurnoutMultipliers: s.districtTurnoutMultipliers,
    setBaselineId: s.setBaselineId,
    setSwingMode: s.setSwingMode,
    setActiveScope: s.setActiveScope,
    updateNationalPartyShare: s.updateNationalPartyShare,
    setNationalSharesBulk: s.setNationalSharesBulk,
    normalizeNationalShares: s.normalizeNationalShares,
    sendRemainderToOther: s.sendRemainderToOther,
    setNationalTurnout: s.setNationalTurnout,
    setNationalRegisteredVotersScale: s.setNationalRegisteredVotersScale,
    updateDistrictShare: s.updateDistrictShare,
    normalizeDistrictShares: s.normalizeDistrictShares,
    updateDistrictTurnout: s.updateDistrictTurnout,
    updateDistrictRegisteredVoters: s.updateDistrictRegisteredVoters,
    setPartyTurnoutMultiplier: s.setPartyTurnoutMultiplier,
    resetPartyTurnoutMultipliers: s.resetPartyTurnoutMultipliers,
    setDistrictTurnoutMultiplier: s.setDistrictTurnoutMultiplier,
    resetDistrictTurnoutMultipliers: s.resetDistrictTurnoutMultipliers,
    unlockDistrict: s.unlockDistrict,
  }))
);

  const [showMinorParties, setShowMinorParties] = useState(false);
  const [showVoterDetails, setShowVoterDetails] = useState(false);
  const [pollModalOpen, setPollModalOpen] = useState(false);

  const t = translations[lang];

  const districts = useMemo(
    () =>
      Object.values(projection.districtResults).sort((a, b) =>
        a.id.localeCompare(b.id, 'tr')
      ),
    [projection.districtResults]
  );

  const visibleParties = useMemo(() => parties.filter((p) => !p.isHidden), [parties]);

  const activeDistrict =
    activeScope.type === 'district'
      ? projection.districtResults[activeScope.districtId]
      : null;

  const isDistrictLocked = Boolean(
    activeDistrict && districtOverrides[activeDistrict.id]?.isLocked
  );

  const currentShares = activeDistrict
    ? activeDistrict.partyShares
    : nationalTargetShares;

  const currentBaseShares = activeDistrict
    ? baselineProjection.districtResults[activeDistrict.id]?.partyShares || {}
    : baselineProjection.nationalPartyShares;

  const currentTurnout = activeDistrict ? activeDistrict.turnout : nationalTargetTurnout;
  const currentVoters = activeDistrict
    ? activeDistrict.registeredVoters
    : projection.totalRegisteredVoters;
  const currentValidVotes = activeDistrict
    ? activeDistrict.totalValidVotes
    : projection.totalValidVotes;

  const baseDatasetTotalVoters = useMemo(
    () =>
      getKktcBaseline(baselineId).ilceler.reduce((acc, i) => acc + i.registeredVoters, 0),
    [baselineId]
  );

  const shareSum = useMemo(
    () => visibleParties.reduce((acc, p) => acc + Math.max(0, currentShares[p.id] ?? 0), 0),
    [visibleParties, currentShares]
  );
  const sumDiff = shareSum - 100;
  const isSumBalanced = Math.abs(sumDiff) < 0.08;

  const handleShareChange = (partyId: string, val: number) => {
    if (activeDistrict) {
      updateDistrictShare(activeDistrict.id, partyId, val);
    } else {
      updateNationalPartyShare(partyId, val);
    }
  };

  const handleTurnoutChange = (val: number) => {
    const clamped = Math.max(10, Math.min(100, val));
    if (activeDistrict) updateDistrictTurnout(activeDistrict.id, clamped);
    else setNationalTurnout(clamped);
  };

  const handleVotersChange = (val: number) => {
    if (activeDistrict) {
      updateDistrictRegisteredVoters(activeDistrict.id, val);
    } else if (baseDatasetTotalVoters > 0) {
      setNationalRegisteredVotersScale(val / baseDatasetTotalVoters);
    }
  };

  return (
    <div className="studio-panel p-4 flex flex-col gap-3.5">
      {/* Model Parameters: Base Election & Swing Mode */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <label className="eyebrow">
            {lang === 'tr' ? 'Baz seçim' : 'Base election'}
          </label>
          <select
            value={baselineId}
            onChange={(e) => setBaselineId(e.target.value as KktcBaselineId)}
            className="studio-input border-[#090A0F] px-2 py-1.5 text-body font-bold text-[#090A0F] cursor-pointer"
          >
            <option value="kktc_2026_tek_bolge">
              {lang === 'tr' ? '2026 Tek Bölge (Güncel)' : '2026 Single List (Current)'}
            </option>
            <option value="kktc_2022_tek_bolge">
              {lang === 'tr' ? '2022 Resmî Tek Bölge' : '2022 Official Single List'}
            </option>
            <option value="kktc_2022_sandik_bolgesel">
              {lang === 'tr' ? 'Bölgesel (Sentetik)' : 'Regional (Synthetic)'}
            </option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="eyebrow">
            {lang === 'tr' ? 'Salınım modeli' : 'Swing model'}
          </label>
          <select
            value={swingMode}
            onChange={(e) => setSwingMode(e.target.value as SwingMode)}
            className="studio-input border-[#090A0F] px-2 py-1.5 text-body font-bold text-[#090A0F] cursor-pointer"
          >
            <option value="proportional">
              {lang === 'tr' ? 'Oransal (PS)' : 'Proportional (PS)'}
            </option>
            <option value="uniform">{lang === 'tr' ? 'Tekdüze (UNS)' : 'Uniform (UNS)'}</option>
          </select>
        </div>
      </div>

      {/* District / Scope Picker */}
      <select
        value={activeDistrict ? activeDistrict.id : 'NATIONAL'}
        onChange={(e) => {
          const v = e.target.value;
          setActiveScope(
            v === 'NATIONAL' ? { type: 'national' } : { type: 'district', districtId: v }
          );
        }}
        className="w-full studio-input border-[#090A0F] px-2.5 py-1.5 text-body font-bold text-[#090A0F] bg-white cursor-pointer"
      >
        <option value="NATIONAL">
          {lang === 'tr' ? 'KKTC Geneli (6 Seçim Bölgesi · 50 MV)' : 'National (6 Districts · 50 MPs)'}
        </option>
        {districts.map((d) => (
          <option key={d.id} value={d.id}>
            {d.id} · {d.name} ({d.mpCount} MV)
            {districtOverrides[d.id]?.isLocked ? ' 🔒' : ''}
          </option>
        ))}
      </select>

      {/* Active Unit Monochrome Banner */}
      <div className="studio-dark-surface bg-[#090A0F] text-white p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <h2 className="text-title font-bold truncate">
              {activeDistrict
                ? `${activeDistrict.id} · ${activeDistrict.name}`
                : lang === 'tr'
                ? 'KKTC Geneli'
                : 'TRNC National'}
            </h2>
          </div>
          <p className="text-micro text-slate-400 mt-0.5">
            {activeDistrict
              ? lang === 'tr'
                ? `Seçim bölgesi (${activeDistrict.mpCount} milletvekili)`
                : `Electoral district (${activeDistrict.mpCount} MPs)`
              : lang === 'tr'
              ? 'Cumhuriyet Meclisi · 50 milletvekili · 6 seçim bölgesi'
              : 'TRNC Assembly · 50 MPs · 6 electoral districts'}
          </p>
        </div>

        {activeDistrict && (
          <div className="shrink-0">
            {isDistrictLocked ? (
              <button
                type="button"
                onClick={() => unlockDistrict(activeDistrict.id)}
                className="inline-flex items-center gap-1 px-2 py-1 text-micro font-bold bg-amber-400 text-[#090A0F] hover:bg-amber-300"
                title={t.resetUnitLock}
              >
                <Lock className="w-3 h-3" />
                <span>{lang === 'tr' ? 'Kilitli ×' : 'Locked ×'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-micro border border-slate-700 text-slate-300">
                <Unlock className="w-3 h-3 text-slate-400" />
                <span>{lang === 'tr' ? 'Otomatik' : 'Auto'}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {activeDistrict && isKktcTekBolgeBaseline(baselineId) && (
        <div className="px-2.5 py-1.5 bg-[#F4F5F7] border border-[#090A0F]/25 text-micro font-mono text-slate-700 leading-snug">
          {lang === 'tr'
            ? "Tek Seçim Bölgesi: buradaki oy/katılım değişikliği ada geneli havuza yansır ve tüm 6 ilçedeki D'Hondt hesabını etkiler."
            : "Single Island Constituency: changes here flow into the island-wide pool driving D'Hondt seats in all 6 districts."}
        </div>
      )}

      {/* Total Share Indicator & Normalization Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-100 border border-[#090A0F] px-3 py-2">
        <div className="flex items-center gap-1.5 text-body">
          <CheckCircle2
            className={`w-4 h-4 ${isSumBalanced ? 'text-emerald-600' : 'text-amber-600'}`}
          />
          <span className="text-slate-600 font-medium">{lang === 'tr' ? 'Toplam:' : 'Total:'}</span>
          <span className={`font-bold ${isSumBalanced ? 'text-[#090A0F]' : 'text-amber-700'}`}>
            {formatPct(shareSum, lang, 1)}
          </span>
          {!isSumBalanced && (
            <span className="text-micro font-bold text-amber-700">
              ({sumDiff >= 0 ? `+${formatPct(sumDiff, lang, 1)}` : formatPct(sumDiff, lang, 1)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!activeDistrict && (
            <button
              type="button"
              onClick={() => setPollModalOpen(true)}
              className="studio-btn px-2 py-1 text-micro font-bold"
              title={
                lang === 'tr'
                  ? 'Hızlı yüzde yapıştır veya tablodan gir'
                  : 'Paste or enter percentages quickly'
              }
            >
              <TableProperties className="w-3 h-3" />
              <span>{lang === 'tr' ? 'Yapıştır' : 'Paste'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              activeDistrict ? normalizeDistrictShares(activeDistrict.id) : normalizeNationalShares()
            }
            className="studio-btn px-2 py-1 text-micro"
          >
            <Sparkles className="w-3 h-3" />
            <span>{t.normalize100}</span>
          </button>
          {!activeDistrict && (
            <button
              type="button"
              onClick={sendRemainderToOther}
              className="studio-btn px-2 py-1 text-micro"
            >
              <span>{t.sendToOther}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sharp Single-Row Party Signal Sliders */}
      {(() => {
        const renderPartyRow = (party: (typeof parties)[number]) => {
          const val = Number((currentShares[party.id] ?? 0).toFixed(2));
          const baseVal = Number((currentBaseShares[party.id] ?? 0).toFixed(2));
          const delta = val - baseVal;
          const seats = activeDistrict
            ? activeDistrict.partySeats[party.id] ?? 0
            : projection.partyTotalSeats[party.id] ?? 0;

          return (
            <div
              key={party.id}
              className="group flex items-center gap-2.5 py-2 px-1 hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-2 w-24 shrink-0">
                <PartyLogo
                  logoUrl={party.logoUrl}
                  color={party.color}
                  preserveColors={party.logoPreserveColors}
                  alt={party.shortName}
                  className="w-5 h-5"
                  fallbackSwatch
                />
                <span className="font-bold text-body text-[#090A0F] truncate" title={party.fullName}>
                  {party.shortName}
                </span>
              </div>

              <div className="flex-1 flex items-center">
                <BatchedRangeSlider
                  min={0}
                  max={70}
                  step={0.1}
                  value={Math.min(70, val)}
                  onCommit={(nextVal) => handleShareChange(party.id, nextVal)}
                  className="w-full studio-slider"
                />
              </div>

              <span
                className={`w-12 text-right text-micro font-bold shrink-0 ${
                  delta > 0.05
                    ? 'text-emerald-600'
                    : delta < -0.05
                    ? 'text-rose-600'
                    : 'text-slate-400'
                }`}
              >
                {delta >= 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
              </span>

              <div className="relative flex items-center shrink-0">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  value={val}
                  onChange={(e) => handleShareChange(party.id, parseFloat(e.target.value) || 0)}
                  className="w-[74px] studio-input border-[#090A0F] pr-5 pl-1.5 py-1 text-right text-body font-bold text-[#090A0F] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="absolute right-1.5 text-micro text-slate-400 pointer-events-none">
                  %
                </span>
              </div>

              <span
                className={`w-14 text-center py-1 text-micro font-bold shrink-0 border ${
                  seats > 0
                    ? 'bg-[#090A0F] text-white border-[#090A0F]'
                    : 'bg-slate-100 text-slate-400 border-slate-200'
                }`}
              >
                {seats} {lang === 'tr' ? 'MV' : 'MP'}
              </span>
            </div>
          );
        };

        const keepTamInMain = baselineId === 'kktc_2026_tek_bolge';
        const majorParties = visibleParties.filter(
          (p) => !p.isOther && ((currentShares[p.id] ?? 0) >= 1.0 || (keepTamInMain && p.id === 'TAM'))
        );
        const minorParties = visibleParties.filter(
          (p) => !p.isOther && (currentShares[p.id] ?? 0) < 1.0 && !(keepTamInMain && p.id === 'TAM')
        );
        const otherParties = visibleParties.filter((p) => p.isOther);
        const minorSum = minorParties.reduce(
          (acc, p) => acc + (currentShares[p.id] ?? 0),
          0
        );

        return (
          <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {majorParties.map(renderPartyRow)}

            {minorParties.length > 0 && (
              <div className="bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => setShowMinorParties((prev) => !prev)}
                  className="w-full py-2 px-1.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {showMinorParties ? (
                      <ChevronUp className="w-3.5 h-3.5 text-[#090A0F] shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#090A0F] shrink-0" />
                    )}
                    <span className="text-micro font-bold uppercase tracking-wider text-[#090A0F]">
                      {lang === 'tr'
                        ? `Küçük Partiler (<%1) · ${minorParties.length}`
                        : `Minor Parties (<1%) · ${minorParties.length}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {!showMinorParties &&
                      minorParties.map((p) => (
                        <span
                          key={p.id}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono font-bold bg-white border border-slate-300 text-[#090A0F]"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          {p.shortName} {(currentShares[p.id] ?? 0).toFixed(1)}
                        </span>
                      ))}
                    <span className="text-micro font-mono font-bold text-slate-600">
                      %{minorSum.toFixed(2)}
                    </span>
                  </div>
                </button>

                {showMinorParties && (
                  <div className="divide-y divide-slate-200 border-t border-slate-200 bg-white">
                    {minorParties.map(renderPartyRow)}
                  </div>
                )}
              </div>
            )}

            {otherParties.map(renderPartyRow)}
          </div>
        );
      })()}

      {/* Expandable Turnout & Registered Voters Section */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setShowVoterDetails((v) => !v)}
          className="w-full flex items-center justify-between text-body font-bold text-[#090A0F] hover:bg-slate-100 px-2.5 py-2 border border-slate-300"
        >
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>
              {lang === 'tr' ? 'Katılım' : 'Turnout'}: {formatPct(currentTurnout, lang, 1)} ·{' '}
              {lang === 'tr' ? 'Geçerli oy' : 'Valid votes'}: {formatInt(currentValidVotes, lang)}
            </span>
          </div>
          {showVoterDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showVoterDetails && (
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 border border-[#090A0F] p-2.5 text-body">
            <div>
              <label className="block text-micro font-medium text-slate-500 mb-1">
                {t.registeredVoters}
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={Math.round(currentVoters)}
                onChange={(e) => handleVotersChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-full studio-input border-[#090A0F] px-2 py-1.5 sm:py-1 text-body font-bold"
              />
            </div>

            <div>
              <label className="block text-micro font-medium text-slate-500 mb-1">
                {t.turnoutPct}
              </label>
              <input
                type="number"
                min={10}
                max={100}
                step={0.1}
                value={Number(currentTurnout.toFixed(2))}
                onChange={(e) => handleTurnoutChange(parseFloat(e.target.value) || 0)}
                className="w-full studio-input border-[#090A0F] px-2 py-1.5 sm:py-1 text-body font-bold"
              />
            </div>

            <div>
              <label className="block text-micro font-medium text-slate-500 mb-1">
                {t.validVotes}
              </label>
              <div className="px-2 py-1.5 sm:py-1 bg-white border border-[#090A0F] text-body font-bold text-[#090A0F] truncate">
                {formatInt(currentValidVotes, lang)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Shared Differential Party Base Turnout Mobilization Drawer */}
      {(() => {
        const scopedDistId = activeDistrict?.id;
        const activeMults = scopedDistId
          ? districtTurnoutMultipliers[scopedDistId] ?? {}
          : partyTurnoutMultipliers;

        return (
          <TurnoutMobilizationDrawer
            lang={lang}
            scopeLabel={activeDistrict?.name ?? null}
            items={visibleParties.map((p) => ({
              id: p.id,
              shortName: p.shortName,
              label: p.fullName,
              color: p.color,
            }))}
            multipliers={activeMults}
            fallbackMultipliers={scopedDistId ? partyTurnoutMultipliers : undefined}
            onChange={(id, factor) => {
              if (scopedDistId) setDistrictTurnoutMultiplier(scopedDistId, id, factor);
              else setPartyTurnoutMultiplier(id, factor);
            }}
            onReset={() => {
              if (scopedDistId) resetDistrictTurnoutMultipliers(scopedDistId);
              else resetPartyTurnoutMultipliers();
            }}
          />
        );
      })()}

      <PollQuickEntryModal
        isOpen={pollModalOpen}
        onClose={() => setPollModalOpen(false)}
        lang={lang}
        scopeTitle={lang === 'tr' ? 'KKTC Geneli' : 'TRNC National'}
        items={visibleParties.map((p) => ({
          id: p.id,
          shortName: p.shortName,
          fullName: p.fullName,
          color: p.color,
          isOther: p.isOther,
          currentValue: nationalTargetShares[p.id] ?? 0,
        }))}
        onApply={(vals) => setNationalSharesBulk(vals)}
      />
    </div>
  );
};
