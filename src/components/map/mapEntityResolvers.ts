import { ABROAD_COUNTRY_BY_ID } from '../../data/abroadCountries';
import { ARCHIVE_ELECTIONS } from '../../data/archiveRegistry';
import { presidentialCamp } from '../../utils/archiveCompare';
import {
  getBattlegroundMarginColor,
  getDivergingSwingColor,
  getPartyHeatmapColor,
  interpolateHex,
} from '../../utils/color';
import type {
  AllianceConfig,
  ArchiveElectionId,
  ComputedElectionProjection,
  ComputedLocalProjection,
  ElectionMode,
  Language,
  LocalDefectionConfig,
  MapColorMode,
  PartyConfig,
  PresidentialCandidateConfig,
  PresidentialRoundResult,
  PresidentialRoundView,
} from '../../types/election';
import type { HoverTelemetryData } from '../MapHoverCard';

export function blendHexWithWhite(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c * alpha + 255 * (1 - alpha));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

export interface MapResolvedEntityView {
  fill: string;
  isLocked: boolean;
  telemetry: HoverTelemetryData;
}

export interface MapEntityResolverDeps {
  lang: Language;
  electionMode: ElectionMode;
  activeArchiveId: ArchiveElectionId | null;
  mapColorMode: MapColorMode;
  mapFocusEntityId: string | null;
  effectiveFocusId: string;
  focusEntityList: { id: string; shortName: string; color: string }[];
  focusColorById: Record<string, string>;
  parties: PartyConfig[];
  partyMap: Record<string, PartyConfig>;
  allianceMap: Record<string, AllianceConfig>;
  presCandidates: PresidentialCandidateConfig[];
  candMap: Record<string, PresidentialCandidateConfig>;
  compPartyMap: Record<string, PartyConfig>;
  compCandMap: Record<string, PresidentialCandidateConfig>;
  candSetDiffers: boolean;
  effectivePresRoundView: PresidentialRoundView;
  ilceDrilldownEnabled: boolean;
  isCrossCompare: boolean;
  presRoundPrefix: string;
  compareLabel: string;
  activeArchiveCfg: (typeof ARCHIVE_ELECTIONS)[ArchiveElectionId] | undefined;
  activePresRound: PresidentialRoundResult;
  activePresBaseRound: PresidentialRoundResult | null;
  projection: ComputedElectionProjection;
  baselineProjection: ComputedElectionProjection;
  official2023Projection: ComputedElectionProjection;
  localProjection: ComputedLocalProjection;
  localDefections: LocalDefectionConfig;
  provinceOverrides: Record<string, { isLocked?: boolean }>;
  districtOverrides: Record<string, { isLocked?: boolean }>;
  ilceOverrides: Record<string, { isLocked?: boolean }>;
  abroadCountryOverrides: Record<string, { isLocked?: boolean }>;
  presProvinceOverrides: Record<string, { isLocked?: boolean }>;
  presIlceOverrides: Record<string, { isLocked?: boolean }>;
  presAbroadCountryOverrides: Record<string, { isLocked?: boolean }>;
  localProvinceOverrides: Record<string, { isLocked?: boolean }>;
  localIlceOverrides: Record<string, { isLocked?: boolean }>;
}

