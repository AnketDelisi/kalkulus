import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { getCachedBaseline } from '../../data/baselineCache';
import { decodeTopoToGeoCollection, type GeoCollection } from '../../data/geoCache';
import { useElectionStore } from '../../store/useElectionStore';
import {
  CUSTOM_PROVINCE_PRESETS,
  apportion600SeatsYSK,
  applyCustomMapToBaseline,
  applyCustomProvincesToBaseline,
  buildFullTurkeyMapPreset,
  buildIlceAdjacencyMap,
  computeMpReapportionmentDiff,
  getNextCustomProvincePlate,
  validateCustomProvinceDraft,
} from '../customProvinces';

describe('Custom Provinces (82+ İl) & YSK 600-MP Apportionment', () => {
  beforeAll(async () => {
    await useElectionStore.getState().initBaselines();
  });

  it('apportion600SeatsYSK always sums to 600 with every province receiving at least 1 MP', () => {
    const counts = [81, 82, 85, 100];
    for (const n of counts) {
      const provs = Array.from({ length: n }, (_, idx) => ({
        id: String(idx + 1).padStart(2, '0'),
        voters: 100_000 + (idx * 73_129) % 4_500_000,
      }));
      const alloc = apportion600SeatsYSK(provs, 600);
      const values = Object.values(alloc);
      expect(values.length).toBe(n);
      expect(values.reduce((a, b) => a + b, 0)).toBe(600);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(1);
    }
  });

  it('all CUSTOM_PROVINCE_PRESETS reference valid ilçe IDs in baseline2023', () => {
    const base = getCachedBaseline('2023_general', null);
    const ilceIds = new Set(base.ilceler.map((i) => i.id));
    for (const preset of CUSTOM_PROVINCE_PRESETS) {
      expect(preset.ilceIds.length).toBeGreaterThanOrEqual(1);
      for (const id of preset.ilceIds) {
        expect(ilceIds.has(id)).toBe(true);
      }
      const check = validateCustomProvinceDraft(base, [], {
        name: preset.name,
        ilceIds: preset.ilceIds,
      });
      expect(check.ok).toBe(true);
    }
  });

  it('applyCustomProvincesToBaseline moves ilçeler cleanly, preserves total voters, and keeps exactly 600 MPs', () => {
    const base = getCachedBaseline('2023_general', null);
    const totalVotersBefore = base.ilceler.reduce((s, i) => s + i.registeredVoters, 0);

    const custom = [
      {
        id: '82',
        plateCode: 82,
        name: 'Gebze',
        ilceIds: ['41-gebze', '41-darica', '41-cayirova', '41-dilovasi'],
        merkezIlceId: '41-gebze',
      },
      {
        id: '83',
        plateCode: 83,
        name: 'Tarsus',
        ilceIds: ['33-tarsus'],
        merkezIlceId: '33-tarsus',
      },
    ];

    const updated = applyCustomProvincesToBaseline(base, custom);
    expect(updated.provinces.length).toBe(base.provinces.length + 2);
    expect(updated.districts.length).toBe(base.districts.length + 2);
    expect(updated.ilceler.length).toBe(base.ilceler.length);

    const totalSeats = updated.districts.reduce((s, d) => s + d.mpCount, 0);
    expect(totalSeats).toBe(600);

    const totalVotersAfter = updated.ilceler.reduce((s, i) => s + i.registeredVoters, 0);
    expect(totalVotersAfter).toBe(totalVotersBefore);

    expect(updated.ilceler.find((i) => i.id === '41-gebze')?.ilId).toBe('82');
    expect(updated.ilceler.find((i) => i.id === '41-gebze')?.districtId).toBe('82');
    expect(updated.ilceler.find((i) => i.id === '33-tarsus')?.ilId).toBe('83');

    const diff = computeMpReapportionmentDiff(base, custom);
    expect(diff.totalProvinces).toBe(83);
    expect(diff.totalSeats).toBe(600);
    expect(diff.changes.some((r) => r.id === '82' && r.isCustom && r.afterMp >= 1)).toBe(true);
    expect(diff.changes.some((r) => r.id === '83' && r.isCustom && r.afterMp >= 1)).toBe(true);
    // Sum of all seat deltas across Turkey must equal zero (zero-sum reapportionment)
    const deltaSum = diff.allRows.reduce((s, r) => s + r.delta, 0);
    expect(deltaSum).toBe(0);
  });

  it('validateCustomProvinceDraft blocks empty names and allows merging whole provinces or transferring claimed ilçeler', () => {
    const base = getCachedBaseline('2023_general', null);
    // Empty name
    expect(validateCustomProvinceDraft(base, [], { name: '  ', ilceIds: ['33-tarsus'] }).ok).toBe(
      false
    );
    // No ilçe
    expect(validateCustomProvinceDraft(base, [], { name: 'Test', ilceIds: [] }).ok).toBe(false);
    // Merging whole provinces (Bayburt = 69 + Gümüşhane = 29) is allowed
    const bayburtIlces = base.ilceler.filter((i) => i.ilId === '69').map((i) => i.id);
    const gumushaneIlces = base.ilceler.filter((i) => i.ilId === '29').map((i) => i.id);
    const mergedIlces = [...bayburtIlces, ...gumushaneIlces];
    expect(
      validateCustomProvinceDraft(base, [], { name: 'Gümüşhane–Bayburt', ilceIds: mergedIlces }).ok
    ).toBe(true);

    const mergedDef = [
      { id: '82', plateCode: 82, name: 'Gümüşhane–Bayburt', ilceIds: mergedIlces },
    ];
    const mergedBase = applyCustomProvincesToBaseline(base, mergedDef);
    expect(mergedBase.provinces.length).toBe(80);
    expect(mergedBase.districts.length).toBe(base.districts.length - 1);
    expect(mergedBase.districts.reduce((s, d) => s + d.mpCount, 0)).toBe(600);
    expect(mergedBase.ilceler.reduce((s, i) => s + i.registeredVoters, 0)).toBe(
      base.ilceler.reduce((s, i) => s + i.registeredVoters, 0)
    );

    const diff = computeMpReapportionmentDiff(base, mergedDef);
    expect(diff.totalProvinces).toBe(80);
    expect(diff.totalSeats).toBe(600);
    expect(diff.changes.some((r) => r.id === '69' && r.isRemoved && r.afterMp === 0)).toBe(true);
    expect(diff.changes.some((r) => r.id === '29' && r.isRemoved && r.afterMp === 0)).toBe(true);
    expect(diff.allRows.reduce((s, r) => s + r.delta, 0)).toBe(0);

    // Reusing a claimed ilçe is now allowed because saving reconciles ownership
    const existing = [
      { id: '82', plateCode: 82, name: 'Tarsus', ilceIds: ['33-tarsus'] },
    ];
    expect(
      validateCustomProvinceDraft(base, existing, { name: 'NewMerge', ilceIds: ['33-tarsus'] }).ok
    ).toBe(true);
    expect(getNextCustomProvincePlate(existing)).toBe(83);
  });

  it('allows merging an existing custom province with an original province by reconciling ownership', () => {
    const store = useElectionStore.getState();
    store.clearCustomProvinces();

    const base = getCachedBaseline(store.baselineId, null);
    const totalVotersBase = base.ilceler.reduce((s, i) => s + i.registeredVoters, 0);
    const boluDuzceIlces = base.ilceler
      .filter((i) => i.ilId === '14' || i.ilId === '81')
      .map((i) => i.id);
    const zonguldakIlces = base.ilceler
      .filter((i) => i.ilId === '67')
      .map((i) => i.id);

    // Step 1: Merge Bolu (14) + Düzce (81) -> 82 · Bolu–Düzce (80 provinces)
    store.addCustomProvince({
      id: '82',
      plateCode: 82,
      name: 'Bolu–Düzce',
      ilceIds: boluDuzceIlces,
    });
    expect(Object.keys(useElectionStore.getState().projection.provinceResults).length).toBe(80);
    expect(useElectionStore.getState().projection.totalSeatsAllocated).toBe(600);

    // Step 2: Merge custom province 82 · Bolu–Düzce + original 67 · Zonguldak -> 83 · Batı Karadeniz (79 provinces)
    useElectionStore.getState().addCustomProvince({
      id: '83',
      plateCode: 83,
      name: 'Batı Karadeniz',
      ilceIds: [...boluDuzceIlces, ...zonguldakIlces],
    });

    const st = useElectionStore.getState();
    // 82 was fully absorbed so only 83 remains
    expect(st.customProvinces.map((c) => c.id)).toEqual(['83']);
    expect(Object.keys(st.projection.provinceResults).length).toBe(79);
    expect(st.projection.provinceResults['82']).toBeUndefined();
    expect(st.projection.provinceResults['67']).toBeUndefined();
    expect(st.projection.provinceResults['83']?.name).toBe('Batı Karadeniz');
    expect(st.projection.totalSeatsAllocated).toBe(600);
    expect(st.presidentialProjection.round1.provinceResults['83']?.name).toBe('Batı Karadeniz');
    expect(st.localProjection.provinceResults['83']?.name).toBe('Batı Karadeniz');

    const totalVotersAfter = Object.values(st.projection.ilceResults).reduce(
      (s, i) => s + i.registeredVoters,
      0
    );
    expect(totalVotersAfter).toBe(totalVotersBase);

    st.clearCustomProvinces();
  });

  it('store resets activeScope and updates all live modes when an active province is merged away', () => {
    const store = useElectionStore.getState();
    store.clearCustomProvinces();
    store.setActiveScope({ type: 'province', ilId: '69' });
    store.setZoomedProvinceId('69');

    const base = getCachedBaseline('2023_general', null);
    const mergedIlces = base.ilceler
      .filter((i) => i.ilId === '69' || i.ilId === '29')
      .map((i) => i.id);

    store.addCustomProvince({
      id: '82',
      plateCode: 82,
      name: 'Gümüşhane–Bayburt',
      ilceIds: mergedIlces,
    });

    const st = useElectionStore.getState();
    expect(Object.keys(st.projection.provinceResults).length).toBe(80);
    expect(st.projection.totalSeatsAllocated).toBe(600);
    expect(st.projection.provinceResults['69']).toBeUndefined();
    expect(st.projection.provinceResults['29']).toBeUndefined();
    expect(st.projection.provinceResults['82']?.name).toBe('Gümüşhane–Bayburt');
    expect(st.presidentialProjection.round1.provinceResults['82']?.name).toBe('Gümüşhane–Bayburt');
    expect(st.localProjection.provinceResults['82']?.name).toBe('Gümüşhane–Bayburt');
    expect(st.activeScope).toEqual({ type: 'national' });
    expect(st.zoomedProvinceId).toBeNull();

    st.clearCustomProvinces();
  });

  it('integrates with store across live modes, pauses in archive mode, and round-trips in scenario JSON', async () => {
    const store = useElectionStore.getState();
    store.clearCustomProvinces();

    store.addCustomProvince({
      id: '82',
      plateCode: 82,
      name: 'Gebze',
      ilceIds: ['41-gebze', '41-darica', '41-cayirova', '41-dilovasi'],
      merkezIlceId: '41-gebze',
    });

    const liveState = useElectionStore.getState();
    expect(Object.keys(liveState.projection.provinceResults).length).toBe(82);
    expect(liveState.projection.provinceResults['82']?.name).toBe('Gebze');
    expect(liveState.projection.totalSeatsAllocated).toBe(600);
    expect(liveState.presidentialProjection.round1.provinceResults['82']?.name).toBe('Gebze');
    expect(liveState.localProjection.provinceResults['82']?.name).toBe('Gebze');

    // Export scenario JSON includes customProvinces
    const json = liveState.exportScenarioJson();
    expect(json).toContain('"customProvinces"');
    expect(json).toContain('"Gebze"');

    // Entering archive mode starts cleanly on that archive's historical map (no live edits leak in)
    await useElectionStore.getState().enterArchiveElection('2023_general');
    const archState = useElectionStore.getState();
    expect(archState.projection.provinceResults['82']).toBeUndefined();
    expect(Object.keys(archState.projection.provinceResults).length).toBe(81);

    // Exiting archive mode restores custom provinces cleanly
    useElectionStore.getState().exitArchiveMode();
    const restoredState = useElectionStore.getState();
    expect(restoredState.customProvinces.length).toBe(1);
    expect(restoredState.projection.provinceResults['82']?.name).toBe('Gebze');
    expect(restoredState.projection.totalSeatsAllocated).toBe(600);

    // Clear and re-import scenario JSON
    restoredState.clearCustomProvinces();
    expect(Object.keys(useElectionStore.getState().projection.provinceResults).length).toBe(81);

    const ok = useElectionStore.getState().importScenarioJson(json);
    expect(ok).toBe(true);
    expect(useElectionStore.getState().customProvinces.length).toBe(1);
    expect(useElectionStore.getState().projection.provinceResults['82']?.name).toBe('Gebze');

    // Clean up
    useElectionStore.getState().clearCustomProvinces();
  });

  it('supports editing il/ilçe maps directly inside historical archive modes (550 MP & 450 MP)', async () => {
    const store = useElectionStore.getState();
    store.clearCustomProvinces();
    // Seed a live-mode custom province first to ensure archive exit restores it
    store.addCustomProvince({
      id: '82',
      plateCode: 82,
      name: 'Tarsus',
      ilceIds: ['33-tarsus'],
    });

    // 1. 2015 June (81 provinces, 550 MPs)
    await useElectionStore.getState().enterArchiveElection('2015_june');
    expect(Object.keys(useElectionStore.getState().projection.provinceResults).length).toBe(81);
    expect(useElectionStore.getState().projection.totalSeatsAllocated).toBe(550);

    useElectionStore.getState().addCustomProvince({
      id: '82',
      plateCode: 82,
      name: 'Tarsus',
      ilceIds: ['33-tarsus'],
    });
    const st15 = useElectionStore.getState();
    expect(Object.keys(st15.projection.provinceResults).length).toBe(82);
    expect(st15.projection.provinceResults['82']?.name).toBe('Tarsus');
    expect(st15.projection.totalSeatsAllocated).toBe(550);

    // 2. Switching to 1987 (67 provinces, 450 MPs) clears 2015 edits cleanly
    await useElectionStore.getState().enterArchiveElection('1987_general');
    const st87Init = useElectionStore.getState();
    expect(Object.keys(st87Init.projection.provinceResults).length).toBe(67);
    expect(st87Init.projection.totalSeatsAllocated).toBe(450);

    const ilcesOf14 = st87Init.customBaseline!.ilceler
      .filter((i) => i.ilId === '14')
      .map((i) => i.id);
    useElectionStore.getState().reassignIlcesToProvince('67', ilcesOf14);
    const st87Merged = useElectionStore.getState();
    expect(Object.keys(st87Merged.projection.provinceResults).length).toBe(66);
    expect(st87Merged.projection.provinceResults['14']).toBeUndefined();
    expect(st87Merged.projection.totalSeatsAllocated).toBe(450);

    // 3. Exiting archive mode restores live-mode custom province & 600 MPs
    useElectionStore.getState().exitArchiveMode();
    const stRestored = useElectionStore.getState();
    expect(stRestored.activeArchiveId).toBeNull();
    expect(Object.keys(stRestored.projection.provinceResults).length).toBe(82);
    expect(stRestored.projection.provinceResults['82']?.name).toBe('Tarsus');
    expect(stRestored.projection.totalSeatsAllocated).toBe(600);

    stRestored.clearCustomProvinces();
  });

  it('supports in-place reassignment into existing provinces keeping plate codes', () => {
    const store = useElectionStore.getState();
    store.clearCustomProvinces();
    const base = getCachedBaseline(store.baselineId, null);
    const totalVotersBase = base.ilceler.reduce((s, i) => s + i.registeredVoters, 0);

    // Move Bayburt (69) into Gümüşhane (29) in-place, keeping plate 29
    const bayburtIlces = base.ilceler.filter((i) => i.ilId === '69').map((i) => i.id);
    store.reassignIlcesToProvince('29', bayburtIlces);

    const st = useElectionStore.getState();
    expect(Object.keys(st.projection.provinceResults).length).toBe(80);
    expect(st.projection.provinceResults['69']).toBeUndefined();
    expect(st.projection.provinceResults['29']?.plateCode).toBe(29);
    expect(st.projection.provinceResults['29']?.name).toBe('Gümüşhane');
    expect(st.projection.totalSeatsAllocated).toBe(600);
    expect(
      Object.values(st.projection.ilceResults).reduce((s, i) => s + i.registeredVoters, 0)
    ).toBe(totalVotersBase);

    // Also move Tarsus (33-tarsus) into Adana (01)
    st.reassignIlcesToProvince('01', ['33-tarsus']);
    const st2 = useElectionStore.getState();
    expect(st2.projection.ilceResults['33-tarsus']?.ilId).toBe('01');
    expect(st2.projection.totalSeatsAllocated).toBe(600);
    st2.clearCustomProvinces();
  });

  it('supports all 3 full-Turkey presets (100_il, 7_bolge, 67_il) and YSK auto-split toggle', () => {
    const base = getCachedBaseline('2023_general', null);
    const totalVotersBase = base.ilceler.reduce((s, i) => s + i.registeredVoters, 0);

    // 100 İl
    const p100 = buildFullTurkeyMapPreset('100_il', base);
    const b100 = applyCustomMapToBaseline(base, p100);
    expect(b100.provinces.length).toBe(100);
    expect(b100.districts.reduce((s, d) => s + d.mpCount, 0)).toBe(600);
    expect(b100.ilceler.reduce((s, i) => s + i.registeredVoters, 0)).toBe(totalVotersBase);

    // 7 Bölge (auto-split OFF -> 7 single districts)
    const p7 = buildFullTurkeyMapPreset('7_bolge', base);
    const b7 = applyCustomMapToBaseline(base, p7);
    expect(b7.provinces.length).toBe(7);
    expect(b7.districts.length).toBe(7);
    expect(b7.districts.reduce((s, d) => s + d.mpCount, 0)).toBe(600);

    // 7 Bölge (auto-split ON -> mega-provinces split into 2-3 districts)
    const b7Split = applyCustomMapToBaseline(base, { ...p7, autoSplitLargeProvinces: true });
    expect(b7Split.provinces.length).toBe(7);
    expect(b7Split.districts.length).toBeGreaterThan(14);
    expect(b7Split.districts.reduce((s, d) => s + d.mpCount, 0)).toBe(600);

    // 67 İl (1987 map with authentic 01..67 plates)
    const p67 = buildFullTurkeyMapPreset('67_il', base);
    const b67 = applyCustomMapToBaseline(base, p67);
    expect(b67.provinces.length).toBe(67);
    expect(Math.max(...b67.provinces.map((p) => p.plateCode))).toBe(67);
    expect(b67.districts.reduce((s, d) => s + d.mpCount, 0)).toBe(600);
    expect(b67.ilceler.reduce((s, i) => s + i.registeredVoters, 0)).toBe(totalVotersBase);

    // Store round-trip + manual district split
    const store = useElectionStore.getState();
    store.applyFullTurkeyMapPreset('7_bolge');
    expect(Object.keys(useElectionStore.getState().projection.provinceResults).length).toBe(7);
    expect(useElectionStore.getState().projection.totalSeatsAllocated).toBe(600);

    useElectionStore.getState().setAutoSplitLargeProvinces(true);
    expect(Object.keys(useElectionStore.getState().projection.districtResults).length).toBeGreaterThan(14);
    expect(useElectionStore.getState().projection.totalSeatsAllocated).toBe(600);

    // Export / import JSON round-trip preserves autoSplitLargeProvinces & customProvinces
    const json = useElectionStore.getState().exportScenarioJson();
    useElectionStore.getState().clearCustomProvinces();
    expect(Object.keys(useElectionStore.getState().projection.provinceResults).length).toBe(81);
    expect(useElectionStore.getState().importScenarioJson(json)).toBe(true);
    expect(Object.keys(useElectionStore.getState().projection.provinceResults).length).toBe(7);
    expect(useElectionStore.getState().autoSplitLargeProvinces).toBe(true);

    // Manual district split on Ankara (06)
    useElectionStore.getState().clearCustomProvinces();
    const ankaraIlces = base.ilceler.filter((i) => i.ilId === '06').map((i) => i.id);
    const mid = Math.floor(ankaraIlces.length / 2);
    useElectionStore.getState().setProvinceDistrictSplit('06', [
      { id: '06-m1', name: 'Ankara Kuzey', ilceIds: ankaraIlces.slice(0, mid) },
      { id: '06-m2', name: 'Ankara Güney', ilceIds: ankaraIlces.slice(mid) },
    ]);
    const stSplit = useElectionStore.getState();
    expect(stSplit.projection.provinceResults['06']?.districtIds).toEqual(['06-m1', '06-m2']);
    expect(stSplit.projection.totalSeatsAllocated).toBe(600);
    stSplit.clearCustomProvinces();
  });

  it('supports equal-population cross-province dar_bolge_fptp and daraltilmis_bolge with exact 600 MPs', () => {
    const base = getCachedBaseline('2023_general', null);
    const totalVotersBase = base.ilceler.reduce((s, i) => s + i.registeredVoters, 0);
    const quota = totalVotersBase / 600;

    // Cross-province Equal-Population Dar Bölge (FPTP)
    const pFptp = buildFullTurkeyMapPreset('dar_bolge_fptp', base);
    const bFptp = applyCustomMapToBaseline(base, pFptp);
    expect(bFptp.provinces.length).toBe(7);
    expect(bFptp.districts.length).toBeGreaterThan(280);
    expect(bFptp.districts.reduce((s, d) => s + d.mpCount, 0)).toBe(600);
    expect(bFptp.ilceler.length).toBe(base.ilceler.length);
    expect(bFptp.ilceler.reduce((s, i) => s + i.registeredVoters, 0)).toBe(totalVotersBase);
    const fptpIds = new Set(bFptp.districts.map((d) => d.id));
    expect(fptpIds.size).toBe(bFptp.districts.length);
    const fptpNames = new Set(bFptp.districts.map((d) => d.name));
    expect(fptpNames.size).toBe(bFptp.districts.length);
    for (const d of bFptp.districts) {
      expect(d.name).not.toContain('Merkez (');
      expect(d.name).not.toContain(' · ');
    }
    expect(bFptp.districts.some((d) => d.name === 'Kadıköy')).toBe(true);
    const votersByDist = new Map<string, number>();
    for (const ilce of bFptp.ilceler) {
      expect(fptpIds.has(ilce.districtId)).toBe(true);
      votersByDist.set(ilce.districtId, (votersByDist.get(ilce.districtId) || 0) + ilce.registeredVoters);
    }
    const singleSeatDistricts = bFptp.districts.filter((d) => d.mpCount === 1);
    const withinBand = singleSeatDistricts.filter((d) => {
      const v = votersByDist.get(d.id) || 0;
      return v >= quota * 0.55 && v <= quota * 1.55;
    });
    expect(withinBand.length / Math.max(1, singleSeatDistricts.length)).toBeGreaterThan(0.8);

    // Daraltılmış Bölge (3-5 MP)
    const pNarrow = buildFullTurkeyMapPreset('daraltilmis_bolge', base);
    const bNarrow = applyCustomMapToBaseline(base, pNarrow);
    expect(bNarrow.provinces.length).toBe(81);
    expect(bNarrow.districts.length).toBeGreaterThan(120);
    expect(bNarrow.districts.length).toBeLessThan(220);
    expect(bNarrow.districts.reduce((s, d) => s + d.mpCount, 0)).toBe(600);
    const narrowIds = new Set(bNarrow.districts.map((d) => d.id));
    expect(narrowIds.size).toBe(bNarrow.districts.length);
    for (const ilce of bNarrow.ilceler) {
      expect(narrowIds.has(ilce.districtId)).toBe(true);
    }

    // Store auto-switches to fptp_district & 87_district layer, and resets cleanly
    const store = useElectionStore.getState();
    store.setElectionMode('parliamentary');
    store.setMapLayer('81_il');
    store.applyFullTurkeyMapPreset('dar_bolge_fptp');
    const stFptp = useElectionStore.getState();
    expect(stFptp.dhondtMode).toBe('fptp_district');
    expect(stFptp.mapLayer).toBe('87_district');
    expect(stFptp.projection.totalSeatsAllocated).toBe(600);
    expect(Object.keys(stFptp.projection.districtResults).length).toBeGreaterThan(280);

    stFptp.clearCustomProvinces();
    const stReset = useElectionStore.getState();
    expect(stReset.dhondtMode).toBe('2022_separate');
    expect(Object.keys(stReset.projection.provinceResults).length).toBe(81);
    expect(Object.keys(stReset.projection.districtResults).length).toBe(87);
    expect(stReset.projection.totalSeatsAllocated).toBe(600);
  });

  it('supports interactive District Brush (paintIlceToDistrict & createBrushDistrict) with undo/redo', () => {
    const store = useElectionStore.getState();
    store.clearCustomProvinces();
    store.setElectionMode('parliamentary');
    store.applyFullTurkeyMapPreset('dar_bolge_fptp');

    const beforeSt = useElectionStore.getState();
    const initialDistCount = Object.keys(beforeSt.projection.districtResults).length;
    const kadikoyBefore = beforeSt.projection.ilceResults['34-kadikoy']?.districtId;
    const uskudarBefore = beforeSt.projection.ilceResults['34-uskudar']?.districtId;
    expect(kadikoyBefore).toBeTruthy();
    expect(uskudarBefore).toBeTruthy();

    // Paint Kadıköy into Üsküdar's district
    beforeSt.paintIlceToDistrict('34-kadikoy', uskudarBefore!);
    const afterPaint = useElectionStore.getState();
    expect(afterPaint.projection.ilceResults['34-kadikoy']?.districtId).toBe(uskudarBefore);
    expect(afterPaint.projection.totalSeatsAllocated).toBe(600);

    // Undo restores previous assignment
    afterPaint.undo();
    expect(useElectionStore.getState().projection.ilceResults['34-kadikoy']?.districtId).toBe(
      kadikoyBefore
    );

    // Carve a new standalone district from Kadıköy
    const newId = useElectionStore.getState().createBrushDistrict('34-kadikoy', 'Özel Kadıköy');
    expect(newId).toBeTruthy();
    const afterNew = useElectionStore.getState();
    expect(afterNew.projection.ilceResults['34-kadikoy']?.districtId).toBe(newId);
    expect(afterNew.projection.districtResults[newId!]?.name).toBe('Özel Kadıköy');
    expect(afterNew.projection.totalSeatsAllocated).toBe(600);
    expect(Object.keys(afterNew.projection.districtResults).length).toBeGreaterThanOrEqual(
      initialDistCount
    );

    // Same-province paint test on standard 81-province map (Tarsus -> Adana)
    afterNew.clearCustomProvinces();
    const stdSt = useElectionStore.getState();
    const adanaDistId = stdSt.projection.provinceResults['01']?.districtIds[0];
    stdSt.paintIlceToDistrict('33-tarsus', adanaDistId!);
    const afterCross = useElectionStore.getState();
    expect(afterCross.projection.ilceResults['33-tarsus']?.districtId).toBe(adanaDistId);
    expect(afterCross.projection.ilceResults['33-tarsus']?.ilId).toBe('01');
    expect(afterCross.projection.totalSeatsAllocated).toBe(600);

    afterCross.clearCustomProvinces();
  });

  it('produces connected (contiguous) districts for dar_bolge_fptp and daraltilmis_bolge on real tr-ilceler geometry', () => {
    const base = getCachedBaseline('2023_general', null);
    const ilcelerGeo = decodeTopoToGeoCollection(
      JSON.parse(fs.readFileSync(path.resolve('public/tr-ilceler.topo.json'), 'utf8'))
    ) as GeoCollection;
    const adj = buildIlceAdjacencyMap(ilcelerGeo)!;
    expect(adj).toBeTruthy();

    const countDisconnected = (b: ReturnType<typeof applyCustomMapToBaseline>) => {
      const byDist = new Map<string, string[]>();
      for (const ilce of b.ilceler) {
        if (!byDist.has(ilce.districtId)) byDist.set(ilce.districtId, []);
        byDist.get(ilce.districtId)!.push(ilce.id);
      }
      const disconnected: { name: string; id: string; count: number; ids: string[] }[] = [];
      for (const [dId, ids] of byDist.entries()) {
        if (ids.length <= 1) continue;
        const set = new Set(ids);
        const visited = new Set<string>();
        let comps = 0;
        for (const start of ids) {
          if (visited.has(start)) continue;
          comps += 1;
          const q = [start];
          visited.add(start);
          while (q.length > 0) {
            const cur = q.shift()!;
            for (const nb of adj.get(cur) || []) {
              if (set.has(nb) && !visited.has(nb)) {
                visited.add(nb);
                q.push(nb);
              }
            }
          }
        }
        if (comps > 1) {
          const dName = b.districts.find((d) => d.id === dId)?.name || dId;
          disconnected.push({ name: dName, id: dId, count: comps, ids });
        }
      }
      return disconnected;
    };

    const pFptp = buildFullTurkeyMapPreset('dar_bolge_fptp', base, adj);
    const bFptp = applyCustomMapToBaseline(base, pFptp);
    const discFptp = countDisconnected(bFptp);
    expect(discFptp).toEqual([]);

    const pNarrow = buildFullTurkeyMapPreset('daraltilmis_bolge', base, adj);
    const bNarrow = applyCustomMapToBaseline(base, pNarrow);
    // Exclude unmodified Çanakkale (17), which is naturally divided by the Dardanelles strait
    const discNarrow = countDisconnected(bNarrow).filter((d) => d.id !== '17');
    expect(discNarrow).toEqual([]);
  });
});
