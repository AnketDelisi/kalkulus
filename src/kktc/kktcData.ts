import {
  AbroadVoteConfig,
  BaselineDataset,
  ElectoralDistrictConfig,
  IlceData,
  PartyConfig,
  ProvinceConfig,
} from '../types/election';

export type KktcBaselineId =
  | 'kktc_2026_tek_bolge'
  | 'kktc_2022_tek_bolge'
  | 'kktc_2022_sandik_bolgesel';

export function isKktcTekBolgeBaseline(id: KktcBaselineId): boolean {
  return id !== 'kktc_2022_sandik_bolgesel';
}

export const KKTC_PARTY_COLORS: Record<string, string> = {
  UBP: '#F58220',
  CTP: '#16A34A',
  DP: '#1E3A8A',
  HP: '#2563EB',
  YDP: '#0891B2',
  TDP: '#DC2626',
  TAM: '#0EA5E9',
  BY: '#7C3AED',
  TKP: '#9F1239',
  OTHER: '#64748B',
};

export const KKTC_DEFAULT_PARTIES: PartyConfig[] = [
  {
    id: 'UBP',
    shortName: 'UBP',
    fullName: 'Ulusal Birlik Partisi',
    color: KKTC_PARTY_COLORS.UBP,
    logoUrl: 'logos/UBP.svg',
    allianceId: null,
  },
  {
    id: 'CTP',
    shortName: 'CTP',
    fullName: 'Cumhuriyetçi Türk Partisi',
    color: KKTC_PARTY_COLORS.CTP,
    logoUrl: 'logos/CTP.svg',
    allianceId: null,
  },
  {
    id: 'DP',
    shortName: 'DP',
    fullName: 'Demokrat Parti',
    color: KKTC_PARTY_COLORS.DP,
    logoUrl: 'logos/DPKKTC.svg',
    allianceId: null,
  },
  {
    id: 'HP',
    shortName: 'HP',
    fullName: 'Halkın Partisi',
    color: KKTC_PARTY_COLORS.HP,
    logoUrl: 'logos/HPKKTC.svg',
    allianceId: null,
  },
  {
    id: 'YDP',
    shortName: 'YDP',
    fullName: 'Yeniden Doğuş Partisi',
    color: KKTC_PARTY_COLORS.YDP,
    logoUrl: 'logos/YDP.svg',
    allianceId: null,
  },
  {
    id: 'TDP',
    shortName: 'TDP',
    fullName: 'Toplumcu Demokrasi Partisi',
    color: KKTC_PARTY_COLORS.TDP,
    logoUrl: 'logos/TDP.svg',
    allianceId: null,
  },
  {
    id: 'TAM',
    shortName: 'TAM',
    fullName: 'Toplumsal Adalet ve Mücadele Partisi',
    color: KKTC_PARTY_COLORS.TAM,
    logoUrl: 'logos/TAM.svg',
    allianceId: null,
  },
  {
    id: 'BY',
    shortName: 'BY',
    fullName: 'Bağımsızlık Yolu',
    color: KKTC_PARTY_COLORS.BY,
    logoUrl: 'logos/BY.svg',
    allianceId: null,
  },
  {
    id: 'TKP',
    shortName: 'TKP',
    fullName: 'Toplumcu Kurtuluş Partisi Yeni Güçler',
    color: KKTC_PARTY_COLORS.TKP,
    logoUrl: 'logos/TKPKKTC.svg',
    allianceId: null,
  },
  {
    id: 'OTHER',
    shortName: 'Diğer',
    fullName: 'Bağımsızlar / Diğer',
    color: KKTC_PARTY_COLORS.OTHER,
    allianceId: null,
    isOther: true,
  },
];

export const KKTC_OFFICIAL_2022_SEATS: Record<string, number> = {
  UBP: 24,
  CTP: 18,
  DP: 3,
  HP: 3,
  YDP: 2,
  TDP: 0,
  TAM: 0,
  BY: 0,
  TKP: 0,
  OTHER: 0,
};

export const KKTC_OFFICIAL_2022_DISTRICT_SEATS: Record<string, Record<string, number>> = {
  '01': { UBP: 7, CTP: 6, DP: 1, HP: 1, YDP: 1 },
  '02': { UBP: 6, CTP: 4, DP: 1, HP: 1, YDP: 1 },
  '03': { UBP: 5, CTP: 4, DP: 1, HP: 1, YDP: 0 },
  '04': { UBP: 3, CTP: 2 },
  '05': { UBP: 2, CTP: 1 },
  '06': { UBP: 1, CTP: 1 },
};

