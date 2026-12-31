import React from 'react';
import type { GeoPath, GeoPermissibleObjects } from 'd3-geo';
import type { GeoCollection } from '../../data/geoCache';
import type { ActiveEditorScope } from '../../store/storeTypes';
import type {
  ComputedElectionProjection,
  ComputedLocalProjection,
  ComputedPresidentialProjection,
  ElectionMode,
  Language,
  MapLayerMode,
} from '../../types/election';
import type { computeMapSeatLayouts } from '../../utils/seatCirclesGeometry';
import type { HoverTelemetryData } from '../MapHoverCard';
import { AbroadWorldMapSvg } from './AbroadWorldMapSvg';
import type { DistrictBrushTool } from './DistrictBrushBar';
import { MapSeatCirclesLayer } from './MapSeatCirclesLayer';
import type { MapResolvedEntityView } from './mapEntityResolvers';

export interface MapVectorCanvasProps {
  svgRef: React.RefObject<SVGSVGElement>;
  lang: Language;
  electionMode: ElectionMode;
  activeScope: ActiveEditorScope;
  mapLayer: MapLayerMode;
  zoomedProvinceId: string | null;
  isWorldView: boolean;
  worldGeo: GeoCollection | null;
  worldPathGenerator: GeoPath<unknown, GeoPermissibleObjects>;
  activeProvincesGeo: GeoCollection | null;
  activeDistricts87Geo: GeoCollection | null;
  activeIlcelerGeo: GeoCollection | null;
  provincePathMap: Map<string, string>;
  districtPathMap: Map<string, string>;
  ilcePathMap: Map<string, string>;
  pathGenerator: GeoPath<unknown, GeoPermissibleObjects>;
  pan: { x: number; y: number };
  zoom: number;
  isDragging: boolean;
  lastInputTouchRef: React.MutableRefObject<boolean>;
  hovered: HoverTelemetryData | null;
  setHovered: React.Dispatch<React.SetStateAction<HoverTelemetryData | null>>;
  hasMultiSel: boolean;
  multiSelectMode: boolean;
  multiProvSet: Set<string>;
  multiDistSet: Set<string>;
  multiIlceSet: Set<string>;
  multiPartialProvSet: Set<string>;
  brushMode: boolean;
  brushTool: DistrictBrushTool;
  setBrushTool: React.Dispatch<React.SetStateAction<DistrictBrushTool>>;
  brushTargetDistrictId: string | null;
  setBrushTargetDistrictId: React.Dispatch<React.SetStateAction<string | null>>;
  paintIlceToDistrict: (ilceId: string, targetDistrictId: string) => void;
  createBrushDistrict: (ilceId: string) => string | null;
  ilceDrilldownEnabled: boolean;
  showSeatCircles: boolean;
  districtSeatLayout: ReturnType<typeof computeMapSeatLayouts> | null;
  provinceSeatLayout: ReturnType<typeof computeMapSeatLayouts> | null;
  projection: ComputedElectionProjection;
  activeIlceResults:
    | ComputedElectionProjection['ilceResults']
    | ComputedPresidentialProjection['round1']['ilceResults']
    | ComputedLocalProjection['ilceResults'];
  resolveIlceMapData: (ilceId: string) => MapResolvedEntityView | null;
  resolveDistrictMapData: (dId: string) => MapResolvedEntityView | null;
  resolveProvinceMapData: (ilId: string) => MapResolvedEntityView | null;
  resolveAbroadCountryMapData: (countryId: string) => MapResolvedEntityView | null;
  selectMapEntity: (
    scope: ActiveEditorScope,
    telemetry: HoverTelemetryData,
    zoomProvId?: string
  ) => void;
  handleHoverEnterOrMove: (
    telemetry: HoverTelemetryData,
    clientX: number,
    clientY: number
  ) => void;
  toggleCustomSelectionProvince: (ilId: string) => void;
  toggleCustomSelectionDistrict: (districtId: string, parentIlId?: string) => void;
  toggleCustomSelectionIlce: (ilceId: string, parentIlId?: string) => void;
  setZoomedProvinceId: (ilId: string | null) => void;
}

