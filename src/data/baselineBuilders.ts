import {
  AbroadVoteConfig,
  BaselineDataset,
  IlceData,
} from '../types/election';

export const EMPTY_BASELINE_STUB: BaselineDataset = {
  id: 'blended_90_10',
  nameTr: 'Yükleniyor...',
  nameEn: 'Loading...',
  provinces: [],
  districts: [],
  ilceler: [],
  abroad: {
    enabled: false,
    syncWithNationalSwing: true,
    registeredVoters: 0,
    turnout: 50,
    validVoteRatio: 98,
    partyShares: {},
  },
  nationalBaseShares: {},
  nationalBaseTurnout: 85,
};

const JOINT_2023_PROVINCE_SPLITS: Record<
  string,
  { withdrawn: string; host: string; withdrawnRatio: number }
> = {
  // 7 provinces where CHP = 0% in 2023 (ran on IYI list)
  '68': { withdrawn: 'CHP', host: 'IYI', withdrawnRatio: 0.3778 }, // Aksaray
  '69': { withdrawn: 'CHP', host: 'IYI', withdrawnRatio: 0.5842 }, // Bayburt
  '13': { withdrawn: 'CHP', host: 'IYI', withdrawnRatio: 0.4241 }, // Bitlis
  '18': { withdrawn: 'CHP', host: 'IYI', withdrawnRatio: 0.6860 }, // Çankırı
  '29': { withdrawn: 'CHP', host: 'IYI', withdrawnRatio: 0.6510 }, // Gümüşhane
  '49': { withdrawn: 'CHP', host: 'IYI', withdrawnRatio: 0.5351 }, // Muş
  '66': { withdrawn: 'CHP', host: 'IYI', withdrawnRatio: 0.6908 }, // Yozgat
  // 9 provinces where IYI = 0% in 2023 (ran on CHP list) — blended 2018-general + 2024-local ratios
  '02': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.18 }, // Adıyaman
  '74': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.18 }, // Bartın
  '72': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.22 }, // Batman
  '19': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.22 }, // Çorum
  '81': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.30 }, // Düzce
  '24': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.14 }, // Erzincan
  '30': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.16 }, // Hakkari
  '53': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.24 }, // Rize
  '65': { withdrawn: 'IYI', host: 'CHP', withdrawnRatio: 0.22 }, // Van
};

const TIP_2023_SIBLING_CHP_RATIO: Record<string, { ratio: number; max: number }> = {
  '35-1': { ratio: 0.135, max: 8.5 }, // İzmir 1. Bölge (sibling 35-2: TIP 5.49% / CHP 40.5%)
  '06-1': { ratio: 0.088, max: 7.5 }, // Ankara 1. Bölge (siblings 06-2/06-3 blended)
  '16-2': { ratio: 0.049, max: 4.0 }, // Bursa 2. Bölge (sibling 16-1: TIP 1.34% / CHP 27.3%)
};

