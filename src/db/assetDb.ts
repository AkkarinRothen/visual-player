import type {
  BiomeSoundProfile,
  CampaignRecap,
  CinematicMacro,
  HandoutState,
  GameSession,
  DisplayState,
  MissingAssetInfo,
  ExportPreflightReport,
  Character,
  CharacterOnScreen,
  SavedConversation,
  SceneCompositionPreset,
  Scene,
  PresetDependencyReport,
  VisualResourcePack,
  InstalledResourcePack,
} from '../types';
import { db } from './index';
import { generateId } from './dbUtils';

export interface StoredAsset {
  id: string;
  name: string;
  type: 'image' | 'audio' | 'video';
  dataUrl: string;
  thumbnailUrl?: string;
  originalDataUrl?: string;
  isOriginalFile?: boolean;
  originalSize?: number;
  optimizedSize?: number;
  sourceDimensions?: { width: number; height: number };
  sha256?: string;
  dimensions?: { width: number; height: number };
  durationSeconds?: number;
  posterAssetId?: string;
  posterDataUrl?: string;
  createdAt: number;
  originUrl?: string;
  refCount?: number;
  packId?: string;
  packName?: string;
  category?: 'token' | 'background' | 'prop' | 'character' | 'asset';
  tags?: string[];
}

export interface AssetDependencyItem {
  url: string;
  context: string;
  type: 'image' | 'audio' | 'video';
}

const isCryptographicSha256 = (value?: string): value is string => Boolean(value && /^[a-f0-9]{64}$/i.test(value));

/**
 * Registra o reutiliza un asset inmutable. Si ya existe un asset con el mismo dataUrl o originUrl,
 * incrementa su contador de referencias y lo reutiliza sin duplicar espacio.
 */
export async function registerImmutableAsset(
  name: string,
  type: 'image' | 'audio' | 'video',
  dataUrl: string,
  originUrl?: string
): Promise<StoredAsset> {
  let existing: StoredAsset | undefined;
  if (originUrl) {
    existing = await db.assets.where('originUrl').equals(originUrl).first();
  }
  if (!existing) {
    existing = await db.assets.filter((a) => a.dataUrl === dataUrl).first();
  }
  if (existing) {
    const updated: StoredAsset = {
      ...existing,
      refCount: (existing.refCount || 1) + 1,
      isOriginalFile: existing.isOriginalFile || (
        existing.dataUrl === dataUrl && type === 'image' && dataUrl.startsWith('data:image/')
      ),
    };
    await db.assets.put(updated);
    return updated;
  }
  const asset: StoredAsset = {
    id: generateId('asset'),
    name,
    type,
    dataUrl,
    isOriginalFile: type === 'image' && dataUrl.startsWith('data:image/'),
    originUrl,
    refCount: 1,
    createdAt: Date.now(),
  };
  await db.assets.put(asset);
  return asset;
}

/**
 * Registra o reutiliza un asset optimizado con soporte para miniaturas, hash SHA-256 y deduplicación.
 */
