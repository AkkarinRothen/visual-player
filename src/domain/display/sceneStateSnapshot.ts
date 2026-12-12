import type {
  CameraTransform,
  Character,
  CharacterOnScreen,
  CharacterPosition,
  DisplayState,
  LightingFilter,
  MapFogState,
  Scene,
  SceneLight,
  SceneOcclusionRegion,
  SceneProp,
  SceneVariant,
  SceneZoneEmitter,
  StageWaypoint,
  WeatherType,
} from '../../types';
import { DEFAULT_TACTICAL_GRID } from './sceneLayoutTemplates';
import { normalizeCharacterStagePosition } from './stageCoordinates';

export const DEFAULT_SCENE_CAMERA: CameraTransform = {
  focalPoint: { x: 50, y: 50 },
  zoom: 1,
};

function resolveSceneBaseCamera(scene?: Scene | null): CameraTransform {
  return {
    focalPoint: {
      ...(scene?.defaultCamera?.focalPoint || scene?.focalPoint || DEFAULT_SCENE_CAMERA.focalPoint),
    },
    zoom: scene?.defaultCamera?.zoom ?? scene?.zoom ?? DEFAULT_SCENE_CAMERA.zoom,
  };
}

/** The adjustment made for the scene's background does not apply to a variant with another image. */
function resolveBackgroundOffset(
  scene?: Scene | null,
  variant?: SceneVariant
): Scene['backgroundOffset'] {
  if (!scene?.backgroundOffset) return undefined;
  if (variant?.backgroundUrl && variant.backgroundUrl !== scene.backgroundUrl) return undefined;
  return { ...scene.backgroundOffset };
}

function sameCameraFocalPoint(a?: CameraTransform['focalPoint'], b?: CameraTransform['focalPoint']): boolean {
  return Boolean(a && b && Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01);
}

export const DEFAULT_CLEAN_MAP_FOG: MapFogState = {
  enabled: false,
  revealedAreas: [],
};

export const SCENE_WEATHER_OPTIONS: ReadonlyArray<{ value: WeatherType; label: string }> = [
  { value: 'none', label: 'Despejado' },
  { value: 'rain', label: 'Lluvia' },
  { value: 'storm', label: 'Tormenta' },
  { value: 'snow', label: 'Nieve' },
  { value: 'fog', label: 'Niebla' },
  { value: 'embers', label: 'Brasas' },
  { value: 'fireflies', label: 'Luciérnagas' },
];

export const SCENE_LIGHTING_OPTIONS: ReadonlyArray<{ value: LightingFilter; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'night', label: 'Noche' },
  { value: 'sunset', label: 'Atardecer' },
  { value: 'blood_moon', label: 'Luna de Sangre' },
  { value: 'torch_flicker', label: 'Antorchas' },
  { value: 'mystic_violet', label: 'Místico Violeta' },
];

const SUGGESTED_POSITIONS: CharacterPosition[] = ['center-left', 'center-right', 'left', 'right'];

export function cloneSceneProps(props?: SceneProp[]): SceneProp[] {
  return (props || []).map((prop) => ({ ...prop }));
}

export function cloneCharactersOnScreen(characters?: CharacterOnScreen[]): CharacterOnScreen[] {
  return (characters || []).map((char) => ({
    ...normalizeCharacterStagePosition(char),
    revelation: char.revelation ? { ...char.revelation } : undefined,
  }));
}

function cloneLights(lights?: SceneLight[]): SceneLight[] {
  return (lights || []).map((light) => ({
    ...light,
    attachedTo: light.attachedTo ? { ...light.attachedTo } : undefined,
  }));
}

function cloneEmitters(emitters?: SceneZoneEmitter[]): SceneZoneEmitter[] {
  return (emitters || []).map((emitter) => ({
    ...emitter,
    attachedTo: emitter.attachedTo ? { ...emitter.attachedTo } : undefined,
  }));
}