export function dealias2023IlceShares(
  ilce: IlceData,
  ilce24?: IlceData
): Record<string, number> {
  let nextShares: Record<string, number> | null = null;
  const split = JOINT_2023_PROVINCE_SPLITS[ilce.ilId];

  if (split) {
    const withdrawnVal = ilce.partyShares[split.withdrawn] ?? 0;
    const hostVal = ilce.partyShares[split.host] ?? 0;
    if (withdrawnVal === 0 && hostVal > 0) {
      let ratio = split.withdrawnRatio;
      if (ilce24 && ilce24.registeredVoters > 0) {
        let w24 = ilce24.partyShares[split.withdrawn] ?? 0;
        const h24 = ilce24.partyShares[split.host] ?? 0;
        if (split.withdrawn === 'IYI') {
          w24 *= 1.8; // Correct for İYİ's 2024 local drop vs CHP's surge
        }
        const sum24 = w24 + h24;
        if (sum24 > 0.5) {
          const ilceRatio24 = w24 / sum24;
          const nWeight = Math.max(0, ilce24.registeredVoters);
          ratio = (nWeight * ilceRatio24 + 25000 * split.withdrawnRatio) / (nWeight + 25000);
          ratio = Math.max(0.02, Math.min(0.95, ratio));
        }
      }
      const withdrawnShare = Number((hostVal * ratio).toFixed(2));
      const hostShare = Number((hostVal - withdrawnShare).toFixed(2));
      nextShares = {
        ...ilce.partyShares,
        [split.withdrawn]: withdrawnShare,
        [split.host]: hostShare,
      };
    }
  }

  const working = nextShares ?? ilce.partyShares;

  // Impute 2023-absent TIP (33 districts where TIP didn't field a list in 2023)
  if ((working.TIP ?? 0) === 0) {
    const chpShare = working.CHP ?? 0;
    const demShare = working.DEM ?? 0;
    const siblingSpec = TIP_2023_SIBLING_CHP_RATIO[ilce.districtId];
    const tipImputed = siblingSpec
      ? Math.min(siblingSpec.max, chpShare * siblingSpec.ratio)
      : Math.min(
          4.5,
          (ilce24?.partyShares.TIP ?? 0) * 2.2 + chpShare * 0.02 + demShare * 0.008
        );

    if (tipImputed >= 0.08) {
      if (!nextShares) nextShares = { ...ilce.partyShares };
      let remaining = Number(tipImputed.toFixed(2));
      const targetChp = Math.min(remaining * 0.65, Math.max(0, nextShares.CHP ?? 0));
      nextShares.CHP = Number(((nextShares.CHP ?? 0) - targetChp).toFixed(2));
      remaining -= targetChp;

      const targetDem = Math.min(remaining, Math.max(0, nextShares.DEM ?? 0));
      nextShares.DEM = Number(((nextShares.DEM ?? 0) - targetDem).toFixed(2));
      remaining -= targetDem;

      if (remaining > 0) {
        const extraChp = Math.min(remaining, Math.max(0, nextShares.CHP ?? 0));
        nextShares.CHP = Number(((nextShares.CHP ?? 0) - extraChp).toFixed(2));
        remaining -= extraChp;
      }
      if (remaining > 0) {
        const extraOther = Math.min(remaining, Math.max(0, nextShares.OTHER ?? 0));
        nextShares.OTHER = Number(((nextShares.OTHER ?? 0) - extraOther).toFixed(2));
        remaining -= extraOther;
      }
      const actualAdded = Number((tipImputed - remaining).toFixed(2));
      if (actualAdded > 0) {
        nextShares.TIP = actualAdded;
      }
    }
  }

  // Impute 2023-absent ZP (12 Eastern/SE provinces where ZP didn't field a list in 2023)
  const workingAfterTip = nextShares ?? ilce.partyShares;
  if ((workingAfterTip.ZP ?? 0) === 0) {
    const zpImputed = Number(
      Math.min(2.0, Math.max(0.15, (ilce24?.partyShares.ZP ?? 0) * 0.85)).toFixed(2)
    );
    if (zpImputed > 0) {
      if (!nextShares) nextShares = { ...ilce.partyShares };
      let remaining = zpImputed;
      for (const donor of ['OTHER', 'MHP', 'AKP'] as const) {
        if (remaining <= 0) break;
        const avail = Math.max(0, nextShares[donor] ?? 0);
        const take = Math.min(remaining, avail);
        nextShares[donor] = Number((avail - take).toFixed(2));
        remaining = Number((remaining - take).toFixed(2));
      }
      const actualAdded = Number((zpImputed - remaining).toFixed(2));
      if (actualAdded > 0) {
        nextShares.ZP = actualAdded;
      }
    }
  }

  return nextShares ?? ilce.partyShares;
}

function foldShareRecordIntoOther(
  rec: Record<string, number>,
  partyId: string
): Record<string, number> {
  if (!(partyId in rec)) return rec;
  const val = rec[partyId] ?? 0;
  const next: Record<string, number> = { ...rec };
  next.OTHER = Number(((next.OTHER ?? 0) + val).toFixed(2));
  delete next[partyId];
  return next;
}

/**
 * Folds a party's share back into OTHER across ilceler, abroad, and national base shares
 * without altering any other party's shares.
 */
export function foldPartyIntoOther(ds: BaselineDataset, partyId: string): BaselineDataset {
  const hasTop = partyId in ds.nationalBaseShares || partyId in ds.abroad.partyShares;
  if (!hasTop && !ds.ilceler.some((i) => partyId in i.partyShares)) {
    return ds;
  }
  return {
    ...ds,
    ilceler: ds.ilceler.map((i) => ({
      ...i,
      partyShares: foldShareRecordIntoOther(i.partyShares, partyId),
    })),
    abroad: {
      ...ds.abroad,
      partyShares: foldShareRecordIntoOther(ds.abroad.partyShares, partyId),
    },
    nationalBaseShares: foldShareRecordIntoOther(ds.nationalBaseShares, partyId),
  };
}

export function summarizeNationalFromIlceler(
  ilceler: IlceData[],
  abroad?: AbroadVoteConfig
): { nationalBaseShares: Record<string, number>; nationalBaseTurnout: number } {
  let totalReg = 0;
  let totalCast = 0;
  let totalValid = 0;
  const partyVoteSums: Record<string, number> = {};

  for (const ilce of ilceler) {
    totalReg += ilce.registeredVoters;
    const cast = ilce.registeredVoters * (ilce.turnout / 100);
    const valid = cast * (ilce.validVoteRatio / 100);
    totalCast += cast;
    totalValid += valid;
    for (const [pid, share] of Object.entries(ilce.partyShares)) {
      partyVoteSums[pid] = (partyVoteSums[pid] || 0) + valid * (share / 100);
    }
  }

  if (abroad?.enabled && abroad.registeredVoters > 0) {
    const abroadValid =
      abroad.registeredVoters * (abroad.turnout / 100) * (abroad.validVoteRatio / 100);
    totalValid += abroadValid;
    for (const [pid, share] of Object.entries(abroad.partyShares)) {
      partyVoteSums[pid] = (partyVoteSums[pid] || 0) + abroadValid * (share / 100);
    }
  }

  const nationalBaseShares: Record<string, number> = {};
  if (totalValid > 0) {
    for (const [pid, v] of Object.entries(partyVoteSums)) {
      nationalBaseShares[pid] = (v / totalValid) * 100;
    }
  }
  return {
    nationalBaseShares,
    nationalBaseTurnout: totalReg > 0 ? (totalCast / totalReg) * 100 : 85.0,
  };
}