export function createMapEntityResolvers(deps: MapEntityResolverDeps) {
  const {
    lang,
    electionMode,
    activeArchiveId,
    mapColorMode,
    mapFocusEntityId,
    effectiveFocusId,
    focusEntityList,
    focusColorById,
    parties,
    partyMap,
    allianceMap,
    presCandidates,
    candMap,
    compPartyMap,
    compCandMap,
    candSetDiffers,
    effectivePresRoundView,
    ilceDrilldownEnabled,
    isCrossCompare,
    presRoundPrefix,
    compareLabel,
    activeArchiveCfg,
    activePresRound,
    activePresBaseRound,
    projection,
    baselineProjection,
    official2023Projection,
    localProjection,
    localDefections,
    provinceOverrides,
    districtOverrides,
    ilceOverrides,
    abroadCountryOverrides,
    presProvinceOverrides,
    presIlceOverrides,
    presAbroadCountryOverrides,
    localProvinceOverrides,
    localIlceOverrides,
  } = deps;

  const getCustomEntityFill = (
    colorHex: string,
    marginPct: number,
    turnout: number,
    isFlipped?: boolean,
    extra?: {
      shares?: Record<string, number>;
      baseShares?: Record<string, number>;
      runnerUpColor?: string;
    }
  ): string => {
    if (mapColorMode === 'flips') {
      return isFlipped ? blendHexWithWhite(colorHex, 0.96) : '#e2e8f0';
    }
    if (mapColorMode === 'runner_up') {
      return extra?.runnerUpColor ? blendHexWithWhite(extra.runnerUpColor, 0.88) : '#CBD5E1';
    }
    if (mapColorMode === 'margin') {
      return getBattlegroundMarginColor(marginPct);
    }
    if (mapColorMode === 'party_share' && effectiveFocusId && extra?.shares) {
      return getPartyHeatmapColor(
        focusColorById[effectiveFocusId] || '#090A0F',
        extra.shares[effectiveFocusId] ?? 0
      );
    }
    if (mapColorMode === 'swing' && extra?.shares && extra?.baseShares) {
      if (mapFocusEntityId && focusColorById[mapFocusEntityId]) {
        const delta =
          (extra.shares[mapFocusEntityId] || 0) - (extra.baseShares[mapFocusEntityId] || 0);
        return getDivergingSwingColor(delta);
      }
      let maxSw = -999;
      let bestId = '';
      for (const e of focusEntityList) {
        const sw = (extra.shares[e.id] || 0) - (extra.baseShares[e.id] || 0);
        if (sw > maxSw) {
          maxSw = sw;
          bestId = e.id;
        }
      }
      if (Math.abs(maxSw) < 0.15) return '#F1F5F9';
      const swHex = focusColorById[bestId] || '#64748b';
      const swAlpha = Math.min(0.96, Math.max(0.4, Math.abs(maxSw) / 10));
      return blendHexWithWhite(swHex, swAlpha);
    }
    if (mapColorMode === 'turnout') {
      return interpolateHex('#CBD5E1', '#090A0F', Math.max(0, Math.min(1, (turnout - 72) / 18)));
    }
    const intensity = Math.min(0.95, Math.max(0.58, 0.55 + marginPct / 42));
    return blendHexWithWhite(colorHex, intensity);
  };


  const getFillColor = (
    leadingPartyId: string,
    partyShares: Record<string, number>,
    basePartyShares: Record<string, number>,
    marginPct: number,
    turnout: number,
    baseLeaderId?: string
  ): string => {
    const leader = partyMap[leadingPartyId];
    const baseHex = leader?.color || '#64748b';

    if (mapColorMode === 'flips') {
      const effectiveBaseLeader =
        !activeArchiveId && baseLeaderId === 'CHP' && leadingPartyId === 'YENI'
          ? 'YENI'
          : baseLeaderId;
      const flipped = Boolean(effectiveBaseLeader && effectiveBaseLeader !== leadingPartyId);
      return flipped ? blendHexWithWhite(baseHex, 0.96) : '#e2e8f0';
    }

    if (mapColorMode === 'leader') {
      const intensity = Math.min(0.95, Math.max(0.58, 0.55 + marginPct / 42));
      return blendHexWithWhite(baseHex, intensity);
    }
    if (mapColorMode === 'runner_up') {
      let runnerUpId = '';
      let bestShare = -1;
      for (const p of parties) {
        if (p.id === leadingPartyId || p.isOther) continue;
        const val = partyShares[p.id] ?? 0;
        if (val > bestShare) {
          bestShare = val;
          runnerUpId = p.id;
        }
      }
      const rHex = partyMap[runnerUpId]?.color || '#CBD5E1';
      return blendHexWithWhite(rHex, 0.88);
    }
    if (mapColorMode === 'alliance') {
      const aHex =
        leader?.allianceId && allianceMap[leader.allianceId]
          ? allianceMap[leader.allianceId].color
          : baseHex;
      return blendHexWithWhite(aHex, 0.88);
    }
    if (mapColorMode === 'margin') {
      return getBattlegroundMarginColor(marginPct);
    }
    if (mapColorMode === 'party_share' && effectiveFocusId) {
      return getPartyHeatmapColor(
        focusColorById[effectiveFocusId] || '#090A0F',
        partyShares[effectiveFocusId] ?? 0
      );
    }
    if (mapColorMode === 'turnout') {
      return interpolateHex('#CBD5E1', '#090A0F', Math.max(0, Math.min(1, (turnout - 72) / 18)));
    }
    // Swing mode: specific party diverging or max positive swing
    if (mapFocusEntityId && partyMap[mapFocusEntityId]) {
      const delta = (partyShares[mapFocusEntityId] || 0) - (basePartyShares[mapFocusEntityId] || 0);
      return getDivergingSwingColor(delta);
    }
    let maxSwing = -999;
    let bestSwingPartyId = leadingPartyId;
    for (const p of parties) {
      if (p.isOther) continue;
      const sw = (partyShares[p.id] || 0) - (basePartyShares[p.id] || 0);
      if (sw > maxSwing) {
        maxSwing = sw;
        bestSwingPartyId = p.id;
      }
    }
    if (Math.abs(maxSwing) < 0.15) return '#F1F5F9';
    const swHex = partyMap[bestSwingPartyId]?.color || '#64748b';
    const swAlpha = Math.min(0.96, Math.max(0.4, Math.abs(maxSwing) / 10));
    return blendHexWithWhite(swHex, swAlpha);
  };

  const activeDefectionByUnit = (() => {
    const prov: Record<string, { kind: 'defection' | 'kayyim'; label: string }> = {};
    const ilce: Record<string, { kind: 'defection' | 'kayyim'; label: string }> = {};
    for (const entry of localDefections.entries) {
      if (!entry.enabled) continue;
      if (entry.kind === 'kayyim' && !localDefections.includeKayyim) continue;
      const fromShort = partyMap[entry.fromPartyId]?.shortName || entry.fromPartyId;
      const toShort =
        entry.kind === 'kayyim'
          ? lang === 'tr'
            ? 'Kayyım'
            : 'Trustee'
          : partyMap[entry.toPartyId]?.shortName || entry.toPartyId;
      const label =
        entry.kind === 'kayyim'
          ? lang === 'tr'
            ? `Kayyım ataması (${fromShort})`
            : `Trustee appointed (${fromShort})`
          : lang === 'tr'
          ? `Parti değişimi: ${fromShort} → ${toShort}`
          : `Party defection: ${fromShort} → ${toShort}`;
      const badge = { kind: entry.kind, label };
      if (entry.unitType === 'province') prov[entry.unitId] = badge;
      else ilce[entry.unitId] = badge;
    }
    return { prov, ilce };
  })();

  const toJointBadges = (
    pairs?: { sourcePartyId: string; targetPartyId: string }[]
  ) => {
    if (!pairs || pairs.length === 0) return undefined;
    return pairs.map((pr) => ({
      sourceShort: partyMap[pr.sourcePartyId]?.shortName || pr.sourcePartyId,
      sourceColor: partyMap[pr.sourcePartyId]?.color || '#64748b',
      targetShort: partyMap[pr.targetPartyId]?.shortName || pr.targetPartyId,
      targetColor: partyMap[pr.targetPartyId]?.color || '#64748b',
    }));
  };

  const resolveIlceMapData = (
    ilceId: string
  ): { name: string; fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    if (electionMode === 'presidential') {
      const u = activePresRound.ilceResults[ilceId];
      if (!u) return null;
      const baseU = activePresBaseRound?.ilceResults[ilceId];
      const isFlipped = Boolean(
        baseU &&
          (candSetDiffers
            ? presidentialCamp(u.leadingCandidateId) !== presidentialCamp(baseU.leadingCandidateId)
            : u.leadingCandidateId !== baseU.leadingCandidateId)
      );
      const leaderColor = candMap[u.leadingCandidateId]?.color || '#64748b';
      const provName = activePresRound.provinceResults[u.ilId || '']?.name || u.ilId || '';
      const sorted = presCandidates
        .filter((c) => !c.isOther && (u.candidateVotes[c.id] || 0) > 0)
        .sort((a, b) => (u.candidateVotes[b.id] || 0) - (u.candidateVotes[a.id] || 0));
      const barEntries = sorted.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        color: c.color,
        share: u.candidateShares[c.id] || 0,
        votes: u.candidateVotes[c.id] || 0,
        deltaShare:
          baseU && baseU.candidateShares[c.id] !== undefined
            ? (u.candidateShares[c.id] || 0) - (baseU.candidateShares[c.id] || 0)
            : undefined,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(presIlceOverrides[ilceId]?.isLocked);
      return {
        name: u.name,
        fill: getCustomEntityFill(leaderColor, u.marginPct, u.turnout, isFlipped, {
          shares: u.candidateShares,
          baseShares: baseU?.candidateShares,
          runnerUpColor: focusColorById[u.runnerUpCandidateId],
        }),
        isLocked,
        telemetry: {
          id: ilceId,
          mode: 'presidential',
          title: u.name,
          subtitle: provName,
          unitBadge: lang === 'tr' ? 'İlçe' : 'District',
          registeredVoters: u.registeredVoters,
          turnout: u.turnout,
          validVotes: u.validVotes,
          isLocked,
          leader: sorted[0]
            ? {
                shortName: sorted[0].shortName,
                color: sorted[0].color,
                share: u.candidateShares[sorted[0].id] || 0,
              }
            : undefined,
          runnerUp: sorted[1]
            ? {
                shortName: sorted[1].shortName,
                color: sorted[1].color,
                share: u.candidateShares[sorted[1].id] || 0,
              }
            : undefined,
          marginPct: u.marginPct,
          marginVotes: u.marginVotes,
          topEntries,
          barEntries,
          presRound: effectivePresRoundView,
          ...(isCrossCompare && isFlipped && baseU
            ? {
                localFlipped: true,
                localRefLabel: compareLabel,
                localPrevWinnerShort:
                  compCandMap[baseU.leadingCandidateId]?.shortName ||
                  baseU.leadingCandidateId.toUpperCase(),
                localPrevWinnerColor:
                  compCandMap[baseU.leadingCandidateId]?.color || '#94a3b8',
                localWinnerShort: candMap[u.leadingCandidateId]?.shortName || u.leadingCandidateId,
                localWinnerColor: leaderColor,
              }
            : {}),
        },
      };
    }

    if (electionMode === 'local') {
      const l = localProjection.ilceResults[ilceId];
      if (!l) return null;
      const winP = partyMap[l.winnerPartyId];
      const oldP = partyMap[l.baseline2024WinnerPartyId];
      const provName = localProjection.provinceResults[l.ilId]?.name || l.ilId;
      const sorted = parties
        .filter((p) => !p.isOther && (l.partyVotes[p.id] || 0) > 0)
        .sort((a, b) => (l.partyVotes[b.id] || 0) - (l.partyVotes[a.id] || 0));
      const barEntries = sorted.map((p) => ({
        id: p.id,
        shortName: p.shortName,
        color: p.color,
        share: l.partyShares[p.id] || 0,
        votes: l.partyVotes[p.id] || 0,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(localIlceOverrides[ilceId]?.isLocked);
      return {
        name: l.name,
        fill: getCustomEntityFill(
          winP?.color || '#64748b',
          l.marginPct,
          l.turnout,
          l.flippedFrom2024,
          {
            shares: l.partyShares,
            runnerUpColor: partyMap[l.runnerUpPartyId]?.color,
          }
        ),
        isLocked,
        telemetry: {
          id: ilceId,
          mode: 'local',
          title: l.name,
          subtitle: provName,
          unitBadge: l.isMerkez
            ? lang === 'tr'
              ? 'İl Merkezi'
              : 'Prov Center'
            : lang === 'tr'
            ? 'İlçe'
            : 'District',
          registeredVoters: l.registeredVoters,
          turnout: l.turnout,
          validVotes: l.validVotes,
          isLocked,
          leader: winP
            ? {
                shortName: winP.shortName,
                color: winP.color,
                share: l.partyShares[winP.id] || 0,
              }
            : undefined,
          runnerUp: partyMap[l.runnerUpPartyId]
            ? {
                shortName: partyMap[l.runnerUpPartyId].shortName,
                color: partyMap[l.runnerUpPartyId].color,
                share: l.partyShares[l.runnerUpPartyId] || 0,
              }
            : undefined,
          marginPct: l.marginPct,
          marginVotes: l.marginVotes,
          topEntries,
          barEntries,
          localRefLabel:
            localProjection.referenceBaseline === 'current'
              ? lang === 'tr'
                ? 'Mevcut'
                : 'Current'
              : String(localProjection.referenceYear ?? 2024),
          localPrevWinnerShort: oldP?.shortName || l.baseline2024WinnerPartyId,
          localPrevWinnerColor: oldP?.color || '#94a3b8',
          localWinnerShort: winP?.shortName || l.winnerPartyId,
          localWinnerColor: winP?.color || '#94a3b8',
          localFlipped: l.flippedFrom2024,
          localStatusBadge: activeDefectionByUnit.ilce[ilceId],
        },
      };
    }

    const iRes = projection.ilceResults[ilceId];
    const baseIRes = (activeArchiveId ? baselineProjection : official2023Projection).ilceResults[ilceId];
    if (!iRes) return null;
    const provName = projection.provinceResults[iRes.ilId]?.name || iRes.ilId;
    const sorted = [...parties]
      .filter((p) => !p.isOther && (iRes.partyVotes[p.id] || 0) > 0)
      .sort((a, b) => (iRes.partyVotes[b.id] || 0) - (iRes.partyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: iRes.partyShares[p.id] || 0,
      votes: iRes.partyVotes[p.id] || 0,
      deltaShare: baseIRes
        ? (iRes.partyShares[p.id] || 0) - (baseIRes.partyShares[p.id] || 0)
        : undefined,
    }));
    const topEntries = barEntries.slice(0, 6);
    const isLocked = Boolean(ilceOverrides[ilceId]?.isLocked);
    const runner = sorted[1];
    const iFlipped = Boolean(baseIRes && baseIRes.leadingPartyId !== iRes.leadingPartyId);
    const isSenateNoVote = iRes.validVotes === 0;
    return {
      name: iRes.name,
      fill: isSenateNoVote
        ? '#E2E8F0'
        : getFillColor(
            iRes.leadingPartyId,
            iRes.partyShares,
            baseIRes?.partyShares || {},
            iRes.marginPct,
            iRes.turnout,
            baseIRes?.leadingPartyId
          ),
      isLocked,
      telemetry: {
        id: ilceId,
        mode: 'parliamentary',
        title: iRes.name,
        subtitle: isSenateNoVote
          ? lang === 'tr'
            ? 'Bu dönemde senato seçimi yapılmadı'
            : 'No Senate election in this cycle'
          : `${provName} · ${lang === 'tr' ? 'Bölge' : 'Dist'} ${iRes.districtId}`,
        unitBadge: lang === 'tr' ? 'İlçe' : 'Sub-district',
        registeredVoters: iRes.registeredVoters,
        turnout: iRes.turnout,
        validVotes: iRes.validVotes,
        isLocked,
        leader:
          !isSenateNoVote && partyMap[iRes.leadingPartyId]
            ? {
                shortName: partyMap[iRes.leadingPartyId].shortName,
                color: partyMap[iRes.leadingPartyId].color,
                share: iRes.partyShares[iRes.leadingPartyId] || 0,
              }
            : undefined,
        runnerUp:
          !isSenateNoVote && runner
            ? {
                shortName: runner.shortName,
                color: runner.color,
                share: iRes.partyShares[runner.id] || 0,
              }
            : undefined,
        marginPct: isSenateNoVote ? 0 : iRes.marginPct,
        marginVotes: isSenateNoVote
          ? 0
          : Math.max(
              0,
              (iRes.partyVotes[iRes.leadingPartyId] || 0) -
                (runner ? iRes.partyVotes[runner.id] || 0 : 0)
            ),
        topEntries: isSenateNoVote ? [] : topEntries,
        barEntries: isSenateNoVote ? [] : barEntries,
        jointListBadges: isSenateNoVote
          ? []
          : toJointBadges(projection.districtResults[iRes.districtId]?.activeJointListPairs),
        ...(isCrossCompare && !isSenateNoVote && iFlipped && baseIRes
          ? {
              localFlipped: true,
              localRefLabel: compareLabel,
              localPrevWinnerShort:
                compPartyMap[baseIRes.leadingPartyId]?.shortName || baseIRes.leadingPartyId,
              localPrevWinnerColor: compPartyMap[baseIRes.leadingPartyId]?.color || '#94a3b8',
              localWinnerShort: partyMap[iRes.leadingPartyId]?.shortName || iRes.leadingPartyId,
              localWinnerColor: partyMap[iRes.leadingPartyId]?.color || '#64748b',
            }
          : {}),
      },
    };
  };

  const resolveDistrictMapData = (
    dId: string
  ): { fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    const dRes = projection.districtResults[dId];
    const baseDRes = (activeArchiveId ? baselineProjection : official2023Projection).districtResults[dId];
    if (!dRes) return null;
    const isLocked = Boolean(districtOverrides[dId]?.isLocked);
    const sorted = [...parties]
      .filter((p) => !p.isOther && (dRes.totalPartyVotes[p.id] || 0) > 0)
      .sort((a, b) => (dRes.totalPartyVotes[b.id] || 0) - (dRes.totalPartyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: dRes.partyShares[p.id] || 0,
      votes: dRes.totalPartyVotes[p.id] || 0,
      seats: dRes.partySeats[p.id] || 0,
      deltaShare: baseDRes
        ? (dRes.partyShares[p.id] || 0) - (baseDRes.partyShares[p.id] || 0)
        : undefined,
    }));
    const topEntries = barEntries.slice(0, 6);
    const challenger = dRes.closestChallengerPartyId
      ? partyMap[dRes.closestChallengerPartyId]
      : undefined;
    const runner = sorted[1];
    const dFlipped = Boolean(baseDRes && baseDRes.leadingPartyId !== dRes.leadingPartyId);
    const isSenateNoVote = dRes.totalValidVotes === 0;
    const isSenateArchive = activeArchiveCfg?.category === 'senate';
    const seatLabelTr = isSenateArchive ? 'senatör' : 'milletvekili';
    const seatLabelEn = isSenateArchive ? 'senators' : 'MPs';
    return {
      fill: isSenateNoVote
        ? '#E2E8F0'
        : getFillColor(
            dRes.leadingPartyId,
            dRes.partyShares,
            baseDRes?.partyShares || {},
            dRes.marginPct,
            dRes.turnout,
            baseDRes?.leadingPartyId
          ),
      isLocked,
      telemetry: {
        id: dId,
        mode: 'parliamentary',
        title: `${dId} · ${dRes.name}`,
        subtitle: isSenateNoVote
          ? lang === 'tr'
            ? 'Bu dönemde senato seçimi yapılmadı'
            : 'No Senate election in this cycle'
          : ilceDrilldownEnabled
          ? lang === 'tr'
            ? `${dRes.mpCount} ${seatLabelTr} · Çift tıkla: ilçeler`
            : `${dRes.mpCount} ${seatLabelEn} · Double-click: districts`
          : `${dRes.mpCount} ${lang === 'tr' ? seatLabelTr : seatLabelEn}`,
        unitBadge: lang === 'tr' ? 'Seçim Çevresi' : 'District',
        registeredVoters: dRes.registeredVoters,
        turnout: dRes.turnout,
        validVotes: dRes.totalValidVotes,
        isLocked,
        leader:
          !isSenateNoVote && partyMap[dRes.leadingPartyId]
            ? {
                shortName: partyMap[dRes.leadingPartyId].shortName,
                color: partyMap[dRes.leadingPartyId].color,
                share: dRes.partyShares[dRes.leadingPartyId] || 0,
              }
            : undefined,
        runnerUp:
          !isSenateNoVote && runner
            ? {
                shortName: runner.shortName,
                color: runner.color,
                share: dRes.partyShares[runner.id] || 0,
              }
            : undefined,
        marginPct: isSenateNoVote ? 0 : dRes.marginPct,
        marginVotes: isSenateNoVote
          ? 0
          : Math.max(
              0,
              (dRes.totalPartyVotes[dRes.leadingPartyId] || 0) -
                (runner ? dRes.totalPartyVotes[runner.id] || 0 : 0)
            ),
        topEntries: isSenateNoVote ? [] : topEntries,
        barEntries: isSenateNoVote ? [] : barEntries,
        mpCount: dRes.mpCount,
        closestChallengerShort: isSenateNoVote ? undefined : challenger?.shortName,
        closestChallengerColor: isSenateNoVote ? undefined : challenger?.color,
        votesToFlipLastSeat: !isSenateNoVote && challenger ? dRes.votesToFlipLastSeat : undefined,
        jointListBadges: isSenateNoVote ? [] : toJointBadges(dRes.activeJointListPairs),
        ...(isCrossCompare && !isSenateNoVote && dFlipped && baseDRes
          ? {
              localFlipped: true,
              localRefLabel: compareLabel,
              localPrevWinnerShort:
                compPartyMap[baseDRes.leadingPartyId]?.shortName || baseDRes.leadingPartyId,
              localPrevWinnerColor: compPartyMap[baseDRes.leadingPartyId]?.color || '#94a3b8',
              localWinnerShort: partyMap[dRes.leadingPartyId]?.shortName || dRes.leadingPartyId,
              localWinnerColor: partyMap[dRes.leadingPartyId]?.color || '#64748b',
            }
          : {}),
      },
    };
  };

  const resolveProvinceMapData = (
    ilId: string
  ): { fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    if (electionMode === 'presidential') {
      const u = activePresRound.provinceResults[ilId];
      if (!u) return null;
      const baseU = activePresBaseRound?.provinceResults[ilId];
      const isFlipped = Boolean(
        baseU &&
          (candSetDiffers
            ? presidentialCamp(u.leadingCandidateId) !== presidentialCamp(baseU.leadingCandidateId)
            : u.leadingCandidateId !== baseU.leadingCandidateId)
      );
      const leaderColor = candMap[u.leadingCandidateId]?.color || '#64748b';
      const sorted = presCandidates
        .filter((c) => !c.isOther && (u.candidateVotes[c.id] || 0) > 0)
        .sort((a, b) => (u.candidateVotes[b.id] || 0) - (u.candidateVotes[a.id] || 0));
      const barEntries = sorted.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        color: c.color,
        share: u.candidateShares[c.id] || 0,
        votes: u.candidateVotes[c.id] || 0,
        deltaShare:
          baseU && baseU.candidateShares[c.id] !== undefined
            ? (u.candidateShares[c.id] || 0) - (baseU.candidateShares[c.id] || 0)
            : undefined,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(presProvinceOverrides[ilId]?.isLocked);
      return {
        fill: getCustomEntityFill(leaderColor, u.marginPct, u.turnout, isFlipped, {
          shares: u.candidateShares,
          baseShares: baseU?.candidateShares,
          runnerUpColor: focusColorById[u.runnerUpCandidateId],
        }),
        isLocked,
        telemetry: {
          id: ilId,
          mode: 'presidential',
          title: `${u.id} · ${u.name}`,
          subtitle: ilceDrilldownEnabled
            ? `${presRoundPrefix}${
                lang === 'tr' ? 'Çift tıkla: ilçeler' : 'Double-click: districts'
              }`
            : presRoundPrefix
            ? presRoundPrefix.replace(/ · $/, '')
            : lang === 'tr'
            ? 'İl geneli'
            : 'Province-wide',
          unitBadge: lang === 'tr' ? 'İl' : 'Province',
          registeredVoters: u.registeredVoters,
          turnout: u.turnout,
          validVotes: u.validVotes,
          isLocked,
          leader: sorted[0]
            ? {
                shortName: sorted[0].shortName,
                color: sorted[0].color,
                share: u.candidateShares[sorted[0].id] || 0,
              }
            : undefined,
          runnerUp: sorted[1]
            ? {
                shortName: sorted[1].shortName,
                color: sorted[1].color,
                share: u.candidateShares[sorted[1].id] || 0,
              }
            : undefined,
          marginPct: u.marginPct,
          marginVotes: u.marginVotes,
          topEntries,
          barEntries,
          presRound: effectivePresRoundView,
          ...(isCrossCompare && isFlipped && baseU
            ? {
                localFlipped: true,
                localRefLabel: compareLabel,
                localPrevWinnerShort:
                  compCandMap[baseU.leadingCandidateId]?.shortName ||
                  baseU.leadingCandidateId.toUpperCase(),
                localPrevWinnerColor:
                  compCandMap[baseU.leadingCandidateId]?.color || '#94a3b8',
                localWinnerShort: candMap[u.leadingCandidateId]?.shortName || u.leadingCandidateId,
                localWinnerColor: leaderColor,
              }
            : {}),
        },
      };
    }

    if (electionMode === 'local') {
      const p = localProjection.provinceResults[ilId];
      if (!p) return null;
      const winP = partyMap[p.winnerPartyId];
      const oldP = partyMap[p.winner2024PartyId];
      const sorted = parties
        .filter((pt) => !pt.isOther && (p.partyVotes[pt.id] || 0) > 0)
        .sort((a, b) => (p.partyVotes[b.id] || 0) - (p.partyVotes[a.id] || 0));
      const barEntries = sorted.map((pt) => ({
        id: pt.id,
        shortName: pt.shortName,
        color: pt.color,
        share: p.partyShares[pt.id] || 0,
        votes: p.partyVotes[pt.id] || 0,
      }));
      const topEntries = barEntries.slice(0, 6);
      const prefix = p.isBuyuksehir
        ? lang === 'tr'
          ? 'Büyükşehir'
          : 'Metro'
        : p.countingBasis === 'merkez_ilce'
        ? lang === 'tr'
          ? 'İl Merkezi'
          : 'Prov Center'
        : lang === 'tr'
        ? 'İl Geneli'
        : 'Prov Wide';
      const isLocked = Boolean(localProvinceOverrides[ilId]?.isLocked);
      return {
        fill: getCustomEntityFill(
          winP?.color || '#64748b',
          p.marginPct,
          p.turnout,
          p.flippedFrom2024,
          {
            shares: p.partyShares,
            runnerUpColor: partyMap[p.runnerUpPartyId]?.color,
          }
        ),
        isLocked,
        telemetry: {
          id: ilId,
          mode: 'local',
          title: `${p.id} · ${p.name}`,
          subtitle: ilceDrilldownEnabled
            ? lang === 'tr'
              ? 'Çift tıkla: ilçe haritası'
              : 'Double-click: districts'
            : prefix,
          unitBadge: prefix,
          registeredVoters: p.registeredVoters,
          turnout: p.turnout,
          validVotes: p.validVotes,
          isLocked,
          leader: winP
            ? {
                shortName: winP.shortName,
                color: winP.color,
                share: p.partyShares[winP.id] || 0,
              }
            : undefined,
          runnerUp: partyMap[p.runnerUpPartyId]
            ? {
                shortName: partyMap[p.runnerUpPartyId].shortName,
                color: partyMap[p.runnerUpPartyId].color,
                share: p.partyShares[p.runnerUpPartyId] || 0,
              }
            : undefined,
          marginPct: p.marginPct,
          marginVotes: p.marginVotes,
          topEntries,
          barEntries,
          localRefLabel:
            localProjection.referenceBaseline === 'current'
              ? lang === 'tr'
                ? 'Mevcut'
                : 'Current'
              : String(localProjection.referenceYear ?? 2024),
          localPrevWinnerShort: oldP?.shortName || p.winner2024PartyId,
          localPrevWinnerColor: oldP?.color || '#94a3b8',
          localWinnerShort: winP?.shortName || p.winnerPartyId,
          localWinnerColor: winP?.color || '#94a3b8',
          localFlipped: p.flippedFrom2024,
          localStatusBadge: activeDefectionByUnit.prov[ilId],
        },
      };
    }

    const pRes = projection.provinceResults[ilId];
    const basePRes = (activeArchiveId ? baselineProjection : official2023Projection).provinceResults[ilId];
    if (!pRes) return null;
    const sorted = [...parties]
      .filter((p) => !p.isOther && (pRes.partyVotes[p.id] || 0) > 0)
      .sort((a, b) => (pRes.partyVotes[b.id] || 0) - (pRes.partyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: pRes.partyShares[p.id] || 0,
      votes: pRes.partyVotes[p.id] || 0,
      seats: pRes.partySeats[p.id] || 0,
      deltaShare: basePRes
        ? (pRes.partyShares[p.id] || 0) - (basePRes.partyShares[p.id] || 0)
        : undefined,
    }));
    const topEntries = barEntries.slice(0, 6);
    const isLocked = Boolean(provinceOverrides[ilId]?.isLocked);
    const runner = sorted[1];
    // For single-district provinces (77 of 81), include district closest challenger info
    const singleDistrict =
      pRes.districtIds.length === 1 ? projection.districtResults[pRes.districtIds[0]] : undefined;
    const challenger = singleDistrict?.closestChallengerPartyId
      ? partyMap[singleDistrict.closestChallengerPartyId]
      : undefined;
    const pFlipped = Boolean(basePRes && basePRes.leadingPartyId !== pRes.leadingPartyId);
    const isSenateNoVote = pRes.totalValidVotes === 0;
    const isSenateArchive = activeArchiveCfg?.category === 'senate';
    const seatLabelTr = isSenateArchive ? 'senatör' : 'milletvekili';
    const seatLabelEn = isSenateArchive ? 'senators' : 'MPs';
    return {
      fill: isSenateNoVote
        ? '#E2E8F0'
        : getFillColor(
            pRes.leadingPartyId,
            pRes.partyShares,
            basePRes?.partyShares || {},
            pRes.marginPct,
            pRes.turnout,
            basePRes?.leadingPartyId
          ),
      isLocked,
      telemetry: {
        id: ilId,
        mode: 'parliamentary',
        title: `${pRes.id} · ${pRes.name}`,
        subtitle: isSenateNoVote
          ? lang === 'tr'
            ? 'Bu dönemde senato seçimi yapılmadı'
            : 'No Senate election in this cycle'
          : ilceDrilldownEnabled
          ? lang === 'tr'
            ? `${pRes.mpCount} ${seatLabelTr} · Çift tıkla: ilçeler`
            : `${pRes.mpCount} ${seatLabelEn} · Double-click: districts`
          : `${pRes.mpCount} ${lang === 'tr' ? seatLabelTr : seatLabelEn}`,
        unitBadge: lang === 'tr' ? 'İl' : 'Province',
        registeredVoters: pRes.registeredVoters,
        turnout: pRes.turnout,
        validVotes: pRes.totalValidVotes,
        isLocked,
        leader:
          !isSenateNoVote && partyMap[pRes.leadingPartyId]
            ? {
                shortName: partyMap[pRes.leadingPartyId].shortName,
                color: partyMap[pRes.leadingPartyId].color,
                share: pRes.partyShares[pRes.leadingPartyId] || 0,
              }
            : undefined,
        runnerUp:
          !isSenateNoVote && runner
            ? {
                shortName: runner.shortName,
                color: runner.color,
                share: pRes.partyShares[runner.id] || 0,
              }
            : undefined,
        marginPct: isSenateNoVote ? 0 : pRes.marginPct,
        marginVotes: isSenateNoVote
          ? 0
          : Math.max(
              0,
              (pRes.partyVotes[pRes.leadingPartyId] || 0) -
                (runner ? pRes.partyVotes[runner.id] || 0 : 0)
            ),
        topEntries: isSenateNoVote ? [] : topEntries,
        barEntries,
        mpCount: pRes.mpCount,
        closestChallengerShort: challenger?.shortName,
        closestChallengerColor: challenger?.color,
        votesToFlipLastSeat: challenger ? singleDistrict?.votesToFlipLastSeat : undefined,
        jointListBadges: toJointBadges(pRes.activeJointListPairs),
        ...(isCrossCompare && pFlipped && basePRes
          ? {
              localFlipped: true,
              localRefLabel: compareLabel,
              localPrevWinnerShort:
                compPartyMap[basePRes.leadingPartyId]?.shortName || basePRes.leadingPartyId,
              localPrevWinnerColor: compPartyMap[basePRes.leadingPartyId]?.color || '#94a3b8',
              localWinnerShort: partyMap[pRes.leadingPartyId]?.shortName || pRes.leadingPartyId,
              localWinnerColor: partyMap[pRes.leadingPartyId]?.color || '#64748b',
            }
          : {}),
      },
    };
  };

  const resolveAbroadCountryMapData = (
    countryId: string
  ): { fill: string; isLocked: boolean; telemetry: HoverTelemetryData } | null => {
    const baseC = ABROAD_COUNTRY_BY_ID[countryId];
    if (!baseC) return null;

    if (electionMode === 'presidential') {
      const u = activePresRound.abroadCountryResults[countryId];
      if (!u) return null;
      const leaderColor = candMap[u.leadingCandidateId]?.color || '#64748b';
      const sorted = presCandidates
        .filter((c) => !c.isOther && (u.candidateVotes[c.id] || 0) > 0)
        .sort((a, b) => (u.candidateVotes[b.id] || 0) - (u.candidateVotes[a.id] || 0));
      const barEntries = sorted.map((c) => ({
        id: c.id,
        shortName: c.shortName,
        color: c.color,
        share: u.candidateShares[c.id] || 0,
        votes: u.candidateVotes[c.id] || 0,
      }));
      const topEntries = barEntries.slice(0, 6);
      const isLocked = Boolean(presAbroadCountryOverrides[countryId]?.isLocked);
      return {
        fill: getCustomEntityFill(leaderColor, u.marginPct, u.turnout, undefined, {
          shares: u.candidateShares,
          runnerUpColor: focusColorById[u.runnerUpCandidateId],
        }),
        isLocked,
        telemetry: {
          id: countryId,
          mode: 'presidential',
          title: lang === 'tr' ? baseC.nameTr : baseC.nameEn,
          subtitle: `${presRoundPrefix}${baseC.region}`,
          unitBadge: lang === 'tr' ? 'Yurt Dışı' : 'Abroad',
          registeredVoters: u.registeredVoters,
          turnout: u.turnout,
          validVotes: u.validVotes,
          isLocked,
          leader: sorted[0]
            ? {
                shortName: sorted[0].shortName,
                color: sorted[0].color,
                share: u.candidateShares[sorted[0].id] || 0,
              }
            : undefined,
          runnerUp: sorted[1]
            ? {
                shortName: sorted[1].shortName,
                color: sorted[1].color,
                share: u.candidateShares[sorted[1].id] || 0,
              }
            : undefined,
          marginPct: u.marginPct,
          marginVotes: u.marginVotes,
          topEntries,
          barEntries,
          presRound: effectivePresRoundView,
        },
      };
    }

    const cRes = projection.abroadCountryResults[countryId];
    if (!cRes) return null;
    const sorted = [...parties]
      .filter((p) => !p.isOther && (cRes.partyVotes[p.id] || 0) > 0)
      .sort((a, b) => (cRes.partyVotes[b.id] || 0) - (cRes.partyVotes[a.id] || 0));
    const barEntries = sorted.map((p) => ({
      id: p.id,
      shortName: p.shortName,
      color: p.color,
      share: cRes.partyShares[p.id] || 0,
      votes: cRes.partyVotes[p.id] || 0,
      deltaShare: (cRes.partyShares[p.id] || 0) - (baseC.partyShares[p.id] || 0),
    }));
    const topEntries = barEntries.slice(0, 6);
    const isLocked = Boolean(abroadCountryOverrides[countryId]?.isLocked);
    const runner = sorted[1];
    return {
      fill: getFillColor(
        cRes.leadingPartyId,
        cRes.partyShares,
        baseC.partyShares,
        cRes.marginPct,
        cRes.turnout
      ),
      isLocked,
      telemetry: {
        id: countryId,
        mode: 'parliamentary',
        title: lang === 'tr' ? cRes.nameTr : cRes.nameEn,
        subtitle: cRes.isCustoms
          ? lang === 'tr'
            ? '46 Gümrük Kapısı'
            : '46 Customs Ports'
          : `${lang === 'tr' ? 'Yurt Dışı' : 'Abroad'} · ${cRes.region}`,
        unitBadge: lang === 'tr' ? 'Ülke' : 'Country',
        registeredVoters: cRes.registeredVoters,
        turnout: cRes.turnout,
        validVotes: cRes.validVotes,
        isLocked,
        leader: partyMap[cRes.leadingPartyId]
          ? {
              shortName: partyMap[cRes.leadingPartyId].shortName,
              color: partyMap[cRes.leadingPartyId].color,
              share: cRes.partyShares[cRes.leadingPartyId] || 0,
            }
          : undefined,
        runnerUp: runner
          ? {
              shortName: runner.shortName,
              color: runner.color,
              share: cRes.partyShares[runner.id] || 0,
            }
          : undefined,
        marginPct: cRes.marginPct,
        marginVotes: cRes.marginVotes,
        topEntries,
        barEntries,
      },
    };
  };


  return {
    resolveIlceMapData,
    resolveDistrictMapData,
    resolveProvinceMapData,
    resolveAbroadCountryMapData,
  };
}