function cloneMapFog(fog?: MapFogState): MapFogState | undefined {
  if (!fog) return undefined;
  return {
    enabled: Boolean(fog.enabled),
    revealedAreas: (fog.revealedAreas || []).map((area) => ({ ...area })),
  };
}

function cloneOcclusionRegions(regions?: SceneOcclusionRegion[]): SceneOcclusionRegion[] {
  return (regions || []).map((region) => ({ ...region }));
}

function cloneWaypoints(waypoints?: StageWaypoint[]): StageWaypoint[] {
  return (waypoints || []).map((waypoint) => ({ ...waypoint }));
}

export function resolveSuggestedCharacters(
  scene: Pick<Scene, 'suggestedNpcIds' | 'characterRevealSettings'>,
  campaignCharacters: Character[],
  now = Date.now()
): CharacterOnScreen[] {
  if (!scene.suggestedNpcIds || scene.suggestedNpcIds.length === 0) return [];
  return campaignCharacters
    .filter((char) => scene.suggestedNpcIds?.includes(char.id))
    .map((char, idx) => ({
      id: `active-${char.id}-${now}-${idx}`,
      characterId: char.id,
      name: char.name,
      avatarUrl: char.defaultAvatarUrl,
      position: SUGGESTED_POSITIONS[idx % SUGGESTED_POSITIONS.length],
      isSpeaking: false,
      ...scene.characterRevealSettings?.[char.id],
    }));
}

export function captureSceneConditionsFromDisplay(
  displayState: DisplayState,
  existingScene?: Scene | null
): Partial<Scene> {
  const activeCamera = displayState.camera
    ? {
        focalPoint: { ...displayState.camera.focalPoint },
        zoom: displayState.camera.zoom,
      }
    : existingScene?.defaultCamera
      ? {
          focalPoint: { ...existingScene.defaultCamera.focalPoint },
          zoom: existingScene.defaultCamera.zoom,
        }
      : undefined;

  return {
    backgroundUrl: displayState.backgroundUrl || existingScene?.backgroundUrl || '',
    fitMode: displayState.fitMode ?? existingScene?.fitMode ?? 'cover',
    backgroundOffset: displayState.backgroundOffset
      ?? (displayState.backgroundUrl === existingScene?.backgroundUrl ? existingScene?.backgroundOffset : undefined),
    defaultCamera: activeCamera,
    focalPoint: activeCamera?.focalPoint ?? displayState.focalPoint ?? existingScene?.focalPoint,
    zoom: activeCamera?.zoom ?? displayState.zoom ?? existingScene?.zoom,
    weather: displayState.weather || 'none',
    weatherIntensity: displayState.weatherIntensity ?? 0.5,
    lighting: displayState.lighting || 'normal',
    locationBanner: displayState.locationBanner?.text ?? existingScene?.locationBanner ?? existingScene?.name ?? '',
    subtitle: displayState.locationBanner?.subtitle ?? existingScene?.subtitle ?? '',
    locationBannerVisible: displayState.locationBanner?.visible ?? true,
    props: cloneSceneProps(displayState.props),
    activeCharacters: cloneCharactersOnScreen(displayState.characters),
    lights: cloneLights(displayState.lights ?? existingScene?.lights),
    emitters: cloneEmitters(displayState.emitters ?? existingScene?.emitters),
    tacticalGrid: displayState.tacticalGrid
      ? { ...displayState.tacticalGrid }
      : existingScene?.tacticalGrid
        ? { ...existingScene.tacticalGrid }
        : undefined,
    ambientAudioUrl: displayState.ambientAudioUrl ?? existingScene?.ambientAudioUrl ?? '',
    ambientAudioName: existingScene?.ambientAudioName,
    ambientVolume: displayState.ambientVolume ?? existingScene?.ambientVolume ?? 0.5,
    ambientPlaying: displayState.ambientPlaying,
    mapFog: cloneMapFog(displayState.mapFog ?? existingScene?.mapFog),
    activeVariantId: displayState.activeVariantId ?? existingScene?.activeVariantId,
    groundLineY: displayState.groundLineY ?? existingScene?.groundLineY,
    occlusionRegions: cloneOcclusionRegions(displayState.occlusionRegions ?? existingScene?.occlusionRegions),
    waypoints: cloneWaypoints(displayState.waypoints ?? existingScene?.waypoints),
    sceneTransitionStyle: displayState.sceneTransitionStyle ?? existingScene?.sceneTransitionStyle,
  };
}