const DESPIKE_MINOR_PARTIES = new Set(['SAADET', 'DEVA', 'DP']);
const DESPIKE_MAJOR_PARTIES = new Set(['IYI', 'YRP', 'ZP', 'AKP', 'CHP']);
const DESPIKE_24_PARTIES = new Set([...DESPIKE_MINOR_PARTIES, ...DESPIKE_MAJOR_PARTIES]);
const EASTERN_BLACK_SEA_IDS = new Set(['53', '28', '29', '69', '08', '52']);
// Default YENİ / CHP split ratio aligned with Kalkülüs default scenario (32.61 vs 2.96)
const YENI_TO_CHP_LOCAL_RATIO = 32.61 / (32.61 + 2.96);

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function buildBlendedBaseline(
  base23: BaselineDataset,
  base24: BaselineDataset,
  weight23 = 0.9,
  weight24 = 0.1
): BaselineDataset {
  const ilce24Map = new Map<string, IlceData>();
  for (const i of base24.ilceler) {
    ilce24Map.set(i.id, i);
  }

  const absentIn23 = new Set<string>();
  for (const [pid, s24Nat] of Object.entries(base24.nationalBaseShares)) {
    if ((base23.nationalBaseShares[pid] ?? 0) <= 0.01 && (s24Nat ?? 0) > 0.05) {
      absentIn23.add(pid);
    }
  }

  const isDefaultParlBlend = weight23 >= 0.8;
  const shouldSeedYeni =
    isDefaultParlBlend &&
    (base23.nationalBaseShares.YENI ?? 0) <= 0.01 &&
    (base24.nationalBaseShares.YENI ?? 0) <= 0.01;

  // Precompute province medians & national means in 2024 for logarithmic de-spiking
  // (HUDAPAR intentionally stays raw so genuine multi-ilçe strongholds remain intact)
  const provBuckets24: Record<string, Record<string, number[]>> = {};
  for (const i24 of base24.ilceler) {
    if (!provBuckets24[i24.ilId]) provBuckets24[i24.ilId] = {};
    for (const pid of DESPIKE_24_PARTIES) {
      if (!provBuckets24[i24.ilId][pid]) provBuckets24[i24.ilId][pid] = [];
      provBuckets24[i24.ilId][pid].push(i24.partyShares[pid] ?? 0);
    }
  }
  const provMedian24: Record<string, Record<string, number>> = {};
  for (const [ilId, byPid] of Object.entries(provBuckets24)) {
    provMedian24[ilId] = {};
    for (const [pid, arr] of Object.entries(byPid)) {
      provMedian24[ilId][pid] = computeMedian(arr);
    }
  }

  const despike24 = (ilId: string, pid: string, raw: number): number => {
    const provMed = provMedian24[ilId]?.[pid] ?? 0;
    const natMean = Math.max(0.05, base24.nationalBaseShares[pid] ?? 0);
    const localRef = Math.max(provMed, natMean);
    const ceiling = DESPIKE_MINOR_PARTIES.has(pid)
      ? Math.max(localRef * 2.5, natMean * 3.0)
      : Math.max(localRef * 1.9, natMean * 2.4);
    return raw > ceiling ? ceiling + Math.log1p(raw - ceiling) * 0.6 : raw;
  };

  // Precompute structural proxy averages for scaling DEVA, DP, SAADET blends to exact 2024 national means
  const nat24Saadet = Math.max(0, base24.nationalBaseShares.SAADET ?? 0);
  const nat23Yrp = Math.max(0.01, base23.nationalBaseShares.YRP ?? 0);
  const nat24Deva = Math.max(0, base24.nationalBaseShares.DEVA ?? 0);
  const nat24Dp = Math.max(0, base24.nationalBaseShares.DP ?? 0);

  let totalVoters24 = 0;
  let sumDevaProxy = 0;
  let sumDpProxy = 0;
  const shouldSeedA =
    (base23.nationalBaseShares.A ?? 0) <= 0.01 &&
    (base24.nationalBaseShares.A ?? 0) <= 0.01;
  const aPillars: Array<{
    id: string;
    ilId: string;
    voters: number;
    urbanFactor: number;
    lostCumhur: number;
    lostIyi: number;
    iyi23: number;
    bbp: number;
    mhp: number;
  }> = [];
  let sumLC = 0;
  let sumLI = 0;
  let sumIYI = 0;
  let sumBBP = 0;
  let sumMHP = 0;
  const rawAScores = new Map<string, number>();
  let sumAWeighted = 0;

  // Voter-weighted sums for upgraded existing-party electorate mixes (default parl blend only)
  let sumChp23 = 0;
  let sumChp24Raw = 0;
  let sumChpExpand24 = 0;
  let sumLostIyiAll = 0;
  let sumIyi23All = 0;
  let sumIyi24Raw = 0;
  let sumIyi24Despiked = 0;
  let sumYrp23 = 0;
  let sumYrp24Raw = 0;
  let sumYrp24Despiked = 0;
  let sumLostAkpCons = 0;
  let sumZp23 = 0;
  let sumZp24Raw = 0;
  let sumZp24Despiked = 0;
  let sumZpYouth = 0;
  let sumAkp23 = 0;
  let sumAkp24Raw = 0;
  let sumAkp24Despiked = 0;

  for (const i23 of base23.ilceler) {
    const i24 = ilce24Map.get(i23.id);
    const baseShares23 = dealias2023IlceShares(i23, i24);
    const voters = (i24?.registeredVoters ?? 0) > 0 ? i24!.registeredVoters : i23.registeredVoters;
    totalVoters24 += voters;

    const urbanNorm = Math.max(0, Math.min(1, (Math.log10(Math.max(1000, voters)) - 3.0) / 2.6));
    const urbanFactor = 0.65 + 0.35 * urbanNorm;

    const devaProxy =
      (0.45 * (baseShares23.CHP ?? 0) +
        0.3 * (baseShares23.IYI ?? 0) +
        0.25 * (baseShares23.AKP ?? 0)) *
      urbanFactor;
    sumDevaProxy += devaProxy * voters;

    const dpProxy =
      0.55 * (baseShares23.IYI ?? 0) +
      0.3 * (baseShares23.AKP ?? 0) +
      0.15 * (baseShares23.CHP ?? 0);
    sumDpProxy += dpProxy * voters;

    if (isDefaultParlBlend) {
      const nonDem = 1 - Math.min(0.8, (baseShares23.DEM ?? 0) / 65);
      const chp23 = baseShares23.CHP ?? 0;
      const chp24Raw = i24?.partyShares.CHP ?? 0;
      const chp24Despiked = despike24(i23.ilId, 'CHP', chp24Raw);
      const chpGain24 = Math.max(0, chp24Despiked - chp23);
      const chpExpand24 = 0.5 * chp24Despiked + 0.5 * chpGain24;

      const iyi23 = baseShares23.IYI ?? 0;
      const iyi24Raw = i24?.partyShares.IYI ?? 0;
      const iyi24Despiked = despike24(i23.ilId, 'IYI', iyi24Raw);
      const lostIyi = Math.max(0, iyi23 - iyi24Raw);

      const mhp23 = baseShares23.MHP ?? 0;
      const mhp24Raw = i24?.partyShares.MHP ?? 0;
      const lostMhp = Math.max(0, mhp23 - mhp24Raw);

      const akp23 = baseShares23.AKP ?? 0;
      const akp24Raw = i24?.partyShares.AKP ?? 0;
      const akp24Despiked = despike24(i23.ilId, 'AKP', akp24Raw);
      const lostAkpCons = Math.min(25, Math.max(0, akp23 - akp24Raw)) * nonDem;

      const yrp23 = baseShares23.YRP ?? 0;
      const yrp24Raw = i24?.partyShares.YRP ?? 0;
      const yrp24Despiked = despike24(i23.ilId, 'YRP', yrp24Raw);

      const zp23 = baseShares23.ZP ?? 0;
      const zp24Raw = i24?.partyShares.ZP ?? 0;
      const zp24Despiked = despike24(i23.ilId, 'ZP', zp24Raw);
      const zpYouth = (lostIyi + 0.5 * lostMhp) * (0.72 + 0.28 * urbanNorm);

      sumChp23 += chp23 * voters;
      sumChp24Raw += chp24Raw * voters;
      sumChpExpand24 += chpExpand24 * voters;
      sumLostIyiAll += lostIyi * voters;
      sumIyi23All += iyi23 * voters;
      sumIyi24Raw += iyi24Raw * voters;
      sumIyi24Despiked += iyi24Despiked * voters;
      sumYrp23 += yrp23 * voters;
      sumYrp24Raw += yrp24Raw * voters;
      sumYrp24Despiked += yrp24Despiked * voters;
      sumLostAkpCons += lostAkpCons * voters;
      sumZp23 += zp23 * voters;
      sumZp24Raw += zp24Raw * voters;
      sumZp24Despiked += zp24Despiked * voters;
      sumZpYouth += zpYouth * voters;
      sumAkp23 += akp23 * voters;
      sumAkp24Raw += akp24Raw * voters;
      sumAkp24Despiked += akp24Despiked * voters;
    }

    if (shouldSeedA) {
      const nonDem = 1 - Math.min(0.8, (baseShares23.DEM ?? 0) / 65);
      const lostCumhur =
        Math.min(
          28,
          Math.max(
            0,
            (baseShares23.AKP ?? 0) +
              (baseShares23.MHP ?? 0) -
              ((i24?.partyShares.AKP ?? 0) + (i24?.partyShares.MHP ?? 0))
          )
        ) * nonDem;
      const lostIyi = Math.max(0, (baseShares23.IYI ?? 0) - (i24?.partyShares.IYI ?? 0));
      const iyi23 = baseShares23.IYI ?? 0;
      const bbp = Math.min(4.0, baseShares23.BBP ?? 0);
      const mhp = Math.min(30, baseShares23.MHP ?? 0);
      const aUrbanFactor = 0.72 + 0.28 * urbanNorm;

      sumLC += lostCumhur * voters;
      sumLI += lostIyi * voters;
      sumIYI += iyi23 * voters;
      sumBBP += bbp * voters;
      sumMHP += mhp * voters;
      aPillars.push({
        id: i23.id,
        ilId: i23.ilId,
        voters,
        urbanFactor: aUrbanFactor,
        lostCumhur,
        lostIyi,
        iyi23,
        bbp,
        mhp,
      });
    }
  }

  if (shouldSeedA && totalVoters24 > 0) {
    const avgLC = Math.max(0.01, sumLC / totalVoters24);
    const avgLI = Math.max(0.01, sumLI / totalVoters24);
    const avgIYI = Math.max(0.01, sumIYI / totalVoters24);
    const avgBBP = Math.max(0.01, sumBBP / totalVoters24);
    const avgMHP = Math.max(0.01, sumMHP / totalVoters24);

    for (const p of aPillars) {
      const raw =
        0.35 * (p.lostCumhur / avgLC) +
        0.25 * (p.lostIyi / avgLI) +
        0.15 * (p.iyi23 / avgIYI) +
        0.15 * (p.bbp / avgBBP) +
        0.1 * (p.mhp / avgMHP);
      const gravity =
        p.ilId === '61' ? 1.2 : EASTERN_BLACK_SEA_IDS.has(p.ilId) ? 1.08 : 1.0;
      const aScore = raw * p.urbanFactor * gravity;
      rawAScores.set(p.id, aScore);
      sumAWeighted += aScore * p.voters;
    }
  }

  const avgDevaProxy = totalVoters24 > 0 ? Math.max(0.01, sumDevaProxy / totalVoters24) : 1;
  const avgDpProxy = totalVoters24 > 0 ? Math.max(0.01, sumDpProxy / totalVoters24) : 1;
  const aScale = sumAWeighted > 0 ? (1.0 * totalVoters24) / sumAWeighted : 0;

  const avgOf = (s: number) => (totalVoters24 > 0 ? Math.max(0.01, s / totalVoters24) : 0.01);
  const avgChp23 = avgOf(sumChp23);
  const avgChp24Raw = avgOf(sumChp24Raw);
  const avgChpExpand24 = avgOf(sumChpExpand24);
  const avgLostIyiAll = avgOf(sumLostIyiAll);
  const avgIyi23All = avgOf(sumIyi23All);
  const avgIyi24Raw = avgOf(sumIyi24Raw);
  const avgIyi24Despiked = avgOf(sumIyi24Despiked);
  const avgYrp23 = avgOf(sumYrp23);
  const avgYrp24Raw = avgOf(sumYrp24Raw);
  const avgYrp24Despiked = avgOf(sumYrp24Despiked);
  const avgLostAkpCons = avgOf(sumLostAkpCons);
  const avgZp23 = avgOf(sumZp23);
  const avgZp24Raw = avgOf(sumZp24Raw);
  const avgZp24Despiked = avgOf(sumZp24Despiked);
  const avgZpYouth = avgOf(sumZpYouth);
  const avgAkp23 = avgOf(sumAkp23);
  const avgAkp24Raw = avgOf(sumAkp24Raw);
  const avgAkp24Despiked = avgOf(sumAkp24Despiked);

  const targetChpHeritage = weight23 * avgChp23 + weight24 * avgChp24Raw;
  const targetIyi = weight23 * avgIyi23All + weight24 * avgIyi24Raw;
  const targetYrp = weight23 * avgYrp23 + weight24 * avgYrp24Raw;
  const targetZp = weight23 * avgZp23 + weight24 * avgZp24Raw;
  const targetAkp = weight23 * avgAkp23 + weight24 * avgAkp24Raw;

  const blendedIlceler: IlceData[] = base23.ilceler.map((i23) => {
    const i24 = ilce24Map.get(i23.id);
    const baseShares23 = dealias2023IlceShares(i23, i24);
    if (!i24) {
      return {
        ...i23,
        partyShares: baseShares23,
      };
    }

    const effVoters = i24.registeredVoters > 0 ? i24.registeredVoters : i23.registeredVoters;
    const urbanNorm = Math.max(0, Math.min(1, (Math.log10(Math.max(1000, effVoters)) - 3.0) / 2.6));
    const urbanFactor = 0.65 + 0.35 * urbanNorm;

    const allPartyIds = new Set<string>([
      ...Object.keys(baseShares23),
      ...Object.keys(i24.partyShares),
    ]);

    const nonDem = 1 - Math.min(0.8, (baseShares23.DEM ?? 0) / 65);
    const chp23 = baseShares23.CHP ?? 0;
    const chp24Despiked = despike24(i24.ilId, 'CHP', i24.partyShares.CHP ?? 0);
    const chpExpand24 = 0.5 * chp24Despiked + 0.5 * Math.max(0, chp24Despiked - chp23);
    const iyi23 = baseShares23.IYI ?? 0;
    const iyi24Despiked = despike24(i24.ilId, 'IYI', i24.partyShares.IYI ?? 0);
    const lostIyi = Math.max(0, iyi23 - (i24.partyShares.IYI ?? 0));
    const lostMhp = Math.max(0, (baseShares23.MHP ?? 0) - (i24.partyShares.MHP ?? 0));
    const lostAkpCons = Math.min(25, Math.max(0, (baseShares23.AKP ?? 0) - (i24.partyShares.AKP ?? 0))) * nonDem;
    const zpYouth = (lostIyi + 0.5 * lostMhp) * (0.72 + 0.28 * urbanNorm);

    const rawShares: Record<string, number> = {};
    let sum = 0;
    for (const pid of allPartyIds) {
      if (shouldSeedYeni && pid === 'CHP') continue;
      const s23 = baseShares23[pid] ?? 0;
      const s24 = i24.partyShares[pid] ?? 0;
      let blended: number;

      if (absentIn23.has(pid) && pid === 'SAADET') {
        const d24 = despike24(i24.ilId, 'SAADET', s24);
        const scaledYrp = (baseShares23.YRP ?? 0) * (nat24Saadet / nat23Yrp);
        blended = 0.55 * d24 + 0.45 * scaledYrp;
      } else if (absentIn23.has(pid) && pid === 'DEVA') {
        const d24 = despike24(i24.ilId, 'DEVA', s24);
        const devaProxy =
          (0.45 * (baseShares23.CHP ?? 0) +
            0.3 * (baseShares23.IYI ?? 0) +
            0.25 * (baseShares23.AKP ?? 0)) *
          urbanFactor;
        blended = 0.7 * d24 + 0.3 * (devaProxy * (nat24Deva / avgDevaProxy));
      } else if (absentIn23.has(pid) && pid === 'DP') {
        const d24 = despike24(i24.ilId, 'DP', s24);
        const dpProxy =
          0.55 * (baseShares23.IYI ?? 0) +
          0.3 * (baseShares23.AKP ?? 0) +
          0.15 * (baseShares23.CHP ?? 0);
        blended = 0.7 * d24 + 0.3 * (dpProxy * (nat24Dp / avgDpProxy));
      } else if (absentIn23.has(pid)) {
        blended = s24;
      } else if (isDefaultParlBlend && pid === 'IYI') {
        const iyiScore =
          0.6 * (iyi23 / avgIyi23All) + 0.4 * (iyi24Despiked / avgIyi24Despiked);
        blended = iyiScore * targetIyi;
      } else if (isDefaultParlBlend && pid === 'YRP') {
        const yrp24Despiked = despike24(i24.ilId, 'YRP', s24);
        const yrpScore =
          0.45 * (s23 / avgYrp23) +
          0.4 * (yrp24Despiked / avgYrp24Despiked) +
          0.15 * (lostAkpCons / avgLostAkpCons);
        blended = yrpScore * targetYrp;
      } else if (isDefaultParlBlend && pid === 'ZP') {
        const zp24Despiked = despike24(i24.ilId, 'ZP', s24);
        const zpScore =
          0.7 * (s23 / avgZp23) +
          0.2 * (zp24Despiked / avgZp24Despiked) +
          0.1 * (zpYouth / avgZpYouth);
        blended = zpScore * targetZp;
      } else if (isDefaultParlBlend && pid === 'AKP') {
        const akp24Despiked = despike24(i24.ilId, 'AKP', s24);
        const akpScore =
          0.82 * (s23 / avgAkp23) + 0.18 * (akp24Despiked / avgAkp24Despiked);
        blended = akpScore * targetAkp;
      } else {
        blended = weight23 * s23 + weight24 * s24;
      }

      if (blended > 0) {
        rawShares[pid] = blended;
        sum += blended;
      }
    }

    if (shouldSeedYeni) {
      const yeniRatio = YENI_TO_CHP_LOCAL_RATIO;
      const chpRatio = 1 - yeniRatio;
      const yeniScore =
        0.72 * (chp23 / avgChp23) +
        0.2 * (chpExpand24 / avgChpExpand24) +
        0.08 * (lostIyi / avgLostIyiAll);
      const yeniVal = yeniScore * (targetChpHeritage * yeniRatio);
      const chpVal = (chp23 / avgChp23) * (targetChpHeritage * chpRatio);
      if (yeniVal > 0) {
        rawShares.YENI = yeniVal;
        sum += yeniVal;
      }
      if (chpVal > 0) {
        rawShares.CHP = chpVal;
        sum += chpVal;
      }
    }

    if (shouldSeedA && aScale > 0) {
      const aVal = (rawAScores.get(i23.id) ?? 0) * aScale;
      if (aVal > 0) {
        rawShares.A = aVal;
        sum += aVal;
      }
    }

    const partyShares: Record<string, number> = {};
    if (sum > 0) {
      for (const [pid, val] of Object.entries(rawShares)) {
        partyShares[pid] = (val / sum) * 100;
      }
    } else {
      Object.assign(partyShares, baseShares23);
    }

    return {
      ...i23,
      registeredVoters: effVoters,
      turnout: weight23 * i23.turnout + weight24 * i24.turnout,
      validVoteRatio: weight23 * i23.validVoteRatio + weight24 * i24.validVoteRatio,
      partyShares,
    };
  });

  const blendedAbroad: AbroadVoteConfig = shouldSeedYeni
    ? { ...base23.abroad, partyShares: splitChpIntoYeniAndChp(base23.abroad.partyShares) }
    : base23.abroad;

  const { nationalBaseShares, nationalBaseTurnout } = summarizeNationalFromIlceler(
    blendedIlceler,
    blendedAbroad
  );

  return {
    ...base23,
    id: 'blended_90_10',
    abroad: blendedAbroad,
    nationalBaseTurnout,
    nationalBaseShares,
    ilceler: blendedIlceler,
  };
}

