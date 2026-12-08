import React from 'react';
import type { AoeTemplate, TacticalGridConfig } from '../../types';
import {
  STAGE_VIEWBOX_WIDTH,
  STAGE_VIEWBOX_HEIGHT,
  computeAoeGeometry,
} from '../../domain/display/aoeGeometry';

interface AoeTemplatesLayerProps {
  templates: AoeTemplate[];
  tacticalGrid?: TacticalGridConfig;
}

export const AoeTemplatesLayer: React.FC<AoeTemplatesLayerProps> = ({
  templates,
  tacticalGrid,
}) => {
  if (!templates || templates.length === 0) {
    return null;
  }

  const columns = tacticalGrid?.columns ?? 12;

  return (
    <svg
      className="aoe-templates-layer"
      viewBox={`0 0 ${STAGE_VIEWBOX_WIDTH} ${STAGE_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="none"
      aria-label="Plantillas de área de efecto"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 14,
      }}
    >
      {templates.map((tpl) => {
        const geo = computeAoeGeometry(tpl, columns);
        const fillOpacity = tpl.opacity ?? 0.34;
        const label = tpl.label || `${tpl.radiusFeet} ft`;

        return (
          <g key={tpl.id} data-testid={`aoe-template-${tpl.id}`}>
            <path
              d={geo.pathData}
              fill={tpl.color}
              fillOpacity={fillOpacity}
              stroke={tpl.color}
              strokeWidth={4}
              strokeDasharray="14 8"
              strokeLinejoin="round"
            />
            <circle
              cx={geo.cx}
              cy={geo.cy}
              r={7}
              fill="#ffffff"
              stroke={tpl.color}
              strokeWidth={3}
            />
            <g transform={`translate(${geo.labelX.toFixed(1)}, ${geo.labelY.toFixed(1)})`}>
              <rect
                x={-88}
                y={-18}
                width={176}
                height={34}
                rx={17}
                fill="rgba(2, 6, 23, 0.82)"
                stroke={tpl.color}
                strokeWidth={2}
              />
              <text
                x={0}
                y={5}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize={17}
                fontWeight={700}
                fontFamily="Outfit, system-ui, sans-serif"
              >
                {label}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};
