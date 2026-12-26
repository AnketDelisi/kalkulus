import { ARCHIVE_ELECTIONS, ArchiveElectionConfig } from '../../data/archiveRegistry';
import { resolveCandidateLogo } from '../../data/presidentialDefaults';
import type { CustomSelection } from '../../store/storeTypes';
import { hasCustomSelection } from '../../utils/customSelection';
import type {
  ArchiveElectionId,
  ComputedElectionProjection,
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  ElectionMode,
  Language,
  PresidentialRoundView,
} from '../../types/election';
import type {
  InfographicComparisonModel,
  InfographicComparisonRow,
  InfographicComparisonSideRow,
  InfographicConfig,
  InfographicDataModel,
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

function resolvePastFill(
  baseHex: string,
  marginPct: number,
  colorMode: InfographicConfig['mapColorMode'],
  allianceHex?: string
): string {
  const resolvedHex = colorMode === 'alliance' && allianceHex ? allianceHex : baseHex;
  const alpha =
    colorMode === 'margin'
      ? Math.min(0.96, Math.max(0.24, marginPct / 28))
      : colorMode === 'alliance'
      ? 0.88
      : Math.min(0.95, Math.max(0.55, 0.52 + marginPct / 45));
  return blendHex(resolvedHex, alpha);
}

export const COMPARISON_ARCHIVE_OPTIONS: ArchiveElectionId[] = [
  '2023_general',
  '2024_local',
  '2018_general',
  '2019_local',
  '2023_pres_r1',
  '2023_pres_r2',
  '2018_pres',
  '2015_nov',
  '2015_june',
  '2014_local',
  '2011_general',
  '2009_local',
  '2007_general',
  '2002_general',
];

export type ResolvedComparisonArchive =
  | {
      kind: 'presidential';
      cfg: ArchiveElectionConfig;
      proj: ComputedPresidentialProjection;
    }
  | {
      kind: 'parliamentary';
      cfg: ArchiveElectionConfig;
      proj: ComputedElectionProjection;
    };

export function getDefaultComparisonArchiveId(
  mode: ElectionMode,
  activeArchiveId?: string | null
): ArchiveElectionId {
  if (mode === 'local') {
    return activeArchiveId === '2024_local' ? '2019_local' : '2024_local';
  }
  if (mode === 'presidential') {
    return activeArchiveId === '2023_pres_r1' ? '2018_pres' : '2023_pres_r1';
  }
  return activeArchiveId === '2023_general' ? '2018_general' : '2023_general';
}

function getSelectedIlcePredicate(customSelection?: CustomSelection, active?: boolean) {
  if (!active || !customSelection) return () => true;
  const provSet = new Set(customSelection.provinceIds);
  const distSet = new Set(customSelection.districtIds || []);
  const ilceSet = new Set(customSelection.ilceIds);
  return (id: string, ilId?: string, districtId?: string) =>
    ilceSet.has(id) ||
    Boolean(districtId && distSet.has(districtId)) ||
    Boolean(ilId && provSet.has(ilId));
}

export function buildComparisonInfographicModel(params: {
  archiveId: ArchiveElectionId;
  pastResult: ResolvedComparisonArchive;
  currentModel: InfographicDataModel;
  config: InfographicConfig;
  customSelection?: CustomSelection;
  electionMode: ElectionMode;
  lang: Language;
  currentProjection?: ComputedElectionProjection;
  currentLocalProjection?: ComputedLocalProjection;
  currentPresidentialProjection?: ComputedPresidentialProjection;
  presRoundView?: PresidentialRoundView;
}): InfographicComparisonModel {
  const {
    archiveId,
    pastResult,
    currentModel,
    config,
    customSelection,
    electionMode,
    lang,
    currentProjection,
    currentLocalProjection,
    currentPresidentialProjection,
    presRoundView,
  } = params;
  const { cfg } = pastResult;
  const isCustom = config.selectionScope === 'custom' && hasCustomSelection(customSelection);
  const provSet = new Set(isCustom && customSelection ? customSelection.provinceIds : []);
  const distSet = new Set(isCustom && customSelection ? customSelection.districtIds || [] : []);
  const isIlceInSel = getSelectedIlcePredicate(customSelection, isCustom);

  const leftProvinceFillById: Record<string, string> = {};
  const leftDistrictFillById: Record<string, string> = {};
  const leftIlceFillById: Record<string, string> = {};
  const leftPartyColorMap: Record<string, string> = {};
  const leftProvinceSeatMap: Record<
    string,
    { seats: Record<string, number>; votes: Record<string, number> }
  > = {};
  const leftDistrictSeatMap: Record<
    string,
    { seats: Record<string, number>; votes: Record<string, number> }
  > = {};
  const leftHasSeatCircles =
    pastResult.kind === 'parliamentary' && cfg.defaultMode === 'parliamentary';

  const leftProvinceWinner: Record<string, string> = {};
  const leftDistrictWinner: Record<string, string> = {};
  const leftIlceWinner: Record<string, string> = {};
  const leftVotes: Record<string, number> = {};
  const leftPrimary: Record<string, number> = {};
  let leftTotalValid = 0;
  let leftTurnoutReg = 0;
  let leftTurnoutCast = 0;
  let leftTurnoutPct = 0;

  const entityMeta = new Map<
    string,
    { shortName: string; color: string; logoUrl?: string; logoPreserveColors?: boolean }
  >();

  if (pastResult.kind === 'presidential') {
    const partyById = Object.fromEntries(cfg.parties.map((p) => [p.id, p]));
    const cands = cfg.presCandidates ?? [];
    for (const c of cands) {
      const resolved = resolveCandidateLogo(c, partyById);
      entityMeta.set(c.id, {
        shortName: c.shortName,
        color: c.color,
        logoUrl: resolved.logoUrl,
        logoPreserveColors: resolved.logoPreserveColors,
      });
    }

    const r1 = pastResult.proj.round1;
    for (const [ilId, prov] of Object.entries(r1.provinceResults)) {
      const baseHex = entityMeta.get(prov.leadingCandidateId)?.color ?? '#94A3B8';
      const fill = resolvePastFill(baseHex, prov.marginPct, config.mapColorMode);
      leftProvinceWinner[ilId] = prov.leadingCandidateId;
      leftDistrictWinner[ilId] = prov.leadingCandidateId;
      leftProvinceFillById[ilId] = fill;
      leftDistrictFillById[ilId] = fill;
      if (!isCustom || provSet.has(ilId)) {
        leftPrimary[prov.leadingCandidateId] = (leftPrimary[prov.leadingCandidateId] ?? 0) + 1;
      }
    }
    for (const [ilceId, ilce] of Object.entries(r1.ilceResults)) {
      const baseHex = entityMeta.get(ilce.leadingCandidateId)?.color ?? '#94A3B8';
      leftIlceWinner[ilceId] = ilce.leadingCandidateId;
      leftIlceFillById[ilceId] = resolvePastFill(baseHex, ilce.marginPct, config.mapColorMode);
      if (isCustom && isIlceInSel(ilceId, ilce.ilId)) {
        leftTotalValid += ilce.validVotes;
        leftTurnoutReg += ilce.registeredVoters;
        leftTurnoutCast += (ilce.registeredVoters * ilce.turnout) / 100;
        for (const [cid, v] of Object.entries(ilce.candidateVotes)) {
          leftVotes[cid] = (leftVotes[cid] ?? 0) + v;
        }
      }
    }
    if (!isCustom) {
      leftTotalValid = r1.totalValidVotes;
      leftTurnoutPct = r1.turnout;
      for (const s of r1.candidateSummaries) {
        leftVotes[s.candidateId] = s.votes;
      }
    } else if (leftTurnoutReg > 0) {
      leftTurnoutPct = (leftTurnoutCast / leftTurnoutReg) * 100;
    }
  } else {
    const partyById = Object.fromEntries(cfg.parties.map((p) => [p.id, p]));
    const allianceById = Object.fromEntries(cfg.alliances.map((a) => [a.id, a]));
    const getAllianceColor = (partyId: string): string | undefined => {
      const aid = partyById[partyId]?.allianceId;
      return aid ? allianceById[aid]?.color : undefined;
    };

    for (const p of cfg.parties) {
      leftPartyColorMap[p.id] = p.color;
      entityMeta.set(p.id, {
        shortName: p.shortName,
        color: p.color,
        logoUrl: p.logoUrl,
        logoPreserveColors: p.logoPreserveColors,
      });
    }

    const proj = pastResult.proj;
    for (const [ilId, prov] of Object.entries(proj.provinceResults)) {
      if (prov.totalValidVotes <= 0) continue;
      const baseHex = entityMeta.get(prov.leadingPartyId)?.color ?? '#94A3B8';
      leftProvinceWinner[ilId] = prov.leadingPartyId;
      leftProvinceFillById[ilId] = resolvePastFill(
        baseHex,
        prov.marginPct,
        config.mapColorMode,
        getAllianceColor(prov.leadingPartyId)
      );
      if (leftHasSeatCircles && prov.mpCount > 0) {
        leftProvinceSeatMap[ilId] = {
          seats: prov.partySeats,
          votes: prov.partyVotes,
        };
      }
      if (!isCustom) {
        if (electionMode === 'parliamentary' && cfg.defaultMode === 'parliamentary') {
          for (const [pid, s] of Object.entries(prov.partySeats)) {
            leftPrimary[pid] = (leftPrimary[pid] ?? 0) + s;
          }
        } else {
          leftPrimary[prov.leadingPartyId] = (leftPrimary[prov.leadingPartyId] ?? 0) + 1;
        }
      }
    }

    for (const [distId, dist] of Object.entries(proj.districtResults)) {
      if (dist.totalValidVotes <= 0) continue;
      const baseHex = entityMeta.get(dist.leadingPartyId)?.color ?? '#94A3B8';
      leftDistrictWinner[distId] = dist.leadingPartyId;
      leftDistrictFillById[distId] = resolvePastFill(
        baseHex,
        dist.marginPct,
        config.mapColorMode,
        getAllianceColor(dist.leadingPartyId)
      );
      if (leftHasSeatCircles && dist.mpCount > 0) {
        leftDistrictSeatMap[distId] = {
          seats: dist.partySeats,
          votes: dist.totalPartyVotes,
        };
      }
      if (isCustom && (distSet.has(distId) || provSet.has(dist.ilId))) {
        if (electionMode === 'parliamentary' && cfg.defaultMode === 'parliamentary') {
          for (const [pid, s] of Object.entries(dist.partySeats)) {
            leftPrimary[pid] = (leftPrimary[pid] ?? 0) + s;
          }
        }
      }
    }

    for (const [ilceId, ilce] of Object.entries(proj.ilceResults)) {
      if (ilce.validVotes <= 0) continue;
      const baseHex = entityMeta.get(ilce.leadingPartyId)?.color ?? '#94A3B8';
      leftIlceWinner[ilceId] = ilce.leadingPartyId;
      leftIlceFillById[ilceId] = resolvePastFill(
        baseHex,
        ilce.marginPct,
        config.mapColorMode,
        getAllianceColor(ilce.leadingPartyId)
      );
      if (isCustom && isIlceInSel(ilceId, ilce.ilId, ilce.districtId)) {
        leftTotalValid += ilce.validVotes;
        leftTurnoutReg += ilce.registeredVoters;
        leftTurnoutCast += (ilce.registeredVoters * ilce.turnout) / 100;
        for (const [pid, v] of Object.entries(ilce.partyVotes)) {
          leftVotes[pid] = (leftVotes[pid] ?? 0) + v;
        }
      }
    }

    if (!isCustom) {
      leftTotalValid = proj.totalValidVotes;
      leftTurnoutPct = proj.totalTurnout;
      for (const [pid, v] of Object.entries(proj.nationalPartyVotes)) {
        leftVotes[pid] = v;
      }
    } else {
      if (leftTurnoutReg > 0) {
        leftTurnoutPct = (leftTurnoutCast / leftTurnoutReg) * 100;
      }
      if (electionMode !== 'parliamentary' || cfg.defaultMode !== 'parliamentary') {
        for (const ilId of provSet) {
          const w = leftProvinceWinner[ilId];
          if (w) leftPrimary[w] = (leftPrimary[w] ?? 0) + 1;
        }
      }
    }
  }

  // Exact flip count by comparing resolved fill colors on the active map layer
  const layer =
    config.mapLayer === '973_ilce'
      ? '973_ilce'
      : config.mapLayer === '87_district' && electionMode === 'parliamentary'
      ? '87_district'
      : '81_il';

  const leftFillMap =
    layer === '973_ilce'
      ? leftIlceFillById
      : layer === '87_district'
      ? leftDistrictFillById
      : leftProvinceFillById;
  const rightFillMap =
    layer === '973_ilce'
      ? currentModel.ilceFillById
      : layer === '87_district'
      ? currentModel.districtFillById
      : currentModel.provinceFillById;

  const leftWinnerMap =
    layer === '973_ilce'
      ? leftIlceWinner
      : layer === '87_district'
      ? leftDistrictWinner
      : leftProvinceWinner;

  let rightWinnerMap: Record<string, string> | null = null;
  if (electionMode === 'presidential' && currentPresidentialProjection) {
    const activeRound =
      presRoundView === 'round2'
        ? currentPresidentialProjection.round2
        : currentPresidentialProjection.round1;
    rightWinnerMap = {};
    const src = layer === '973_ilce' ? activeRound.ilceResults : activeRound.provinceResults;
    for (const [id, u] of Object.entries(src)) {
      rightWinnerMap[id] = u.leadingCandidateId;
    }
  } else if (electionMode === 'local' && currentLocalProjection) {
    rightWinnerMap = {};
    const src =
      layer === '973_ilce'
        ? currentLocalProjection.ilceResults
        : currentLocalProjection.provinceResults;
    for (const [id, u] of Object.entries(src)) {
      rightWinnerMap[id] = u.winnerPartyId;
    }
  } else if (currentProjection) {
    rightWinnerMap = {};
    if (layer === '973_ilce') {
      for (const [id, u] of Object.entries(currentProjection.ilceResults)) {
        if (u.validVotes > 0) rightWinnerMap[id] = u.leadingPartyId;
      }
    } else if (layer === '87_district') {
      for (const [id, u] of Object.entries(currentProjection.districtResults)) {
        if (u.totalValidVotes > 0) rightWinnerMap[id] = u.leadingPartyId;
      }
    } else {
      for (const [id, u] of Object.entries(currentProjection.provinceResults)) {
        if (u.totalValidVotes > 0) rightWinnerMap[id] = u.leadingPartyId;
      }
    }
  }

  let flippedCount = 0;
  let totalUnits = 0;
  for (const [id, rFill] of Object.entries(rightFillMap)) {
    const lFill = leftFillMap[id];
    if (!lFill || !rFill) continue;
    if (isCustom) {
      if (layer === '81_il' && !provSet.has(id)) continue;
      if (layer === '87_district') {
        const ilId = id.split('-')[0];
        if (!distSet.has(id) && !provSet.has(ilId)) continue;
      }
      if (layer === '973_ilce') {
        const ilId = id.split('-')[0];
        const distId =
          pastResult.kind === 'parliamentary'
            ? pastResult.proj.ilceResults[id]?.districtId
            : undefined;
        if (!isIlceInSel(id, ilId, distId)) continue;
      }
    }
    totalUnits++;
    if (rightWinnerMap) {
      const lWin = leftWinnerMap[id];
      const rWin = rightWinnerMap[id];
      if (lWin && rWin && lWin !== rWin) {
        flippedCount++;
      }
    } else if (lFill.toLowerCase() !== rFill.toLowerCase()) {
      flippedCount++;
    }
  }

  const leftShareMap: Record<string, number> = {};
  if (leftTotalValid > 0) {
    for (const [id, v] of Object.entries(leftVotes)) {
      leftShareMap[id] = (v / leftTotalValid) * 100;
    }
  }

  const rightRowMap = new Map(currentModel.rows.map((r) => [r.id, r]));
  const allIds = new Set<string>([
    ...currentModel.rows.filter((r) => r.id !== 'OTHER').map((r) => r.id),
    ...Object.keys(leftShareMap).filter((id) => id !== 'OTHER' && (leftShareMap[id] ?? 0) >= 2),
  ]);

  const hasPrimaryStat =
    electionMode === 'parliamentary'
      ? cfg.defaultMode === 'parliamentary' &&
        (!isCustom || Boolean(currentModel.customSelectionHasExactSeats))
      : !isCustom || provSet.size > 0;

  const primaryUnitLabel =
    electionMode === 'parliamentary' && cfg.defaultMode === 'parliamentary'
      ? 'MV'
      : lang === 'tr'
      ? 'İl'
      : 'Prov';

  const maxRows = Math.max(4, Math.min(8, config.maxRows ?? 6));
  const mergedRows: InfographicComparisonRow[] = Array.from(allIds)
    .map((id) => {
      const rRow = rightRowMap.get(id);
      const lMeta = entityMeta.get(id);
      const leftShare = leftShareMap[id] ?? 0;
      const rightShare = rRow?.share ?? 0;
      const leftP = hasPrimaryStat ? leftPrimary[id] ?? 0 : undefined;
      const rightP = hasPrimaryStat ? rRow?.primaryStat ?? 0 : undefined;
      return {
        id,
        shortName: rRow?.shortName ?? lMeta?.shortName ?? id,
        color: rRow?.color ?? lMeta?.color ?? '#64748B',
        logoUrl: rRow?.logoUrl ?? lMeta?.logoUrl,
        logoPreserveColors: rRow?.logoPreserveColors ?? lMeta?.logoPreserveColors,
        leftShare,
        rightShare,
        deltaShare: rightShare - leftShare,
        leftPrimary: leftP,
        rightPrimary: rightP,
        deltaPrimary: leftP !== undefined && rightP !== undefined ? rightP - leftP : undefined,
      };
    })
    .sort((a, b) => b.rightShare - a.rightShare || b.leftShare - a.leftShare)
    .slice(0, maxRows);

  const leftRows: InfographicComparisonSideRow[] = Object.keys(leftShareMap)
    .filter((id) => id !== 'OTHER' && (leftShareMap[id] ?? 0) >= 0.5)
    .map((id) => {
      const lMeta = entityMeta.get(id);
      const rRow = rightRowMap.get(id);
      return {
        id,
        shortName: lMeta?.shortName ?? rRow?.shortName ?? id,
        color: lMeta?.color ?? rRow?.color ?? '#64748B',
        logoUrl: lMeta?.logoUrl ?? rRow?.logoUrl,
        logoPreserveColors: lMeta?.logoPreserveColors ?? rRow?.logoPreserveColors,
        share: leftShareMap[id] ?? 0,
        primaryStat: hasPrimaryStat ? leftPrimary[id] ?? 0 : undefined,
      };
    })
    .sort((a, b) => b.share - a.share)
    .slice(0, maxRows)
    .map((row, idx) => ({ ...row, isWinner: idx === 0 }));

  const rightRows: InfographicComparisonSideRow[] = currentModel.rows
    .filter((r) => r.id !== 'OTHER' && r.share >= 0.5)
    .map((r) => {
      const lShare = leftShareMap[r.id] ?? 0;
      const lPrim = hasPrimaryStat ? leftPrimary[r.id] ?? 0 : undefined;
      const rPrim = hasPrimaryStat ? r.primaryStat ?? 0 : undefined;
      return {
        id: r.id,
        shortName: r.shortName,
        color: r.color,
        logoUrl: r.logoUrl,
        logoPreserveColors: r.logoPreserveColors,
        share: r.share,
        primaryStat: rPrim,
        deltaShare: r.share - lShare,
        deltaPrimary: lPrim !== undefined && rPrim !== undefined ? rPrim - lPrim : undefined,
      };
    })
    .sort((a, b) => b.share - a.share)
    .slice(0, maxRows)
    .map((row, idx) => ({ ...row, isWinner: idx === 0 }));

  const leftLabel = lang === 'tr' ? cfg.shortLabelTr : cfg.shortLabelEn;
  const rightLabel = lang === 'tr' ? 'Güncel Projeksiyon' : 'Current Projection';
  const flipUnitLabel =
    layer === '973_ilce'
      ? lang === 'tr'
        ? 'ilçe'
        : 'districts'
      : layer === '87_district'
      ? lang === 'tr'
        ? 'bölge'
        : 'circles'
      : lang === 'tr'
      ? 'il'
      : 'provinces';

  return {
    archiveId,
    leftLabel,
    rightLabel,
    leftTurnoutPct,
    hasPrimaryStat,
    primaryUnitLabel,
    leftProvinceFillById,
    leftDistrictFillById,
    leftIlceFillById,
    leftPartyColorMap,
    leftProvinceSeatMap,
    leftDistrictSeatMap,
    leftHasSeatCircles,
    flippedCount,
    totalUnits,
    flipUnitLabel,
    rows: mergedRows,
    leftRows,
    rightRows,
  };
}

export function getComparisonOptionLabel(id: ArchiveElectionId, lang: Language): string {
  const cfg = ARCHIVE_ELECTIONS[id];
  if (!cfg) return id;
  return lang === 'tr' ? cfg.shortLabelTr : cfg.shortLabelEn;
}
