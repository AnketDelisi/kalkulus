import React from 'react';
import { getColoredPartyLogoDataUri } from '../../../data/partyLogoCache';
import { getDynamicPartyBoxTheme } from '../../../utils/color';
import { formatPct } from '../../../utils/format';
import {
  CanvasRenderContext,
  ProjectedMapPane,
  truncateText,
  formatSignedDelta,
} from './canvasUtils';

export const ComparisonTemplate: React.FC<{ ctx: CanvasRenderContext }> = ({ ctx }) => {
  const {
    config,
    data,
    lang,
    width,
    isDark,
    isComparison,
    pctDecimals,
    palette,
    displayTurnout,
    padX,
    dsMapOuter,
    dsMapMidX,
    dsMapMidY,
    dsVotesBox,
    dsSeatsBox,
    dsShowData,
    dsStackMaps,
    dsDataY,
    dsDataH,
    dsGap,
    dsDataGap,
    dsColW,
    hasIlcelerGeo,
    primaryPane,
    secondaryPane,
  } = ctx;

  return (
    <>
      {/* Comparison (Past Election vs. Current Projection) — Modeled after İkili Özet */}
      {isComparison && data.comparison && (() => {
        const cmp = data.comparison;
        const headerH = 30;
        const innerH = Math.max(80, dsDataH - headerH - 6);
        const maxRowsCount = Math.max(1, cmp.leftRows.length, cmp.rightRows.length);
        const rowH = Math.min(54, Math.max(26, innerH / maxRowsCount));
        const logoBoxSize = Math.round(Math.min(30, Math.max(18, rowH * 0.62)));
        const maxBarShare = Math.max(
          1,
          ...cmp.leftRows.map((r) => r.share),
          ...cmp.rightRows.map((r) => r.share)
        );
        const showStat = cmp.hasPrimaryStat;

        const renderSeatOverlay = (pane: ProjectedMapPane, keyPrefix: string) => (
          <g>
            {pane.seatClusters.map((cluster) => (
              <g key={`${keyPrefix}-sc-${cluster.id}`}>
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
                    key={`${keyPrefix}-sc-${cluster.id}-${idx}`}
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
            {pane.istanbulPanel && (() => {
              const p = pane.istanbulPanel;
              const panelBg = isDark ? '#11131A' : '#FFFFFF';
              const panelBorder = isDark ? palette.strongBorder : '#090A0F';
              const headerFill = isDark ? '#2D3348' : '#090A0F';
              const cellBg = isDark ? '#161923' : '#FFFFFF';
              const cellStroke = isDark ? '#2D3348' : '#E2E8F0';
              const hdrFont = Math.max(4.5, Math.min(7, p.headerH * 0.56));
              const cellFont = Math.max(4.2, Math.min(6.4, (p.cells[0]?.h || 10) * 0.48));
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
                  <rect x={p.x} y={p.y} width={p.w} height={p.headerH} fill={headerFill} />
                  <text
                    x={p.x + 3.5}
                    y={p.y + p.headerH * 0.74}
                    fontSize={hdrFont}
                    fontWeight={700}
                    letterSpacing={0.25}
                    fill="#FFFFFF"
                  >
                    {lang === 'tr'
                      ? `İSTANBUL · ${p.districtCount} BÖLGE (${p.totalMps} MV)`
                      : `ISTANBUL · ${p.districtCount} DIST. (${p.totalMps} MPs)`}
                  </text>
                  {p.cells.map((cell) => (
                    <g key={`${keyPrefix}-ist-${cell.id}`}>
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
                          key={`${keyPrefix}-ist-${cell.id}-${dIdx}`}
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
          </g>
        );

        const renderSideColumn = (
          box: { x: number; y: number; w: number; h: number },
          colTitle: string,
          metaRight: string,
          rows: typeof cmp.leftRows,
          isRightSide: boolean,
          keyPrefix: string
        ) => (
          <g>
            <line
              x1={box.x}
              y1={box.y + headerH - 4}
              x2={box.x + box.w}
              y2={box.y + headerH - 4}
              stroke={palette.border}
              strokeWidth={1.25}
            />
            <text
              x={box.x}
              y={box.y + 19}
              fontSize={11}
              fontWeight={800}
              letterSpacing={0.7}
              fill={palette.ink}
            >
              {truncateText(colTitle.toUpperCase(), 26)}
            </text>
            <text
              x={box.x + box.w}
              y={box.y + 19}
              textAnchor="end"
              fontSize={10.5}
              fontWeight={700}
              fill={isRightSide && cmp.totalUnits > 0 ? palette.ink : palette.muted}
            >
              {metaRight}
            </text>

            {rows.map((row, idx) => {
              const ry = box.y + headerH + idx * rowH;
              const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
              const logoUri =
                config.showPartyLogos && row.logoUrl
                  ? getColoredPartyLogoDataUri(row.logoUrl, boxTheme.fg, row.logoPreserveColors)
                  : null;
              const logoX = box.x;
              const logoY = ry + (rowH - logoBoxSize) / 2;
              const contentX = logoX + logoBoxSize + 10;
              const rightEdge = box.x + box.w;
              const contentW = Math.max(80, rightEdge - contentX);
              const labelY = ry + rowH * 0.43;
              const barH = Math.max(6, Math.min(10, rowH * 0.2));
              const barY = ry + rowH * 0.58;
              const barFillW =
                row.share > 0 ? Math.max(3, (row.share / maxBarShare) * contentW) : 0;

              const showDelta =
                isRightSide && config.showDeltaColumn && row.deltaShare !== undefined;
              const deltaVal = row.deltaShare ?? 0;
              const deltaPrim = row.deltaPrimary ?? 0;
              const statReserve = showStat ? (isRightSide ? 86 : 58) : 0;
              const pctX = showStat ? rightEdge - statReserve - 10 : rightEdge;
              const deltaX = pctX - (pctDecimals === 2 ? 68 : 58);
              const nameAvailW = Math.max(48, (showDelta ? deltaX - 42 : pctX - 58) - contentX);
              const maxNameChars = Math.max(6, Math.min(18, Math.floor(nameAvailW / 7.2)));

              return (
                <g key={`${keyPrefix}-${row.id}`}>
                  {idx < rows.length - 1 && (
                    <line
                      x1={box.x}
                      y1={ry + rowH}
                      x2={rightEdge}
                      y2={ry + rowH}
                      stroke={palette.border}
                      strokeWidth={0.5}
                      strokeOpacity={0.35}
                    />
                  )}

                  {/* Square Logo Badge (exact İkili Özet style) */}
                  <rect
                    x={logoX}
                    y={logoY}
                    width={logoBoxSize}
                    height={logoBoxSize}
                    fill={boxTheme.bg}
                    stroke={boxTheme.border}
                    strokeWidth={1}
                  />
                  {logoUri && (
                    <image
                      href={logoUri}
                      x={logoX + 2}
                      y={logoY + 2}
                      width={logoBoxSize - 4}
                      height={logoBoxSize - 4}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  )}

                  {/* Party Name */}
                  <text
                    x={contentX}
                    y={labelY}
                    fontSize={Math.max(10.5, Math.min(13.5, rowH * 0.34))}
                    fontWeight={row.isWinner ? 800 : 700}
                    fill={palette.ink}
                  >
                    {truncateText(row.shortName, maxNameChars)}
                  </text>

                  {/* Optional Share Delta */}
                  {showDelta && (
                    <text
                      x={deltaX}
                      y={labelY}
                      textAnchor="end"
                      fontSize={Math.max(9.5, Math.min(11, rowH * 0.27))}
                      fontWeight={700}
                      fill={
                        deltaVal > 0.05
                          ? palette.pos
                          : deltaVal < -0.05
                          ? palette.neg
                          : palette.muted
                      }
                    >
                      {formatSignedDelta(deltaVal, lang, 1)}
                    </text>
                  )}

                  {/* Bold Vote % */}
                  <text
                    x={pctX}
                    y={labelY}
                    textAnchor="end"
                    fontSize={Math.max(11, Math.min(14, rowH * 0.35))}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {formatPct(row.share, lang, pctDecimals)}
                  </text>

                  {/* Primary Stat (MV / İl) */}
                  {showStat && (
                    <text
                      x={rightEdge}
                      y={labelY}
                      textAnchor="end"
                      fontSize={Math.max(9.5, Math.min(11, rowH * 0.27))}
                      fontWeight={700}
                      fill={palette.muted}
                    >
                      {`${row.primaryStat ?? 0} ${cmp.primaryUnitLabel}`}
                      {isRightSide && deltaPrim !== 0 && (
                        <tspan
                          fill={deltaPrim > 0 ? palette.pos : palette.neg}
                          fontWeight={800}
                        >
                          {` ${deltaPrim > 0 ? `+${deltaPrim}` : deltaPrim}`}
                        </tspan>
                      )}
                    </text>
                  )}

                  {/* Proportional Vote Bar (shared scale across both columns) */}
                  <rect x={contentX} y={barY} width={contentW} height={barH} fill={palette.subtleBar} />
                  <rect x={contentX} y={barY} width={barFillW} height={barH} fill={row.color} />
                </g>
              );
            })}
          </g>
        );

        const isCmpIlceLayer = config.mapLayer === '973_ilce' && hasIlcelerGeo;
        const rightMetaText =
          cmp.totalUnits > 0
            ? lang === 'tr'
              ? `El Değiştiren: ${cmp.flippedCount}/${cmp.totalUnits} ${cmp.flipUnitLabel}`
              : `Flips: ${cmp.flippedCount}/${cmp.totalUnits} ${cmp.flipUnitLabel}`
            : `${lang === 'tr' ? 'Katılım' : 'Turnout'}: ${formatPct(displayTurnout, lang, 1)}`;

        return (
          <g>
            {/* Band 2: Symmetrical Side-by-Side Maps (Left: Past · Right: Current) */}
            {config.showMap && (
              <g>
                {dsStackMaps ? (
                  <>
                    <line
                      x1={dsMapOuter.x}
                      y1={dsMapMidY}
                      x2={dsMapOuter.x + dsMapOuter.w}
                      y2={dsMapMidY}
                      stroke={palette.border}
                      strokeWidth={1}
                      strokeOpacity={0.45}
                    />
                    <text
                      x={dsMapOuter.x}
                      y={dsMapOuter.y + 13}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.leftLabel.toUpperCase()}
                    </text>
                    <text
                      x={dsMapOuter.x}
                      y={dsMapMidY + 15}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.rightLabel.toUpperCase()}
                    </text>
                  </>
                ) : (
                  <>
                    <line
                      x1={dsMapMidX}
                      y1={dsMapOuter.y + 4}
                      x2={dsMapMidX}
                      y2={dsMapOuter.y + dsMapOuter.h - 6}
                      stroke={palette.border}
                      strokeWidth={1}
                      strokeOpacity={0.45}
                    />
                    <text
                      x={dsMapOuter.x}
                      y={dsMapOuter.y + 14}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.leftLabel.toUpperCase()}
                    </text>
                    <text
                      x={dsMapOuter.x + dsMapOuter.w}
                      y={dsMapOuter.y + 14}
                      textAnchor="end"
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {cmp.rightLabel.toUpperCase()}
                    </text>
                  </>
                )}

                {primaryPane.paths.map((f) => (
                  <path
                    key={`cmp-l-${f.id}`}
                    d={f.d}
                    fill={f.fill}
                    fillRule="evenodd"
                    strokeLinejoin="round"
                    stroke={isCmpIlceLayer ? '#FFFFFF' : palette.strokeMap}
                    strokeWidth={isCmpIlceLayer ? 0.25 : 0.75}
                  />
                ))}
                {primaryPane.borders.map((d, idx) => (
                  <path
                    key={`cmp-lb-${idx}`}
                    d={d}
                    fill="none"
                    stroke="#090A0F"
                    strokeWidth={isCmpIlceLayer ? 0.8 : 0.95}
                    strokeLinejoin="round"
                    strokeOpacity={isCmpIlceLayer ? 0.65 : 0.7}
                  />
                ))}
                {renderSeatOverlay(primaryPane, 'cmp-l')}

                {secondaryPane && (
                  <g>
                    {secondaryPane.paths.map((f) => (
                      <path
                        key={`cmp-r-${f.id}`}
                        d={f.d}
                        fill={f.fill}
                        fillRule="evenodd"
                        strokeLinejoin="round"
                        stroke={isCmpIlceLayer ? '#FFFFFF' : palette.strokeMap}
                        strokeWidth={isCmpIlceLayer ? 0.25 : 0.75}
                      />
                    ))}
                    {secondaryPane.borders.map((d, idx) => (
                      <path
                        key={`cmp-rb-${idx}`}
                        d={d}
                        fill="none"
                        stroke="#090A0F"
                        strokeWidth={isCmpIlceLayer ? 0.8 : 0.95}
                        strokeLinejoin="round"
                        strokeOpacity={isCmpIlceLayer ? 0.65 : 0.7}
                      />
                    ))}
                    {renderSeatOverlay(secondaryPane, 'cmp-r')}
                  </g>
                )}
              </g>
            )}

            {/* Band 3: Exact İkili Özet 2-Column Open Editorial Data Panel */}
            {dsShowData && (
              <g>
                {config.showMap && (
                  <line
                    x1={padX}
                    y1={dsDataY - Math.round(dsGap / 2)}
                    x2={width - padX}
                    y2={dsDataY - Math.round(dsGap / 2)}
                    stroke={palette.strongBorder}
                    strokeWidth={1.5}
                    strokeOpacity={0.85}
                  />
                )}
                <line
                  x1={padX + dsColW + Math.round(dsDataGap / 2)}
                  y1={dsDataY + 2}
                  x2={padX + dsColW + Math.round(dsDataGap / 2)}
                  y2={dsDataY + dsDataH - 4}
                  stroke={palette.border}
                  strokeWidth={1}
                  strokeOpacity={0.45}
                />

                {renderSideColumn(
                  dsVotesBox,
                  cmp.leftLabel,
                  `${lang === 'tr' ? 'Katılım' : 'Turnout'}: ${formatPct(cmp.leftTurnoutPct, lang, 1)}`,
                  cmp.leftRows,
                  false,
                  'cmp-left-col'
                )}
                {renderSideColumn(
                  dsSeatsBox,
                  cmp.rightLabel,
                  rightMetaText,
                  cmp.rightRows,
                  true,
                  'cmp-right-col'
                )}
              </g>
            )}
          </g>
        );
      })()}

    </>
  );
};