export async function registerOptimizedAsset(params: {
  name: string;
  type: 'image' | 'audio' | 'video';
  dataUrl: string;
  thumbnailUrl?: string;
  originalDataUrl?: string;
  isOriginalFile?: boolean;
  originalSize?: number;
  optimizedSize?: number;
  sourceDimensions?: { width: number; height: number };
  sha256?: string;
  dimensions?: { width: number; height: number };
  durationSeconds?: number;
  posterAssetId?: string;
  posterDataUrl?: string;
  originUrl?: string;
}): Promise<StoredAsset> {
  let existing: StoredAsset | undefined;
  const cryptographicSha256 = isCryptographicSha256(params.sha256) ? params.sha256 : undefined;
  const hasCryptographicSha256 = Boolean(cryptographicSha256);
  if (cryptographicSha256) {
    existing = await db.assets.where('sha256').equals(cryptographicSha256).filter((asset) => asset.type === params.type).first();
  }
  if (!existing && params.originUrl) {
    existing = await db.assets.where('originUrl').equals(params.originUrl).first();
  }
  if (!existing) {
    existing = await db.assets.filter((a) => a.dataUrl === params.dataUrl).first();
  }

  if (existing) {
    const existingMaxSide = Math.max(existing.dimensions?.width || 0, existing.dimensions?.height || 0);
    const incomingMaxSide = Math.max(params.dimensions?.width || 0, params.dimensions?.height || 0);
    const storedOnlyThumbnail = Boolean(
      existing.thumbnailUrl
      && existing.dataUrl === existing.thumbnailUrl
      && params.dataUrl !== existing.dataUrl
      && params.dataUrl !== params.thumbnailUrl
    );
    const hasHigherQualityRendition = Boolean(
      hasCryptographicSha256
      && existing.sha256 === cryptographicSha256
      && (
        incomingMaxSide > existingMaxSide
        || (params.isOriginalFile && !existing.isOriginalFile)
        || storedOnlyThumbnail
      )
    );
    const updated: StoredAsset = {
      ...existing,
      refCount: (existing.refCount || 1) + 1,
      dataUrl: hasHigherQualityRendition ? params.dataUrl : existing.dataUrl,
      thumbnailUrl: hasHigherQualityRendition
        ? params.thumbnailUrl || existing.thumbnailUrl
        : existing.thumbnailUrl || params.thumbnailUrl,
      originalDataUrl: existing.originalDataUrl || params.originalDataUrl,
      isOriginalFile: hasHigherQualityRendition
        ? Boolean(params.isOriginalFile)
        : existing.isOriginalFile || params.isOriginalFile,
      originalSize: existing.originalSize || params.originalSize,
      optimizedSize: hasHigherQualityRendition
        ? params.optimizedSize || existing.optimizedSize
        : existing.optimizedSize || params.optimizedSize,
      sourceDimensions: hasHigherQualityRendition
        ? params.sourceDimensions || existing.sourceDimensions
        : existing.sourceDimensions || params.sourceDimensions,
      sha256: cryptographicSha256 || existing.sha256 || params.sha256,
      dimensions: hasHigherQualityRendition
        ? params.dimensions || existing.dimensions
        : existing.dimensions || params.dimensions,
      durationSeconds: existing.durationSeconds || params.durationSeconds,
      posterAssetId: existing.posterAssetId || params.posterAssetId,
      posterDataUrl: existing.posterDataUrl || params.posterDataUrl,
    };
    await db.assets.put(updated);
    return updated;
  }

  const asset: StoredAsset = {
    id: generateId('asset'),
    name: params.name,
    type: params.type,
    dataUrl: params.dataUrl,
    thumbnailUrl: params.thumbnailUrl,
    originalDataUrl: params.originalDataUrl,
    isOriginalFile: params.isOriginalFile,
    originalSize: params.originalSize,
    optimizedSize: params.optimizedSize,
    sourceDimensions: params.sourceDimensions,
    sha256: params.sha256,
    dimensions: params.dimensions,
    durationSeconds: params.durationSeconds,
    posterAssetId: params.posterAssetId,
    posterDataUrl: params.posterDataUrl,
    originUrl: params.originUrl,
    refCount: 1,
    createdAt: Date.now(),
  };
  await db.assets.put(asset);
  return asset;
}

/**
 * Inspecciona exhaustivamente una GameSession para encontrar todas las URLs de fondos,
 * retratos, expresiones, estados visuales, props, handouts y audios requeridos.
 */
export function scanSessionAssetDependencies(session: GameSession): AssetDependencyItem[] {
  const map = new Map<string, AssetDependencyItem>();

  const add = (url: string | undefined | null, context: string, type: 'image' | 'audio') => {
    if (!url || typeof url !== 'string' || !url.trim()) return;
    const trimmed = url.trim();
    if (!map.has(trimmed)) {
      map.set(trimmed, { url: trimmed, context, type });
    }
  };

  const scanState = (state: DisplayState | null, prefix: string) => {
    if (!state) return;
    add(state.backgroundUrl, `${prefix}: Fondo "${state.sceneName || 'Escena'}"`, 'image');
    add(state.ambientAudioUrl, `${prefix}: Audio ambiental`, 'audio');
    if (state.lastSfx?.audioUrl) {
      add(state.lastSfx.audioUrl, `${prefix}: SFX "${state.lastSfx.type}"`, 'audio');
    }
    state.characters?.forEach((c: any) => {
      add(c.avatarUrl, `${prefix}: Avatar de "${c.name}"`, 'image');
      if (c.expressions) {
        Object.entries(c.expressions).forEach(([exp, url]) => {
          add(url as string, `${prefix}: Expresión [${exp}] de "${c.name}"`, 'image');
        });
      }
      if (c.visualStates) {
        c.visualStates.forEach((v: any) => {
          add(v.assetUrl, `${prefix}: Estado [${v.name}] de "${c.name}"`, 'image');
        });
      }
    });
    state.props?.forEach((p: any) => {
      add(p.customUrl, `${prefix}: Prop personalizado "${p.name}"`, 'image');
      if (p.visualStates) {
        p.visualStates.forEach((v: any) => {
          add(v.assetUrl, `${prefix}: Estado [${v.name}] de prop "${p.name}"`, 'image');
        });
      }
    });
    const anyState = state as any;
    if (anyState.handoutState) {
      add(anyState.handoutState.imageUrl, `${prefix}: Handout "${anyState.handoutState.title}"`, 'image');
      anyState.handoutState.pages?.forEach((page: any, i: number) => {
        add(page.imageUrl, `${prefix}: Handout "${anyState.handoutState?.title}" Pág ${i + 1}`, 'image');
      });
    }
    if (anyState.cinematicDialogue?.avatarUrl) {
      add(anyState.cinematicDialogue.avatarUrl, `${prefix}: Avatar de diálogo "${anyState.cinematicDialogue.speakerName || 'Voz'}"`, 'image');
    }
  };

  scanState(session.stagedState, 'Borrador');
  scanState(session.liveState, 'En Vivo');

  // Escenas congeladas
  session.frozenScenes?.forEach((sc) => {
    add(sc.backgroundUrl, `Escena congelada: Fondo "${sc.name}"`, 'image');
    add(sc.ambientAudioUrl, `Escena congelada: Audio de "${sc.name}"`, 'audio');
    sc.variants?.forEach((v) => {
      add(v.backgroundUrl, `Variante "${v.name}" de escena "${sc.name}"`, 'image');
      add(v.ambientAudioUrl, `Audio variante "${v.name}" de "${sc.name}"`, 'audio');
    });
    sc.props?.forEach((p: any) => {
      add(p.customUrl, `Prop en escena congelada "${sc.name}"`, 'image');
      if (p.visualStates) {
        p.visualStates.forEach((v: any) => {
          add(v.assetUrl, `Estado prop "${p.name}" en escena "${sc.name}"`, 'image');
        });
      }
    });
  });

  // Personajes congelados
  session.frozenCharacters?.forEach((ch) => {
    add(ch.defaultAvatarUrl, `Personaje congelado: Avatar de "${ch.name}"`, 'image');
    if (ch.expressions) {
      Object.entries(ch.expressions).forEach(([exp, url]) => {
        add(url, `Expresión [${exp}] de personaje "${ch.name}"`, 'image');
      });
    }
    ch.visualStates?.forEach((v) => {
      add(v.assetUrl, `Estado [${v.name}] de personaje "${ch.name}"`, 'image');
    });
  });

  return Array.from(map.values());
}

