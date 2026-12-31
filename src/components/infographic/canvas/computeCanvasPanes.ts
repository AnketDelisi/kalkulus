import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { GeoCollection, GeoFeature } from '../../../data/geoCache';
import type { CustomSelection } from '../../../store/storeTypes';
import { InfographicConfig, InfographicDataModel } from '../infographicTypes';
import { ProjectedMapPane, RectBox, buildProjectedMapPane } from './canvasUtils';

export interface ComputeCanvasPanesParams {
  config: InfographicConfig;
  data: InfographicDataModel;
  provincesGeo: GeoCollection | null;
  districts87Geo: GeoCollection | null;
  ilcelerGeo: GeoCollection | null;
  comparisonProvincesGeo?: GeoCollection | null;
  comparisonDistricts87Geo?: GeoCollection | null;
  comparisonIlcelerGeo?: GeoCollection | null;
  worldGeo?: GeoCollection | null;
  customSelection?: CustomSelection;
  isDark: boolean;
  isSpotlight: boolean;
  isDualMap: boolean;
  isDualSummary: boolean;
  isComparison: boolean;
  mapInnerBox: RectBox;
  dualTopBox: RectBox;
  dualBottomBox: RectBox;
  dsLeftMapInner: RectBox;
  dsRightMapInner: RectBox;
}

