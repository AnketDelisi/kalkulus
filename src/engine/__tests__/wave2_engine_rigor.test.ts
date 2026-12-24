import { describe, expect, it } from 'vitest';
import {
  ensurePresidentialEmpiricalData,
  getCachedBaseline,
  getCachedPresidentialEmpiricalData,
} from '../../data/baselineCache';
import { DEFAULT_PARTIES } from '../../data/defaultParties';
import { DEFAULT_LOCAL_BUFFS } from '../../data/localBuffDefaults';
import {
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  buildDefaultPresidentialR2Dynamics,
  buildDefaultTransferMatrix,
  deriveCandidateSharesFromParties,
} from '../../data/presidentialDefaults';
import { DEFAULT_TARGET_SHARES } from '../../store/storeHelpers';
import { useElectionStore } from '../../store/useElectionStore';
import { getPartyCorridorAffinity } from '../corridorFlow';
import { computePresidentialProjection } from '../presidential';
import { runMultiLayerProjection } from '../swing';

describe('Wave 2 engine rigor & invariant suite', () => {
  it('unlocked-residual IPF raking hits national targets and buffPreserveNational holds with a locked ilçe', async () => {
    await useElectionStore.getState().initBaselines();
    const baseline = getCachedBaseline('blended_90_10', null);

    const rawTargetShares: Record<string, number> = {
      ...DEFAULT_TARGET_SHARES,
      YENI: 31.0,
      AKP: 31.0,
      MHP: 8.0,
    };
    const rawSum = Object.values(rawTargetShares).reduce((a, b) => a + b, 0);
    const targetShares: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawTargetShares)) {
      targetShares[k] = (v / rawSum) * 100;
    }

    const proj = runMultiLayerProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 7,
      nationalTargetShares: targetShares,
      nationalTargetTurnout: baseline.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: { ...baseline.abroad, partyShares: { ...baseline.abroad.partyShares } },
      ilceOverrides: {
        '34-kadikoy': {
          isLocked: true,
          partyShares: { ...DEFAULT_TARGET_SHARES, YENI: 72, AKP: 10, CHP: 4 },
        },
      },
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
      localBuffs: DEFAULT_LOCAL_BUFFS,
      buffPreserveNational: true,
    });

    expect(proj.ilceResults['34-kadikoy'].isLocked).toBe(true);
    expect(Math.abs(proj.nationalPartyShares.YENI - targetShares.YENI)).toBeLessThan(0.2);
    expect(Math.abs(proj.nationalPartyShares.AKP - targetShares.AKP)).toBeLessThan(0.2);
    expect(Math.abs(proj.nationalPartyShares.MHP - targetShares.MHP)).toBeLessThan(0.2);
  });

  it('strictly conserves integer votes across all 973 ilçeler in Parliamentary and Presidential R1', async () => {
    await useElectionStore.getState().initBaselines();
    await ensurePresidentialEmpiricalData();
    const baseline = getCachedBaseline('blended_90_10', null);

    const parlProj = runMultiLayerProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'corridor',
      dhondtMode: '2022_separate',
      thresholdPct: 7,
      nationalTargetShares: { ...DEFAULT_TARGET_SHARES },
      nationalTargetTurnout: baseline.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: { ...baseline.abroad, partyShares: { ...baseline.abroad.partyShares } },
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });

    const parlIlces = Object.values(parlProj.ilceResults);
    expect(parlIlces.length).toBe(973);
    for (const u of parlIlces) {
      const partySum = Object.values(u.partyVotes).reduce((a, b) => a + b, 0);
      expect(partySum).toBe(u.validVotes);
    }

    const candTargets = deriveCandidateSharesFromParties(
      DEFAULT_PRESIDENTIAL_CANDIDATES,
      DEFAULT_TARGET_SHARES
    );
    const presProj = computePresidentialProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      candidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
      swingMode: 'corridor',
      candidateTargetShares: candTargets,
      targetTurnout: baseline.nationalBaseTurnout,
      voterScaleFactor: 1,
      abroadConfig: { ...baseline.abroad, partyShares: { ...baseline.abroad.partyShares } },
      provinceOverrides: {},
      ilceOverrides: {},
      abroadCountryOverrides: {},
      transferMatrix: buildDefaultTransferMatrix(
        DEFAULT_PRESIDENTIAL_CANDIDATES,
        'imamoglu',
        'erdogan'
      ),
      round2Dynamics: buildDefaultPresidentialR2Dynamics(DEFAULT_PRESIDENTIAL_CANDIDATES),
      referencePartyWeights: DEFAULT_TARGET_SHARES,
      empiricalData: getCachedPresidentialEmpiricalData(),
    });

    const r1Ilces = Object.values(presProj.round1.ilceResults);
    expect(r1Ilces.length).toBe(973);
    for (const u of r1Ilces) {
      const candSum = Object.values(u.candidateVotes).reduce((a, b) => a + b, 0);
      expect(candSum).toBe(u.validVotes);
    }
  });

  it('redistributes abroad votes across districts using post-turnout domestic valid votes (Law 2839)', async () => {
    await useElectionStore.getState().initBaselines();
    const baseline = getCachedBaseline('blended_90_10', null);

    const baseProj = runMultiLayerProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 7,
      nationalTargetShares: { ...DEFAULT_TARGET_SHARES },
      nationalTargetTurnout: baseline.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: { ...baseline.abroad, partyShares: { ...baseline.abroad.partyShares } },
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });

    const boostedProj = runMultiLayerProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 7,
      nationalTargetShares: { ...DEFAULT_TARGET_SHARES },
      nationalTargetTurnout: baseline.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: { ...baseline.abroad, partyShares: { ...baseline.abroad.partyShares } },
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
      provinceTurnoutMultipliers: {
        '34': Object.fromEntries(DEFAULT_PARTIES.map((p) => [p.id, 1.5])),
      },
    });

    const baseIstAbroad = Object.values(baseProj.districtResults)
      .filter((d) => d.ilId === '34')
      .reduce((s, d) => s + d.abroadValidVotesAdded, 0);
    const boostedIstAbroad = Object.values(boostedProj.districtResults)
      .filter((d) => d.ilId === '34')
      .reduce((s, d) => s + d.abroadValidVotesAdded, 0);

    expect(boostedIstAbroad).toBeGreaterThan(baseIstAbroad);

    const ist1 = boostedProj.districtResults['34-1'];
    const ist1Domestic = ist1.domesticValidVotes;
    const totalDom = boostedProj.domesticValidVotes;
    const expectedShare = totalDom > 0 ? ist1Domestic / totalDom : 0;
    const actualShare =
      boostedProj.abroadValidVotes > 0
        ? ist1.abroadValidVotesAdded / boostedProj.abroadValidVotes
        : 0;
    expect(Math.abs(actualShare - expectedShare)).toBeLessThan(0.001);
  });

  it('corridor affinity kernel preserves ideological ordering and drains 0% target parties cleanly', async () => {
    expect(getPartyCorridorAffinity('YENI', 'AKP')).toBeGreaterThan(
      getPartyCorridorAffinity('YENI', 'MHP')
    );
    expect(getPartyCorridorAffinity('YRP', 'CHP')).toBeGreaterThan(
      getPartyCorridorAffinity('YRP', 'DEM')
    );
    expect(getPartyCorridorAffinity('CUSTOM_A', 'CUSTOM_B')).toBeLessThan(
      getPartyCorridorAffinity('AKP', 'CHP')
    );

    await useElectionStore.getState().initBaselines();
    const baseline = getCachedBaseline('blended_90_10', null);
    const targetShares: Record<string, number> = {
      ...DEFAULT_TARGET_SHARES,
      MHP: 0,
      AKP: (DEFAULT_TARGET_SHARES.AKP ?? 33) + (DEFAULT_TARGET_SHARES.MHP ?? 8),
    };

    const proj = runMultiLayerProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'corridor',
      dhondtMode: '2022_separate',
      thresholdPct: 7,
      nationalTargetShares: targetShares,
      nationalTargetTurnout: baseline.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: { ...baseline.abroad, partyShares: { ...baseline.abroad.partyShares } },
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });

    expect(proj.nationalPartyShares.MHP).toBeLessThan(0.05);
  });

  it('caps Presidential R2 votes at registeredVoters for all domestic ilçeler and non-customs abroad countries', async () => {
    await useElectionStore.getState().initBaselines();
    await ensurePresidentialEmpiricalData();
    const baseline = getCachedBaseline('blended_90_10', null);
    const candTargets = deriveCandidateSharesFromParties(
      DEFAULT_PRESIDENTIAL_CANDIDATES,
      DEFAULT_TARGET_SHARES
    );
    const r2Dyn = buildDefaultPresidentialR2Dynamics(DEFAULT_PRESIDENTIAL_CANDIDATES);
    r2Dyn.abroadRound2TurnoutMultiplier = 1.5;

    const presProj = computePresidentialProjection({
      baseline,
      parties: DEFAULT_PARTIES,
      candidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
      swingMode: 'corridor',
      candidateTargetShares: candTargets,
      targetTurnout: baseline.nationalBaseTurnout,
      voterScaleFactor: 1,
      abroadConfig: { ...baseline.abroad, partyShares: { ...baseline.abroad.partyShares } },
      provinceOverrides: {},
      ilceOverrides: {},
      abroadCountryOverrides: {},
      transferMatrix: buildDefaultTransferMatrix(
        DEFAULT_PRESIDENTIAL_CANDIDATES,
        'imamoglu',
        'erdogan'
      ),
      round2Dynamics: r2Dyn,
      referencePartyWeights: DEFAULT_TARGET_SHARES,
      empiricalData: getCachedPresidentialEmpiricalData(),
    });

    expect(presProj.round2).not.toBeNull();
    for (const u of Object.values(presProj.round2!.ilceResults)) {
      expect(u.validVotes).toBeLessThanOrEqual(u.registeredVoters);
      expect(u.turnout).toBeLessThanOrEqual(100);
    }
    for (const c of Object.values(presProj.round2!.abroadCountryResults)) {
      if (c.id === 'gumruk' || c.registeredVoters <= 0) continue;
      expect(c.validVotes).toBeLessThanOrEqual(c.registeredVoters);
      expect(c.turnout).toBeLessThanOrEqual(100);
    }
  });
});