/**
 * Intenta descargar todas las URLs remotas (http/https) de las dependencias
 * convirtiéndolas a DataURL y almacenándolas en el registro de assets inmutables.
 */
export async function downloadExternalAssetsForSession(
  dependencies: AssetDependencyItem[],
  onProgress?: (current: number, total: number, currentItem: AssetDependencyItem) => void
): Promise<ExportPreflightReport> {
  const allStored = await db.assets.toArray();
  const storedByUrl = new Map<string, StoredAsset>();
  for (const a of allStored) {
    storedByUrl.set(a.id, a);
    storedByUrl.set(a.dataUrl, a);
    if (a.originUrl) storedByUrl.set(a.originUrl, a);
  }

  const missing: MissingAssetInfo[] = [];
  let readyLocalCount = 0;
  let downloadedCount = 0;

  for (let i = 0; i < dependencies.length; i++) {
    const item = dependencies[i];
    onProgress?.(i + 1, dependencies.length, item);

    if (item.url.startsWith('data:')) {
      readyLocalCount++;
      continue;
    }

    const existing = storedByUrl.get(item.url);
    if (existing) {
      readyLocalCount++;
      continue;
    }

    if (item.url.startsWith('http://') || item.url.startsWith('https://')) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(item.url, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (!res.ok) {
          missing.push({
            url: item.url,
            context: item.context,
            assetType: item.type,
            errorReason: `HTTP ${res.status}: ${res.statusText}`,
          });
          continue;
        }

        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        const assetName = item.context.slice(0, 40);
        const saved = await registerImmutableAsset(assetName, item.type, dataUrl, item.url);
        storedByUrl.set(item.url, saved);
        downloadedCount++;
      } catch (err: any) {
        missing.push({
          url: item.url,
          context: item.context,
          assetType: item.type,
          errorReason: err?.message || 'Error de red o CORS al descargar',
        });
      }
    } else {
      missing.push({
        url: item.url,
        context: item.context,
        assetType: item.type,
        errorReason: 'Ruta no válida o inaccesible sin conexión',
      });
    }
  }

  return {
    totalAssets: dependencies.length,
    readyLocalCount,
    downloadedCount,
    missing,
    canExportOfflineComplete: missing.length === 0,
  };
}

/**
 * Analiza las dependencias de una pieza/preset reutilizable (fondo, personajes, props, música, luces).
 * Distingue:
 * - included: ya incrustado (dataUrl o blob local).
 * - already_available: presente en el almacén de activos locales (db.assets).
 * - missing: recurso externo no cacheado.
 * Además, analiza coincidencias con la campaña de destino (por ID y por nombre) para evitar colisiones.
 */
