import { useEffect, useMemo, useRef, useState } from 'react';
import { ARCHIVE_ELECTIONS } from '../../data/archiveRegistry';
import {
  GeoCollection,
  getCachedGeoLayer,
  loadDistricts87Geo,
  loadIlcelerGeo,
  loadProvincesGeo,
  loadWorldCountriesGeo,
} from '../../data/geoCache';
import {
  ArchiveElectionId,
  BaselineDataset,
  CustomMapConfig,
  CustomProvinceDef,
  ElectionMode,
  MapLayerMode,
} from '../../types/election';
import { getCustomMapCacheKey, hasCustomMapChanges } from '../../utils/customProvinces';
import { buildDynamicArchiveGeo } from '../../utils/geoDissolve';

interface UseMapGeoLayersOptions {
  activeArchiveId: ArchiveElectionId | null;
  electionMode: ElectionMode;
  mapLayer: MapLayerMode;
  zoomedProvinceId: string | null;
  isWorldView: boolean;
  customProvinces?: CustomProvinceDef[];
  customMapConfig?: CustomMapConfig;
  resolvedCustomBaseline?: BaselineDataset | null;
}

export function useMapGeoLayers({
  activeArchiveId,
  electionMode,
  mapLayer,
  zoomedProvinceId,
  isWorldView,
  customProvinces,
  customMapConfig,
  resolvedCustomBaseline,
}: UseMapGeoLayersOptions) {
  const [provincesGeo, setProvincesGeo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('provinces')
  );
  const [districts87Geo, setDistricts87Geo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('districts87')
  );
  const [ilcelerGeo, setIlcelerGeo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('ilceler')
  );
  const [worldGeo, setWorldGeo] = useState<GeoCollection | null>(() =>
    getCachedGeoLayer('world')
  );

  const fetchedDistricts87Ref = useRef(Boolean(districts87Geo));
  const fetchedIlcelerRef = useRef(Boolean(ilcelerGeo));
  const fetchedWorldRef = useRef(Boolean(worldGeo));

  const needDistricts87 =
    electionMode === 'parliamentary' && !isWorldView && mapLayer === '87_district';
  const needDynamicGeo = Boolean(
    activeArchiveId &&
      (ARCHIVE_ELECTIONS[activeArchiveId]?.districtOverrides ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.ilceMergeMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.districtMergeMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.districtRenameMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.provinceMergeMap ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.ilceProvinceOverrides ||
        ARCHIVE_ELECTIONS[activeArchiveId]?.customDistricts?.length)
  );
  const customMapKey = useMemo(
    () => (customMapConfig ? getCustomMapCacheKey(customMapConfig) : ''),
    [customMapConfig]
  );
  const hasCustomMap = Boolean(
    (customMapConfig && hasCustomMapChanges(customMapConfig)) ||
      (customProvinces && customProvinces.length > 0)
  );
  const needIlceler =
    (!isWorldView && mapLayer === '973_ilce') ||
    zoomedProvinceId !== null ||
    (needDistricts87 && needDynamicGeo) ||
    (!isWorldView && hasCustomMap) ||
    (!isWorldView &&
      Boolean(
        activeArchiveId &&
          (ARCHIVE_ELECTIONS[activeArchiveId]?.provinceMergeMap ||
            ARCHIVE_ELECTIONS[activeArchiveId]?.ilceProvinceOverrides)
      ));
  const needWorld = isWorldView;

  const {
    provincesGeo: activeProvincesGeo,
    districts87Geo: activeDistricts87Geo,
    ilcelerGeo: activeIlcelerGeo,
  } = useMemo(
    () =>
      buildDynamicArchiveGeo({
        archiveId: activeArchiveId,
        customProvinces,
        resolvedCustomBaseline,
        customMapCacheKey: customMapKey,
        provincesGeo,
        districts87Geo,
        ilcelerGeo,
      }),
    [
      activeArchiveId,
      customProvinces,
      resolvedCustomBaseline,
      customMapKey,
      provincesGeo,
      districts87Geo,
      ilcelerGeo,
    ]
  );

  const isMapReady = Boolean(
    (needWorld ? worldGeo : provincesGeo) &&
      (!needDistricts87 || districts87Geo) &&
      (!needIlceler || ilcelerGeo)
  );

  useEffect(() => {
    if (!provincesGeo) {
      loadProvincesGeo()
        .then((data) => setProvincesGeo(data))
        .catch(() => {});
    }
  }, [provincesGeo]);

  useEffect(() => {
    if (needDistricts87 && !districts87Geo && !fetchedDistricts87Ref.current) {
      fetchedDistricts87Ref.current = true;
      loadDistricts87Geo()
        .then((data) => setDistricts87Geo(data))
        .catch(() => {
          fetchedDistricts87Ref.current = false;
        });
    }
  }, [needDistricts87, districts87Geo]);

  useEffect(() => {
    if (needIlceler && !ilcelerGeo && !fetchedIlcelerRef.current) {
      fetchedIlcelerRef.current = true;
      loadIlcelerGeo()
        .then((data) => setIlcelerGeo(data))
        .catch(() => {
          fetchedIlcelerRef.current = false;
        });
    }
  }, [needIlceler, ilcelerGeo]);

  useEffect(() => {
    if (needWorld && !worldGeo && !fetchedWorldRef.current) {
      fetchedWorldRef.current = true;
      loadWorldCountriesGeo()
        .then((data) => setWorldGeo(data))
        .catch(() => {
          fetchedWorldRef.current = false;
        });
    }
  }, [needWorld, worldGeo]);

  return {
    activeProvincesGeo,
    activeDistricts87Geo,
    activeIlcelerGeo,
    worldGeo,
    isMapReady,
  };
}
