import { describe, expect, it } from 'vitest';
import type { Character, DisplayState, Scene } from '../../types';
import { initialSessionState } from '../session/sessionReducer';
import { applySceneConditionsToDisplay } from './sceneStateSnapshot';
import {
  commitSceneFields,
  commitWholeScene,
  isSameStage,
  isSameValue,
  reinsertScene,
  rememberPlayedScene,
  restorePreparedScene,
} from './preparedScene';

const characters = [
  { id: 'eldrin', name: 'Eldrin', defaultAvatarUrl: 'e.png' },
  { id: 'gromm', name: 'Gromm', defaultAvatarUrl: 'g.png' },
] as Character[];
const taberna: Scene = { id: 'taberna', name: 'Taberna', backgroundUrl: 'taberna.png', suggestedNpcIds: ['eldrin', 'gromm'], lighting: 'torch_flicker' };
const enter = (scene: Scene, from: DisplayState = initialSessionState.liveState) =>
  applySceneConditionsToDisplay(from, scene, characters);

describe('recordar la partida sin perder lo preparado', () => {
  it('salir sin cambiar nada no avisa y mantiene los personajes como sugeridos', () => {
    const stage = enter(taberna);
    const { scene, startedToDiffer } = rememberPlayedScene(taberna, stage, stage, characters);
    expect(startedToDiffer).toBe(false);
    expect(scene.preparedState).toBeUndefined();
    expect(scene.activeCharacters).toBeUndefined();
  });

  it('guarda lo jugado y permite volver exactamente a lo preparado', () => {
    const stage = enter(taberna);
    const played: DisplayState = { ...stage, weather: 'storm', lighting: 'night', characters: stage.characters.slice(0, 1) };
    const { scene, startedToDiffer } = rememberPlayedScene(taberna, played, stage, characters);
    expect(startedToDiffer).toBe(true);
    expect(scene).toMatchObject({ weather: 'storm', lighting: 'night' });
    expect(scene.activeCharacters).toHaveLength(1);
    expect(restorePreparedScene(scene)).toEqual(taberna);
  });

  it('conserva lo preparado aunque la escena se juegue varias veces y se exporte', () => {
    let stage = enter(taberna);
    let scene = rememberPlayedScene(taberna, { ...stage, weather: 'storm' }, stage, characters).scene;
    scene = JSON.parse(JSON.stringify(scene));
    stage = enter(scene);
    const second = rememberPlayedScene(scene, { ...stage, weather: 'snow', fitMode: 'contain' }, stage, characters);
    expect(second.startedToDiffer).toBe(false);
    expect(second.scene.weather).toBe('snow');
    expect(restorePreparedScene(second.scene)).toEqual(taberna);
  });

  it('no avisa por revelar elementos ocultos, que tienen su propio Restablecer', () => {
    const scene: Scene = { ...taberna, props: [{ id: 'p', name: 'Cofre', assetUrl: 'c.png', normalizedX: 1, normalizedY: 1, scale: 1, zIndex: 1, visible: false }] };
    const stage = enter(scene);
    const revealed = { ...stage, props: stage.props!.map((prop) => ({ ...prop, visible: true })) };
    const result = rememberPlayedScene(scene, revealed, stage, characters);
    expect(result.startedToDiffer).toBe(false);
    expect(result.scene.props![0].visible).toBe(true);
  });

  it('no adopta la música que venía sonando de la escena anterior', () => {
    const stage = enter(taberna, { ...initialSessionState.liveState, ambientAudioUrl: 'bosque.mp3', ambientPlaying: true });
    expect(rememberPlayedScene(taberna, stage, stage, characters).scene.ambientAudioUrl).toBeUndefined();
  });

  it('sin registro de cómo entró (sesión restaurada), compara con la escena guardada', () => {
    const stage = enter(taberna);
    expect(rememberPlayedScene(taberna, stage, null, characters).startedToDiffer).toBe(false);
    expect(rememberPlayedScene(taberna, { ...stage, lighting: 'night' }, null, characters).startedToDiffer).toBe(true);
  });

  it('también recupera la escena base cuando se jugó una variante', () => {
    const scene: Scene = { ...taberna, variants: [{ id: 'noche', name: 'Noche', backgroundUrl: 'noche.png', lighting: 'night' }] };
    const stage = enter(scene);
    const onVariant = { ...enter({ ...scene, activeVariantId: 'noche' }), weather: 'rain' as const };
    const { scene: played } = rememberPlayedScene(scene, onVariant, stage, characters);
    expect(played.activeVariantId).toBe('noche');
    expect(restorePreparedScene(played)).toEqual(scene);
  });
});

describe('guardados a propósito', () => {
  const stage = enter(taberna);
  const played = rememberPlayedScene(taberna, { ...stage, weather: 'storm', lighting: 'night' }, stage, characters).scene;

  it('guardar solo los efectos los vuelve parte de lo preparado', () => {
    const restored = restorePreparedScene(commitSceneFields(played, { weather: 'storm', lighting: 'night' }));
    expect(restored).toMatchObject({ weather: 'storm', lighting: 'night' });
    expect(restored.activeCharacters).toBeUndefined();
  });

  it('guardar el escenario completo es la nueva preparación', () => {
    expect(commitWholeScene(played).preparedState).toBeUndefined();
    expect(restorePreparedScene(commitWholeScene(played)).weather).toBe('storm');
  });

  it('una escena eliminada vuelve a su lugar una sola vez', () => {
    const bosque = { ...taberna, id: 'bosque' };
    const ruinas = { ...taberna, id: 'ruinas' };
    const restored = reinsertScene([taberna, ruinas], bosque, 1);
    expect(restored.map((scene) => scene.id)).toEqual(['taberna', 'bosque', 'ruinas']);
    expect(reinsertScene(restored, bosque, 1)).toBe(restored);
  });
});

it('compara valores sin distinguir claves ausentes de indefinidas', () => {
  expect(isSameValue({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  expect(isSameValue([1, 2], [2, 1])).toBe(false);
  expect(isSameStage(enter(taberna), { ...enter(taberna), shakeTrigger: 9 })).toBe(true);
});
