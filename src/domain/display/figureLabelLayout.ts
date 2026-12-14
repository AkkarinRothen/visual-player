export interface LabelBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

const GAP = 2;

/**
 * Finds a top position for each figure name so that none covers another.
 * Names keep their place under the figure when they fit; the rest move up, in order.
 * A name with no free place inside the stage keeps its original position.
 */
export function layoutFigureLabels(boxes: LabelBox[]): Map<string, number> {
  const placed: LabelBox[] = [];
  const tops = new Map<string, number>();

  for (const box of boxes) {
    const neighbours = placed
      .filter((other) => box.left < other.left + other.width + GAP && other.left < box.left + box.width + GAP)
      .sort((a, b) => b.top - a.top);

    let top = box.top;
    for (const other of neighbours) {
      if (top < other.top + other.height + GAP && other.top < top + box.height + GAP) {
        top = other.top - box.height - GAP;
      }
    }
    if (top < 0) top = box.top;

    placed.push({ ...box, top });
    tops.set(box.id, top);
  }
  return tops;
}