export async function scanPresetDependencies(
  preset: SceneCompositionPreset,
  targetCampaignId?: string
): Promise<PresetDependencyReport> {
  const items: AssetDependencyItem[] = [];

  if (preset.backgroundUrl) {
    items.push({ url: preset.backgroundUrl, context: `Fondo Preset: ${preset.name}`, type: 'image' });
  }

  for (const c of preset.characters || []) {
    if (c.avatarUrl) {
      items.push({ url: c.avatarUrl, context: `Personaje Preset: ${c.name}`, type: 'image' });
    }
  }

  for (const p of preset.props || []) {
    if (p.assetUrl) {
      items.push({ url: p.assetUrl, context: `Accesorio Preset: ${p.name}`, type: 'image' });
    }
  }

  if (preset.ambientAudioUrl) {
    items.push({ url: preset.ambientAudioUrl, context: `Audio Ambiente Preset: ${preset.name}`, type: 'audio' });
  }

  for (const it of preset.interactions || []) {
    for (const tr of it.transitions || []) {
      if (tr.sfxAudioUrl) {
        items.push({ url: tr.sfxAudioUrl, context: `SFX Interacción: ${tr.label}`, type: 'audio' });
      }
    }
  }

  let includedCount = 0;
  let alreadyAvailableCount = 0;
  const missing: MissingAssetInfo[] = [];

  for (const item of items) {
    if (item.url.startsWith('data:') || item.url.startsWith('blob:')) {
      includedCount++;
    } else {
      const stored =
        (await db.assets.where('originUrl').equals(item.url).first()) ??
        (await db.assets.filter((a) => a.dataUrl === item.url).first());
      if (stored) {
        alreadyAvailableCount++;
      } else {
        missing.push({
          url: item.url,
          context: item.context,
          assetType: item.type,
          errorReason: 'Recurso remoto no disponible localmente en este dispositivo',
        });
      }
    }
  }

  // Coincidencias con campaña de destino si se especificó
  const characterResolutions: PresetDependencyReport['characterResolutions'] = [];
  let conversationResolution: PresetDependencyReport['conversationResolution'] = undefined;

  if (targetCampaignId) {
    const targetCampaign = await db.campaigns.get(targetCampaignId);
    if (targetCampaign) {
      const campaignChars = targetCampaign.characters || [];
      for (const pc of preset.characters || []) {
        const exactMatch = campaignChars.find((c) => c.id === pc.characterId);
        if (exactMatch) {
          characterResolutions.push({
            presetCharacterId: pc.characterId || pc.name,
            name: pc.name,
            matchedCampaignCharacterId: exactMatch.id,
            matchType: 'exact_id',
          });
        } else {
          const nameMatch = campaignChars.find((c) => c.name.toLowerCase() === pc.name.toLowerCase());
          if (nameMatch) {
            characterResolutions.push({
              presetCharacterId: pc.characterId || pc.name,
              name: pc.name,
              matchedCampaignCharacterId: nameMatch.id,
              matchType: 'name_match',
            });
          } else {
            characterResolutions.push({
              presetCharacterId: pc.characterId || pc.name,
              name: pc.name,
              matchType: 'none',
            });
          }
        }
      }

      if (preset.linkedConversation) {
        const convs = targetCampaign.savedConversations || [];
        const exactConv = convs.find((cv) => cv.id === preset.linkedConversation?.id);
        if (exactConv) {
          conversationResolution = {
            presetConversationId: preset.linkedConversation.id,
            title: preset.linkedConversation.title,
            matchedCampaignConversationId: exactConv.id,
            matchType: 'exact_id',
          };
        } else {
          const titleConv = convs.find((cv) => cv.title.toLowerCase() === preset.linkedConversation?.title.toLowerCase());
          if (titleConv) {
            conversationResolution = {
              presetConversationId: preset.linkedConversation.id,
              title: preset.linkedConversation.title,
              matchedCampaignConversationId: titleConv.id,
              matchType: 'title_match',
            };
          } else {
            conversationResolution = {
              presetConversationId: preset.linkedConversation.id,
              title: preset.linkedConversation.title,
              matchType: 'none',
            };
          }
        }
      }
    }
  }

  return {
    totalAssets: items.length,
    includedCount,
    alreadyAvailableCount,
    missing,
    isFullySelfContained: missing.length === 0,
    characterResolutions,
    conversationResolution,
  };
}

/**
 * Convierte una URL blob: efímera en una DataURL base64 persistente para exportación e importación segura.
 */
export async function convertBlobUrlToDataUrl(blobUrl: string): Promise<string> {
  if (!blobUrl || !blobUrl.startsWith('blob:')) return blobUrl;
  try {
    const response = await fetch(blobUrl);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    // Si el blob del navegador expiró o en entorno sin servidor de blobs,
    // garantizamos que jamás se devuelva una URL blob: efímera en la exportación
    const encoded = typeof btoa !== 'undefined' ? btoa(blobUrl) : Buffer.from(blobUrl).toString('base64');
    return `data:application/octet-stream;base64,${encoded}`;
  }
}

/**
 * Realiza una auditoría exhaustiva del almacenamiento de recursos en db.assets.
 * Inspecciona campañas, sesiones (activas y en papelera), plantillas, presets y checkpoints.
 */
