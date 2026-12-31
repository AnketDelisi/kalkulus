import React from 'react';
import { getColoredPartyLogoDataUri } from '../../../data/partyLogoCache';
import { getContrastTextColor, getDynamicPartyBoxTheme } from '../../../utils/color';
import { formatPct } from '../../../utils/format';
import {
  CanvasRenderContext,
  truncateText,
  getCandidateInitials,
  formatCompactVotes,
} from './canvasUtils';

export const RightVisualSummaryBlock: React.FC<{ ctx: CanvasRenderContext }> = ({ ctx }) => {
  const {
    config,
    data,
    lang,
    isSpotlight,
    isTopCards,
    isDualSummary,
    isComparison,
    palette,
    displayRows,
    displayTotalSeats,
    visualBox,
    hemicycleDots,
    spotlightSeatCircleDots,
  } = ctx;

  return (
    <>
      {/* Right Visual Summary Block */}
      {!isTopCards && !isDualSummary && !isComparison && config.showVisualSummary && (
        <g>
          <rect
            x={visualBox.x}
            y={visualBox.y}
            width={visualBox.w}
            height={visualBox.h}
            fill={palette.panel}
            stroke={palette.border}
            strokeWidth={1.5}
          />

          {data.mode === 'parliamentary' && (
            isSpotlight ? (
              <>
                <text
                  x={visualBox.x + 14}
                  y={visualBox.y + 22}
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {lang === 'tr' ? 'MİLLETVEKİLLERİ' : 'MPs'}
                </text>
                <text
                  x={visualBox.x + visualBox.w - 14}
                  y={visualBox.y + 22}
                  textAnchor="end"
                  fontSize={12}
                  fontWeight={800}
                  fill={palette.ink}
                >
                  {`${displayTotalSeats} ${lang === 'tr' ? 'MV' : 'MPs'}`}
                </text>
                {spotlightSeatCircleDots.map((dot, idx) => (
                  <circle
                    key={`spc-${idx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                    stroke={palette.strongBorder}
                    strokeWidth={0.8}
                  />
                ))}
              </>
            ) : config.parliamentSummaryStyle === 'bar' ? (
              (() => {
                const seatRows = displayRows.filter((r) => (r.primaryStat || 0) > 0);
                const totalS = Math.max(1, displayTotalSeats || seatRows.reduce((s, r) => s + (r.primaryStat || 0), 0));
                const barX = visualBox.x + 18;
                const barW = visualBox.w - 36;
                const barH = 44;
                const barY = visualBox.y + Math.max(46, Math.round(visualBox.h * 0.34));
                const majTarget = data.majorityTarget || Math.floor(totalS / 2) + 1;
                const majX = barX + (majTarget / totalS) * barW;
                let segCursor = barX;

                return (
                  <g>
                    <text
                      x={visualBox.x + 18}
                      y={visualBox.y + 24}
                      fontSize={12}
                      fontWeight={700}
                      fill={palette.muted}
                    >
                      {data.parliamentLabel ||
                        (lang === 'tr' ? 'TBMM KOLTUK DAĞILIMI' : 'PARLIAMENT SEAT COMPOSITION')}
                    </text>
                    <text
                      x={visualBox.x + visualBox.w - 18}
                      y={visualBox.y + 24}
                      textAnchor="end"
                      fontSize={13}
                      fontWeight={800}
                      fill={palette.ink}
                    >
                      {`${totalS} ${lang === 'tr' ? 'MV' : 'MPs'}`}
                    </text>

                    <rect
                      x={barX}
                      y={barY}
                      width={barW}
                      height={barH}
                      fill={palette.subtleBar}
                      stroke={palette.border}
                      strokeWidth={1}
                    />
                    {seatRows.map((r) => {
                      const seats = r.primaryStat || 0;
                      const w = (seats / totalS) * barW;
                      const sx = segCursor;
                      segCursor += w;
                      return (
                        <g key={`pbar-${r.id}`}>
                          <rect x={sx} y={barY} width={w} height={barH} fill={r.color} />
                          {w > 34 && (
                            <text
                              x={sx + w / 2}
                              y={barY + barH / 2 + 5}
                              textAnchor="middle"
                              fontSize={13}
                              fontWeight={800}
                              fill={getContrastTextColor(r.color)}
                            >
                              {seats}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    <line
                      x1={majX}
                      y1={barY - 9}
                      x2={majX}
                      y2={barY + barH + 9}
                      stroke={palette.strongBorder}
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                    <text
                      x={majX}
                      y={barY - 12}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={800}
                      fill={palette.ink}
                    >
                      {`${majTarget}`}
                    </text>

                    {/* Compact legend chips */}
                    {(() => {
                      const cols = Math.min(3, Math.max(2, Math.floor(barW / 160)));
                      const cellW = barW / cols;
                      const legendTop = barY + barH + 28;
                      return seatRows.slice(0, 9).map((r, idx) => {
                        const lx = barX + (idx % cols) * cellW;
                        const ly = legendTop + Math.floor(idx / cols) * 24;
                        if (ly > visualBox.y + visualBox.h - 10) return null;
                        return (
                          <g key={`pbar-leg-${r.id}`}>
                            <rect x={lx} y={ly - 9} width={10} height={10} fill={r.color} />
                            <text
                              x={lx + 15}
                              y={ly}
                              fontSize={11.5}
                              fontWeight={700}
                              fill={palette.ink}
                            >
                              {`${truncateText(r.shortName, 11)} · ${r.primaryStat}`}
                            </text>
                          </g>
                        );
                      });
                    })()}
                  </g>
                );
              })()
            ) : (
              <>
                <text
                  x={visualBox.x + 14}
                  y={visualBox.y + 22}
                  fontSize={12}
                  fontWeight={700}
                  fill={palette.muted}
                >
                  {data.parliamentLabel ||
                    (lang === 'tr' ? 'TBMM KOLTUK DAĞILIMI' : 'PARLIAMENT SEAT COMPOSITION')}
                </text>
                {hemicycleDots.map((dot, idx) => (
                  <circle
                    key={`hd-${idx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                  />
                ))}
                <text
                  x={visualBox.x + visualBox.w / 2}
                  y={visualBox.y + visualBox.h - 24}
                  textAnchor="middle"
                  fontSize={34}
                  fontWeight={800}
                  fill={palette.ink}
                >
                  {displayTotalSeats}
                </text>
              </>
            )
          )}

          {data.mode === 'presidential' &&
            (() => {
              const sortedSpot = isSpotlight
                ? [...displayRows].sort(
                    (a, b) => (b.r2Share ?? b.share) - (a.r2Share ?? a.share)
                  )
                : displayRows;
              const spotLead = sortedSpot[0];
              const spotSecond = sortedSpot[1];

              const heroColor = isSpotlight
                ? spotLead?.color || '#090A0F'
                : data.presSummary?.winnerColor || spotLead?.color || '#090A0F';
              const heroFullName = isSpotlight
                ? spotLead?.fullName || ''
                : data.presSummary?.winnerFullName || spotLead?.fullName || '';
              const heroShortName = isSpotlight
                ? spotLead?.shortName || ''
                : data.presSummary?.winnerShortName || spotLead?.shortName || '';
              const heroLogoUrl = isSpotlight
                ? spotLead?.logoUrl
                : data.presSummary?.winnerLogoUrl ?? spotLead?.logoUrl;
              const heroLogoPreserve = isSpotlight
                ? spotLead?.logoPreserveColors
                : data.presSummary?.winnerLogoPreserveColors ?? spotLead?.logoPreserveColors;
              const heroShare = isSpotlight
                ? spotLead
                  ? spotLead.r2Share ?? spotLead.share
                  : 0
                : data.presSummary?.winnerShare ?? spotLead?.share ?? 0;
              const heroMarginPct = isSpotlight
                ? Math.max(
                    0,
                    heroShare - (spotSecond ? spotSecond.r2Share ?? spotSecond.share : 0)
                  )
                : data.presSummary?.marginPct ?? 0;
              const heroMarginVotes = isSpotlight
                ? Math.max(
                    0,
                    (spotLead ? spotLead.r2Votes ?? spotLead.votes : 0) -
                      (spotSecond ? spotSecond.r2Votes ?? spotSecond.votes : 0)
                  )
                : data.presSummary?.marginVotes ?? 0;

              const heroTheme = getDynamicPartyBoxTheme(heroShortName || 'winner', heroColor);
              const heroLogoUri =
                config.showPartyLogos && heroLogoUrl
                  ? getColoredPartyLogoDataUri(heroLogoUrl, heroTheme.fg, heroLogoPreserve)
                  : null;
              const heroInitials = getCandidateInitials(heroShortName, heroFullName);

              const heroX = visualBox.x + 14;
              const heroY = visualBox.y + 28;
              const heroW = visualBox.w - 28;
              const heroH = Math.min(72, Math.max(54, Math.round(visualBox.h * 0.25)));
              const embSize = Math.min(44, heroH - 14);
              const embX = heroX + 12;
              const embY = heroY + (heroH - embSize) / 2;

              const barsTop = heroY + heroH + 12;
              const barX = visualBox.x + 14;
              const barW = visualBox.w - 28;

              const renderStackedPresBar = (
                rowsList: typeof displayRows,
                by: number,
                bh: number,
                keyPrefix: string
              ) => {
                let cx = barX;
                return (
                  <g key={keyPrefix}>
                    <rect
                      x={barX}
                      y={by}
                      width={barW}
                      height={bh}
                      fill={palette.subtleBar}
                      stroke={palette.border}
                      strokeWidth={0.75}
                    />
                    {rowsList.map((r) => {
                      const w = (Math.max(0, r.share) / 100) * barW;
                      const segX = cx;
                      cx += w;
                      if (w <= 0.3) return null;
                      return (
                        <g key={`${keyPrefix}-${r.id}`}>
                          <rect x={segX} y={by} width={w} height={bh} fill={r.color} />
                          {w > 78 ? (
                            <text
                              x={segX + w / 2}
                              y={by + bh / 2 + 4}
                              textAnchor="middle"
                              fontSize={bh >= 34 ? 12 : 10.5}
                              fontWeight={800}
                              fill={getContrastTextColor(r.color)}
                            >
                              {`${truncateText(r.shortName, 10)} ${formatPct(r.share, lang, 1)}`}
                            </text>
                          ) : w > 44 ? (
                            <text
                              x={segX + w / 2}
                              y={by + bh / 2 + 4}
                              textAnchor="middle"
                              fontSize={10.5}
                              fontWeight={800}
                              fill={getContrastTextColor(r.color)}
                            >
                              {formatPct(r.share, lang, 1)}
                            </text>
                          ) : null}
                        </g>
                      );
                    })}
                  </g>
                );
              };

              const isCombinedDualBars =
                !isSpotlight &&
                data.presRoundMode === 'combined' &&
                Boolean(data.presSummary?.r2Rows);

              return (
                <g>
                  <text
                    x={visualBox.x + 14}
                    y={visualBox.y + 20}
                    fontSize={11}
                    fontWeight={700}
                    letterSpacing={0.4}
                    fill={palette.muted}
                  >
                    {isSpotlight && data.spotlightProvinceName
                      ? `${data.spotlightProvinceName.toUpperCase()} · ${
                          lang === 'tr' ? 'İL ÖZETİ & %50+1 BARI' : 'PROVINCE SUMMARY & 50%+1 BAR'
                        }`
                      : data.isReferendum
                      ? lang === 'tr'
                        ? 'REFERANDUM SONUCU (%50+1 EŞİĞİ)'
                        : 'REFERENDUM OUTCOME (50%+1)'
                      : isCombinedDualBars
                      ? lang === 'tr'
                        ? '1. VE 2. TUR ÖZETİ (%50+1 EŞİĞİ)'
                        : 'R1 & R2 SUMMARY (50%+1 THRESHOLD)'
                      : lang === 'tr'
                      ? 'KAZANAN & OY ORANI BARI (%50+1 SINIRI)'
                      : 'OUTCOME & CANDIDATE VOTE BAR (50%+1)'}
                  </text>

                  {/* Outcome Hero Banner */}
                  <rect
                    x={heroX}
                    y={heroY}
                    width={heroW}
                    height={heroH}
                    fill={palette.panelAlt}
                    stroke={palette.border}
                    strokeWidth={1}
                  />
                  <rect x={heroX} y={heroY} width={5} height={heroH} fill={heroColor} />
                  <rect
                    x={embX}
                    y={embY}
                    width={embSize}
                    height={embSize}
                    fill={heroTheme.bg}
                    stroke={heroTheme.border}
                    strokeWidth={1}
                  />
                  {heroLogoUri ? (
                    <image
                      href={heroLogoUri}
                      x={embX + 4}
                      y={embY + 4}
                      width={embSize - 8}
                      height={embSize - 8}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  ) : (
                    <text
                      x={embX + embSize / 2}
                      y={embY + embSize * 0.64}
                      textAnchor="middle"
                      fontSize={16}
                      fontWeight={800}
                      fill={heroTheme.fg}
                    >
                      {heroInitials}
                    </text>
                  )}

                  <text
                    x={embX + embSize + 12}
                    y={heroY + Math.round(heroH * 0.44)}
                    fontSize={heroW < 580 ? 16 : 18.5}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {truncateText(heroFullName, Math.max(20, Math.floor((heroW - 180) / 8.5)))}
                  </text>
                  <text
                    x={embX + embSize + 12}
                    y={heroY + Math.round(heroH * 0.76)}
                    fontSize={11.5}
                    fontWeight={600}
                    fill={palette.muted}
                  >
                    {`+${formatPct(heroMarginPct, lang, 2).replace('%', '')} ${
                      lang === 'tr' ? 'puan' : 'pts'
                    } (+${formatCompactVotes(heroMarginVotes, lang)} ${
                      lang === 'tr' ? 'oy' : 'votes'
                    })`}
                  </text>
                  <text
                    x={heroX + heroW - 12}
                    y={heroY + Math.round(heroH * 0.62)}
                    textAnchor="end"
                    fontSize={heroW < 560 ? 22 : 25}
                    fontWeight={800}
                    fill={palette.ink}
                  >
                    {formatPct(heroShare, lang, 2)}
                  </text>

                  {/* 50%+1 Bar(s) */}
                  {isCombinedDualBars && data.presSummary ? (
                    (() => {
                      const availBarsH = Math.max(88, visualBox.y + visualBox.h - 24 - barsTop);
                      const barEachH = Math.max(22, Math.min(44, Math.floor((availBarsH - 40) / 2)));
                      const y1Label = barsTop + 11;
                      const y1Bar = barsTop + 16;
                      const y2Label = y1Bar + barEachH + 18;
                      const y2Bar = y2Label + 5;
                      return (
                        <g>
                          <text
                            x={barX}
                            y={y1Label}
                            fontSize={10.5}
                            fontWeight={700}
                            fill={palette.muted}
                          >
                            {lang === 'tr'
                              ? `1. TUR · Katılım ${formatPct(data.presSummary.r1Turnout, lang, 1)}`
                              : `ROUND 1 · Turnout ${formatPct(data.presSummary.r1Turnout, lang, 1)}`}
                          </text>
                          {renderStackedPresBar(data.presSummary.r1Rows, y1Bar, barEachH, 'r1bar')}

                          <text
                            x={barX}
                            y={y2Label}
                            fontSize={10.5}
                            fontWeight={800}
                            fill={palette.ink}
                          >
                            {lang === 'tr'
                              ? `2. TUR · Katılım ${formatPct(
                                  data.presSummary.r2Turnout ?? data.turnoutPct,
                                  lang,
                                  1
                                )}`
                              : `ROUND 2 · Turnout ${formatPct(
                                  data.presSummary.r2Turnout ?? data.turnoutPct,
                                  lang,
                                  1
                                )}`}
                          </text>
                          {renderStackedPresBar(
                            data.presSummary.r2Rows || displayRows,
                            y2Bar,
                            barEachH,
                            'r2bar'
                          )}

                          <line
                            x1={barX + barW / 2}
                            y1={y1Bar - 4}
                            x2={barX + barW / 2}
                            y2={y2Bar + barEachH + 6}
                            stroke={palette.strongBorder}
                            strokeWidth={2}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={barX + barW / 2}
                            y={y2Bar + barEachH + 18}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={800}
                            fill={palette.muted}
                          >
                            {lang === 'tr' ? '%50+1' : '50%+1'}
                          </text>
                        </g>
                      );
                    })()
                  ) : (
                    (() => {
                      const barY = barsTop + 14;
                      const barH = Math.max(
                        28,
                        Math.min(68, visualBox.y + visualBox.h - 32 - barY)
                      );
                      const singleBarRows =
                        isSpotlight &&
                        data.presRoundMode === 'combined' &&
                        displayRows.some((r) => r.r2Share !== undefined)
                          ? displayRows
                              .filter((r) => r.r2Share !== undefined)
                              .map((r) => ({ ...r, share: r.r2Share! }))
                          : displayRows;
                      return (
                        <g>
                          {renderStackedPresBar(singleBarRows, barY, barH, 'pbar')}
                          <line
                            x1={barX + barW / 2}
                            y1={barY - 6}
                            x2={barX + barW / 2}
                            y2={barY + barH + 8}
                            stroke={palette.strongBorder}
                            strokeWidth={2}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={barX + barW / 2}
                            y={barY + barH + 20}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={700}
                            fill={palette.muted}
                          >
                            {lang === 'tr' ? '50,0% (+1)' : '50.0% (+1)'}
                          </text>
                        </g>
                      );
                    })()
                  )}
                </g>
              );
            })()}

          {data.mode === 'local' && (
            <g>
              <text
                x={visualBox.x + 14}
                y={visualBox.y + 24}
                fontSize={12}
                fontWeight={700}
                fill={palette.muted}
              >
                {isSpotlight && data.spotlightProvinceName
                  ? `${data.spotlightProvinceName.toUpperCase()} OY DAĞILIMI`
                  : lang === 'tr'
                  ? '81 İL & 973 İLÇE BELEDİYE DAĞILIMI'
                  : '81 PROVINCES & 973 DISTRICTS'}
              </text>
              {isSpotlight ? (
                (() => {
                  const barX = visualBox.x + 16;
                  const barW = visualBox.w - 32;
                  const barY = visualBox.y + 44;
                  const barH = Math.max(36, visualBox.h - 76);
                  let cx = barX;
                  return displayRows.map((r) => {
                    const w = (r.share / 100) * barW;
                    const segX = cx;
                    cx += w;
                    return (
                      <g key={`splb-${r.id}`}>
                        <rect x={segX} y={barY} width={w} height={barH} fill={r.color} />
                        {w > 54 && (
                          <text
                            x={segX + w / 2}
                            y={barY + barH / 2 + 5}
                            textAnchor="middle"
                            fontSize={12}
                            fontWeight={800}
                            fill={getContrastTextColor(r.color)}
                          >
                            {`${r.shortName} ${formatPct(r.share, lang, 1)}`}
                          </text>
                        )}
                      </g>
                    );
                  });
                })()
              ) : (
                (() => {
                  const barX = visualBox.x + 16;
                  const barW = visualBox.w - 32;
                  const yProv = visualBox.y + 42;
                  const yIlce = visualBox.y + 88;
                  const totalIlces = Math.max(
                    1,
                    data.rows.reduce((s, r) => s + (r.secondaryStat || 0), 0)
                  );
                  let cxP = barX;
                  let cxI = barX;
                  return (
                    <>
                      <text x={barX} y={yProv - 4} fontSize={11} fontWeight={700} fill={palette.ink}>
                        {lang === 'tr' ? '81 İl (Büyükşehir + İl Merkezi)' : '81 Provinces'}
                      </text>
                      {data.rows.map((r) => {
                        const wP = ((r.primaryStat || 0) / 81) * barW;
                        const x = cxP;
                        cxP += wP;
                        return wP > 0 ? (
                          <g key={`lp-${r.id}`}>
                            <rect x={x} y={yProv + 2} width={wP} height={24} fill={r.color} />
                            {wP > 36 && (
                              <text
                                x={x + wP / 2}
                                y={yProv + 18}
                                textAnchor="middle"
                                fontSize={11}
                                fontWeight={800}
                                fill={getContrastTextColor(r.color)}
                              >
                                {r.primaryStat}
                              </text>
                            )}
                          </g>
                        ) : null;
                      })}

                      <text x={barX} y={yIlce - 4} fontSize={11} fontWeight={700} fill={palette.ink}>
                        {lang === 'tr' ? '973 İlçe Belediyesi' : '973 District Municipalities'}
                      </text>
                      {data.rows.map((r) => {
                        const wI = ((r.secondaryStat || 0) / totalIlces) * barW;
                        const x = cxI;
                        cxI += wI;
                        return wI > 0 ? (
                          <g key={`li-${r.id}`}>
                            <rect x={x} y={yIlce + 2} width={wI} height={24} fill={r.color} />
                            {wI > 40 && (
                              <text
                                x={x + wI / 2}
                                y={yIlce + 18}
                                textAnchor="middle"
                                fontSize={11}
                                fontWeight={800}
                                fill={getContrastTextColor(r.color)}
                              >
                                {r.secondaryStat}
                              </text>
                            )}
                          </g>
                        ) : null;
                      })}
                    </>
                  );
                })()
              )}
            </g>
          )}
        </g>
      )}

    </>
  );
};
