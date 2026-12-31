import React from 'react';
import type { GeoPermissibleObjects } from 'd3-geo';
import { GeoCollection } from '../../data/geoCache';
import { ActiveEditorScope } from '../../store/useElectionStore';
import { Language } from '../../types/election';
import { HoverTelemetryData } from '../MapHoverCard';

interface AbroadCountryView {
  fill: string;
  isLocked: boolean;
  telemetry: HoverTelemetryData;
}

interface AbroadWorldMapSvgProps {
  worldGeo: GeoCollection;
  worldPathGenerator: (feat: GeoPermissibleObjects) => string | null;
  resolveAbroadCountryMapData: (id: string) => AbroadCountryView | null;
  activeScope: ActiveEditorScope;
  isDragging: boolean;
  lang: Language;
  selectMapEntity: (scope: ActiveEditorScope, telemetry: HoverTelemetryData) => void;
  handleHoverEnterOrMove: (telemetry: HoverTelemetryData, clientX: number, clientY: number) => void;
}

export const AbroadWorldMapSvg: React.FC<AbroadWorldMapSvgProps> = ({
  worldGeo,
  worldPathGenerator,
  resolveAbroadCountryMapData,
  activeScope,
  isDragging,
  lang,
  selectMapEntity,
  handleHoverEnterOrMove,
}) => (
  <g>
    {worldGeo.features.map((feat, idx) => {
      const id = feat.properties.id;
      const pathD = worldPathGenerator(feat) || '';
      if (!pathD) return null;

      if (feat.properties.isTurkey) {
        return (
          <path
            key={`world-tr-${idx}`}
            d={pathD}
            fill="#cbd5e1"
            fillRule="evenodd"
            stroke="#090a0f"
            strokeWidth={0.9}
            className="pointer-events-none"
          />
        );
      }

      if (!feat.properties.isBallotCountry) {
        return (
          <path
            key={`world-bg-${id}-${idx}`}
            d={pathD}
            fill="#f1f5f9"
            fillRule="evenodd"
            stroke="#cbd5e1"
            strokeWidth={0.4}
            className="pointer-events-none"
          />
        );
      }

      const view = resolveAbroadCountryMapData(id);
      if (!view) return null;
      const isSelected = activeScope.type === 'abroadCountry' && activeScope.countryId === id;

      return (
        <path
          key={`world-${id}-${idx}`}
          d={pathD}
          fill={view.fill}
          fillRule="evenodd"
          stroke={isSelected ? '#090a0f' : view.isLocked ? '#f59e0b' : '#090a0f'}
          strokeWidth={isSelected ? 2.0 : view.isLocked ? 1.5 : 0.6}
          className="cursor-pointer transition-opacity hover:opacity-85"
          onClick={(e) => {
            e.stopPropagation();
            if (isDragging) return;
            selectMapEntity({ type: 'abroadCountry', countryId: id }, view.telemetry);
          }}
          onMouseMove={(e) => {
            if (isDragging) return;
            handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
          }}
        />
      );
    })}

    {/* Dedicated Corner Insets: KKTC & 46 Gümrük Kapıları */}
    {(
      [
        { id: 'KKTC', y: 348, title: 'KKTC', subTr: '81 bin oy', subEn: '81k votes' },
        {
          id: 'CUSTOMS',
          y: 404,
          title: lang === 'tr' ? 'Gümrük Kapıları' : 'Customs Gates',
          subTr: '46 kapı · 145 bin oy',
          subEn: '46 ports · 145k votes',
        },
      ] as const
    ).map((inset) => {
      const view = resolveAbroadCountryMapData(inset.id);
      if (!view) return null;
      const isSelected = activeScope.type === 'abroadCountry' && activeScope.countryId === inset.id;
      return (
        <g
          key={`inset-${inset.id}`}
          className="cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            if (isDragging) return;
            selectMapEntity({ type: 'abroadCountry', countryId: inset.id }, view.telemetry);
          }}
          onMouseMove={(e) => {
            if (isDragging) return;
            handleHoverEnterOrMove(view.telemetry, e.clientX, e.clientY);
          }}
        >
          <rect
            x={16}
            y={inset.y}
            width={168}
            height={46}
            fill="#ffffff"
            stroke={isSelected ? '#090a0f' : view.isLocked ? '#f59e0b' : '#090a0f'}
            strokeWidth={isSelected ? 2.2 : 1.3}
          />
          <rect
            x={22}
            y={inset.y + 7}
            width={14}
            height={32}
            fill={view.fill}
            stroke="#090a0f"
            strokeWidth={0.8}
          />
          <text x={44} y={inset.y + 21} fontSize={11.5} fontWeight={700} fill="#090a0f">
            {inset.title}
          </text>
          <text x={44} y={inset.y + 36} fontSize={9.5} fill="#475569">
            {lang === 'tr' ? inset.subTr : inset.subEn}
          </text>
        </g>
      );
    })}
  </g>
);
