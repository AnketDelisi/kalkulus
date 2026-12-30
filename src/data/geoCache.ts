import type { Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { resolveAssetUrl } from '../utils/assetUrl';

export interface GeoFeature {
  type: 'Feature';
  properties: {
    id: string;
    plateCode?: number;
    name: string;
    nameTr?: string;
    nameEn?: string;
    isTurkey?: boolean;
    isKktc?: boolean;
    isBallotCountry?: boolean;
    region?: string;
    districtIds?: string[];
    ilId?: string;
    districtId?: string;
    mpCount?: number;
    lat: number;
    lng: number;
  };
  geometry: Geometry;
}

export interface GeoCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

export type GeoLayerKind = 'provinces' | 'districts87' | 'ilceler' | 'world' | 'kktc';

const FILE_MAP: Record<GeoLayerKind, string> = {
  provinces: 'tr-provinces.topo.json',
  districts87: 'tr-districts-87.topo.json',
  ilceler: 'tr-ilceler.topo.json',
  world: 'world-countries.topo.json',
  kktc: 'kktc-districts.topo.json',
};

export function decodeTopoToGeoCollection(topo: unknown, objectName = 'layer'): GeoCollection {
  const t = topo as Topology<Record<string, GeometryCollection>>;
  const obj = t?.objects?.[objectName];
  if (!obj) {
    throw new Error(`TopoJSON missing object "${objectName}"`);
  }
  return feature(t, obj) as unknown as GeoCollection;
}

const geoPromiseCache: Partial<Record<GeoLayerKind, Promise<GeoCollection>>> = {};
const geoValueCache: Partial<Record<GeoLayerKind, GeoCollection>> = {};

export function loadGeoLayer(kind: GeoLayerKind): Promise<GeoCollection> {
  const existing = geoPromiseCache[kind];
  if (existing) return existing;

  const promise = fetch(resolveAssetUrl(FILE_MAP[kind]))
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading ${FILE_MAP[kind]}`);
      return r.json() as Promise<unknown>;
    })
    .then((raw) => {
      const data = decodeTopoToGeoCollection(raw);
      geoValueCache[kind] = data;
      return data;
    })
    .catch((err) => {
      delete geoPromiseCache[kind];
      throw err;
    });

  geoPromiseCache[kind] = promise;
  return promise;
}

export function getCachedGeoLayer(kind: GeoLayerKind): GeoCollection | null {
  return geoValueCache[kind] || null;
}

export const loadProvincesGeo = () => loadGeoLayer('provinces');
export const loadDistricts87Geo = () => loadGeoLayer('districts87');
export const loadIlcelerGeo = () => loadGeoLayer('ilceler');
export const loadWorldCountriesGeo = () => loadGeoLayer('world');
export const loadKktcGeo = () => loadGeoLayer('kktc');
