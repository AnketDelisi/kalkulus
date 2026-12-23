import React from 'react';
import { ActiveEditorScope } from '../../store/useElectionStore';
import { Language } from '../../types/election';
import { MapSeatLayoutResult } from '../../utils/seatCirclesGeometry';
import { HoverTelemetryData } from '../MapHoverCard';

interface DistrictMapView {
  fill: string;
  isLocked: boolean;
  telemetry: HoverTelemetryData;
}

interface MapSeatCirclesLayerProps {
  layout: MapSeatLayoutResult;
  lang: Language;
  activeScope: ActiveEditorScope;
  hoveredId?: string;
  isDragging: boolean;
  ilceDrilldownEnabled: boolean;
  resolveDistrictMapData: (districtId: string) => DistrictMapView | null;
  selectMapEntity: (
    scope: ActiveEditorScope,
    telemetry: HoverTelemetryData,
    zoomProvinceId?: string
  ) => void;
  setZoomedProvinceId: (ilId: string | null) => void;
  handleHoverEnterOrMove: (telemetry: HoverTelemetryData, clientX: number, clientY: number) => void;
}

export const MapSeatCirclesLayer: React.FC<MapSeatCirclesLayerProps> = ({
  layout,
  lang,
  activeScope,
  hoveredId,
  isDragging,
  ilceDrilldownEnabled,
  resolveDistrictMapData,
  selectMapEntity,
  setZoomedProvinceId,
  handleHoverEnterOrMove,
}) => (
  <g>
    <g className="pointer-events-none">
      {layout.clusters.map((cluster) => (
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

    {layout.istanbulPanel && (() => {
      const p = layout.istanbulPanel!;
      return (
        <g>
          <line
            x1={p.stem.x1}
            y1={p.stem.y1}
            x2={p.stem.x2}
            y2={p.stem.y2}
            stroke="#090A0F"
            strokeWidth={0.9}
            strokeOpacity={0.65}
            className="pointer-events-none"
          />
          <rect
            x={p.x + 2}
            y={p.y + 2}
            width={p.w}
            height={p.h}
            fill="#090A0F"
            fillOpacity={0.08}
            className="pointer-events-none"
          />
          <rect
            x={p.x}
            y={p.y}
            width={p.w}
            height={p.h}
            fill="#FFFFFF"
            stroke="#090A0F"
            strokeWidth={1.3}
          />
          <rect
            x={p.x}
            y={p.y}
            width={p.w}
            height={p.headerH}
            fill="#090A0F"
            className="pointer-events-none"
          />
          <text
            x={p.x + 4.5}
            y={p.y + p.headerH - 3.2}
            fontSize={6.8}
            fontWeight={700}
            letterSpacing={0.35}
            fill="#FFFFFF"
            className="pointer-events-none"
          >
            {lang === 'tr'
              ? `İSTANBUL · ${p.districtCount} BÖLGE (${p.totalMps} MV)`
              : `ISTANBUL · ${p.districtCount} DIST. (${p.totalMps} MPs)`}
          </text>
          {p.cells.map((cell) => {
            const view = resolveDistrictMapData(cell.id);
            const isSelected = activeScope.type === 'district' && activeScope.districtId === cell.id;
            const isHovered = hoveredId === cell.id;
            return (
              <g
                key={`ist-cell-${cell.id}`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isDragging || !view) return;
                  selectMapEntity({ type: 'district', districtId: cell.id }, view.telemetry, '34');
                }}
                onDoubleClick={() => {
                  if (ilceDrilldownEnabled) setZoomedProvinceId('34');
                }}
                onMouseMove={(e) => {
                  if (isDragging || !view) return;
                  handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
                }}
              >
                <rect
                  x={cell.x}
                  y={cell.y}
                  width={cell.w}
                  height={cell.h}
                  fill={isSelected ? '#E2E8F0' : isHovered ? '#F1F5F9' : '#FFFFFF'}
                  stroke={isSelected ? '#090A0F' : view?.isLocked ? '#f59e0b' : '#E2E8F0'}
                  strokeWidth={isSelected ? 1.1 : 0.6}
                />
                <text
                  x={cell.x + 2.5}
                  y={cell.y + cell.h * 0.5 + 2.4}
                  fontSize={6.5}
                  fontWeight={700}
                  fill="#090A0F"
                  className="pointer-events-none"
                >
                  {cell.shortLabel}
                </text>
                {cell.dots.map((dot, dIdx) => (
                  <circle
                    key={`ist-dot-${cell.id}-${dIdx}`}
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.r}
                    fill={dot.color}
                    stroke="#090A0F"
                    strokeWidth={0.45}
                    className="pointer-events-none"
                  />
                ))}
              </g>
            );
          })}
        </g>
      );
    })()}
  </g>
);
