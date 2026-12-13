import type { CharacterOnScreen } from '../../types';

/**
 * The Mesa places figures with normalizedX (0-100 from the left) and normalizedY (0-100 up from the
 * ground line). The touch canvas used to store 0-1 fractions measured from the top instead, so its
 * figures ended up in the bottom-left corner of the Mesa.
 */

const MAX_BACKGROUND_OFFSET = 25;
const roundPercent = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/**
 * Every other tool works in whole percentages, so both coordinates falling strictly between 0 and 1
 * (a corner less than 1% wide) can only come from that old canvas scale.
 */
export function usesLegacyCanvasScale(character: Pick<CharacterOnScreen, 'normalizedX' | 'normalizedY'>): boolean {
  const { normalizedX: x, normalizedY: y } = character;
  return x !== undefined && y !== undefined && x > 0 && x < 1 && y > 0 && y < 1;
}

export function normalizeCharacterStagePosition(character: CharacterOnScreen): CharacterOnScreen {
  if (!usesLegacyCanvasScale(character)) return character;
  return {
    ...character,
    normalizedX: roundPercent(character.normalizedX! * 100),
    normalizedY: roundPercent((1 - character.normalizedY!) * 100),
  };
}

export const clampStageX = (x: number) => roundPercent(clamp(x, 1, 99));
export const clampStageY = (y: number) => roundPercent(clamp(y, 0, 95));

export interface BackgroundOffset {
  /** Percentage of the stage width, positive to the right. */
  x: number;
  /** Percentage of the stage height, positive downwards. */
  y: number;
}

export const clampBackgroundOffset = (offset: BackgroundOffset): BackgroundOffset => ({
  x: roundPercent(clamp(offset.x, -MAX_BACKGROUND_OFFSET, MAX_BACKGROUND_OFFSET)),
  y: roundPercent(clamp(offset.y, -MAX_BACKGROUND_OFFSET, MAX_BACKGROUND_OFFSET)),
});

export const hasBackgroundOffset = (offset?: BackgroundOffset | null): offset is BackgroundOffset =>
  Boolean(offset && (offset.x !== 0 || offset.y !== 0));

/** Moves the background, enlarging it just enough that a filled stage never shows an empty edge. */
export function backgroundOffsetTransform(
  offset?: BackgroundOffset | null,
  fitMode: 'cover' | 'contain' = 'cover'
): string | undefined {
  if (!hasBackgroundOffset(offset)) return undefined;
  const move = `translate(${offset.x}%, ${offset.y}%)`;
  if (fitMode === 'contain') return move;
  const scale = roundPercent(1 + (2 * Math.max(Math.abs(offset.x), Math.abs(offset.y))) / 100);
  return `${move} scale(${scale})`;
}

/** An adjustment belongs to one image: replacing the background in place drops it. */
export function dropStaleBackgroundOffset<T extends { backgroundUrl: string; backgroundOffset?: BackgroundOffset }>(
  previous: T,
  next: T
): T {
  return next.backgroundOffset
    && next.backgroundOffset === previous.backgroundOffset
    && next.backgroundUrl !== previous.backgroundUrl
    ? { ...next, backgroundOffset: undefined }
    : next;
}
