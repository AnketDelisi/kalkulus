import React from 'react';
import { getColoredPartyLogoDataUri } from '../../../data/partyLogoCache';
import { getDynamicPartyBoxTheme } from '../../../utils/color';
import { formatPct } from '../../../utils/format';
import {
  CanvasRenderContext,
  truncateText,
  getCandidateInitials,
  formatCompactVotes,
} from './canvasUtils';

export const TopCardsBand: React.FC<{ ctx: CanvasRenderContext }> = ({ ctx }) => {
  const {
    config,
    data,
    lang,
    isVertical,
    isTopCards,
    pctDecimals,
    palette,
    displayRows,
    displayTurnout,
    presTopCards,
    topCardsBox,
  } = ctx;

  return (
    <>
      {/* Top Candidate Boxes Band (Minimal Presidential Üst Kartlar Mode) */}
      {isTopCards &&
        data.mode === 'presidential' &&
        (() => {
          const n = Math.max(1, presTopCards.length);
          const turnoutW = isVertical ? 110 : 128;
          const turnoutGap = 20;
          const gap = n > 5 ? 14 : 18;
          const availW = topCardsBox.w - turnoutW - turnoutGap - 20;
          const cardW = Math.min(164, Math.max(116, Math.floor((availW - gap * (n - 1)) / n)));
          const boxH = isVertical ? 110 : 114;
          const totalBoxesW = n * cardW + (n - 1) * gap;
          const startX =
            topCardsBox.x + Math.max(turnoutW + turnoutGap, (topCardsBox.w - totalBoxesW) / 2);
          const boxY = topCardsBox.y + 6;
          const pctY = boxY + boxH + 38;
          const subY = pctY + 22;

          return (
            <g>
              {/* Turnout Block — baseline-aligned with Candidate Vote % */}
              <g>
                <text
                  x={startX - turnoutGap}
                  y={boxY + boxH - 10}
                  textAnchor="end"
                  fill={palette.muted}
                  fontSize={17}
                  fontWeight={700}
                >
                  {lang === 'tr' ? 'Katılım' : 'Turnout'}
                </text>
                <text
                  x={startX - turnoutGap}
                  y={pctY}
                  textAnchor="end"
                  fill={palette.ink}
                  fontSize={cardW < 155 ? 24 : 28}
                  fontWeight={800}
                  letterSpacing={-0.4}
                >
                  {formatPct(displayTurnout, lang, 2)}
                </text>
                {data.presRoundMode === 'combined' && data.presSummary && (
                  <text
                    x={startX - turnoutGap}
                    y={subY}
                    textAnchor="end"
                    fill={palette.muted}
                    fontSize={13}
                    fontWeight={700}
                  >
                    {`${lang === 'tr' ? '1T' : 'R1'}: ${formatPct(data.presSummary.r1Turnout, lang, 2)}`}
                  </text>
                )}
              </g>

              {/* Colored Candidate Tiles */}
              {presTopCards.map((row, idx) => {
                const x = startX + idx * (cardW + gap);
                const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
                const logoUri =
                  config.showPartyLogos && row.logoUrl
                    ? getColoredPartyLogoDataUri(row.logoUrl, boxTheme.fg, row.logoPreserveColors)
                    : null;
                const initials = getCandidateInitials(row.shortName, row.fullName);
                const isCombinedCard =
                  data.presRoundMode === 'combined' && row.r2Share !== undefined;
                const displayPct = isCombinedCard ? row.r2Share! : row.share;
                const surname = truncateText(row.shortName, 14);
                const surnameFontSize =
                  surname.length >= 12
                    ? cardW < 155
                      ? 12.5
                      : 13.5
                    : surname.length >= 9
                    ? cardW < 155
                      ? 14
                      : 15.5
                    : 17;

                return (
                  <g key={`pres-tile-${row.id}`}>
                    <rect
                      x={x}
                      y={boxY}
                      width={cardW}
                      height={boxH}
                      rx={0}
                      fill={boxTheme.bg}
                      stroke={boxTheme.border}
                      strokeWidth={1.5}
                    />
                    {logoUri ? (
                      <image
                        href={logoUri}
                        x={x + (cardW - 68) / 2}
                        y={boxY + 10}
                        width={68}
                        height={68}
                        preserveAspectRatio="xMidYMid meet"
                      />
                    ) : (
                      <text
                        x={x + cardW / 2}
                        y={boxY + 56}
                        textAnchor="middle"
                        fontSize={34}
                        fontWeight={800}
                        fill={boxTheme.fg}
                      >
                        {initials}
                      </text>
                    )}

                    <text
                      x={x + cardW / 2}
                      y={boxY + boxH - 12}
                      textAnchor="middle"
                      fill={boxTheme.fg}
                      fontSize={surnameFontSize}
                      fontWeight={800}
                      letterSpacing={0.2}
                    >
                      {surname}
                    </text>

                    <text
                      x={x + cardW / 2}
                      y={pctY}
                      textAnchor="middle"
                      fill={palette.ink}
                      fontSize={cardW < 155 ? 26 : 30}
                      fontWeight={800}
                      letterSpacing={-0.6}
                    >
                      {formatPct(displayPct, lang, pctDecimals)}
                    </text>

                    {isCombinedCard && (
                      <text
                        x={x + cardW / 2}
                        y={subY}
                        textAnchor="middle"
                        fill={palette.muted}
                        fontSize={13}
                        fontWeight={700}
                      >
                        {`${lang === 'tr' ? '1T' : 'R1'}: ${formatPct(row.share, lang, pctDecimals)}`}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })()}

      {/* Top Party Boxes Band (Parliamentary / Local Üst Kartlar Mode) */}
      {isTopCards &&
        data.mode !== 'presidential' &&
        (() => {
        const cardRows = displayRows
          .filter((r) => r.id !== 'OTHER' && (r.share >= config.minVoteCutoffPct || (r.primaryStat ?? 0) > 0))
          .sort((a, b) => b.share - a.share)
          .slice(0, config.maxRows && config.maxRows > 0 ? config.maxRows : 12);

        const showAllianceHeaders = data.mode === 'parliamentary';

        let orderedRows = cardRows;
        if (showAllianceHeaders) {
          const allianceOrder: string[] = [];
          const byAlliance: Record<string, typeof cardRows> = {};
          for (const r of cardRows) {
            const key = r.allianceId || `__INDEP__${r.id}`;
            if (!byAlliance[key]) {
              byAlliance[key] = [];
              allianceOrder.push(key);
            }
            byAlliance[key].push(r);
          }
          // Order groups by total vote share descending (independent parties ordered individually by share)
          allianceOrder.sort((a, b) => {
            const aShare = byAlliance[a].reduce((s, r) => s + r.share, 0);
            const bShare = byAlliance[b].reduce((s, r) => s + r.share, 0);
            return bShare - aShare;
          });
          orderedRows = allianceOrder.flatMap((k) =>
            [...byAlliance[k]].sort((a, b) => b.share - a.share)
          );
        }

        const turnoutW = isVertical ? 104 : 120;
        const turnoutGap = 16;
        const gap = orderedRows.length > 8 ? 9 : 13;
        const availW = topCardsBox.w - turnoutW - turnoutGap - 16;
        const n = Math.max(1, orderedRows.length);
        const cardW = Math.min(86, Math.max(58, Math.floor((availW - gap * (n - 1)) / n)));
        const boxH = Math.round(cardW * 1.28);
        const totalBoxesW = n * cardW + (n - 1) * gap;
        const startX = topCardsBox.x + Math.max(turnoutW + turnoutGap, (topCardsBox.w - totalBoxesW) / 2);
        const headerOffset = showAllianceHeaders ? 24 : 2;
        const boxY = topCardsBox.y + 4 + headerOffset;
        const statY = boxY + boxH + 34;
        const pctY = boxY + boxH + 58;

        const allianceSpans: { label: string; startIdx: number; endIdx: number }[] = [];
        if (showAllianceHeaders) {
          let curKey: string | null = null;
          let curLabel = '';
          let sIdx = 0;
          orderedRows.forEach((r, idx) => {
            const key = r.allianceId || null;
            const lbl = r.allianceName ? r.allianceName.toUpperCase() : '';
            if (key !== curKey) {
              if (curKey !== null) {
                allianceSpans.push({ label: curLabel, startIdx: sIdx, endIdx: idx - 1 });
              }
              curKey = key;
              curLabel = lbl;
              sIdx = idx;
            }
          });
          if (curKey !== null) {
            allianceSpans.push({ label: curLabel, startIdx: sIdx, endIdx: orderedRows.length - 1 });
          }
        }

        return (
          <g>
            {/* Turnout Block — baseline-aligned with Seat Count & Vote % right next to first party */}
            <g>
              <text
                x={startX - turnoutGap}
                y={statY}
                textAnchor="end"
                fill={palette.ink}
                fontSize={cardW < 72 ? 20 : 25}
                fontWeight={800}
                letterSpacing={-0.3}
              >
                {lang === 'tr' ? 'Katılım' : 'Turnout'}
              </text>
              <text
                x={startX - turnoutGap}
                y={pctY}
                textAnchor="end"
                fill={palette.ink}
                fontSize={cardW < 72 ? 14 : 17}
                fontWeight={700}
              >
                {formatPct(displayTurnout, lang, 2)}
              </text>
            </g>

            {/* Alliance Header Lines */}
            {allianceSpans.map((sp, sIdx) => {
              const x1 = startX + sp.startIdx * (cardW + gap);
              const x2 = startX + sp.endIdx * (cardW + gap) + cardW;
              const midX = (x1 + x2) / 2;
              return (
                <g key={`${sp.label}-${sIdx}`}>
                  <text
                    x={midX}
                    y={topCardsBox.y + 14}
                    textAnchor="middle"
                    fill={palette.ink}
                    fontSize={11}
                    fontWeight={700}
                    letterSpacing={0.5}
                  >
                    {truncateText(sp.label, Math.max(10, Math.floor((x2 - x1) / 6.5)))}
                  </text>
                  <line
                    x1={x1}
                    y1={topCardsBox.y + 21}
                    x2={x2}
                    y2={topCardsBox.y + 21}
                    stroke={palette.border}
                    strokeWidth={1.5}
                  />
                </g>
              );
            })}

            {/* Square Dynamic Party Tiles */}
            {orderedRows.map((row, idx) => {
              const x = startX + idx * (cardW + gap);
              const boxTheme = getDynamicPartyBoxTheme(row.id, row.color);
              const logoUri = config.showPartyLogos
                ? getColoredPartyLogoDataUri(row.logoUrl, boxTheme.fg, row.logoPreserveColors)
                : null;
              const logoSize = Math.round(cardW * 0.8);
              const hasPrimaryStat = row.primaryStat !== undefined;
              const statVal = hasPrimaryStat
                ? String(row.primaryStat)
                : formatPct(row.share, lang, pctDecimals);
              const subStatVal = hasPrimaryStat
                ? formatPct(row.share, lang, pctDecimals)
                : formatCompactVotes(row.votes, lang);

              return (
                <g key={row.id}>
                  <rect
                    x={x}
                    y={boxY}
                    width={cardW}
                    height={boxH}
                    rx={0}
                    fill={boxTheme.bg}
                    stroke={boxTheme.border}
                    strokeWidth={1.5}
                  />
                  {logoUri ? (
                    <image
                      href={logoUri}
                      x={x + (cardW - logoSize) / 2}
                      y={boxY + Math.round(boxH * 0.05)}
                      width={logoSize}
                      height={logoSize}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  ) : (
                    <circle
                      cx={x + cardW / 2}
                      cy={boxY + Math.round(boxH * 0.36)}
                      r={logoSize * 0.36}
                      fill={boxTheme.fg}
                      opacity={0.92}
                    />
                  )}
                  <text
                    x={x + cardW / 2}
                    y={boxY + boxH - 9}
                    textAnchor="middle"
                    fill={boxTheme.fg}
                    fontSize={cardW < 78 ? 16 : 21}
                    fontWeight={800}
                    letterSpacing={0.2}
                  >
                    {truncateText(row.shortName, 8)}
                  </text>

                  {/* Big Bold Primary Stat (Seats / Provinces Won) */}
                  <text
                    x={x + cardW / 2}
                    y={statY}
                    textAnchor="middle"
                    fill={palette.ink}
                    fontSize={cardW < 78 ? 24 : 31}
                    fontWeight={800}
                    letterSpacing={-0.5}
                  >
                    {statVal}
                  </text>

                  {/* Bold Vote Share % (or Vote Count when primary stat is omitted) */}
                  <text
                    x={x + cardW / 2}
                    y={pctY}
                    textAnchor="middle"
                    fill={palette.ink}
                    fontSize={cardW < 78 ? 13 : 16}
                    fontWeight={700}
                  >
                    {subStatVal}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })()}

    </>
  );
};
