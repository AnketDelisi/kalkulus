import {
  OFFICIAL_2023_NATIONAL_SEATS,
  OFFICIAL_2023_PROVINCE_SEATS,
} from '../../data/official2023Seats';
import { resolveCandidateLogo } from '../../data/presidentialDefaults';
import type { CustomSelection } from '../../store/storeTypes';
import {
  computeLocalSelectionSummary,
  computeParliamentarySelectionSummary,
  computePresidentialSelectionSummary,
  hasCustomSelection,
} from '../../utils/customSelection';
import {
  AllianceConfig,
  ComputedElectionProjection,
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  ElectionMode,
  Language,
  LocalDefectionConfig,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRoundView,
} from '../../types/election';
import { formatInt } from '../../utils/format';
import {
  InfographicConfig,
  InfographicDataModel,
  InfographicPresRoundMode,
  InfographicPresSummary,
  InfographicRow,
} from './infographicTypes';

function blendHex(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c * alpha + 255 * (1 - alpha));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

export function buildDefaultInfographicTexts(
  mode: ElectionMode,
  presRound: PresidentialRoundView | InfographicPresRoundMode,
  localRef: 'current' | '2024',
  lang: Language,
  districtCount = 87
): { title: string; subtitle: string; footerNote: string } {
  if (mode === 'presidential') {
    return {
      title:
        lang === 'tr'
          ? presRound === 'combined'
            ? 'Cumhurbaşkanlığı Seçimi · 1. ve 2. Tur Projeksiyonu'
            : presRound === 'round2'
            ? 'Cumhurbaşkanlığı Seçimi · 2. Tur Projeksiyonu'
            : 'Cumhurbaşkanlığı Seçimi · 1. Tur Projeksiyonu'
          : presRound === 'combined'
          ? 'Turkish Presidential Election · Round 1 & Round 2'
          : presRound === 'round2'
          ? 'Turkish Presidential Election · Round 2 Projection'
          : 'Turkish Presidential Election · Round 1 Projection',
      subtitle:
        lang === 'tr'
          ? '81 İl · 973 İlçe + Yurt Dışı Oyları'
          : '81 Provinces · 973 Districts + Abroad Model',
      footerNote: '',
    };
  }
  if (mode === 'local') {
    return {
      title:
        lang === 'tr'
          ? 'Yerel Seçim Projeksiyonu'
          : 'Local Elections Projection',
      subtitle:
        lang === 'tr'
          ? `30 Büyükşehir · 51 İl · 973 İlçe (${localRef === 'current' ? 'Mevcut bazı' : '2024 bazı'})`
          : `30 Metropolitan · 51 Provincial · 973 Districts`,
      footerNote: '',
    };
  }
  return {
    title:
      lang === 'tr'
        ? 'Genel Seçim Projeksiyonu'
        : 'Parliamentary Election Projection',
    subtitle:
      lang === 'tr'
        ? `${districtCount} Seçim Çevresi · D'Hondt Sistemi`
        : `${districtCount} Electoral Districts · D'Hondt Method`,
    footerNote: '',
  };
}

export interface BuildInfographicInput {
  config: InfographicConfig;
  lang: Language;
  electionMode: ElectionMode;
  parties: PartyConfig[];
  alliances: AllianceConfig[];
  projection: ComputedElectionProjection;
  baselineProjection: ComputedElectionProjection;
  presCandidates: PresidentialCandidateConfig[];
  presRoundView: PresidentialRoundView;
  presidentialProjection: ComputedPresidentialProjection;
  presBaselineProjection?: ComputedPresidentialProjection | null;
  presComparisonLabel?: string;
  localProjection: ComputedLocalProjection;
  localDefections: LocalDefectionConfig;
  activeArchiveId?: string | null;
  customSelection?: CustomSelection;
}

