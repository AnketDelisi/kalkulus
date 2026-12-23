import React, { useMemo, useState } from 'react';
import type { ElectionMode, Language } from '../../types/election';
import type {
  ElectionNightAgency,
  ElectionNightRow,
  ElectionNightSeriesPoint,
} from '../../utils/electionNightEngine';
import { formatPct } from '../../utils/format';

interface NightShareChartProps {
  lang: Language;
  electionMode: ElectionMode;
  agency: ElectionNightAgency;
  thresholdPct: number;
  totalSeats?: number;
  progressPct: number;
  series: ElectionNightSeriesPoint[];
  topRows: ElectionNightRow[];
  scopeType?: 'national' | 'province' | 'ilce';
  scopeBreadcrumbs?: { label: string; active: boolean; onClick: () => void }[];
  embedded?: boolean;
}

export const NightShareChart: React.FC<NightShareChartProps> = ({
  lang,
  electionMode,
  agency,
  thresholdPct,
  totalSeats = 600,
  progressPct,
  series,
  topRows,
  scopeType = 'national',
  scopeBreadcrumbs,
  embedded = false,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [metric, setMetric] = useState<'share' | 'seats'>('share');
  const displayRows = useMemo(() => topRows.slice(0, 4), [topRows]);

  const canShowSeats = electionMode === 'parliamentary' && scopeType !== 'ilce';
  const effectiveMetric: 'share' | 'seats' = canShowSeats ? metric : 'share';
  const isSeats = effectiveMetric === 'seats';
  const isCompare = agency === 'compare';

  const majMark = Math.floor((totalSeats || 600) / 2) + 1;
  const refLineValue = isSeats
    ? scopeType === 'national'
      ? majMark
      : null
    : electionMode === 'presidential'
    ? 50
    : electionMode === 'parliamentary' && scopeType === 'national'
    ? thresholdPct
    : null;

  const width = 760;
  const height = 224;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const getMainVal = (pt: ElectionNightSeriesPoint, id: string) =>
    isSeats ? pt.seats?.[id] : pt.shares[id];
  const getAAVal = (pt: ElectionNightSeriesPoint, id: string) =>
    isSeats ? pt.aaSeats?.[id] : pt.aaShares?.[id];
  const getANKAVal = (pt: ElectionNightSeriesPoint, id: string) =>
    isSeats ? pt.ankaSeats?.[id] : pt.ankaShares?.[id];

  const maxY = useMemo(() => {
    if (isSeats) {
      if (scopeType === 'province') {
        let peak = 1;
        for (const pt of series) {
          for (const r of displayRows) {
            peak = Math.max(
              peak,
              pt.seats?.[r.id] || 0,
              pt.aaSeats?.[r.id] || 0,
              pt.ankaSeats?.[r.id] || 0
            );
          }
        }
        const cap = Math.max(2, totalSeats || peak);
        const padded = peak <= 6 ? Math.min(cap, peak + 1) : Math.min(cap, Math.ceil((peak + 2) / 5) * 5);
        return Math.max(2, padded);
      }

      let peak = 100;
      for (const pt of series) {
        for (const r of displayRows) {
          peak = Math.max(peak, pt.seats?.[r.id] || 0, pt.aaSeats?.[r.id] || 0, pt.ankaSeats?.[r.id] || 0);
        }
      }
      if (peak >= majMark * 0.72) peak = Math.max(peak, majMark + 24);
      return Math.min(totalSeats || 600, Math.ceil((peak + 20) / 50) * 50);
    }

    let peak = refLineValue ? refLineValue + 8 : 40;
    for (const pt of series) {
      for (const r of displayRows) {
        const s = pt.shares[r.id] || 0;
        const aa = pt.aaShares?.[r.id] || 0;
        const anka = pt.ankaShares?.[r.id] || 0;
        peak = Math.max(peak, s, aa, anka);
      }
    }
    return Math.min(100, Math.ceil((peak + 4) / 10) * 10);
  }, [series, displayRows, refLineValue, isSeats, scopeType, majMark, totalSeats]);

  const xOf = (pct: number) => padL + (Math.max(0, Math.min(100, pct)) / 100) * innerW;
  const yOf = (val: number) => padT + innerH - (Math.max(0, Math.min(maxY, val)) / maxY) * innerH;

  const visibleSeries = useMemo(
    () => series.filter((pt) => pt.progressPct <= Math.max(5, progressPct)),
    [series, progressPct]
  );

  const buildPath = (
    pts: ElectionNightSeriesPoint[],
    getter: (pt: ElectionNightSeriesPoint) => number | undefined
  ) => {
    const valid = pts
      .map((pt) => ({ x: xOf(pt.progressPct), y: getter(pt) }))
      .filter((p): p is { x: number; y: number } => typeof p.y === 'number');
    if (valid.length === 0) return '';
    return valid
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${yOf(p.y).toFixed(1)}`)
      .join(' ');
  };

  const yTicks = useMemo(() => {
    const step = isSeats
      ? maxY <= 6
        ? 1
        : maxY <= 12
        ? 2
        : maxY <= 30
        ? 5
        : maxY <= 60
        ? 10
        : maxY <= 120
        ? 20
        : maxY <= 250
        ? 50
        : 100
      : maxY <= 40
      ? 10
      : 20;
    const arr: number[] = [];
    for (let v = 0; v <= maxY; v += step) arr.push(v);
    if (arr[arr.length - 1] !== maxY && maxY - arr[arr.length - 1] >= step * 0.6) {
      arr.push(maxY);
    }
    return arr;
  }, [maxY, isSeats]);

  const xLabels = [
    { pct: 0, text: '18:30' },
    { pct: 25, text: '20:30' },
    { pct: 50, text: '22:30' },
    { pct: 75, text: '00:30' },
    { pct: 100, text: '02:30' },
  ];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (series.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const pct = ((relX - padL) / innerW) * 100;
    let best = 0;
    let bestDist = Infinity;
    series.forEach((pt, idx) => {
      const d = Math.abs(pt.progressPct - pct);
      if (d < bestDist) {
        bestDist = d;
        best = idx;
      }
    });
    setHoverIdx(best);
  };

  const hoveredPoint = hoverIdx !== null ? series[hoverIdx] : null;
  const hoverPctPos = hoveredPoint ? (xOf(hoveredPoint.progressPct) / width) * 100 : 0;

  const content = (
    <div className="space-y-3">
      {scopeBreadcrumbs && scopeBreadcrumbs.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-micro font-mono border-b border-slate-100 pb-2">
          {scopeBreadcrumbs.map((bc, idx) => (
            <React.Fragment key={`${bc.label}-${idx}`}>
              {idx > 0 && <span className="text-slate-300">/</span>}
              <button
                type="button"
                onClick={bc.onClick}
                className={`transition-colors ${
                  bc.active
                    ? 'font-bold text-[#090A0F] underline underline-offset-4'
                    : 'text-slate-400 hover:text-[#090A0F]'
                }`}
              >
                {bc.label}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          {canShowSeats && (
            <div className="inline-flex border-[1.5px] border-[#090A0F] bg-white text-[11px] font-mono font-bold">
              <button
                type="button"
                onClick={() => setMetric('share')}
                className={`px-2 py-0.5 transition-colors ${
                  effectiveMetric === 'share'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lang === 'tr' ? 'Oy %' : 'Share %'}
              </button>
              <button
                type="button"
                onClick={() => setMetric('seats')}
                className={`px-2 py-0.5 border-l border-[#090A0F] transition-colors ${
                  effectiveMetric === 'seats'
                    ? 'bg-[#090A0F] text-white'
                    : 'text-[#090A0F] hover:bg-slate-100'
                }`}
              >
                {lang === 'tr' ? 'MV' : 'MPs'}
              </button>
            </div>
          )}

          <p className="text-micro text-slate-500">
            {isCompare
              ? lang === 'tr'
                ? 'Düz çizgi AA · Kesik çizgi ANKA'
                : 'Solid line AA · Dashed line ANKA'
              : isSeats
              ? lang === 'tr'
                ? '18:30 – 02:30 milletvekili sayısı seyri'
                : 'MP seat count progression, 18:30 – 02:30'
              : lang === 'tr'
              ? '18:30 – 02:30 kümülatif oy oranları'
              : 'Cumulative vote shares, 18:30 – 02:30'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-micro font-mono">
          {displayRows.map((r) => (
            <span key={r.id} className="inline-flex items-center gap-1.5 text-[#090A0F]">
              <span className="w-2 h-2 inline-block" style={{ backgroundColor: r.color }} />
              <strong className="font-bold">{r.shortName}</strong>
              <span className="text-slate-500">
                {progressPct > 0
                  ? isSeats
                    ? `${r.seats ?? 0} MV`
                    : formatPct(r.share, lang, 1)
                  : '—'}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="w-full overflow-x-auto relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block min-w-[460px] cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Horizontal grid lines */}
          {yTicks.map((t) => (
            <g key={t}>
              <line
                x1={padL}
                x2={width - padR}
                y1={yOf(t)}
                y2={yOf(t)}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeWidth={1}
              />
              <text
                x={padL - 6}
                y={yOf(t) + 3.5}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {isSeats ? `${t}` : `%${t}`}
              </text>
            </g>
          ))}

          {/* X-axis clock ticks */}
          {xLabels.map((xl) => (
            <text
              key={xl.pct}
              x={xOf(xl.pct)}
              y={height - 8}
              textAnchor={xl.pct === 0 ? 'start' : xl.pct === 100 ? 'end' : 'middle'}
              className="fill-slate-400 font-mono text-[10px]"
            >
              {xl.text}
            </text>
          ))}

          {/* Abroad wave subtle marker (national scope only) */}
          {electionMode !== 'local' && scopeType === 'national' && (
            <g>
              <line
                x1={xOf(65)}
                x2={xOf(65)}
                y1={padT}
                y2={padT + innerH}
                stroke="#94a3b8"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <text
                x={xOf(82.5)}
                y={padT + 10}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[9px] uppercase tracking-wider"
              >
                {lang === 'tr' ? 'Yurt Dışı' : 'Abroad'}
              </text>
            </g>
          )}

          {/* Reference threshold / majority line */}
          {refLineValue !== null && refLineValue <= maxY && (
            <g>
              <line
                x1={padL}
                x2={width - padR}
                y1={yOf(refLineValue)}
                y2={yOf(refLineValue)}
                stroke="#64748b"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <text
                x={width - padR - 4}
                y={yOf(refLineValue) - 4}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[9px]"
              >
                {isSeats
                  ? `${majMark} MV`
                  : electionMode === 'presidential'
                  ? '50%+1'
                  : lang === 'tr'
                  ? `%${thresholdPct} Baraj`
                  : `${thresholdPct}% Thr.`}
              </text>
            </g>
          )}

          {/* Faint full-night trajectory */}
          {displayRows.map((r) => (
            <path
              key={`ghost-${r.id}`}
              d={buildPath(series, (pt) => (isCompare ? getAAVal(pt, r.id) : getMainVal(pt, r.id)))}
              fill="none"
              stroke={r.color}
              strokeOpacity={0.14}
              strokeWidth={1.3}
            />
          ))}

          {/* Active lines */}
          {progressPct > 0 &&
            displayRows.map((r) => (
              <g key={`active-${r.id}`}>
                {isCompare ? (
                  <>
                    <path
                      d={buildPath(visibleSeries, (pt) => getAAVal(pt, r.id))}
                      fill="none"
                      stroke={r.color}
                      strokeWidth={2.2}
                      strokeLinejoin="round"
                    />
                    <path
                      d={buildPath(visibleSeries, (pt) => getANKAVal(pt, r.id))}
                      fill="none"
                      stroke={r.color}
                      strokeWidth={1.7}
                      strokeDasharray="4 3"
                      strokeOpacity={0.8}
                      strokeLinejoin="round"
                    />
                  </>
                ) : (
                  <path
                    d={buildPath(visibleSeries, (pt) => getMainVal(pt, r.id))}
                    fill="none"
                    stroke={r.color}
                    strokeWidth={2.2}
                    strokeLinejoin="round"
                  />
                )}
              </g>
            ))}

          {/* Current playhead */}
          {progressPct >= 0 && (
            <line
              x1={xOf(progressPct)}
              x2={xOf(progressPct)}
              y1={padT}
              y2={padT + innerH}
              stroke="currentColor"
              className="text-[#090A0F]"
              strokeWidth={1.2}
              strokeDasharray="2 2"
            />
          )}

          {/* Hover crosshair */}
          {hoveredPoint && (
            <g>
              <line
                x1={xOf(hoveredPoint.progressPct)}
                x2={xOf(hoveredPoint.progressPct)}
                y1={padT}
                y2={padT + innerH}
                stroke="#64748b"
                strokeWidth={1}
              />
              {displayRows.map((r) => {
                const v = isCompare
                  ? getAAVal(hoveredPoint, r.id)
                  : getMainVal(hoveredPoint, r.id);
                if (typeof v !== 'number') return null;
                return (
                  <circle
                    key={`hc-${r.id}`}
                    cx={xOf(hoveredPoint.progressPct)}
                    cy={yOf(v)}
                    r={3.2}
                    fill={r.color}
                    stroke="var(--studio-surface, #ffffff)"
                    strokeWidth={1.2}
                  />
                );
              })}
            </g>
          )}

          {/* Current dots */}
          {progressPct > 0 &&
            visibleSeries.length > 0 &&
            !hoveredPoint &&
            displayRows.map((r) => {
              const last = visibleSeries[visibleSeries.length - 1];
              const yVal = isCompare ? getAAVal(last, r.id) : getMainVal(last, r.id);
              if (typeof yVal !== 'number') return null;
              return (
                <circle
                  key={`dot-${r.id}`}
                  cx={xOf(last.progressPct)}
                  cy={yOf(yVal)}
                  r={3.2}
                  fill={r.color}
                  stroke="var(--studio-surface, #ffffff)"
                  strokeWidth={1.2}
                />
              );
            })}
        </svg>

        {/* Crisp Editorial Hover Tooltip */}
        {hoveredPoint && (
          <div
            className="pointer-events-none absolute top-2 z-10 bg-white border-[1.5px] border-[#090A0F] shadow-[3px_3px_0px_rgba(9,10,15,0.12)] px-2.5 py-2 text-[11px] font-mono min-w-[148px]"
            style={{
              left: hoverPctPos > 65 ? undefined : `calc(${hoverPctPos}% + 10px)`,
              right: hoverPctPos > 65 ? `calc(${100 - hoverPctPos}% + 10px)` : undefined,
            }}
          >
            <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-slate-200">
              <strong className="text-[#090A0F]">{hoveredPoint.clock}</strong>
              <span className="text-slate-500">
                {formatPct(hoveredPoint.openedBoxesPct, lang, 0)}
              </span>
            </div>
            <div className="space-y-0.5">
              {displayRows.map((r) => {
                const v = getMainVal(hoveredPoint, r.id) ?? 0;
                const aa = getAAVal(hoveredPoint, r.id);
                const anka = getANKAVal(hoveredPoint, r.id);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-2 text-[#090A0F]">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <span
                        className="w-2 h-2 inline-block"
                        style={{ backgroundColor: r.color }}
                      />
                      {r.shortName}
                    </span>
                    <span className="tabular-nums">
                      {isCompare && aa !== undefined && anka !== undefined
                        ? isSeats
                          ? `${aa} | ${anka}`
                          : `${aa.toFixed(1)} | ${anka.toFixed(1)}`
                        : isSeats
                        ? `${v} MV`
                        : formatPct(v, lang, 1)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div className="studio-panel p-5 space-y-3">
      <div className="border-b-[1.5px] border-[#090A0F] pb-3">
        <div className="eyebrow">{lang === 'tr' ? 'Zaman Çizelgesi' : 'Timeline'}</div>
        <h3 className="text-heading font-bold text-[#090A0F]">
          {isSeats
            ? lang === 'tr'
              ? 'Milletvekili Seyri'
              : 'MP Count Progression'
            : lang === 'tr'
            ? 'Oy Seyri'
            : 'Share Progression'}
        </h3>
      </div>
      {content}
    </div>
  );
};

export default NightShareChart;