function splitChpIntoYeniAndChp(shares: Record<string, number>): Record<string, number> {
  const chpVal = shares.CHP ?? 0;
  const yeniVal = shares.YENI ?? 0;
  const nextShares = { ...shares };

  if (yeniVal === 0 && chpVal > 0) {
    const yeniPortion = Number((chpVal * YENI_TO_CHP_LOCAL_RATIO).toFixed(2));
    const chpPortion = Number((chpVal - yeniPortion).toFixed(2));
    nextShares.YENI = yeniPortion;
    nextShares.CHP = chpPortion;
  }
  return nextShares;
}

export function split2024ChpForYeni(base24: BaselineDataset): BaselineDataset {
  const ilceler: IlceData[] = base24.ilceler.map(
    ({ mayorPartyShares: _mDrop, mayorOtherMaxCandidateRatio: _rDrop, ...i24 }) => ({
      ...i24,
      partyShares: splitChpIntoYeniAndChp(i24.partyShares),
    })
  );

  const { nationalBaseShares, nationalBaseTurnout } = summarizeNationalFromIlceler(ilceler);

  return {
    ...base24,
    id: '2024_local',
    nameTr: '31 Mart 2024 Yerel Seçim bazı',
    nameEn: 'March 31, 2024 Local Election baseline',
    provinces: base24.provinces.map(({ mayorPartyShares: _pDrop, ...rest }) => rest),
    ilceler,
    abroad: {
      ...base24.abroad,
      enabled: false,
    },
    nationalBaseTurnout,
    nationalBaseShares,
  };
}

