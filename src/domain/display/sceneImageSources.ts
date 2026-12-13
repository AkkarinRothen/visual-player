import type { Campaign, Character, CharacterOnScreen, DisplayState, Scene, SceneCompositionPreset, SceneProp } from '../../types';
import { db } from '../../db';
import { normalizeCharacterStagePosition } from './stageCoordinates';

type SceneImageReferences = Pick<Scene, 'backgroundUrl' | 'props' | 'activeCharacters' | 'variants' | 'videoPosterUrl' | 'videoConfig'>;

const findBestImageRenditions = async (referencedUrls: Set<string>) => {
  const recoveredUrls = new Map<string, string>();
  if (referencedUrls.size === 0) return recoveredUrls;
  const assets = await db.assets
    .where('type')
    .equals('image')
    .filter((asset) => Boolean(
      (asset.thumbnailUrl && referencedUrls.has(asset.thumbnailUrl))
      || referencedUrls.has(asset.dataUrl)
    ))
    .toArray();
  const ambiguousReferenceUrls = new Set<string>();
  assets.forEach((asset) => {
    const fullQualityUrl = asset.originalDataUrl || asset.dataUrl;
    const referenceUrls = new Set([asset.thumbnailUrl, asset.dataUrl].filter((url): url is string => Boolean(url)));
    referenceUrls.forEach((referenceUrl) => {
      if (!fullQualityUrl || fullQualityUrl === referenceUrl) return;
      const existingUrl = recoveredUrls.get(referenceUrl);
      if (existingUrl && existingUrl !== fullQualityUrl) {
        recoveredUrls.delete(referenceUrl);
        ambiguousReferenceUrls.add(referenceUrl);
      } else if (!ambiguousReferenceUrls.has(referenceUrl)) {
        recoveredUrls.set(referenceUrl, fullQualityUrl);
      }
    });
  });
  return recoveredUrls;
};

/** Resolve legacy references across multiple scenes with a single local image-library query. */
export const recoverSceneCollectionImageSources = async <T extends SceneImageReferences>(sources: T[]): Promise<T[]> => {
  if (sources.length === 0) return sources;
  const referencedUrls = new Set<string>();
  const addUrl = (url?: string) => { if (url) referencedUrls.add(url); };
  const addProps = (props?: SceneProp[]) => props?.forEach((prop) => addUrl(prop.assetUrl));
  const addCharacters = (characters?: CharacterOnScreen[]) => characters?.forEach((character) => {
    addUrl(character.avatarUrl);
    addUrl(character.revelation?.silhouetteUrl);
  });

  sources.forEach((source) => {
    addUrl(source.backgroundUrl);
    addUrl(source.videoPosterUrl);
    addUrl(source.videoConfig?.videoPosterUrl);
    addProps(source.props);
    addCharacters(source.activeCharacters);
    (source.variants || []).forEach((variant) => {
      addUrl(variant.backgroundUrl);
      addProps(variant.props);
      addCharacters(variant.activeCharacters);
    });
  });
  if (referencedUrls.size === 0) return sources;
  const recoveredUrls = await findBestImageRenditions(referencedUrls);
  if (recoveredUrls.size === 0) return sources;

  const resolveUrl = (url: string) => recoveredUrls.get(url) || url;
  const resolveProps = (props?: SceneProp[]) => props?.map((prop) => ({ ...prop, assetUrl: resolveUrl(prop.assetUrl) }));
  const resolveCharacters = (characters?: CharacterOnScreen[]) => characters?.map((character) => ({
    ...character,
    avatarUrl: resolveUrl(character.avatarUrl),
    revelation: character.revelation?.silhouetteUrl
      ? { ...character.revelation, silhouetteUrl: resolveUrl(character.revelation.silhouetteUrl) }
      : character.revelation,
  }));

  return sources.map((source) => ({
    ...source,
    backgroundUrl: resolveUrl(source.backgroundUrl),
    videoPosterUrl: source.videoPosterUrl ? resolveUrl(source.videoPosterUrl) : source.videoPosterUrl,
    videoConfig: source.videoConfig?.videoPosterUrl
      ? { ...source.videoConfig, videoPosterUrl: resolveUrl(source.videoConfig.videoPosterUrl) }
      : source.videoConfig,
    props: resolveProps(source.props),
    activeCharacters: resolveCharacters(source.activeCharacters),
    variants: (source.variants || []).map((variant) => ({
      ...variant,
      backgroundUrl: resolveUrl(variant.backgroundUrl),
      props: resolveProps(variant.props),
      activeCharacters: resolveCharacters(variant.activeCharacters),
    })),
  } as T));
};