export function buildInfographicDataModel(input: BuildInfographicInput): InfographicDataModel {
  const base = buildInfographicDataModelInner(input);
  const { config, customSelection, electionMode, lang, parties, presCandidates } = input;
  if (config.selectionScope !== 'custom' || !hasCustomSelection(customSelection)) {
    return base;
  }
  const sel = customSelection!;

  if (electionMode === 'presidential') {
    const sum = computePresidentialSelectionSummary({
      selection: sel,
      presidentialProjection: input.presidentialProjection,
      presBaselineProjection: input.presBaselineProjection,
      candidates: presCandidates,
      parlIlceResults: input.projection.ilceResults,
      parlDistrictResults: input.projection.districtResults,
      lang,
    });
    const partyById = Object.fromEntries(parties.map((p) => [p.id, p]));
    const mode = base.presRoundMode ?? 'round1';
    const isR2 = mode === 'round2';
    const activeStats = isR2 ? sum.round2 : sum.round1;
    const activeCandIds =
      mode === 'combined'
        ? presCandidates.filter((c) => !c.isOther).map((c) => c.id)
        : isR2 && input.presidentialProjection.topTwoCandidateIds.length >= 2
        ? input.presidentialProjection.topTwoCandidateIds
        : presCandidates.filter((c) => !c.isOther).map((c) => c.id);

    const buildCandRows = (
      stats: typeof sum.round1,
      ids: string[]
    ): InfographicRow[] => {
      const rows: InfographicRow[] = [];
      for (const cid of ids) {
        const c = presCandidates.find((x) => x.id === cid);
        if (!c) continue;
        const resolved = resolveCandidateLogo(c, partyById);
        const share = stats.candidateShares[cid] || 0;
        const baseShare = stats.baseCandidateShares[cid] || 0;
        const hasBase = Boolean(input.presBaselineProjection && input.presBaselineProjection !== input.presidentialProjection);
        rows.push({
          id: cid,
          shortName: c.shortName,
          fullName: c.name,
          color: c.color,
          logoUrl: resolved.logoUrl,
          logoPreserveColors: resolved.logoPreserveColors,
          votes: stats.candidateVotes[cid] || 0,
          share,
          primaryStat: stats.provincesWon[cid] || 0,
          secondaryStat: stats.ilcelerWon[cid] || 0,
          r2Votes: sum.round2.candidateVotes[cid] || 0,
          r2Share: sum.round2.candidateShares[cid] || 0,
          r2ProvincesWon: sum.round2.provincesWon[cid] || 0,
          r2IlcelerWon: sum.round2.ilcelerWon[cid] || 0,
          deltaShare: hasBase ? share - baseShare : undefined,
          isWinner: cid === stats.winnerId,
        });
      }
      rows.sort((a, b) => b.share - a.share);
      return rows;
    };

    const r1Rows = buildCandRows(sum.round1, presCandidates.filter((c) => !c.isOther).map((c) => c.id));
    const r2Rows =
      input.presidentialProjection.decidedInRound === 2
        ? buildCandRows(sum.round2, input.presidentialProjection.topTwoCandidateIds)
        : undefined;
    const rows = isR2 && r2Rows ? r2Rows : r1Rows;
    const winnerCand = presCandidates.find((c) => c.id === activeStats.winnerId);
    const winnerResolved = winnerCand ? resolveCandidateLogo(winnerCand, partyById) : undefined;
    const winLead = winnerCand
      ? { shortName: winnerCand.shortName, color: winnerCand.color, share: activeStats.candidateShares[winnerCand.id] || 0 }
      : undefined;

    return {
      ...base,
      modeBadge: lang === 'tr' ? `ÖZEL SEÇİM · ${base.modeBadge}` : `SELECTION · ${base.modeBadge}`,
      turnoutPct: activeStats.turnout,
      totalValidVotes: activeStats.validVotes,
      totalPrimaryCount: sum.provinceCount || sum.ilceCount,
      decidedLabel: `${sum.label} · ${winnerCand?.shortName || ''} (+${formatInt(Math.round(activeStats.marginVotes), lang)})`,
      rows,
      spotlightRows: rows,
      spotlightProvinceName: sum.label,
      spotlightProvinceLeader: winLead,
      spotlightProvinceValidVotes: activeStats.validVotes,
      spotlightProvinceTurnout: activeStats.turnout,
      isCustomSelection: true,
      customSelectionLabel: sum.label,
      presSummary: base.presSummary
        ? {
            ...base.presSummary,
            winnerId: activeStats.winnerId,
            winnerShortName: winnerCand?.shortName || '',
            winnerFullName: winnerCand?.name || '',
            winnerColor: winnerCand?.color || '#090A0F',
            winnerLogoUrl: winnerResolved?.logoUrl,
            winnerLogoPreserveColors: winnerResolved?.logoPreserveColors,
            winnerShare: activeStats.candidateShares[activeStats.winnerId] || 0,
            winnerVotes: activeStats.candidateVotes[activeStats.winnerId] || 0,
            marginPct: activeStats.marginPct,
            marginVotes: activeStats.marginVotes,
            r1Turnout: sum.round1.turnout,
            r1ValidVotes: sum.round1.validVotes,
            r2Turnout: sum.round2.turnout,
            r2ValidVotes: sum.round2.validVotes,
            r1Rows,
            r2Rows: r2Rows ?? base.presSummary.r2Rows,
          }
        : undefined,
    };
  }

  if (electionMode === 'local') {
    const sum = computeLocalSelectionSummary({
      selection: sel,
      localProjection: input.localProjection,
      parties,
      parlIlceResults: input.projection.ilceResults,
      parlDistrictResults: input.projection.districtResults,
      lang,
    });
    const rows: InfographicRow[] = [];
    let otherV = 0;
    let otherS = 0;
    for (const p of parties) {
      const votes = sum.partyVotes[p.id] || 0;
      const share = sum.partyShares[p.id] || 0;
      const pWins = sum.provincesWon[p.id] || 0;
      const iWins = sum.ilcelerWon[p.id] || 0;
      if (!p.isOther && (share >= config.minVoteCutoffPct || pWins > 0 || iWins > 0)) {
        rows.push({
          id: p.id,
          shortName: p.shortName,
          fullName: p.fullName,
          color: p.color,
          logoUrl: p.logoUrl,
          logoPreserveColors: p.logoPreserveColors,
          votes,
          share,
          primaryStat: pWins,
          secondaryStat: iWins,
          isWinner: p.id === sum.winnerPartyId,
        });
      } else {
        otherV += votes;
        otherS += share;
      }
    }
    rows.sort((a, b) => (b.primaryStat || 0) - (a.primaryStat || 0) || (b.secondaryStat || 0) - (a.secondaryStat || 0) || b.share - a.share);
    if (otherS > 0.05) {
      rows.push({
        id: 'OTHER',
        shortName: lang === 'tr' ? 'Diğer' : 'Other',
        fullName: lang === 'tr' ? 'Diğer Partiler' : 'Other Parties',
        color: '#94a3b8',
        votes: otherV,
        share: otherS,
        primaryStat: 0,
        secondaryStat: 0,
      });
    }
    const winP = parties.find((p) => p.id === sum.winnerPartyId);
    return {
      ...base,
      modeBadge: lang === 'tr' ? 'ÖZEL SEÇİM · YEREL' : 'SELECTION · LOCAL',
      turnoutPct: sum.turnout,
      totalValidVotes: sum.validVotes,
      totalPrimaryCount: sum.totalProvinceWins || sum.totalIlceWins,
      decidedLabel: `${sum.label} · ${sum.provinceCount} ${lang === 'tr' ? 'İl' : 'Prov.'} · ${sum.totalIlceWins} ${lang === 'tr' ? 'İlçe' : 'Dist.'}`,
      rows,
      spotlightRows: rows,
      spotlightProvinceName: sum.label,
      spotlightProvinceLeader: winP ? { shortName: winP.shortName, color: winP.color, share: sum.partyShares[winP.id] || 0 } : undefined,
      spotlightProvinceValidVotes: sum.validVotes,
      spotlightProvinceTurnout: sum.turnout,
      isCustomSelection: true,
      customSelectionLabel: sum.label,
    };
  }

  // Parliamentary custom selection
  const sum = computeParliamentarySelectionSummary({
    selection: sel,
    projection: input.projection,
    baselineProjection: input.baselineProjection,
    parties,
    activeArchiveId: input.activeArchiveId,
    lang,
  });
  const rows: InfographicRow[] = [];
  let otherV = 0;
  let otherS = 0;
  let otherSeats = 0;
  let otherBaseSeats = 0;
  for (const p of parties) {
    const votes = sum.partyVotes[p.id] || 0;
    const share = sum.partyShares[p.id] || 0;
    const baseShare = sum.basePartyShares[p.id] || 0;
    const seats = sum.hasExactSeats ? sum.partySeats[p.id] || 0 : 0;
    const baseSeats = sum.hasExactSeats ? sum.baseSeats[p.id] || 0 : 0;
    if (!p.isOther && (share >= config.minVoteCutoffPct || seats > 0)) {
      rows.push({
        id: p.id,
        shortName: p.shortName,
        fullName: p.fullName,
        color: p.color,
        logoUrl: p.logoUrl,
        logoPreserveColors: p.logoPreserveColors,
        votes,
        share,
        primaryStat: sum.hasExactSeats ? seats : undefined,
        deltaShare: baseShare > 0 ? share - baseShare : undefined,
        deltaPrimary: sum.hasExactSeats ? seats - baseSeats : undefined,
        isWinner: p.id === sum.leadingPartyId,
      });
    } else {
      otherV += votes;
      otherS += share;
      otherSeats += seats;
      otherBaseSeats += baseSeats;
    }
  }
  rows.sort((a, b) => (b.primaryStat || 0) - (a.primaryStat || 0) || b.share - a.share);
  if (otherS > 0.05 || otherSeats > 0) {
    rows.push({
      id: 'OTHER',
      shortName: lang === 'tr' ? 'Diğer' : 'Other',
      fullName: lang === 'tr' ? 'Diğer Partiler' : 'Other Parties',
      color: '#94a3b8',
      votes: otherV,
      share: otherS,
      primaryStat: sum.hasExactSeats ? otherSeats : undefined,
      deltaPrimary: sum.hasExactSeats ? otherSeats - otherBaseSeats : undefined,
    });
  }
  const winP = parties.find((p) => p.id === sum.leadingPartyId);
  return {
    ...base,
    modeBadge: lang === 'tr' ? 'ÖZEL SEÇİM · TBMM' : 'SELECTION · PARL',
    turnoutPct: sum.turnout,
    totalValidVotes: sum.totalValidVotes,
    majorityTarget: undefined,
    totalPrimaryCount: sum.hasExactSeats ? sum.totalSeats : 0,
    decidedLabel: sum.hasExactSeats
      ? `${sum.label} · ${sum.totalSeats} MV${sum.seatsPartial ? '*' : ''}`
      : `${sum.label} · ${sum.ilceCount} ${lang === 'tr' ? 'İlçe' : 'Dist.'}`,
    rows,
    spotlightRows: rows,
    spotlightProvinceName: sum.label,
    spotlightProvinceLeader: winP
      ? { shortName: winP.shortName, color: winP.color, share: sum.partyShares[winP.id] || 0 }
      : undefined,
    spotlightProvinceValidVotes: sum.totalValidVotes,
    spotlightProvinceTurnout: sum.turnout,
    spotlightProvinceMpCount: sum.hasExactSeats ? sum.totalSeats : undefined,
    isCustomSelection: true,
    customSelectionLabel: sum.label,
    customSelectionHasExactSeats: sum.hasExactSeats,
  };
}

