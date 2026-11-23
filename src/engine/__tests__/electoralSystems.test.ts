import { beforeAll, describe, expect, it } from 'vitest';
import baseline2023Raw from '../../data/baseline2023.json';
import { DEFAULT_ALLIANCES, DEFAULT_PARTIES } from '../../data/defaultParties';
import { useElectionStore } from '../../store/useElectionStore';
import { BaselineDataset, DHondtMode, JointListRule, PartyConfig } from '../../types/election';
import { allocateDistrictSeatsDHondt, runNationalSystemAllocation } from '../dhondt';
import { runMultiLayerProjection } from '../swing';

const baseline2023 = baseline2023Raw as unknown as BaselineDataset;
const PARTIES_2023 = DEFAULT_PARTIES.map((p) =>
  p.id === 'YRP' ? { ...p, allianceId: 'cumhur' } : p
);

const ALL_MODES: DHondtMode[] = [
  '2022_separate',
  '2018_alliance',
  '1987_kontenjan',
  'constituency_baraj',
  'sainte_lague',
  'modified_sainte_lague',
  'hare_milli_bakiye',
  'national_pr',
  'fptp_district',
  'majority_bonus',
];

function projectWithMode(mode: DHondtMode, extra?: { minSharePct?: number; bonusSeats?: number; bonusMode?: 'fixed_seats' | 'guarantee_majority' }) {
  return runMultiLayerProjection({
    baseline: baseline2023,
    parties: PARTIES_2023,
    alliances: DEFAULT_ALLIANCES,
    swingMode: 'proportional',
    dhondtMode: mode,
    thresholdPct: 7.0,
    majorityBonus: {
      mode: extra?.bonusMode ?? 'fixed_seats',
      bonusSeats: extra?.bonusSeats ?? 40,
      minSharePct: extra?.minSharePct ?? 25,
    },
    nationalTargetShares: { ...baseline2023.nationalBaseShares },
    nationalTargetTurnout: baseline2023.nationalBaseTurnout,
    nationalVoterScaleFactor: 1.0,
    abroadConfig: baseline2023.abroad,
    ilceOverrides: {},
    districtOverrides: {},
    provinceOverrides: {},
    jointListRules: [],
  });
}