export const MapVectorCanvas: React.FC<MapVectorCanvasProps> = ({
  svgRef,
  lang,
  electionMode,
  activeScope,
  mapLayer,
  zoomedProvinceId,
  isWorldView,
  worldGeo,
  worldPathGenerator,
  activeProvincesGeo,
  activeDistricts87Geo,
  activeIlcelerGeo,
  provincePathMap,
  districtPathMap,
  ilcePathMap,
  pathGenerator,
  pan,
  zoom,
  isDragging,
  lastInputTouchRef,
  hovered,
  setHovered,
  hasMultiSel,
  multiSelectMode,
  multiProvSet,
  multiDistSet,
  multiIlceSet,
  multiPartialProvSet,
  brushMode,
  brushTool,
  setBrushTool,
  brushTargetDistrictId,
  setBrushTargetDistrictId,
  paintIlceToDistrict,
  createBrushDistrict,
  ilceDrilldownEnabled,
  showSeatCircles,
  districtSeatLayout,
  provinceSeatLayout,
  projection,
  activeIlceResults,
  resolveIlceMapData,
  resolveDistrictMapData,
  resolveProvinceMapData,
  resolveAbroadCountryMapData,
  selectMapEntity,
  handleHoverEnterOrMove,
  toggleCustomSelectionProvince,
  toggleCustomSelectionDistrict,
  toggleCustomSelectionIlce,
  setZoomedProvinceId,
}) => {
  return (
          <svg
            ref={svgRef}
            viewBox="0 0 980 470"
            className={`w-full h-auto block ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            onMouseLeave={() => setHovered(null)}
            onMouseMove={(e) => {
              if (lastInputTouchRef.current || isDragging) {
                if (hovered) setHovered(null);
                return;
              }
              const tag = (e.target as SVGElement).tagName;
              if (tag !== 'path' && tag !== 'rect') {
                if (hovered) setHovered(null);
              }
            }}
          >
            <g
              transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
              style={{ transformOrigin: 'center center' }}
            >
              {/* CASE 0: Abroad World Map + KKTC & Gümrük Kapıları Insets */}
              {isWorldView && worldGeo ? (
                <AbroadWorldMapSvg
                  worldGeo={worldGeo}
                  worldPathGenerator={worldPathGenerator}
                  resolveAbroadCountryMapData={resolveAbroadCountryMapData}
                  activeScope={activeScope}
                  isDragging={isDragging}
                  lang={lang}
                  selectMapEntity={selectMapEntity}
                  handleHoverEnterOrMove={handleHoverEnterOrMove}
                />
              ) : zoomedProvinceId && activeIlcelerGeo ? (
                <g>
                  {(activeProvincesGeo?.features || [])
                    .filter((f) => f.properties.id !== zoomedProvinceId)
                    .map((f) => (
                      <path
                        key={`ctx-${f.properties.id}`}
                        d={provincePathMap.get(f.properties.id) || ''}
                        fill="#dfe3ea"
                        fillRule="evenodd"
                        stroke="#cbd5e1"
                        strokeWidth={0.7}
                        className="pointer-events-none"
                      />
                    ))}

                  {activeIlcelerGeo.features
                    .filter((f) => f.properties.ilId === zoomedProvinceId)
                    .map((feat, idx) => {
                      const ilceId = feat.properties.id;
                      const view = resolveIlceMapData(ilceId);
                      if (!view) return null;

                      const isSelected =
                        activeScope.type === 'ilce' && activeScope.ilceId === ilceId;
                      const parentIlId = feat.properties.ilId || activeIlceResults[ilceId]?.ilId;
                      const ilceDistId =
                        feat.properties.districtId || projection.ilceResults[ilceId]?.districtId;
                      const isMultiSelected =
                        multiIlceSet.has(ilceId) ||
                        Boolean(ilceDistId && multiDistSet.has(ilceDistId)) ||
                        Boolean(parentIlId && multiProvSet.has(parentIlId));

                      return (
                        <path
                          key={`${ilceId}-${idx}`}
                          d={ilcePathMap.get(ilceId) || pathGenerator(feat) || ''}
                          fill={view.fill}
                          fillOpacity={hasMultiSel && !isMultiSelected ? 0.25 : 1}
                          fillRule="evenodd"
                          stroke={isMultiSelected || isSelected ? '#090a0f' : view.isLocked ? '#f59e0b' : '#090a0f'}
                          strokeWidth={isMultiSelected || isSelected ? 2.8 : view.isLocked ? 2.4 : 1.75}
                          strokeLinejoin="round"
                          className="cursor-pointer transition-opacity hover:opacity-85"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isDragging) return;
                            if (multiSelectMode || e.shiftKey) {
                              toggleCustomSelectionIlce(ilceId, parentIlId);
                              return;
                            }
                            selectMapEntity({ type: 'ilce', ilceId }, view.telemetry);
                          }}
                          onMouseMove={(e) => {
                            if (isDragging) return;
                            handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                          }}
                        />
                      );
                    })}
                </g>
              ) : mapLayer === '973_ilce' && activeIlcelerGeo ? (
                /* CASE 2: Full Turkey 973 İlçe Polygons Map */
                <g>
                  {activeIlcelerGeo.features.map((feat, idx) => {
                    const ilceId = feat.properties.id;
                    const view = resolveIlceMapData(ilceId);
                    if (!view) return null;

                    const isSelected =
                      activeScope.type === 'ilce' && activeScope.ilceId === ilceId;
                    const parentIlId = feat.properties.ilId || activeIlceResults[ilceId]?.ilId;
                    const ilceDistId =
                      feat.properties.districtId || projection.ilceResults[ilceId]?.districtId;
                    const isMultiSelected =
                      multiIlceSet.has(ilceId) ||
                      Boolean(ilceDistId && multiDistSet.has(ilceDistId)) ||
                      Boolean(parentIlId && multiProvSet.has(parentIlId));

                    const isBrushTarget =
                      brushMode && Boolean(brushTargetDistrictId && ilceDistId === brushTargetDistrictId);

                    return (
                      <path
                        key={`${ilceId}-${idx}`}
                        d={ilcePathMap.get(ilceId) || ''}
                        fill={view.fill}
                        fillOpacity={
                          brushMode
                            ? isBrushTarget
                              ? 1
                              : 0.72
                            : hasMultiSel && !isMultiSelected
                            ? 0.25
                            : 1
                        }
                        fillRule="evenodd"
                        stroke={
                          isBrushTarget || isMultiSelected || isSelected
                            ? '#090a0f'
                            : view.isLocked
                            ? '#f59e0b'
                            : '#ffffff'
                        }
                        strokeWidth={isBrushTarget ? 1.2 : isMultiSelected || isSelected ? 1.5 : 0.3}
                        className="cursor-pointer hover:opacity-85"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDragging) return;
                          if (brushMode) {
                            if (e.altKey || brushTool === 'pick') {
                              if (ilceDistId) setBrushTargetDistrictId(ilceDistId);
                              setBrushTool('paint');
                              return;
                            }
                            if (brushTool === 'new_district') {
                              const newId = createBrushDistrict(ilceId);
                              if (newId) setBrushTargetDistrictId(newId);
                              setBrushTool('paint');
                              return;
                            }
                            if (brushTargetDistrictId) {
                              paintIlceToDistrict(ilceId, brushTargetDistrictId);
                            }
                            return;
                          }
                          if (multiSelectMode || e.shiftKey) {
                            toggleCustomSelectionIlce(ilceId, parentIlId);
                            return;
                          }
                          selectMapEntity({ type: 'ilce', ilceId }, view.telemetry);
                        }}
                        onMouseMove={(e) => {
                          if (isDragging) return;
                          handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                        }}
                      />
                    );
                  })}
                  {/* Crisp Region Borders Overlay */}
                  {((electionMode === 'parliamentary' && activeDistricts87Geo ? activeDistricts87Geo : activeProvincesGeo)?.features || []).map((bFeat) => (
                      <path
                        key={`dborder-${bFeat.properties.id}`}
                        d={
                          (electionMode === 'parliamentary' && activeDistricts87Geo
                            ? districtPathMap.get(bFeat.properties.id)
                            : provincePathMap.get(bFeat.properties.id)) || ''
                        }
                        fill="none"
                      stroke="#090a0f"
                      strokeWidth={0.75}
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  ))}
                </g>
              ) : electionMode === 'parliamentary' && mapLayer === '87_district' && activeDistricts87Geo ? (
                /* CASE 3 (Default): Unified 87 Electoral Regions (Dissolved from İlçeler, Zero Clutter, No Labels) */
                <g>
                  {activeDistricts87Geo.features.map((feat) => {
                    const dId = feat.properties.id;
                    const view = resolveDistrictMapData(dId);
                    if (!view) return null;

                    const isSelected =
                      activeScope.type === 'district' && activeScope.districtId === dId;
                    const distIlId = projection.districtResults[dId]?.ilId;
                    const isSplitProvince = Boolean(
                      distIlId && (projection.provinceResults[distIlId]?.districtIds.length ?? 1) > 1
                    );
                    const isMultiSelected =
                      multiDistSet.has(dId) || Boolean(distIlId && multiProvSet.has(distIlId));

                    return (
                      <path
                        key={dId}
                        d={districtPathMap.get(dId) || ''}
                        fill={view.fill}
                        fillOpacity={hasMultiSel && !isMultiSelected ? 0.25 : 1}
                        fillRule="evenodd"
                        stroke={isMultiSelected || isSelected ? '#090a0f' : view.isLocked ? '#f59e0b' : '#090a0f'}
                        strokeWidth={isMultiSelected || isSelected ? 2.2 : view.isLocked ? 1.8 : 0.65}
                        strokeLinejoin="round"
                        tabIndex={0}
                        role="button"
                        aria-label={view.telemetry.title}
                        className="cursor-pointer transition-opacity hover:opacity-85 focus:outline-none focus-visible:opacity-85"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectMapEntity(
                              { type: 'district', districtId: dId },
                              view.telemetry,
                              distIlId
                            );
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDragging) return;
                          if ((multiSelectMode || e.shiftKey) && distIlId) {
                            if (isSplitProvince) {
                              toggleCustomSelectionDistrict(dId, distIlId);
                            } else {
                              toggleCustomSelectionProvince(distIlId);
                            }
                            return;
                          }
                          selectMapEntity(
                            { type: 'district', districtId: dId },
                            view.telemetry,
                            distIlId
                          );
                        }}
                        onDoubleClick={() => {
                          if (!ilceDrilldownEnabled) return;
                          const ilId = projection.districtResults[dId]?.ilId;
                          if (ilId) setZoomedProvinceId(ilId);
                        }}
                        onMouseMove={(e) => {
                          if (isDragging) return;
                          handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                        }}
                      />
                    );
                  })}

                  {showSeatCircles && districtSeatLayout && (
                    <MapSeatCirclesLayer
                      layout={districtSeatLayout}
                      lang={lang}
                      activeScope={activeScope}
                      hoveredId={hovered?.id}
                      isDragging={isDragging}
                      ilceDrilldownEnabled={ilceDrilldownEnabled}
                      resolveDistrictMapData={resolveDistrictMapData}
                      selectMapEntity={selectMapEntity}
                      setZoomedProvinceId={setZoomedProvinceId}
                      handleHoverEnterOrMove={handleHoverEnterOrMove}
                    />
                  )}
                </g>
              ) : activeProvincesGeo ? (
                /* CASE 4: Provinces Vector Map (No Text Labels) */
                <g>
                  {activeProvincesGeo.features.map((feat) => {
                    const ilId = feat.properties.id;
                    const view = resolveProvinceMapData(ilId);
                    if (!view) return null;

                    const isSelected =
                      activeScope.type === 'province' && activeScope.ilId === ilId;
                    const isMultiSelected = multiProvSet.has(ilId);
                    const isPartialMultiSelected = !isMultiSelected && multiPartialProvSet.has(ilId);

                    return (
                      <path
                        key={ilId}
                        d={provincePathMap.get(ilId) || ''}
                        fill={view.fill}
                        fillOpacity={
                          hasMultiSel
                            ? isMultiSelected
                              ? 1
                              : isPartialMultiSelected
                              ? 0.65
                              : 0.25
                            : 1
                        }
                        fillRule="evenodd"
                        stroke={
                          isMultiSelected || isPartialMultiSelected || isSelected
                            ? '#090a0f'
                            : view.isLocked
                            ? '#f59e0b'
                            : '#090a0f'
                        }
                        strokeDasharray={isPartialMultiSelected ? '4 2' : undefined}
                        strokeWidth={isMultiSelected || isPartialMultiSelected || isSelected ? 2.2 : view.isLocked ? 1.8 : 0.65}
                        strokeLinejoin="round"
                        tabIndex={0}
                        role="button"
                        aria-label={view.telemetry.title}
                        className="cursor-pointer transition-opacity hover:opacity-85 focus:outline-none focus-visible:opacity-85"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectMapEntity({ type: 'province', ilId }, view.telemetry, ilId);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDragging) return;
                          if (multiSelectMode || e.shiftKey) {
                            toggleCustomSelectionProvince(ilId);
                            return;
                          }
                          selectMapEntity({ type: 'province', ilId }, view.telemetry, ilId);
                        }}
                        onDoubleClick={() => {
                          if (ilceDrilldownEnabled) setZoomedProvinceId(ilId);
                        }}
                        onMouseMove={(e) => {
                          if (isDragging) return;
                          handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                        }}
                      />
                    );
                  })}

                  {electionMode === 'parliamentary' && showSeatCircles && provinceSeatLayout && (
                    <g className="pointer-events-none">
                      {provinceSeatLayout.clusters.map((cluster) => (
                        <g key={`seats-${cluster.id}`}>
                          {cluster.leaderLine && (
                            <line
                              x1={cluster.leaderLine.x1}
                              y1={cluster.leaderLine.y1}
                              x2={cluster.leaderLine.x2}
                              y2={cluster.leaderLine.y2}
                              stroke="#090a0f"
                              strokeWidth={0.75}
                              strokeOpacity={0.55}
                            />
                          )}
                          {cluster.dots.map((dot, idx) => (
                            <circle
                              key={`${cluster.id}-s-${idx}`}
                              cx={dot.x}
                              cy={dot.y}
                              r={dot.r}
                              fill={dot.color}
                              stroke="#090a0f"
                              strokeWidth={0.65}
                            />
                          ))}
                        </g>
                      ))}
                    </g>
                  )}
                </g>
              ) : null}
            </g>
          </svg>
  );
};
