import React from 'react';
import type { ElectionMode, Language } from '../../types/election';
import type { ElectionNightSnapshot } from '../../utils/electionNightEngine';
import { formatPct } from '../../utils/format';

interface NightForecastNeedleProps {
  lang: Language;
  electionMode: ElectionMode;
  isBanActive: boolean;
  snapshot: ElectionNightSnapshot;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  // angleDeg: -90 = far left (180° math), 0 = top (90° math), +90 = far right (0° math)
  const rad = ((90 - angleDeg) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy - r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const s = Math.min(startDeg, endDeg);
  const e = Math.max(startDeg, endDeg);
  const p1 = polarToCartesian(cx, cy, r, s);
  const p2 = polarToCartesian(cx, cy, r, e);
  const largeArc = e - s > 180 ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

export const NightForecastNeedle: React.FC<NightForecastNeedleProps> = ({
  lang,
  electionMode,
  isBanActive,
  snapshot,
}) => {
  const p1 = snapshot.rows[0];
  const p2 = snapshot.rows[1];
  const proj1 = p1 ? snapshot.projectedFinal[p1.id] : undefined;

  const hasData =
    !isBanActive && Boolean(p1 && p2 && proj1 && snapshot.countedValidVotes > 0);

  const cx = 160;
  const cy = 112;
  const radius = 84;

  let needleDeg = 0;
  let wedgeStartDeg = 0;
  let wedgeEndDeg = 0;
  let leftLabel = p2?.shortName || '—';
  let rightLabel = p1?.shortName || '—';
  let leftColor = p2?.color || '#94a3b8';
  let rightColor = p1?.color || '#64748b';
  let headlineText = lang === 'tr' ? 'Yayın yasağı sonrası aktif' : 'Active after broadcast ban';
  let statusText = '';

  if (hasData && p1 && p2 && proj1) {
    const unc = Math.max(0, proj1.high - proj1.share);

    if (electionMode === 'presidential') {
      // Map leader's projected share across [40%, 60%] -> [-90°, +90°]
      const val = proj1.share;
      needleDeg = clamp(((val - 50) / 10) * 90, -90, 90);
      wedgeStartDeg = clamp(((proj1.low - 50) / 10) * 90, -90, 90);
      wedgeEndDeg = clamp(((proj1.high - 50) / 10) * 90, -90, 90);
      leftLabel = lang === 'tr' ? '2. Tur' : 'Runoff';
      rightLabel = lang === 'tr' ? '1. Tur' : 'R1 Win';
      leftColor = '#64748b';
      rightColor = p1.color;
      headlineText =
        lang === 'tr'
          ? `Tahmin: ${p1.shortName} ${formatPct(val, lang, 1)} (±${unc.toFixed(1)})`
          : `Forecast: ${p1.shortName} ${formatPct(val, lang, 1)} (±${unc.toFixed(1)})`;
      if (proj1.low > 50) statusText = lang === 'tr' ? '1. tur olası' : 'Likely R1 win';
      else if (proj1.high < 50) statusText = lang === 'tr' ? '2. tur olası' : 'Likely runoff';
      else statusText = lang === 'tr' ? 'Kritik eşik' : 'Toss-up';
    } else {
      // Map projected margin (p1 - p2) across [-15pp, +15pp] -> [-90°, +90°]
      const proj2 = snapshot.projectedFinal[p2.id];
      const diff = proj2 ? proj1.share - proj2.share : p1.share - p2.share;
      const spreadUnc = Number((unc * 1.15).toFixed(1));
      needleDeg = clamp((diff / 15) * 90, -90, 90);
      wedgeStartDeg = clamp(((diff - spreadUnc) / 15) * 90, -90, 90);
      wedgeEndDeg = clamp(((diff + spreadUnc) / 15) * 90, -90, 90);
      const leaderShort = diff >= 0 ? p1.shortName : p2.shortName;
      headlineText =
        lang === 'tr'
          ? `Tahmini fark: ${leaderShort} +${Math.abs(diff).toFixed(1)} pp (±${spreadUnc.toFixed(1)})`
          : `Proj. margin: ${leaderShort} +${Math.abs(diff).toFixed(1)} pp (±${spreadUnc.toFixed(1)})`;
      if (Math.abs(diff) > spreadUnc && Math.abs(diff) >= 2.5) {
        statusText = lang === 'tr' ? `${leaderShort} önde` : `${leaderShort} favored`;
      } else {
        statusText = lang === 'tr' ? 'Başa baş' : 'Close race';
      }
    }
  }

  const tip = polarToCartesian(cx, cy, radius - 8, needleDeg);
  const ticks = [-90, -60, -30, 0, 30, 60, 90];

  return (
    <div className="border-t border-slate-200 pt-3 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-mono">
        <span className="eyebrow">{lang === 'tr' ? 'Tahmin İbresi' : 'Forecast Needle'}</span>
        {statusText && (
          <span className="text-[#090A0F] font-semibold">{statusText}</span>
        )}
      </div>

      <div className="studio-map-grid border border-[#090A0F]/15 px-3 pt-2.5 pb-2">
        <svg viewBox="0 0 320 124" className="w-full h-auto block max-h-[112px]">
          {/* Base opposing arcs */}
          <path
            d={describeArc(cx, cy, radius, -90, 0)}
            fill="none"
            stroke={leftColor}
            strokeWidth={7}
            strokeOpacity={0.28}
          />
          <path
            d={describeArc(cx, cy, radius, 0, 90)}
            fill="none"
            stroke={rightColor}
            strokeWidth={7}
            strokeOpacity={0.35}
          />

          {/* Narrowing Uncertainty Band */}
          {hasData && Math.abs(wedgeEndDeg - wedgeStartDeg) > 1 && (
            <path
              d={describeArc(cx, cy, radius, wedgeStartDeg, wedgeEndDeg)}
              fill="none"
              stroke="currentColor"
              className="text-[#090A0F]"
              strokeWidth={11}
              strokeOpacity={0.18}
            />
          )}

          {/* Crisp Monochrome Dial Ticks */}
          {ticks.map((deg) => {
            const pOuter = polarToCartesian(cx, cy, radius + 5, deg);
            const pInner = polarToCartesian(cx, cy, radius - (deg === 0 ? 11 : 6), deg);
            return (
              <line
                key={deg}
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke="currentColor"
                className="text-[#090A0F]"
                strokeWidth={deg === 0 ? 2 : 1}
              />
            );
          })}

          {/* Needle */}
          <line
            x1={cx}
            y1={cy}
            x2={tip.x}
            y2={tip.y}
            stroke="currentColor"
            className="text-[#090A0F] transition-all duration-300"
            strokeWidth={2.2}
          />
          <circle cx={cx} cy={cy} r={4.5} className="fill-[#090A0F]" />

          {/* Left / Center / Right Labels */}
          <text
            x={cx - radius}
            y={cy + 12}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[9.5px] font-bold"
          >
            {leftLabel}
          </text>
          <text
            x={cx}
            y={cy - radius - 10}
            textAnchor="middle"
            className="fill-slate-400 font-mono text-[9px]"
          >
            {electionMode === 'presidential' ? '%50' : '0'}
          </text>
          <text
            x={cx + radius}
            y={cy + 12}
            textAnchor="middle"
            className="fill-slate-500 font-mono text-[9.5px] font-bold"
          >
            {rightLabel}
          </text>
        </svg>

        <div className="text-center text-micro font-mono text-[#090A0F] pt-0.5 tabular-nums">
          {headlineText}
        </div>
      </div>
    </div>
  );
};

export default NightForecastNeedle;
