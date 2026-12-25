import React from 'react';
import { Camera, FastForward, Maximize2, Minimize2, Pause, Play, RotateCcw } from 'lucide-react';
import type { Language } from '../../types/election';
import type {
  ElectionNightAgency,
  ElectionNightClockInfo,
  ElectionNightEvent,
  ElectionNightSnapshot,
  ReportingOrderProfile,
} from '../../utils/electionNightEngine';
import { formatInt, formatPct } from '../../utils/format';

interface NightBroadcastBarProps {
  lang: Language;
  timelinePct: number;
  onChangeTimelinePct: (val: number) => void;
  clockInfo: ElectionNightClockInfo;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onReplayFromBan: () => void;
  onSkipBan: () => void;
  speed: 1 | 2 | 5;
  onChangeSpeed: (sp: 1 | 2 | 5) => void;
  agency: ElectionNightAgency;
  onChangeAgency: (ag: ElectionNightAgency) => void;
  orderProfile: ReportingOrderProfile;
  onChangeOrderProfile: (op: ReportingOrderProfile) => void;
  snapshot: ElectionNightSnapshot;
  latestEvent: ElectionNightEvent | null;
  dropMode?: 'stream' | 'batch';
  onChangeDropMode?: (m: 'stream' | 'batch') => void;
  isObsFullscreen?: boolean;
  onToggleObsFullscreen?: () => void;
  onDownloadSnapshotPng?: () => void;
}

const AGENCY_OPTIONS: { id: ElectionNightAgency; label: string }[] = [
  { id: 'aa', label: 'AA' },
  { id: 'anka', label: 'ANKA' },
  { id: 'ysk', label: 'YSK' },
  { id: 'compare', label: 'AA vs ANKA' },
];

const MILESTONE_JUMPS = [
  { pct: -15, clock: '17:00', tr: 'Yasak', en: 'Ban', phase: 'ban' },
  { pct: 0, clock: '18:30', tr: 'Anadolu', en: 'Anatolia', phase: 'anatolia_wave' },
  { pct: 38, clock: '21:30', tr: 'Büyükşehir', en: 'Metros', phase: 'metro_wave' },
  { pct: 80, clock: '00:55', tr: 'Yurt Dışı', en: 'Abroad', phase: 'abroad_wave' },
  { pct: 100, clock: '02:30', tr: 'Kesin', en: 'Final', phase: 'final' },
] as const;

