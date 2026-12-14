import { describe, expect, it } from 'vitest';
import { layoutFigureLabels, type LabelBox } from './figureLabelLayout';

const STAGE = { width: 600, height: 300 };
const box = (id: string, left: number, top = 200, width = 100, height = 20): LabelBox => ({ id, left, top, width, height });

function expectNoOverlap(boxes: LabelBox[], stage = STAGE) {
  const places = layoutFigureLabels(boxes, stage);
  const placed = boxes.map((b) => ({ ...b, ...places.get(b.id)! }));
  for (const a of placed) {
    expect(a.top, a.id).toBeGreaterThanOrEqual(0);
    expect(a.top + a.height, a.id).toBeLessThanOrEqual(stage.height);
    for (const b of placed) {
      if (a.id >= b.id) continue;
      const apart =
        a.left + a.width <= b.left || b.left + b.width <= a.left || a.top + a.height <= b.top || b.top + b.height <= a.top;
      expect(apart, `${a.id} / ${b.id}`).toBe(true);
    }
  }
}

describe('layoutFigureLabels', () => {
  it('leaves names alone when they do not touch', () => {
    const places = layoutFigureLabels([box('a', 0), box('b', 150)], STAGE);
    expect([...places.values()]).toEqual([{ left: 0, top: 200 }, { left: 150, top: 200 }]);
  });

  it('moves the second name above the first', () => {
    const places = layoutFigureLabels([box('a', 0), box('b', 50)], STAGE);
    expect(places.get('a')).toEqual({ left: 0, top: 200 });
    expect(places.get('b')).toEqual({ left: 50, top: 178 });
  });

  it('separates crowded figures, figures at different heights and identical positions', () => {
    expectNoOverlap([box('a', 0), box('b', 40), box('c', 80), box('d', 120)]);
    expectNoOverlap([box('a', 0, 200), box('b', 30, 170), box('c', 60, 185), box('d', 10, 192)]);
    expectNoOverlap([box('a', 0), box('b', 0), box('c', 0)]);
  });

  it('reuses the lower row when a later name fits there', () => {
    const places = layoutFigureLabels([box('a', 0), box('b', 60), box('c', 120)], STAGE);
    expect(places.get('c')).toEqual({ left: 120, top: 200 });
  });

  it('moves down when there is no room above', () => {
    const places = layoutFigureLabels([box('a', 0, 5), box('b', 10, 5)], STAGE);
    expect(places.get('b')).toEqual({ left: 10, top: 27 });
  });

  it('moves sideways when its column is full', () => {
    const low = { width: 600, height: 50 };
    expectNoOverlap([box('a', 200, 25), box('b', 200, 25), box('c', 200, 25), box('d', 200, 25)], low);
  });

  it('fits a large group into the stage of a small phone', () => {
    const phone = { width: 328, height: 184 };
    expectNoOverlap(Array.from({ length: 12 }, (_, i) => box(`n${i + 10}`, 120 + (i % 3) * 10, 160, 90, 18)), phone);
  });

  it('keeps the original place when the stage has no room left', () => {
    const tiny = { width: 110, height: 24 };
    expect(layoutFigureLabels([box('a', 0, 2), box('b', 5, 2)], tiny).get('b')).toEqual({ left: 5, top: 2 });
  });
});