/**
 * Persists live stage conditions into a Scene without clobbering unrelated variant definitions.
 * When an activeVariantId is selected on the display state, updates that variant's snapshot as well.
 */
export function mergeDisplayIntoScene(scene: Scene, displayState: DisplayState): Scene {
  const captured = captureSceneConditionsFromDisplay(displayState, scene);
  const activeVariantId = displayState.activeVariantId;
  const hasActiveVariant = Boolean(
    activeVariantId && scene.variants?.some((variant) => variant.id === activeVariantId)
  );

  if (hasActiveVariant && scene.variants) {
    const baseCamera = resolveSceneBaseCamera(scene);
    const nextVariants = scene.variants.map((variant) =>
      variant.id !== activeVariantId
        ? variant
        : {
            ...variant,
            backgroundUrl: displayState.backgroundUrl || variant.backgroundUrl,
            fitMode: displayState.fitMode ?? variant.fitMode,
            focalPoint:
              variant.focalPoint === undefined && sameCameraFocalPoint(captured.focalPoint, baseCamera.focalPoint)
                ? undefined
                : captured.focalPoint ?? variant.focalPoint,
            zoom:
              variant.zoom === undefined && captured.zoom === baseCamera.zoom
                ? undefined
                : captured.zoom ?? variant.zoom,
            lighting: displayState.lighting || variant.lighting,
            weather: displayState.weather || variant.weather,
            weatherIntensity: displayState.weatherIntensity ?? variant.weatherIntensity,
            ambientAudioUrl: displayState.ambientAudioUrl || variant.ambientAudioUrl,
            ambientVolume: captured.ambientVolume ?? variant.ambientVolume,
            ambientPlaying: captured.ambientPlaying ?? variant.ambientPlaying,
            locationBanner: displayState.locationBanner?.text ?? variant.locationBanner,
            subtitle: displayState.locationBanner?.subtitle ?? variant.subtitle,
            locationBannerVisible: displayState.locationBanner?.visible ?? variant.locationBannerVisible,
            props: cloneSceneProps(displayState.props),
            activeCharacters: cloneCharactersOnScreen(displayState.characters),
            lights: cloneLights(displayState.lights),
            emitters: cloneEmitters(displayState.emitters),
            tacticalGrid: captured.tacticalGrid,
          }
    );

    return {
      ...scene,
      activeVariantId,
      defaultCamera: scene.defaultCamera,
      focalPoint: scene.focalPoint,
      zoom: scene.zoom,
      tacticalGrid: captured.tacticalGrid,
      mapFog: captured.mapFog,
      sceneTransitionStyle: captured.sceneTransitionStyle,
      variants: nextVariants,
    };
  }

  return {
    ...scene,
    ...captured,
    backgroundUrl: captured.backgroundUrl || scene.backgroundUrl,
    activeVariantId: undefined,
  };
}

function resolveCharactersForSceneEntry(
  scene: Scene,
  variant: SceneVariant | undefined,
  campaignCharacters: Character[],
  prevCharacters: CharacterOnScreen[],
  now?: number
): CharacterOnScreen[] {
  if (variant?.activeCharacters !== undefined) {
    return cloneCharactersOnScreen(variant.activeCharacters);
  }
  if (scene.activeCharacters !== undefined) {
    return cloneCharactersOnScreen(scene.activeCharacters);
  }
  const suggested = resolveSuggestedCharacters({
    suggestedNpcIds: scene.suggestedNpcIds,
    characterRevealSettings: { ...scene.characterRevealSettings, ...variant?.characterRevealSettings },
  }, campaignCharacters, now);
  if (suggested.length > 0) {
    return suggested;
  }
  return prevCharacters;
}