export const NightBroadcastBar: React.FC<NightBroadcastBarProps> = ({
  lang,
  timelinePct,
  onChangeTimelinePct,
  clockInfo,
  isPlaying,
  onTogglePlay,
  onReset,
  onReplayFromBan,
  onSkipBan,
  speed,
  onChangeSpeed,
  agency,
  onChangeAgency,
  orderProfile,
  onChangeOrderProfile,
  snapshot,
  latestEvent,
  dropMode = 'stream',
  onChangeDropMode,
  isObsFullscreen = false,
  onToggleObsFullscreen,
  onDownloadSnapshotPng,
}) => {
  const isBan = clockInfo.isBanActive;

  return (
    <div className="studio-panel p-4 sm:p-5 space-y-3.5">
      {/* Row 1: Clock + Phase + Opened KPI | Monochrome Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* Live Dot + Clock */}
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isBan
                  ? 'bg-amber-500'
                  : isPlaying
                  ? 'bg-rose-600 animate-pulse'
                  : 'bg-rose-600'
              }`}
            />
            <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#090A0F] leading-none tracking-tight">
              {clockInfo.clock}
            </span>
          </div>

          <div className="hidden sm:block h-7 w-px bg-slate-300" />

          {/* Phase + Opened Boxes */}
          <div className="flex flex-col leading-tight">
            <span className="eyebrow">
              {lang === 'tr' ? clockInfo.phaseLabelTr : clockInfo.phaseLabelEn}
            </span>
            <div className="flex flex-wrap items-baseline gap-2 text-body font-mono tabular-nums text-[#090A0F]">
              <strong className="font-bold">
                {isBan ? '%0,0' : formatPct(snapshot.openedBoxesPct, lang, 1)}
              </strong>
              <span className="text-micro text-slate-500">
                {formatInt(isBan ? 0 : snapshot.openedBoxesCount, lang)} /{' '}
                {formatInt(snapshot.totalBoxesCount, lang)}{' '}
                {lang === 'tr' ? 'sandık' : 'boxes'}
              </span>
              {!isBan && snapshot.abroadTotalVotes > 0 && snapshot.abroadOpenedPct > 0 && (
                <span className="text-micro text-slate-500">
                  · ATO {formatPct(snapshot.abroadOpenedPct, lang, 0)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Monochrome Studio Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-micro font-mono font-bold">
            {AGENCY_OPTIONS.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeAgency(opt.id)}
                className={`px-2.5 py-1.5 transition-colors whitespace-nowrap ${
                  idx > 0 ? 'border-l border-[#090A0F]' : ''
                } ${
                  agency === opt.id
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {agency === 'ysk' && (
            <select
              value={orderProfile}
              onChange={(e) => onChangeOrderProfile(e.target.value as ReportingOrderProfile)}
              className="studio-input px-2.5 py-1.5 text-micro font-medium"
              title={lang === 'tr' ? 'Sandık açılış sırası' : 'Reporting order'}
            >
              <option value="rural_first">
                {lang === 'tr' ? 'Önce Anadolu' : 'Rural First'}
              </option>
              <option value="urban_first">
                {lang === 'tr' ? 'Önce Büyükşehir' : 'Urban First'}
              </option>
              <option value="balanced">{lang === 'tr' ? 'Dengeli' : 'Balanced'}</option>
            </select>
          )}

          <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-micro font-mono font-bold">
            {([1, 2, 5] as const).map((sp, idx) => (
              <button
                key={sp}
                type="button"
                onClick={() => onChangeSpeed(sp)}
                className={`px-2 py-1.5 transition-colors ${
                  idx > 0 ? 'border-l border-[#090A0F]' : ''
                } ${
                  speed === sp
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          {onChangeDropMode && (
            <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-micro font-mono font-bold">
              <button
                type="button"
                onClick={() => onChangeDropMode('stream')}
                className={`px-2 py-1.5 transition-colors ${
                  dropMode === 'stream'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
                title={lang === 'tr' ? 'Kesintisiz canlı akış' : 'Continuous live stream'}
              >
                {lang === 'tr' ? 'Akış' : 'Stream'}
              </button>
              <button
                type="button"
                onClick={() => onChangeDropMode('batch')}
                className={`px-2 py-1.5 border-l border-[#090A0F] transition-colors ${
                  dropMode === 'batch'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
                title={lang === 'tr' ? 'Ajans paketleri halinde düşüş' : 'Batch agency drops'}
              >
                {lang === 'tr' ? 'Paket' : 'Batch'}
              </button>
            </div>
          )}

          {isBan ? (
            <button
              type="button"
              onClick={onSkipBan}
              className="studio-btn studio-btn-primary px-3 py-1.5 text-micro font-semibold"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>{lang === 'tr' ? 'Yasağı Atla' : 'Skip Ban'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplayFromBan}
              className="studio-btn px-2.5 py-1.5 text-micro font-mono font-medium"
              title={
                lang === 'tr'
                  ? '17:00 YSK Yayın Yasağından başlat'
                  : 'Replay from 17:00 broadcast ban'
              }
            >
              17:00
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePlay}
            className="studio-btn studio-btn-primary px-3.5 py-1.5 text-micro font-semibold"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>
              {isPlaying
                ? lang === 'tr'
                  ? 'Duraklat'
                  : 'Pause'
                : timelinePct >= 100
                ? lang === 'tr'
                  ? 'Tekrar'
                  : 'Replay'
                : lang === 'tr'
                ? 'Başlat'
                : 'Play'}
            </span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="studio-btn p-1.5"
            title={lang === 'tr' ? '18:30 başına sıfırla' : 'Reset to 18:30'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {onDownloadSnapshotPng && (
            <button
              type="button"
              onClick={onDownloadSnapshotPng}
              className="studio-btn p-1.5"
              title={lang === 'tr' ? 'Yayın kartı PNG indir' : 'Download broadcast PNG card'}
              aria-label={lang === 'tr' ? 'Yayın kartı PNG indir' : 'Download broadcast PNG card'}
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          )}

          {onToggleObsFullscreen && (
            <button
              type="button"
              onClick={onToggleObsFullscreen}
              className={`studio-btn p-1.5 ${
                isObsFullscreen ? 'bg-[#090A0F] text-white border-[#090A0F]' : ''
              }`}
              title={
                isObsFullscreen
                  ? lang === 'tr'
                    ? 'Tam ekrandan çık (Esc)'
                    : 'Exit fullscreen (Esc)'
                  : lang === 'tr'
                  ? 'OBS / Tam ekran yayın modu'
                  : 'OBS / Fullscreen broadcast mode'
              }
              aria-label={
                isObsFullscreen
                  ? lang === 'tr'
                    ? 'Tam ekrandan çık'
                    : 'Exit fullscreen'
                  : lang === 'tr'
                  ? 'OBS / Tam ekran yayın modu'
                  : 'OBS / Fullscreen broadcast mode'
              }
            >
              {isObsFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Clean Studio Timeline Slider */}
      <div className="space-y-1.5">
        <input
          type="range"
          min={-15}
          max={100}
          step={0.5}
          value={timelinePct}
          onChange={(e) => onChangeTimelinePct(parseFloat(e.target.value) || 0)}
          className="w-full studio-slider"
          aria-label={lang === 'tr' ? 'Seçim gecesi zaman çizelgesi' : 'Election night timeline'}
        />

        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
          {MILESTONE_JUMPS.map((m) => {
            const active = clockInfo.phase === m.phase;
            return (
              <button
                key={m.clock}
                type="button"
                onClick={() => onChangeTimelinePct(m.pct)}
                className={`transition-colors ${
                  active
                    ? 'font-bold text-[#090A0F]'
                    : 'text-slate-400 hover:text-[#090A0F]'
                }`}
              >
                {m.clock}{' '}
                <span className="hidden sm:inline">
                  {lang === 'tr' ? m.tr : m.en}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Quiet Editorial Wire Line */}
      <div className="border-t border-slate-200 pt-2.5 flex flex-wrap items-center justify-between gap-2 text-micro">
        <div className="min-w-0 flex items-center gap-2 text-[#090A0F]">
          {isBan ? (
            <span className="text-slate-600 truncate">
              {lang === 'tr'
                ? `${clockInfo.clock} — YSK yayın yasağı sürüyor. İlk veriler 18:30'da açıklanacak.`
                : `${clockInfo.clock} — YSK broadcast ban is active. First results release at 18:30.`}
            </span>
          ) : latestEvent ? (
            <>
              <span className="font-mono font-bold text-slate-500 tabular-nums shrink-0">
                {latestEvent.clock}
              </span>
              <span
                className="w-2 h-2 inline-block shrink-0"
                style={{ backgroundColor: latestEvent.accentColor }}
              />
              <span className="truncate font-medium">
                {lang === 'tr' ? latestEvent.titleTr : latestEvent.titleEn}
              </span>
            </>
          ) : (
            <span className="text-slate-500">
              {lang === 'tr'
                ? 'Sandık kurulları tutanakları sisteme aktarıyor.'
                : 'Ballot box committees are reporting counts.'}
            </span>
          )}
        </div>

        <span className="font-mono text-slate-500 tabular-nums shrink-0">
          {lang === 'tr' ? 'Sayılan oy:' : 'Counted:'}{' '}
          <strong className="text-[#090A0F]">
            {formatInt(isBan ? 0 : snapshot.countedValidVotes, lang)}
          </strong>{' '}
          / {formatInt(snapshot.totalValidVotes, lang)}
        </span>
      </div>
    </div>
  );
};

export default NightBroadcastBar;
