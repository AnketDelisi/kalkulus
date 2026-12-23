import type { GeoCollection } from '../data/geoCache';
import type {
  BaselineDataset,
  CustomDistrictSpec,
  CustomMapConfig,
  CustomProvinceDef,
  ElectoralDistrictConfig,
  FullTurkeyMapPresetId,
  IlceData,
  ProvinceConfig,
} from '../types/election';

const ilceAdjacencyCache = new WeakMap<GeoCollection, Map<string, Set<string>>>();

/**
 * Builds (and caches) an undirected polygon-vertex adjacency graph from `tr-ilceler` GeoJSON.
 * True islands with zero shared-vertex neighbors connect to their 2 nearest coastal features.
 */
export function buildIlceAdjacencyMap(
  ilcelerGeo: GeoCollection | null
): Map<string, Set<string>> | null {
  if (!ilcelerGeo || ilcelerGeo.features.length === 0) return null;
  const cached = ilceAdjacencyCache.get(ilcelerGeo);
  if (cached) return cached;

  const adj = new Map<string, Set<string>>();
  const vertexOwners = new Map<string, string[]>();
  const centroids = new Map<string, { lat: number; lng: number }>();

  const walkRings = (id: string, rings: number[][][], sum: { lat: number; lng: number; count: number }) => {
    for (const ring of rings) {
      for (const pt of ring) {
        if (!Array.isArray(pt) || pt.length < 2) continue;
        const lng = pt[0];
        const lat = pt[1];
        sum.lng += lng;
        sum.lat += lat;
        sum.count += 1;
        const key = `${Math.round(lng * 1e4)},${Math.round(lat * 1e4)}`;
        let owners = vertexOwners.get(key);
        if (!owners) {
          owners = [id];
          vertexOwners.set(key, owners);
        } else if (!owners.includes(id)) {
          owners.push(id);
        }
      }
    }
  };

  for (const feat of ilcelerGeo.features) {
    const id = feat.properties.id;
    adj.set(id, new Set());
    const sum = { lat: 0, lng: 0, count: 0 };
    const geom = feat.geometry as { type: string; coordinates: unknown } | null;
    if (geom?.type === 'Polygon') {
      walkRings(id, geom.coordinates as number[][][], sum);
    } else if (geom?.type === 'MultiPolygon') {
      for (const poly of geom.coordinates as number[][][][]) {
        walkRings(id, poly, sum);
      }
    }
    if (sum.count > 0) {
      centroids.set(id, { lat: sum.lat / sum.count, lng: sum.lng / sum.count });
    }
  }

  for (const owners of vertexOwners.values()) {
    if (owners.length < 2) continue;
    for (let i = 0; i < owners.length; i++) {
      const a = owners[i];
      const setA = adj.get(a)!;
      for (let j = i + 1; j < owners.length; j++) {
        const b = owners[j];
        setA.add(b);
        adj.get(b)!.add(a);
      }
    }
  }

  // Attach true islands (0 shared-vertex neighbors) to their 2 closest coastal features
  const cosMid = Math.cos((39 * Math.PI) / 180);
  const allCentroids = [...centroids.entries()];
  for (const [id, nbrs] of adj.entries()) {
    if (nbrs.size > 0) continue;
    const c = centroids.get(id);
    if (!c) continue;
    const nearest = allCentroids
      .filter(([oid]) => oid !== id)
      .map(([oid, oc]) => {
        const dl = c.lat - oc.lat;
        const dg = (c.lng - oc.lng) * cosMid;
        return { oid, d2: dl * dl + dg * dg };
      })
      .sort((a, b) => a.d2 - b.d2)
      .slice(0, 2);
    for (const n of nearest) {
      nbrs.add(n.oid);
      adj.get(n.oid)!.add(id);
    }
  }

  ilceAdjacencyCache.set(ilcelerGeo, adj);
  return adj;
}