export interface ApplySceneOptions {
  fallbackFog?: MapFogState;
  now?: number;
}

export function applySceneConditionsToDisplay(
  prev: DisplayState,
  scene: Scene,
  campaignCharacters: Character[],
  options?: ApplySceneOptions
): DisplayState {
  const targetVariant = scene.activeVariantId
    ? scene.variants?.find((variant) => variant.id === scene.activeVariantId)
    : undefined;

  const baseCamera = resolveSceneBaseCamera(scene);
  const nextCamera: CameraTransform = {
    focalPoint: { ...(targetVariant?.focalPoint ?? baseCamera.focalPoint) },
    zoom: targetVariant?.zoom ?? baseCamera.zoom,
  };

  const nextAudioUrl = targetVariant?.ambientAudioUrl || scene.ambientAudioUrl || prev.ambientAudioUrl;
  const nextAmbientPlaying =
    targetVariant?.ambientPlaying !== undefined
      ? targetVariant.ambientPlaying
      : scene.ambientPlaying !== undefined
        ? scene.ambientPlaying
        : targetVariant?.ambientAudioUrl || scene.ambientAudioUrl
          ? true
          : prev.ambientPlaying;

  const nextFog = scene.mapFog
    ? cloneMapFog(scene.mapFog) || DEFAULT_CLEAN_MAP_FOG
    : options?.fallbackFog
      ? cloneMapFog(options.fallbackFog) || DEFAULT_CLEAN_MAP_FOG
      : { ...DEFAULT_CLEAN_MAP_FOG, revealedAreas: [] };

  const nextTacticalGrid =
    targetVariant?.tacticalGrid || scene.tacticalGrid
      ? { ...(targetVariant?.tacticalGrid || scene.tacticalGrid)! }
      : { ...DEFAULT_TACTICAL_GRID, enabled: false };

  return {
    ...prev,
    currentSceneId: scene.id,
    sceneName: scene.name,
    backgroundUrl: targetVariant?.backgroundUrl || scene.backgroundUrl,
    activeVariantId: targetVariant ? targetVariant.id : undefined,
    fitMode: targetVariant?.fitMode ?? scene.fitMode ?? 'cover',
    backgroundOffset: resolveBackgroundOffset(scene, targetVariant),
    focalPoint: nextCamera.focalPoint,
    zoom: nextCamera.zoom,
    camera: nextCamera,
    weather: targetVariant?.weather ?? scene.weather ?? 'none',
    weatherIntensity: targetVariant?.weatherIntensity ?? scene.weatherIntensity ?? 0.5,
    lighting: targetVariant?.lighting ?? scene.lighting ?? 'normal',
    locationBanner: {
      text: targetVariant?.locationBanner || scene.locationBanner || scene.name,
      subtitle: targetVariant?.subtitle ?? scene.subtitle ?? '',
      visible: targetVariant?.locationBannerVisible ?? scene.locationBannerVisible ?? true,
    },
    characters: resolveCharactersForSceneEntry(
      scene,
      targetVariant,
      campaignCharacters,
      prev.characters,
      options?.now
    ),
    ambientAudioUrl: nextAudioUrl,
    ambientVolume: targetVariant?.ambientVolume ?? scene.ambientVolume ?? prev.ambientVolume,
    ambientPlaying: nextAmbientPlaying,
    props: cloneSceneProps(targetVariant?.props ?? scene.props ?? []),
    lights: cloneLights(targetVariant?.lights ?? scene.lights ?? []),
    emitters: cloneEmitters(targetVariant?.emitters ?? scene.emitters ?? []),
    occlusionRegions: cloneOcclusionRegions(
      targetVariant?.occlusionRegions ?? scene.occlusionRegions ?? []
    ),
    waypoints: cloneWaypoints(targetVariant?.waypoints ?? scene.waypoints ?? []),
    groundLineY: targetVariant?.groundLineY ?? scene.groundLineY ?? prev.groundLineY,
    tacticalGrid: nextTacticalGrid,
    mapFog: nextFog,
    sceneTransitionStyle: scene.sceneTransitionStyle ?? 'fade',
    spotlightCharId: null,
    activeTransitions: [],
    sceneRevealHistory: [],
  };
}

