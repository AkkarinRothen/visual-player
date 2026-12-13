import { describe, expect, it, vi } from 'vitest';
import type { CharacterOnScreen, DisplayState, Scene } from '../../types';
import { applySceneConditionsToDisplay, applySceneVariantToDisplay, mergeDisplayIntoScene } from './sceneStateSnapshot';
import { sessionReducer, initialSessionState } from '../session/sessionReducer';
import { recoverDisplayStateImageSources } from './sceneImageSources';
import {
  backgroundOffsetTransform,
  normalizeCharacterStagePosition,
  usesLegacyCanvasScale,
} from './stageCoordinates';

vi.mock('../../db', () => ({ db: {} }));

const figure = (normalizedX?: number, normalizedY?: number): CharacterOnScreen => ({
  id: 'c1', name: 'Eldrin', avatarUrl: 'a.png', position: 'center-left', isSpeaking: false, normalizedX, normalizedY,
});
const display = (): DisplayState => ({ ...initialSessionState.liveState, backgroundUrl: 'otro.png', characters: [] });
const scene = (extra: Partial<Scene> = {}): Scene => ({ id: 's1', name: 'Bosque', backgroundUrl: 'bosque.png', ...extra });

describe('escala de posiciones del lienzo táctil', () => {
  it('convierte figuras guardadas por el lienzo anterior (fracciones desde arriba) a la escala de la Mesa', () => {
    expect(normalizeCharacterStagePosition(figure(0.55, 0.75))).toMatchObject({ normalizedX: 55, normalizedY: 25 });
  });

  it.each([[50, 0], [20, 33], [0, 0], [0.5, 0], [1, 1], [undefined, undefined]])('no toca posiciones válidas (%s, %s)', (x, y) => {
    const original = figure(x, y);
    expect(usesLegacyCanvasScale(original)).toBe(false);
    expect(normalizeCharacterStagePosition(original)).toBe(original);
  });

  it('corrige la escena al llevarla a la Mesa sin modificar lo guardado', () => {
    const saved = scene({ activeCharacters: [figure(0.55, 0.75)] });
    const state = applySceneConditionsToDisplay(display(), saved, []);
    expect(state.characters[0]).toMatchObject({ normalizedX: 55, normalizedY: 25 });
    expect(saved.activeCharacters![0].normalizedX).toBe(0.55);
  });

  it('corrige también una sesión o un punto de control restaurado', async () => {
    const restored = await recoverDisplayStateImageSources({ ...display(), characters: [figure(0.55, 0.75)] });
    expect(restored.characters[0]).toMatchObject({ normalizedX: 55, normalizedY: 25 });
  });
});

describe('ajuste del fondo', () => {
  const adjusted = scene({ backgroundOffset: { x: 10, y: -5 } });

  it('agranda el fondo lo justo para no dejar bordes vacíos', () => {
    expect(backgroundOffsetTransform({ x: 10, y: -5 })).toBe('translate(10%, -5%) scale(1.2)');
    expect(backgroundOffsetTransform({ x: 10, y: -5 }, 'contain')).toBe('translate(10%, -5%)');
    expect(backgroundOffsetTransform({ x: 0, y: 0 })).toBeUndefined();
  });

  it('llega a la Mesa y se conserva al salir de la escena', () => {
    const state = applySceneConditionsToDisplay(display(), adjusted, []);
    expect(state.backgroundOffset).toEqual({ x: 10, y: -5 });
    expect(mergeDisplayIntoScene(adjusted, state).backgroundOffset).toEqual({ x: 10, y: -5 });
  });

  it('no pasa a la escena siguiente ni a una variante con otra imagen', () => {
    const state = applySceneConditionsToDisplay(display(), adjusted, []);
    expect(applySceneConditionsToDisplay(state, scene({ id: 's2' }), []).backgroundOffset).toBeUndefined();
    expect(applySceneVariantToDisplay(state, adjusted, { id: 'v', name: 'Noche', backgroundUrl: 'noche.png' }).backgroundOffset).toBeUndefined();
    expect(applySceneVariantToDisplay(state, adjusted, { id: 'v', name: 'Noche', backgroundUrl: 'bosque.png' }).backgroundOffset).toEqual({ x: 10, y: -5 });
  });

  it('se descarta al reemplazar el fondo en vivo', () => {
    const liveState = applySceneConditionsToDisplay(display(), adjusted, []);
    const next = sessionReducer({ ...initialSessionState, liveState }, {
      type: 'UPDATE_DISPLAY',
      payload: { updater: (prev) => ({ ...prev, backgroundUrl: 'nuevo.png' }), description: 'Fondo' },
    });
    expect(next.liveState.backgroundOffset).toBeUndefined();
  });
});