/** Resolve campaign character and prop-library images from the local image library. */
export const recoverCampaignImageSources = async <T extends Pick<Campaign, 'characters' | 'propAssets'>>(campaign: T): Promise<T> => {
  const referencedUrls = new Set<string>();
  campaign.characters?.forEach((character) => {
    if (character.defaultAvatarUrl) referencedUrls.add(character.defaultAvatarUrl);
    Object.values(character.expressions || {}).forEach((url) => { if (url) referencedUrls.add(url); });
    character.visualStates?.forEach((visualState) => { if (visualState.assetUrl) referencedUrls.add(visualState.assetUrl); });
  });
  campaign.propAssets?.forEach((prop) => { if (prop.assetUrl) referencedUrls.add(prop.assetUrl); });
  try {
    const recoveredUrls = await findBestImageRenditions(referencedUrls);
    if (recoveredUrls.size === 0) return campaign;
    const resolveUrl = (url: string) => recoveredUrls.get(url) || url;
    return {
      ...campaign,
      characters: campaign.characters.map((character: Character) => ({
        ...character,
        defaultAvatarUrl: resolveUrl(character.defaultAvatarUrl),
        expressions: character.expressions
          ? Object.fromEntries(Object.entries(character.expressions).map(([key, url]) => [key, resolveUrl(url)]))
          : character.expressions,
        visualStates: character.visualStates?.map((visualState) => ({ ...visualState, assetUrl: resolveUrl(visualState.assetUrl) })),
      })),
      propAssets: campaign.propAssets?.map((prop) => ({ ...prop, assetUrl: resolveUrl(prop.assetUrl) })),
    } as T;
  } catch (error) {
    console.warn('No se pudieron resolver las imágenes de la campaña:', error);
    return campaign;
  }
};

/** Resolve one scene using the same batch path as Workshop campaign cards. */
export const recoverSceneImageSources = async <T extends SceneImageReferences>(source: T): Promise<T> => {
  const [recovered] = await recoverSceneCollectionImageSources([source]);
  return recovered;
};

/** Resolve image URLs inside a reusable scene-composition preset before applying it. */
export const recoverSceneCompositionPresetImageSources = async <T extends SceneCompositionPreset>(preset: T): Promise<T> => {
  const referencedUrls = new Set<string>();
  [preset.thumbnailUrl, preset.backgroundUrl].forEach((url) => { if (url) referencedUrls.add(url); });
  preset.characters?.forEach((character) => { if (character.avatarUrl) referencedUrls.add(character.avatarUrl); });
  preset.props?.forEach((prop) => { if (prop.assetUrl) referencedUrls.add(prop.assetUrl); });
  const recoveredUrls = await findBestImageRenditions(referencedUrls);
  const resolveUrl = (url: string) => recoveredUrls.get(url) || url;
  const recoveredSnapshot = preset.sceneSnapshot
    ? await recoverSceneImageSources(preset.sceneSnapshot)
    : preset.sceneSnapshot;
  return {
    ...preset,
    thumbnailUrl: preset.thumbnailUrl ? resolveUrl(preset.thumbnailUrl) : preset.thumbnailUrl,
    backgroundUrl: preset.backgroundUrl ? resolveUrl(preset.backgroundUrl) : preset.backgroundUrl,
    characters: preset.characters?.map((character) => ({ ...character, avatarUrl: resolveUrl(character.avatarUrl) })),
    props: preset.props?.map((prop) => ({ ...prop, assetUrl: resolveUrl(prop.assetUrl) })),
    sceneSnapshot: recoveredSnapshot,
  } as T;
};

/**
 * Resolve image URLs stored in restored live/staged display snapshots.
 * Figures placed by the old touch canvas are also converted to the Mesa scale.
 */
export const recoverDisplayStateImageSources = async <T extends Pick<DisplayState, 'backgroundUrl' | 'props' | 'characters' | 'videoConfig'>>(restored: T): Promise<T> => {
  const state: T = restored.characters?.some((character) => normalizeCharacterStagePosition(character) !== character)
    ? { ...restored, characters: restored.characters.map(normalizeCharacterStagePosition) }
    : restored;
  try {
    const [recovered] = await recoverSceneCollectionImageSources([{
      backgroundUrl: state.backgroundUrl,
      videoPosterUrl: undefined,
      videoConfig: state.videoConfig,
      props: state.props,
      activeCharacters: state.characters,
      variants: [],
    }]);
    return {
      ...state,
      backgroundUrl: recovered.backgroundUrl,
      videoConfig: recovered.videoConfig,
      props: recovered.props,
      characters: recovered.activeCharacters || state.characters,
    } as T;
  } catch (error) {
    console.warn('No se pudieron resolver las imágenes del estado restaurado:', error);
    return state;
  }
};
