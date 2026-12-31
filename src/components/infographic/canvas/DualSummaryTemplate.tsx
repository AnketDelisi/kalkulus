import React from 'react';
import { getColoredPartyLogoDataUri } from '../../../data/partyLogoCache';
import { getDynamicPartyBoxTheme } from '../../../utils/color';
import { formatInt, formatPct } from '../../../utils/format';
import {
  CanvasRenderContext,
  truncateText,
  formatSignedDelta,
  computeSeatDotGrid,
} from './canvasUtils';

export const DualSummaryTemplate: React.FC<{ ctx: CanvasRenderContext }> = ({ ctx }) => {
  const {
    config,
    data,
    lang,
    width,
    isDark,
    isDualSummary,
    pctDecimals,
    palette,
    displayRows,
    displayTurnout,
    displayTotalSeats,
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
    primaryPane,
    secondaryPane,
  } = ctx;

  return (
    <>
      {/* Dual Summary (İkili Özet) 4-Band Template */}
      {isDualSummary && (
        <g>
          {/* Band 2: Side-by-side Maps (Left: İl / Seçim Çevresi & MV · Right: İlçe) */}
          {config.showMap && (() => {
            const leftLabel =
              data.mode === 'parliamentary'
                ? lang === 'tr'
                  ? config.showSeatCircles
                    ? 'SEÇİM ÇEVRESİ & MV DAĞILIMI'
                    : 'SEÇİM ÇEVRELERİ'
                  : config.showSeatCircles
                  ? 'DISTRICTS & MPs'
                  : 'DISTRICTS'
                : lang === 'tr'
                ? 'İL SONUÇLARI'
                : 'PROVINCES';
            const rightLabel = lang === 'tr' ? 'İLÇE DAĞILIMI' : 'SUB-DISTRICTS';

            return (
              <g>
                {/* Open Editorial Maps Band (side-by-side landscape · stacked portrait) */}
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
                      {leftLabel}
                    </text>
                    <text
                      x={dsMapOuter.x}
                      y={dsMapMidY + 15}
                      fontSize={10}
                      fontWeight={700}
                      letterSpacing={0.8}
                      fill={palette.muted}
                    >
                      {rightLabel}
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
                      {leftLabel}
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
                      {rightLabel}
                    </text>
                  </>
                )}
                {primaryPane.paths.map((f) => (
                  <path
                    key={`ds-l-${f.id}`}
                    d={f.d}
                    fill={f.fill}
                    fillRule="evenodd"
                    strokeLinejoin="round"
                    stroke={palette.strokeMap}
                    strokeWidth={0.75}
                  />
                ))}
                {primaryPane.borders.map((d, idx) => (
                  <path
                    key={`ds-lb-${idx}`}
                    d={d}
                    fill="none"
                    stroke="#090A0F"
                    strokeWidth={0.95}
                    strokeLinejoin="round"
                    strokeOpacity={0.7}
                  />
                ))}
                {primaryPane.seatClusters.map((cluster) => (
                  <g key={`ds-sc-${cluster.id}`}>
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
                        key={`ds-sc-${cluster.id}-${idx}`}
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
                        <g key={`ds-ist-${cell.id}`}>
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
                              key={`ds-ist-${cell.id}-${dIdx}`}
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

                {/* Right Map (İlçe) */}
                {secondaryPane && (
                  <g>
                    {secondaryPane.paths.map((f) => (
                      <path
                        key={`ds-r-${f.id}`}
                        d={f.d}
                        fill={f.fill}
                        fillRule="evenodd"
                        strokeLinejoin="round"
                        stroke="#FFFFFF"
                        strokeWidth={0.25}
                      />
                    ))}
                    {secondaryPane.borders.map((d, idx) => (
                      <path
                        key={`ds-rb-${idx}`}
                        d={d}
                        fill="none"
                        stroke="#090A0F"
                        strokeWidth={0.8}
                        strokeLinejoin="round"
                        strokeOpacity={0.65}
                      />
                    ))}
                  </g>
                )}
              </g>
            );
          })()}

          {/* Band 3: Side-by-side Data Panels (Left: Vote Shares · Right: Seat Dot Matrix) */}
          {dsShowData && (() => {
            const headerH = 32;
            const innerVotesH = Math.max(40, dsVotesBox.h - headerH);
            const autoVoteRows = Math.max(4, Math.floor(innerVotesH / 34));
            const maxVoteCap =
              config.maxRows && config.maxRows > 0
                ? Math.min(config.maxRows, autoVoteRows + 4)
                : autoVoteRows;
            const filteredVoteRows = displayRows.filter(
              (r) => r.id === 'OTHER' || r.share >= config.minVoteCutoffPct || (r.primaryStat ?? 0) > 0
            );
            const voteRows = (filteredVoteRows.length > 0 ? filteredVoteRows : displayRows).slice(
              0,
              Math.max(1, maxVoteCap)
            );
            const voteRowH = Math.min(54, Math.max(24, innerVotesH / Math.max(1, voteRows.length)));
            const maxVoteShare = Math.max(
              1,
              ...voteRows.map((r) => Math.max(0, r.share))
            );

            const seatCandidates = displayRows
              .filter((r) => r.id !== 'OTHER' && (r.primaryStat ?? 0) > 0)
              .sort(
                (a, b) =>
                  (b.primaryStat ?? 0) - (a.primaryStat ?? 0) || b.share - a.share
              );
            const innerSeatsH = Math.max(40, dsSeatsBox.h - headerH);
            const maxSeatCap =
              config.maxRows && config.maxRows > 0 ? config.maxRows : Math.max(6, Math.floor(innerSeatsH / 38));
            const seatRows = seatCandidates.slice(0, Math.max(1, maxSeatCap));
            const seatRowH =
              seatRows.length > 0
                ? Math.min(82, Math.max(30, innerSeatsH / seatRows.length))
                : innerSeatsH;

            const statUnit =
              data.mode === 'parliamentary'
                ? lang === 'tr'
                  ? 'MV'
                  : 'MP'
                : lang === 'tr'
                ? 'İL'
                : 'PROV';
            const seatPanelTitle =
              data.mode === 'parliamentary'
                ? lang === 'tr'
                  ? 'MİLLETVEKİLİ DAĞILIMI'
                  : 'SEAT ALLOCATION'
                : lang === 'tr'
                ? 'İL KAZANIMLARI'
                : 'PROVINCES WON';
            const seatTotalDisplay = seatRows.reduce((s, r) => s + (r.primaryStat ?? 0), 0);
            const effectiveSeatTotal = displayTotalSeats > 0 ? displayTotalSeats : seatTotalDisplay;
            const logoBoxSize = Math.round(Math.min(30, Math.max(18, voteRowH * 0.62)));
            const seatLogoSize = Math.round(Math.min(32, Math.max(20, seatRowH * 0.52)));

            return (
              <g>
                {/* Open Editorial Rules */}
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

                {/* Left Column: Party Vote Shares */}
                <g>
                  <line
                    x1={dsVotesBox.x}
                    y1={dsVotesBox.y + headerH - 4}
                    x2={dsVotesBox.x + dsVotesBox.w}
                    y2={dsVotesBox.y + headerH - 4}
                    stroke={palette.border}
                    strokeWidth={1.25}
                  />
                  <text
                    x={dsVotesBox.x}
                    y={dsVotesBox.y + 19}
                    fontSize={11}
                    fontWeight={800}
                    letterSpacing={0.7}
                    fill={palette.ink}
                  >
                    {lang === 'tr' ? 'OY ORANLARI' : 'VOTE SHARES'}
                  </text>
                  <text
                    x={dsVotesBox.x + dsVotesBox.w}
                    y={dsVotesBox.y + 19}
                    textAnchor="end"
                    fontSize={10.5}
                    fontWeight={700}
                    fill={palette.muted}
                  >
                    {`${lang === 'tr' ? 'Katılım' : 'Turnout'}: ${formatPct(displayTurnout, lang, 1)}`}
                  </text>

                  {voteRows.map((row, idx) => {
                    const ry = dsVotesBox.y + headerH + idx * voteRowH;
                    const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
                    const logoUri =
                      config.showPartyLogos && row.logoUrl
                        ? getColoredPartyLogoDataUri(
                            row.logoUrl,
                            boxTheme.fg,
                            row.logoPreserveColors
                          )
                        : null;
                    const logoX = dsVotesBox.x;
                    const logoY = ry + (voteRowH - logoBoxSize) / 2;
                    const contentX = logoX + logoBoxSize + 10;
                    const rightEdge = dsVotesBox.x + dsVotesBox.w;
                    const contentW = Math.max(80, rightEdge - contentX);
                    const labelY = ry + voteRowH * 0.43;
                    const barH = Math.max(6, Math.min(10, voteRowH * 0.2));
                    const barY = ry + voteRowH * 0.58;
                    const barFillW =
                      row.share > 0 ? Math.max(3, (row.share / maxVoteShare) * contentW) : 0;
                    const deltaVal = row.deltaShare;
                    const showDelta = config.showDeltaColumn && deltaVal !== undefined;

                    return (
                      <g key={`ds-vote-${row.id}`}>
                        {idx < voteRows.length - 1 && (
                          <line
                            x1={dsVotesBox.x}
                            y1={ry + voteRowH}
                            x2={dsVotesBox.x + dsVotesBox.w}
                            y2={ry + voteRowH}
                            stroke={palette.border}
                            strokeWidth={0.5}
                            strokeOpacity={0.35}
                          />
                        )}

                        {/* Square Logo Badge */}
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
                          fontSize={Math.max(10.5, Math.min(13.5, voteRowH * 0.34))}
                          fontWeight={row.isWinner ? 800 : 700}
                          fill={palette.ink}
                        >
                          {truncateText(row.shortName, 18)}
                        </text>

                        {/* Vote % & Optional Delta */}
                        {showDelta && (
                          <text
                            x={rightEdge - (pctDecimals === 2 ? 70 : 62)}
                            y={labelY}
                            textAnchor="end"
                            fontSize={Math.max(9.5, Math.min(11, voteRowH * 0.27))}
                            fontWeight={700}
                            fill={
                              deltaVal > 0.0001
                                ? palette.pos
                                : deltaVal < -0.0001
                                ? palette.neg
                                : palette.muted
                            }
                          >
                            {`${formatSignedDelta(deltaVal, lang, 1)}`}
                          </text>
                        )}
                        <text
                          x={rightEdge}
                          y={labelY}
                          textAnchor="end"
                          fontSize={Math.max(11, Math.min(14, voteRowH * 0.35))}
                          fontWeight={800}
                          fill={palette.ink}
                        >
                          {formatPct(row.share, lang, pctDecimals)}
                        </text>

                        {/* Proportional Vote Share Bar */}
                        <rect
                          x={contentX}
                          y={barY}
                          width={contentW}
                          height={barH}
                          fill={palette.subtleBar}
                        />
                        {barFillW > 0 && (
                          <rect
                            x={contentX}
                            y={barY}
                            width={barFillW}
                            height={barH}
                            fill={row.color}
                          />
                        )}
                      </g>
                    );
                  })}
                </g>

                {/* Right Column: Party MP Counts with Adaptive Individual Dot Grid */}
                <g>
                  <line
                    x1={dsSeatsBox.x}
                    y1={dsSeatsBox.y + headerH - 4}
                    x2={dsSeatsBox.x + dsSeatsBox.w}
                    y2={dsSeatsBox.y + headerH - 4}
                    stroke={palette.border}
                    strokeWidth={1.25}
                  />
                  <text
                    x={dsSeatsBox.x}
                    y={dsSeatsBox.y + 19}
                    fontSize={11}
                    fontWeight={800}
                    letterSpacing={0.7}
                    fill={palette.ink}
                  >
                    {seatPanelTitle}
                  </text>
                  {seatRows.length > 0 && (
                    <text
                      x={dsSeatsBox.x + dsSeatsBox.w}
                      y={dsSeatsBox.y + 19}
                      textAnchor="end"
                      fontSize={10.5}
                      fontWeight={800}
                      fill={palette.ink}
                    >
                      {`${formatInt(effectiveSeatTotal, lang)} ${statUnit}`}
                    </text>
                  )}

                  {seatRows.length === 0 ? (
                    <text
                      x={dsSeatsBox.x + dsSeatsBox.w / 2}
                      y={dsSeatsBox.y + headerH + innerSeatsH / 2}
                      textAnchor="middle"
                      fontSize={12.5}
                      fontWeight={600}
                      fill={palette.muted}
                    >
                      {lang === 'tr'
                        ? 'İlçe düzeyinde MV dağılımı hesaplanmaz'
                        : 'MP allocation unavailable for ilçe-only selection'}
                    </text>
                  ) : (
                    seatRows.map((row, idx) => {
                      const ry = dsSeatsBox.y + headerH + idx * seatRowH;
                      const seats = row.primaryStat ?? 0;
                      const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
                      const logoUri =
                        config.showPartyLogos && row.logoUrl
                          ? getColoredPartyLogoDataUri(
                              row.logoUrl,
                              boxTheme.fg,
                              row.logoPreserveColors
                            )
                          : null;
                      const logoX = dsSeatsBox.x;
                      const logoY = ry + (seatRowH - seatLogoSize) / 2;
                      const nameColW = Math.min(118, Math.max(76, dsSeatsBox.w * 0.2));
                      const nameX = logoX + seatLogoSize + 10;
                      const statColW = config.showDeltaColumn ? 82 : 64;
                      const rightEdge = dsSeatsBox.x + dsSeatsBox.w;
                      const dotsX = nameX + nameColW + 6;
                      const dotsAvailW = Math.max(40, rightEdge - statColW - dotsX);
                      const dotsAvailH = Math.max(12, seatRowH - 12);
                      const grid = computeSeatDotGrid(seats, dotsAvailW, dotsAvailH);
                      const dotsStartY = ry + (seatRowH - grid.gridH) / 2 + grid.r;
                      const dotsStartX = dotsX + grid.r;
                      const deltaP = row.deltaPrimary;
                      const showSeatDelta =
                        config.showDeltaColumn && deltaP !== undefined && !Number.isNaN(deltaP);

                      return (
                        <g key={`ds-seat-${row.id}`}>
                          {idx < seatRows.length - 1 && (
                            <line
                              x1={dsSeatsBox.x}
                              y1={ry + seatRowH}
                              x2={dsSeatsBox.x + dsSeatsBox.w}
                              y2={ry + seatRowH}
                              stroke={palette.border}
                              strokeWidth={0.5}
                              strokeOpacity={0.35}
                            />
                          )}

                          {/* Square Logo Badge */}
                          <rect
                            x={logoX}
                            y={logoY}
                            width={seatLogoSize}
                            height={seatLogoSize}
                            fill={boxTheme.bg}
                            stroke={boxTheme.border}
                            strokeWidth={1}
                          />
                          {logoUri && (
                            <image
                              href={logoUri}
                              x={logoX + 2}
                              y={logoY + 2}
                              width={seatLogoSize - 4}
                              height={seatLogoSize - 4}
                              preserveAspectRatio="xMidYMid meet"
                            />
                          )}

                          {/* Party Name */}
                          <text
                            x={nameX}
                            y={ry + seatRowH * 0.5 + 4.5}
                            fontSize={Math.max(11, Math.min(13.5, seatRowH * 0.28))}
                            fontWeight={row.isWinner ? 800 : 700}
                            fill={palette.ink}
                          >
                            {truncateText(row.shortName, 14)}
                          </text>

                          {/* Adaptive Seat Dot Matrix (1 individual dot per seat) */}
                          <g>
                            {Array.from({ length: seats }).map((_, dIdx) => {
                              const col = dIdx % grid.cols;
                              const rIdx = Math.floor(dIdx / grid.cols);
                              return (
                                <circle
                                  key={`ds-dot-${row.id}-${dIdx}`}
                                  cx={dotsStartX + col * grid.pitchX}
                                  cy={dotsStartY + rIdx * grid.pitchY}
                                  r={grid.r}
                                  fill={row.color}
                                  stroke="#090A0F"
                                  strokeWidth={grid.r < 2.2 ? 0.25 : 0.45}
                                  strokeOpacity={grid.r < 2.2 ? 0.45 : 0.65}
                                />
                              );
                            })}
                          </g>

                          {/* Bold Right-Aligned Seat Count + Unit + Optional Delta */}
                          <text
                            x={rightEdge}
                            y={
                              showSeatDelta
                                ? ry + seatRowH * 0.44
                                : ry + seatRowH * 0.5 + 5
                            }
                            textAnchor="end"
                            fontSize={Math.max(14, Math.min(20, seatRowH * 0.36))}
                            fontWeight={800}
                            fill={palette.ink}
                          >
                            {formatInt(seats, lang)}
                            <tspan
                              fontSize={9.5}
                              fontWeight={700}
                              fill={palette.muted}
                              dx={3}
                            >
                              {statUnit}
                            </tspan>
                          </text>
                          {showSeatDelta && (
                            <text
                              x={rightEdge}
                              y={ry + seatRowH * 0.44 + 13}
                              textAnchor="end"
                              fontSize={10}
                              fontWeight={700}
                              fill={
                                deltaP > 0
                                  ? palette.pos
                                  : deltaP < 0
                                  ? palette.neg
                                  : palette.muted
                              }
                            >
                              {formatSignedDelta(deltaP, lang, 0)}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}
                </g>
              </g>
            );
          })()}
        </g>
      )}

    </>
  );
};
