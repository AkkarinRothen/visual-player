export interface PropZoneDefinition {
  id:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'middle-left'
    | 'center'
    | 'middle-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';
  label: string;
  shortLabel: string;
  x: number; // 0..100 normalizedX
  y: number; // 0..100 normalizedY (0 = bottom, 100 = top)
}

export interface PropLayoutPreset {
  id: 'card-left' | 'card-right' | 'corner-mini' | 'center-hero';
  label: string;
  title: string;
  x: number;
  y: number;
  scale: number;
}

/**
 * 9 preset placement zones in visual 3x3 grid order (top row -> bottom row).
 * Coordinates use safe visual margins so images stay comfortably inside the 16:9 stage.
 */
export const PROP_ZONES: PropZoneDefinition[] = [
  { id: 'top-left', label: 'Superior izquierda', shortLabel: 'Sup. Izq', x: 18, y: 80 },
  { id: 'top-center', label: 'Superior centro', shortLabel: 'Arriba', x: 50, y: 80 },
  { id: 'top-right', label: 'Superior derecha', shortLabel: 'Sup. Der', x: 82, y: 80 },
  { id: 'middle-left', label: 'Izquierda', shortLabel: 'Izq.', x: 18, y: 50 },
  { id: 'center', label: 'Centro', shortLabel: 'Centro', x: 50, y: 50 },
  { id: 'middle-right', label: 'Derecha', shortLabel: 'Der.', x: 82, y: 50 },
  { id: 'bottom-left', label: 'Inferior izquierda', shortLabel: 'Inf. Izq', x: 18, y: 20 },
  { id: 'bottom-center', label: 'Inferior centro', shortLabel: 'Abajo', x: 50, y: 20 },
  { id: 'bottom-right', label: 'Inferior derecha', shortLabel: 'Inf. Der', x: 82, y: 20 },
];

export const PROP_LAYOUT_PRESETS: PropLayoutPreset[] = [
  {
    id: 'card-left',
    label: 'Tarjeta Izq.',
    title: 'Colocar a la izquierda sin tapar el centro del mapa',
    x: 20,
    y: 50,
    scale: 1.0,
  },
  {
    id: 'card-right',
    label: 'Tarjeta Der.',
    title: 'Colocar a la derecha sin tapar el centro del mapa',
    x: 80,
    y: 50,
    scale: 1.0,
  },
  {
    id: 'corner-mini',
    label: 'Esquina Mini',
    title: 'Colocar pequeña en esquina superior derecha (mini-mapa o escudo)',
    x: 82,
    y: 80,
    scale: 0.55,
  },
  {
    id: 'center-hero',
    label: 'Destacado',
    title: 'Mostrar grande en el centro para que todo el grupo la vea',
    x: 50,
    y: 50,
    scale: 1.45,
  },
];

export function findMatchingPropZone(
  x: number,
  y: number,
  tolerance = 3.5
): PropZoneDefinition | null {
  let best: PropZoneDefinition | null = null;
  let bestDist = Infinity;

  for (const zone of PROP_ZONES) {
    const dist = Math.hypot(x - zone.x, y - zone.y);
    if (dist <= tolerance && dist < bestDist) {
      best = zone;
      bestDist = dist;
    }
  }

  return best;
}

export function snapPropToZoneHint(
  x: number,
  y: number,
  threshold = 3.5
): { x: number; y: number; zone: PropZoneDefinition | null } {
  const match = findMatchingPropZone(x, y, threshold);
  if (match) {
    return { x: match.x, y: match.y, zone: match };
  }
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    zone: null,
  };
}
