import { beforeAll, describe, expect, it } from 'vitest';
import { buildInfographicDataModel } from '../../components/infographic/infographicData';
import type { InfographicConfig } from '../../components/infographic/infographicTypes';
import { useElectionStore } from '../../store/useElectionStore';
import {
  computeLocalSelectionSummary,
  computeParliamentarySelectionSummary,
  computePresidentialSelectionSummary,
  getEffectiveSelectionIds,
} from '../customSelection';

beforeAll(async () => {
  await useElectionStore.getState().initBaselines();
});

const baseConfig: InfographicConfig = {
  template: 'wiki_sheet',
  theme: 'wiki_light',
  aspect: '16:10',
  grouping: 'party',
  mapLayer: 'dual_il_ilce',
  mapColorMode: 'leader',
  spotlightProvinceId: '45',
  selectionScope: 'custom',
  selectionMapFraming: 'crop',
  minVoteCutoffPct: 0.5,
  showMap: true,
  showSeatCircles: true,
  showPartyLogos: false,
  showVisualSummary: true,
  showTable: true,
  showDeltaColumn: true,
  showSeatBars: true,
  showWatermark: true,
  title: 'Test',
  subtitle: 'Test',
  footerNote: '',
};

describe('Custom İl / Bölge / İlçe Multi-Selection & Infographic Integration', () => {
  it('deduplicates with strict hierarchy: provinceIds > districtIds > ilceIds', () => {
    const st = useElectionStore.getState();
    const manisaIlce = Object.values(st.projection.ilceResults).find((i) => i.ilId === '45')!;
    const ist1Ilce = Object.values(st.projection.ilceResults).find((i) => i.districtId === '34-1')!;
    const denizliIlce = Object.values(st.projection.ilceResults).find((i) => i.ilId === '20')!;

    const eff = getEffectiveSelectionIds(
      {
        provinceIds: ['45', '45'],
        districtIds: ['45', '34-1', '34-1'],
        ilceIds: [manisaIlce.id, ist1Ilce.id, denizliIlce.id],
      },
      st.projection.ilceResults,
      st.projection.districtResults
    );
    expect(eff.provinceIds).toEqual(['45']);
    expect(eff.districtIds).toEqual(['34-1']);
    expect(eff.ilceIds).toEqual([denizliIlce.id]);
  });

  it('aggregates Manisa (45) + Denizli (20) accurately in Parliamentary mode with exact MPs', () => {
    const st = useElectionStore.getState();
    const manisa = st.projection.provinceResults['45'];
    const denizli = st.projection.provinceResults['20'];

    const sum = computeParliamentarySelectionSummary({
      selection: { provinceIds: ['45', '20'], districtIds: [], ilceIds: [] },
      projection: st.projection,
      baselineProjection: st.baselineProjection,
      parties: st.parties,
      lang: 'tr',
    });

    expect(sum.label).toBe('Manisa + Denizli');
    expect(sum.hasExactSeats).toBe(true);
    expect(sum.seatsPartial).toBe(false);
    expect(sum.totalValidVotes).toBe(manisa.totalValidVotes + denizli.totalValidVotes);
    expect(sum.totalSeats).toBe(manisa.mpCount + denizli.mpCount);

    const shareSum = Object.values(sum.partyShares).reduce((a, b) => a + b, 0);
    expect(shareSum).toBeGreaterThan(99.5);
    expect(shareSum).toBeLessThan(100.5);

    const seatSum = Object.values(sum.partySeats).reduce((a, b) => a + b, 0);
    expect(seatSum).toBe(sum.totalSeats);
  });

  it('retains exact province/region MP count (seatsPartial=true) when adding a standalone ilçe', () => {
    const st = useElectionStore.getState();
    const manisa = st.projection.provinceResults['45'];
    const denizli = st.projection.provinceResults['20'];
    const izmirIlce = Object.values(st.projection.ilceResults).find((i) => i.ilId === '35')!;

    const sum = computeParliamentarySelectionSummary({
      selection: { provinceIds: ['45', '20'], districtIds: [], ilceIds: [izmirIlce.id] },
      projection: st.projection,
      baselineProjection: st.baselineProjection,
      parties: st.parties,
      lang: 'tr',
    });

    expect(sum.hasExactSeats).toBe(true);
    expect(sum.seatsPartial).toBe(true);
    expect(sum.totalSeats).toBe(manisa.mpCount + denizli.mpCount);
    expect(sum.totalValidVotes).toBe(
      manisa.totalValidVotes + denizli.totalValidVotes + izmirIlce.validVotes
    );
  });

  it('selects an individual electoral region (İstanbul 1. Bölge) separately alongside Manisa across all 3 modes', () => {
    const st = useElectionStore.getState();
    const manisa = st.projection.provinceResults['45'];
    const ist1 = st.projection.districtResults['34-1'];
    const ist1Ilceler = Object.values(st.projection.ilceResults).filter((i) => i.districtId === '34-1');
    const sel = { provinceIds: ['45'], districtIds: ['34-1'], ilceIds: [] };

    const parlSum = computeParliamentarySelectionSummary({
      selection: sel,
      projection: st.projection,
      baselineProjection: st.baselineProjection,
      parties: st.parties,
      lang: 'tr',
    });
    expect(parlSum.hasExactSeats).toBe(true);
    expect(parlSum.seatsPartial).toBe(false);
    expect(parlSum.totalSeats).toBe(manisa.mpCount + ist1.mpCount);
    expect(parlSum.totalValidVotes).toBe(manisa.totalValidVotes + ist1.totalValidVotes);

    const presSum = computePresidentialSelectionSummary({
      selection: sel,
      presidentialProjection: st.presidentialProjection,
      candidates: st.presCandidates,
      parlIlceResults: st.projection.ilceResults,
      parlDistrictResults: st.projection.districtResults,
      lang: 'tr',
    });
    const expectedPresR1 =
      st.presidentialProjection.round1.provinceResults['45'].validVotes +
      ist1Ilceler.reduce(
        (acc, i) => acc + (st.presidentialProjection.round1.ilceResults[i.id]?.validVotes || 0),
        0
      );
    expect(presSum.round1.validVotes).toBe(expectedPresR1);

    const localSum = computeLocalSelectionSummary({
      selection: sel,
      localProjection: st.localProjection,
      parties: st.parties,
      parlIlceResults: st.projection.ilceResults,
      parlDistrictResults: st.projection.districtResults,
      lang: 'tr',
    });
    const expectedLocal =
      st.localProjection.provinceResults['45'].validVotes +
      ist1Ilceler.reduce((acc, i) => acc + (st.localProjection.ilceResults[i.id]?.validVotes || 0), 0);
    expect(localSum.validVotes).toBe(expectedLocal);
  });

  it('marks hasExactSeats=false for ilçe-only selections while preserving exact votes', () => {
    const st = useElectionStore.getState();
    const twoIlceler = Object.values(st.projection.ilceResults)
      .filter((i) => i.ilId === '45')
      .slice(0, 2);

    const sum = computeParliamentarySelectionSummary({
      selection: { provinceIds: [], districtIds: [], ilceIds: twoIlceler.map((i) => i.id) },
      projection: st.projection,
      baselineProjection: st.baselineProjection,
      parties: st.parties,
      lang: 'tr',
    });

    expect(sum.hasExactSeats).toBe(false);
    expect(sum.seatsPartial).toBe(false);
    expect(sum.totalSeats).toBe(0);
    expect(sum.totalValidVotes).toBe(twoIlceler[0].validVotes + twoIlceler[1].validVotes);
  });

  it('produces scoped infographic data models with retained MPs (*) for mixed sets', () => {
    const st = useElectionStore.getState();
    const izmirIlce = Object.values(st.projection.ilceResults).find((i) => i.ilId === '35')!;
    const sel = { provinceIds: ['45', '20'], districtIds: [], ilceIds: [izmirIlce.id] };

    const parlModel = buildInfographicDataModel({
      config: baseConfig,
      lang: 'tr',
      electionMode: 'parliamentary',
      parties: st.parties,
      alliances: st.alliances,
      projection: st.projection,
      baselineProjection: st.baselineProjection,
      presCandidates: st.presCandidates,
      presRoundView: 'round1',
      presidentialProjection: st.presidentialProjection,
      localProjection: st.localProjection,
      localDefections: st.localDefections,
      customSelection: sel,
    });
    expect(parlModel.isCustomSelection).toBe(true);
    expect(parlModel.totalPrimaryCount).toBe(
      st.projection.provinceResults['45'].mpCount + st.projection.provinceResults['20'].mpCount
    );
    expect(parlModel.decidedLabel).toContain('MV*');
  });
});