export function computeCanvasPanes({
  config,
  data,
  provincesGeo,
  districts87Geo,
  ilcelerGeo,
  comparisonProvincesGeo,
  comparisonDistricts87Geo,
  comparisonIlcelerGeo,
  worldGeo,
  customSelection,
  isDark,
  isSpotlight,
  isDualMap,
  isDualSummary,
  isComparison,
  mapInnerBox,
  dualTopBox,
  dualBottomBox,
  dsLeftMapInner,
  dsRightMapInner,
}: ComputeCanvasPanesParams): {
  primaryPane: ProjectedMapPane;
  secondaryPane: ProjectedMapPane | null;
} {
    const empty: ProjectedMapPane = { paths: [], borders: [], seatClusters: [] };
    if (!config.showMap) return { primaryPane: empty, secondaryPane: null as ProjectedMapPane | null };

    const hasCustomSel =
      config.selectionScope === 'custom' &&
      Boolean(
        customSelection &&
          (customSelection.provinceIds.length > 0 ||
            (customSelection.districtIds?.length ?? 0) > 0 ||
            customSelection.ilceIds.length > 0)
      );
    const mutedFill = isDark ? '#1E2433' : '#E2E8F0';

    if (isComparison && data.comparison) {
      if (!provincesGeo) return { primaryPane: empty, secondaryPane: empty };
      const cmp = data.comparison;
      const useIlce = config.mapLayer === '973_ilce' && Boolean(ilcelerGeo);
      const use87 =
        !useIlce &&
        config.mapLayer === '87_district' &&
        data.mode === 'parliamentary' &&
        Boolean(districts87Geo);

      const leftProvs = comparisonProvincesGeo ?? provincesGeo;
      const baseGeo = useIlce ? ilcelerGeo! : use87 ? districts87Geo! : provincesGeo;
      const leftBaseGeo = useIlce
        ? comparisonIlcelerGeo ?? ilcelerGeo!
        : use87
        ? comparisonDistricts87Geo ?? districts87Geo!
        : leftProvs;
      const leftSrcFills = useIlce
        ? cmp.leftIlceFillById
        : use87
        ? cmp.leftDistrictFillById
        : cmp.leftProvinceFillById;
      const leftFillWithFallback: Record<string, string> = {};
      for (const f of leftBaseGeo.features) {
        const id = f.properties.id;
        const direct = leftSrcFills[id];
        if (direct) {
          leftFillWithFallback[id] = direct;
        } else if (useIlce && f.properties.ilId && cmp.leftProvinceFillById[f.properties.ilId]) {
          leftFillWithFallback[id] = cmp.leftProvinceFillById[f.properties.ilId];
        }
      }
      const rightSrcFills = useIlce
        ? data.ilceFillById
        : use87
        ? data.districtFillById
        : data.provinceFillById;

      const filterSeatMap = (
        src: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>,
        feats: GeoFeature[]
      ) => {
        const out: Record<string, { seats: Record<string, number>; votes: Record<string, number> }> = {};
        for (const f of feats) {
          const entry = src[f.properties.id];
          if (entry) out[f.properties.id] = entry;
        }
        return out;
      };

      const makeSeatConfig = (
        enabled: boolean,
        seatMap: Record<string, { seats: Record<string, number>; votes: Record<string, number> }>,
        colorMap: Record<string, string>
      ) =>
        enabled
          ? {
              enabled: true,
              seatMap,
              partyColorMap: colorMap,
              isDistrictLayer: use87,
            }
          : undefined;

      const leftSeatsAllowed = cmp.leftHasSeatCircles && !useIlce && config.showSeatCircles;
      const rightSeatsAllowed = data.mode === 'parliamentary' && !useIlce && config.showSeatCircles;

      if (hasCustomSel && customSelection) {
        const framing = config.selectionMapFraming ?? 'crop';
        const provSet = new Set(customSelection.provinceIds);
        const distSet = new Set(customSelection.districtIds || []);
        const ilceSet = new Set(customSelection.ilceIds);
        const isFeatSelected = (f: GeoFeature) => {
          const id = f.properties.id;
          if (useIlce) {
            return (
              ilceSet.has(id) ||
              Boolean(f.properties.districtId && distSet.has(f.properties.districtId)) ||
              Boolean(f.properties.ilId && provSet.has(f.properties.ilId))
            );
          }
          if (use87) {
            return distSet.has(id) || Boolean(f.properties.ilId && provSet.has(f.properties.ilId));
          }
          return provSet.has(id);
        };

        const leftSelFeats = leftBaseGeo.features.filter(isFeatSelected);
        const selFeats = baseGeo.features.filter(isFeatSelected);
        const leftSeatSrc = use87 ? cmp.leftDistrictSeatMap : cmp.leftProvinceSeatMap;
        const rightSeatSrc = use87 ? data.districtSeatMap : data.provinceSeatMap;
        const leftSeatCfg = makeSeatConfig(
          leftSeatsAllowed,
          filterSeatMap(leftSeatSrc, leftSelFeats),
          cmp.leftPartyColorMap
        );
        const rightSeatCfg = makeSeatConfig(
          rightSeatsAllowed,
          filterSeatMap(rightSeatSrc, selFeats),
          data.partyColorMap
        );

        if (framing === 'crop') {
          if (selFeats.length === 0 && leftSelFeats.length === 0) {
            return { primaryPane: empty, secondaryPane: empty };
          }
          const fitCol: GeoCollection = {
            type: 'FeatureCollection',
            features: selFeats.length > 0 ? selFeats : leftSelFeats,
          };
          const leftParentBorders = useIlce
            ? leftProvs.features.filter((f) => provSet.has(f.properties.id))
            : [];
          const parentBorders = useIlce
            ? provincesGeo.features.filter((f) => provSet.has(f.properties.id))
            : [];
          return {
            primaryPane: buildProjectedMapPane(
              dsLeftMapInner,
              leftSelFeats,
              fitCol,
              leftFillWithFallback,
              leftParentBorders,
              leftSeatCfg,
              mutedFill
            ),
            secondaryPane: buildProjectedMapPane(
              dsRightMapInner,
              selFeats,
              fitCol,
              rightSrcFills,
              parentBorders,
              rightSeatCfg,
              mutedFill
            ),
          };
        }

        const hiLeft: Record<string, string> = {};
        const hiRight: Record<string, string> = {};
        for (const f of leftBaseGeo.features) {
          const id = f.properties.id;
          const sel = isFeatSelected(f);
          hiLeft[id] = sel ? leftFillWithFallback[id] || mutedFill : mutedFill;
        }
        for (const f of baseGeo.features) {
          const id = f.properties.id;
          const sel = isFeatSelected(f);
          hiRight[id] = sel ? rightSrcFills[id] || mutedFill : mutedFill;
        }
        const leftBorders = useIlce ? leftProvs.features : [];
        const borders = useIlce ? provincesGeo.features : [];
        return {
          primaryPane: buildProjectedMapPane(
            dsLeftMapInner,
            leftBaseGeo.features,
            provincesGeo,
            hiLeft,
            leftBorders,
            leftSeatCfg,
            mutedFill
          ),
          secondaryPane: buildProjectedMapPane(
            dsRightMapInner,
            baseGeo.features,
            provincesGeo,
            hiRight,
            borders,
            rightSeatCfg,
            mutedFill
          ),
        };
      }

      const leftBorders = useIlce ? leftProvs.features : [];
      const borders = useIlce ? provincesGeo.features : [];
      const leftSeatCfg = makeSeatConfig(
        leftSeatsAllowed,
        use87 ? cmp.leftDistrictSeatMap : cmp.leftProvinceSeatMap,
        cmp.leftPartyColorMap
      );
      const rightSeatCfg = makeSeatConfig(
        rightSeatsAllowed,
        use87 ? data.districtSeatMap : data.provinceSeatMap,
        data.partyColorMap
      );
      return {
        primaryPane: buildProjectedMapPane(
          dsLeftMapInner,
          leftBaseGeo.features,
          provincesGeo,
          leftFillWithFallback,
          leftBorders,
          leftSeatCfg,
          mutedFill
        ),
        secondaryPane: buildProjectedMapPane(
          dsRightMapInner,
          baseGeo.features,
          provincesGeo,
          rightSrcFills,
          borders,
          rightSeatCfg,
          mutedFill
        ),
      };
    }

    if (isDualSummary) {
      if (!provincesGeo) return { primaryPane: empty, secondaryPane: empty };
      const use87 = data.mode === 'parliamentary' && Boolean(districts87Geo);

      if (hasCustomSel && customSelection) {
        const framing = config.selectionMapFraming ?? 'crop';
        const provSet = new Set(customSelection.provinceIds);
        const distSet = new Set(customSelection.districtIds || []);
        const ilceSet = new Set(customSelection.ilceIds);
        const hasStandaloneIlce = customSelection.ilceIds.length > 0;
        const hasStandaloneDist = distSet.size > 0;

        const isIlceSelected = (f: GeoFeature) =>
          ilceSet.has(f.properties.id) ||
          Boolean(f.properties.districtId && distSet.has(f.properties.districtId)) ||
          Boolean(f.properties.ilId && provSet.has(f.properties.ilId));

        const combinedTopFills: Record<string, string> = {
          ...data.provinceFillById,
          ...data.districtFillById,
          ...data.ilceFillById,
        };

        const selectedTopFeatures: GeoFeature[] = [];
        if (use87 && districts87Geo) {
          for (const f of districts87Geo.features) {
            if (
              distSet.has(f.properties.id) ||
              (f.properties.ilId && provSet.has(f.properties.ilId))
            ) {
              selectedTopFeatures.push(f);
            }
          }
        } else {
          for (const f of provincesGeo.features) {
            if (provSet.has(f.properties.id)) {
              selectedTopFeatures.push(f);
            }
          }
          if (hasStandaloneDist && districts87Geo) {
            for (const f of districts87Geo.features) {
              if (
                distSet.has(f.properties.id) &&
                !(f.properties.ilId && provSet.has(f.properties.ilId))
              ) {
                selectedTopFeatures.push(f);
              }
            }
          }
        }
        if (hasStandaloneIlce && ilcelerGeo) {
          for (const f of ilcelerGeo.features) {
            if (ilceSet.has(f.properties.id)) {
              selectedTopFeatures.push(f);
            }
          }
        }

        const selectedBottomFeatures: GeoFeature[] = ilcelerGeo
          ? ilcelerGeo.features.filter(isIlceSelected)
          : [];
        const selectedParentBorders: GeoFeature[] = [
          ...provincesGeo.features.filter((f) => provSet.has(f.properties.id)),
          ...(districts87Geo
            ? districts87Geo.features.filter(
                (f) =>
                  distSet.has(f.properties.id) &&
                  !(f.properties.ilId && provSet.has(f.properties.ilId))
              )
            : []),
        ];

        if (framing === 'crop') {
          const fitFeats =
            selectedBottomFeatures.length > 0 ? selectedBottomFeatures : selectedTopFeatures;
          if (fitFeats.length === 0) return { primaryPane: empty, secondaryPane: empty };
          const fitCol: GeoCollection = { type: 'FeatureCollection', features: fitFeats };
          const leftPane = buildProjectedMapPane(
            dsLeftMapInner,
            selectedTopFeatures.length > 0 ? selectedTopFeatures : fitFeats,
            fitCol,
            combinedTopFills,
            [],
            data.mode === 'parliamentary' && config.showSeatCircles && !hasStandaloneIlce
              ? {
                  enabled: true,
                  seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
                  partyColorMap: data.partyColorMap,
                  isDistrictLayer: use87,
                }
              : undefined,
            mutedFill
          );
          const rightPane =
            selectedBottomFeatures.length > 0
              ? buildProjectedMapPane(
                  dsRightMapInner,
                  selectedBottomFeatures,
                  fitCol,
                  data.ilceFillById,
                  selectedParentBorders,
                  undefined,
                  mutedFill
                )
              : empty;
          return { primaryPane: leftPane, secondaryPane: rightPane };
        }

        // Highlight framing on full Turkey map
        const useDistTop = (use87 || hasStandaloneDist) && Boolean(districts87Geo);
        const topGeo = useDistTop ? districts87Geo! : provincesGeo;
        const hiTopFills: Record<string, string> = {};
        const filteredSeatMap: Record<
          string,
          { seats: Record<string, number>; votes: Record<string, number> }
        > = {};
        const srcSeatMap = useDistTop ? data.districtSeatMap : data.provinceSeatMap;
        for (const f of topGeo.features) {
          const id = f.properties.id;
          const sel = useDistTop
            ? distSet.has(id) || Boolean(f.properties.ilId && provSet.has(f.properties.ilId))
            : provSet.has(id);
          hiTopFills[id] = sel
            ? (useDistTop ? data.districtFillById[id] : data.provinceFillById[id]) || mutedFill
            : mutedFill;
          if (sel && srcSeatMap[id]) {
            filteredSeatMap[id] = srcSeatMap[id];
          }
        }
        const leftPane = buildProjectedMapPane(
          dsLeftMapInner,
          topGeo.features,
          provincesGeo,
          hiTopFills,
          [],
          data.mode === 'parliamentary' && config.showSeatCircles && !hasStandaloneIlce
            ? {
                enabled: true,
                seatMap: filteredSeatMap,
                partyColorMap: data.partyColorMap,
                isDistrictLayer: useDistTop,
              }
            : undefined,
          mutedFill
        );
        const rightPane = ilcelerGeo
          ? (() => {
              const hiIlceFills: Record<string, string> = {};
              for (const f of ilcelerGeo.features) {
                hiIlceFills[f.properties.id] = isIlceSelected(f)
                  ? data.ilceFillById[f.properties.id] || mutedFill
                  : mutedFill;
              }
              return buildProjectedMapPane(
                dsRightMapInner,
                ilcelerGeo.features,
                provincesGeo,
                hiIlceFills,
                provincesGeo.features,
                undefined,
                mutedFill
              );
            })()
          : empty;
        return { primaryPane: leftPane, secondaryPane: rightPane };
      }

      // Full Turkey Dual Summary
      const topFeatures = use87 ? districts87Geo!.features : provincesGeo.features;
      const topFit = use87 ? districts87Geo! : provincesGeo;
      const leftPane = buildProjectedMapPane(
        dsLeftMapInner,
        topFeatures,
        topFit,
        use87 ? data.districtFillById : data.provinceFillById,
        [],
        data.mode === 'parliamentary'
          ? {
              enabled: config.showSeatCircles,
              seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
              partyColorMap: data.partyColorMap,
              isDistrictLayer: use87,
            }
          : undefined,
        mutedFill
      );
      const rightPane = ilcelerGeo
        ? buildProjectedMapPane(
            dsRightMapInner,
            ilcelerGeo.features,
            provincesGeo,
            data.ilceFillById,
            provincesGeo.features,
            undefined,
            mutedFill
          )
        : empty;
      return { primaryPane: leftPane, secondaryPane: rightPane };
    }

    if (hasCustomSel && customSelection && provincesGeo) {
      const framing = config.selectionMapFraming ?? 'crop';
      const provSet = new Set(customSelection.provinceIds);
      const distSet = new Set(customSelection.districtIds || []);
      const ilceSet = new Set(customSelection.ilceIds);
      const hasStandaloneIlce = customSelection.ilceIds.length > 0;
      const hasStandaloneDist = distSet.size > 0;
      const use87 =
        data.mode === 'parliamentary' &&
        (config.mapLayer === '87_district' || config.mapLayer === 'dual_il_ilce') &&
        Boolean(districts87Geo);

      const isIlceSelected = (f: GeoFeature) =>
        ilceSet.has(f.properties.id) ||
        Boolean(f.properties.districtId && distSet.has(f.properties.districtId)) ||
        Boolean(f.properties.ilId && provSet.has(f.properties.ilId));

      // Combined fill lookup (province ids "01".."81", district ids "34-1", ilce ids "35-bornova" are disjoint)
      const combinedTopFills: Record<string, string> = {
        ...data.provinceFillById,
        ...data.districtFillById,
        ...data.ilceFillById,
      };

      const selectedTopFeatures: GeoFeature[] = [];
      if (use87 && districts87Geo) {
        for (const f of districts87Geo.features) {
          if (
            distSet.has(f.properties.id) ||
            (f.properties.ilId && provSet.has(f.properties.ilId))
          ) {
            selectedTopFeatures.push(f);
          }
        }
      } else {
        for (const f of provincesGeo.features) {
          if (provSet.has(f.properties.id)) {
            selectedTopFeatures.push(f);
          }
        }
        if (hasStandaloneDist && districts87Geo) {
          for (const f of districts87Geo.features) {
            if (distSet.has(f.properties.id) && !(f.properties.ilId && provSet.has(f.properties.ilId))) {
              selectedTopFeatures.push(f);
            }
          }
        }
      }
      if (hasStandaloneIlce && ilcelerGeo) {
        for (const f of ilcelerGeo.features) {
          if (ilceSet.has(f.properties.id)) {
            selectedTopFeatures.push(f);
          }
        }
      }

      const selectedBottomFeatures: GeoFeature[] = ilcelerGeo
        ? ilcelerGeo.features.filter(isIlceSelected)
        : [];
      const selectedParentBorders: GeoFeature[] = [
        ...provincesGeo.features.filter((f) => provSet.has(f.properties.id)),
        ...(districts87Geo
          ? districts87Geo.features.filter(
              (f) =>
                distSet.has(f.properties.id) &&
                !(f.properties.ilId && provSet.has(f.properties.ilId))
            )
          : []),
      ];

      // Dual "İl + İlçe" view for custom selection
      if (isDualMap) {
        if (framing === 'crop') {
          const fitFeats =
            selectedBottomFeatures.length > 0 ? selectedBottomFeatures : selectedTopFeatures;
          if (fitFeats.length === 0) return { primaryPane: empty, secondaryPane: empty };
          const fitCol: GeoCollection = { type: 'FeatureCollection', features: fitFeats };
          const topPane = buildProjectedMapPane(
            dualTopBox,
            selectedTopFeatures.length > 0 ? selectedTopFeatures : fitFeats,
            fitCol,
            combinedTopFills,
            [],
            data.mode === 'parliamentary' &&
              config.showSeatCircles &&
              !hasStandaloneIlce &&
              !hasStandaloneDist &&
              provSet.size >= 4
              ? {
                  enabled: true,
                  seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
                  partyColorMap: data.partyColorMap,
                  isDistrictLayer: use87,
                }
              : undefined,
            mutedFill
          );
          const bottomPane =
            selectedBottomFeatures.length > 0
              ? buildProjectedMapPane(
                  dualBottomBox,
                  selectedBottomFeatures,
                  fitCol,
                  data.ilceFillById,
                  selectedParentBorders,
                  undefined,
                  mutedFill
                )
              : empty;
          return { primaryPane: topPane, secondaryPane: bottomPane };
        }

        // Highlight framing in dual view
        const useDistTop = (use87 || hasStandaloneDist) && Boolean(districts87Geo);
        const topGeo = useDistTop ? districts87Geo! : provincesGeo;
        const hiTopFills: Record<string, string> = {};
        if (useDistTop && districts87Geo) {
          for (const f of districts87Geo.features) {
            const sel =
              distSet.has(f.properties.id) ||
              Boolean(f.properties.ilId && provSet.has(f.properties.ilId));
            hiTopFills[f.properties.id] = sel
              ? data.districtFillById[f.properties.id] || mutedFill
              : mutedFill;
          }
        } else {
          for (const f of provincesGeo.features) {
            const sel = provSet.has(f.properties.id);
            hiTopFills[f.properties.id] = sel
              ? data.provinceFillById[f.properties.id] || mutedFill
              : mutedFill;
          }
        }
        const topPane = buildProjectedMapPane(
          dualTopBox,
          topGeo.features,
          provincesGeo,
          hiTopFills,
          [],
          undefined,
          mutedFill
        );
        const bottomPane = ilcelerGeo
          ? (() => {
              const hiIlceFills: Record<string, string> = {};
              for (const f of ilcelerGeo.features) {
                hiIlceFills[f.properties.id] = isIlceSelected(f)
                  ? data.ilceFillById[f.properties.id] || mutedFill
                  : mutedFill;
              }
              return buildProjectedMapPane(
                dualBottomBox,
                ilcelerGeo.features,
                provincesGeo,
                hiIlceFills,
                provincesGeo.features,
                undefined,
                mutedFill
              );
            })()
          : empty;
        return { primaryPane: topPane, secondaryPane: bottomPane };
      }

      // Single map view for custom selection
      if (framing === 'crop') {
        if ((config.mapLayer === '973_ilce' || isSpotlight) && selectedBottomFeatures.length > 0) {
          const croppedIlcePane = buildProjectedMapPane(
            mapInnerBox,
            selectedBottomFeatures,
            { type: 'FeatureCollection', features: selectedBottomFeatures },
            data.ilceFillById,
            selectedParentBorders,
            undefined,
            mutedFill
          );
          return { primaryPane: croppedIlcePane, secondaryPane: null };
        }
        if (selectedTopFeatures.length === 0) return { primaryPane: empty, secondaryPane: null };
        const croppedPane = buildProjectedMapPane(
          mapInnerBox,
          selectedTopFeatures,
          { type: 'FeatureCollection', features: selectedTopFeatures },
          combinedTopFills,
          [],
          data.mode === 'parliamentary' &&
            config.showSeatCircles &&
            !hasStandaloneIlce &&
            !hasStandaloneDist &&
            provSet.size >= 4
            ? {
                enabled: true,
                seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
                partyColorMap: data.partyColorMap,
                isDistrictLayer: use87,
              }
            : undefined,
          mutedFill
        );
        return { primaryPane: croppedPane, secondaryPane: null };
      } else {
        // Highlight mode: full Turkey map with unselected units muted
        const use973 = (config.mapLayer === '973_ilce' || hasStandaloneIlce) && Boolean(ilcelerGeo);
        if (use973 && ilcelerGeo) {
          const hiIlceFills: Record<string, string> = {};
          for (const f of ilcelerGeo.features) {
            hiIlceFills[f.properties.id] = isIlceSelected(f)
              ? data.ilceFillById[f.properties.id] || mutedFill
              : mutedFill;
          }
          const hiPane = buildProjectedMapPane(
            mapInnerBox,
            ilcelerGeo.features,
            provincesGeo,
            hiIlceFills,
            provincesGeo.features,
            undefined,
            mutedFill
          );
          return { primaryPane: hiPane, secondaryPane: null };
        }
        const useDistHi = (use87 || hasStandaloneDist) && Boolean(districts87Geo);
        const activeGeo = useDistHi ? districts87Geo! : provincesGeo;
        const hiFills: Record<string, string> = {};
        const srcFills = useDistHi ? data.districtFillById : data.provinceFillById;
        for (const f of activeGeo.features) {
          const id = f.properties.id;
          const selected = useDistHi
            ? distSet.has(id) || Boolean(f.properties.ilId && provSet.has(f.properties.ilId))
            : provSet.has(id);
          hiFills[id] = selected ? srcFills[id] || mutedFill : mutedFill;
        }
        const hiPane = buildProjectedMapPane(
          mapInnerBox,
          activeGeo.features,
          provincesGeo,
          hiFills,
          [],
          undefined,
          mutedFill
        );
        return { primaryPane: hiPane, secondaryPane: null };
      }
    }

    if (isSpotlight && ilcelerGeo && provincesGeo) {
      const pFeat = provincesGeo.features.find((f) => f.properties.id === config.spotlightProvinceId);
      const ilceFeatures = ilcelerGeo.features.filter(
        (f) => f.properties.ilId === config.spotlightProvinceId
      );
      if (!pFeat) return { primaryPane: empty, secondaryPane: null };
      const spotlightPane = buildProjectedMapPane(
        mapInnerBox,
        ilceFeatures,
        { type: 'FeatureCollection', features: [pFeat] },
        data.ilceFillById,
        []
      );
      return { primaryPane: spotlightPane, secondaryPane: null };
    }

    if (isDualMap) {
      if (!provincesGeo) return { primaryPane: empty, secondaryPane: empty };
      const useDistrict87Top = data.mode === 'parliamentary' && Boolean(districts87Geo);
      const topFeatures = useDistrict87Top ? districts87Geo!.features : provincesGeo.features;
      const topFit = useDistrict87Top ? districts87Geo! : provincesGeo;
      const topPane = buildProjectedMapPane(
        dualTopBox,
        topFeatures,
        topFit,
        useDistrict87Top ? data.districtFillById : data.provinceFillById,
        [],
        data.mode === 'parliamentary'
          ? {
              enabled: config.showSeatCircles,
              seatMap: useDistrict87Top ? data.districtSeatMap : data.provinceSeatMap,
              partyColorMap: data.partyColorMap,
              isDistrictLayer: useDistrict87Top,
            }
          : undefined
      );

      const bottomPane = ilcelerGeo
        ? buildProjectedMapPane(
            dualBottomBox,
            ilcelerGeo.features,
            provincesGeo,
            data.ilceFillById,
            provincesGeo.features
          )
        : empty;

      return { primaryPane: topPane, secondaryPane: bottomPane };
    }

    // Abroad World Map Mode
    if (config.mapLayer === 'abroad_world' && data.mode !== 'local' && worldGeo) {
      const proj = geoNaturalEarth1();
      proj.fitExtent(
        [
          [mapInnerBox.x + 10, mapInnerBox.y + 8],
          [mapInnerBox.x + mapInnerBox.w - 10, mapInnerBox.y + mapInnerBox.h - 8],
        ],
        worldGeo as never
      );
      const pathFn = geoPath().projection(proj);
      const fills = data.abroadCountryFillById || {};
      const paths = worldGeo.features.map((feat, idx) => {
        const id = feat.properties.id || `w-${idx}`;
        const fill = feat.properties.isTurkey
          ? isDark
            ? '#334155'
            : '#CBD5E1'
          : feat.properties.isBallotCountry
          ? fills[id] || '#CBD5E1'
          : isDark
          ? '#181B24'
          : '#F1F5F9';
        return {
          id: `${id}-${idx}`,
          d: pathFn(feat as never) || '',
          fill,
        };
      });
      return {
        primaryPane: { paths, borders: [], seatClusters: [] },
        secondaryPane: null,
      };
    }

    // Single Turkey Map Mode
    const use87 = data.mode === 'parliamentary' && config.mapLayer === '87_district' && Boolean(districts87Geo);
    const use973 = config.mapLayer === '973_ilce' && Boolean(ilcelerGeo);
    const activeGeo = use87 ? districts87Geo : use973 ? ilcelerGeo : provincesGeo;
    if (!activeGeo) return { primaryPane: empty, secondaryPane: null };

    const fillMap = use87
      ? data.districtFillById
      : use973
      ? data.ilceFillById
      : data.provinceFillById;
    const borderOverlay = use973
      ? (data.mode === 'parliamentary' && districts87Geo ? districts87Geo : provincesGeo)?.features || []
      : [];

    const singlePane = buildProjectedMapPane(
      mapInnerBox,
      activeGeo.features,
      provincesGeo || activeGeo,
      fillMap,
      borderOverlay,
      data.mode === 'parliamentary' && !use973
        ? {
            enabled: config.showSeatCircles,
            seatMap: use87 ? data.districtSeatMap : data.provinceSeatMap,
            partyColorMap: data.partyColorMap,
            isDistrictLayer: use87,
          }
        : undefined,
      isDark ? '#1E293B' : '#E2E8F0'
    );

    return { primaryPane: singlePane, secondaryPane: null };
}
