import { beforeAll, describe, expect, it } from 'vitest';
import { ASPECT_DIMENSIONS } from '../../components/infographic/InfographicSvgCanvas';
import { useElectionStore } from '../../store/useElectionStore';
import {
  computeElectionNightScopedSeries,
  computeElectionNightSnapshot,
  computeElectionNightTimeline,
  formatElectionNightClock,
} from '../electionNightEngine';
import {
  buildCustomSelectionCsv,
  buildLocalCsv,
  buildParliamentaryCsv,
  buildPresidentialCsv,
} from '../scenarioPersistence';

beforeAll(async () => {
  await useElectionStore.getState().initBaselines();
});

describe('Multi-Mode CSV, 9:16 Aspect & Election Night Live-Count Engine', () => {
  it('builds valid CSV exports for Parliamentary, Presidential, Local, and Custom Selection modes', () => {
    const st = useElectionStore.getState();

    const parl = buildParliamentaryCsv(st.projection, st.parties);
    expect(parl.filename).toMatch(/\.csv$/);
    expect(parl.csv.split('\n').length).toBeGreaterThan(80);
    expect(parl.csv).toContain('BolgeKodu,SecimCevresi,MV_Sayisi');

    const pres = buildPresidentialCsv(st.presidentialProjection, st.presCandidates, 'round1');
    expect(pres.filename).toContain('tur1');
    expect(pres.csv.split('\n').length).toBe(82);

    const local = buildLocalCsv(st.localProjection, st.parties);
    expect(local.filename).toContain('yerel');
    expect(local.csv.split('\n').length).toBe(82);

    const custom = buildCustomSelectionCsv({
      customSelection: { provinceIds: ['45', '20'], districtIds: [], ilceIds: [] },
      electionMode: 'parliamentary',
      projection: st.projection,
      baselineProjection: st.baselineProjection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
      parties: st.parties,
      presCandidates: st.presCandidates,
      roundView: 'round1',
    });
    expect(custom).not.toBeNull();
    expect(custom!.csv).toContain('Manisa + Denizli');
  });

  it('registers 9:16 Reels/Story preset at 1080x1920', () => {
    expect(ASPECT_DIMENSIONS['9:16']).toEqual({ width: 1080, height: 1920 });
  });

  it('simulates Election Night smoothly from 0% to 100% with distinct reporting orders', () => {
    const st = useElectionStore.getState();
    const base = {
      electionMode: 'parliamentary' as const,
      parties: st.parties,
      presCandidates: st.presCandidates,
      presRoundView: 'round1' as const,
      dhondtMode: st.dhondtMode,
      thresholdPct: st.thresholdPct,
      majorityBonus: st.majorityBonus,
      projection: st.projection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
    };

    const at0 = computeElectionNightSnapshot({ ...base, orderProfile: 'rural_first', progressPct: 0 });
    expect(at0.countedValidVotes).toBe(0);
    expect(at0.openedBoxesPct).toBe(0);

    const rural50 = computeElectionNightSnapshot({ ...base, orderProfile: 'rural_first', progressPct: 50 });
    const urban50 = computeElectionNightSnapshot({ ...base, orderProfile: 'urban_first', progressPct: 50 });
    expect(rural50.countedValidVotes).toBeGreaterThan(0);
    expect(urban50.countedValidVotes).toBeGreaterThan(0);
    expect(rural50.countedValidVotes).not.toBe(urban50.countedValidVotes);

    const at100 = computeElectionNightSnapshot({ ...base, orderProfile: 'rural_first', progressPct: 100 });
    expect(at100.openedBoxesPct).toBeCloseTo(100, 1);
    const totalSeatsAllocated = at100.rows.reduce((acc, r) => acc + (r.seats || 0), 0);
    expect(totalSeatsAllocated).toBe(st.projection.totalSeatsAllocated);
  });

  it('supports Election Night 100% convergence in Presidential and Local modes', () => {
    const st = useElectionStore.getState();
    const common = {
      parties: st.parties,
      presCandidates: st.presCandidates,
      presRoundView: 'round1' as const,
      dhondtMode: st.dhondtMode,
      thresholdPct: st.thresholdPct,
      majorityBonus: st.majorityBonus,
      projection: st.projection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
      orderProfile: 'balanced' as const,
      progressPct: 100,
    };

    const presSnap = computeElectionNightSnapshot({ ...common, electionMode: 'presidential' });
    expect(presSnap.countedValidVotes).toBeGreaterThan(0);
    expect(presSnap.rows[0].share).toBeGreaterThan(0);

    const localSnap = computeElectionNightSnapshot({ ...common, electionMode: 'local' });
    expect(localSnap.countedValidVotes).toBeGreaterThan(0);
    expect(localSnap.rows[0].share).toBeGreaterThan(0);
  });

  it('maps election night clock and phases from 17:00 broadcast ban to 02:30 final tally', () => {
    const banStart = formatElectionNightClock(-15);
    expect(banStart.clock).toBe('17:00');
    expect(banStart.isBanActive).toBe(true);
    expect(banStart.phase).toBe('ban');

    const lift = formatElectionNightClock(0);
    expect(lift.clock).toBe('18:30');
    expect(lift.isBanActive).toBe(false);
    expect(lift.phase).toBe('anatolia_wave');

    const metro = formatElectionNightClock(50);
    expect(metro.phase).toBe('metro_wave');

    const abroad = formatElectionNightClock(85);
    expect(abroad.phase).toBe('abroad_wave');

    const finalTally = formatElectionNightClock(100);
    expect(finalTally.clock).toBe('02:30');
    expect(finalTally.phase).toBe('final');
  });

  it('diverges AA vs ANKA mid-night, feeds abroad votes late, and converges at 100%', () => {
    const st = useElectionStore.getState();
    const base = {
      electionMode: 'parliamentary' as const,
      orderProfile: 'rural_first' as const,
      parties: st.parties,
      presCandidates: st.presCandidates,
      presRoundView: 'round1' as const,
      dhondtMode: st.dhondtMode,
      thresholdPct: st.thresholdPct,
      majorityBonus: st.majorityBonus,
      projection: st.projection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
    };

    const aa40 = computeElectionNightSnapshot({ ...base, agency: 'aa', progressPct: 40 });
    const anka40 = computeElectionNightSnapshot({ ...base, agency: 'anka', progressPct: 40 });
    expect(aa40.countedValidVotes).not.toBe(anka40.countedValidVotes);
    expect(aa40.abroadCountedVotes).toBe(0);
    expect(aa40.totalBoxesCount).toBeGreaterThan(100000);
    expect(Object.keys(aa40.projectedFinal).length).toBeGreaterThan(0);

    const aa100 = computeElectionNightSnapshot({ ...base, agency: 'aa', progressPct: 100 });
    const anka100 = computeElectionNightSnapshot({ ...base, agency: 'anka', progressPct: 100 });
    expect(aa100.countedValidVotes).toBe(anka100.countedValidVotes);
    expect(aa100.abroadOpenedPct).toBeCloseTo(100, 1);
    expect(aa100.rows[0].share).toBeCloseTo(anka100.rows[0].share, 2);

    const allCalled = Object.values(aa100.provinceLeaders).every((p) => p.callStatus === 'called');
    expect(allCalled).toBe(true);
    expect(Object.keys(aa100.districtLeaders).length).toBe(
      Object.keys(st.projection.districtResults).length
    );

    const tl = computeElectionNightTimeline({ ...base, agency: 'aa' }, true);
    expect(tl.series.length).toBe(20);
    expect(tl.series[0].aaShares).toBeDefined();
    expect(tl.series[0].ankaShares).toBeDefined();
    expect(tl.events.some((e) => e.id === 'milestone-ban-lifted')).toBe(true);
    expect(tl.events.some((e) => e.id === 'milestone-final')).toBe(true);
  });

  it('populates per-province and per-district MP counts and live ilçe leaders', () => {
    const st = useElectionStore.getState();
    const base = {
      electionMode: 'parliamentary' as const,
      orderProfile: 'rural_first' as const,
      agency: 'ysk' as const,
      parties: st.parties,
      presCandidates: st.presCandidates,
      presRoundView: 'round1' as const,
      dhondtMode: st.dhondtMode,
      thresholdPct: st.thresholdPct,
      majorityBonus: st.majorityBonus,
      jointListRules: st.jointListRules,
      projection: st.projection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
    };

    const at50 = computeElectionNightSnapshot({ ...base, progressPct: 50 });
    expect(Object.keys(at50.ilceLeaders).length).toBe(Object.keys(st.projection.ilceResults).length);
    const ist50 = at50.provinceLeaders['34'];
    expect(ist50.mpCount).toBe(st.projection.provinceResults['34'].mpCount);

    const at100 = computeElectionNightSnapshot({ ...base, progressPct: 100 });
    const sumProvMpCount = Object.values(at100.provinceLeaders).reduce(
      (acc, p) => acc + (p.mpCount || 0),
      0
    );
    const sumProvPartySeats = Object.values(at100.provinceLeaders).reduce(
      (acc, p) => acc + Object.values(p.partySeats || {}).reduce((a, b) => a + b, 0),
      0
    );
    const sumDistPartySeats = Object.values(at100.districtLeaders).reduce(
      (acc, d) => acc + Object.values(d.partySeats || {}).reduce((a, b) => a + b, 0),
      0
    );
    expect(sumProvMpCount).toBe(st.projection.totalSeatsAllocated);
    expect(sumProvPartySeats).toBe(st.projection.totalSeatsAllocated);
    expect(sumDistPartySeats).toBe(st.projection.totalSeatsAllocated);
    expect(Object.keys(at100.ilceLeaders).length).toBe(
      Object.keys(st.projection.ilceResults).length
    );
    expect(Object.values(at100.ilceLeaders).every((u) => u.openedPct === 100)).toBe(true);
  });

  it('qualifies below-threshold allied parties, supports national-pool systems, and waves diaspora countries', () => {
    const st = useElectionStore.getState();
    const base = {
      electionMode: 'parliamentary' as const,
      orderProfile: 'rural_first' as const,
      agency: 'aa' as const,
      parties: st.parties,
      presCandidates: st.presCandidates,
      presRoundView: 'round1' as const,
      thresholdPct: 7,
      majorityBonus: st.majorityBonus,
      jointListRules: st.jointListRules,
      projection: st.projection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
    };

    // 2022_separate with alliance check: MHP/TIP in Cumhur/Emek alliances
    const snap100 = computeElectionNightSnapshot({
      ...base,
      dhondtMode: '2022_separate',
      progressPct: 100,
    });
    expect(snap100.allianceShares).toBeDefined();
    expect(snap100.allianceSeats).toBeDefined();
    const cumhurSeats = snap100.rows
      .filter((r) => st.parties.find((p) => p.id === r.id)?.allianceId === 'cumhur')
      .reduce((acc, r) => acc + (r.seats || 0), 0);
    expect(snap100.allianceSeats?.cumhur ?? 0).toBe(cumhurSeats);

    // Every electoral system allocates exact totalSeatsAllocated at 100%
    for (const mode of ['2018_alliance', 'sainte_lague', 'hare_milli_bakiye'] as const) {
      const mSnap = computeElectionNightSnapshot({ ...base, dhondtMode: mode, progressPct: 100 });
      const sumSeats = mSnap.rows.reduce((acc, r) => acc + (r.seats || 0), 0);
      expect(sumSeats).toBe(st.projection.totalSeatsAllocated);
    }

    // Diaspora customs wave arrives early (between 62% and 84%) and reaches 100% at end
    const snap40 = computeElectionNightSnapshot({ ...base, dhondtMode: '2022_separate', progressPct: 40 });
    const snap75 = computeElectionNightSnapshot({ ...base, dhondtMode: '2022_separate', progressPct: 75 });
    expect(snap40.abroadCountedVotes).toBe(0);
    if (snap100.abroadTotalVotes > 0 && Object.keys(st.projection.abroadCountryResults).length > 0) {
      expect(snap75.abroadCountedVotes).toBeGreaterThan(0);
      expect(snap75.abroadOpenedPct).toBeLessThan(100);
    }
    expect(snap100.abroadOpenedPct).toBeCloseTo(100, 1);
  });

  it('matches province and district leaders identically for single-district provinces (e.g. Osmaniye) and records MP time-series', () => {
    const st = useElectionStore.getState();
    const base = {
      electionMode: 'parliamentary' as const,
      orderProfile: 'rural_first' as const,
      agency: 'aa' as const,
      parties: st.parties,
      presCandidates: st.presCandidates,
      presRoundView: 'round1' as const,
      dhondtMode: st.dhondtMode,
      thresholdPct: st.thresholdPct,
      majorityBonus: st.majorityBonus,
      jointListRules: st.jointListRules,
      projection: st.projection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
    };

    for (const pct of [80, 100]) {
      const snap = computeElectionNightSnapshot({ ...base, progressPct: pct });
      for (const [ilId, prov] of Object.entries(st.projection.provinceResults)) {
        if (prov.districtIds.length !== 1) continue;
        const dId = prov.districtIds[0];
        const pInfo = snap.provinceLeaders[ilId];
        const dInfo = snap.districtLeaders[dId];
        expect(pInfo.leaderId).toBe(dInfo.leaderId);
        expect(pInfo.countedVotes).toBe(dInfo.countedVotes);
        expect(pInfo.topEntries[0]?.share ?? 0).toBeCloseTo(dInfo.topEntries[0]?.share ?? 0, 4);
      }
      // Specifically verify Osmaniye ('80')
      expect(snap.provinceLeaders['80'].leaderId).toBe(snap.districtLeaders['80'].leaderId);
    }

    const tl = computeElectionNightTimeline(base, true);
    expect(tl.series[0].seats).toBeDefined();
    expect(tl.series[0].aaSeats).toBeDefined();
    expect(tl.series[0].ankaSeats).toBeDefined();
    const lastSeats = Object.values(tl.series[tl.series.length - 1].seats || {}).reduce(
      (a, b) => a + b,
      0
    );
    expect(lastSeats).toBe(st.projection.totalSeatsAllocated);
  });

  it('builds scoped time-series for selected province (shares + MPs) and ilçe (shares)', () => {
    const st = useElectionStore.getState();
    const base = {
      electionMode: 'parliamentary' as const,
      orderProfile: 'rural_first' as const,
      agency: 'aa' as const,
      parties: st.parties,
      presCandidates: st.presCandidates,
      presRoundView: 'round1' as const,
      dhondtMode: st.dhondtMode,
      thresholdPct: st.thresholdPct,
      majorityBonus: st.majorityBonus,
      jointListRules: st.jointListRules,
      projection: st.projection,
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
    };

    const provSeries = computeElectionNightScopedSeries(base, { type: 'province', ilId: '34' }, true);
    expect(provSeries.length).toBe(20);
    expect(Object.keys(provSeries[provSeries.length - 1].shares).length).toBeGreaterThan(0);
    expect(provSeries[provSeries.length - 1].aaShares).toBeDefined();
    expect(provSeries[provSeries.length - 1].ankaShares).toBeDefined();
    expect(provSeries[provSeries.length - 1].seats).toBeDefined();
    const istFinalSeats = Object.values(provSeries[provSeries.length - 1].seats || {}).reduce(
      (a, b) => a + b,
      0
    );
    expect(istFinalSeats).toBe(st.projection.provinceResults['34'].mpCount);

    const sampleIlceId = Object.keys(st.projection.ilceResults).find((id) => id.startsWith('34-'));
    expect(sampleIlceId).toBeDefined();
    const ilceSeries = computeElectionNightScopedSeries(
      base,
      { type: 'ilce', ilceId: sampleIlceId! },
      true
    );
    expect(ilceSeries.length).toBe(20);
    expect(ilceSeries[ilceSeries.length - 1].openedBoxesPct).toBeCloseTo(100, 1);
    expect(Object.keys(ilceSeries[ilceSeries.length - 1].shares).length).toBeGreaterThan(0);
    expect(ilceSeries[ilceSeries.length - 1].aaShares).toBeDefined();
    expect(ilceSeries[ilceSeries.length - 1].ankaShares).toBeDefined();
    expect(ilceSeries[ilceSeries.length - 1].seats).toBeUndefined();
  });
});