export function buildLocal5050Blend(
  base23: BaselineDataset,
  base24Local: BaselineDataset
): BaselineDataset {
  const ilce24Map = new Map(base24Local.ilceler.map((i) => [i.id, i]));
  const split23Ilceler: IlceData[] = base23.ilceler.map((i23) => ({
    ...i23,
    partyShares: splitChpIntoYeniAndChp(dealias2023IlceShares(i23, ilce24Map.get(i23.id))),
  }));
  const split23: BaselineDataset = {
    ...base23,
    ilceler: split23Ilceler,
    nationalBaseShares: splitChpIntoYeniAndChp(base23.nationalBaseShares),
  };
  const blended = buildBlendedBaseline(split23, base24Local, 0.5, 0.5);
  return {
    ...blended,
    id: 'local_50_50',
    nameTr: '%50 2024 Yerel + %50 2023 Genel bazı',
    nameEn: '50% 2024 Local + 50% 2023 General baseline',
    abroad: {
      ...blended.abroad,
      enabled: false,
    },
  };
}

const PARTIES_ABSENT_2019 = new Set(['YRP', 'ZP', 'TIP', 'A']);

function computeProvinceShareMap(
  ilceler: IlceData[],
  shareGetter: (i: IlceData) => Record<string, number>
): Record<string, Record<string, number>> {
  const acc: Record<string, { valid: number; votes: Record<string, number> }> = {};
  for (const ilce of ilceler) {
    const valid = ilce.registeredVoters * (ilce.turnout / 100) * (ilce.validVoteRatio / 100);
    if (!acc[ilce.ilId]) acc[ilce.ilId] = { valid: 0, votes: {} };
    acc[ilce.ilId].valid += valid;
    const shares = shareGetter(ilce);
    for (const [pid, s] of Object.entries(shares)) {
      acc[ilce.ilId].votes[pid] = (acc[ilce.ilId].votes[pid] || 0) + valid * (s / 100);
    }
  }
  const out: Record<string, Record<string, number>> = {};
  for (const [ilId, data] of Object.entries(acc)) {
    out[ilId] = {};
    if (data.valid > 0) {
      for (const [pid, v] of Object.entries(data.votes)) {
        out[ilId][pid] = (v / data.valid) * 100;
      }
    }
  }
  return out;
}