export async function calculateStorageAudit(): Promise<import('../types').StorageAuditReport> {
  const allStored = await db.assets.toArray();
  const allCampaigns = await db.campaigns.toArray();
  const allSessions = await db.sessions.toArray();
  const allTemplates = await db.sessionTemplates.toArray();
  const allPresets = await db.scenePresets.toArray();
  const allCheckpoints = await db.checkpoints.toArray();
  const installedPacks = await db.resourcePacks.toArray();
  const installedPackIds = new Set(installedPacks.map((pack) => pack.id));

  const activeUrls = new Set<string>();
  const retainedTrashOrCpUrls = new Set<string>();
  const activeAssetIds = new Set<string>();
  const retainedAssetIds = new Set<string>();
  const addPropAssets = (prop: { assetUrl?: string; assetId?: string; customUrl?: string }, targetUrls: Set<string>, targetAssetIds: Set<string>) => {
    if (prop.assetUrl) targetUrls.add(prop.assetUrl);
    if (prop.customUrl) targetUrls.add(prop.customUrl);
    if (prop.assetId) targetAssetIds.add(prop.assetId);
  };
  const addCharacterAssets = (character: Character, targetSet: Set<string>) => {
    if (character.defaultAvatarUrl) targetSet.add(character.defaultAvatarUrl);
    Object.values(character.expressions || {}).forEach((url) => url && targetSet.add(url));
    character.visualStates?.forEach((state) => state.assetUrl && targetSet.add(state.assetUrl));
  };
  const addOnScreenCharacterAssets = (character: CharacterOnScreen, targetSet: Set<string>) => {
    if (character.avatarUrl) targetSet.add(character.avatarUrl);
    if (character.revelation?.silhouetteUrl) targetSet.add(character.revelation.silhouetteUrl);
    const legacyCharacter = character as CharacterOnScreen & { expressions?: Record<string, string>; visualStates?: { assetUrl: string }[] };
    Object.values(legacyCharacter.expressions || {}).forEach((url) => url && targetSet.add(url));
    legacyCharacter.visualStates?.forEach((state) => state.assetUrl && targetSet.add(state.assetUrl));
  };
  const addHandoutAssets = (handout: HandoutState, targetSet: Set<string>) => {
    if (handout.imageUrl) targetSet.add(handout.imageUrl);
    handout.pages?.forEach((page) => page.imageUrl && targetSet.add(page.imageUrl));
  };
  const addConversationAssets = (conversation: SavedConversation, targetSet: Set<string>) => {
    conversation.lines?.forEach((line) => line.avatarUrl && targetSet.add(line.avatarUrl));
  };
  const addMacroAssets = (macro: CinematicMacro, targetSet: Set<string>) => {
    macro.charactersToAdd?.forEach((character) => addOnScreenCharacterAssets(character, targetSet));
    macro.steps?.forEach((step) => {
      if (step.backgroundUrl) targetSet.add(step.backgroundUrl);
      if (step.ambientAudioUrl) targetSet.add(step.ambientAudioUrl);
      if (step.sfxAudioUrl) targetSet.add(step.sfxAudioUrl);
      if (step.dialogueAvatarUrl) targetSet.add(step.dialogueAvatarUrl);
      step.charactersToAdd?.forEach((character) => addOnScreenCharacterAssets(character, targetSet));
    });
  };
  const addDisplayStateAssets = (state: DisplayState, targetUrls: Set<string>, targetAssetIds: Set<string>) => {
    if (state.backgroundUrl) targetUrls.add(state.backgroundUrl);
    if (state.ambientAudioUrl) targetUrls.add(state.ambientAudioUrl);
    if (state.lastSfx?.audioUrl) targetUrls.add(state.lastSfx.audioUrl);
    if (state.dialogue?.avatarUrl) targetUrls.add(state.dialogue.avatarUrl);
    if (state.cinematicDialogue?.avatarUrl) targetUrls.add(state.cinematicDialogue.avatarUrl);
    state.characters?.forEach((character) => addOnScreenCharacterAssets(character, targetUrls));
    state.combatState?.combatants?.forEach((combatant) => combatant.avatarUrl && targetUrls.add(combatant.avatarUrl));
    state.props?.forEach((prop) => addPropAssets(prop, targetUrls, targetAssetIds));
    if (state.videoConfig?.videoPosterUrl) targetUrls.add(state.videoConfig.videoPosterUrl);
    if (state.videoConfig?.videoAssetId) targetAssetIds.add(state.videoConfig.videoAssetId);
    if (state.videoConfig?.videoPosterAssetId) targetAssetIds.add(state.videoConfig.videoPosterAssetId);
    if (state.videoPlayback?.videoAssetId) targetAssetIds.add(state.videoPlayback.videoAssetId);
    if (state.activeHandout) addHandoutAssets(state.activeHandout, targetUrls);
    state.activeRecap?.slides?.forEach((slide) => slide.imageUrl && targetUrls.add(slide.imageUrl));
  };
  const addSceneAssetUrls = (scene: Scene, targetSet: Set<string>, targetAssetIds: Set<string>) => {
    if (scene.backgroundUrl) targetSet.add(scene.backgroundUrl);
    if (scene.videoPosterUrl) targetSet.add(scene.videoPosterUrl);
    if (scene.videoConfig?.videoPosterUrl) targetSet.add(scene.videoConfig.videoPosterUrl);
    if (scene.videoAssetId) targetAssetIds.add(scene.videoAssetId);
    if (scene.videoPosterAssetId) targetAssetIds.add(scene.videoPosterAssetId);
    if (scene.videoConfig?.videoAssetId) targetAssetIds.add(scene.videoConfig.videoAssetId);
    if (scene.videoConfig?.videoPosterAssetId) targetAssetIds.add(scene.videoConfig.videoPosterAssetId);
    scene.props?.forEach((prop) => addPropAssets(prop, targetSet, targetAssetIds));
    scene.activeCharacters?.forEach((character) => addOnScreenCharacterAssets(character, targetSet));
    if (scene.ambientAudioUrl) targetSet.add(scene.ambientAudioUrl);
    scene.variants?.forEach((variant) => {
      if (variant.backgroundUrl) targetSet.add(variant.backgroundUrl);
      if (variant.ambientAudioUrl) targetSet.add(variant.ambientAudioUrl);
      variant.props?.forEach((prop) => addPropAssets(prop, targetSet, targetAssetIds));
      variant.activeCharacters?.forEach((character) => addOnScreenCharacterAssets(character, targetSet));
    });
    // Images only used by the prepared version must survive a storage clean-up.
    if (scene.preparedState) addSceneAssetUrls(scene.preparedState.values as Scene, targetSet, targetAssetIds);
  };
  const addPresetAssets = (preset: SceneCompositionPreset, targetUrls: Set<string>, targetAssetIds: Set<string>) => {
    if (preset.thumbnailUrl) targetUrls.add(preset.thumbnailUrl);
    if (preset.backgroundUrl) targetUrls.add(preset.backgroundUrl);
    preset.characters?.forEach((character) => character.avatarUrl && targetUrls.add(character.avatarUrl));
    preset.props?.forEach((prop) => addPropAssets(prop, targetUrls, targetAssetIds));
    if (preset.ambientAudioUrl) targetUrls.add(preset.ambientAudioUrl);
    if (preset.linkedConversation) addConversationAssets(preset.linkedConversation, targetUrls);
    if (preset.sceneSnapshot) addSceneAssetUrls(preset.sceneSnapshot, targetUrls, targetAssetIds);
  };
  const addRecapAssets = (recap: CampaignRecap, targetSet: Set<string>) => {
    recap.slides?.forEach((slide) => slide.imageUrl && targetSet.add(slide.imageUrl));
  };

  // 1. URLs en campañas
  for (const c of allCampaigns) {
    c.characters?.forEach((character) => addCharacterAssets(character, activeUrls));
    c.scenes?.forEach((scene) => addSceneAssetUrls(scene, activeUrls, activeAssetIds));
    c.savedHandouts?.forEach((handout) => addHandoutAssets(handout, activeUrls));
    c.customSfx?.forEach((track) => track.audioUrl && activeUrls.add(track.audioUrl));
    c.macros?.forEach((macro) => addMacroAssets(macro, activeUrls));
    c.encounters?.forEach((encounter) => encounter.combatants?.forEach((combatant) => combatant.avatarUrl && activeUrls.add(combatant.avatarUrl)));
    c.propAssets?.forEach((prop) => {
      if (prop.assetUrl) activeUrls.add(prop.assetUrl);
      prop.visualStates?.forEach((state) => state.assetUrl && activeUrls.add(state.assetUrl));
    });
    c.savedCompositions?.forEach((preset) => addPresetAssets(
      preset,
      preset.isDeleted ? retainedTrashOrCpUrls : activeUrls,
      preset.isDeleted ? retainedAssetIds : activeAssetIds,
    ));
    c.savedConversations?.forEach((conversation) => addConversationAssets(conversation, activeUrls));
    if (c.savedRecap) addRecapAssets(c.savedRecap, activeUrls);
    c.soundboardBanks?.forEach((bank) => bank.pads?.forEach((pad) => pad.audioUrl && activeUrls.add(pad.audioUrl)));
    c.biomeProfiles?.forEach((profile: BiomeSoundProfile) => {
      Object.values(profile.situations).forEach((layer) => {
        if (layer.musicUrl) activeUrls.add(layer.musicUrl);
        if (layer.ambientUrl) activeUrls.add(layer.ambientUrl);
      });
    });
  }

  // 2. URLs en plantillas y presets
  for (const t of allTemplates) {
    const targetUrls = t.isDeleted ? retainedTrashOrCpUrls : activeUrls;
    const targetIds = t.isDeleted ? retainedAssetIds : activeAssetIds;
    addDisplayStateAssets(t.stagedState, targetUrls, targetIds);
    t.frozenScenes?.forEach((scene) => addSceneAssetUrls(scene, targetUrls, targetIds));
    t.frozenCharacters?.forEach((character) => addCharacterAssets(character, targetUrls));
    t.frozenConversations?.forEach((conversation) => addConversationAssets(conversation, targetUrls));
    t.frozenHandouts?.forEach((handout) => addHandoutAssets(handout, targetUrls));
    t.frozenMacros?.forEach((macro) => addMacroAssets(macro, targetUrls));
  }
  for (const p of allPresets) {
    addPresetAssets(p, p.isDeleted ? retainedTrashOrCpUrls : activeUrls, p.isDeleted ? retainedAssetIds : activeAssetIds);
  }

  // 3. URLs en sesiones
  for (const s of allSessions) {
    const targetSet = s.isDeleted ? retainedTrashOrCpUrls : activeUrls;
    const targetIds = s.isDeleted ? retainedAssetIds : activeAssetIds;
    [s.stagedState, s.liveState, s.initialBaselineConfig?.state].forEach((state) => {
      if (state) addDisplayStateAssets(state, targetSet, targetIds);
    });
    s.frozenScenes?.forEach((sc) => {
      addSceneAssetUrls(sc, targetSet, targetIds);
    });
    s.frozenCharacters?.forEach((character) => addCharacterAssets(character, targetSet));
    s.frozenConversations?.forEach((conversation) => addConversationAssets(conversation, targetSet));
    s.frozenHandouts?.forEach((handout) => addHandoutAssets(handout, targetSet));
    s.frozenMacros?.forEach((macro) => addMacroAssets(macro, targetSet));
  }

  // 4. URLs en checkpoints
  for (const cp of allCheckpoints) {
    addDisplayStateAssets(cp.state, retainedTrashOrCpUrls, retainedAssetIds);
    if (cp.previewThumbnailUrl) retainedTrashOrCpUrls.add(cp.previewThumbnailUrl);
  }

  const getStoredAssetUrls = (asset: StoredAsset) => Array.from(new Set([
    asset.dataUrl,
    asset.originalDataUrl,
    asset.thumbnailUrl,
    asset.posterDataUrl,
  ].filter((url): url is string => Boolean(url))));
  const hasReferenceToAssetUrls = (asset: StoredAsset, urlSet: Set<string>) =>
    getStoredAssetUrls(asset).some((url) => urlSet.has(url))
      || Boolean(asset.originUrl && urlSet.has(asset.originUrl));

  // A referenced video may point to a separate poster asset by ID.
  for (const asset of allStored) {
    const isActive = activeAssetIds.has(asset.id)
      || (asset.packId ? installedPackIds.has(asset.packId) : false)
      || hasReferenceToAssetUrls(asset, activeUrls);
    if (isActive && asset.posterAssetId) activeAssetIds.add(asset.posterAssetId);
    else if (!isActive && asset.posterAssetId && (
      retainedAssetIds.has(asset.id)
      || hasReferenceToAssetUrls(asset, retainedTrashOrCpUrls)
    )) retainedAssetIds.add(asset.posterAssetId);
  }

  let totalSizeBytes = 0;
  let inUseCount = 0;
  let retainedInTrashOrCheckpointsCount = 0;
  const orphanAssetIds: string[] = [];
  const orphanAssets: Array<{ id: string; name: string; type: StoredAsset['type']; sizeBytes: number }> = [];
  let reclaimableBytes = 0;
  const breakdown = {
    images: { count: 0, bytes: 0 },
    videos: { count: 0, bytes: 0 },
    audio: { count: 0, bytes: 0 },
  };

  for (const asset of allStored) {
    const bytes = getStoredAssetUrls(asset).reduce((total, url) => total + Math.round((url.length * 3) / 4), 0);
    totalSizeBytes += bytes;

    if (asset.type === 'image') {
      breakdown.images.count++;
      breakdown.images.bytes += bytes;
    } else if (asset.type === 'video') {
      breakdown.videos.count++;
      breakdown.videos.bytes += bytes;
    } else {
      breakdown.audio.count++;
      breakdown.audio.bytes += bytes;
    }

    const isInActive = activeAssetIds.has(asset.id)
      || (asset.packId ? installedPackIds.has(asset.packId) : false)
      || hasReferenceToAssetUrls(asset, activeUrls);
    const isInRetained = retainedAssetIds.has(asset.id)
      || hasReferenceToAssetUrls(asset, retainedTrashOrCpUrls);

    if (isInActive) {
      inUseCount++;
    } else if (isInRetained) {
      retainedInTrashOrCheckpointsCount++;
    } else {
      orphanAssetIds.push(asset.id);
      orphanAssets.push({ id: asset.id, name: asset.name || 'Recurso sin nombre', type: asset.type, sizeBytes: bytes });
      reclaimableBytes += bytes;
    }
  }

  const formatBytes = (b: number) => {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  };

  return {
    totalAssets: allStored.length,
    totalSizeBytes,
    totalSizeFormatted: formatBytes(totalSizeBytes),
    inUseCount,
    retainedInTrashOrCheckpointsCount,
    orphanCount: orphanAssetIds.length,
    orphanAssetIds,
    orphanAssets,
    reclaimableBytes,
    reclaimableFormatted: formatBytes(reclaimableBytes),
    breakdownByType: breakdown,
  };
}