function buildInfographicDataModelInner(input: BuildInfographicInput): InfographicDataModel {
  const {
    config,
    lang,
    electionMode,
    parties,
    alliances,
    projection,
    baselineProjection,
    presCandidates,
    presRoundView: rawPresRoundView,
    presidentialProjection,
    localProjection,
  } = input;

  const partyById = Object.fromEntries(parties.map((p) => [p.id, p]));
  const allianceById = Object.fromEntries(alliances.map((a) => [a.id, a]));
  const candById = Object.fromEntries(presCandidates.map((c) => [c.id, c]));

  const provinceFillById: Record<string, string> = {};
  const districtFillById: Record<string, string> = {};
  const ilceFillById: Record<string, string> = {};
  const abroadCountryFillById: Record<string, string> = {};
  const partyColorMap: Record<string, string> = Object.fromEntries(
    parties.map((p) => [p.id, p.color])
  );
  const provinceSeatMap: InfographicDataModel['provinceSeatMap'] = {};
  const districtSeatMap: InfographicDataModel['districtSeatMap'] = {};
  const spotlightRows: InfographicRow[] = [];

  if (electionMode === 'presidential') {
    const isReferendum = Boolean(input.activeArchiveId && input.activeArchiveId.endsWith('_ref'));
    const isPresR2Archive = input.activeArchiveId === '2023_pres_r2';
    const canHaveRunoff =
      !isReferendum && !isPresR2Archive && presidentialProjection.decidedInRound === 2;
    const effectiveMode: InfographicPresRoundMode = canHaveRunoff
      ? config.presRoundMode ?? rawPresRoundView
      : 'round1';

    const r1 = presidentialProjection.round1;
    const r2 = presidentialProjection.round2;
    const activeRound = effectiveMode === 'round1' ? r1 : r2;
    const hasDistinctBaseline = Boolean(
      input.presBaselineProjection && input.presBaselineProjection !== presidentialProjection
    );
    const flippedProvinceSet = new Set(presidentialProjection.flippedProvinceIds || []);

    const isArchivePresPseudoParties =
      Boolean(input.activeArchiveId) &&
      presCandidates.every(
        (c) =>
          c.backingPartyIds.length <= 1 &&
          (!c.backingPartyIds[0] || c.backingPartyIds[0] === c.id.toUpperCase())
      );

    const buildCandMeta = (c: PresidentialCandidateConfig) => {
      const resolvedLogo = resolveCandidateLogo(c, partyById);
      const backingPartyLabels = isArchivePresPseudoParties
        ? []
        : c.isOther
        ? []
        : c.backingPartyIds
            .map((pid) => partyById[pid]?.shortName)
            .filter((x): x is string => Boolean(x));
      return { resolvedLogo, backingPartyLabels };
    };

    const r1Map = new Map(r1.candidateSummaries.map((s) => [s.candidateId, s]));
    const r2Map = new Map(r2.candidateSummaries.map((s) => [s.candidateId, s]));
    const baseR1Map = new Map(
      (input.presBaselineProjection?.round1.candidateSummaries || []).map((s) => [s.candidateId, s])
    );

    const buildRoundRows = (roundObj: typeof r1, roundNum: 1 | 2): InfographicRow[] => {
      const out: InfographicRow[] = [];
      let otherVotes = 0;
      let otherShare = 0;
      let otherProvs = 0;
      let otherIlces = 0;
      let otherBaseShare = 0;
      let otherBaseProvs = 0;

      for (const sum of roundObj.candidateSummaries) {
        const c = candById[sum.candidateId];
        if (!c) continue;
        const r1Peer = r1Map.get(sum.candidateId);
        const basePeer = hasDistinctBaseline ? baseR1Map.get(sum.candidateId) : undefined;
        const isMustKeep =
          roundObj.leadingCandidateId === c.id ||
          (canHaveRunoff && presidentialProjection.topTwoCandidateIds.includes(c.id)) ||
          sum.provincesWon > 0;

        if (!c.isOther && (sum.share >= config.minVoteCutoffPct || isMustKeep) && (sum.votes > 0 || sum.share > 0)) {
          const { resolvedLogo, backingPartyLabels } = buildCandMeta(c);
          let deltaShare: number | undefined;
          let deltaPrimary: number | undefined;
          if (roundNum === 2 && canHaveRunoff && r1Peer) {
            deltaShare = sum.share - r1Peer.share;
            deltaPrimary = sum.provincesWon - r1Peer.provincesWon;
          } else if (roundNum === 1 && hasDistinctBaseline && basePeer) {
            deltaShare = sum.share - basePeer.share;
            deltaPrimary = sum.provincesWon - basePeer.provincesWon;
          }
          out.push({
            id: c.id,
            shortName: c.shortName,
            fullName: c.name,
            color: c.color,
            logoUrl: resolvedLogo.logoUrl,
            logoPreserveColors: resolvedLogo.logoPreserveColors,
            backingPartyLabels,
            votes: sum.votes,
            share: sum.share,
            primaryStat: sum.provincesWon,
            secondaryStat: sum.ilcelerWon,
            presStatus:
              roundNum === 2 || isPresR2Archive
                ? roundObj.leadingCandidateId === c.id
                  ? 'won_r2'
                  : 'finalist'
                : canHaveRunoff
                ? presidentialProjection.topTwoCandidateIds.includes(c.id)
                  ? 'finalist'
                  : 'eliminated'
                : roundObj.leadingCandidateId === c.id
                ? 'won_r1'
                : undefined,
            deltaShare,
            deltaPrimary,
            isWinner: roundObj.leadingCandidateId === c.id,
          });
        } else {
          otherVotes += sum.votes;
          otherShare += sum.share;
          otherProvs += sum.provincesWon;
          otherIlces += sum.ilcelerWon;
          if (basePeer) {
            otherBaseShare += basePeer.share;
            otherBaseProvs += basePeer.provincesWon;
          }
        }
      }

      if (otherShare > 0.05 || otherProvs > 0) {
        out.push({
          id: 'OTHER',
          shortName: lang === 'tr' ? 'Diğer' : 'Other',
          fullName: lang === 'tr' ? 'Diğer Adaylar' : 'Other Candidates',
          color: '#94A3B8',
          votes: otherVotes,
          share: otherShare,
          primaryStat: otherProvs,
          secondaryStat: otherIlces,
          ...(roundNum === 1 && hasDistinctBaseline && otherBaseShare > 0
            ? {
                deltaShare: otherShare - otherBaseShare,
                deltaPrimary: otherProvs - otherBaseProvs,
              }
            : {}),
        });
      }
      return out;
    };

    const r1Rows = buildRoundRows(r1, 1);
    const r2Rows = canHaveRunoff ? buildRoundRows(r2, 2) : undefined;

    let rows: InfographicRow[];
    let deltaRefLabel: string | undefined;

    if (effectiveMode === 'combined' && canHaveRunoff) {
      deltaRefLabel = lang === 'tr' ? '2T−1T' : 'R2−R1';
      // Order finalists first (R2 winner, R2 runner-up), then eliminated candidates by R1 share desc
      const finalists = [...presidentialProjection.topTwoCandidateIds].sort(
        (a, b) => (r2Map.get(b)?.votes ?? 0) - (r2Map.get(a)?.votes ?? 0)
      );
      const finalistRows: InfographicRow[] = [];
      for (const fid of finalists) {
        const c = candById[fid];
        const s1 = r1Map.get(fid);
        const s2 = r2Map.get(fid);
        if (!c || !s1 || !s2) continue;
        const { resolvedLogo, backingPartyLabels } = buildCandMeta(c);
        finalistRows.push({
          id: c.id,
          shortName: c.shortName,
          fullName: c.name,
          color: c.color,
          logoUrl: resolvedLogo.logoUrl,
          logoPreserveColors: resolvedLogo.logoPreserveColors,
          backingPartyLabels,
          votes: s1.votes,
          share: s1.share,
          primaryStat: s1.provincesWon,
          secondaryStat: s1.ilcelerWon,
          r2Votes: s2.votes,
          r2Share: s2.share,
          r2ProvincesWon: s2.provincesWon,
          r2IlcelerWon: s2.ilcelerWon,
          presStatus: r2.leadingCandidateId === c.id ? 'won_r2' : 'finalist',
          deltaShare: s2.share - s1.share,
          deltaPrimary: s2.provincesWon - s1.provincesWon,
          isWinner: r2.leadingCandidateId === c.id,
        });
      }
      const otherR1Rows = r1Rows.filter((r) => !finalists.includes(r.id));
      rows = [...finalistRows, ...otherR1Rows];
    } else if (effectiveMode === 'round2' && r2Rows) {
      deltaRefLabel = lang === 'tr' ? '1. Tur' : 'R1';
      rows = r2Rows;
    } else {
      deltaRefLabel = hasDistinctBaseline ? input.presComparisonLabel : undefined;
      rows = r1Rows;
    }

    const resolvePresFill = (leadingId: string, marginPct: number, flipped?: boolean): string => {
      const cColor = candById[leadingId]?.color || '#64748B';
      if (config.mapColorMode === 'flips' && flipped !== undefined) {
        return flipped ? blendHex(cColor, 0.96) : '#E2E8F0';
      }
      const alpha =
        config.mapColorMode === 'margin'
          ? Math.min(0.96, Math.max(0.24, marginPct / 28))
          : Math.min(0.95, Math.max(0.55, 0.52 + marginPct / 45));
      return blendHex(cColor, alpha);
    };

    for (const u of Object.values(activeRound.ilceResults)) {
      const flipped =
        canHaveRunoff && effectiveMode !== 'round1'
          ? r1.ilceResults[u.id]?.leadingCandidateId !== u.leadingCandidateId
          : undefined;
      ilceFillById[u.id] = resolvePresFill(u.leadingCandidateId, u.marginPct, flipped);
    }
    for (const u of Object.values(activeRound.provinceResults)) {
      const flipped =
        canHaveRunoff && effectiveMode !== 'round1'
          ? flippedProvinceSet.has(u.id)
          : undefined;
      provinceFillById[u.id] = resolvePresFill(u.leadingCandidateId, u.marginPct, flipped);
    }
    for (const u of Object.values(activeRound.abroadCountryResults || {})) {
      const flipped =
        canHaveRunoff && effectiveMode !== 'round1'
          ? r1.abroadCountryResults[u.id]?.leadingCandidateId !== u.leadingCandidateId
          : undefined;
      abroadCountryFillById[u.id] = resolvePresFill(u.leadingCandidateId, u.marginPct, flipped);
    }

    // Province Spotlight shows selected province's candidate results (with R1+R2 & deltas!)
    const r1Spot = r1.provinceResults[config.spotlightProvinceId];
    const r2Spot = r2.provinceResults[config.spotlightProvinceId];
    const spotProv = effectiveMode === 'round1' ? r1Spot : r2Spot || r1Spot;
    const baseSpotProv = hasDistinctBaseline
      ? input.presBaselineProjection?.round1.provinceResults[config.spotlightProvinceId]
      : undefined;

    if (spotProv && r1Spot) {
      let otherV = 0;
      let otherS = 0;
      const orderedSpotlightCands =
        effectiveMode === 'combined' && canHaveRunoff
          ? [...presCandidates].sort((a, b) => {
              const aFin = presidentialProjection.topTwoCandidateIds.includes(a.id) ? 1 : 0;
              const bFin = presidentialProjection.topTwoCandidateIds.includes(b.id) ? 1 : 0;
              if (aFin !== bFin) return bFin - aFin;
              if (aFin && bFin) {
                return (r2Spot?.candidateVotes[b.id] || 0) - (r2Spot?.candidateVotes[a.id] || 0);
              }
              return (r1Spot.candidateVotes[b.id] || 0) - (r1Spot.candidateVotes[a.id] || 0);
            })
          : [...presCandidates].sort(
              (a, b) => (spotProv.candidateVotes[b.id] || 0) - (spotProv.candidateVotes[a.id] || 0)
            );

      for (const c of orderedSpotlightCands) {
        const votes = spotProv.candidateVotes[c.id] || 0;
        const share = spotProv.candidateShares[c.id] || 0;
        const r1V = r1Spot.candidateVotes[c.id] || 0;
        const r1S = r1Spot.candidateShares[c.id] || 0;
        const r2V = r2Spot?.candidateVotes[c.id] || 0;
        const r2S = r2Spot?.candidateShares[c.id] || 0;
        const isFin = canHaveRunoff && presidentialProjection.topTwoCandidateIds.includes(c.id);
        const keep =
          !c.isOther &&
          ((effectiveMode === 'combined' ? r1S : share) >= config.minVoteCutoffPct ||
            spotProv.leadingCandidateId === c.id ||
            isFin) &&
          (effectiveMode === 'combined' ? r1V > 0 || r2V > 0 : votes > 0);

        if (keep) {
          const { resolvedLogo, backingPartyLabels } = buildCandMeta(c);
          const baseS = baseSpotProv?.candidateShares[c.id];
          spotlightRows.push({
            id: c.id,
            shortName: c.shortName,
            fullName: c.name,
            color: c.color,
            logoUrl: resolvedLogo.logoUrl,
            logoPreserveColors: resolvedLogo.logoPreserveColors,
            backingPartyLabels,
            votes: effectiveMode === 'combined' ? r1V : votes,
            share: effectiveMode === 'combined' ? r1S : share,
            ...(effectiveMode === 'combined' && isFin
              ? {
                  r2Votes: r2V,
                  r2Share: r2S,
                  deltaShare: r2S - r1S,
                  presStatus:
                    r2Spot?.leadingCandidateId === c.id ? ('won_r2' as const) : ('finalist' as const),
                }
              : effectiveMode === 'round2' && canHaveRunoff
              ? {
                  deltaShare: r2S - r1S,
                  presStatus:
                    r2Spot?.leadingCandidateId === c.id ? ('won_r2' as const) : ('finalist' as const),
                }
              : effectiveMode === 'round1' && baseS !== undefined
              ? {
                  deltaShare: r1S - baseS,
                }
              : {}),
            isWinner: spotProv.leadingCandidateId === c.id,
          });
        } else {
          otherV += effectiveMode === 'combined' ? r1V : votes;
          otherS += effectiveMode === 'combined' ? r1S : share;
        }
      }

      if (otherS > 0.05) {
        spotlightRows.push({
          id: 'OTHER',
          shortName: lang === 'tr' ? 'Diğer' : 'Other',
          fullName: lang === 'tr' ? 'Diğer Adaylar' : 'Other Candidates',
          color: '#94A3B8',
          votes: otherV,
          share: otherS,
        });
      }
    }

    const winnerSummary =
      activeRound.candidateSummaries.find((s) => s.candidateId === activeRound.leadingCandidateId) ??
      activeRound.candidateSummaries[0];
    const winnerCand = candById[activeRound.leadingCandidateId];
    const winnerLogo = winnerCand ? buildCandMeta(winnerCand).resolvedLogo : undefined;

    const presSummary: InfographicPresSummary = {
      decidedInRound: presidentialProjection.decidedInRound,
      canHaveRunoff,
      isReferendum,
      winnerId: activeRound.leadingCandidateId,
      winnerShortName: winnerCand?.shortName || activeRound.leadingCandidateId,
      winnerFullName: winnerCand?.name || activeRound.leadingCandidateId,
      winnerColor: winnerCand?.color || '#090A0F',
      winnerLogoUrl: winnerLogo?.logoUrl,
      winnerLogoPreserveColors: winnerLogo?.logoPreserveColors,
      winnerShare: winnerSummary?.share || 0,
      winnerVotes: winnerSummary?.votes || 0,
      marginPct: activeRound.marginPct,
      marginVotes: activeRound.marginVotes,
      r1Turnout: r1.turnout,
      r1ValidVotes: r1.totalValidVotes,
      ...(canHaveRunoff
        ? {
            r2Turnout: r2.turnout,
            r2ValidVotes: r2.totalValidVotes,
            finalistIds: presidentialProjection.topTwoCandidateIds,
          }
        : {}),
      r1Rows,
      r2Rows,
      deltaRefLabel,
    };

    const decidedLabel = isReferendum
      ? lang === 'tr'
        ? `${winnerCand?.shortName || ''} (%${(winnerSummary?.share || 0).toFixed(2)})`
        : `${winnerCand?.shortName || ''} (${(winnerSummary?.share || 0).toFixed(2)}%)`
      : effectiveMode === 'round1' && canHaveRunoff
      ? lang === 'tr'
        ? `2. Tura Kalanlar: ${candById[presidentialProjection.topTwoCandidateIds[0]]?.shortName || ''} & ${candById[presidentialProjection.topTwoCandidateIds[1]]?.shortName || ''}`
        : `Runoff: ${candById[presidentialProjection.topTwoCandidateIds[0]]?.shortName || ''} vs ${candById[presidentialProjection.topTwoCandidateIds[1]]?.shortName || ''}`
      : isPresR2Archive || effectiveMode === 'round2' || effectiveMode === 'combined'
      ? lang === 'tr'
        ? `2. Tur Kazananı: ${winnerCand?.shortName || ''} (+${formatInt(activeRound.marginVotes, lang)} oy)`
        : `Round 2 Winner: ${winnerCand?.shortName || ''} (+${formatInt(activeRound.marginVotes, lang)})`
      : lang === 'tr'
      ? `1. Turda Kazandı (${winnerCand?.shortName || ''})`
      : `Won Round 1 (${winnerCand?.shortName || ''})`;

    const spotLeadCand = spotProv ? candById[spotProv.leadingCandidateId] : undefined;

    return {
      mode: 'presidential',
      modeBadge: isReferendum
        ? lang === 'tr'
          ? 'REFERANDUM'
          : 'REFERENDUM'
        : effectiveMode === 'combined'
        ? lang === 'tr'
          ? 'CB 1. + 2. TUR'
          : 'PRES R1 + R2'
        : effectiveMode === 'round2' || isPresR2Archive
        ? lang === 'tr'
          ? 'CB 2. TUR'
          : 'PRES R2'
        : lang === 'tr'
        ? 'CB 1. TUR'
        : 'PRES R1',
      turnoutPct: activeRound.turnout,
      totalValidVotes: activeRound.totalValidVotes,
      majorityTarget: 50,
      decidedLabel,
      presRoundMode: effectiveMode,
      isReferendum,
      deltaRefLabel,
      presSummary,
      rows,
      totalPrimaryCount: Object.keys(activeRound.provinceResults).length || 81,
      provinceFillById,
      districtFillById,
      ilceFillById,
      abroadCountryFillById,
      partyColorMap,
      provinceSeatMap,
      districtSeatMap,
      spotlightProvinceName: spotProv?.name,
      spotlightProvinceLeader: spotLeadCand
        ? {
            shortName: spotLeadCand.shortName,
            color: spotLeadCand.color,
            share: spotProv!.candidateShares[spotLeadCand.id] || 0,
          }
        : undefined,
      spotlightProvinceValidVotes: spotProv?.validVotes,
      spotlightProvinceTurnout: spotProv?.turnout,
      spotlightRows,
    };
  }

  if (electionMode === 'local') {
    const rawRows: InfographicRow[] = [];
    let otherVotes = 0;
    let otherShare = 0;
    let otherProvWins = 0;
    let otherIlceWins = 0;
    let otherDeltaProv = 0;

    for (const p of parties) {
      const s = localProjection.partySummaries[p.id];
      if (!s) continue;
      if (
        !p.isOther &&
        (s.nationalShare >= config.minVoteCutoffPct || s.totalProvinceWins > 0 || s.ilceWins > 0)
      ) {
        rawRows.push({
          id: p.id,
          shortName: p.shortName,
          fullName: p.fullName,
          color: p.color,
          logoUrl: p.logoUrl,
          logoPreserveColors: p.logoPreserveColors,
          votes: s.nationalVotes,
          share: s.nationalShare,
          primaryStat: s.totalProvinceWins,
          secondaryStat: s.ilceWins,
          deltaPrimary: s.deltaProvinceFrom2024,
        });
      } else {
        otherVotes += s.nationalVotes;
        otherShare += s.nationalShare;
        otherProvWins += s.totalProvinceWins;
        otherIlceWins += s.ilceWins;
        otherDeltaProv += s.deltaProvinceFrom2024;
      }
    }

    rawRows.sort(
      (a, b) =>
        (b.primaryStat || 0) - (a.primaryStat || 0) ||
        (b.secondaryStat || 0) - (a.secondaryStat || 0) ||
        b.share - a.share
    );
    if (otherShare > 0.05 || otherProvWins > 0 || otherIlceWins > 0) {
      rawRows.push({
        id: 'OTHER',
        shortName: lang === 'tr' ? 'Diğer' : 'Other',
        fullName: lang === 'tr' ? 'Diğer / Bağımsızlar' : 'Other / Independents',
        color: '#94a3b8',
        votes: otherVotes,
        share: otherShare,
        primaryStat: otherProvWins,
        secondaryStat: otherIlceWins,
        deltaPrimary: otherDeltaProv,
      });
    }
    if (rawRows[0]) rawRows[0].isWinner = true;

    for (const l of Object.values(localProjection.ilceResults)) {
      const winColor = partyById[l.winnerPartyId]?.color || '#64748b';
      ilceFillById[l.id] =
        config.mapColorMode === 'flips'
          ? l.flippedFrom2024
            ? blendHex(winColor, 0.96)
            : '#e2e8f0'
          : blendHex(
              winColor,
              config.mapColorMode === 'margin'
                ? Math.min(0.96, Math.max(0.24, l.marginPct / 28))
                : Math.min(0.95, Math.max(0.55, 0.52 + l.marginPct / 45))
            );
    }
    for (const p of Object.values(localProjection.provinceResults)) {
      const winColor = partyById[p.winnerPartyId]?.color || '#64748b';
      provinceFillById[p.id] =
        config.mapColorMode === 'flips'
          ? p.flippedFrom2024
            ? blendHex(winColor, 0.96)
            : '#e2e8f0'
          : blendHex(
              winColor,
              config.mapColorMode === 'margin'
                ? Math.min(0.96, Math.max(0.24, p.marginPct / 28))
                : Math.min(0.95, Math.max(0.55, 0.52 + p.marginPct / 45))
            );
    }

    // Province Spotlight: full selected İl result breakdown
    const spotProv = localProjection.provinceResults[config.spotlightProvinceId];
    if (spotProv) {
      let otherV = 0;
      let otherS = 0;
      for (const p of parties) {
        const votes = spotProv.partyVotes[p.id] || 0;
        const share = spotProv.partyShares[p.id] || 0;
        if (!p.isOther && (share >= config.minVoteCutoffPct || spotProv.winnerPartyId === p.id) && votes > 0) {
          spotlightRows.push({
            id: p.id,
            shortName: p.shortName,
            fullName: p.fullName,
            color: p.color,
            logoUrl: p.logoUrl,
            logoPreserveColors: p.logoPreserveColors,
            votes,
            share,
            isWinner: spotProv.winnerPartyId === p.id,
          });
        } else {
          otherV += votes;
          otherS += share;
        }
      }
      spotlightRows.sort((a, b) => b.votes - a.votes);
      if (otherS > 0.05) {
        spotlightRows.push({
          id: 'OTHER',
          shortName: lang === 'tr' ? 'Diğer' : 'Other',
          fullName: lang === 'tr' ? 'Diğer' : 'Other',
          color: '#94a3b8',
          votes: otherV,
          share: otherS,
        });
      }
    }

    const spotWinParty = spotProv ? partyById[spotProv.winnerPartyId] : undefined;

    return {
      mode: 'local',
      modeBadge: lang === 'tr' ? 'YEREL SEÇİM' : 'LOCAL',
      turnoutPct: localProjection.turnout,
      totalValidVotes: localProjection.totalValidVotes,
      decidedLabel:
        lang === 'tr'
          ? `${localProjection.flippedProvinceIds.length} İl · ${localProjection.flippedIlceIds.length} İlçe El Değiştirdi`
          : `${localProjection.flippedProvinceIds.length} Provinces · ${localProjection.flippedIlceIds.length} Districts Flipped`,
      rows: rawRows,
      totalPrimaryCount: Object.keys(localProjection.provinceResults).length || 81,
      provinceFillById,
      districtFillById,
      ilceFillById,
      abroadCountryFillById,
      partyColorMap,
      provinceSeatMap,
      districtSeatMap,
      spotlightProvinceName: spotProv?.name,
      spotlightProvinceLeader: spotWinParty
        ? {
            shortName: spotWinParty.shortName,
            color: spotWinParty.color,
            share: spotProv!.partyShares[spotWinParty.id] || 0,
          }
        : undefined,
      spotlightProvinceValidVotes: spotProv?.validVotes,
      spotlightProvinceTurnout: spotProv?.turnout,
      spotlightRows,
    };
  }

  // Parliamentary Mode
  const isCustomOrArchiveBaseline =
    baselineProjection.totalSeatsAllocated !== 600 ||
    Math.abs((baselineProjection.nationalPartyShares.AKP ?? 0) - 35.62) > 0.1;
  const rows: InfographicRow[] = [];
  if (config.grouping === 'alliance' && config.template !== 'top_cards') {
    const grouped: Record<string, InfographicRow> = {};
    let otherVotes = 0;
    let otherShare = 0;
    let otherSeats = 0;
    let otherBaseShare = 0;
    let otherBaseSeats = 0;

    for (const p of parties) {
      const votes = projection.nationalPartyVotes[p.id] || 0;
      const share = projection.nationalPartyShares[p.id] || 0;
      const seats = projection.partyTotalSeats[p.id] || 0;
      const baseShare = baselineProjection.nationalPartyShares[p.id] || 0;
      const baseSeats = isCustomOrArchiveBaseline
        ? baselineProjection.partyTotalSeats[p.id] ?? 0
        : OFFICIAL_2023_NATIONAL_SEATS[p.id] ?? baselineProjection.partyTotalSeats[p.id] ?? 0;
      const alliance = p.allianceId ? allianceById[p.allianceId] : undefined;

      if (p.isOther || (!alliance && share < config.minVoteCutoffPct && seats === 0)) {
        otherVotes += votes;
        otherShare += share;
        otherSeats += seats;
        otherBaseShare += baseShare;
        otherBaseSeats += baseSeats;
        continue;
      }

      const key = alliance ? `alliance:${alliance.id}` : `party:${p.id}`;
      if (!grouped[key]) {
        grouped[key] = {
          id: key,
          shortName: alliance ? alliance.name : p.shortName,
          fullName: alliance ? alliance.name : p.fullName,
          color: alliance ? alliance.color : p.color,
          logoUrl: alliance ? undefined : p.logoUrl,
          logoPreserveColors: alliance ? undefined : p.logoPreserveColors,
          votes: 0,
          share: 0,
          primaryStat: 0,
          deltaShare: 0,
          deltaPrimary: 0,
        };
      }
      grouped[key].votes += votes;
      grouped[key].share += share;
      grouped[key].primaryStat = (grouped[key].primaryStat || 0) + seats;
      grouped[key].deltaShare = (grouped[key].deltaShare || 0) + (share - baseShare);
      grouped[key].deltaPrimary = (grouped[key].deltaPrimary || 0) + (seats - baseSeats);
    }

    rows.push(
      ...Object.values(grouped).sort(
        (a, b) => (b.primaryStat || 0) - (a.primaryStat || 0) || b.share - a.share
      )
    );
    if (otherShare > 0.05 || otherSeats > 0) {
      rows.push({
        id: 'OTHER',
        shortName: lang === 'tr' ? 'Diğer' : 'Other',
        fullName: lang === 'tr' ? 'Diğer Partiler' : 'Other Parties',
        color: '#94a3b8',
        votes: otherVotes,
        share: otherShare,
        primaryStat: otherSeats,
        deltaShare: otherShare - otherBaseShare,
        deltaPrimary: otherSeats - otherBaseSeats,
      });
    }
  } else {
    let otherVotes = 0;
    let otherShare = 0;
    let otherSeats = 0;
    let otherBaseShare = 0;
    let otherBaseSeats = 0;

    for (const p of parties) {
      const votes = projection.nationalPartyVotes[p.id] || 0;
      const share = projection.nationalPartyShares[p.id] || 0;
      const seats = projection.partyTotalSeats[p.id] || 0;
      const baseShare = baselineProjection.nationalPartyShares[p.id] || 0;
      const baseSeats = isCustomOrArchiveBaseline
        ? baselineProjection.partyTotalSeats[p.id] ?? 0
        : OFFICIAL_2023_NATIONAL_SEATS[p.id] ?? baselineProjection.partyTotalSeats[p.id] ?? 0;

      if (!p.isOther && (share >= config.minVoteCutoffPct || seats > 0)) {
        const alliance = p.allianceId ? allianceById[p.allianceId] : undefined;
        rows.push({
          id: p.id,
          shortName: p.shortName,
          fullName: p.fullName,
          color: p.color,
          logoUrl: p.logoUrl,
          logoPreserveColors: p.logoPreserveColors,
          allianceId: alliance?.id ?? null,
          allianceName: alliance?.name,
          votes,
          share,
          primaryStat: seats,
          deltaShare: share - baseShare,
          deltaPrimary: seats - baseSeats,
        });
      } else {
        otherVotes += votes;
        otherShare += share;
        otherSeats += seats;
        otherBaseShare += baseShare;
        otherBaseSeats += baseSeats;
      }
    }

    rows.sort((a, b) => (b.primaryStat || 0) - (a.primaryStat || 0) || b.share - a.share);
    if (otherShare > 0.05 || otherSeats > 0) {
      rows.push({
        id: 'OTHER',
        shortName: lang === 'tr' ? 'Diğer' : 'Other',
        fullName: lang === 'tr' ? 'Diğer Partiler' : 'Other Parties',
        color: '#94a3b8',
        votes: otherVotes,
        share: otherShare,
        primaryStat: otherSeats,
        deltaShare: otherShare - otherBaseShare,
        deltaPrimary: otherSeats - otherBaseSeats,
      });
    }
  }
  if (rows[0]) rows[0].isWinner = true;

  const resolveParlFill = (leadingId: string, marginPct: number): string => {
    const p = partyById[leadingId];
    const baseHex =
      config.mapColorMode === 'alliance' && p?.allianceId && allianceById[p.allianceId]
        ? allianceById[p.allianceId].color
        : p?.color || '#64748b';
    const alpha =
      config.mapColorMode === 'margin'
        ? Math.min(0.96, Math.max(0.24, marginPct / 28))
        : config.mapColorMode === 'alliance'
        ? 0.88
        : Math.min(0.95, Math.max(0.55, 0.52 + marginPct / 45));
    return blendHex(baseHex, alpha);
  };

  for (const d of Object.values(projection.districtResults)) {
    if (d.totalValidVotes > 0) {
      districtFillById[d.id] = resolveParlFill(d.leadingPartyId, d.marginPct);
    }
    if (d.mpCount > 0) {
      districtSeatMap[d.id] = { seats: d.partySeats, votes: d.totalPartyVotes };
    }
  }
  for (const i of Object.values(projection.ilceResults)) {
    if (i.validVotes > 0) {
      ilceFillById[i.id] = resolveParlFill(i.leadingPartyId, i.marginPct);
    }
  }
  for (const p of Object.values(projection.provinceResults)) {
    if (p.totalValidVotes > 0) {
      provinceFillById[p.id] = resolveParlFill(p.leadingPartyId, p.marginPct);
    }
    if (p.mpCount > 0) {
      provinceSeatMap[p.id] = { seats: p.partySeats, votes: p.partyVotes };
    }
  }
  for (const c of Object.values(projection.abroadCountryResults || {})) {
    if (c.validVotes > 0) {
      abroadCountryFillById[c.id] = resolveParlFill(c.leadingPartyId, c.marginPct);
    }
  }

  // Province Spotlight shows full selected İl party & MV seat results (using official 2023 YSK provincial seats for delta)
  const spotProv = projection.provinceResults[config.spotlightProvinceId];
  const baseSpotProv = baselineProjection.provinceResults[config.spotlightProvinceId];
  const officialSpotSeats = isCustomOrArchiveBaseline
    ? undefined
    : OFFICIAL_2023_PROVINCE_SEATS[config.spotlightProvinceId];
  if (spotProv) {
    let otherV = 0;
    let otherS = 0;
    let otherSeats = 0;
    let otherBaseSeats = 0;

    for (const p of parties) {
      const votes = spotProv.partyVotes[p.id] || 0;
      const share = spotProv.partyShares[p.id] || 0;
      const seats = spotProv.partySeats[p.id] || 0;
      const baseShare = baseSpotProv?.partyShares[p.id] || 0;
      const baseSeats =
        officialSpotSeats?.[p.id] ?? baseSpotProv?.partySeats[p.id] ?? 0;

      if (!p.isOther && (share >= config.minVoteCutoffPct || seats > 0)) {
        spotlightRows.push({
          id: p.id,
          shortName: p.shortName,
          fullName: p.fullName,
          color: p.color,
          logoUrl: p.logoUrl,
          logoPreserveColors: p.logoPreserveColors,
          votes,
          share,
          primaryStat: seats,
          deltaShare: baseSpotProv ? share - baseShare : undefined,
          deltaPrimary: seats - baseSeats,
        });
      } else {
        otherV += votes;
        otherS += share;
        otherSeats += seats;
        otherBaseSeats += baseSeats;
      }
    }

    spotlightRows.sort((a, b) => (b.primaryStat || 0) - (a.primaryStat || 0) || b.share - a.share);
    if (otherS > 0.05 || otherSeats > 0) {
      spotlightRows.push({
        id: 'OTHER',
        shortName: lang === 'tr' ? 'Diğer' : 'Other',
        fullName: lang === 'tr' ? 'Diğer Partiler' : 'Other Parties',
        color: '#94a3b8',
        votes: otherV,
        share: otherS,
        primaryStat: otherSeats,
        deltaPrimary: otherSeats - otherBaseSeats,
      });
    }
    if (spotlightRows[0]) spotlightRows[0].isWinner = true;
  }

  const spotLead = spotProv && spotProv.totalValidVotes > 0 ? partyById[spotProv.leadingPartyId] : undefined;

  return {
    mode: 'parliamentary',
    modeBadge: lang === 'tr' ? 'TBMM GENEL SEÇİM' : 'PARLIAMENT',
    turnoutPct: projection.totalTurnout,
    totalValidVotes: projection.totalValidVotes,
    majorityTarget: Math.floor((projection.totalSeatsAllocated || 600) / 2) + 1,
    decidedLabel:
      lang === 'tr'
        ? `${projection.totalSeatsAllocated} Milletvekili · Çoğunluk ${Math.floor((projection.totalSeatsAllocated || 600) / 2) + 1}`
        : `${projection.totalSeatsAllocated} MPs · Majority ${Math.floor((projection.totalSeatsAllocated || 600) / 2) + 1}`,
    rows,
    totalPrimaryCount: projection.totalSeatsAllocated || 600,
    provinceFillById,
    districtFillById,
    ilceFillById,
    abroadCountryFillById,
    partyColorMap,
    provinceSeatMap,
    districtSeatMap,
    spotlightProvinceName: spotProv?.name,
    spotlightProvinceLeader: spotLead
      ? {
          shortName: spotLead.shortName,
          color: spotLead.color,
          share: spotProv!.partyShares[spotLead.id] || 0,
        }
      : undefined,
    spotlightProvinceValidVotes: spotProv?.totalValidVotes,
    spotlightProvinceTurnout: spotProv?.turnout,
    spotlightProvinceMpCount: spotProv?.mpCount,
    spotlightRows,
  };
}