/**
 * De-alias 2019 Cumhur (AKP/MHP) & Millet (CHP/IYI) joint council-list withdrawals using
 * un-aliased 2023+2024 province party ratios, then split CHP heritage into YENİ/CHP.
 */
function buildDealiasedPairSplit(
  s19A: number,
  s19B: number,
  refA: number,
  refB: number
): [number, number] | null {
  const aSuppressed = refA >= 2.0 && s19A < 0.5 * refA && s19B >= 0.95 * refB;
  const bSuppressed = refB >= 2.0 && s19B < 0.5 * refB && s19A >= 0.95 * refA;
  if (!aSuppressed && !bSuppressed) return null;
  const refSum = refA + refB;
  if (refSum <= 0) return null;
  return [refA / refSum, refB / refSum];
}

export function buildThreeWayLocalBlend(
  base24Local: BaselineDataset,
  base23: BaselineDataset,
  base19: BaselineDataset,
  w24 = 0.5,
  w23 = 0.3,
  w19 = 0.2
): BaselineDataset {
  // Use un-aliased 2023 General shares as party-ratio reference (2024 also had local council withdrawals)
  const prov23 = computeProvinceShareMap(base23.ilceler, (i) => dealias2023IlceShares(i));
  const prov19 = computeProvinceShareMap(base19.ilceler, (i) => i.partyShares);

  const cumSplitByProv: Record<string, [number, number] | null> = {};
  const milSplitByProv: Record<string, [number, number] | null> = {};
  const demAbsentIn2019 = new Set<string>();

  for (const prov of base24Local.provinces) {
    const p23 = prov23[prov.id] || {};
    const p19 = prov19[prov.id] || {};

    cumSplitByProv[prov.id] = buildDealiasedPairSplit(
      p19.AKP ?? 0,
      p19.MHP ?? 0,
      p23.AKP ?? 0,
      p23.MHP ?? 0
    );

    milSplitByProv[prov.id] = buildDealiasedPairSplit(
      p19.CHP ?? 0,
      p19.IYI ?? 0,
      p23.CHP ?? 0,
      p23.IYI ?? 0
    );

    if ((p19.DEM ?? 0) < 0.05) {
      demAbsentIn2019.add(prov.id);
    }
  }

  const ilce23Map = new Map(base23.ilceler.map((i) => [i.id, i]));
  const ilce19Map = new Map(base19.ilceler.map((i) => [i.id, i]));
  const absentIn23Nat = new Set<string>();
  const absentIn19Nat = new Set<string>();
  for (const pid of Object.keys(base24Local.nationalBaseShares)) {
    if ((base23.nationalBaseShares[pid] ?? 0) <= 0.01) absentIn23Nat.add(pid);
    if ((base19.nationalBaseShares[pid] ?? 0) <= 0.01) absentIn19Nat.add(pid);
  }
  const split23Nat = splitChpIntoYeniAndChp(base23.nationalBaseShares);
  const split19Nat = splitChpIntoYeniAndChp(base19.nationalBaseShares);
  if ((split23Nat.YENI ?? 0) > 0.01) absentIn23Nat.delete('YENI');
  if ((split19Nat.YENI ?? 0) > 0.01) absentIn19Nat.delete('YENI');

  const blendedIlceler: IlceData[] = base24Local.ilceler.map((i24) => {
    const i23 = ilce23Map.get(i24.id);
    const i19 = ilce19Map.get(i24.id);
    if (!i23 || !i19) return i24;

    const s24Map = i24.partyShares;
    const s23Map = splitChpIntoYeniAndChp(dealias2023IlceShares(i23, i24));
    const raw19 = { ...i19.partyShares };

    const cumSplit = cumSplitByProv[i24.ilId];
    if (cumSplit) {
      const cumTotal = (raw19.AKP ?? 0) + (raw19.MHP ?? 0);
      raw19.AKP = cumTotal * cumSplit[0];
      raw19.MHP = cumTotal * cumSplit[1];
    }

    const milSplit = milSplitByProv[i24.ilId];
    if (milSplit) {
      const milTotal = (raw19.CHP ?? 0) + (raw19.IYI ?? 0);
      raw19.CHP = milTotal * milSplit[0];
      raw19.IYI = milTotal * milSplit[1];
    }

    const s19Map = splitChpIntoYeniAndChp(raw19);
    const allPartyIds = new Set<string>([
      ...Object.keys(s24Map),
      ...Object.keys(s23Map),
      ...Object.keys(s19Map),
    ]);

    const combined: Record<string, number> = {};
    let sum = 0;
    for (const pid of allPartyIds) {
      const v24 = s24Map[pid] ?? 0;
      const v23 = s23Map[pid] ?? 0;
      const v19 = s19Map[pid] ?? 0;
      const skip23 = absentIn23Nat.has(pid);
      const skip19 =
        PARTIES_ABSENT_2019.has(pid) ||
        absentIn19Nat.has(pid) ||
        (pid === 'DEM' && demAbsentIn2019.has(i24.ilId));

      const wSum = w24 + (skip23 ? 0 : w23) + (skip19 ? 0 : w19);
      const val =
        wSum > 0
          ? (w24 * v24 + (skip23 ? 0 : w23 * v23) + (skip19 ? 0 : w19 * v19)) / wSum
          : v24;

      if (val > 0) {
        combined[pid] = val;
        sum += val;
      }
    }

    const partyShares: Record<string, number> = {};
    if (sum > 0) {
      for (const [pid, val] of Object.entries(combined)) {
        partyShares[pid] = (val / sum) * 100;
      }
    } else {
      Object.assign(partyShares, s24Map);
    }

    return {
      ...i24,
      turnout: w24 * i24.turnout + w23 * i23.turnout + w19 * i19.turnout,
      validVoteRatio: w24 * i24.validVoteRatio + w23 * i23.validVoteRatio + w19 * i19.validVoteRatio,
      partyShares,
    };
  });

  const { nationalBaseShares, nationalBaseTurnout } = summarizeNationalFromIlceler(blendedIlceler);

  return {
    ...base24Local,
    id: 'local_50_30_20',
    nameTr: '%50 2024 Yerel + %30 2023 Genel + %20 2019 Yerel bazı',
    nameEn: '50% 2024 Local + 30% 2023 General + 20% 2019 Local baseline',
    ilceler: blendedIlceler,
    abroad: {
      ...base24Local.abroad,
      enabled: false,
    },
    nationalBaseTurnout,
    nationalBaseShares,
  };
}