/**
 * Elimina de db.assets únicamente los archivos huérfanos que no tienen referencias
 * en ninguna campaña, sesión, plantilla, preset ni checkpoint histórico.
 */
export async function purgeOrphanAssets(assetIds?: string[]): Promise<{ purgedCount: number; reclaimedBytes: number }> {
  const audit = await calculateStorageAudit();
  const candidates = assetIds === undefined
    ? audit.orphanAssetIds
    : audit.orphanAssetIds.filter((id) => assetIds.includes(id));
  if (candidates.length === 0) {
    return { purgedCount: 0, reclaimedBytes: 0 };
  }

  const reclaimableBytes = audit.orphanAssets
    .filter((asset) => candidates.includes(asset.id))
    .reduce((total, asset) => total + asset.sizeBytes, 0);
  await db.assets.bulkDelete(candidates);
  return {
    purgedCount: candidates.length,
    reclaimedBytes: reclaimableBytes,
  };
}

/**
 * Importa un paquete de recursos (.vppack) en IndexedDB.
 * Registra los activos con su respectivo packId y guarda la ficha del paquete.
 */
export async function importResourcePack(
  pack: VisualResourcePack,
  onProgress?: (current: number, total: number) => void
): Promise<InstalledResourcePack> {
  if (!pack || pack.type !== 'visual_resource_pack' || !Array.isArray(pack.assets)) {
    throw new Error('El archivo no es un paquete de recursos válido de Visual Player (.vppack)');
  }

  // Si ya existía una versión anterior del mismo pack, limpiamos sus assets previos
  const existing = await db.resourcePacks.get(pack.id);
  if (existing) {
    const oldAssets = await db.assets.where('packId').equals(pack.id).toArray();
    if (oldAssets.length > 0) {
      await db.assets.bulkDelete(oldAssets.map((a) => a.id));
    }
  }

  const total = pack.assets.length;
  let calculatedSize = 0;
  const CHUNK_SIZE = 15;

  // Procesamos e insertamos en lotes para no saturar memoria ni bloquear el hilo de ejecución
  for (let offset = 0; offset < total; offset += CHUNK_SIZE) {
    const chunkEnd = Math.min(offset + CHUNK_SIZE, total);
    const chunkAssets: StoredAsset[] = [];

    for (let i = offset; i < chunkEnd; i++) {
      const a = pack.assets[i];
      const optimizedSize = a.optimizedSize ?? (a.dataUrl ? Math.round((a.dataUrl.length * 3) / 4) : 0);
      const originalSize = a.originalSize ?? (a.originalDataUrl ? Math.round((a.originalDataUrl.length * 3) / 4) : 0);
      const sizeEst = optimizedSize + originalSize;
      calculatedSize += sizeEst;

      const stored: StoredAsset = {
        id: a.id || generateId('asset'),
        name: a.name,
        type: a.type || 'image',
        dataUrl: a.dataUrl,
        thumbnailUrl: a.thumbnailUrl || a.dataUrl,
        originalDataUrl: a.originalDataUrl,
        isOriginalFile: a.isOriginalFile,
        originalSize: a.originalSize,
        optimizedSize,
        sourceDimensions: a.sourceDimensions,
        dimensions: a.dimensions,
        category: a.category,
        tags: a.tags,
        packId: pack.id,
        packName: pack.name,
        createdAt: Date.now(),
        refCount: 1,
      };
      chunkAssets.push(stored);
    }

    if (chunkAssets.length > 0) {
      await db.assets.bulkPut(chunkAssets);
    }

    if (onProgress) {
      onProgress(chunkEnd, total);
    }

    // Ceder el hilo de ejecución para que el navegador actualice la interfaz y libere memoria intermedia
    await new Promise((resolve) => setTimeout(resolve, 16));
  }

  const installed: InstalledResourcePack = {
    id: pack.id,
    name: pack.name,
    category: pack.category,
    author: pack.author,
    description: pack.description,
    coverDataUrl: pack.coverDataUrl || (pack.assets[0]?.thumbnailUrl ?? pack.assets[0]?.dataUrl),
    installedAt: Date.now(),
    itemCount: pack.assets.length,
    totalSizeBytes: pack.totalSizeBytes || calculatedSize,
    tags: pack.tags,
  };

  await db.resourcePacks.put(installed);
  return installed;
}

/**
 * Desinstala un paquete de recursos por ID, eliminando todos sus activos de IndexedDB.
 */
export async function uninstallResourcePack(packId: string): Promise<{ deletedAssetsCount: number }> {
  const assets = await db.assets.where('packId').equals(packId).toArray();
  const ids = assets.map((a) => a.id);
  if (ids.length > 0) {
    await db.assets.bulkDelete(ids);
  }
  await db.resourcePacks.delete(packId);
  return { deletedAssetsCount: ids.length };
}

/**
 * Retorna todos los paquetes de recursos instalados.
 */
export async function getInstalledResourcePacks(): Promise<InstalledResourcePack[]> {
  return db.resourcePacks.orderBy('installedAt').reverse().toArray();
}

/**
 * Obtiene todos los activos asociados a un paquete determinado.
 */
export async function getAssetsByPack(packId: string): Promise<StoredAsset[]> {
  return db.assets.where('packId').equals(packId).toArray();
}
