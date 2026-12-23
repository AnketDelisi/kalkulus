import React from 'react';
import { Award, CheckCircle2, Info, Scale, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { DHondtMode, SwingMode } from '../../types/election';
import { formatPct } from '../../utils/format';
import { RulesAdapter } from './types';

interface SystemOption {
  id: DHondtMode;
  group: 'pr' | 'majoritarian';
  titleTr: string;
  titleEn: string;
  descTr: string;
  descEn: string;
  badgeTr?: string;
  badgeEn?: string;
}

const SYSTEM_OPTIONS: SystemOption[] = [
  {
    id: '2022_separate',
    group: 'pr',
    titleTr: "2022–Mevcut · Ayrı Listeli D'Hondt",
    titleEn: "2022–Current · Separate-List D'Hondt",
    descTr: "Partiler barajı ittifakla veya tek geçer; her çevrede sandalyeler partilere ayrı D'Hondt ile dağıtılır.",
    descEn: "Threshold checked via alliance or solo; district seats allocated directly per party with D'Hondt.",
  },
  {
    id: '2018_alliance',
    group: 'pr',
    titleTr: "2018–2022 · İttifak İçi D'Hondt",
    titleEn: "2018–2022 · Intra-Alliance D'Hondt",
    descTr: "Önce ittifaklar arasında D'Hondt ile toplam sandalye belirlenir, sonra ittifak içi D'Hondt yapılır.",
    descEn: "District seats allocated to alliances first, then distributed among alliance members via D'Hondt.",
  },
  {
    id: 'sainte_lague',
    group: 'pr',
    titleTr: 'Sainte-Laguë (1, 3, 5, 7…)',
    titleEn: 'Sainte-Laguë (1, 3, 5, 7…)',
    descTr: "Tek sayılara bölme yöntemi; orta ve küçük partilere D'Hondt'a kıyasla daha orantılı temsil sağlar.",
    descEn: "Odd-integer divisor method yielding higher proportionality for mid-sized and smaller parties.",
  },
  {
    id: 'modified_sainte_lague',
    group: 'pr',
    titleTr: 'Uyarlanmış Sainte-Laguë (1.4, 3, 5…)',
    titleEn: 'Modified Sainte-Laguë (1.4, 3, 5…)',
    descTr: 'İlk böleni 1.4 yaparak aşırı parçalanmayı sınırlar; İskandinav tipi dengeli nispi temsil modeli.',
    descEn: 'Raises first divisor to 1.4 to curb micro-fragmentation while preserving broad proportionality.',
  },
  {
    id: 'hare_milli_bakiye',
    group: 'pr',
    titleTr: '1965 Millî Bakiye (Hare Kotası + Ulusal Havuz)',
    titleEn: '1965 Milli Bakiye (Hare Quota + National Pool)',
    descTr: 'Çevrelerde Hare tam kotasını dolduranlar vekil alır; artan oylar ve kalan sandalyeler ulusal havuzda dağıtılır.',
    descEn: 'Districts fill Hare integer quotas first; leftover votes and unfilled seats clear in a national pool.',
  },
  {
    id: 'national_pr',
    group: 'pr',
    titleTr: 'Tek Seçim Çevresi (Ulusal D’Hondt)',
    titleEn: "National Single Constituency (National D'Hondt)",
    descTr: 'Tüm meclis sandalyeleri seçim çevresi sınırı olmaksızın ülke geneli toplam oylar üzerinden dağıtılır.',
    descEn: "Allocates all parliamentary seats nationwide in one single district via D'Hondt, ignoring geography.",
  },
  {
    id: '1987_kontenjan',
    group: 'majoritarian',
    titleTr: '1987–1991 · Çevre Barajı + Kontenjan',
    titleEn: '1987–1991 · District Threshold + Kontenjan',
    descTr: "Her çevrede %100/MV (maks. %25) yerel baraj ve ≥5 MV çevrelerde +1 çoğunluk kontenjanı uygulanır.",
    descEn: "Applies min(25%, 100/MP) district threshold plus 1 winner-take-all kontenjan seat in ≥5-MP districts.",
  },
  {
    id: 'constituency_baraj',
    group: 'majoritarian',
    titleTr: "1961 / 1983 · Çevre Barajlı D'Hondt (%100/MV)",
    titleEn: "1961 / 1983 · Constituency Threshold D'Hondt (100/MP%)",
    descTr: "Kontenjan olmadan her seçim çevresinde %100/MV (üst sınırsız) çevre barajını geçen partiler arasında D'Hondt uygulanır.",
    descEn: "Applies uncapped 100/MP% district threshold with no bonus seat, then D'Hondt among qualifying parties.",
  },
  {
    id: 'fptp_district',
    group: 'majoritarian',
    titleTr: 'Dar Bölge / Çoğunluk (Winner-Take-All)',
    titleEn: 'District Winner-Take-All (Bloc FPTP)',
    descTr: 'Her seçim çevresinde barajı aşan en yüksek oylu parti o çevrenin tüm sandalyelerini kazanır.',
    descEn: 'The highest-polling eligible party in each electoral district wins 100% of its seats.',
  },
  {
    id: 'majority_bonus',
    group: 'majoritarian',
    titleTr: 'Çoğunluk Primi (Majority Bonus)',
    titleEn: 'Majority Bonus System',
    descTr: "Orantılı D'Hondt dağılımına ek olarak birinci partiye yönetim istikrarı için ekstra bonus sandalye verir.",
    descEn: "Starts from D'Hondt district results and awards extra stability bonus seats to the #1 national party.",
  },
];

interface ElectoralSystemTabProps {
  adapter: RulesAdapter;
}

export const ElectoralSystemTab: React.FC<ElectoralSystemTabProps> = ({ adapter }) => {
  const {
    lang,
    baselineId,
    baselineOptions,
    setBaselineId,
    swingMode,
    setSwingMode,
    dhondtMode,
    setDHondtMode,
    thresholdPct,
    setThresholdPct,
    majorityBonus,
    setMajorityBonus,
    parties,
    projection,
  } = adapter;

  const totalSeats = Math.max(1, projection.totalSeatsAllocated || 600);
  const maxBonusCap = Math.min(300, Math.floor(totalSeats / 2));
  const majThreshold = Math.floor(totalSeats / 2) + 1;

  const bonusWinnerParty = projection.majorityBonusAwarded
    ? parties.find((p) => p.id === projection.majorityBonusAwarded!.partyId)
    : null;

  const milliEntries = projection.milliBakiyeSeats
    ? Object.entries(projection.milliBakiyeSeats)
        .filter(([, count]) => count > 0)
        .sort((a, b) => b[1] - a[1])
    : [];

  const renderCard = (opt: SystemOption) => {
    const active = dhondtMode === opt.id;
    return (
      <button
        key={opt.id}
        type="button"
        onClick={() => setDHondtMode(opt.id)}
        className={`text-left p-3 border-[1.5px] transition-all flex flex-col justify-between gap-1.5 ${
          active
            ? 'border-[#090A0F] bg-[#090A0F] text-white shadow-[3px_3px_0px_rgba(9,10,15,0.22)]'
            : 'border-[#090A0F]/35 bg-white text-[#090A0F] hover:border-[#090A0F] hover:bg-slate-50'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="font-bold text-body leading-snug">
            {lang === 'tr' ? opt.titleTr : opt.titleEn}
          </span>
          {active && <CheckCircle2 className="w-4 h-4 text-white shrink-0 mt-0.5" />}
        </div>
        <p className={`text-[11px] leading-snug ${active ? 'text-slate-300' : 'text-slate-600'}`}>
          {lang === 'tr' ? opt.descTr : opt.descEn}
        </p>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Row: Baseline, Swing Model, National Baraj */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#F4F5F7] border-[1.5px] border-[#090A0F] p-4">
        <div>
          <label className="block eyebrow mb-1.5">
            {lang === 'tr' ? 'Baz seçim verisi' : 'Baseline election'}
          </label>
          <select
            value={baselineId}
            onChange={(e) => setBaselineId(e.target.value)}
            className="w-full studio-input px-2.5 py-2 text-body font-medium"
          >
            {baselineOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          {baselineOptions.find((b) => b.id === baselineId)?.description && (
            <p className="text-[11px] text-slate-500 mt-1">
              {baselineOptions.find((b) => b.id === baselineId)?.description}
            </p>
          )}
        </div>

        <div>
          <label className="block eyebrow mb-1.5">
            {lang === 'tr' ? 'Salınım (Swing) modeli' : 'Swing model'}
          </label>
          <select
            value={swingMode}
            onChange={(e) => setSwingMode(e.target.value as SwingMode)}
            className="w-full studio-input px-2.5 py-2 text-body font-medium"
          >
            <option value="proportional">
              {lang === 'tr' ? 'Orantılı Salınım (Proportional)' : 'Proportional Swing'}
            </option>
            <option value="log_odds">
              {lang === 'tr' ? 'Log-Odds (Lojistik)' : 'Log-Odds (Logistic)'}
            </option>
            <option value="corridor">
              {lang === 'tr' ? 'İdeolojik Akış (Koridor)' : 'Corridor Flow (Bloc)'}
            </option>
            <option value="uniform">
              {lang === 'tr' ? 'Sabit Puan Farkı (Uniform)' : 'Uniform Swing'}
            </option>
          </select>
          <p className="text-[11px] text-slate-500 mt-1">
            {swingMode === 'proportional'
              ? lang === 'tr'
                ? 'Partilerin yerel güçlü/zayıf coğrafyasını koruyarak oranlar.'
                : 'Preserves each party’s geographic strength ratios.'
              : swingMode === 'log_odds'
              ? lang === 'tr'
                ? 'Rekabetçi bölgelerde daha yüksek, uç oranlarda yumuşak S-eğrisi salınımı uygular.'
                : 'Applies bounded S-curve logit shifts that peak in competitive districts.'
              : swingMode === 'corridor'
              ? lang === 'tr'
                ? 'İdeolojik koridor akışını oransal coğrafya ile harmanlar (%40 koridor + %60 oransal).'
                : 'Blends ideological corridor voter flows with proportional geography (40% corridor + 60% proportional).'
              : lang === 'tr'
              ? 'Tüm birimlere eşit yüzde puan farkı ekler/çıkarır.'
              : 'Applies uniform percentage-point deltas nationwide.'}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block eyebrow">
              {lang === 'tr' ? 'Ülke seçim barajı (%)' : 'National threshold (%)'}
            </label>
            <span className="font-mono text-micro font-bold text-[#090A0F]">
              {formatPct(thresholdPct, lang, 1)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={25}
              step={0.5}
              value={thresholdPct}
              onChange={(e) =>
                setThresholdPct(Math.max(0, Math.min(25, parseFloat(e.target.value) || 0)))
              }
              className="w-24 studio-input px-2.5 py-1.5 font-mono font-bold text-right"
            />
            <div className="flex flex-wrap gap-1">
              {[0, 3, 5, 7, 10].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setThresholdPct(preset)}
                  className={`px-2 py-1 text-[11px] font-mono font-bold border transition-colors ${
                    Math.abs(thresholdPct - preset) < 0.01
                      ? 'bg-[#090A0F] text-white border-[#090A0F]'
                      : 'bg-white text-[#090A0F] border-[#090A0F]/35 hover:bg-slate-100'
                  }`}
                >
                  %{preset}
                </button>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {lang === 'tr'
              ? '0% baraj kapalıdır; ittifak veya Baraj Muaf partiler barajdan muaf geçebilir.'
              : '0% disables the baraj; alliances or exempt parties can clear individually.'}
          </p>
        </div>
      </div>

      {/* Group 1: Proportional & Quota Systems */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-title font-bold text-[#090A0F]">
          <Scale className="w-4 h-4" />
          <span>{lang === 'tr' ? 'Nispi Temsil & Kota Sistemleri' : 'Proportional & Quota Systems'}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SYSTEM_OPTIONS.filter((s) => s.group === 'pr').map(renderCard)}
        </div>
      </div>

      {/* Group 2: Hybrid & Majoritarian Systems */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-title font-bold text-[#090A0F]">
          <Award className="w-4 h-4" />
          <span>{lang === 'tr' ? 'Karma & Çoğunluk Sistemleri' : 'Hybrid & Majoritarian Systems'}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SYSTEM_OPTIONS.filter((s) => s.group === 'majoritarian').map(renderCard)}
        </div>
      </div>

      {/* Conditional Panel: Majority Bonus Parameters */}
      {dhondtMode === 'majority_bonus' && (
        <div className="bg-amber-50/70 border-[1.5px] border-[#090A0F] p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 font-bold text-[#090A0F]">
              <SlidersHorizontal className="w-4 h-4" />
              <span>
                {lang === 'tr' ? 'Çoğunluk Primi Parametreleri' : 'Majority Bonus Settings'}
              </span>
            </div>
            {projection.majorityBonusAwarded ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-700 text-white text-micro font-mono font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {bonusWinnerParty?.shortName || projection.majorityBonusAwarded.partyId}: +
                {projection.majorityBonusAwarded.seats} {lang === 'tr' ? 'ek MV' : 'bonus MPs'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-200 text-[#090A0F] text-micro font-mono font-bold">
                {lang === 'tr'
                  ? 'Eşik sağlanmadığı için ek sandalye verilmedi'
                  : 'Bonus threshold not met — no bonus awarded'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block eyebrow mb-1">
                {lang === 'tr' ? 'Bonus kuralı' : 'Bonus rule'}
              </label>
              <div className="grid grid-cols-2 border-[1.5px] border-[#090A0F] bg-white text-micro font-bold">
                <button
                  type="button"
                  onClick={() => setMajorityBonus({ mode: 'fixed_seats' })}
                  className={`py-1.5 px-2 transition-colors ${
                    majorityBonus.mode === 'fixed_seats'
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? 'Sabit Ek MV' : 'Fixed Seats'}
                </button>
                <button
                  type="button"
                  onClick={() => setMajorityBonus({ mode: 'guarantee_majority' })}
                  className={`py-1.5 px-2 border-l border-[#090A0F] transition-colors ${
                    majorityBonus.mode === 'guarantee_majority'
                      ? 'bg-[#090A0F] text-white'
                      : 'text-[#090A0F] hover:bg-slate-100'
                  }`}
                >
                  {lang === 'tr' ? `${majThreshold} Çoğunluk` : `${majThreshold} Majority`}
                </button>
              </div>
            </div>

            <div>
              <label className="block eyebrow mb-1">
                {lang === 'tr'
                  ? `Sabit ek sandalye (0–${maxBonusCap})`
                  : `Fixed bonus seats (0–${maxBonusCap})`}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={maxBonusCap}
                  step={1}
                  disabled={majorityBonus.mode !== 'fixed_seats'}
                  value={Math.min(maxBonusCap, majorityBonus.bonusSeats)}
                  onChange={(e) => setMajorityBonus({ bonusSeats: parseInt(e.target.value, 10) || 0 })}
                  className="flex-1 accent-[#090A0F] disabled:opacity-40"
                />
                <input
                  type="number"
                  min={0}
                  max={maxBonusCap}
                  disabled={majorityBonus.mode !== 'fixed_seats'}
                  value={Math.min(maxBonusCap, majorityBonus.bonusSeats)}
                  onChange={(e) => setMajorityBonus({ bonusSeats: parseInt(e.target.value, 10) || 0 })}
                  className="w-16 studio-input px-2 py-1 text-right font-mono font-bold disabled:opacity-40"
                />
              </div>
            </div>

            <div>
              <label className="block eyebrow mb-1">
                {lang === 'tr' ? 'Tetikleme oy şartı (min %)' : 'Trigger vote floor (min %)'}
              </label>
              <input
                type="number"
                min={0}
                max={60}
                step={0.5}
                value={majorityBonus.minSharePct}
                onChange={(e) => setMajorityBonus({ minSharePct: parseFloat(e.target.value) || 0 })}
                className="w-full studio-input px-2.5 py-1.5 font-mono font-bold"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-600">
            {lang === 'tr'
              ? `Toplam ${totalSeats} sandalye korunur; birinci parti en az %${majorityBonus.minSharePct.toFixed(
                  1
                )} oy alırsa ek sandalyeler diğer partilerin son kazandığı sandalyelerden orantılı olarak aktarılır.`
              : `Total ${totalSeats} seats remain conserved; if #1 clears ${majorityBonus.minSharePct.toFixed(
                  1
                )}%, bonus seats are reallocated from trailing seats.`}
          </p>
        </div>
      )}

      {/* Conditional Info Badge: Hare Milli Bakiye Pool */}
      {dhondtMode === 'hare_milli_bakiye' && milliEntries.length > 0 && (
        <div className="bg-slate-50 border-[1.5px] border-[#090A0F] p-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-micro font-bold text-[#090A0F]">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'tr'
                ? 'Millî Bakiye Ulusal Havuz Dağılımı:'
                : 'National Pool (Milli Bakiye) Seats:'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {milliEntries.map(([pid, cnt]) => {
              const p = parties.find((x) => x.id === pid);
              return (
                <span
                  key={pid}
                  className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#090A0F] bg-white text-[11px] font-mono font-bold"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: p?.color || '#64748b' }}
                  />
                  <span>{p?.shortName || pid}:</span>
                  <span>+{cnt}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Conditional Info Badge: 1987 Kontenjan Mechanics */}
      {dhondtMode === '1987_kontenjan' && (
        <div className="bg-slate-50 border border-[#090A0F]/40 p-3 text-[11px] text-slate-700 flex items-start gap-2">
          <Info className="w-4 h-4 text-[#090A0F] shrink-0 mt-0.5" />
          <span>
            {lang === 'tr'
              ? '3270 Sayılı Kanun kuralı: Her seçim çevresinde min(%25, 100/MV) çevre barajı uygulanır; 5 ve üzeri milletvekili çıkaran çevrelerde 1 koltuk kontenjan adayı (çevre birincisi) olarak ayrılır.'
              : 'Law 3270 model: Each district applies a min(25%, 100/MP) local threshold, and districts with ≥5 MPs allocate 1 winner-take-all kontenjan seat first.'}
          </span>
        </div>
      )}
    </div>
  );
};