function getConnectedComponents(
  items: IlceData[],
  adj: Map<string, Set<string>>
): IlceData[][] {
  if (items.length <= 1) return items.length === 1 ? [[items[0]]] : [];
  const byId = new Map(items.map((it) => [it.id, it]));
  const visited = new Set<string>();
  const comps: IlceData[][] = [];

  for (const it of items) {
    if (visited.has(it.id)) continue;
    const comp: IlceData[] = [];
    const queue = [it.id];
    visited.add(it.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const obj = byId.get(cur);
      if (obj) comp.push(obj);
      const nbrs = adj.get(cur);
      if (!nbrs) continue;
      for (const nb of nbrs) {
        if (!visited.has(nb) && byId.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    if (comp.length > 0) comps.push(comp);
  }
  return comps;
}

function isGroupConnected(
  items: IlceData[],
  adj: Map<string, Set<string>>
): boolean {
  if (items.length <= 1) return true;
  return getConnectedComponents(items, adj).length === 1;
}

function repairDisconnectedGroups(
  groups: IlceData[][],
  adj: Map<string, Set<string>>
): IlceData[][] {
  const mutable = groups.map((g) => [...g]);
  const cosMid = Math.cos((39 * Math.PI) / 180);

  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    const ownerOf = new Map<string, number>();
    const groupVoters: number[] = [];
    const groupCentroids: { lat: number; lng: number }[] = [];

    for (let gi = 0; gi < mutable.length; gi++) {
      let vSum = 0;
      let latSum = 0;
      let lngSum = 0;
      for (const it of mutable[gi]) {
        ownerOf.set(it.id, gi);
        const v = Math.max(1, it.registeredVoters);
        vSum += v;
        latSum += (Number.isFinite(it.lat) ? it.lat : 39) * v;
        lngSum += (Number.isFinite(it.lng) ? it.lng : 35) * v;
      }
      groupVoters.push(vSum);
      groupCentroids.push({
        lat: latSum / Math.max(1, vSum),
        lng: lngSum / Math.max(1, vSum),
      });
    }

    for (let gi = 0; gi < mutable.length; gi++) {
      const grp = mutable[gi];
      if (grp.length <= 1) continue;
      const comps = getConnectedComponents(grp, adj);
      if (comps.length <= 1) continue;

      // Keep the highest-voter connected component
      const compStats = comps.map((c) => ({
        items: c,
        voters: c.reduce((s, it) => s + Math.max(1, it.registeredVoters), 0),
      }));
      compStats.sort((a, b) => b.voters - a.voters);
      mutable[gi] = compStats[0].items;
      groupVoters[gi] = compStats[0].voters;

      for (let ci = 1; ci < compStats.length; ci++) {
        const stray = compStats[ci].items;
        // Find adjacent groups in the same pool
        const adjGroups = new Set<number>();
        for (const it of stray) {
          const nbrs = adj.get(it.id);
          if (!nbrs) continue;
          for (const nb of nbrs) {
            const og = ownerOf.get(nb);
            if (og !== undefined && og !== gi) adjGroups.add(og);
          }
        }

        let targetIdx = -1;
        if (adjGroups.size > 0) {
          let bestVoters = Infinity;
          for (const candidate of adjGroups) {
            if (groupVoters[candidate] < bestVoters) {
              bestVoters = groupVoters[candidate];
              targetIdx = candidate;
            }
          }
        } else {
          // Fallback: nearest group by centroid
          let sLat = 0;
          let sLng = 0;
          for (const it of stray) {
            sLat += Number.isFinite(it.lat) ? it.lat : 39;
            sLng += Number.isFinite(it.lng) ? it.lng : 35;
          }
          sLat /= stray.length;
          sLng /= stray.length;
          let bestD2 = Infinity;
          for (let og = 0; og < mutable.length; og++) {
            if (og === gi || mutable[og].length === 0) continue;
            const dl = sLat - groupCentroids[og].lat;
            const dg = (sLng - groupCentroids[og].lng) * cosMid;
            const d2 = dl * dl + dg * dg;
            if (d2 < bestD2) {
              bestD2 = d2;
              targetIdx = og;
            }
          }
        }

        if (targetIdx >= 0) {
          mutable[targetIdx].push(...stray);
          groupVoters[targetIdx] += compStats[ci].voters;
          for (const it of stray) ownerOf.set(it.id, targetIdx);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  return mutable.filter((g) => g.length > 0);
}

export interface CustomProvincePreset {
  key: string;
  name: string;
  ilceIds: string[];
  merkezIlceId?: string;
  regionHintTr: string;
  regionHintEn: string;
}

export const CUSTOM_PROVINCE_PRESETS: CustomProvincePreset[] = [
  {
    key: 'gebze',
    name: 'Gebze',
    ilceIds: ['41-gebze', '41-darica', '41-cayirova', '41-dilovasi'],
    merkezIlceId: '41-gebze',
    regionHintTr: 'Kocaeli (4 ilçe)',
    regionHintEn: 'Kocaeli (4 districts)',
  },
  {
    key: 'tarsus',
    name: 'Tarsus',
    ilceIds: ['33-tarsus', '33-camliyayla'],
    merkezIlceId: '33-tarsus',
    regionHintTr: 'Mersin (2 ilçe)',
    regionHintEn: 'Mersin (2 districts)',
  },
  {
    key: 'alanya',
    name: 'Alanya',
    ilceIds: ['07-alanya', '07-gazipasa', '07-gundogmus'],
    merkezIlceId: '07-alanya',
    regionHintTr: 'Antalya (3 ilçe)',
    regionHintEn: 'Antalya (3 districts)',
  },
  {
    key: 'inegol',
    name: 'İnegöl',
    ilceIds: ['16-i-negol', '16-yenisehir'],
    merkezIlceId: '16-i-negol',
    regionHintTr: 'Bursa (2 ilçe)',
    regionHintEn: 'Bursa (2 districts)',
  },
  {
    key: 'corlu',
    name: 'Çorlu',
    ilceIds: ['59-corlu', '59-cerkezkoy', '59-kapakli', '59-ergene', '59-marmaraereglisi', '59-saray'],
    merkezIlceId: '59-corlu',
    regionHintTr: 'Tekirdağ (6 ilçe)',
    regionHintEn: 'Tekirdağ (6 districts)',
  },
  {
    key: 'iskenderun',
    name: 'İskenderun',
    ilceIds: ['31-i-skenderun', '31-arsuz', '31-belen', '31-payas', '31-dortyol', '31-erzin'],
    merkezIlceId: '31-i-skenderun',
    regionHintTr: 'Hatay (6 ilçe)',
    regionHintEn: 'Hatay (6 districts)',
  },
  {
    key: 'bandirma',
    name: 'Bandırma',
    ilceIds: ['10-bandirma', '10-erdek', '10-gonen', '10-manyas', '10-marmara'],
    merkezIlceId: '10-bandirma',
    regionHintTr: 'Balıkesir (5 ilçe)',
    regionHintEn: 'Balıkesir (5 districts)',
  },
  {
    key: 'fethiye',
    name: 'Fethiye',
    ilceIds: ['48-fethiye', '48-seydikemer', '48-dalaman', '48-ortaca'],
    merkezIlceId: '48-fethiye',
    regionHintTr: 'Muğla (4 ilçe)',
    regionHintEn: 'Muğla (4 districts)',
  },
  {
    key: 'nazilli',
    name: 'Nazilli',
    ilceIds: [
      '09-nazilli',
      '09-bozdogan',
      '09-buharkent',
      '09-karacasu',
      '09-kuyucak',
      '09-sultanhisar',
      '09-yenipazar',
    ],
    merkezIlceId: '09-nazilli',
    regionHintTr: 'Aydın (7 ilçe)',
    regionHintEn: 'Aydın (7 districts)',
  },
  {
    key: 'polatli',
    name: 'Polatlı',
    ilceIds: ['06-polatli', '06-haymana'],
    merkezIlceId: '06-polatli',
    regionHintTr: 'Ankara (2 ilçe)',
    regionHintEn: 'Ankara (2 districts)',
  },
  {
    key: 'siverek',
    name: 'Siverek',
    ilceIds: ['63-siverek', '63-hilvan'],
    merkezIlceId: '63-siverek',
    regionHintTr: 'Şanlıurfa (2 ilçe)',
    regionHintEn: 'Şanlıurfa (2 districts)',
  },
  {
    key: 'cizre',
    name: 'Cizre',
    ilceIds: ['73-cizre', '73-silopi', '73-i-dil'],
    merkezIlceId: '73-cizre',
    regionHintTr: 'Şırnak (3 ilçe)',
    regionHintEn: 'Şırnak (3 districts)',
  },
  {
    key: 'yuksekova',
    name: 'Yüksekova',
    ilceIds: ['30-yuksekova', '30-semdinli', '30-derecik'],
    merkezIlceId: '30-yuksekova',
    regionHintTr: 'Hakkâri (3 ilçe)',
    regionHintEn: 'Hakkâri (3 districts)',
  },
  {
    key: 'akhisar',
    name: 'Akhisar',
    ilceIds: ['45-akhisar', '45-kirkagac', '45-soma', '45-golmarmara', '45-gordes'],
    merkezIlceId: '45-akhisar',
    regionHintTr: 'Manisa (5 ilçe)',
    regionHintEn: 'Manisa (5 districts)',
  },
  {
    key: 'kozan',
    name: 'Kozan',
    ilceIds: ['01-kozan', '01-i-mamoglu', '01-aladag', '01-feke', '01-saimbeyli', '01-tufanbeyli'],
    merkezIlceId: '01-kozan',
    regionHintTr: 'Adana (6 ilçe)',
    regionHintEn: 'Adana (6 districts)',
  },
  {
    key: 'eregli',
    name: 'Kdz. Ereğli',
    ilceIds: ['67-eregli', '67-alapli'],
    merkezIlceId: '67-eregli',
    regionHintTr: 'Zonguldak (2 ilçe)',
    regionHintEn: 'Zonguldak (2 districts)',
  },
];

export interface CustomProvinceMergePreset {
  key: string;
  name: string;
  sourceProvinceIds: string[];
  regionHintTr: string;
  regionHintEn: string;
}

export const CUSTOM_PROVINCE_MERGE_PRESETS: CustomProvinceMergePreset[] = [
  {
    key: 'bolu_duzce',
    name: 'Bolu–Düzce',
    sourceProvinceIds: ['14', '81'],
    regionHintTr: 'Bolu + Düzce (2 il → 1)',
    regionHintEn: 'Bolu + Düzce (2 → 1)',
  },
  {
    key: 'bayburt_gumushane',
    name: 'Gümüşhane–Bayburt',
    sourceProvinceIds: ['29', '69'],
    regionHintTr: 'Gümüşhane + Bayburt (2 il → 1)',
    regionHintEn: 'Gümüşhane + Bayburt (2 → 1)',
  },
  {
    key: 'gaziantep_kilis',
    name: 'Gaziantep–Kilis',
    sourceProvinceIds: ['27', '79'],
    regionHintTr: 'Gaziantep + Kilis (2 il → 1)',
    regionHintEn: 'Gaziantep + Kilis (2 → 1)',
  },
  {
    key: 'zbk',
    name: 'ZBK',
    sourceProvinceIds: ['67', '74', '78'],
    regionHintTr: 'Zonguldak + Bartın + Karabük (3 il → 1)',
    regionHintEn: 'Zonguldak + Bartın + Karabük (3 → 1)',
  },
  {
    key: 'trakya',
    name: 'Trakya',
    sourceProvinceIds: ['22', '39', '59'],
    regionHintTr: 'Edirne + Kırklareli + Tekirdağ (3 il → 1)',
    regionHintEn: 'Edirne + Kırklareli + Tekirdağ (3 → 1)',
  },
];

export function getCustomProvincesCacheKey(customProvinces: CustomProvinceDef[]): string {
  if (!customProvinces || customProvinces.length === 0) return '';
  return customProvinces
    .map((cp) => `${cp.id}:${cp.plateCode}:${cp.name}:${[...cp.ilceIds].sort().join(',')}`)
    .join('|');
}

export function hasCustomMapChanges(config: Partial<CustomMapConfig> | undefined): boolean {
  if (!config) return false;
  return Boolean(
    (config.customProvinces && config.customProvinces.length > 0) ||
      (config.ilceReassignments && Object.keys(config.ilceReassignments).length > 0) ||
      (config.customDistrictSplits && Object.keys(config.customDistrictSplits).length > 0) ||
      config.autoSplitLargeProvinces
  );
}

export function getCustomMapCacheKey(config: CustomMapConfig): string {
  if (!hasCustomMapChanges(config)) return '';
  const cpKey = getCustomProvincesCacheKey(config.customProvinces);
  const reKey = Object.entries(config.ilceReassignments || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}>${v}`)
    .join(',');
  const dsKey = Object.entries(config.customDistrictSplits || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([ilId, specs]) =>
        `${ilId}=${specs.map((s) => `${s.id}:${s.name}:${[...s.ilceIds].sort().join('.')}`).join(';')}`
    )
    .join('|');
  return `cp=${cpKey}||re=${reKey}||ds=${dsKey}||as=${config.autoSplitLargeProvinces ? 1 : 0}`;
}

export interface FullTurkeyMapPresetMeta {
  id: FullTurkeyMapPresetId;
  titleTr: string;
  titleEn: string;
  subtitleTr: string;
  subtitleEn: string;
  badge: string;
}

export const FULL_TURKEY_MAP_PRESETS: FullTurkeyMapPresetMeta[] = [
  {
    id: '100_il',
    titleTr: '100 İl Türkiye',
    titleEn: '100 Provinces Turkey',
    subtitleTr: '81 mevcut il + öne çıkan 19 ilçe il yapılır (82–100 plaka)',
    subtitleEn: '81 existing provinces + 19 prominent ilçeler promoted to provinces',
    badge: '100 İL',
  },
  {
    id: '7_bolge',
    titleTr: '7 Coğrafi Bölge',
    titleEn: '7 Geographic Regions',
    subtitleTr: 'Marmara, Ege, İç Anadolu, Akdeniz, Karadeniz, Doğu, Güneydoğu',
    subtitleEn: '7 mega-provinces grouped by Turkey’s 7 geographic regions',
    badge: '7 BÖLGE',
  },
  {
    id: '67_il',
    titleTr: '67 İl (1987 Düzeni)',
    titleEn: '67 Provinces (1987 Map)',
    subtitleTr: '1989 sonrası ayrılan 14 il tarihsel ana illerine geri bağlanır',
    subtitleEn: 'Re-merges the 14 post-1989 provinces back into their parent provinces',
    badge: '67 İL',
  },
  {
    id: 'dar_bolge_fptp',
    titleTr: 'Dar Bölge (FPTP · Eşit Nüfuslu)',
    titleEn: 'Equal-Population FPTP (~100k/MP)',
    subtitleTr:
      'İl sınırı gözetmeden 7 coğrafi bölge içinde ~100 B seçmen/MV hedefli eşit nüfuslu bitişik dar bölgeler kurar ve FPTP sistemini açar.',
    subtitleEn:
      'Clusters ilçeler cross-province within the 7 regions into equal-population (~100k voters/MP) constituencies and activates FPTP.',
    badge: 'FPTP',
  },
  {
    id: 'daraltilmis_bolge',
    titleTr: 'Daraltılmış Bölge (3–5 MV · ~160 Çevre)',
    titleEn: 'Narrowed Districts (3–5 MPs · ~160 Dist.)',
    subtitleTr:
      'Büyük illeri 3–5 milletvekilli bitişik daraltılmış seçim çevrelerine böler. Hem D’Hondt hem FPTP ile gerçekçi daraltılmış bölge simülasyonu.',
    subtitleEn:
      'Divides large provinces into contiguous 3–5 MP districts. Explore Turkey’s classic narrowed-district reform under D’Hondt or FPTP.',
    badge: '3-5 MV',
  },
];

const POST_1989_PARENT_MAP: Record<string, string> = {
  '68': '51', // Aksaray -> Niğde
  '69': '29', // Bayburt -> Gümüşhane
  '70': '42', // Karaman -> Konya
  '71': '06', // Kırıkkale -> Ankara
  '72': '56', // Batman -> Siirt
  '73': '56', // Şırnak -> Siirt
  '74': '67', // Bartın -> Zonguldak
  '75': '36', // Ardahan -> Kars
  '76': '36', // Iğdır -> Kars
  '77': '34', // Yalova -> İstanbul
  '78': '67', // Karabük -> Zonguldak
  '79': '27', // Kilis -> Gaziantep
  '80': '01', // Osmaniye -> Adana
  '81': '14', // Düzce -> Bolu
};

export const REGION_ORDER_TURKEY = [
  'Marmara',
  'Ege',
  'İç Anadolu',
  'Akdeniz',
  'Karadeniz',
  'Doğu Anadolu',
  'Güneydoğu Anadolu',
];

const EXTRA_100_IL_PRESETS: Array<{ name: string; ilceIds: string[] }> = [
  {
    name: 'Elbistan',
    ilceIds: ['46-elbistan', '46-afsin', '46-ekinozu', '46-nurhak', '46-goksun'],
  },
  {
    name: 'Lüleburgaz',
    ilceIds: ['39-luleburgaz', '39-babaeski', '39-pehlivankoy', '39-vize'],
  },
  {
    name: 'Edremit',
    ilceIds: ['10-edremit', '10-ayvalik', '10-burhaniye', '10-gomec', '10-havran'],
  },
];

export function buildFullTurkeyMapPreset(
  presetId: FullTurkeyMapPresetId,
  baseline: BaselineDataset,
  adjacency?: Map<string, Set<string>> | null
): CustomMapConfig {
  if (presetId === '100_il') {
    const validSet = new Set(baseline.ilceler.map((i) => i.id));
    const list: CustomProvinceDef[] = [];
    let plate = 82;
    for (const p of CUSTOM_PROVINCE_PRESETS) {
      const ids = p.ilceIds.filter((id) => validSet.has(id));
      if (ids.length === 0) continue;
      list.push({
        id: String(plate),
        plateCode: plate,
        name: p.name,
        ilceIds: ids,
        merkezIlceId: ids[0],
      });
      plate += 1;
    }
    for (const ex of EXTRA_100_IL_PRESETS) {
      const ids = ex.ilceIds.filter((id) => validSet.has(id));
      if (ids.length === 0) continue;
      list.push({
        id: String(plate),
        plateCode: plate,
        name: ex.name,
        ilceIds: ids,
        merkezIlceId: ids[0],
      });
      plate += 1;
    }
    return {
      customProvinces: list,
      ilceReassignments: {},
      customDistrictSplits: {},
      autoSplitLargeProvinces: false,
    };
  }

  if (presetId === '7_bolge') {
    const provRegionById = new Map(baseline.provinces.map((p) => [p.id, p.region]));
    const buckets = new Map<string, string[]>();
    for (const ilce of baseline.ilceler) {
      const reg = provRegionById.get(ilce.ilId) || 'Marmara';
      if (!buckets.has(reg)) buckets.set(reg, []);
      buckets.get(reg)!.push(ilce.id);
    }
    const list: CustomProvinceDef[] = [];
    let plate = 82;
    for (const reg of REGION_ORDER_TURKEY) {
      const ids = buckets.get(reg);
      if (!ids || ids.length === 0) continue;
      list.push({
        id: String(plate),
        plateCode: plate,
        name: reg,
        ilceIds: ids,
        merkezIlceId: ids[0],
      });
      plate += 1;
    }
    return {
      customProvinces: list,
      ilceReassignments: {},
      customDistrictSplits: {},
      autoSplitLargeProvinces: false,
    };
  }

  if (presetId === 'dar_bolge_fptp') {
    const origTotalSeats =
      baseline.districts.reduce((s, d) => s + d.mpCount, 0) || 600;
    const origProvById = new Map(baseline.provinces.map((p) => [p.id, p]));
    const origProvNameById = new Map(baseline.provinces.map((p) => [p.id, p.name]));
    const ilceNameFreq = new Map<string, number>();
    for (const ilce of baseline.ilceler) {
      ilceNameFreq.set(ilce.name, (ilceNameFreq.get(ilce.name) || 0) + 1);
    }
    const globalUsedNames = new Map<string, number>();
    const regionBuckets = new Map<string, IlceData[]>();
    const regionVoters = new Map<string, number>();
    let totalVoters = 0;

    for (const ilce of baseline.ilceler) {
      const reg = origProvById.get(ilce.ilId)?.region || 'Marmara';
      if (!regionBuckets.has(reg)) regionBuckets.set(reg, []);
      regionBuckets.get(reg)!.push(ilce);
      const v = Math.max(1, ilce.registeredVoters);
      regionVoters.set(reg, (regionVoters.get(reg) || 0) + v);
      totalVoters += v;
    }

    const regionProvinces: CustomProvinceDef[] = [];
    const regionIdsByName = new Map<string, string>();
    let plate = 82;
    for (const reg of REGION_ORDER_TURKEY) {
      const bucket = regionBuckets.get(reg);
      if (!bucket || bucket.length === 0) continue;
      const id = String(plate);
      regionIdsByName.set(reg, id);
      regionProvinces.push({
        id,
        plateCode: plate,
        name: reg,
        ilceIds: bucket.map((i) => i.id),
        merkezIlceId: bucket[0].id,
      });
      plate += 1;
    }

    const regSeatsMap = apportion600SeatsYSK(
      regionProvinces.map((rp) => ({ id: rp.id, voters: regionVoters.get(rp.name) || 0 })),
      origTotalSeats
    );
    const quota = totalVoters / Math.max(1, origTotalSeats);
    const customDistrictSplits: Record<string, CustomDistrictSpec[]> = {};

    for (const rp of regionProvinces) {
      const bucket = regionBuckets.get(rp.name) || [];
      const regSeats = regSeatsMap[rp.id] ?? 1;
      if (bucket.length === 0) continue;
      customDistrictSplits[rp.id] = partitionEqualPopulationConstituencies(
        bucket,
        regSeats,
        quota,
        rp.id,
        origProvNameById,
        ilceNameFreq,
        globalUsedNames,
        adjacency
      );
    }

    return {
      customProvinces: regionProvinces,
      ilceReassignments: {},
      customDistrictSplits,
      autoSplitLargeProvinces: false,
    };
  }

  if (presetId === 'daraltilmis_bolge') {
    const origTotalSeats =
      baseline.districts.reduce((s, d) => s + d.mpCount, 0) || 600;
    const provIlces = new Map<string, IlceData[]>();
    const provVoters = new Map<string, number>();
    for (const ilce of baseline.ilceler) {
      if (!provIlces.has(ilce.ilId)) provIlces.set(ilce.ilId, []);
      provIlces.get(ilce.ilId)!.push(ilce);
      provVoters.set(ilce.ilId, (provVoters.get(ilce.ilId) || 0) + Math.max(1, ilce.registeredVoters));
    }
    const provSeats = apportion600SeatsYSK(
      baseline.provinces.map((p) => ({ id: p.id, voters: provVoters.get(p.id) || 0 })),
      origTotalSeats
    );
    const customDistrictSplits: Record<string, CustomDistrictSpec[]> = {};
    for (const p of baseline.provinces) {
      const bucket = provIlces.get(p.id) || [];
      const pSeats = provSeats[p.id] ?? 1;
      if (bucket.length < 2 || pSeats <= 5) continue;
      const targetK = Math.min(bucket.length, Math.max(2, Math.round(pSeats / 4)));
      if (targetK >= 2) {
        customDistrictSplits[p.id] = partitionIlcesRecursively(
          bucket,
          targetK,
          p.id,
          p.name,
          adjacency
        );
      }
    }
    return {
      customProvinces: [],
      ilceReassignments: {},
      customDistrictSplits,
      autoSplitLargeProvinces: false,
    };
  }

  // '67_il': in-place reassignment back to historical parent provinces (keeps authentic 01..67 plates)
  const ilceReassignments: Record<string, string> = {};
  const validProvIds = new Set(baseline.provinces.map((p) => p.id));
  for (const ilce of baseline.ilceler) {
    const parentId = POST_1989_PARENT_MAP[ilce.ilId];
    if (parentId && validProvIds.has(parentId)) {
      ilceReassignments[ilce.id] = parentId;
    }
  }
  return {
    customProvinces: [],
    ilceReassignments,
    customDistrictSplits: {},
    autoSplitLargeProvinces: false,
  };
}

/**
 * Splits a list of ilçeler into k (2 or 3) voter-balanced, geographically contiguous
 * electoral districts by sorting along the province's wider lat/lng axis.
 */
export function partitionIlcesIntoDistricts(
  ilces: IlceData[],
  k: 2 | 3,
  provId: string,
  provName: string
): CustomDistrictSpec[] {
  const n = ilces.length;
  if (n <= 1) {
    return [{ id: provId, name: provName, ilceIds: ilces.map((i) => i.id) }];
  }
  const effectiveK = Math.min(k, n) as 2 | 3;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let totalVoters = 0;
  for (const i of ilces) {
    const lat = Number.isFinite(i.lat) ? i.lat : 39;
    const lng = Number.isFinite(i.lng) ? i.lng : 35;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    totalVoters += Math.max(1, i.registeredVoters);
  }
  const useLng = maxLng - minLng >= maxLat - minLat;

  const sorted = [...ilces].sort((a, b) => {
    const av = useLng ? a.lng : a.lat;
    const bv = useLng ? b.lng : b.lat;
    if (av !== bv) return av - bv;
    return a.id.localeCompare(b.id);
  });

  const target = totalVoters / effectiveK;
  const groups: IlceData[][] = [];
  let cursor = 0;
  for (let g = 0; g < effectiveK; g++) {
    const groupsLeftAfter = effectiveK - 1 - g;
    const maxEnd = sorted.length - groupsLeftAfter;
    if (g === effectiveK - 1) {
      groups.push(sorted.slice(cursor));
      break;
    }
    const bucket: IlceData[] = [];
    let acc = 0;
    while (cursor < maxEnd) {
      const item = sorted[cursor];
      const v = Math.max(1, item.registeredVoters);
      if (bucket.length > 0 && Math.abs(acc + v - target) > Math.abs(acc - target)) {
        break;
      }
      bucket.push(item);
      acc += v;
      cursor += 1;
    }
    if (bucket.length === 0 && cursor < maxEnd) {
      bucket.push(sorted[cursor]);
      cursor += 1;
    }
    groups.push(bucket);
  }

  return groups.map((grp, idx) => ({
    id: `${provId}-${idx + 1}`,
    name: `${provName} ${idx + 1}. Bölge`,
    ilceIds: grp.map((i) => i.id),
  }));
}

/**
 * Recursively bisects a province's ilçeler into `targetCount` voter-balanced,
 * geographically contiguous electoral districts using cosine-corrected lat/lng extent.
 */
export function partitionIlcesRecursively(
  ilces: IlceData[],
  targetCount: number,
  provId: string,
  provName: string,
  adjacency?: Map<string, Set<string>> | null
): CustomDistrictSpec[] {
  const n = ilces.length;
  if (n === 0) return [];
  const k = Math.min(Math.max(1, Math.round(targetCount)), n);
  if (k === 1) {
    return [{ id: provId, name: provName, ilceIds: ilces.map((i) => i.id) }];
  }

  const splitRec = (items: IlceData[], parts: number): IlceData[][] => {
    if (parts <= 1 || items.length <= 1) return [items];
    const effectiveParts = Math.min(parts, items.length);
    const leftK = Math.floor(effectiveParts / 2);
    const rightK = effectiveParts - leftK;

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    let totalVoters = 0;
    for (const item of items) {
      const lat = Number.isFinite(item.lat) ? item.lat : 39;
      const lng = Number.isFinite(item.lng) ? item.lng : 35;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      totalVoters += Math.max(1, item.registeredVoters);
    }
    const midLat = (minLat + maxLat) / 2;
    const lngSpan = (maxLng - minLng) * Math.cos((midLat * Math.PI) / 180);
    const latSpan = maxLat - minLat;
    const useLng = lngSpan >= latSpan;

    const sorted = [...items].sort((a, b) => {
      const av = useLng ? (Number.isFinite(a.lng) ? a.lng : 35) : (Number.isFinite(a.lat) ? a.lat : 39);
      const bv = useLng ? (Number.isFinite(b.lng) ? b.lng : 35) : (Number.isFinite(b.lat) ? b.lat : 39);
      if (av !== bv) return av - bv;
      return a.id.localeCompare(b.id);
    });

    const targetLeftVoters = totalVoters * (leftK / effectiveParts);
    const minSplit = leftK;
    const maxSplit = sorted.length - rightK;
    let acc = 0;
    let bestIdx = minSplit;
    let bestDiff = Infinity;
    for (let i = 0; i < maxSplit; i++) {
      acc += Math.max(1, sorted[i].registeredVoters);
      const idxAfter = i + 1;
      if (idxAfter >= minSplit && idxAfter <= maxSplit) {
        const diff = Math.abs(acc - targetLeftVoters);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = idxAfter;
        }
      }
    }

    return [
      ...splitRec(sorted.slice(0, bestIdx), leftK),
      ...splitRec(sorted.slice(bestIdx), rightK),
    ];
  };

  const rawGroups = adjacency
    ? repairDisconnectedGroups(splitRec(ilces, k), adjacency)
    : splitRec(ilces, k);
  const centroidOf = (grp: IlceData[]) => {
    let lat = 0;
    let lng = 0;
    for (const i of grp) {
      lat += Number.isFinite(i.lat) ? i.lat : 39;
      lng += Number.isFinite(i.lng) ? i.lng : 35;
    }
    const cnt = Math.max(1, grp.length);
    return { lat: lat / cnt, lng: lng / cnt };
  };

  rawGroups.sort((a, b) => {
    const ca = centroidOf(a);
    const cb = centroidOf(b);
    if (Math.abs(ca.lng - cb.lng) > 0.05) return ca.lng - cb.lng;
    return cb.lat - ca.lat;
  });

  const usedNames = new Map<string, number>();
  return rawGroups.map((grp, idx) => {
    const sortedGrp = [...grp].sort(
      (a, b) => b.registeredVoters - a.registeredVoters || a.id.localeCompare(b.id)
    );
    const a1 = sortedGrp[0];
    let baseLabel = '';
    if (a1.name === 'Merkez') {
      baseLabel = rawGroups.length === 1 ? provName : `${provName} Merkez`;
    } else if (a1.name === provName) {
      baseLabel = provName;
    } else {
      baseLabel = a1.name;
    }
    const count = (usedNames.get(baseLabel) || 0) + 1;
    usedNames.set(baseLabel, count);
    const label = count > 1 ? `${provName} ${baseLabel}` : baseLabel;
    return {
      id: `${provId}-${idx + 1}`,
      name: label,
      ilceIds: grp.map((i) => i.id),
    };
  });
}

/**
 * Partitions ilçeler across province borders into equal-population constituencies:
 * 1) Isolates mega-ilçeler (>= 1.45 * quota) as standalone multi-MP districts.
 * 2) Recursively bisects remaining ilçeler toward national voter quota.
 * 3) Runs a compact boundary-rebalancing pass to minimize deviation from quota.
 */
export function partitionEqualPopulationConstituencies(
  ilces: IlceData[],
  targetSeats: number,
  quota: number,
  regionId: string,
  origProvNameById: Map<string, string>,
  ilceNameFreq?: Map<string, number>,
  globalUsedNames?: Map<string, number>,
  adjacency?: Map<string, Set<string>> | null
): CustomDistrictSpec[] {
  if (ilces.length === 0) return [];
  const safeQuota = Math.max(1, quota);
  const megaThreshold = safeQuota * 1.45;

  const megaGroups: IlceData[][] = [];
  const normalIlces: IlceData[] = [];
  let normalVoters = 0;

  for (const item of ilces) {
    const v = Math.max(1, item.registeredVoters);
    if (v >= megaThreshold) {
      megaGroups.push([item]);
    } else {
      normalIlces.push(item);
      normalVoters += v;
    }
  }

  let normalGroups: IlceData[][] = [];
  if (normalIlces.length > 0) {
    const maxNormalK = Math.max(1, targetSeats - megaGroups.length);
    const desiredNormalK = Math.max(1, Math.round(normalVoters / safeQuota));
    const normalK = Math.min(normalIlces.length, Math.min(maxNormalK, desiredNormalK));

    const splitRec = (items: IlceData[], parts: number): IlceData[][] => {
      if (parts <= 1 || items.length <= 1) return [items];
      const effParts = Math.min(parts, items.length);
      const leftK = Math.floor(effParts / 2);
      const rightK = effParts - leftK;

      let minLat = Infinity;
      let maxLat = -Infinity;
      let minLng = Infinity;
      let maxLng = -Infinity;
      let sumV = 0;
      for (const it of items) {
        const lat = Number.isFinite(it.lat) ? it.lat : 39;
        const lng = Number.isFinite(it.lng) ? it.lng : 35;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
        sumV += Math.max(1, it.registeredVoters);
      }
      const midLat = (minLat + maxLat) / 2;
      const useLng = (maxLng - minLng) * Math.cos((midLat * Math.PI) / 180) >= maxLat - minLat;

      const sorted = [...items].sort((a, b) => {
        const av = useLng ? (Number.isFinite(a.lng) ? a.lng : 35) : (Number.isFinite(a.lat) ? a.lat : 39);
        const bv = useLng ? (Number.isFinite(b.lng) ? b.lng : 35) : (Number.isFinite(b.lat) ? b.lat : 39);
        if (av !== bv) return av - bv;
        return a.id.localeCompare(b.id);
      });

      const targetLeftV = sumV * (leftK / effParts);
      const minSplit = leftK;
      const maxSplit = sorted.length - rightK;
      let acc = 0;
      let bestIdx = minSplit;
      let bestDiff = Infinity;
      for (let i = 0; i < maxSplit; i++) {
        acc += Math.max(1, sorted[i].registeredVoters);
        const idxAfter = i + 1;
        if (idxAfter >= minSplit && idxAfter <= maxSplit) {
          const diff = Math.abs(acc - targetLeftV);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestIdx = idxAfter;
          }
        }
      }

      return [
        ...splitRec(sorted.slice(0, bestIdx), leftK),
        ...splitRec(sorted.slice(bestIdx), rightK),
      ];
    };

    normalGroups = splitRec(normalIlces, normalK);

    // Compact boundary-rebalancing pass (3 iterations)
    const cosMid = Math.cos((39 * Math.PI) / 180);
    const distSq = (aLat: number, aLng: number, bLat: number, bLng: number) => {
      const dl = aLat - bLat;
      const dg = (aLng - bLng) * cosMid;
      return dl * dl + dg * dg;
    };
    const meta = normalGroups.map((grp) => {
      let voters = 0;
      let sumLat = 0;
      let sumLng = 0;
      for (const it of grp) {
        const v = Math.max(1, it.registeredVoters);
        voters += v;
        sumLat += (Number.isFinite(it.lat) ? it.lat : 39) * v;
        sumLng += (Number.isFinite(it.lng) ? it.lng : 35) * v;
      }
      return { grp, voters, lat: sumLat / voters, lng: sumLng / voters };
    });
    const refreshMeta = (m: (typeof meta)[number]) => {
      let voters = 0;
      let sumLat = 0;
      let sumLng = 0;
      for (const it of m.grp) {
        const v = Math.max(1, it.registeredVoters);
        voters += v;
        sumLat += (Number.isFinite(it.lat) ? it.lat : 39) * v;
        sumLng += (Number.isFinite(it.lng) ? it.lng : 35) * v;
      }
      m.voters = voters;
      m.lat = sumLat / Math.max(1, voters);
      m.lng = sumLng / Math.max(1, voters);
    };

    for (let iter = 0; iter < 3; iter++) {
      let movedAny = false;
      for (let i = 0; i < meta.length; i++) {
        const src = meta[i];
        if (src.grp.length <= 1 || src.voters <= safeQuota) continue;

        const neighbors = meta
          .map((m, idx) => ({ idx, d2: distSq(src.lat, src.lng, m.lat, m.lng) }))
          .filter((x) => x.idx !== i && meta[x.idx].voters < safeQuota)
          .sort((a, b) => a.d2 - b.d2)
          .slice(0, 5);

        let bestMove: { itemIdx: number; dstIdx: number; gain: number } | null = null;
        for (const nb of neighbors) {
          const dst = meta[nb.idx];
          const curErr = Math.abs(src.voters - safeQuota) + Math.abs(dst.voters - safeQuota);
          for (let k = 0; k < src.grp.length; k++) {
            const it = src.grp[k];
            if (adjacency) {
              const nbrs = adjacency.get(it.id);
              const touchesDst = Boolean(nbrs && dst.grp.some((d) => nbrs.has(d.id)));
              if (!touchesDst) continue;
              const remaining = src.grp.filter((_, ri) => ri !== k);
              if (!isGroupConnected(remaining, adjacency)) continue;
            }
            const iLat = Number.isFinite(it.lat) ? it.lat : 39;
            const iLng = Number.isFinite(it.lng) ? it.lng : 35;
            const dSrc = Math.sqrt(distSq(iLat, iLng, src.lat, src.lng));
            const dDst = Math.sqrt(distSq(iLat, iLng, dst.lat, dst.lng));
            if (dSrc > 0.01 && dDst > dSrc * 1.45) continue;
            const v = Math.max(1, it.registeredVoters);
            const nextErr =
              Math.abs(src.voters - v - safeQuota) + Math.abs(dst.voters + v - safeQuota);
            const gain = curErr - nextErr;
            if (gain > 0 && (!bestMove || gain > bestMove.gain)) {
              bestMove = { itemIdx: k, dstIdx: nb.idx, gain };
            }
          }
        }

        if (bestMove) {
          const [moved] = src.grp.splice(bestMove.itemIdx, 1);
          meta[bestMove.dstIdx].grp.push(moved);
          refreshMeta(src);
          refreshMeta(meta[bestMove.dstIdx]);
          movedAny = true;
        }
      }
      if (!movedAny) break;
    }
    normalGroups = meta.map((m) => m.grp).filter((g) => g.length > 0);
  }

  const allGroups = adjacency
    ? repairDisconnectedGroups([...megaGroups, ...normalGroups], adjacency)
    : [...megaGroups, ...normalGroups];
  const centroidOf = (grp: IlceData[]) => {
    let lat = 0;
    let lng = 0;
    for (const i of grp) {
      lat += Number.isFinite(i.lat) ? i.lat : 39;
      lng += Number.isFinite(i.lng) ? i.lng : 35;
    }
    const c = Math.max(1, grp.length);
    return { lat: lat / c, lng: lng / c };
  };
  allGroups.sort((a, b) => {
    const ca = centroidOf(a);
    const cb = centroidOf(b);
    if (Math.abs(ca.lng - cb.lng) > 0.05) return ca.lng - cb.lng;
    return cb.lat - ca.lat;
  });

  const organicName = (it: IlceData) => {
    const pName = origProvNameById.get(it.ilId) || it.ilId;
    if (it.name === 'Merkez') return `${pName} Merkez`;
    if (it.name === pName) return pName;
    if ((ilceNameFreq?.get(it.name) || 0) > 1) return `${pName} ${it.name}`;
    return it.name;
  };
  const usedNames = globalUsedNames ?? new Map<string, number>();

  return allGroups.map((grp, idx) => {
    const sortedGrp = [...grp].sort(
      (a, b) => b.registeredVoters - a.registeredVoters || a.id.localeCompare(b.id)
    );
    const top1 = sortedGrp[0];
    const provVotersMap = new Map<string, number>();
    const provHasCenter = new Set<string>();
    let totalClusterVoters = 0;
    for (const it of grp) {
      const pName = origProvNameById.get(it.ilId) || it.ilId;
      const v = Math.max(1, it.registeredVoters);
      totalClusterVoters += v;
      provVotersMap.set(pName, (provVotersMap.get(pName) || 0) + v);
      if (it.name === 'Merkez' || it.name === pName) provHasCenter.add(pName);
    }
    const provSorted = [...provVotersMap.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
    );
    const prov0 = provSorted[0][0];
    const prov1 = provSorted[1]?.[0];
    const prov1Share = provSorted[1] ? provSorted[1][1] / Math.max(1, totalClusterVoters) : 0;

    let baseLabel = '';
    if (sortedGrp.length === 1) {
      baseLabel = organicName(top1);
    } else if (provSorted.length === 1) {
      baseLabel = provHasCenter.has(prov0) ? `${prov0} Merkez` : organicName(top1);
    } else if (provHasCenter.has(prov0) && provHasCenter.has(prov1)) {
      baseLabel = `${prov0}–${prov1}`;
    } else if (top1.name === 'Merkez') {
      baseLabel = `${prov0}–${prov1}`;
    } else if (prov1Share >= 0.38) {
      const topOther = sortedGrp.find((it) => it.ilId !== top1.ilId);
      baseLabel = topOther ? `${organicName(top1)}–${organicName(topOther)}` : organicName(top1);
    } else {
      baseLabel = organicName(top1);
    }

    const seen = (usedNames.get(baseLabel) || 0) + 1;
    usedNames.set(baseLabel, seen);
    const label =
      seen > 1
        ? baseLabel.includes(prov0)
          ? `${baseLabel} ${seen}`
          : `${baseLabel} (${prov0})`
        : baseLabel;

    return {
      id: `${regionId}-${idx + 1}`,
      name: label,
      ilceIds: grp.map((i) => i.id),
    };
  });
}

export function getNextCustomProvincePlate(existing: CustomProvinceDef[]): number {
  let maxPlate = 81;
  for (const cp of existing) {
    if (cp.plateCode > maxPlate) maxPlate = cp.plateCode;
    const numericId = parseInt(cp.id, 10);
    if (Number.isFinite(numericId) && numericId > maxPlate) maxPlate = numericId;
  }
  return maxPlate + 1;
}

/**
 * Official YSK parliamentary apportionment (Milletvekili Seçimi Kanunu Md. 4):
 * 1) Every province receives 1 guaranteed base seat.
 * 2) Remaining seats (totalSeats - N) are distributed by Hare quota + largest remainder
 *    on registered voters (deterministic tie-break: voters desc, id asc).
 */
export function apportion600SeatsYSK(
  provinces: { id: string; voters: number }[],
  totalSeats = 600
): Record<string, number> {
  const result: Record<string, number> = {};
  const n = provinces.length;
  if (n === 0) return result;

  if (n >= totalSeats) {
    const sorted = [...provinces].sort((a, b) => b.voters - a.voters || a.id.localeCompare(b.id));
    for (let i = 0; i < n; i++) {
      result[sorted[i].id] = i < totalSeats ? 1 : 0;
    }
    return result;
  }

  for (const p of provinces) {
    result[p.id] = 1;
  }

  const remaining = totalSeats - n;
  const totalVoters = provinces.reduce((acc, p) => acc + Math.max(0, p.voters), 0);
  if (remaining <= 0) return result;

  if (totalVoters <= 0) {
    const sorted = [...provinces].sort((a, b) => a.id.localeCompare(b.id));
    for (let i = 0; i < remaining; i++) {
      const target = sorted[i % n];
      result[target.id] += 1;
    }
    return result;
  }

  const quota = totalVoters / remaining;
  let assigned = 0;
  const remainders: { id: string; rem: number; voters: number }[] = [];

  for (const p of provinces) {
    const v = Math.max(0, p.voters);
    const exact = v / quota;
    const whole = Math.floor(exact);
    result[p.id] += whole;
    assigned += whole;
    remainders.push({ id: p.id, rem: exact - whole, voters: v });
  }

  remainders.sort(
    (a, b) => b.rem - a.rem || b.voters - a.voters || a.id.localeCompare(b.id)
  );
  const leftover = remaining - assigned;
  for (let i = 0; i < leftover; i++) {
    result[remainders[i].id] += 1;
  }

  return result;
}

/**
 * Splits a province's seat total across its electoral districts.
 * Single district gets all seats; multi-district provinces use 1 base seat per district + Hare remainder.
 */
export function apportionProvinceSeatsToDistricts(
  districtVoters: { id: string; voters: number }[],
  provinceSeats: number
): Record<string, number> {
  if (districtVoters.length === 0) return {};
  if (districtVoters.length === 1) {
    return { [districtVoters[0].id]: Math.max(0, provinceSeats) };
  }
  return apportion600SeatsYSK(districtVoters, provinceSeats);
}

const baselineCustomCache = new WeakMap<
  BaselineDataset,
  { key: string; dataset: BaselineDataset }
>();

export function applyCustomMapToBaseline(
  baseline: BaselineDataset,
  config: CustomMapConfig | undefined
): BaselineDataset {
  if (!config || !hasCustomMapChanges(config)) {
    return baseline;
  }

  const key = getCustomMapCacheKey(config);
  const cached = baselineCustomCache.get(baseline);
  if (cached && cached.key === key) {
    return cached.dataset;
  }

  const customProvinces = config.customProvinces || [];
  const ilceReassignments = config.ilceReassignments || {};
  const customDistrictSplits = config.customDistrictSplits || {};
  const autoSplitLargeProvinces = Boolean(config.autoSplitLargeProvinces);

  const ilceToCustom = new Map<string, CustomProvinceDef>();
  for (const cp of customProvinces) {
    for (const ilceId of cp.ilceIds) {
      ilceToCustom.set(ilceId, cp);
    }
  }

  const origProvById = new Map<string, ProvinceConfig>();
  for (const p of baseline.provinces) origProvById.set(p.id, p);
  const origDistById = new Map<string, ElectoralDistrictConfig>();
  for (const d of baseline.districts) origDistById.set(d.id, d);

  const origTotalSeats = baseline.districts.reduce((s, d) => s + d.mpCount, 0) || 600;

  // Step A: Reassign ilçeler (customProvinces takes precedence over ilceReassignments)
  const provIlces = new Map<string, IlceData[]>();
  const provVoters = new Map<string, number>();
  const nextIlceById = new Map<string, IlceData>();

  for (const ilce of baseline.ilceler) {
    const targetCp = ilceToCustom.get(ilce.id);
    let reassigned: IlceData;
    if (targetCp) {
      reassigned = {
        ...ilce,
        ilId: targetCp.id,
        districtId: targetCp.id,
      };
    } else {
      const targetProvId = ilceReassignments[ilce.id];
      const targetProv = targetProvId ? origProvById.get(targetProvId) : undefined;
      if (targetProv && targetProv.id !== ilce.ilId) {
        reassigned = {
          ...ilce,
          ilId: targetProv.id,
          districtId: targetProv.districtIds[0] || targetProv.id,
        };
      } else {
        reassigned = ilce;
      }
    }
    nextIlceById.set(reassigned.id, reassigned);
    if (!provIlces.has(reassigned.ilId)) provIlces.set(reassigned.ilId, []);
    provIlces.get(reassigned.ilId)!.push(reassigned);
    provVoters.set(reassigned.ilId, (provVoters.get(reassigned.ilId) || 0) + reassigned.registeredVoters);
  }

  // Step B: Build surviving original provinces + active custom provinces
  const nextProvinces: ProvinceConfig[] = [];
  const origIlceById = new Map<string, IlceData>();
  for (const ilce of baseline.ilceler) origIlceById.set(ilce.id, ilce);

  const activeOrigProvSet = new Set<string>();
  for (const p of baseline.provinces) {
    const bucket = provIlces.get(p.id);
    if (!bucket || bucket.length === 0) continue;
    activeOrigProvSet.add(p.id);
    // Clear mayorPartyShares if province gained/lost ilçeler so Local mode aggregates child ilçeler accurately
    const origCount = baseline.ilceler.filter((i) => i.ilId === p.id).length;
    const isModified = bucket.length !== origCount || bucket.some((i) => origIlceById.get(i.id)?.ilId !== p.id);
    nextProvinces.push({
      ...p,
      districtIds: [], // filled in Step D
      mayorPartyShares: isModified ? undefined : p.mayorPartyShares,
    });
  }

  const activeCustomSet = new Set<string>();
  for (const cp of customProvinces) {
    const bucket = provIlces.get(cp.id);
    if (!bucket || bucket.length === 0) continue;
    activeCustomSet.add(cp.id);
    const firstOrig = origIlceById.get(bucket[0].id);
    const parentProv = firstOrig ? origProvById.get(firstOrig.ilId) : undefined;
    nextProvinces.push({
      id: cp.id,
      plateCode: cp.plateCode,
      name: cp.name,
      region: parentProv?.region || 'Marmara',
      districtIds: [], // filled in Step D
      mayorPartyShares: undefined,
      lat: parentProv?.lat ?? 39.0,
      lng: parentProv?.lng ?? 35.0,
    });
  }

  // Step C: Apportion exact totalSeats (600) across all surviving + custom provinces via YSK formula
  const provSeats = apportion600SeatsYSK(
    nextProvinces.map((p) => ({ id: p.id, voters: provVoters.get(p.id) || 0 })),
    origTotalSeats
  );

  // Step D & E: Resolve electoral districts per province and apportion each province's MPs across its districts
  const nextDistricts: ElectoralDistrictConfig[] = [];
  const finalIlceler: IlceData[] = [];

  for (const p of nextProvinces) {
    const bucket = provIlces.get(p.id) || [];
    const pSeats = provSeats[p.id] ?? 0;
    const manualSpecs = customDistrictSplits[p.id];

    let resolvedSpecs: {
      id: string;
      name: string;
      ilces: IlceData[];
      origDist?: ElectoralDistrictConfig;
    }[] = [];

    if (manualSpecs && manualSpecs.length > 0) {
      const bucketById = new Map(bucket.map((i) => [i.id, i]));
      const assigned = new Set<string>();
      for (const spec of manualSpecs) {
        const specIlces: IlceData[] = [];
        for (const id of spec.ilceIds) {
          const item = bucketById.get(id);
          if (item && !assigned.has(id)) {
            specIlces.push(item);
            assigned.add(id);
          }
        }
        if (specIlces.length > 0) {
          resolvedSpecs.push({ id: spec.id, name: spec.name, ilces: specIlces });
        }
      }
      // Guarantee every ilçe in the province belongs to a district (append leftovers to last district)
      const leftovers = bucket.filter((i) => !assigned.has(i.id));
      if (leftovers.length > 0) {
        if (resolvedSpecs.length > 0) {
          resolvedSpecs[resolvedSpecs.length - 1].ilces.push(...leftovers);
        } else {
          resolvedSpecs.push({ id: p.id, name: p.name, ilces: leftovers });
        }
      }
    } else if (autoSplitLargeProvinces) {
      const desiredK: 1 | 2 | 3 = pSeats >= 36 ? 3 : pSeats >= 19 ? 2 : 1;
      if (desiredK === 1) {
        resolvedSpecs = [{ id: p.id, name: p.name, ilces: bucket, origDist: origDistById.get(p.id) }];
      } else {
        // Keep original districts if this is an unmodified original province with matching district count
        const origProv = origProvById.get(p.id);
        const origSurvivingDists = origProv
          ? origProv.districtIds.filter((dId) => bucket.some((i) => i.districtId === dId))
          : [];
        const isUnmodified =
          activeOrigProvSet.has(p.id) &&
          !activeCustomSet.has(p.id) &&
          origSurvivingDists.length === desiredK &&
          bucket.length === baseline.ilceler.filter((i) => i.ilId === p.id).length;

        if (isUnmodified) {
          for (const dId of origSurvivingDists) {
            const origD = origDistById.get(dId);
            resolvedSpecs.push({
              id: dId,
              name: origD?.name || dId,
              ilces: bucket.filter((i) => i.districtId === dId),
              origDist: origD,
            });
          }
        } else {
          const autoSpecs = partitionIlcesIntoDistricts(bucket, desiredK, p.id, p.name);
          const bucketById = new Map(bucket.map((i) => [i.id, i]));
          resolvedSpecs = autoSpecs.map((s) => ({
            id: s.id,
            name: s.name,
            ilces: s.ilceIds.map((id) => bucketById.get(id)!).filter(Boolean),
          }));
        }
      }
    } else if (activeCustomSet.has(p.id)) {
      resolvedSpecs = [{ id: p.id, name: p.name, ilces: bucket }];
    } else {
      // Original surviving province: group by each ilçe's current districtId
      const byDist = new Map<string, IlceData[]>();
      const origProv = origProvById.get(p.id);
      for (const i of bucket) {
        const dId = i.districtId || p.id;
        if (!byDist.has(dId)) byDist.set(dId, []);
        byDist.get(dId)!.push(i);
      }
      const orderedIds = origProv
        ? origProv.districtIds.filter((dId) => byDist.has(dId))
        : [];
      for (const dId of byDist.keys()) {
        if (!orderedIds.includes(dId)) orderedIds.push(dId);
      }
      for (const dId of orderedIds) {
        const origD = origDistById.get(dId);
        resolvedSpecs.push({
          id: dId,
          name: origD?.name || p.name,
          ilces: byDist.get(dId)!,
          origDist: origD,
        });
      }
    }

    const distVotesForAlloc = resolvedSpecs.map((spec) => ({
      id: spec.id,
      voters: spec.ilces.reduce((s, i) => s + i.registeredVoters, 0),
    }));
    const allocatedSeats = apportionProvinceSeatsToDistricts(distVotesForAlloc, pSeats);

    p.districtIds = resolvedSpecs.map((s) => s.id);
    for (const spec of resolvedSpecs) {
      nextDistricts.push({
        ...(spec.origDist || {}),
        id: spec.id,
        ilId: p.id,
        name: spec.name,
        mpCount: allocatedSeats[spec.id] ?? 0,
      });
      for (const i of spec.ilces) {
        finalIlceler.push(i.districtId === spec.id ? i : { ...i, districtId: spec.id });
      }
    }
  }

  const dataset: BaselineDataset = {
    ...baseline,
    provinces: nextProvinces,
    districts: nextDistricts,
    ilceler: finalIlceler,
  };

  baselineCustomCache.set(baseline, { key, dataset });
  return dataset;
}

export function applyCustomProvincesToBaseline(
  baseline: BaselineDataset,
  customProvinces: CustomProvinceDef[] | undefined
): BaselineDataset {
  if (!customProvinces || customProvinces.length === 0) return baseline;
  return applyCustomMapToBaseline(baseline, {
    customProvinces,
    ilceReassignments: {},
    customDistrictSplits: {},
    autoSplitLargeProvinces: false,
  });
}

export interface ValidationResult {
  ok: boolean;
  errorTr?: string;
  errorEn?: string;
}

export function reconcileCustomProvincesOnSave(
  existing: CustomProvinceDef[],
  saved: CustomProvinceDef,
  editingId?: string
): CustomProvinceDef[] {
  const targetId = editingId ?? saved.id;
  const savedSet = new Set(saved.ilceIds);
  const next: CustomProvinceDef[] = [];
  let replaced = false;

  for (const cp of existing) {
    if (cp.id === targetId) {
      next.push(saved);
      replaced = true;
      continue;
    }
    const remainingIlces = cp.ilceIds.filter((id) => !savedSet.has(id));
    if (remainingIlces.length === 0) {
      // Fully absorbed/merged into `saved`
      continue;
    }
    if (remainingIlces.length === cp.ilceIds.length) {
      next.push(cp);
    } else {
      next.push({
        ...cp,
        ilceIds: remainingIlces,
        merkezIlceId:
          cp.merkezIlceId && remainingIlces.includes(cp.merkezIlceId)
            ? cp.merkezIlceId
            : remainingIlces[0],
      });
    }
  }

  if (!replaced) {
    next.push(saved);
  }
  return next;
}

export function validateCustomProvinceDraft(
  baseline: BaselineDataset,
  _existingCustomProvinces: CustomProvinceDef[],
  draft: { name: string; ilceIds: string[] },
  _editingId?: string
): ValidationResult {
  const trimmedName = draft.name.trim();
  if (!trimmedName) {
    return {
      ok: false,
      errorTr: 'Lütfen yeni il için bir isim girin.',
      errorEn: 'Please enter a name for the new province.',
    };
  }

  const uniqueIlceIds = Array.from(new Set(draft.ilceIds));
  if (uniqueIlceIds.length === 0) {
    return {
      ok: false,
      errorTr: 'En az bir ilçe seçmelisiniz.',
      errorEn: 'Please select at least one district (ilçe).',
    };
  }

  const validIlceSet = new Set(baseline.ilceler.map((i) => i.id));
  for (const id of uniqueIlceIds) {
    if (!validIlceSet.has(id)) {
      return {
        ok: false,
        errorTr: `Geçersiz ilçe kimliği: ${id}`,
        errorEn: `Invalid ilçe ID: ${id}`,
      };
    }
  }

  return { ok: true };
}

export interface MpReapportionmentRow {
  id: string;
  name: string;
  plateCode: number;
  beforeMp: number;
  afterMp: number;
  delta: number;
  isCustom: boolean;
  isRemoved?: boolean;
  voters: number;
}

export interface MpReapportionmentDiff {
  totalProvinces: number;
  totalSeats: number;
  changes: MpReapportionmentRow[];
  allRows: MpReapportionmentRow[];
}

export function computeMpReapportionmentDiff(
  baseline: BaselineDataset,
  configOrCustomProvinces: CustomProvinceDef[] | CustomMapConfig
): MpReapportionmentDiff {
  const config: CustomMapConfig = Array.isArray(configOrCustomProvinces)
    ? {
        customProvinces: configOrCustomProvinces,
        ilceReassignments: {},
        customDistrictSplits: {},
        autoSplitLargeProvinces: false,
      }
    : configOrCustomProvinces;

  const beforeMpByProv = new Map<string, number>();
  const distMpBefore = new Map<string, number>();
  for (const d of baseline.districts) {
    distMpBefore.set(d.id, d.mpCount);
  }
  for (const p of baseline.provinces) {
    let s = 0;
    for (const dId of p.districtIds) s += distMpBefore.get(dId) || 0;
    beforeMpByProv.set(p.id, s);
  }

  const updated = applyCustomMapToBaseline(baseline, config);
  const customSet = new Set((config.customProvinces || []).map((cp) => cp.id));

  const distMpAfter = new Map<string, number>();
  for (const d of updated.districts) {
    distMpAfter.set(d.id, d.mpCount);
  }

  const votersByProv = new Map<string, number>();
  for (const ilce of updated.ilceler) {
    votersByProv.set(ilce.ilId, (votersByProv.get(ilce.ilId) || 0) + ilce.registeredVoters);
  }

  let totalSeats = 0;
  const allRows: MpReapportionmentRow[] = [];
  const presentProvIds = new Set<string>();
  for (const p of updated.provinces) {
    presentProvIds.add(p.id);
    let afterMp = 0;
    for (const dId of p.districtIds) afterMp += distMpAfter.get(dId) || 0;
    totalSeats += afterMp;
    const isCustom = customSet.has(p.id);
    const beforeMp = isCustom ? 0 : beforeMpByProv.get(p.id) ?? 0;
    allRows.push({
      id: p.id,
      name: p.name,
      plateCode: p.plateCode,
      beforeMp,
      afterMp,
      delta: afterMp - beforeMp,
      isCustom,
      voters: votersByProv.get(p.id) || 0,
    });
  }

  // Include original provinces that were completely absorbed into custom/merged provinces
  for (const p of baseline.provinces) {
    if (!presentProvIds.has(p.id)) {
      const beforeMp = beforeMpByProv.get(p.id) ?? 0;
      allRows.push({
        id: p.id,
        name: p.name,
        plateCode: p.plateCode,
        beforeMp,
        afterMp: 0,
        delta: -beforeMp,
        isCustom: false,
        isRemoved: true,
        voters: 0,
      });
    }
  }

  const changes = allRows
    .filter((r) => r.isCustom || r.isRemoved || r.delta !== 0)
    .sort((a, b) => {
      if (a.isCustom !== b.isCustom) return a.isCustom ? -1 : 1;
      if (Boolean(a.isRemoved) !== Boolean(b.isRemoved)) return a.isRemoved ? -1 : 1;
      const d = Math.abs(b.delta) - Math.abs(a.delta);
      if (d !== 0) return d;
      return a.plateCode - b.plateCode;
    });

  return {
    totalProvinces: updated.provinces.length,
    totalSeats,
    changes,
    allRows,
  };
}