export function applySceneVariantToDisplay(
  prev: DisplayState,
  scene: Scene | undefined | null,
  variant: SceneVariant
): DisplayState {
  const baseCamera = scene
    ? resolveSceneBaseCamera(scene)
    : {
        focalPoint: { ...(prev.camera?.focalPoint ?? prev.focalPoint ?? DEFAULT_SCENE_CAMERA.focalPoint) },
        zoom: prev.camera?.zoom ?? prev.zoom ?? DEFAULT_SCENE_CAMERA.zoom,
      };
  const nextCamera: CameraTransform = {
    focalPoint: { ...(variant.focalPoint ?? baseCamera.focalPoint) },
    zoom: variant.zoom ?? baseCamera.zoom,
  };

  return {
    ...prev,
    backgroundUrl: variant.backgroundUrl || scene?.backgroundUrl || prev.backgroundUrl,
    activeVariantId: variant.id,
    fitMode: variant.fitMode ?? prev.fitMode ?? 'cover',
    backgroundOffset: resolveBackgroundOffset(scene, variant),
    focalPoint: nextCamera.focalPoint,
    zoom: nextCamera.zoom,
    camera: nextCamera,
    lighting: variant.lighting ?? prev.lighting,
    weather: variant.weather ?? prev.weather,
    weatherIntensity:
      variant.weatherIntensity !== undefined ? variant.weatherIntensity : prev.weatherIntensity,
    ambientAudioUrl: variant.ambientAudioUrl || prev.ambientAudioUrl,
    ambientVolume: variant.ambientVolume !== undefined ? variant.ambientVolume : prev.ambientVolume,
    ambientPlaying:
      variant.ambientPlaying !== undefined
        ? variant.ambientPlaying
        : variant.ambientAudioUrl
          ? true
          : prev.ambientPlaying,
    locationBanner: {
      text: variant.locationBanner || prev.locationBanner.text,
      subtitle: variant.subtitle !== undefined ? variant.subtitle : prev.locationBanner.subtitle,
      visible:
        variant.locationBannerVisible !== undefined
          ? variant.locationBannerVisible
          : prev.locationBanner.visible,
    },
    props: variant.props !== undefined ? cloneSceneProps(variant.props) : prev.props,
    characters:
      variant.activeCharacters !== undefined
        ? cloneCharactersOnScreen(variant.activeCharacters)
        : prev.characters,
    lights: variant.lights !== undefined ? cloneLights(variant.lights) : prev.lights,
    emitters: variant.emitters !== undefined ? cloneEmitters(variant.emitters) : prev.emitters,
    tacticalGrid: variant.tacticalGrid !== undefined ? { ...variant.tacticalGrid } : prev.tacticalGrid,
    groundLineY: variant.groundLineY !== undefined ? variant.groundLineY : prev.groundLineY,
    occlusionRegions:
      variant.occlusionRegions !== undefined
        ? cloneOcclusionRegions(variant.occlusionRegions)
        : prev.occlusionRegions,
    waypoints:
      variant.waypoints !== undefined ? cloneWaypoints(variant.waypoints) : prev.waypoints,
    activeTransitions: [],
    sceneRevealHistory: [],
  };
}
