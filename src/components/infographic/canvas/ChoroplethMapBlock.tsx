import React from 'react';
import {
  CanvasRenderContext,
} from './canvasUtils';

export const ChoroplethMapBlock: React.FC<{ ctx: CanvasRenderContext }> = ({ ctx }) => {
  const {
    config,
    data,
    lang,
    isDark,
    isSpotlight,
    isTopCards,
    isDualSummary,
    isComparison,
    isDualMap,
    palette,
    mapBox,
    mapInnerBox,
    dualTopBox,
    dualBottomBox,
    primaryPane,
    secondaryPane,
  } = ctx;

  return (
    <>
      {/* Choropleth Map Block */}
      {config.showMap && !isDualSummary && !isComparison && (
        <g>
          {!isTopCards && (
            <>
              <rect
                x={mapBox.x}
                y={mapBox.y}
                width={mapBox.w}
                height={mapBox.h}
                fill={palette.mapBg}
                stroke={palette.border}
                strokeWidth={1.5}
              />
              <text
                x={mapBox.x + 16}
                y={mapBox.y + 24}
                fontSize={13}
                fontWeight={700}
                fill={palette.ink}
              >
                {lang === 'tr' ? 'Harita' : 'Map'}
              </text>
            </>
          )}

          {/* Dual Pane Minimal Corner Labels */}
          {isDualMap && (() => {
            const dualDistCount = Object.keys(data.districtFillById).length || 87;
            const dualProvCount = Object.keys(data.provinceFillById).length || 81;
            const dualIlceCount = Object.keys(data.ilceFillById).length || 973;
            return (
              <>
                <text
                  x={dualTopBox.x + 6}
                  y={dualTopBox.y - 4}
                  fontSize={11}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {data.mode === 'parliamentary'
                    ? lang === 'tr'
                      ? `Üst: ${dualDistCount} Seçim Çevresi`
                      : `Top: ${dualDistCount} Electoral Districts`
                    : lang === 'tr'
                    ? `Üst: ${dualProvCount} İl`
                    : `Top: ${dualProvCount} Provinces`}
                </text>
                <text
                  x={dualBottomBox.x + 6}
                  y={dualBottomBox.y - 4}
                  fontSize={11}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {lang === 'tr' ? `Alt: ${dualIlceCount} İlçe` : `Bottom: ${dualIlceCount} Districts`}
                </text>
              </>
            );
          })()}

          {/* Primary Map Pane */}
          <g>
            {primaryPane.paths.map((f) => (
              <path
                key={`p-${f.id}`}
                d={f.d}
                fill={f.fill}
                fillRule="evenodd"
                strokeLinejoin="round"
                stroke={
                  isSpotlight
                    ? '#090A0F'
                    : !isDualMap && config.mapLayer === '973_ilce'
                    ? '#FFFFFF'
                    : palette.strokeMap
                }
                strokeWidth={
                  isSpotlight ? 1.1 : !isDualMap && config.mapLayer === '973_ilce' ? 0.3 : 0.75
                }
              />
            ))}
            {primaryPane.borders.map((d, idx) => (
              <path
                key={`pb-${idx}`}
                d={d}
                fill="none"
                stroke="#090A0F"
                strokeWidth={0.95}
                strokeLinejoin="round"
                strokeOpacity={0.7}
              />
            ))}
            {primaryPane.seatClusters.map((cluster) => (
              <g key={`psc-${cluster.id}`}>
                {cluster.leaderLine && (
                  <line
                    x1={cluster.leaderLine.x1}
                    y1={cluster.leaderLine.y1}
                    x2={cluster.leaderLine.x2}
                    y2={cluster.leaderLine.y2}
                    stroke={isDark ? '#E2E8F0' : '#090A0F'}
                    strokeWidth={0.7}
                    strokeOpacity={0.6}
                  />
                )}
                {cluster.dots.map((dot, idx) => (
                  <circle
                    key={`psc-${cluster.id}-${idx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                    stroke="#090A0F"
                    strokeWidth={0.5}
                  />
                ))}
              </g>
            ))}

            {primaryPane.istanbulPanel && (() => {
              const p = primaryPane.istanbulPanel;
              const panelBg = isDark ? '#11131A' : '#FFFFFF';
              const panelBorder = isDark ? palette.strongBorder : '#090A0F';
              const headerFill = isDark ? '#2D3348' : '#090A0F';
              const headerTextFill = '#FFFFFF';
              const cellBg = isDark ? '#161923' : '#FFFFFF';
              const cellStroke = isDark ? '#2D3348' : '#E2E8F0';
              const hdrFont = Math.max(4.5, Math.min(7.2, p.headerH * 0.56));
              const cellFont = Math.max(4.2, Math.min(6.8, (p.cells[0]?.h || 10) * 0.48));
              return (
                <g>
                  <line
                    x1={p.stem.x1}
                    y1={p.stem.y1}
                    x2={p.stem.x2}
                    y2={p.stem.y2}
                    stroke={isDark ? '#E2E8F0' : '#090A0F'}
                    strokeWidth={0.85}
                    strokeOpacity={0.6}
                  />
                  <rect
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.h}
                    fill={panelBg}
                    stroke={panelBorder}
                    strokeWidth={1.1}
                  />
                  <rect
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.headerH}
                    fill={headerFill}
                  />
                  <text
                    x={p.x + 3.5}
                    y={p.y + p.headerH * 0.74}
                    fontSize={hdrFont}
                    fontWeight={700}
                    letterSpacing={0.25}
                    fill={headerTextFill}
                  >
                    {lang === 'tr'
                      ? `İSTANBUL · ${p.districtCount} BÖLGE (${p.totalMps} MV)`
                      : `ISTANBUL · ${p.districtCount} DIST. (${p.totalMps} MPs)`}
                  </text>
                  {p.cells.map((cell) => (
                    <g key={`inf-ist-${cell.id}`}>
                      <rect
                        x={cell.x}
                        y={cell.y}
                        width={cell.w}
                        height={cell.h}
                        fill={cellBg}
                        stroke={cellStroke}
                        strokeWidth={0.45}
                      />
                      <text
                        x={cell.x + 2}
                        y={cell.y + cell.h * 0.5 + cellFont * 0.36}
                        fontSize={cellFont}
                        fontWeight={700}
                        fill={palette.ink}
                      >
                        {cell.shortLabel}
                      </text>
                      {cell.dots.map((dot, dIdx) => (
                        <circle
                          key={`inf-ist-d-${cell.id}-${dIdx}`}
                          cx={dot.x}
                          cy={dot.y}
                          r={dot.r}
                          fill={dot.color}
                          stroke="#090A0F"
                          strokeWidth={0.4}
                        />
                      ))}
                    </g>
                  ))}
                </g>
              );
            })()}

            {!isSpotlight && !isDualMap && config.mapLayer === 'abroad_world' && data.abroadCountryFillById && (
              <g>
                {(
                  [
                    { id: 'KKTC', yOffset: 62, title: 'KKTC' },
                    {
                      id: 'CUSTOMS',
                      yOffset: 30,
                      title: lang === 'tr' ? 'Gümrük Kapıları' : 'Customs',
                    },
                  ] as const
                ).map((ins) => {
                  const y = mapInnerBox.y + mapInnerBox.h - ins.yOffset;
                  const x = mapInnerBox.x + 12;
                  const fill = data.abroadCountryFillById?.[ins.id] || '#CBD5E1';
                  return (
                    <g key={`inf-inset-${ins.id}`}>
                      <rect
                        x={x}
                        y={y}
                        width={126}
                        height={24}
                        fill={palette.panel}
                        stroke={palette.border}
                        strokeWidth={1.1}
                      />
                      <rect
                        x={x + 5}
                        y={y + 4}
                        width={10}
                        height={16}
                        fill={fill}
                        stroke={palette.border}
                        strokeWidth={0.7}
                      />
                      <text
                        x={x + 21}
                        y={y + 15.5}
                        fontSize={10.5}
                        fontWeight={700}
                        fill={palette.ink}
                      >
                        {ins.title}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}
          </g>

          {/* Secondary Dual Map Pane (973 İlçeler) */}
          {secondaryPane && (
            <g>
              {secondaryPane.paths.map((f) => (
                <path
                  key={`s-${f.id}`}
                  d={f.d}
                  fill={f.fill}
                  fillRule="evenodd"
                  strokeLinejoin="round"
                  stroke="#FFFFFF"
                  strokeWidth={0.22}
                />
              ))}
              {secondaryPane.borders.map((d, idx) => (
                <path
                  key={`sb-${idx}`}
                  d={d}
                  fill="none"
                  stroke="#090A0F"
                  strokeWidth={0.75}
                  strokeLinejoin="round"
                  strokeOpacity={0.65}
                />
              ))}
            </g>
          )}
        </g>
      )}

    </>
  );
};
