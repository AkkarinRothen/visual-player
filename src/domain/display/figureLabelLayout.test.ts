import { describe, expect, it } from 'vitest';
import { layoutFigureLabels, type LabelBox } from './figureLabelLayout';

const box = (id: string, left: number, top = 200, width = 100, height = 20): LabelBox => ({ id, left, top, width, height });

function expectNoOverlap(boxes: LabelBox[]) {
  const tops = layoutFigureLabels(boxes);
  const placed = boxes.map((b) => ({ ...b, top: tops.get(b.id)! }));
  for (const a of placed) {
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
    expect([...layoutFigureLabels([box('a', 0), box('b', 150)]).values()]).toEqual([200, 200]);
  });

  it('moves the second name above the first', () => {
    const tops = layoutFigureLabels([box('a', 0), box('b', 50)]);
    expect(tops.get('a')).toBe(200);
    expect(tops.get('b')).toBe(178);
  });

  it('separates crowded figures, figures at different heights and identical positions', () => {
    expectNoOverlap([box('a', 0), box('b', 40), box('c', 80), box('d', 120)]);
    expectNoOverlap([box('a', 0, 200), box('b', 30, 170), box('c', 60, 185), box('d', 10, 192)]);
    expectNoOverlap([box('a', 0), box('b', 0), box('c', 0)]);
  });

  it('reuses the lower row when a later name fits there', () => {
    const tops = layoutFigureLabels([box('a', 0), box('b', 60), box('c', 120)]);
    expect(tops.get('c')).toBe(200);
  });

  it('keeps the original position when there is no room above', () => {
    expect(layoutFigureLabels([box('a', 0, 5), box('b', 10, 5)]).get('b')).toBe(5);
  });
});
