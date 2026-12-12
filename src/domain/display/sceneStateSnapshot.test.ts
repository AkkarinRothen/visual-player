import { describe, it, expect } from 'vitest';
import type { Character, DisplayState, Scene } from '../../types';
import {
  applySceneConditionsToDisplay,
  applySceneVariantToDisplay,
  captureSceneConditionsFromDisplay,
  mergeDisplayIntoScene,
  SCENE_LIGHTING_OPTIONS,
  SCENE_WEATHER_OPTIONS,
} from './sceneStateSnapshot';

const makeDisplayState = (overrides: Partial<DisplayState> = {}): DisplayState => ({
  currentSceneId: 'scene-a',
  sceneName: 'Taberna del Dragón',
  backgroundUrl: '/tavern.jpg',
  fitMode: 'cover',
  characters: [],
  props: [],
  weather: 'none',
  weatherIntensity: 0.5,
  lighting: 'normal',
  locationBanner: { text: 'Taberna del Dragón', subtitle: 'Centro', visible: true },
  isBlackout: false,
  shakeTrigger: 0,
  lightningTrigger: 0,
  ambientAudioUrl: '',
  ambientPlaying: false,
  ambientVolume: 0.5,
  lastSfx: null,
  combatState: {
    isActive: false,
    round: 1,
    currentTurnIndex: 0,
    combatants: [],
  },
  ...overrides,
});

const sampleCharacters: Character[] = [
  {
    id: 'char-1',
    name: 'Aragorn',
    roleOrTitle: 'Montaraz',
    defaultAvatarUrl: '/aragorn.png',
    maxHp: 45,
  },
];