export const KKTC_2022_MP_COUNTS: Record<string, number> = {
  '01': 16,
  '02': 13,
  '03': 11,
  '04': 5,
  '05': 3,
  '06': 2,
};

export const KKTC_2026_MP_COUNTS: Record<string, number> = {
  '01': 16,
  '02': 12,
  '03': 12,
  '04': 5,
  '05': 3,
  '06': 2,
};

interface KktcDistrictSeed {
  id: string;
  plateCode: number;
  name: string;
  mpCount: number;
  registeredVoters: number;
  turnout: number;
  validVoteRatio: number;
  lat: number;
  lng: number;
  officialPrefVotes: Record<string, number>;
}

// Official 23 Jan 2022 KKTC YSK district voters, ballot cast/valid ratios & candidate preference vote pools.
// Cast totals: 36,960 + 29,869 + 24,133 + 12,636 + 8,993 + 4,414 = 117,005 (57.41% of 203,792)
// Valid totals: 33,611 + 26,795 + 21,526 + 11,267 + 8,136 + 4,077 = 105,412 (90.09% valid ratio)
const KKTC_DISTRICT_SEEDS: KktcDistrictSeed[] = [
  {
    id: '01',
    plateCode: 1,
    name: 'Lefkoşa',
    mpCount: 16,
    registeredVoters: 65428,
    turnout: 56.4896,
    validVoteRatio: 90.9389,
    lat: 35.185,
    lng: 33.382,
    officialPrefVotes: {
      UBP: 649407,
      CTP: 526025,
      DP: 122059,
      HP: 111188,
      YDP: 105731,
      TDP: 72952,
      TAM: 0,
      BY: 32865,
      TKP: 26370,
      OTHER: 0,
    },
  },
  {
    id: '02',
    plateCode: 2,
    name: 'Gazimağusa',
    mpCount: 13,
    registeredVoters: 51149,
    turnout: 58.3961,
    validVoteRatio: 89.7084,
    lat: 35.125,
    lng: 33.941,
    officialPrefVotes: {
      UBP: 526485,
      CTP: 423594,
      DP: 99699,
      HP: 88983,
      YDP: 86055,
      TDP: 58102,
      TAM: 0,
      BY: 25643,
      TKP: 20719,
      OTHER: 0,
    },
  },
  {
    id: '03',
    plateCode: 3,
    name: 'Girne',
    mpCount: 11,
    registeredVoters: 44684,
    turnout: 54.0081,
    validVoteRatio: 89.1974,
    lat: 35.336,
    lng: 33.318,
    officialPrefVotes: {
      UBP: 443902,
      CTP: 357667,
      DP: 83439,
      HP: 75669,
      YDP: 72541,
      TDP: 50684,
      TAM: 0,
      BY: 21319,
      TKP: 17341,
      OTHER: 0,
    },
  },
  {
    id: '04',
    plateCode: 4,
    name: 'İskele',
    mpCount: 5,
    registeredVoters: 20550,
    turnout: 61.4891,
    validVoteRatio: 89.1659,
    lat: 35.287,
    lng: 33.891,
    officialPrefVotes: {
      UBP: 201703,
      CTP: 161850,
      DP: 37394,
      HP: 33454,
      YDP: 32561,
      TDP: 21904,
      TAM: 0,
      BY: 9651,
      TKP: 7603,
      OTHER: 0,
    },
  },
  {
    id: '05',
    plateCode: 5,
    name: 'Güzelyurt',
    mpCount: 3,
    registeredVoters: 15042,
    turnout: 59.7859,
    validVoteRatio: 90.4704,
    lat: 35.198,
    lng: 32.992,
    officialPrefVotes: {
      UBP: 122736,
      CTP: 97664,
      DP: 22247,
      HP: 19688,
      YDP: 19545,
      TDP: 12948,
      TAM: 0,
      BY: 5701,
      TKP: 4581,
      OTHER: 0,
    },
  },
  {
    id: '06',
    plateCode: 6,
    name: 'Lefke',
    mpCount: 2,
    registeredVoters: 6939,
    turnout: 63.6115,
    validVoteRatio: 92.3652,
    lat: 35.112,
    lng: 32.849,
    officialPrefVotes: {
      UBP: 81535,
      CTP: 64958,
      DP: 14820,
      HP: 13281,
      YDP: 13064,
      TDP: 8628,
      TAM: 0,
      BY: 3907,
      TKP: 3012,
      OTHER: 0,
    },
  },
];

