export interface LabelBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LabelPlace {
  left: number;
  top: number;
}

const GAP = 2;
/** A name reads better one row away from its figure than beside it, so moving sideways costs more. */
const SIDEWAYS_COST = 3;

const collides = (a: LabelBox, b: LabelBox) =>
  a.left < b.left + b.width + GAP &&
  b.left < a.left + a.width + GAP &&
  a.top < b.top + b.height + GAP &&
  b.top < a.top + a.height + GAP;

/**
 * Finds a place for each figure name so that none covers another.
 * Names keep their place under the figure when it is free. The rest take, in order, the
 * closest free place inside the stage: first above, then below, and sideways as a last resort.
 * A name keeps its original place only when the stage has no room left for it.
 */
export function layoutFigureLabels(
  boxes: LabelBox[],
  stage: { width: number; height: number },
): Map<string, LabelPlace> {
  const placed: LabelBox[] = [];
  const places = new Map<string, LabelPlace>();

  for (const box of boxes) {
    let best = box;
    if (placed.some((other) => collides(box, other))) {
      const tops = [box.top, ...placed.flatMap((o) => [o.top - box.height - GAP, o.top + o.height + GAP])];
      const lefts = [box.left, ...placed.flatMap((o) => [o.left - box.width - GAP, o.left + o.width + GAP])];
      let bestCost = Infinity;
      for (const left of lefts) {
        // Keeping its own column is always allowed, even for a figure that sticks out of the stage
        if (left !== box.left && (left < 0 || left + box.width > stage.width)) continue;
        for (const top of tops) {
          if (top < 0 || top + box.height > stage.height) continue;
          const below = top > box.top ? 0.5 : 0;
          const cost = Math.abs(top - box.top) + Math.abs(left - box.left) * SIDEWAYS_COST + below;
          if (cost >= bestCost) continue;
          const candidate = { ...box, left, top };
          if (placed.some((other) => collides(candidate, other))) continue;
          best = candidate;
          bestCost = cost;
        }
      }
    }
    placed.push(best);
    places.set(box.id, { left: best.left, top: best.top });
  }
  return places;
}
