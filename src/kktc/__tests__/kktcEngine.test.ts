import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { decodeTopoToGeoCollection } from '../../data/geoCache';
import { DHondtMode } from '../../types/election';
import {
  computeHemicycleSeats,
  getHemicycleLayoutPreset,
} from '../../utils/hemicycleGeometry';
import {
  KKTC_BASELINE_2026_TEK_BOLGE,
  KKTC_BASELINE_SANDIK_BOLGESEL,
  KKTC_BASELINE_TEK_BOLGE,
  KKTC_DEFAULT_PARTIES,
  KKTC_OFFICIAL_2022_DISTRICT_SEATS,
  KKTC_OFFICIAL_2022_SEATS,
} from '../kktcData';
import { runKktcProjection } from '../kktcEngine';
import { useKktcStore } from '../useKktcStore';

describe('KKTC Cumhuriyet Meclisi (50 MPs) Engine & Data', () => {
  it('reproduces exact official 23 Jan 2022 YSK voters, turnout, valid ballots & 50/50 district seats via runKktcProjection', () => {
    const proj = runKktcProjection({
      baselineId: 'kktc_2022_tek_bolge',
      baseline: KKTC_BASELINE_TEK_BOLGE,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      nationalTargetShares: { ...KKTC_BASELINE_TEK_BOLGE.nationalBaseShares },
      nationalTargetTurnout: KKTC_BASELINE_TEK_BOLGE.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_TEK_BOLGE.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });

    expect(proj.totalSeatsAllocated).toBe(50);
    expect(Object.keys(proj.districtResults).length).toBe(6);
    expect(proj.totalRegisteredVoters).toBe(203792);
    expect(proj.domesticVotesCast).toBe(117005);
    expect(proj.totalTurnout).toBeCloseTo(57.41, 2);
    expect(proj.totalValidVotes).toBe(105412);
    expect((proj.totalValidVotes / proj.domesticVotesCast) * 100).toBeCloseTo(90.09, 2);

    for (const [partyId, officialSeats] of Object.entries(KKTC_OFFICIAL_2022_SEATS)) {
      expect(proj.partyTotalSeats[partyId] || 0).toBe(officialSeats);
    }

    for (const [distId, distSeats] of Object.entries(KKTC_OFFICIAL_2022_DISTRICT_SEATS)) {
      const computedDist = proj.districtResults[distId];
      expect(computedDist).toBeDefined();
      expect(computedDist.pctToFlipLastSeat).toBeGreaterThan(0);
      expect(computedDist.pctToFlipLastSeat).toBeLessThan(25);
      for (const [partyId, seats] of Object.entries(distSeats)) {
        expect(computedDist.partySeats[partyId] || 0).toBe(seats);
      }
    }

    // Island-wide flip thresholds under Tek Seçim Bölgesi (Lefke uses ~105k pool, >1k island ballots)
    expect(proj.districtResults['06'].votesToFlipLastSeat).toBeGreaterThan(1000);
  });

  it('models 6 Dec 2026 apportionment (227,642 voters, Gazimağusa 12 / Girne 12), TAM Parti, and propagates single-district edits island-wide', () => {
    const proj2026 = runKktcProjection({
      baselineId: 'kktc_2026_tek_bolge',
      baseline: KKTC_BASELINE_2026_TEK_BOLGE,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      nationalTargetShares: {
        ...KKTC_BASELINE_2026_TEK_BOLGE.nationalBaseShares,
        UBP: 34.6209,
        TAM: 10,
        OTHER: 0,
      },
      nationalTargetTurnout: KKTC_BASELINE_2026_TEK_BOLGE.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_2026_TEK_BOLGE.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });

    expect(proj2026.totalRegisteredVoters).toBe(227642);
    expect(proj2026.totalSeatsAllocated).toBe(50);
    expect(proj2026.districtResults['02'].mpCount).toBe(12);
    expect(proj2026.districtResults['03'].mpCount).toBe(12);
    expect(proj2026.partyTotalSeats['TAM']).toBe(3);

    // Without karma oy, 2026 baseline party vote shares are identical across all 6 districts
    const lefkosaUbp = proj2026.districtResults['01'].partyShares['UBP'];
    const iskeleUbp = proj2026.districtResults['04'].partyShares['UBP'];
    expect(lefkosaUbp).toBeCloseTo(iskeleUbp, 2);

    // Locking ONLY Lefkoşa ('01') under Tek Seçim Bölgesi flows into the island pool & shifts İskele ('04') seats
    const iskeleBefore = proj2026.districtResults['04'].partySeats;
    const proj2026WithDistEdit = runKktcProjection({
      baselineId: 'kktc_2026_tek_bolge',
      baseline: KKTC_BASELINE_2026_TEK_BOLGE,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      nationalTargetShares: { ...KKTC_BASELINE_2026_TEK_BOLGE.nationalBaseShares },
      nationalTargetTurnout: KKTC_BASELINE_2026_TEK_BOLGE.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_2026_TEK_BOLGE.abroad,
      ilceOverrides: {},
      districtOverrides: {
        '01': {
          isLocked: true,
          turnout: 95,
          partyShares: { UBP: 5, CTP: 80, DP: 5, HP: 5, YDP: 5, TDP: 0, TAM: 0, BY: 0, TKP: 0, OTHER: 0 },
        },
      },
      provinceOverrides: {},
      jointListRules: [],
    });
    expect(proj2026WithDistEdit.districtResults['04'].partySeats['CTP']).toBeGreaterThanOrEqual(
      (iskeleBefore['CTP'] || 0) + 1
    );

    // By contrast, synthetic Regional What-If keeps district overrides isolated to the edited district
    const baseReg = runKktcProjection({
      baselineId: 'kktc_2022_sandik_bolgesel',
      baseline: KKTC_BASELINE_SANDIK_BOLGESEL,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      nationalTargetShares: { ...KKTC_BASELINE_SANDIK_BOLGESEL.nationalBaseShares },
      nationalTargetTurnout: KKTC_BASELINE_SANDIK_BOLGESEL.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_SANDIK_BOLGESEL.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });
    const ovrReg = runKktcProjection({
      baselineId: 'kktc_2022_sandik_bolgesel',
      baseline: KKTC_BASELINE_SANDIK_BOLGESEL,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      nationalTargetShares: { ...KKTC_BASELINE_SANDIK_BOLGESEL.nationalBaseShares },
      nationalTargetTurnout: KKTC_BASELINE_SANDIK_BOLGESEL.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_SANDIK_BOLGESEL.abroad,
      ilceOverrides: {},
      districtOverrides: {
        '01': {
          isLocked: true,
          partyShares: { UBP: 10, CTP: 80, DP: 5, HP: 5, YDP: 0, TDP: 0, TAM: 0, BY: 0, TKP: 0, OTHER: 0 },
        },
      },
      provinceOverrides: {},
      jointListRules: [],
    });
    expect(ovrReg.districtResults['04'].partySeats).toEqual(baseReg.districtResults['04'].partySeats);
  });

  it('transfers joint-list votes without double-counting under kktc_2026_tek_bolge and conserves 50 seats', () => {
    const sharesWithTdp = {
      ...KKTC_BASELINE_2026_TEK_BOLGE.nationalBaseShares,
      TDP: 4.5,
      CTP: 32.0,
      UBP: 39.5,
      OTHER: 0,
    };
    const withJointList = runKktcProjection({
      baselineId: 'kktc_2026_tek_bolge',
      baseline: KKTC_BASELINE_2026_TEK_BOLGE,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      nationalTargetShares: sharesWithTdp,
      nationalTargetTurnout: KKTC_BASELINE_2026_TEK_BOLGE.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_2026_TEK_BOLGE.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [
        {
          id: 'jl_tdp_ctp',
          enabled: true,
          sourcePartyId: 'TDP',
          targetPartyId: 'CTP',
          districtIds: ['ALL'],
          transferEfficiency: 100,
          reservedSeatsPerDistrict: 0,
        },
      ],
    });

    const equivalentDirect = runKktcProjection({
      baselineId: 'kktc_2026_tek_bolge',
      baseline: KKTC_BASELINE_2026_TEK_BOLGE,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 5,
      nationalTargetShares: {
        ...sharesWithTdp,
        TDP: 0,
        CTP: 36.5,
      },
      nationalTargetTurnout: KKTC_BASELINE_2026_TEK_BOLGE.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_2026_TEK_BOLGE.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });

    expect(withJointList.totalSeatsAllocated).toBe(50);
    expect(withJointList.partyTotalSeats['CTP']).toBe(equivalentDirect.partyTotalSeats['CTP']);
    expect(withJointList.partyTotalSeats['UBP']).toBe(equivalentDirect.partyTotalSeats['UBP']);
  });

  it('clears TDP baraj at 4% and awards TDP seats under proportional national PR while conserving 50 MPs', () => {
    const proj4Pct = runKktcProjection({
      baselineId: 'kktc_2022_tek_bolge',
      baseline: KKTC_BASELINE_TEK_BOLGE,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: '2022_separate',
      thresholdPct: 4.0,
      nationalTargetShares: { ...KKTC_BASELINE_TEK_BOLGE.nationalBaseShares },
      nationalTargetTurnout: KKTC_BASELINE_TEK_BOLGE.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_TEK_BOLGE.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });

    expect(proj4Pct.totalSeatsAllocated).toBe(50);
    expect(proj4Pct.partyPassedThreshold['TDP']).toBe(true);

    const projNat4Pct = runKktcProjection({
      baselineId: 'kktc_2022_tek_bolge',
      baseline: KKTC_BASELINE_TEK_BOLGE,
      parties: KKTC_DEFAULT_PARTIES,
      alliances: [],
      swingMode: 'proportional',
      dhondtMode: 'national_pr',
      thresholdPct: 4.0,
      nationalTargetShares: { ...KKTC_BASELINE_TEK_BOLGE.nationalBaseShares },
      nationalTargetTurnout: KKTC_BASELINE_TEK_BOLGE.nationalBaseTurnout,
      nationalVoterScaleFactor: 1,
      abroadConfig: KKTC_BASELINE_TEK_BOLGE.abroad,
      ilceOverrides: {},
      districtOverrides: {},
      provinceOverrides: {},
      jointListRules: [],
    });
    expect(projNat4Pct.totalSeatsAllocated).toBe(50);
    expect(projNat4Pct.partyTotalSeats['TDP']).toBeGreaterThanOrEqual(1);
  });

  it('conserves strictly 50 MPs across all 9 electoral system modes on both 2026 and 2022 KKTC baselines', () => {
    const modes: DHondtMode[] = [
      '2022_separate',
      '2018_alliance',
      '1987_kontenjan',
      'sainte_lague',
      'modified_sainte_lague',
      'hare_milli_bakiye',
      'national_pr',
      'fptp_district',
      'majority_bonus',
    ];

    for (const [bId, bData] of [
      ['kktc_2026_tek_bolge', KKTC_BASELINE_2026_TEK_BOLGE],
      ['kktc_2022_tek_bolge', KKTC_BASELINE_TEK_BOLGE],
    ] as const) {
      for (const mode of modes) {
        const proj = runKktcProjection({
          baselineId: bId,
          baseline: bData,
          parties: KKTC_DEFAULT_PARTIES,
          alliances: [],
          swingMode: 'proportional',
          dhondtMode: mode,
          thresholdPct: 5,
          majorityBonus: { mode: 'fixed_seats', bonusSeats: 5, minSharePct: 30 },
          nationalTargetShares: { ...bData.nationalBaseShares },
          nationalTargetTurnout: bData.nationalBaseTurnout,
          nationalVoterScaleFactor: 1,
          abroadConfig: bData.abroad,
          ilceOverrides: {},
          districtOverrides: {},
          provinceOverrides: {},
          jointListRules: [],
        });
        expect(proj.totalSeatsAllocated).toBe(50);
      }
    }
  });

  it('preserves 2022 national totals in synthetic Regional What-If model while exhibiting district lean differences', () => {
    for (const p of KKTC_DEFAULT_PARTIES) {
      if (p.isOther || p.id === 'TAM') continue;
      const tek = KKTC_BASELINE_TEK_BOLGE.nationalBaseShares[p.id] || 0;
      const reg = KKTC_BASELINE_SANDIK_BOLGESEL.nationalBaseShares[p.id] || 0;
      expect(Math.abs(tek - reg)).toBeLessThan(0.05);
    }

    const lefkosa = KKTC_BASELINE_SANDIK_BOLGESEL.ilceler.find((i) => i.districtId === '01')!;
    const iskele = KKTC_BASELINE_SANDIK_BOLGESEL.ilceler.find((i) => i.districtId === '04')!;

    expect(iskele.partyShares['YDP']).toBeGreaterThan(lefkosa.partyShares['YDP']);
    expect(lefkosa.partyShares['CTP']).toBeGreaterThan(iskele.partyShares['CTP']);
  });

  it('supports undo/redo, baseline switch, district overrides, and JSON scenario round-trip in useKktcStore', () => {
    const store = useKktcStore.getState();
    store.resetToBaseline();

    expect(useKktcStore.getState().baselineId).toBe('kktc_2026_tek_bolge');
    expect(useKktcStore.getState().projection.totalSeatsAllocated).toBe(50);

    useKktcStore.getState().setBaselineId('kktc_2022_tek_bolge');
    expect(useKktcStore.getState().projection.partyTotalSeats['UBP']).toBe(24);
    expect(useKktcStore.getState().projection.partyTotalSeats['CTP']).toBe(18);

    useKktcStore.getState().updateDistrictShare('01', 'CTP', 45);
    expect(useKktcStore.getState().districtOverrides['01']?.isLocked).toBe(true);
    expect(useKktcStore.getState().canUndo).toBe(true);

    useKktcStore.getState().undo();
    expect(useKktcStore.getState().districtOverrides['01']).toBeUndefined();
    expect(useKktcStore.getState().canRedo).toBe(true);

    useKktcStore.getState().redo();
    expect(useKktcStore.getState().districtOverrides['01']?.isLocked).toBe(true);

    const json = useKktcStore.getState().exportScenarioJson();
    useKktcStore.getState().setBaselineId('kktc_2026_tek_bolge');
    useKktcStore.getState().resetToBaseline();
    expect(useKktcStore.getState().importScenarioJson(json)).toBe(true);
    expect(useKktcStore.getState().baselineId).toBe('kktc_2022_tek_bolge');
    expect(useKktcStore.getState().districtOverrides['01']?.isLocked).toBe(true);

    useKktcStore.getState().setBaselineId('kktc_2026_tek_bolge');
    useKktcStore.getState().resetToBaseline();
  });

  it('ships valid watertight public/kktc-districts.topo.json with 6 KKTC districts, 2026 apportionment & Erenköy exclave', () => {
    const geoPath = path.resolve(process.cwd(), 'public/kktc-districts.topo.json');
    expect(fs.existsSync(geoPath)).toBe(true);
    const geo = decodeTopoToGeoCollection(JSON.parse(fs.readFileSync(geoPath, 'utf8')));
    expect(geo.type).toBe('FeatureCollection');
    expect(geo.features.length).toBe(6);

    const kktcFeatures = geo.features.filter(
      (f: { properties: { isKktc?: boolean } }) => f.properties.isKktc === true
    );
    expect(kktcFeatures.length).toBe(6);

    const ids = kktcFeatures.map((f: { properties: { id: string } }) => f.properties.id).sort();
    expect(ids).toEqual(['01', '02', '03', '04', '05', '06']);

    const gazimagusa = kktcFeatures.find((f) => f.properties.id === '02')!;
    const girne = kktcFeatures.find((f) => f.properties.id === '03')!;
    const lefke = kktcFeatures.find((f) => f.properties.id === '06')!;
    expect(gazimagusa.properties.mpCount).toBe(12);
    expect(girne.properties.mpCount).toBe(12);
    const lefkeGeom = lefke.geometry as { type: string; coordinates: unknown[] };
    expect(lefkeGeom.type).toBe('MultiPolygon');
    expect(lefkeGeom.coordinates.length).toBe(2);
  });

  it('lays out 50 KKTC MPs in Wikimedia 4-row [8, 11, 14, 17] non-overlapping hemicycle geometry', () => {
    const preset = getHemicycleLayoutPreset(50);
    expect(preset).toEqual({ cx: 210, cy: 188, rMin: 81, rMax: 172, rows: 4 });

    const seatItems = KKTC_DEFAULT_PARTIES.filter((p) => (KKTC_OFFICIAL_2022_SEATS[p.id] || 0) > 0).map(
      (p) => ({
        id: p.id,
        label: p.shortName,
        color: p.color,
        seats: KKTC_OFFICIAL_2022_SEATS[p.id] || 0,
      })
    );

    const dots = computeHemicycleSeats(seatItems, preset);
    expect(dots.length).toBe(50);

    const ringCounts = new Map<number, number>();
    for (const d of dots) {
      const r = Math.round(Math.hypot(d.x - preset.cx, preset.cy - d.y) * 10) / 10;
      ringCounts.set(r, (ringCounts.get(r) || 0) + 1);
    }
    const countsByRadiusAsc = Array.from(ringCounts.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, cnt]) => cnt);
    expect(countsByRadiusAsc).toEqual([8, 11, 14, 17]);

    for (let i = 0; i < dots.length; i++) {
      for (let j = i + 1; j < dots.length; j++) {
        const dist = Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y);
        expect(dist).toBeGreaterThanOrEqual(dots[i].r + dots[j].r - 0.01);
      }
    }
  });

  it('supports setNationalSharesBulk and party turnout mobilization in useKktcStore while conserving 50 seats', () => {
    useKktcStore.getState().resetToBaseline();
    const baseProj = useKktcStore.getState().projection;
    expect(baseProj.totalSeatsAllocated).toBe(50);

    useKktcStore.getState().setNationalSharesBulk({
      CTP: 38,
      UBP: 35,
      DP: 10,
      HP: 8,
      YDP: 5,
      TDP: 4,
      TAM: 0,
      BY: 0,
      TKP: 0,
      OTHER: 0,
    });
    const bulkProj = useKktcStore.getState().projection;
    expect(bulkProj.totalSeatsAllocated).toBe(50);
    expect(bulkProj.nationalPartyShares['CTP']).toBeCloseTo(38, 1);

    const ctpBeforeMobilization = bulkProj.nationalPartyVotes['CTP'];
    useKktcStore.getState().setPartyTurnoutMultiplier('CTP', 1.15);
    const mobProj = useKktcStore.getState().projection;
    expect(mobProj.totalSeatsAllocated).toBe(50);
    expect(mobProj.nationalPartyVotes['CTP']).toBeGreaterThan(ctpBeforeMobilization);

    useKktcStore.getState().resetPartyTurnoutMultipliers();
    useKktcStore.getState().resetToBaseline();
  });

  it('rejects non-KKTC scenario payloads in importScenarioJson and creates ASCII slugs for Turkish alliance names', () => {
    expect(
      useKktcStore
        .getState()
        .importScenarioJson(JSON.stringify({ nationalTargetShares: { AKP: 50, CHP: 50 } }))
    ).toBe(false);
    expect(
      useKktcStore
        .getState()
        .importScenarioJson(JSON.stringify({ region: 'TR', nationalTargetShares: { AKP: 50 } }))
    ).toBe(false);

    useKktcStore.getState().addAlliance('Özgürlük İttifakı', 'ÖZGÜR', '#123456');
    expect(useKktcStore.getState().alliances.some((a) => a.id === 'ozgur')).toBe(true);

    useKktcStore.getState().removeAlliance('ozgur');
    useKktcStore.getState().resetToBaseline();
  });
});