// Finalized 6 Dec 2026 YSK voter roll (227,642 voters) and reapportioned district MPs (16, 12, 12, 5, 3, 2).
// Post-Oct 2026 abolition of karma oy eliminates cross-party split-ticket invalidation (~95% valid ballot rate).
const KKTC_2026_VOTERS: Record<string, number> = {
  '01': 72984,
  '02': 56053,
  '03': 53381,
  '04': 22463,
  '05': 15450,
  '06': 7311,
};

export const KKTC_2026_DISTRICT_SEEDS: KktcDistrictSeed[] = KKTC_DISTRICT_SEEDS.map((s) => ({
  ...s,
  mpCount: KKTC_2026_MP_COUNTS[s.id] ?? s.mpCount,
  registeredVoters: KKTC_2026_VOTERS[s.id] ?? s.registeredVoters,
  validVoteRatio: 95.0,
}));

// Synthetic district lean multipliers for the "What-If Regional" scenario (not empirical YSK sandık shares).
const SYNTHETIC_REGIONAL_TILT_FACTORS: Record<string, Record<string, number>> = {
  '01': { UBP: 0.92, CTP: 1.12, DP: 0.96, HP: 1.16, YDP: 0.70, TDP: 1.18, TAM: 1.0, BY: 1.16, TKP: 1.14 },
  '02': { UBP: 1.04, CTP: 0.92, DP: 1.04, HP: 0.88, YDP: 1.35, TDP: 0.85, TAM: 1.0, BY: 0.88, TKP: 0.90 },
  '03': { UBP: 0.94, CTP: 1.08, DP: 0.95, HP: 1.14, YDP: 0.88, TDP: 1.12, TAM: 1.0, BY: 1.10, TKP: 1.08 },
  '04': { UBP: 1.18, CTP: 0.72, DP: 1.10, HP: 0.75, YDP: 1.75, TDP: 0.65, TAM: 1.0, BY: 0.68, TKP: 0.70 },
  '05': { UBP: 1.12, CTP: 0.94, DP: 1.24, HP: 0.86, YDP: 0.82, TDP: 0.92, TAM: 1.0, BY: 0.90, TKP: 0.92 },
  '06': { UBP: 1.06, CTP: 1.10, DP: 0.85, HP: 0.95, YDP: 0.75, TDP: 0.95, TAM: 1.0, BY: 0.96, TKP: 0.96 },
};

const COMPETING_2022_KEYS = ['UBP', 'CTP', 'DP', 'HP', 'YDP', 'TDP', 'BY', 'TKP'];

const DISABLED_ABROAD_CONFIG: AbroadVoteConfig = {
  enabled: false,
  syncWithNationalSwing: false,
  registeredVoters: 0,
  turnout: 0,
  validVoteRatio: 94.0,
  partyShares: {},
};

// Exact official 23 Jan 2022 national shares directly from the 5,112,874 preference-vote totals
export const KKTC_2022_OFFICIAL_NAT_PREF_SHARES: Record<string, number> = (() => {
  const natPref: Record<string, number> = {};
  let totalPref = 0;
  for (const k of COMPETING_2022_KEYS) {
    const sum = KKTC_DISTRICT_SEEDS.reduce((acc, s) => acc + (s.officialPrefVotes[k] || 0), 0);
    natPref[k] = sum;
    totalPref += sum;
  }
  const out: Record<string, number> = { TAM: 0, OTHER: 0 };
  for (const k of COMPETING_2022_KEYS) {
    out[k] = totalPref > 0 ? Number(((natPref[k] / totalPref) * 100).toFixed(4)) : 0;
  }
  return out;
})();

// Per-district residual ratio (districtPrefShare / officialNatPrefShare) capturing 2022 karma oy candidate-list skews.
export const KKTC_2022_KARMA_RESIDUAL: Record<string, Record<string, number>> = (() => {
  const unroundedNat: Record<string, number> = {};
  let totalPref = 0;
  for (const k of COMPETING_2022_KEYS) {
    const s = KKTC_DISTRICT_SEEDS.reduce((acc, d) => acc + (d.officialPrefVotes[k] || 0), 0);
    unroundedNat[k] = s;
    totalPref += s;
  }
  const out: Record<string, Record<string, number>> = {};
  for (const seed of KKTC_DISTRICT_SEEDS) {
    const dSum = COMPETING_2022_KEYS.reduce((s, k) => s + (seed.officialPrefVotes[k] || 0), 0);
    const ratios: Record<string, number> = { TAM: 1, OTHER: 1 };
    for (const k of COMPETING_2022_KEYS) {
      const natPct = totalPref > 0 ? (unroundedNat[k] / totalPref) * 100 : 0;
      const distPct = dSum > 0 ? ((seed.officialPrefVotes[k] || 0) / dSum) * 100 : 0;
      ratios[k] = natPct > 0 ? distPct / natPct : 1;
    }
    out[seed.id] = ratios;
  }
  return out;
})();

