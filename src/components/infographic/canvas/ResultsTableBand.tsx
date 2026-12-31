import React from 'react';
import { getColoredPartyLogoDataUri } from '../../../data/partyLogoCache';
import { getContrastTextColor } from '../../../utils/color';
import { formatInt, formatPct } from '../../../utils/format';
import {
  CanvasRenderContext,
  truncateText,
  getCandidateInitials,
  formatCompactVotes,
  formatSignedDelta,
} from './canvasUtils';

export const ResultsTableBand: React.FC<{ ctx: CanvasRenderContext }> = ({ ctx }) => {
  const {
    config,
    data,
    lang,
    isSpotlight,
    isTopCards,
    isDualSummary,
    isComparison,
    pctDecimals,
    palette,
    displayRows,
    tableBox,
    effectiveShowDelta,
    isPresCombinedTable,
    showPct,
    showStat,
    showVotes,
    primaryStatLabel,
    maxVisibleRows,
    colDeltaX,
    colStatX,
    colR2PctX,
    colR1PctX,
    colVotesX,
    colPctX,
    barWMax,
    barStartX,
  } = ctx;

  return (
    <>
      {/* Results Table Box (Turkey or Selected İl Full Breakdown) */}
      {!isTopCards && !isDualSummary && !isComparison && config.showTable && (
        <g>
          <rect
            x={tableBox.x}
            y={tableBox.y}
            width={tableBox.w}
            height={tableBox.h}
            fill={palette.panel}
            stroke={palette.border}
            strokeWidth={1.5}
          />

          {/* Table Column Header */}
          <rect
            x={tableBox.x}
            y={tableBox.y}
            width={tableBox.w}
            height={34}
            fill={palette.headerBg}
            stroke={palette.border}
            strokeWidth={1}
          />

          <text x={tableBox.x + 14} y={tableBox.y + 22} fontSize={12} fontWeight={700} fill={palette.ink}>
            {isSpotlight && data.spotlightProvinceName
              ? `${data.spotlightProvinceName} · ${
                  data.mode === 'presidential'
                    ? lang === 'tr'
                      ? 'Aday Sonuçları'
                      : 'Province Candidates'
                    : lang === 'tr'
                    ? 'İl Sonuçları'
                    : 'Province Results'
                }`
              : data.mode === 'presidential'
              ? lang === 'tr'
                ? 'Aday'
                : 'Candidate'
              : config.grouping === 'alliance' && data.mode === 'parliamentary'
              ? lang === 'tr'
                ? 'İttifak / Parti'
                : 'Alliance / Party'
              : lang === 'tr'
              ? 'Parti'
              : 'Party'}
          </text>
          {isPresCombinedTable ? (
            <>
              <text
                x={colR1PctX}
                y={tableBox.y + 22}
                textAnchor="end"
                fontSize={12}
                fontWeight={700}
                fill={palette.ink}
              >
                {lang === 'tr' ? '1. Tur %' : 'R1 %'}
              </text>
              <text
                x={colR2PctX}
                y={tableBox.y + 22}
                textAnchor="end"
                fontSize={12}
                fontWeight={700}
                fill={palette.ink}
              >
                {lang === 'tr' ? '2. Tur %' : 'R2 %'}
              </text>
            </>
          ) : (
            <>
              {showPct && (
                <text
                  x={colPctX}
                  y={tableBox.y + 22}
                  textAnchor="end"
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.ink}
                >
                  {lang === 'tr' ? 'Oy %' : 'Vote %'}
                </text>
              )}
              {showVotes && (
                <text
                  x={colVotesX}
                  y={tableBox.y + 22}
                  textAnchor="end"
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.ink}
                >
                  {lang === 'tr' ? 'Oy' : 'Votes'}
                </text>
              )}
            </>
          )}
          {showStat && (
            <text
              x={colStatX}
              y={tableBox.y + 22}
              textAnchor="end"
              fontSize={12}
              fontWeight={700}
              fill={palette.ink}
            >
              {primaryStatLabel}
            </text>
          )}
          {effectiveShowDelta && (
            <text
              x={colDeltaX}
              y={tableBox.y + 22}
              textAnchor="end"
              fontSize={12}
              fontWeight={700}
              fill={palette.ink}
            >
              ±
            </text>
          )}

          {displayRows.slice(0, maxVisibleRows).map((row, idx) => {
            const rowH = Math.min(44, (tableBox.h - 40) / Math.max(1, maxVisibleRows));
            const ry = tableBox.y + 36 + idx * rowH;
            const maxShare = Math.max(1, displayRows[0]?.share || 40);
            const barW = barWMax > 0 ? Math.max(2, (row.share / maxShare) * barWMax) : 0;

            const logoUri =
              config.showPartyLogos && row.logoUrl
                ? getColoredPartyLogoDataUri(row.logoUrl, row.color, row.logoPreserveColors)
                : null;

            if (data.mode === 'presidential') {
              const showInitialsBadge = config.showPartyLogos && !logoUri;
              const nameStartX = config.showPartyLogos ? tableBox.x + 43 : tableBox.x + 22;
              const nameMaxEndX = isPresCombinedTable
                ? colR1PctX - 58
                : barWMax > 0
                ? barStartX - 10
                : colPctX - 66;
              const maxNameChars = Math.max(16, Math.floor((nameMaxEndX - nameStartX) / 7.3));
              const showPresSub =
                rowH >= 38 &&
                row.backingPartyLabels !== undefined &&
                row.backingPartyLabels.length > 0;
              const initials = getCandidateInitials(row.shortName, row.fullName);

              const deltaVal = row.deltaShare;
              const deltaStr = formatSignedDelta(deltaVal, lang, 1);
              const statCellText = isPresCombinedTable
                ? isSpotlight
                  ? row.r2Votes !== undefined
                    ? formatInt(row.r2Votes, lang)
                    : formatInt(row.votes, lang)
                  : row.r2ProvincesWon !== undefined
                  ? `${row.primaryStat ?? 0} → ${row.r2ProvincesWon}`
                  : String(row.primaryStat ?? 0)
                : isSpotlight
                ? formatInt(row.votes, lang)
                : String(row.primaryStat ?? 0);

              return (
                <g key={`row-${row.id}`}>
                  {idx % 2 === 1 && (
                    <rect
                      x={tableBox.x + 1}
                      y={ry}
                      width={tableBox.w - 2}
                      height={rowH}
                      fill={palette.panelAlt}
                    />
                  )}
                  <rect x={tableBox.x + 8} y={ry + 6} width={5} height={rowH - 12} fill={row.color} />

                  {logoUri ? (
                    <image
                      href={logoUri}
                      x={tableBox.x + 18}
                      y={ry + (rowH - 18) / 2}
                      width={18}
                      height={18}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  ) : showInitialsBadge ? (
                    <g>
                      <rect
                        x={tableBox.x + 18}
                        y={ry + (rowH - 18) / 2}
                        width={18}
                        height={18}
                        rx={2}
                        fill={row.color}
                      />
                      <text
                        x={tableBox.x + 27}
                        y={ry + (rowH - 18) / 2 + 12.5}
                        textAnchor="middle"
                        fontSize={9}
                        fontWeight={800}
                        fill={getContrastTextColor(row.color)}
                      >
                        {initials}
                      </text>
                    </g>
                  ) : null}

                  <text
                    x={nameStartX}
                    y={showPresSub ? ry + 17.5 : ry + rowH * 0.62}
                    fontSize={showPresSub ? 13 : 13.5}
                    fontWeight={row.isWinner ? 800 : 700}
                    fill={palette.ink}
                  >
                    {truncateText(row.fullName, maxNameChars)}
                  </text>
                  {showPresSub && (
                    <text
                      x={nameStartX}
                      y={ry + 31.5}
                      fontSize={9.5}
                      fontWeight={600}
                      fill={palette.muted}
                    >
                      {truncateText(row.backingPartyLabels!.join(' · '), maxNameChars + 8)}
                    </text>
                  )}

                  {isPresCombinedTable ? (
                    <>
                      <text
                        x={colR1PctX}
                        y={ry + rowH * 0.62}
                        textAnchor="end"
                        fontSize={12.5}
                        fontWeight={700}
                        fill={row.r2Share !== undefined ? palette.ink : palette.muted}
                      >
                        {formatPct(row.share, lang, 2)}
                      </text>
                      <text
                        x={colR2PctX}
                        y={ry + rowH * 0.62}
                        textAnchor="end"
                        fontSize={13}
                        fontWeight={row.isWinner ? 800 : 700}
                        fill={row.r2Share !== undefined ? palette.ink : palette.muted}
                      >
                        {row.r2Share !== undefined ? formatPct(row.r2Share, lang, 2) : '—'}
                      </text>
                    </>
                  ) : (
                    <>
                      {barWMax > 0 && (
                        <g>
                          <rect
                            x={barStartX}
                            y={ry + rowH * 0.36}
                            width={barWMax}
                            height={8}
                            fill={palette.subtleBar}
                          />
                          <rect
                            x={barStartX}
                            y={ry + rowH * 0.36}
                            width={barW}
                            height={8}
                            fill={row.color}
                          />
                        </g>
                      )}
                      {showPct && (
                        <text
                          x={colPctX}
                          y={ry + rowH * 0.62}
                          textAnchor="end"
                          fontSize={13}
                          fontWeight={row.isWinner ? 800 : 700}
                          fill={palette.ink}
                        >
                          {formatPct(row.share, lang, pctDecimals)}
                        </text>
                      )}
                      {showVotes && (
                        <text
                          x={colVotesX}
                          y={ry + rowH * 0.62}
                          textAnchor="end"
                          fontSize={11.5}
                          fontWeight={600}
                          fill={palette.muted}
                        >
                          {formatCompactVotes(row.votes, lang)}
                        </text>
                      )}
                    </>
                  )}

                  {showStat && (
                    <text
                      x={colStatX}
                      y={ry + rowH * 0.62}
                      textAnchor="end"
                      fontSize={13}
                      fontWeight={800}
                      fill={
                        isPresCombinedTable && row.r2Share === undefined ? palette.muted : palette.ink
                      }
                    >
                      {statCellText}
                    </text>
                  )}

                  {effectiveShowDelta && (
                    <text
                      x={colDeltaX}
                      y={ry + rowH * 0.62}
                      textAnchor="end"
                      fontSize={12}
                      fontWeight={700}
                      fill={
                        deltaVal !== undefined && deltaVal > 0.0001
                          ? palette.pos
                          : deltaVal !== undefined && deltaVal < -0.0001
                          ? palette.neg
                          : palette.muted
                      }
                    >
                      {deltaStr}
                    </text>
                  )}
                </g>
              );
            }

            const statText =
              data.mode === 'local'
                ? isSpotlight
                  ? formatInt(row.votes, lang)
                  : `${row.primaryStat ?? 0} / ${row.secondaryStat ?? 0}`
                : String(row.primaryStat ?? 0);

            const deltaVal =
              data.mode === 'local'
                ? isSpotlight
                  ? undefined
                  : row.deltaPrimary
                : row.deltaPrimary ?? row.deltaShare;
            const deltaStr =
              deltaVal === undefined
                ? '—'
                : deltaVal > 0
                ? `+${Number.isInteger(deltaVal) ? deltaVal : deltaVal.toFixed(1)}`
                : Number.isInteger(deltaVal)
                ? String(deltaVal)
                : deltaVal.toFixed(1);

            const nameStartX = logoUri ? tableBox.x + 42 : tableBox.x + 22;

            return (
              <g key={`row-${row.id}`}>
                {idx % 2 === 1 && (
                  <rect
                    x={tableBox.x + 1}
                    y={ry}
                    width={tableBox.w - 2}
                    height={rowH}
                    fill={palette.panelAlt}
                  />
                )}
                <rect x={tableBox.x + 8} y={ry + 6} width={5} height={rowH - 12} fill={row.color} />

                {logoUri && (
                  <image
                    href={logoUri}
                    x={tableBox.x + 18}
                    y={ry + (rowH - 18) / 2}
                    width={18}
                    height={18}
                    preserveAspectRatio="xMidYMid meet"
                  />
                )}

                <text
                  x={nameStartX}
                  y={ry + rowH * 0.62}
                  fontSize={13.5}
                  fontWeight={row.isWinner ? 800 : 700}
                  fill={palette.ink}
                >
                  {truncateText(row.shortName, 16)}
                </text>

                {barWMax > 0 && (
                  <g>
                    <rect
                      x={barStartX}
                      y={ry + rowH * 0.36}
                      width={barWMax}
                      height={8}
                      fill={palette.subtleBar}
                    />
                    <rect
                      x={barStartX}
                      y={ry + rowH * 0.36}
                      width={barW}
                      height={8}
                      fill={row.color}
                    />
                  </g>
                )}

                {showPct && (
                  <text
                    x={colPctX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={13}
                    fontWeight={700}
                    fill={palette.ink}
                  >
                    {formatPct(row.share, lang, pctDecimals)}
                  </text>
                )}

                {showVotes && (
                  <text
                    x={colVotesX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={11.5}
                    fontWeight={600}
                    fill={palette.muted}
                  >
                    {formatCompactVotes(row.votes, lang)}
                  </text>
                )}

                {showStat && (
                  <text
                    x={colStatX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={13.5}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {statText}
                  </text>
                )}

                {effectiveShowDelta && (
                  <text
                    x={colDeltaX}
                    y={ry + rowH * 0.62}
                    textAnchor="end"
                    fontSize={12}
                    fontWeight={700}
                    fill={
                      deltaVal && deltaVal > 0
                        ? palette.pos
                        : deltaVal && deltaVal < 0
                        ? palette.neg
                        : palette.muted
                    }
                  >
                    {deltaStr}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}

    </>
  );
};