describe('sceneStateSnapshot', () => {
  it('exposes valid WeatherType and LightingFilter options including fireflies, torch_flicker, blood_moon, mystic_violet', () => {
    expect(SCENE_WEATHER_OPTIONS.map((o) => o.value)).toEqual([
      'none',
      'rain',
      'storm',
      'snow',
      'fog',
      'embers',
      'fireflies',
    ]);
    expect(SCENE_LIGHTING_OPTIONS.map((o) => o.value)).toEqual([
      'normal',
      'night',
      'sunset',
      'blood_moon',
      'torch_flicker',
      'mystic_violet',
    ]);
  });

  it('captures complete live conditions and restores them cleanly on round-trip A -> B -> A without leaking', () => {
    const liveInSceneA = makeDisplayState({
      currentSceneId: 'scene-a',
      sceneName: 'Taberna',
      backgroundUrl: '/tavern-custom.jpg',
      fitMode: 'contain',
      weather: 'rain',
      weatherIntensity: 0.85,
      lighting: 'torch_flicker',
      locationBanner: { text: 'Posada', subtitle: 'Piso 1', visible: false },
      props: [
        {
          id: 'prop-mesa',
          name: 'Mesa de Roble',
          assetUrl: '/table.png',
          normalizedX: 50,
          normalizedY: 40,
          scale: 1.2,
          zIndex: 10,
        },
      ],
      characters: [
        {
          id: 'inst-1',
          characterId: 'char-1',
          name: 'Aragorn',
          avatarUrl: '/aragorn.png',
          position: 'center-left',
          normalizedX: 0.35,
          normalizedY: 0.5,
          scale: 1.3,
          isSpeaking: false,
        },
      ],
      tacticalGrid: { enabled: true, type: 'square', columns: 12, opacity: 0.4 },
      camera: { focalPoint: { x: 40, y: 60 }, zoom: 1.5 },
      ambientAudioUrl: '/tavern.mp3',
      ambientVolume: 0.75,
      ambientPlaying: true,
    });

    const sceneA: Scene = {
      id: 'scene-a',
      name: 'Taberna',
      backgroundUrl: '/tavern.jpg',
    };

    const capturedSceneA = mergeDisplayIntoScene(sceneA, liveInSceneA);
    expect(capturedSceneA.fitMode).toBe('contain');
    expect(capturedSceneA.weatherIntensity).toBe(0.85);
    expect(capturedSceneA.locationBannerVisible).toBe(false);
    expect(capturedSceneA.props).toHaveLength(1);
    expect(capturedSceneA.activeCharacters).toHaveLength(1);
    expect(capturedSceneA.activeCharacters?.[0]?.scale).toBe(1.3);

    const sceneB: Scene = {
      id: 'scene-b',
      name: 'Bosque Oscuro',
      backgroundUrl: '/forest.jpg',
      fitMode: 'cover',
      weather: 'fog',
      weatherIntensity: 0.4,
      lighting: 'night',
      locationBannerVisible: true,
      props: [],
      activeCharacters: [], // Scene B explícitamente preparada vacía
    };

    // Switch A -> B: no props, no grid, no characters leak from Scene A
    const stateInB = applySceneConditionsToDisplay(liveInSceneA, sceneB, sampleCharacters);
    expect(stateInB.currentSceneId).toBe('scene-b');
    expect(stateInB.backgroundUrl).toBe('/forest.jpg');
    expect(stateInB.fitMode).toBe('cover');
    expect(stateInB.weather).toBe('fog');
    expect(stateInB.lighting).toBe('night');
    expect(stateInB.locationBanner.visible).toBe(true);
    expect(stateInB.props).toHaveLength(0);
    expect(stateInB.characters).toHaveLength(0);
    expect(stateInB.tacticalGrid?.enabled).toBe(false);
    expect(stateInB.camera?.zoom).toBe(1);

    // Return B -> A: everything arranged in A comes back intact!
    const backToA = applySceneConditionsToDisplay(stateInB, capturedSceneA, sampleCharacters);
    expect(backToA.backgroundUrl).toBe('/tavern-custom.jpg');
    expect(backToA.fitMode).toBe('contain');
    expect(backToA.weather).toBe('rain');
    expect(backToA.weatherIntensity).toBe(0.85);
    expect(backToA.lighting).toBe('torch_flicker');
    expect(backToA.locationBanner.visible).toBe(false);
    expect(backToA.props).toHaveLength(1);
    expect(backToA.props?.[0]?.name).toBe('Mesa de Roble');
    expect(backToA.characters).toHaveLength(1);
    expect(backToA.characters[0]?.scale).toBe(1.3);
    expect(backToA.tacticalGrid?.enabled).toBe(true);
    expect(backToA.camera?.zoom).toBe(1.5);
  });

  it('keeps base scene state intact when saving modifications while a variant is active', () => {
    const baseScene: Scene = {
      id: 'scene-v',
      name: 'Ciudadela',
      backgroundUrl: '/citadel-day.jpg',
      lighting: 'normal',
      weather: 'none',
      variants: [
        {
          id: 'var-night',
          name: 'Asedio Nocturno',
          backgroundUrl: '/citadel-night.jpg',
          lighting: 'blood_moon',
          weather: 'embers',
        },
      ],
    };

    const initial = applySceneConditionsToDisplay(makeDisplayState(), baseScene, sampleCharacters);
    const inVariant = applySceneVariantToDisplay(initial, baseScene, baseScene.variants![0]);
    expect(inVariant.activeVariantId).toBe('var-night');
    expect(inVariant.backgroundUrl).toBe('/citadel-night.jpg');
    expect(inVariant.lighting).toBe('blood_moon');

    const editedVariantDisplay: DisplayState = {
      ...inVariant,
      props: [
        {
          id: 'prop-fire',
          name: 'Fuego',
          assetUrl: '/fire.png',
          normalizedX: 25,
          normalizedY: 70,
          scale: 1,
          zIndex: 20,
        },
      ],
    };

    const merged = mergeDisplayIntoScene(baseScene, editedVariantDisplay);
    // Base scene remains daylight & normal without overwriting its background
    expect(merged.backgroundUrl).toBe('/citadel-day.jpg');
    expect(merged.lighting).toBe('normal');
    // Variant kept its updated prop & background
    expect(merged.activeVariantId).toBe('var-night');
    expect(merged.variants?.[0]?.props).toHaveLength(1);
  });

  it('captureSceneConditionsFromDisplay captures clean snapshot from DisplayState', () => {
    const live = makeDisplayState({ fitMode: 'contain', weather: 'fireflies', lighting: 'mystic_violet' });
    const captured = captureSceneConditionsFromDisplay(live, null);
    expect(captured.fitMode).toBe('contain');
    expect(captured.weather).toBe('fireflies');
    expect(captured.lighting).toBe('mystic_violet');
  });
});

