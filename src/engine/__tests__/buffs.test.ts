import { beforeAll, describe, expect, it } from 'vitest';
import baseline2023Raw from '../../data/baseline2023.json';
import { getCachedLocalBaseline } from '../../data/baselineCache';
import { DEFAULT_ALLIANCES, DEFAULT_PARTIES } from '../../data/defaultParties';
import {
  DEFAULT_PRESIDENTIAL_CANDIDATES,
  buildDefaultPresidentialR2Dynamics,
  buildDefaultTransferMatrix,
} from '../../data/presidentialDefaults';
import { DEFAULT_LOCAL_ALLIANCE_RULES } from '../../data/local2024Winners';
import { buildDefaultLocalDefectionConfig } from '../../data/localDefections';
import { buildDefaultLocalIncumbencyConfig } from '../../data/localIncumbencyDefaults';
import { useElectionStore } from '../../store/useElectionStore';
import type { BaselineDataset, LocalBuffRule } from '../../types/election';
import { applyLocalBuffsToShares, resolveMatchingBuffs } from '../buffs';
import { computeLocalProjection } from '../local';
import { computePresidentialProjection } from '../presidential';
import { runMultiLayerProjection } from '../swing';

const baseline2023 = baseline2023Raw as unknown as BaselineDataset;
const DEFAULT_TARGET_SHARES: Record<string, number> = {
  AKP: 35,
  CHP: 26,
  MHP: 10,
  IYI: 9,
  DEM: 9,
  YRP: 3,
  ZP: 2,
  TIP: 2,
  BBP: 1,
  A: 1,
  OTHER: 2,
};