function computeValidBallots(seed: KktcDistrictSeed): number {
  return Math.round(
    Math.round(seed.registeredVoters * (seed.turnout / 100)) * (seed.validVoteRatio / 100)
  );
}

function buildBaselineFromDistrictShares(
  id: KktcBaselineId,
  nameTr: string,
  nameEn: string,
  seeds: KktcDistrictSeed[],
  districtSharesById: Record<string, Record<string, number>>
): BaselineDataset {
  const provinces: ProvinceConfig[] = [];
  const districts: ElectoralDistrictConfig[] = [];
  const ilceler: IlceData[] = [];

  let totalVoters = 0;
  let totalVotesCast = 0;
  let totalValidVotes = 0;
  const nationalVotes: Record<string, number> = {};
  for (const p of KKTC_DEFAULT_PARTIES) nationalVotes[p.id] = 0;

  for (const seed of seeds) {
    provinces.push({
      id: seed.id,
      plateCode: seed.plateCode,
      name: seed.name,
      region: 'KKTC',
      districtIds: [seed.id],
      lat: seed.lat,
      lng: seed.lng,
    });
    districts.push({
      id: seed.id,
      ilId: seed.id,
      name: seed.name,
      mpCount: seed.mpCount,
    });

    const shares = districtSharesById[seed.id];
    ilceler.push({
      id: `${seed.id}-01`,
      name: `${seed.name} Merkez`,
      ilId: seed.id,
      districtId: seed.id,
      registeredVoters: seed.registeredVoters,
      turnout: seed.turnout,
      validVoteRatio: seed.validVoteRatio,
      partyShares: shares,
      lat: seed.lat,
      lng: seed.lng,
    });

    const cast = Math.round(seed.registeredVoters * (seed.turnout / 100));
    const valid = Math.round(cast * (seed.validVoteRatio / 100));
    totalVoters += seed.registeredVoters;
    totalVotesCast += cast;
    totalValidVotes += valid;
    for (const p of KKTC_DEFAULT_PARTIES) {
      nationalVotes[p.id] += valid * ((shares[p.id] ?? 0) / 100);
    }
  }

  const nationalBaseShares: Record<string, number> = {};
  for (const p of KKTC_DEFAULT_PARTIES) {
    nationalBaseShares[p.id] =
      totalValidVotes > 0 ? Number(((nationalVotes[p.id] / totalValidVotes) * 100).toFixed(4)) : 0;
  }

  return {
    id,
    nameTr,
    nameEn,
    provinces,
    districts,
    ilceler,
    abroad: DISABLED_ABROAD_CONFIG,
    nationalBaseShares,
    nationalBaseTurnout:
      totalVoters > 0 ? Number(((totalVotesCast / totalVoters) * 100).toFixed(2)) : 57.41,
  };
}

function buildUniform2022TekBolgeShares(): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const seed of KKTC_DISTRICT_SEEDS) {
    out[seed.id] = { ...KKTC_2022_OFFICIAL_NAT_PREF_SHARES };
  }
  return out;
}

// In Dec 2026 (karma oy abolished, TKP-YG not running, TAM Parti newly competing):
// carry forward 2022 returning-party shares cleanly; assign 2022 TKP share (1.5574%) to OTHER, TAM starts at 0% until polled.
const KKTC_2026_UNIFORM_SHARES: Record<string, number> = {
  UBP: 39.6209,
  CTP: 31.9147,
  DP: 7.4255,
  HP: 6.6941,
  YDP: 6.4445,
  TDP: 4.4049,
  TAM: 0,
  BY: 1.938,
  TKP: 0,
  OTHER: 1.5574,
};

function build2026TekBolgeShares(): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const seed of KKTC_2026_DISTRICT_SEEDS) {
    out[seed.id] = { ...KKTC_2026_UNIFORM_SHARES };
  }
  return out;
}

