/**
 * Computes 2D Euclidean distance in tactical grid cells, independent of screen pixels.
 */
export function tacticalDistanceInCells(
  from: { normalizedX?: number; normalizedY?: number },
  to: { normalizedX?: number; normalizedY?: number },
  columns: number,
): number {
  const cellsWide = Math.max(2, columns);
  const cellsHigh = Math.max(2, Math.round((cellsWide * 9) / 16));
  const dxCells = (((to.normalizedX ?? 50) - (from.normalizedX ?? 50)) / 100) * cellsWide;
  const dyCells = (((to.normalizedY ?? 0) - (from.normalizedY ?? 0)) / 100) * cellsHigh;
  return Math.hypot(dxCells, dyCells);
}