describe('Local Buff System (Yerel Güç / Buff)', () => {
  beforeAll(async () => {
    await useElectionStore.getState().initBaselines();
  });
  it('applyLocalBuffsToShares handles proportional drain and explicit donor transfer', () => {
    const base = { AKP: 35, CHP: 30, MHP: 10, DEM: 10, IYI: 10, OTHER: 5 };
    const entities = Object.keys(base);

    const propBuff: LocalBuffRule = {
      id: 'b1',
      enabled: true,
      mode: 'parliamentary',
      unitType: 'province',
      unitId: '26',
      targetId: 'CHP',
      sourceId: null,
      bonusPp: 5,
    };

    const afterProp = applyLocalBuffsToShares(base, [propBuff], entities);
    expect(afterProp.CHP).toBeCloseTo(35, 6);
    expect(afterProp.AKP).toBeLessThan(35);
    const propSum = Object.values(afterProp).reduce((a, b) => a + b, 0);
    expect(propSum).toBeCloseTo(100, 6);

    const donorBuff: LocalBuffRule = {
      id: 'b2',
      enabled: true,
      mode: 'parliamentary',
      unitType: 'province',
      unitId: '26',
      targetId: 'CHP',
      sourceId: 'AKP',
      bonusPp: 4,
    };

    const afterDonor = applyLocalBuffsToShares(base, [donorBuff], entities);
    expect(afterDonor.CHP).toBeCloseTo(34, 6);
    expect(afterDonor.AKP).toBeCloseTo(31, 6);
    expect(afterDonor.MHP).toBeCloseTo(10, 6);
    expect(afterDonor.IYI).toBeCloseTo(10, 6);

    const negativeBuff: LocalBuffRule = {
      id: 'b3',
      enabled: true,
      mode: 'parliamentary',
      unitType: 'province',
      unitId: '26',
      targetId: 'AKP',
      sourceId: 'CHP',
      bonusPp: -3,
    };
    const afterNeg = applyLocalBuffsToShares(base, [negativeBuff], entities);
    expect(afterNeg.AKP).toBeCloseTo(32, 6);
    expect(afterNeg.CHP).toBeCloseTo(33, 6);
  });

  it('resolveMatchingBuffs filters by mode, enabled flag, and province/district/ilce hierarchy', () => {
    const buffs: LocalBuffRule[] = [
      {
        id: 'p1',
        enabled: true,
        mode: 'parliamentary',
        unitType: 'province',
        unitId: '26',
        targetId: 'CHP',
        bonusPp: 4,
      },
      {
        id: 'd1',
        enabled: true,
        mode: 'parliamentary',
        unitType: 'district',
        unitId: '34-1',
        targetId: 'CHP',
        bonusPp: 2,
      },
      {
        id: 'disabled',
        enabled: false,
        mode: 'parliamentary',
        unitType: 'province',
        unitId: '26',
        targetId: 'AKP',
        bonusPp: 5,
      },
      {
        id: 'pres',
        enabled: true,
        mode: 'presidential',
        unitType: 'province',
        unitId: '26',
        targetId: 'imamoglu',
        bonusPp: 4,
      },
    ];

    const matched26 = resolveMatchingBuffs(buffs, 'parliamentary', '26', '26-1', '2601');
    expect(matched26.map((b) => b.id)).toEqual(['p1']);

    const matchedPres26 = resolveMatchingBuffs(buffs, 'presidential', '26', undefined, '2601');
    expect(matchedPres26.map((b) => b.id)).toEqual(['pres']);
  });

  it('cascades Parliamentary province buff to unlocked ilceler while respecting hard ilce locks', () => {
    const prov26Ilceler = baseline2023.ilceler.filter((i) => i.ilId === '26');
    expect(prov26Ilceler.length).toBeGreaterThan(1);
    const lockedIlce = prov26Ilceler[0];
    const unlockedIlce = prov26Ilceler[1];

    const common = {
      baseline: baseline2023,
      parties: DEFAULT_PARTIES,
      alliances: DEFAULT_ALLIANCES,
      swingMode: 'proportional' as const,
      dhondtMode: '2022_separate' as const,
      thresholdPct: 7.0,
      nationalTargetShares: DEFAULT_TARGET_SHARES,
      nationalTargetTurnout: baseline2023.nationalBaseTurnout,
      nationalVoterScaleFactor: 1.0,
      abroadConfig: baseline2023.abroad,
      provinceOverrides: {},
      districtOverrides: {},
      ilceOverrides: {
        [lockedIlce.id]: {
          isLocked: true,
          partyShares: { ...lockedIlce.partyShares },
        },
      },
      jointListRules: [],
    };

    const withoutBuff = runMultiLayerProjection({ ...common, localBuffs: [] });
    const withBuff = runMultiLayerProjection({
      ...common,
      localBuffs: [
        {
          id: 'esk-chp',
          enabled: true,
          mode: 'parliamentary',
          unitType: 'province',
          unitId: '26',
          targetId: 'CHP',
          sourceId: 'AKP',
          bonusPp: 6,
        },
      ],
    });

    // Unlocked ilce receives the +6pp CHP / -6pp AKP buff
    const chpBefore = withoutBuff.ilceResults[unlockedIlce.id].partyShares.CHP;
    const chpAfter = withBuff.ilceResults[unlockedIlce.id].partyShares.CHP;
    expect(chpAfter - chpBefore).toBeGreaterThan(4.5);

    // Locked ilce ignores the buff
    expect(withBuff.ilceResults[lockedIlce.id].partyShares.CHP).toBeCloseTo(
      withoutBuff.ilceResults[lockedIlce.id].partyShares.CHP,
      6
    );
  });

  it('applies Presidential province buff in Round 1 and propagates to Round 2', () => {
    const candidateTargetShares = {
      imamoglu: 38.0,
      erdogan: 38.0,
      dervisoglu: 8.0,
      erbakan: 6.0,
      agiralioglu: 5.0,
      kilicdaroglu: 3.0,
      other: 2.0,
    };
    const transferMatrix = buildDefaultTransferMatrix(
      DEFAULT_PRESIDENTIAL_CANDIDATES,
      'imamoglu',
      'erdogan'
    );
    const round2Dynamics = buildDefaultPresidentialR2Dynamics(DEFAULT_PRESIDENTIAL_CANDIDATES);

    const common = {
      baseline: baseline2023,
      parties: DEFAULT_PARTIES,
      candidates: DEFAULT_PRESIDENTIAL_CANDIDATES,
      swingMode: 'proportional' as const,
      candidateTargetShares,
      targetTurnout: baseline2023.nationalBaseTurnout,
      voterScaleFactor: 1.0,
      abroadConfig: baseline2023.abroad,
      provinceOverrides: {},
      ilceOverrides: {},
      transferMatrix,
      round2Dynamics,
      referencePartyWeights: DEFAULT_TARGET_SHARES,
    };

    const basePres = computePresidentialProjection({ ...common, localBuffs: [] });
    const buffedPres = computePresidentialProjection({
      ...common,
      localBuffs: [
        {
          id: 'pres-06',
          enabled: true,
          mode: 'presidential',
          unitType: 'province',
          unitId: '06',
          targetId: 'imamoglu',
          sourceId: 'erdogan',
          bonusPp: 5,
        },
      ],
    });

    expect(buffedPres.round1.provinceResults['06'].candidateShares.imamoglu).toBeGreaterThan(
      basePres.round1.provinceResults['06'].candidateShares.imamoglu + 4
    );
    expect(buffedPres.round2.provinceResults['06'].candidateShares.imamoglu).toBeGreaterThan(
      basePres.round2.provinceResults['06'].candidateShares.imamoglu
    );
  });

  it('applies Local ilce buff inside computeLocalProjection', () => {
    const localBase = getCachedLocalBaseline('2024_local');
    const targetIlce = localBase.ilceler[0];
    const common = {
      baseline: localBase,
      parties: DEFAULT_PARTIES,
      swingMode: 'proportional' as const,
      localProvinceMode: 'merkez_ilce' as const,
      targetShares: DEFAULT_TARGET_SHARES,
      targetTurnout: localBase.nationalBaseTurnout,
      voterScaleFactor: 1.0,
      provinceOverrides: {},
      ilceOverrides: {},
      localAllianceRules: DEFAULT_LOCAL_ALLIANCE_RULES,
      localIncumbency: buildDefaultLocalIncumbencyConfig(),
      localDefections: buildDefaultLocalDefectionConfig(),
    };

    const before = computeLocalProjection({ ...common, localBuffs: [] });
    const after = computeLocalProjection({
      ...common,
      localBuffs: [
        {
          id: 'loc-ilce',
          enabled: true,
          mode: 'local',
          unitType: 'ilce',
          unitId: targetIlce.id,
          targetId: 'CHP',
          sourceId: null,
          bonusPp: 7,
        },
      ],
    });

    expect(after.ilceResults[targetIlce.id].partyShares.CHP).toBeGreaterThan(
      before.ilceResults[targetIlce.id].partyShares.CHP + 5
    );
  });

  it('supports store CRUD, Undo/Redo, and JSON export/import round-trip for localBuffs', () => {
    const store = useElectionStore.getState();
    store.resetAllToBaseline();

    const initialCount = useElectionStore.getState().localBuffs.length;
    expect(initialCount).toBeGreaterThanOrEqual(17);

    const beforeChp26 = useElectionStore.getState().projection.provinceResults['26'].partyShares.CHP;

    store.addLocalBuff({
      enabled: true,
      mode: 'parliamentary',
      unitType: 'province',
      unitId: '26',
      targetId: 'CHP',
      sourceId: 'AKP',
      bonusPp: 4,
      label: 'Eskişehir test buff',
    });

    const added = useElectionStore.getState().localBuffs;
    expect(added.length).toBe(initialCount + 1);
    const created = added.find((b) => b.label === 'Eskişehir test buff')!;
    expect(created).toBeDefined();
    const buffId = created.id;
    expect(useElectionStore.getState().projection.provinceResults['26'].partyShares.CHP).toBeGreaterThan(
      beforeChp26 + 3
    );

    // Toggle off
    useElectionStore.getState().toggleLocalBuff(buffId);
    expect(useElectionStore.getState().localBuffs.find((b) => b.id === buffId)?.enabled).toBe(false);
    expect(useElectionStore.getState().projection.provinceResults['26'].partyShares.CHP).toBeCloseTo(
      beforeChp26,
      5
    );

    // Undo toggle -> back on
    useElectionStore.getState().undo();
    expect(useElectionStore.getState().localBuffs.find((b) => b.id === buffId)?.enabled).toBe(true);

    // Export & Import round-trip
    const exported = useElectionStore.getState().exportScenarioJson();
    useElectionStore.getState().removeLocalBuff(buffId);
    expect(useElectionStore.getState().localBuffs.some((b) => b.id === buffId)).toBe(false);

    const ok = useElectionStore.getState().importScenarioJson(exported);
    expect(ok).toBe(true);
    expect(useElectionStore.getState().localBuffs.find((b) => b.id === buffId)?.label).toBe(
      'Eskişehir test buff'
    );

    // Clean up
    useElectionStore.getState().resetAllToBaseline();
  });

  it('applies odds-ratio multiplier math with zero-safety, bounds, donor transfer, and sum-to-100', () => {
    const base = { AKP: 40, CHP: 20, MHP: 10, DEM: 10, IYI: 10, ZERO: 0, OTHER: 10 };
    const entities = Object.keys(base);

    // Proportional odds-ratio multiplier: p' = (p*m) / (p*m + (1-p))
    const multBuff: LocalBuffRule = {
      id: 'm1',
      enabled: true,
      mode: 'parliamentary',
      unitType: 'province',
      unitId: '34',
      targetId: 'CHP',
      sourceId: null,
      effectType: 'multiplier',
      multiplier: 1.5,
      bonusPp: 0,
    };
    const expectedChp = ((0.2 * 1.5) / (0.2 * 1.5 + 0.8)) * 100; // 27.2727...
    const afterMult = applyLocalBuffsToShares(base, [multBuff], entities);
    expect(afterMult.CHP).toBeCloseTo(expectedChp, 5);
    expect(afterMult.ZERO).toBeCloseTo(0, 6);
    expect(afterMult.AKP).toBeLessThan(40);
    expect(Object.values(afterMult).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);

    // Zero-safety: 0% party stays strictly 0% even with large multiplier
    const zeroBuff: LocalBuffRule = {
      ...multBuff,
      id: 'm_zero',
      targetId: 'ZERO',
      multiplier: 2.5,
    };
    const afterZero = applyLocalBuffsToShares(base, [zeroBuff], entities);
    expect(afterZero.ZERO).toBe(0);
    expect(afterZero.AKP).toBeCloseTo(40, 6);

    // Upper-bound safety (< 100%)
    const bigBuff: LocalBuffRule = {
      ...multBuff,
      id: 'm_big',
      targetId: 'AKP',
      multiplier: 4.0,
    };
    const afterBig = applyLocalBuffsToShares({ AKP: 95, CHP: 5 }, [bigBuff], ['AKP', 'CHP']);
    expect(afterBig.AKP).toBeLessThan(100);
    expect(afterBig.AKP).toBeGreaterThan(95);
    expect(afterBig.AKP + afterBig.CHP).toBeCloseTo(100, 6);

    // Donor transfer with multiplier
    const donorMult: LocalBuffRule = {
      ...multBuff,
      id: 'm_donor',
      targetId: 'CHP',
      sourceId: 'AKP',
      multiplier: 1.5,
    };
    const afterDonor = applyLocalBuffsToShares(base, [donorMult], entities);
    const delta = expectedChp - 20;
    expect(afterDonor.CHP).toBeCloseTo(expectedChp, 5);
    expect(afterDonor.AKP).toBeCloseTo(40 - delta, 5);
    expect(afterDonor.MHP).toBeCloseTo(10, 6);
    expect(Object.values(afterDonor).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);
  });

  it('cascades 7-region buffs in order region -> province -> district -> ilce', () => {
    const buffs: LocalBuffRule[] = [
      {
        id: 'i1',
        enabled: true,
        mode: 'parliamentary',
        unitType: 'ilce',
        unitId: '61-ortahisar',
        targetId: 'CHP',
        effectType: 'multiplier',
        multiplier: 1.1,
        bonusPp: 0,
      },
      {
        id: 'd1',
        enabled: true,
        mode: 'parliamentary',
        unitType: 'district',
        unitId: '61',
        targetId: 'CHP',
        effectType: 'multiplier',
        multiplier: 1.1,
        bonusPp: 0,
      },
      {
        id: 'p1',
        enabled: true,
        mode: 'parliamentary',
        unitType: 'province',
        unitId: '61',
        targetId: 'CHP',
        effectType: 'multiplier',
        multiplier: 1.1,
        bonusPp: 0,
      },
      {
        id: 'r1',
        enabled: true,
        mode: 'parliamentary',
        unitType: 'region',
        unitId: 'Karadeniz',
        targetId: 'CHP',
        effectType: 'multiplier',
        multiplier: 1.3,
        bonusPp: 0,
      },
      {
        id: 'r_neutral',
        enabled: true,
        mode: 'parliamentary',
        unitType: 'region',
        unitId: 'Karadeniz',
        targetId: 'AKP',
        effectType: 'multiplier',
        multiplier: 1.0,
        bonusPp: 0,
      },
    ];

    const matched = resolveMatchingBuffs(buffs, 'parliamentary', '61', '61', '61-ortahisar', 'Karadeniz');
    expect(matched.map((b) => b.id)).toEqual(['r1', 'p1', 'd1', 'i1']);

    // Verify Karadeniz region rule boosts Trabzon (61) while leaving İzmir (35) unchanged
    const common = {
      baseline: baseline2023,
      parties: DEFAULT_PARTIES,
      alliances: DEFAULT_ALLIANCES,
      swingMode: 'proportional' as const,
      dhondtMode: '2022_separate' as const,
      thresholdPct: 7.0,
      nationalTargetShares: DEFAULT_TARGET_SHARES,
      nationalTargetTurnout: baseline2023.nationalBaseTurnout,
      nationalVoterScaleFactor: 1.0,
      abroadConfig: baseline2023.abroad,
      provinceOverrides: {},
      districtOverrides: {},
      ilceOverrides: {},
      jointListRules: [],
    };
    const withoutReg = runMultiLayerProjection({ ...common, localBuffs: [] });
    const withReg = runMultiLayerProjection({
      ...common,
      localBuffs: [
        {
          id: 'reg-karadeniz',
          enabled: true,
          mode: 'parliamentary',
          unitType: 'region',
          unitId: 'Karadeniz',
          targetId: 'CHP',
          sourceId: null,
          effectType: 'multiplier',
          multiplier: 1.35,
          bonusPp: 0,
        },
      ],
    });

    expect(withReg.provinceResults['61'].partyShares.CHP).toBeGreaterThan(
      withoutReg.provinceResults['61'].partyShares.CHP + 2
    );
    expect(withReg.provinceResults['35'].partyShares.CHP).toBeCloseTo(
      withoutReg.provinceResults['35'].partyShares.CHP,
      5
    );
  });

  it('preserves national target shares via IPF when buffPreserveNational is enabled', () => {
    const common = {
      baseline: baseline2023,
      parties: DEFAULT_PARTIES,
      alliances: DEFAULT_ALLIANCES,
      swingMode: 'proportional' as const,
      dhondtMode: '2022_separate' as const,
      thresholdPct: 7.0,
      nationalTargetShares: DEFAULT_TARGET_SHARES,
      nationalTargetTurnout: baseline2023.nationalBaseTurnout,
      nationalVoterScaleFactor: 1.0,
      abroadConfig: baseline2023.abroad,
      provinceOverrides: {},
      districtOverrides: {},
      ilceOverrides: {},
      jointListRules: [],
      localBuffs: [
        {
          id: 'reg-karadeniz-ipf',
          enabled: true,
          mode: 'parliamentary' as const,
          unitType: 'region' as const,
          unitId: 'Karadeniz',
          targetId: 'CHP',
          sourceId: null,
          effectType: 'multiplier' as const,
          multiplier: 1.35,
          bonusPp: 0,
        },
      ],
    };

    const unpreserved = runMultiLayerProjection({ ...common, buffPreserveNational: false });
    const preserved = runMultiLayerProjection({ ...common, buffPreserveNational: true });

    // Unpreserved shifts national CHP up noticeably
    expect(unpreserved.nationalPartyShares.CHP - DEFAULT_TARGET_SHARES.CHP).toBeGreaterThan(0.2);

    // Preserved keeps Trabzon elevated while locking national CHP close to target
    const noBuff = runMultiLayerProjection({ ...common, localBuffs: [], buffPreserveNational: false });
    expect(preserved.provinceResults['61'].partyShares.CHP).toBeGreaterThan(
      noBuff.provinceResults['61'].partyShares.CHP + 2
    );
    expect(Math.abs(preserved.nationalPartyShares.CHP - DEFAULT_TARGET_SHARES.CHP)).toBeLessThan(0.15);
    expect(Math.abs(preserved.nationalPartyShares.AKP - DEFAULT_TARGET_SHARES.AKP)).toBeLessThan(0.15);
  });

  it('imputes realistic blended_90_10 shares for 2023-absent TIP (35-1, 06-1) and IYI (Bartın 74)', () => {
    const store = useElectionStore.getState();
    store.resetAllToBaseline();
    const proj = useElectionStore.getState().projection;

    expect(proj.districtResults['35-1'].partyShares.TIP).toBeGreaterThan(1.5);
    expect(proj.districtResults['06-1'].partyShares.TIP).toBeGreaterThan(1.5);
    expect(proj.provinceResults['74'].partyShares.IYI).toBeGreaterThan(1.5);
  });

  it('toggles all rules for a target party on/off in one undoable step via setLocalBuffsEnabledForTarget', () => {
    const store = useElectionStore.getState();
    store.resetAllToBaseline();

    const yrpRulesBefore = useElectionStore
      .getState()
      .localBuffs.filter((b) => b.mode === 'parliamentary' && b.targetId === 'YRP');
    expect(yrpRulesBefore.length).toBeGreaterThan(0);
    expect(yrpRulesBefore.every((b) => b.enabled)).toBe(true);

    // Disable all YRP rules in one step
    useElectionStore.getState().setLocalBuffsEnabledForTarget('parliamentary', 'YRP', false);
    const yrpRulesOff = useElectionStore
      .getState()
      .localBuffs.filter((b) => b.mode === 'parliamentary' && b.targetId === 'YRP');
    expect(yrpRulesOff.every((b) => !b.enabled)).toBe(true);

    // Single undo restores all of them
    useElectionStore.getState().undo();
    const yrpRulesRestored = useElectionStore
      .getState()
      .localBuffs.filter((b) => b.mode === 'parliamentary' && b.targetId === 'YRP');
    expect(yrpRulesRestored.every((b) => b.enabled)).toBe(true);
  });
});
