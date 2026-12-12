import type { Campaign, Scene } from '../../../types';
import { db, type StoredAsset } from '../../../db';

type ImageUse = { sceneId: string; threshold: number; labels: Set<string> };

const readImageDimensions = (dataUrl: string) => new Promise<{ width: number; height: number } | null>((resolve) => {
  if (typeof Image === 'undefined') return resolve(null);
  const image = new Image();
  image.onload = () => {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    resolve(width > 0 && height > 0 ? { width, height } : null);
  };
  image.onerror = () => resolve(null);
  try {
    image.src = dataUrl;
  } catch {
    resolve(null);
  }
});

/** Find scene image uses whose currently used rendition is below the library's recommended minimum. */
export async function getLowResolutionSceneImageIssues(campaign: Campaign): Promise<Record<string, { count: number; references: string[] }>> {
  const usesByUrl = new Map<string, ImageUse[]>();
  const addUse = (sceneId: string, url: string | undefined, threshold: number, label: string) => {
    if (!url) return;
    const uses = usesByUrl.get(url) || [];
    let use = uses.find((item) => item.sceneId === sceneId && item.threshold === threshold);
    if (!use) {
      use = { sceneId, threshold, labels: new Set<string>() };
      uses.push(use);
      usesByUrl.set(url, uses);
    }
    use.labels.add(label);
  };
  const addPropImages = (sceneId: string, props: Scene['props'], prefix = '') => props?.forEach((prop) => {
    const label = `${prefix}${prop.name || 'Imagen de objeto'}`;
    addUse(sceneId, prop.assetUrl, 700, label);
    if (!prop.visualStateId) return;
    const asset = campaign.propAssets?.find((item) => item.id === prop.assetId);
    const visualState = asset?.visualStates?.find((state) => state.id === prop.visualStateId);
    addUse(sceneId, visualState?.assetUrl, 700, `${label} — ${visualState?.name || 'estado visual'}`);
  });
  const addCharacterImages = (sceneId: string, characters: Scene['activeCharacters'], prefix = '') => characters?.forEach((character) => {
    const label = `${prefix}${character.name || 'Personaje'}`;
    addUse(sceneId, character.avatarUrl, 700, `${label} — retrato`);
    addUse(sceneId, character.revelation?.silhouetteUrl, 700, `${label} — silueta`);
    const sourceCharacter = character.characterId
      ? campaign.characters.find((item) => item.id === character.characterId)
      : undefined;
    if (character.activeExpression) {
      addUse(sceneId, sourceCharacter?.expressions?.[character.activeExpression], 700, `${label} — expresión`);
    }
    if (character.visualStateId) {
      const visualState = sourceCharacter?.visualStates?.find((state) => state.id === character.visualStateId);
      addUse(sceneId, visualState?.assetUrl, 700, `${label} — ${visualState?.name || 'estado visual'}`);
    }
  });
  const addSceneImages = (scene: Scene) => {
    addUse(scene.id, scene.backgroundUrl, 1200, 'Fondo de escena');
    addUse(scene.id, scene.videoPosterUrl, 700, 'Póster de video');
    addUse(scene.id, scene.videoConfig?.videoPosterUrl, 700, 'Póster de video');
    addPropImages(scene.id, scene.props);
    addCharacterImages(scene.id, scene.activeCharacters);
    if (scene.activeCharacters === undefined) {
      scene.suggestedNpcIds?.forEach((characterId) => {
        const character = campaign.characters.find((item) => item.id === characterId);
        addUse(scene.id, character?.defaultAvatarUrl, 700, `${character?.name || 'Personaje'} — retrato`);
      });
    }
    scene.variants?.forEach((variant) => {
      const prefix = `${variant.name || 'Variante'}: `;
      addUse(scene.id, variant.backgroundUrl, 1200, `${prefix}fondo`);
      addPropImages(scene.id, variant.props, prefix);
      addCharacterImages(scene.id, variant.activeCharacters, prefix);
      if (variant.activeCharacters === undefined && scene.activeCharacters === undefined) {
        scene.suggestedNpcIds?.forEach((characterId) => {
          const character = campaign.characters.find((item) => item.id === characterId);
          addUse(scene.id, character?.defaultAvatarUrl, 700, `${prefix}${character?.name || 'Personaje'} — retrato`);
        });
      }
    });
  };
  campaign.scenes.forEach(addSceneImages);

  if (usesByUrl.size === 0) return {};
  const referencedUrls = new Set(usesByUrl.keys());
  const assets = await db.assets.where('type').equals('image').filter((asset) => Boolean(
    referencedUrls.has(asset.dataUrl)
    || (asset.originalDataUrl && referencedUrls.has(asset.originalDataUrl))
    || (asset.thumbnailUrl && referencedUrls.has(asset.thumbnailUrl))
  )).toArray();
  const assetsByReference = new Map<string, StoredAsset[]>();
  assets.forEach((asset) => {
    [asset.dataUrl, asset.originalDataUrl, asset.thumbnailUrl].forEach((url) => {
      if (!url || !referencedUrls.has(url)) return;
      const matches = assetsByReference.get(url) || [];
      matches.push(asset);
      assetsByReference.set(url, matches);
    });
  });

  const issues: Record<string, { count: number; references: string[] }> = {};
  const measuredDimensions = new Map<string, Promise<{ width: number; height: number } | undefined>>();
  const getAssetDimensions = (asset: StoredAsset, usesOriginal: boolean) => {
    const existing = usesOriginal
      ? asset.sourceDimensions || (asset.isOriginalFile ? asset.dimensions : undefined)
      : asset.dimensions;
    if (existing) return Promise.resolve(existing);
    const dimensionKey = `${asset.id}:${usesOriginal ? 'source' : 'optimized'}`;
    const cached = measuredDimensions.get(dimensionKey);
    if (cached) return cached;
    const dataUrl = usesOriginal ? asset.originalDataUrl || (asset.isOriginalFile ? asset.dataUrl : undefined) : asset.dataUrl;
    if (!dataUrl) return Promise.resolve(undefined);
    const measurement = readImageDimensions(dataUrl).then(async (dimensions) => {
      if (!dimensions) return undefined;
      await db.assets.update(asset.id, usesOriginal ? { sourceDimensions: dimensions } : { dimensions }).catch(() => {});
      return dimensions;
    });
    measuredDimensions.set(dimensionKey, measurement);
    return measurement;
  };
  const references = Array.from(usesByUrl.entries());
  const batchSize = 8;
  for (let offset = 0; offset < references.length; offset += batchSize) {
    const batch = references.slice(offset, offset + batchSize);
    const results = await Promise.all(batch.map(async ([url, uses]) => {
      const matches = Array.from(new Map((assetsByReference.get(url) || []).map((asset) => [asset.id, asset])).values());
      if (matches.length === 0) return null;
      const resolvedDimensions = await Promise.all(matches.map((asset) => {
        const usesOriginal = url === asset.originalDataUrl || Boolean(asset.isOriginalFile && url === asset.dataUrl);
        return getAssetDimensions(asset, usesOriginal);
      }));
      const resolutions = resolvedDimensions.filter((dimensions): dimensions is { width: number; height: number } => Boolean(dimensions));
      if (resolutions.length !== matches.length) return null;
      const resolutionKeys = new Set(resolutions.map((dimensions) => `${dimensions.width}x${dimensions.height}`));
      if (resolutionKeys.size > 1) return null;
      return { uses, longestSide: Math.max(resolutions[0].width, resolutions[0].height) };
    }));
    results.forEach((result) => {
      if (!result) return;
      result.uses.forEach(({ sceneId, threshold, labels }) => {
        if (result.longestSide >= threshold) return;
        const issue = issues[sceneId] || { count: 0, references: [] };
        issue.count += 1;
        labels.forEach((label) => {
          const reference = `${label} (${result.longestSide} px; mínimo recomendado: ${threshold} px)`;
          if (!issue.references.includes(reference)) issue.references.push(reference);
        });
        issues[sceneId] = issue;
      });
    });
  }
  return issues;
}
