import { describe, expect, it } from 'vitest';
import { tacticalDistanceInCells } from './tacticalDistance';

describe('tactical distance', () => {
  it('returns a grid-relative horizontal distance independently of pixels', () => {
    expect(
      tacticalDistanceInCells(
        { normalizedX: 10, normalizedY: 10 },
        { normalizedX: 20, normalizedY: 10 },
        10
      )
    ).toBeCloseTo(1, 5);
  });

  it('computes diagonal Euclidean distance accurately in cells', () => {
    // columns = 16 -> cellsWide = 16, cellsHigh = 9
    // dx = 3 cells (3/16 * 100 = 18.75%), dy = 4 cells (4/9 * 100 = 44.4444%) -> hypot = 5
    expect(
      tacticalDistanceInCells(
        { normalizedX: 0, normalizedY: 0 },
        { normalizedX: 18.75, normalizedY: (4 / 9) * 100 },
        16
      )
    ).toBeCloseTo(5, 5);
  });

  it('returns 0 when coordinates are identical', () => {
    expect(
      tacticalDistanceInCells(
        { normalizedX: 50, normalizedY: 50 },
        { normalizedX: 50, normalizedY: 50 },
        12
      )
    ).toBe(0);
  });
});