describe('All 10 Electoral Systems Engine', () => {
  it('strictly conserves 600 seats across all 10 electoral system modes on 2023 baseline', () => {
    for (const mode of ALL_MODES) {
      const res = projectWithMode(mode);
      expect(res.totalSeatsAllocated).toBe(600);
      const sumSeats = Object.values(res.partyTotalSeats).reduce((a, b) => a + b, 0);
      expect(sumSeats).toBe(600);
      expect(Object.keys(res.districtResults).length).toBe(87);
    }
  });

  it('produces mathematically distinct and expected outcomes for Sainte-Lague, FPTP, National PR, 1987 Kontenjan & Milli Bakiye', () => {
    const base = projectWithMode('2022_separate');
    const sl = projectWithMode('sainte_lague');
    const msl = projectWithMode('modified_sainte_lague');
    const mb = projectWithMode('hare_milli_bakiye');
    const nat = projectWithMode('national_pr');
    const fptp = projectWithMode('fptp_district');
    const k87 = projectWithMode('1987_kontenjan');

    // FPTP magnifies the largest party compared to D'Hondt PR
    expect(fptp.partyTotalSeats['AKP']).toBeGreaterThan(base.partyTotalSeats['AKP']);

    // Law 3270 district threshold + kontenjan also gives plurality bonus over pure PR
    expect(k87.partyTotalSeats['AKP']).toBeGreaterThan(base.partyTotalSeats['AKP']);

    // National single-constituency D'Hondt helps smaller threshold-clearing party TIP gain proportional MPs
    expect(nat.partyTotalSeats['TIP']).toBeGreaterThan(base.partyTotalSeats['TIP']);

    // Sainte-Lague grants at least as many seats to smaller parties as standard D'Hondt
    expect(sl.partyTotalSeats['TIP']).toBeGreaterThanOrEqual(base.partyTotalSeats['TIP']);
    expect(msl.totalSeatsAllocated).toBe(600);

    // Milli Bakiye distributes residual national pool seats and populates milliBakiyeSeats
    expect(mb.milliBakiyeSeats).toBeDefined();
    const poolSum = Object.values(mb.milliBakiyeSeats || {}).reduce((a, b) => a + b, 0);
    expect(poolSum).toBeGreaterThan(0);
  });

  it('handles Majority Bonus fixed_seats, guarantee_majority, and minSharePct floor gate accurately', () => {
    const base = projectWithMode('2022_separate');

    // Fixed bonus triggered (AKP ~35.6% >= 25%)
    const bonusFixed = projectWithMode('majority_bonus', {
      bonusMode: 'fixed_seats',
      bonusSeats: 40,
      minSharePct: 25,
    });
    expect(bonusFixed.totalSeatsAllocated).toBe(600);
    expect(bonusFixed.majorityBonusAwarded).toEqual({ partyId: 'AKP', seats: 40 });
    expect(bonusFixed.partyTotalSeats['AKP']).toBeGreaterThan(base.partyTotalSeats['AKP']);

    // Guarantee Majority triggered -> leader reaches >= 301 seats
    const bonusMaj = projectWithMode('majority_bonus', {
      bonusMode: 'guarantee_majority',
      bonusSeats: 0,
      minSharePct: 25,
    });
    expect(bonusMaj.totalSeatsAllocated).toBe(600);
    expect(bonusMaj.partyTotalSeats['AKP']).toBeGreaterThanOrEqual(301);
    expect(bonusMaj.majorityBonusAwarded?.partyId).toBe('AKP');

    // Floor not met (minSharePct 50% > AKP ~35.6%) -> no bonus awarded
    const bonusNotTriggered = projectWithMode('majority_bonus', {
      bonusMode: 'fixed_seats',
      bonusSeats: 40,
      minSharePct: 50,
    });
    expect(bonusNotTriggered.majorityBonusAwarded).toBeUndefined();
    expect(bonusNotTriggered.partyTotalSeats['AKP']).toBe(base.partyTotalSeats['AKP']);
  });

  it('propagates enabled joint lists directly into district/province/ilce map results & national shares while reserving seats without double-counting', () => {
    const base = projectWithMode('2022_separate');

    const fullRule: JointListRule = {
      id: 'jl-mhp-akp-all',
      enabled: true,
      sourcePartyId: 'MHP',
      targetPartyId: 'AKP',
      districtIds: ['ALL'],
      transferEfficiency: 100,
      reservedSeatsPerDistrict: 1,
    };

    const withJoint = runMultiLayerProjection({
      baseline: baseline2023,
      parties: PARTIES_2023,
      alliances: DEFAULT_ALLIANCES,
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 7.0,
      nationalTargetShares: { ...baseline2023.nationalBaseShares },
      nationalTargetTurnout: baseline2023.nationalBaseTurnout,
      nationalVoterScaleFactor: 1.0,
      abroadConfig: baseline2023.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [fullRule],
    });

    expect(withJoint.totalSeatsAllocated).toBe(600);
    expect(withJoint.jointListSummary).toHaveLength(1);
    expect(withJoint.jointListSummary?.[0].sourcePartyId).toBe('MHP');
    expect(withJoint.jointListSummary?.[0].targetPartyId).toBe('AKP');
    expect(withJoint.jointListSummary?.[0].districtCount).toBe(87);
    expect(withJoint.jointListSummary?.[0].transferredVotes).toBeGreaterThan(0);

    // National & district ballots show combined AKP votes and 0 MHP votes (no double-counting in seats!)
    expect(withJoint.nationalPartyVotes['MHP']).toBe(0);
    expect(withJoint.nationalPartyVotes['AKP']).toBe(
      base.nationalPartyVotes['AKP'] + base.nationalPartyVotes['MHP']
    );

    const kayseri = withJoint.districtResults['38'];
    const baseKayseri = base.districtResults['38'];
    expect(kayseri.partyShares['MHP']).toBe(0);
    expect(kayseri.partyShares['AKP']).toBeCloseTo(
      baseKayseri.partyShares['AKP'] + baseKayseri.partyShares['MHP'],
      2
    );
    expect(kayseri.activeJointListPairs?.[0]).toMatchObject({
      sourcePartyId: 'MHP',
      targetPartyId: 'AKP',
    });
    // Reserved seat still returns to MHP in Kayseri
    expect(kayseri.partySeats['MHP']).toBe(1);

    const provKayseri = withJoint.provinceResults['38'];
    expect(provKayseri.partyShares['MHP']).toBe(0);
    expect(provKayseri.activeJointListPairs?.length).toBe(1);

    const ilceMelikgazi = withJoint.ilceResults['38-melikgazi'];
    expect(ilceMelikgazi.partyShares['MHP']).toBe(0);
    expect(ilceMelikgazi.partyShares['AKP']).toBeGreaterThan(
      base.ilceResults['38-melikgazi'].partyShares['AKP']
    );

    // Partial rule targeting only district '19' leaves other districts unaffected
    const partialJoint = runMultiLayerProjection({
      baseline: baseline2023,
      parties: PARTIES_2023,
      alliances: DEFAULT_ALLIANCES,
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 7.0,
      nationalTargetShares: { ...baseline2023.nationalBaseShares },
      nationalTargetTurnout: baseline2023.nationalBaseTurnout,
      nationalVoterScaleFactor: 1.0,
      abroadConfig: baseline2023.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [{ ...fullRule, id: 'jl-partial-19', districtIds: ['19'] }],
    });

    expect(partialJoint.districtResults['19'].partyShares['MHP']).toBe(0);
    expect(partialJoint.districtResults['19'].activeJointListPairs?.length).toBe(1);
    expect(partialJoint.districtResults['01'].partyShares['MHP']).toBeCloseTo(
      base.districtResults['01'].partyShares['MHP'],
      4
    );
    expect(partialJoint.districtResults['01'].activeJointListPairs).toBeUndefined();
    expect(partialJoint.totalSeatsAllocated).toBe(600);
  });
});

