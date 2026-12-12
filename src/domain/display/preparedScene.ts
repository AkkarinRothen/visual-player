import type { Character, DisplayState, PreparedSceneState, Scene } from '../../types';
import { applySceneConditionsToDisplay, mergeDisplayIntoScene } from './sceneStateSnapshot';

/**
 * Playing a scene saves how it was left, so returning to it continues the game.
 * The first time that replaces something prepared, the replaced values are kept in
 * `scene.preparedState` and can be brought back.
 */

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Structural equality where a missing key equals `undefined`. Same references return at once. */
export function isSameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isPlainObject(a) || !isPlainObject(b) || Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => isSameValue(a[key], b[key]));
}

/**
 * What the Master composes on stage. Left out on purpose: reveals (they have their own
 * "Restablecer"), explored fog, whether the music plays, and anything momentary.
 */
function comparableStage(display: DisplayState) {
  return {
    activeVariantId: display.activeVariantId,
    backgroundUrl: display.backgroundUrl,
    backgroundOffset: display.backgroundOffset,
    fitMode: display.fitMode ?? 'cover',
    camera: display.camera ?? { focalPoint: display.focalPoint, zoom: display.zoom },
    weather: display.weather,
    weatherIntensity: display.weatherIntensity,
    lighting: display.lighting,
    locationBanner: display.locationBanner,
    ambientAudioUrl: display.ambientAudioUrl || '',
    ambientVolume: display.ambientVolume,
    tacticalGrid: display.tacticalGrid,
    groundLineY: display.groundLineY ?? 0,
    sceneTransitionStyle: display.sceneTransitionStyle ?? 'fade',
    props: (display.props || []).map((prop) => ({ ...prop, visible: undefined })),
    characters: display.characters.map((character) => ({
      ...character,
      id: undefined, // suggested characters get a new id on every entry
      isHidden: undefined,
      isSpeaking: undefined,
    })),
    lights: display.lights || [],
    emitters: display.emitters || [],
    occlusionRegions: display.occlusionRegions || [],
    waypoints: display.waypoints || [],
  };
}

export const isSameStage = (a: DisplayState, b: DisplayState): boolean =>
  a === b || isSameValue(comparableStage(a), comparableStage(b));

/** The stage as this scene opens it, to compare when there is no record of how it was entered. */
export const getPreparedStage = (scene: Scene, display: DisplayState, characters: Character[]): DisplayState =>
  applySceneConditionsToDisplay(display, scene, characters);

export interface RememberedScene {
  scene: Scene;
  /** True only the first time the game replaces what was prepared. */
  startedToDiffer: boolean;
}

/** Saves how the scene is being left without losing how it was prepared. */
export function rememberPlayedScene(
  scene: Scene,
  display: DisplayState,
  enteredStage: DisplayState | null,
  characters: Character[]
): RememberedScene {
  const played = mergeDisplayIntoScene(scene, display);
  const entered = enteredStage?.currentSceneId === scene.id ? enteredStage : getPreparedStage(scene, display, characters);

  if (isSameStage(entered, display)) {
    // Nothing was composed: suggestions stay suggestions, and music that came from the
    // previous scene is not adopted by this one.
    const keepsSuggestions = !played.activeVariantId && scene.activeCharacters === undefined
      && Boolean(scene.suggestedNpcIds?.length)
      && isSameValue(entered.characters.map((item) => item.isHidden), display.characters.map((item) => item.isHidden));
    return {
      startedToDiffer: false,
      scene: {
        ...played,
        ...(keepsSuggestions ? { activeCharacters: undefined } : {}),
        ...(scene.ambientAudioUrl ? {} : { ambientAudioUrl: scene.ambientAudioUrl, ambientPlaying: scene.ambientPlaying }),
      },
    };
  }

  const values: Record<string, unknown> = { ...scene.preparedState?.values };
  const unset = [...(scene.preparedState?.unset || [])];
  (Object.keys(played) as (keyof Scene)[]).forEach((key) => {
    if (key === 'preparedState' || key in values || unset.includes(key) || isSameValue(scene[key], played[key])) return;
    if (scene[key] === undefined) unset.push(key);
    else values[key] = scene[key];
  });
  return {
    startedToDiffer: !scene.preparedState,
    scene: { ...played, preparedState: { values: values as PreparedSceneState['values'], unset } },
  };
}

/** The scene as it was prepared, before the game changed it. */
export function restorePreparedScene(scene: Scene): Scene {
  const { preparedState, ...played } = scene;
  if (!preparedState) return scene;
  const restored: Scene = { ...played, ...preparedState.values };
  preparedState.unset.forEach((key) => { delete (restored as unknown as Record<string, unknown>)[key]; });
  return restored;
}

/** Deliberately saving some fields makes them part of the preparation. */
export function commitSceneFields(scene: Scene, fields: Partial<Scene>): Scene {
  const next: Scene = { ...scene, ...fields };
  if (!scene.preparedState) return next;
  const values = { ...scene.preparedState.values };
  Object.keys(fields).forEach((key) => { delete (values as Record<string, unknown>)[key]; });
  const unset = scene.preparedState.unset.filter((key) => !(key in fields));
  return {
    ...next,
    preparedState: Object.keys(values).length || unset.length ? { values, unset } : undefined,
  };
}

/** Deliberately saving the whole scene makes it the new preparation. */
export const commitWholeScene = (scene: Scene): Scene => ({ ...scene, preparedState: undefined });

/** Puts a deleted scene back where it was, keeping any later change to the others. */
export const reinsertScene = (scenes: Scene[], scene: Scene, index: number): Scene[] =>
  scenes.some((item) => item.id === scene.id)
    ? scenes
    : [...scenes.slice(0, index), scene, ...scenes.slice(index)];
