import { describe, expect, it } from 'vitest';
import {
  getCachedBaseline,
  getCachedLocalBaseline,
  getCachedPresidentialEmpiricalData,
  loadLocalBaseline,
} from '../../data/baselineCache';
import { DEFAULT_PARTIES } from '../../data/defaultParties';
import {
  DEFAULT_CANDIDATE_TICKET_SPLITS,
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  buildDefaultPresidentialR2Dynamics,
  buildDefaultTransferMatrix,
  deriveCandidateSharesFromParties,
} from '../../data/presidentialDefaults';
import { DEFAULT_TARGET_SHARES } from '../../store/storeHelpers';
import { useElectionStore } from '../../store/useElectionStore';
import { computePresidentialProjection } from '../presidential';
import { runMultiLayerProjection } from '../swing';

describe('Wave 1 P0 regression suite', () => {
  it('local_50_50 and local_50_30_20 avoid CHP/YENI double-counting and preserve absent minor parties', async () => {
    await useElectionStore.getState().initBaselines();
    const loc50 = getCachedLocalBaseline('local_50_50');
    const loc3w = await loadLocalBaseline('local_50_30_20');

    // In local_50_50, CHP+YENI should sit between 2023 (25.34%) and 2024 (34.77%), NOT 36.99%
    const sum50 = (loc50.nationalBaseShares.CHP ?? 0) + (loc50.nationalBaseShares.YENI ?? 0);
    expect(sum50).toBeGreaterThan(27);
    expect(sum50).toBeLessThan(32.5);
    expect(loc50.nationalBaseShares.AKP).toBeGreaterThan(32);

    // In local_50_30_20, CHP should not be inflated 3.2x (should be ~2-3.5%, not 9.28%)
    expect(loc3w.nationalBaseShares.CHP ?? 0).toBeLessThan(4.0);
    expect(loc3w.nationalBaseShares.YENI ?? 0).toBeGreaterThan(24.0);
    // Absent parties in 2019 & 2023 should not be halved from 2024 levels
    expect(loc3w.nationalBaseShares.DEVA ?? 0).toBeGreaterThan(0.35);
    expect(loc3w.nationalBaseShares.DP ?? 0).toBeGreaterThan(0.22);
    expect(loc3w.nationalBaseShares.HUDAPAR ?? 0).toBeGreaterThan(0.55);
  });

  it('DEFAULT_CANDIDATE_TICKET_SPLITS column sums equal 1.00 for every party', () => {
    const colSums: Record<string, number> = {};
    for (const splitMap of Object.values(DEFAULT_CANDIDATE_TICKET_SPLITS)) {
      for (const [pid, w] of Object.entries(splitMap)) {
        colSums[pid] = (colSums[pid] ?? 0) + w;
      }
    }
    for (const [, sum] of Object.entries(colSums)) {
      expect(sum).toBeCloseTo(1.0, 6);
    }
  });

  it('presidential engine respects backingPartyIds reassignments, buffPreserveNational, and locked provinces', async () => {
    await useElectionStore.getState().initBaselines();
    const baseline = getCachedBaseline('blended_90_10', null);
    const empiricalData = getCachedPresidentialEmpiricalData();
    const targetShares = deriveCandidateSharesFromParties(
      DEFAULT_PRESIDENTIAL_CANDIDATES,
      DEFAULT_TARGET_SHARES
    );
    const transferMatrix = buildDefaultTransferMatrix(
      DEFAULT_PRESIDENTIAL_CANDIDATES,
      'imamoglu',
      'erdogan'
    );
    const round2Dynamics = buildDefaultPresidentialR2Dynamics(DEFAULT_PRESIDENTIAL_CANDIDATES);

    // 1. Reassigning MHP from erdogan -> dervisoglu must move Çankırı shares meaningfully
    const baseProj = computePresidentialProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      candidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
      swingMode: 'corridor',
      candidateTargetShares: targetShares,
      targetTurnout: baseline.nationalBaseTurnout,
      voterScaleFactor: 1,
      abroadConfig: baseline.abroad,
      provinceOverrides: {},
      ilceOverrides: {},
      transferMatrix,
      round2Dynamics,
      referencePartyWeights: DEFAULT_TARGET_SHARES,
      empiricalData,
    });

    const mhpMovedCands = DEFAULT_PRESIDENTIAL_CANDIDATES.map((c) => {
      if (c.id === 'erdogan') return { ...c, backingPartyIds: c.backingPartyIds.filter((p) => p !== 'MHP') };
      if (c.id === 'dervisoglu') return { ...c, backingPartyIds: [...c.backingPartyIds, 'MHP'] };
      return c;
    });
    const movedProj = computePresidentialProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      candidates: mhpMovedCands,
      swingMode: 'corridor',
      candidateTargetShares: targetShares,
      targetTurnout: baseline.nationalBaseTurnout,
      voterScaleFactor: 1,
      abroadConfig: baseline.abroad,
      provinceOverrides: {},
      ilceOverrides: {},
      transferMatrix,
      round2Dynamics,
      referencePartyWeights: DEFAULT_TARGET_SHARES,
      empiricalData,
    });
    expect(movedProj.round1.provinceResults['18'].candidateShares.dervisoglu).toBeGreaterThan(
      baseProj.round1.provinceResults['18'].candidateShares.dervisoglu + 5
    );

    // 2. buffPreserveNational keeps national shares within 0.05 pp of targets under regional buff
    const buffProj = computePresidentialProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      candidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
      swingMode: 'corridor',
      candidateTargetShares: targetShares,
      targetTurnout: baseline.nationalBaseTurnout,
      voterScaleFactor: 1,
      abroadConfig: baseline.abroad,
      provinceOverrides: {},
      ilceOverrides: {},
      localBuffs: [
        {
          id: 'test_marmara',
          enabled: true,
          mode: 'presidential',
          unitType: 'region',
          unitId: 'Marmara',
          targetId: 'imamoglu',
          sourceId: null,
          effectType: 'multiplier',
          multiplier: 1.4,
          bonusPp: 0,
          label: 'test',
        },
      ],
      buffPreserveNational: true,
      transferMatrix,
      round2Dynamics,
      referencePartyWeights: DEFAULT_TARGET_SHARES,
      empiricalData,
    });
    const actualImamoglu =
      buffProj.round1.candidateSummaries.find((s) => s.candidateId === 'imamoglu')?.share ?? 0;
    expect(Math.abs(actualImamoglu - targetShares.imamoglu)).toBeLessThan(0.05);

    // 3. Locked province is not overwritten by localBuffs
    const lockedProj = computePresidentialProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      candidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
      swingMode: 'corridor',
      candidateTargetShares: targetShares,
      targetTurnout: baseline.nationalBaseTurnout,
      voterScaleFactor: 1,
      abroadConfig: baseline.abroad,
      provinceOverrides: {
        '06': {
          isLocked: true,
          partyShares: { imamoglu: 55, erdogan: 30, dervisoglu: 5, erbakan: 4, agiralioglu: 3, kilicdaroglu: 2, other: 1 },
        },
      },
      ilceOverrides: {},
      localBuffs: [
        {
          id: 'test_ank_erd',
          enabled: true,
          mode: 'presidential',
          unitType: 'province',
          unitId: '06',
          targetId: 'erdogan',
          sourceId: null,
          effectType: 'multiplier',
          multiplier: 1.8,
          bonusPp: 0,
          label: 'test',
        },
      ],
      buffPreserveNational: false,
      transferMatrix,
      round2Dynamics,
      referencePartyWeights: DEFAULT_TARGET_SHARES,
      empiricalData,
    });
    expect(lockedProj.round1.provinceResults['06'].candidateShares.imamoglu).toBeCloseTo(55, 0);
    expect(lockedProj.round1.provinceResults['06'].candidateShares.erdogan).toBeCloseTo(30, 0);
  });

  it('does not chop authentic 2023 BBP strongholds via minorOutlierCap', async () => {
    await useElectionStore.getState().initBaselines();
    const baseline = getCachedBaseline('blended_90_10', null);
    const proj = runMultiLayerProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'corridor',
      dhondtMode: '2022_separate',
      thresholdPct: 7,
      nationalTargetShares: { ...DEFAULT_TARGET_SHARES },
      nationalTargetTurnout: baseline.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: baseline.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
      localBuffs: [],
    });
    expect(proj.ilceResults['58-sarkisla'].partyShares.BBP).toBeGreaterThan(15);
  });
});
