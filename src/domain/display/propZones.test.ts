import { describe, it, expect } from 'vitest';
import {
  PROP_ZONES,
  PROP_LAYOUT_PRESETS,
  findMatchingPropZone,
  snapPropToZoneHint,
} from './propZones';

describe('propZones', () => {
  it('defines 9 distinct zones in 3x3 order and 4 layout presets', () => {
    expect(PROP_ZONES).toHaveLength(9);
    expect(PROP_LAYOUT_PRESETS).toHaveLength(4);
    expect(PROP_ZONES[4].id).toBe('center');
    expect(PROP_ZONES[4]).toMatchObject({ x: 50, y: 50 });
  });

  it('snaps softly when dragging near a preset zone and stays free elsewhere', () => {
    const snapped = snapPropToZoneHint(51.8, 48.9);
    expect(snapped.x).toBe(50);
    expect(snapped.y).toBe(50);
    expect(snapped.zone?.id).toBe('center');

    const free = snapPropToZoneHint(37.4, 61.2);
    expect(free.x).toBe(37.4);
    expect(free.y).toBe(61.2);
    expect(free.zone).toBeNull();
  });

  it('finds matching zone within tolerance', () => {
    expect(findMatchingPropZone(18, 80)?.id).toBe('top-left');
    expect(findMatchingPropZone(82, 20)?.id).toBe('bottom-right');
    expect(findMatchingPropZone(33, 33)).toBeNull();
  });
});
