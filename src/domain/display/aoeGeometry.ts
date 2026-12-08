import type { AoeShape, AoeTemplate } from '../../types';

export const STAGE_VIEWBOX_WIDTH = 1600;
export const STAGE_VIEWBOX_HEIGHT = 900;
export const FEET_PER_CELL = 5;

export interface AoePresetDefinition {
  id: string;
  label: string;
  shape: AoeShape;
  radiusFeet: number;
  color: string;
  defaultAngleDeg: number;
}

export const AOE_PRESETS: AoePresetDefinition[] = [
  {
    id: 'fireball',
    label: 'Bola de Fuego',
    shape: 'sphere',
    radiusFeet: 20,
    color: '#f97316',
    defaultAngleDeg: 0,
  },
  {
    id: 'cone_of_cold',
    label: 'Cono de Frío',
    shape: 'cone',
    radiusFeet: 30,
    color: '#38bdf8',
    defaultAngleDeg: 0,
  },
  {
    id: 'web_cube',
    label: 'Telaraña',
    shape: 'cube',
    radiusFeet: 20,
    color: '#a855f7',
    defaultAngleDeg: 0,
  },
  {
    id: 'lightning_bolt',
    label: 'Relámpago',
    shape: 'line',
    radiusFeet: 60,
    color: '#facc15',
    defaultAngleDeg: 0,
  },
];

/**
 * Converts feet into 1600x900 SVG viewBox units based on the tactical grid column count (1 cell = 5 ft).
 */
export function feetToViewBoxUnits(feet: number, gridColumns: number = 12): number {
  const safeColumns = Math.max(4, gridColumns);
  const cellSize = STAGE_VIEWBOX_WIDTH / safeColumns;
  return (Math.max(5, feet) / FEET_PER_CELL) * cellSize;
}

export interface ComputedAoeGeometry {
  cx: number;
  cy: number;
  radiusUnits: number;
  pathData: string;
  labelX: number;
  labelY: number;
}

/**
 * Computes SVG path geometry in 1600x900 viewBox space for sphere, cone, cube, or line AoE templates.
 */
export function computeAoeGeometry(
  template: AoeTemplate,
  gridColumns: number = 12
): ComputedAoeGeometry {
  const cx = (Math.max(0, Math.min(100, template.originX)) / 100) * STAGE_VIEWBOX_WIDTH;
  const cy = (Math.max(0, Math.min(100, template.originY)) / 100) * STAGE_VIEWBOX_HEIGHT;
  const radiusUnits = feetToViewBoxUnits(template.radiusFeet, gridColumns);
  const rad = (template.angleDeg * Math.PI) / 180;

  if (template.shape === 'sphere') {
    const r = radiusUnits;
    const pathData = `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
    return { cx, cy, radiusUnits: r, pathData, labelX: cx, labelY: cy };
  }

  if (template.shape === 'cone') {
    // Standard 53-degree tabletop cone (width at end equals length) -> half-angle = 26.5 deg
    const halfAngle = (26.565 * Math.PI) / 180;
    const x1 = cx + radiusUnits * Math.cos(rad - halfAngle);
    const y1 = cy + radiusUnits * Math.sin(rad - halfAngle);
    const x2 = cx + radiusUnits * Math.cos(rad + halfAngle);
    const y2 = cy + radiusUnits * Math.sin(rad + halfAngle);
    const pathData = `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radiusUnits.toFixed(1)} ${radiusUnits.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
    const labelX = cx + radiusUnits * 0.58 * Math.cos(rad);
    const labelY = cy + radiusUnits * 0.58 * Math.sin(rad);
    return { cx, cy, radiusUnits, pathData, labelX, labelY };
  }

  if (template.shape === 'line') {
    const halfWidth = feetToViewBoxUnits(FEET_PER_CELL, gridColumns) / 2;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const px = -sin * halfWidth;
    const py = cos * halfWidth;

    const p1x = cx + px;
    const p1y = cy + py;
    const p2x = cx + cos * radiusUnits + px;
    const p2y = cy + sin * radiusUnits + py;
    const p3x = cx + cos * radiusUnits - px;
    const p3y = cy + sin * radiusUnits - py;
    const p4x = cx - px;
    const p4y = cy - py;

    const pathData = `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} L ${p3x.toFixed(1)} ${p3y.toFixed(1)} L ${p4x.toFixed(1)} ${p4y.toFixed(1)} Z`;
    const labelX = cx + (radiusUnits / 2) * cos;
    const labelY = cy + (radiusUnits / 2) * sin;
    return { cx, cy, radiusUnits, pathData, labelX, labelY };
  }

  // Cube: side length = radiusFeet, centered at (cx, cy), rotated by angleDeg
  const halfSide = radiusUnits / 2;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const corners = [
    [-halfSide, -halfSide],
    [halfSide, -halfSide],
    [halfSide, halfSide],
    [-halfSide, halfSide],
  ].map(([dx, dy]) => [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]);

  const pathData = `M ${corners[0][0].toFixed(1)} ${corners[0][1].toFixed(1)} L ${corners[1][0].toFixed(1)} ${corners[1][1].toFixed(1)} L ${corners[2][0].toFixed(1)} ${corners[2][1].toFixed(1)} L ${corners[3][0].toFixed(1)} ${corners[3][1].toFixed(1)} Z`;
  return { cx, cy, radiusUnits, pathData, labelX: cx, labelY: cy };
}

export function createAoeFromPreset(
  preset: AoePresetDefinition,
  originX: number = 50,
  originY: number = 50
): AoeTemplate {
  return {
    id: `aoe-${preset.id}-${Date.now()}`,
    shape: preset.shape,
    label: `${preset.label} (${preset.radiusFeet} ft)`,
    originX,
    originY,
    radiusFeet: preset.radiusFeet,
    angleDeg: preset.defaultAngleDeg,
    color: preset.color,
    opacity: 0.34,
  };
}