function buildSandikBolgeselShares(): Record<string, Record<string, number>> {
  // Exact 2022 official party preference shares scaled onto actual 105,412 valid ballots
  const districtValid: Record<string, number> = {};
  const nationalTargetVotes: Record<string, number> = {};
  for (const k of COMPETING_2022_KEYS) nationalTargetVotes[k] = 0;

  let totalValid = 0;
  for (const seed of KKTC_DISTRICT_SEEDS) {
    const v = computeValidBallots(seed);
    districtValid[seed.id] = v;
    totalValid += v;
    for (const k of COMPETING_2022_KEYS) {
      nationalTargetVotes[k] += v * ((KKTC_2022_OFFICIAL_NAT_PREF_SHARES[k] || 0) / 100);
    }
  }

  const matrix: Record<string, Record<string, number>> = {};
  for (const seed of KKTC_DISTRICT_SEEDS) {
    matrix[seed.id] = {};
    const factors = SYNTHETIC_REGIONAL_TILT_FACTORS[seed.id] || {};
    for (const k of COMPETING_2022_KEYS) {
      const natShare = totalValid > 0 ? nationalTargetVotes[k] / totalValid : 0;
      matrix[seed.id][k] = districtValid[seed.id] * natShare * (factors[k] ?? 1);
    }
  }

  // 40-iteration Iterative Proportional Fitting locking row sums (districtValid) & column sums
  for (let iter = 0; iter < 40; iter++) {
    for (const seed of KKTC_DISTRICT_SEEDS) {
      const row = matrix[seed.id];
      const rowSum = COMPETING_2022_KEYS.reduce((s, k) => s + row[k], 0);
      if (rowSum > 0) {
        const scale = districtValid[seed.id] / rowSum;
        for (const k of COMPETING_2022_KEYS) row[k] *= scale;
      }
    }
    for (const k of COMPETING_2022_KEYS) {
      const colSum = KKTC_DISTRICT_SEEDS.reduce((s, seed) => s + matrix[seed.id][k], 0);
      if (colSum > 0) {
        const scale = nationalTargetVotes[k] / colSum;
        for (const seed of KKTC_DISTRICT_SEEDS) matrix[seed.id][k] *= scale;
      }
    }
  }

  const out: Record<string, Record<string, number>> = {};
  for (const seed of KKTC_DISTRICT_SEEDS) {
    const row = matrix[seed.id];
    const rowSum = COMPETING_2022_KEYS.reduce((s, k) => s + row[k], 0);
    const shares: Record<string, number> = { TAM: 0, OTHER: 0 };
    for (const k of COMPETING_2022_KEYS) {
      shares[k] = rowSum > 0 ? (row[k] / rowSum) * 100 : 0;
    }
    out[seed.id] = shares;
  }
  return out;
}

const TEK_BOLGE_2026_SHARES = build2026TekBolgeShares();
const TEK_BOLGE_2022_SHARES = buildUniform2022TekBolgeShares();
const SANDIK_BOLGESEL_SHARES = buildSandikBolgeselShares();

export const KKTC_BASELINE_2026_TEK_BOLGE: BaselineDataset = buildBaselineFromDistrictShares(
  'kktc_2026_tek_bolge',
  '6 Aralık 2026 · Güncel Tek Seçim Bölgesi (Karma Oy Yok)',
  '6 Dec 2026 · Current Single National List (No Karma Oy)',
  KKTC_2026_DISTRICT_SEEDS,
  TEK_BOLGE_2026_SHARES
);

export const KKTC_BASELINE_TEK_BOLGE: BaselineDataset = buildBaselineFromDistrictShares(
  'kktc_2022_tek_bolge',
  '23 Ocak 2022 · Resmî Tek Seçim Bölgesi',
  '23 Jan 2022 · Official Single National Constituency',
  KKTC_DISTRICT_SEEDS,
  TEK_BOLGE_2022_SHARES
);

export const KKTC_BASELINE_SANDIK_BOLGESEL: BaselineDataset = buildBaselineFromDistrictShares(
  'kktc_2022_sandik_bolgesel',
  'Bölgesel Senaryo (Sentetik İlçe Eğilimli)',
  'Regional What-If (Synthetic District Leans)',
  KKTC_DISTRICT_SEEDS,
  SANDIK_BOLGESEL_SHARES
);

export function getKktcBaseline(id: KktcBaselineId): BaselineDataset {
  if (id === 'kktc_2022_tek_bolge') return KKTC_BASELINE_TEK_BOLGE;
  if (id === 'kktc_2022_sandik_bolgesel') return KKTC_BASELINE_SANDIK_BOLGESEL;
  return KKTC_BASELINE_2026_TEK_BOLGE;
}