describe('Kurallar Menu Store CRUD & Scenario Round-Trip', () => {
  beforeAll(async () => {
    await useElectionStore.getState().initBaselines();
  });

  it('supports Alliance CRUD, Custom Party with logoUrl/proxy/thresholdExempt, Built-in Hide & Proxy Override, and JSON round-trip', () => {
    const initialSnap = useElectionStore.getState().exportScenarioJson();

    try {
      // 1. Alliance CRUD
      useElectionStore.getState().addAlliance('Test Merkez İttifakı', 'MERKEZ', '#0EA5E9');
      let st = useElectionStore.getState();
      const createdAlliance = st.alliances.find((a) => a.shortName === 'MERKEZ');
      expect(createdAlliance).toBeDefined();

      useElectionStore.getState().updateAlliance(createdAlliance!.id, {
        name: 'Güncel Merkez İttifakı',
        color: '#2563EB',
      });
      expect(
        useElectionStore.getState().alliances.find((a) => a.id === createdAlliance!.id)?.color
      ).toBe('#2563EB');

      // Assign ZP into alliance then dissolve alliance
      useElectionStore.getState().updatePartyConfig('ZP', { allianceId: createdAlliance!.id });
      expect(useElectionStore.getState().parties.find((p) => p.id === 'ZP')?.allianceId).toBe(
        createdAlliance!.id
      );
      useElectionStore.getState().removeAlliance(createdAlliance!.id);
      expect(
        useElectionStore.getState().alliances.some((a) => a.id === createdAlliance!.id)
      ).toBe(false);
      expect(useElectionStore.getState().parties.find((p) => p.id === 'ZP')?.allianceId).toBeNull();

      // 2. Custom Party with logoUrl + thresholdExempt + proxyWeights
      const sampleLogoUri = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
      useElectionStore.getState().addCustomParty(
        'TESTP',
        'Test Partisi',
        '#14B8A6',
        null,
        { CHP: 0.6, IYI: 0.4 },
        { logoUrl: sampleLogoUri, thresholdExempt: true }
      );
      st = useElectionStore.getState();
      const customParty = st.parties.find((p) => p.id === 'TESTP');
      expect(customParty).toBeDefined();
      expect(customParty?.isCustom).toBe(true);
      expect(customParty?.logoUrl).toBe(sampleLogoUri);
      expect(customParty?.thresholdExempt).toBe(true);

      // Give custom party 4% votes and verify it clears threshold via thresholdExempt even below 7% baraj
      useElectionStore.getState().updateNationalPartyShare('TESTP', 4.0);
      expect(useElectionStore.getState().projection.partyPassedThreshold['TESTP']).toBe(true);
      expect(useElectionStore.getState().projection.totalSeatsAllocated).toBe(600);

      // 3. Built-in proxy override + togglePartyHidden
      useElectionStore.getState().updatePartyConfig('DEVA', {
        proxyWeights: { AKP: 0.5, CHP: 0.5 },
        useProxyOverride: true,
      });
      useElectionStore.getState().togglePartyHidden('BBP');
      st = useElectionStore.getState();
      expect(st.parties.find((p) => p.id === 'BBP')?.isHidden).toBe(true);
      expect(st.projection.partyTotalSeats['BBP']).toBe(0);
      expect(st.nationalTargetShares['BBP']).toBe(0);

      // 4. Scenario export/import round-trip
      useElectionStore.getState().setDHondtMode('majority_bonus');
      useElectionStore.getState().setMajorityBonus({
        mode: 'fixed_seats',
        bonusSeats: 35,
        minSharePct: 28,
      });

      const exported = useElectionStore.getState().exportScenarioJson();

      // Remove custom party first and confirm removal cleans state
      useElectionStore.getState().removeCustomParty('TESTP');
      expect(useElectionStore.getState().parties.some((p) => p.id === 'TESTP')).toBe(false);

      // Import exported scenario back and verify everything restored cleanly
      const ok = useElectionStore.getState().importScenarioJson(exported);
      expect(ok).toBe(true);

      const restored = useElectionStore.getState();
      expect(restored.dhondtMode).toBe('majority_bonus');
      expect(restored.majorityBonus).toEqual({
        mode: 'fixed_seats',
        bonusSeats: 35,
        minSharePct: 28,
      });
      expect(restored.parties.find((p) => p.id === 'TESTP')?.logoUrl).toBe(sampleLogoUri);
      expect(restored.parties.find((p) => p.id === 'BBP')?.isHidden).toBe(true);
      expect(restored.parties.find((p) => p.id === 'DEVA')?.useProxyOverride).toBe(true);
    } finally {
      useElectionStore.getState().importScenarioJson(initialSnap);
      useElectionStore.getState().resetAllToBaseline();
    }
  });

  it('enforces uncapped constituency_baraj (100/mpCount) with zero-qualifier fallback', () => {
    const miniParties: PartyConfig[] = [
      { id: 'P1', shortName: 'P1', fullName: 'Party 1', color: '#E11D48', allianceId: null },
      { id: 'P2', shortName: 'P2', fullName: 'Party 2', color: '#2563EB', allianceId: null },
      { id: 'P3', shortName: 'P3', fullName: 'Party 3', color: '#F59E0B', allianceId: null },
    ];
    const eligible = new Set(['P1', 'P2', 'P3']);

    // 2 MPs => uncapped 50% constituency threshold: P1 (51%) takes all 2 seats even though P2 (30%) has P1/2 < P2!
    const aboveRes = allocateDistrictSeatsDHondt({
      districtId: 'd2',
      mpCount: 2,
      partyVotes: { P1: 51000, P2: 30000, P3: 19000 },
      eligiblePartyIds: eligible,
      parties: miniParties,
      dhondtMode: 'constituency_baraj',
      jointListRules: [],
    });
    expect(aboveRes.partySeats).toEqual({ P1: 2, P2: 0, P3: 0 });

    // Zero-qualifier fallback (like 1983 Bilecik): 48.5% / 28.5% / 23% in 2-MP district -> falls back to D'Hondt (1 / 1 / 0)
    const fallbackRes = allocateDistrictSeatsDHondt({
      districtId: 'd2_fallback',
      mpCount: 2,
      partyVotes: { P1: 48500, P2: 28500, P3: 23000 },
      eligiblePartyIds: eligible,
      parties: miniParties,
      dhondtMode: 'constituency_baraj',
      jointListRules: [],
    });
    expect(fallbackRes.partySeats).toEqual({ P1: 1, P2: 1, P3: 0 });
  });

  it('computes Law 533 hare_milli_bakiye using Hare Stage 1 + national remainder D\'Hondt without pooling IND', () => {
    const parties533: PartyConfig[] = [
      { id: 'A', shortName: 'A', fullName: 'Party A', color: '#F59E0B', allianceId: null },
      { id: 'B', shortName: 'B', fullName: 'Party B', color: '#E11D48', allianceId: null },
      { id: 'C', shortName: 'C', fullName: 'Party C', color: '#2563EB', allianceId: null },
      { id: 'IND', shortName: 'IND', fullName: 'Independents', color: '#64748B', allianceId: null, thresholdExempt: true },
    ];
    const eligible = new Set(['A', 'B', 'C', 'IND']);
    // d1 (3 MPs, valid=900 -> quota=300): A=450 (1s, 150rem), B=250 (0s, 250rem), C=100 (0s, 100rem), IND=100 (<300 -> 0s, not pooled)
    // d2 (3 MPs, valid=900 -> quota=300): A=400 (1s, 100rem), B=310 (1s, 10rem), C=190 (0s, 190rem)
    // Open = 3 seats. Remainders: A=250, B=260, C=290 -> D'Hondt gives C=1, B=1, A=1 => Totals A=3, B=2, C=1, IND=0.
    const alloc = runNationalSystemAllocation({
      bundles: [
        { districtId: 'd1', mpCount: 3, partyVotes: { A: 450, B: 250, C: 100, IND: 100 } },
        { districtId: 'd2', mpCount: 3, partyVotes: { A: 400, B: 310, C: 190, IND: 0 } },
      ],
      eligiblePartyIds: eligible,
      parties: parties533,
      dhondtMode: 'hare_milli_bakiye',
      jointListRules: [],
      totalValidVotes: 1800,
    });
    expect(alloc.milliBakiyeSeats).toEqual({ A: 1, B: 1, C: 1, IND: 0 });
    const d1Seats = alloc.districtOutputs['d1'].partySeats;
    const d2Seats = alloc.districtOutputs['d2'].partySeats;
    expect(d1Seats.A + d1Seats.B + d1Seats.C + d1Seats.IND).toBe(3);
    expect(d2Seats.A + d2Seats.B + d2Seats.C + d2Seats.IND).toBe(3);
    expect(d1Seats.A + d2Seats.A).toBe(3);
    expect(d1Seats.B + d2Seats.B).toBe(2);
    expect(d1Seats.C + d2Seats.C).toBe(1);
    expect(d1Seats.IND + d2Seats.IND).toBe(0);
  });
});
