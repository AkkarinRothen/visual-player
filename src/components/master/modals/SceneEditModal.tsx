import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import {
  X,
  Image as ImageIcon,
  Camera,
  Sparkles,
  Layers,
  Users,
  Sliders,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Check,
  CircleCheck,
  AlertCircle,
  Maximize2,
  Minimize2,
  BookmarkCheck,
  BookOpen,
  Copy,
  ChevronDown,
  ChevronUp,
  Clapperboard,
} from 'lucide-react';
import type {
  Character,
  CharacterOnScreen,
  Campaign,
  DisplayState,
  ElementTransitionDirective,
  LightingFilter,
  MapFogState,
  Scene,
  SceneLight,
  SceneProp,
  SceneVariant,
  SceneZoneEmitter,
  TacticalGridConfig,
  WeatherType,
  SceneCompositionPreset,
  SceneCharacterRevealSetting,
  TransitionAnimationType,
  RevealDurationPreset,
  ScenePresentationCueSettings,
} from '../../../types';
import type { CameraTransform } from '../../../types';
import { AssetPickerModal } from '../../common/AssetPickerModal';
import { SceneCompositorModal } from './SceneCompositorModal';
import { SceneEntryCameraPreviewModal } from './SceneEntryCameraPreviewModal';
import { ScenePreviewModal } from './ScenePreviewModal';
import { createSceneVisibilityBaseline, getSceneRevealCueSequence } from '../../../domain/display/sceneVisibility';
import { recoverSceneImageSources } from '../../../domain/display/sceneImageSources';
import { formatBytes, optimizeUploadedImage } from '../../../utils/imageOptimizer';
import { triggerHaptic } from '../../../utils/haptics';
import { toast } from 'sonner';
import {
  db,
  getReusableSceneTemplates,
  instantiateReusableSceneTemplate,
  registerImmutableAsset,
  registerOptimizedAsset,
  saveSceneAsReusableTemplate,
} from '../../../db';
import { generateId } from '../../../db/dbUtils';
import { PROP_ZONES } from '../../../domain/display/propZones';
import { BUILTIN_SFX } from '../../../domain/audio/builtinSfx';
import { ScenePresentationEditor } from './ScenePresentationEditor';
import {
  SCENE_LIGHTING_OPTIONS,
  SCENE_WEATHER_OPTIONS,
  captureSceneConditionsFromDisplay,
  cloneCharactersOnScreen,
  cloneSceneProps,
  resolveSuggestedCharacters,
} from '../../../domain/display/sceneStateSnapshot';

export interface SceneEditModalProps {
  isOpen: boolean;
  sceneToEdit: Scene | null;
  openSaveTemplateOnOpen?: boolean;
  campaign?: Campaign | null;
  campaignCharacters?: Character[];
  currentDisplayState?: DisplayState | null;
  onSave: (sceneData: Partial<Scene>) => void | Promise<void>;
  onClose: () => void;
}

const REVEAL_ANIMATION_OPTIONS: Array<{ value: TransitionAnimationType; label: string }> = [
  { value: 'instant', label: 'Instantánea' },
  { value: 'fade', label: 'Fundido' },
  { value: 'slide-left', label: 'Desde la izquierda' },
  { value: 'slide-right', label: 'Desde la derecha' },
  { value: 'slide-up', label: 'Desde abajo' },
];

const REVEAL_DURATION_OPTIONS: Array<{ value: RevealDurationPreset; label: string }> = [
  { value: 300, label: 'Rápida · 300 ms' },
  { value: 600, label: 'Normal · 600 ms' },
  { value: 900, label: 'Lenta · 900 ms' },
  { value: 1200, label: 'Dramática · 1200 ms' },
];
const REVEAL_GROUP_DATALIST_ID = 'scene-reveal-group-suggestions';

const sortPropsByRevealOrder = (props: SceneProp[]): SceneProp[] =>
  props
    .map((prop, index) => ({
      prop,
      fallbackOrder: index,
      order: Number.isFinite(prop.revealOrder) ? prop.revealOrder! : index,
    }))
    .sort((a, b) => a.order - b.order || a.fallbackOrder - b.fallbackOrder)
    .map(({ prop }) => prop);

const movePropInRevealOrder = (props: SceneProp[], propId: string, direction: -1 | 1): SceneProp[] => {
  const ordered = props
    .map((prop, index) => ({
      prop,
      fallbackOrder: index,
      order: Number.isFinite(prop.revealOrder) ? prop.revealOrder! : index,
    }))
    .sort((a, b) => a.order - b.order || a.fallbackOrder - b.fallbackOrder);
  const currentIndex = ordered.findIndex(({ prop }) => prop.id === propId);
  const targetIndex = currentIndex + direction;
  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= ordered.length) return props;

  const orderSlots = ordered.map(({ order }) => order);
  const [moved] = ordered.splice(currentIndex, 1);
  ordered.splice(targetIndex, 0, moved);
  return ordered.map(({ prop }, index) => ({ ...prop, revealOrder: orderSlots[index] }));
};

const readSceneImageDimensions = (dataUrl: string) => new Promise<{ width: number; height: number } | null>((resolve) => {
  const image = new Image();
  image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });
  image.onerror = () => resolve(null);
  image.src = dataUrl;
});

const duplicateSceneProp = (prop: SceneProp): SceneProp => {
  const offsetPosition = (value: number | undefined) => {
    const current = value ?? 50;
    return Math.max(0, Math.min(100, current + (current >= 92 ? -5 : 5)));
  };
  return {
    ...prop,
    id: generateId('prop'),
    name: `${prop.name || 'Imagen'} (copia)`,
    normalizedX: offsetPosition(prop.normalizedX),
    normalizedY: offsetPosition(prop.normalizedY),
    zIndex: (prop.zIndex ?? 15) + 1,
  };
};

const createScenePropFromAsset = (asset: { url: string; name?: string }): SceneProp => ({
  id: generateId('prop'),
  name: asset.name || 'Imagen en mapa',
  assetUrl: asset.url,
  normalizedX: 50,
  normalizedY: 50,
  scale: 1.0,
  zIndex: 15,
  anchor: 'center',
  visible: true,
});

const appendScenePropToVariant = (
  variant: SceneVariant,
  baseProps: SceneProp[],
  prop: SceneProp
): SceneVariant => {
  const props = cloneSceneProps(variant.props ?? baseProps);
  return {
    ...variant,
    props: [
      ...props,
      {
        ...prop,
        zIndex: Math.max(15, ...props.map((item) => item.zIndex)) + 1,
        revealOrder: Math.max(0, ...props.map((item, index) => item.revealOrder ?? index)) + 1,
      },
    ],
  };
};

const duplicateSceneCharacter = (character: CharacterOnScreen, existingCharacters: CharacterOnScreen[]): CharacterOnScreen => {
  const baseName = character.name.replace(/\s+\d+$/, '').trim() || character.name || 'Personaje';
  const sameNameCount = existingCharacters.filter((item) =>
    item.name.replace(/\s+\d+$/, '').trim().toLocaleLowerCase() === baseName.toLocaleLowerCase()
  ).length;
  const nextPosition = (value: number | undefined) => {
    const current = value ?? 50;
    return Math.max(6, Math.min(94, current + (current >= 88 ? -6 : 6)));
  };
  const instanceNumber = sameNameCount + 1;
  return {
    ...character,
    id: generateId('active'),
    instanceId: generateId('instance'),
    name: `${baseName} ${instanceNumber}`,
    privateLabel: character.privateLabel ? `${character.privateLabel} ${instanceNumber}` : undefined,
    normalizedX: nextPosition(character.normalizedX),
    normalizedY: character.normalizedY ?? 15,
    zIndex: (character.zIndex ?? 1) + 1,
    isLocked: false,
    isSpeaking: false,
  };
};

interface SceneRevealMotionControlsProps {
  itemName: string;
  animation?: TransitionAnimationType;
  durationMs?: RevealDurationPreset;
  onAnimationChange: (animation: TransitionAnimationType) => void;
  onDurationChange: (durationMs: RevealDurationPreset) => void;
}

const SceneRevealMotionControls: React.FC<SceneRevealMotionControlsProps> = ({
  itemName,
  animation = 'fade',
  durationMs = 300,
  onAnimationChange,
  onDurationChange,
}) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '7px', marginTop: '5px' }}>
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', margin: 0, color: '#94a3b8', fontSize: '0.7rem' }}>
      Entrada:
      <select
        aria-label={`Animación de entrada para ${itemName}`}
        value={animation}
        onChange={(event) => onAnimationChange(event.target.value as TransitionAnimationType)}
        className="master-input"
        style={{ margin: 0, height: '28px', maxWidth: '170px', fontSize: '0.7rem' }}
      >
        {REVEAL_ANIMATION_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', margin: 0, color: '#94a3b8', fontSize: '0.7rem' }}>
      Velocidad:
      <select
        aria-label={`Velocidad de entrada para ${itemName}`}
        value={durationMs}
        disabled={animation === 'instant'}
        onChange={(event) => onDurationChange(Number(event.target.value) as RevealDurationPreset)}
        className="master-input"
        style={{ margin: 0, height: '28px', maxWidth: '150px', fontSize: '0.7rem', opacity: animation === 'instant' ? 0.55 : 1 }}
      >
        {REVEAL_DURATION_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  </div>
);

type StudioTab = 'conditions' | 'props' | 'variants' | 'characters' | 'moments';

interface SceneFormState {
  name: string;
  backgroundUrl: string;
  backgroundOffset?: Scene['backgroundOffset'];
  fitMode: 'cover' | 'contain';
  locationBanner: string;
  subtitle: string;
  locationBannerVisible: boolean;
  weather: WeatherType;
  weatherIntensity: number;
  lighting: LightingFilter;
  ambientAudioUrl: string;
  ambientAudioName: string;
  ambientVolume: number;
  ambientPlaying: boolean;
  dmNotes: string;
  props: SceneProp[];
  variants: SceneVariant[];
  activeVariantId: string | null;
  suggestedNpcIds: string[];
  characterRevealSettings: Record<string, SceneCharacterRevealSetting>;
  activeCharacters?: CharacterOnScreen[];
  tacticalGrid?: TacticalGridConfig;
  defaultCamera?: CameraTransform;
  lights?: SceneLight[];
  emitters?: SceneZoneEmitter[];
  mapFog?: MapFogState;
  sceneTransitionStyle: NonNullable<Scene['sceneTransitionStyle']>;
  presentationCueSettings: Record<string, ScenePresentationCueSettings>;
}

const EMPTY_FORM = (): SceneFormState => ({
  name: '',
  backgroundUrl: '',
  fitMode: 'cover',
  locationBanner: '',
  subtitle: '',
  locationBannerVisible: true,
  weather: 'none',
  weatherIntensity: 0.5,
  lighting: 'normal',
  ambientAudioUrl: '',
  ambientAudioName: '',
  ambientVolume: 0.5,
  ambientPlaying: true,
  dmNotes: '',
  props: [],
  variants: [],
  activeVariantId: null,
  suggestedNpcIds: [],
  characterRevealSettings: {},
  activeCharacters: [],
  defaultCamera: { focalPoint: { x: 50, y: 50 }, zoom: 1 },
  sceneTransitionStyle: 'fade',
  presentationCueSettings: {},
});

const PROP_SCALE_CHIPS = [
  { label: 'Peq', value: 0.5 },
  { label: 'Med', value: 1.0 },
  { label: 'Gra', value: 1.6 },
  { label: 'Mapa', value: 2.4 },
];

const preparationIssueStyle: React.CSSProperties = {
  border: '1px solid rgba(251,191,36,0.38)',
  borderRadius: '999px',
  padding: '4px 8px',
  background: 'rgba(120,53,15,0.22)',
  color: '#fde68a',
  fontSize: '0.68rem',
  cursor: 'pointer',
};

const preparationReadyStyle: React.CSSProperties = {
  border: '1px solid rgba(52,211,153,0.28)',
  borderRadius: '999px',
  padding: '4px 8px',
  background: 'rgba(6,78,59,0.2)',
  color: '#a7f3d0',
  fontSize: '0.68rem',
};

export const SceneEditModal: React.FC<SceneEditModalProps> = ({
  isOpen,
  sceneToEdit,
  openSaveTemplateOnOpen = false,
  campaign = null,
  campaignCharacters = [],
  currentDisplayState,
  onSave,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('conditions');
  const [presentationVariantId, setPresentationVariantId] = useState('base');
  const [characterSearchQuery, setCharacterSearchQuery] = useState('');
  const [characterVisibilityFilter, setCharacterVisibilityFilter] = useState<'all' | 'hidden' | 'visible'>('all');
  const [variantCharacterFilters, setVariantCharacterFilters] = useState<Record<string, { query: string; visibility: 'all' | 'hidden' | 'visible' }>>({});
  const [variantPropFilters, setVariantPropFilters] = useState<Record<string, { query: string; visibility: 'all' | 'hidden' | 'visible' }>>({});
  const [propVisibilityFilter, setPropVisibilityFilter] = useState<'all' | 'hidden' | 'visible'>('all');
  const [propSearchQuery, setPropSearchQuery] = useState('');
  const [isVisualEditorOpen, setIsVisualEditorOpen] = useState(false);
  const [visualEditorVariantId, setVisualEditorVariantId] = useState<string | null>(null);
  const [isEntryCameraEditorOpen, setIsEntryCameraEditorOpen] = useState(false);
  const [previewScene, setPreviewScene] = useState<Scene | null>(null);
  const [entryCameraVariantId, setEntryCameraVariantId] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<
    { kind: 'main' } | { kind: 'prop' } | { kind: 'variant'; variantId: string } | { kind: 'variantProp'; variantId: string } | null
  >(null);
  const [isOptimizingGallery, setIsOptimizingGallery] = useState(false);
  const [keepGalleryOriginal, setKeepGalleryOriginal] = useState(true);
  const [galleryImportSummary, setGalleryImportSummary] = useState<{ message: string; warning: boolean } | null>(null);
  const selectedAssetQualityCheckRef = useRef(0);
  const [variantUploadId, setVariantUploadId] = useState<string | null>(null);
  const [variantPropUploadId, setVariantPropUploadId] = useState<string | null>(null);
  const normalizedCharacterSearch = characterSearchQuery.trim().toLocaleLowerCase();
  const matchesCharacterSearch = (name: string) =>
    !normalizedCharacterSearch || name.toLocaleLowerCase().includes(normalizedCharacterSearch);
  const matchesCharacterVisibility = (character: CharacterOnScreen) => characterVisibilityFilter === 'all'
    || (character.presence !== 'in_reserve'
      && (characterVisibilityFilter === 'hidden' ? character.isHidden === true : character.isHidden !== true));
  const matchesBasePropFilter = (prop: SceneProp) => {
    const query = propSearchQuery.trim().toLocaleLowerCase();
    if (query && !prop.name.toLocaleLowerCase().includes(query)) return false;
    if (propVisibilityFilter === 'all') return true;
    return propVisibilityFilter === 'hidden' ? prop.visible === false : prop.visible !== false;
  };

  const quickGalleryRef = useRef<HTMLInputElement>(null);
  const propGalleryRef = useRef<HTMLInputElement>(null);
  const variantGalleryRef = useRef<HTMLInputElement>(null);
  const variantPropGalleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    selectedAssetQualityCheckRef.current += 1;
    setGalleryImportSummary(null);
    setCharacterVisibilityFilter('all');
    setVariantCharacterFilters({});
    setVariantPropFilters({});
    setPropVisibilityFilter('all');
    setPropSearchQuery('');
  }, [isOpen, sceneToEdit?.id]);

  const [form, setForm] = useState<SceneFormState>(EMPTY_FORM);
  const revealGroupSuggestions = useMemo(() => {
    const groups: string[] = [];
    const seen = new Set<string>();
    const addGroup = (value?: string) => {
      const name = value?.trim();
      const normalized = name?.toLocaleLowerCase();
      if (!name || !normalized || seen.has(normalized)) return;
      seen.add(normalized);
      groups.push(name);
    };
    form.props.forEach((prop) => addGroup(prop.revealGroup));
    form.activeCharacters?.forEach((character) => addGroup(character.revealGroup));
    Object.values(form.characterRevealSettings).forEach((setting) => addGroup(setting.revealGroup));
    form.variants.forEach((variant) => {
      variant.props?.forEach((prop) => addGroup(prop.revealGroup));
      variant.activeCharacters?.forEach((character) => addGroup(character.revealGroup));
      Object.values(variant.characterRevealSettings || {}).forEach((setting) => addGroup(setting.revealGroup));
    });
    return groups;
  }, [form.props, form.activeCharacters, form.characterRevealSettings, form.variants]);
  const [templateSourceScene, setTemplateSourceScene] = useState<Scene | null>(null);
  const [sceneTemplates, setSceneTemplates] = useState<SceneCompositionPreset[]>([]);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [isPreparingTemplate, setIsPreparingTemplate] = useState(false);
  const [preparingTemplateId, setPreparingTemplateId] = useState<string | null>(null);
  const [previewingTemplateId, setPreviewingTemplateId] = useState<string | null>(null);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [templateError, setTemplateError] = useState('');
  const [showSaveTemplateForm, setShowSaveTemplateForm] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [templateSavedMessage, setTemplateSavedMessage] = useState('');
  const [isSavingScene, setIsSavingScene] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [isSceneDraftReady, setIsSceneDraftReady] = useState(false);
  const [recoveredSceneDraft, setRecoveredSceneDraft] = useState<SceneFormState | null>(null);
  const [recoveredImageSources, setRecoveredImageSources] = useState(false);
  const [sceneDraftSavedForm, setSceneDraftSavedForm] = useState<SceneFormState | null>(null);
  const [sceneDraftSaveError, setSceneDraftSaveError] = useState('');
  const [sceneDraftErrorForm, setSceneDraftErrorForm] = useState<SceneFormState | null>(null);
  const [isSavingSceneDraft, setIsSavingSceneDraft] = useState(false);
  const initialFormSnapshotRef = useRef('');
  const sceneDraftId = `scene-editor:${campaign?.id || 'local'}:${sceneToEdit?.id || 'new'}`;
  const sceneDraftIdRef = useRef(sceneDraftId);
  sceneDraftIdRef.current = sceneDraftId;
  const sceneDraftVersionsRef = useRef(new Map<string, number>());
  const sceneDraftPendingWritesRef = useRef(new Map<string, number>());
  const sceneDraftQueueRef = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    setIsSavingSceneDraft((sceneDraftPendingWritesRef.current.get(sceneDraftId) || 0) > 0);
  }, [sceneDraftId]);
  const enqueueSceneDraftOperation = useCallback((operation: () => Promise<void>) => {
    const queuedOperation = sceneDraftQueueRef.current.then(operation, operation);
    sceneDraftQueueRef.current = queuedOperation.catch(() => {});
    return queuedOperation;
  }, []);
  const deleteSceneDraft = useCallback(() => {
    const version = sceneDraftVersionsRef.current.get(sceneDraftId) || 0;
    sceneDraftVersionsRef.current.set(sceneDraftId, version + 1);
    return enqueueSceneDraftOperation(async () => {
      await db.sceneEditorDrafts.delete(sceneDraftId);
    });
  }, [enqueueSceneDraftOperation, sceneDraftId]);

  const buildSceneSnapshot = (includeSuggestedCharacters = false): Scene => {
    const fallbackId = templateSourceScene?.id || sceneToEdit?.id || `scene-draft-${Date.now()}`;
    const suggestedCharacters = resolveSuggestedCharacters(
      { suggestedNpcIds: form.suggestedNpcIds, characterRevealSettings: form.characterRevealSettings },
      campaignCharacters
    );
    let activeCharacters = form.activeCharacters !== undefined
      ? cloneCharactersOnScreen(form.activeCharacters)
      : undefined;
    if (includeSuggestedCharacters && activeCharacters === undefined) {
      activeCharacters = suggestedCharacters;
    }
    const sceneProps = cloneSceneProps(form.props);
    const baselineCharacters = activeCharacters || [];
    const activeCharacterSettings = activeCharacters === undefined ? form.characterRevealSettings : {};
    const variants = form.variants.map((variant) => {
      const variantProps = variant.props ?? sceneProps;
      const variantCharacters = variant.activeCharacters ?? baselineCharacters;
      const variantCharacterSettings = variant.activeCharacters === undefined
        ? { ...activeCharacterSettings, ...variant.characterRevealSettings }
        : variant.characterRevealSettings || {};
      return {
        ...variant,
        visibilityBaseline: createSceneVisibilityBaseline(variantProps, variantCharacters, variantCharacterSettings),
      };
    });

    return {
      ...(templateSourceScene || sceneToEdit || { id: fallbackId, name: form.name, backgroundUrl: form.backgroundUrl }),
      id: fallbackId,
      name: form.name.trim(),
      backgroundUrl: form.backgroundUrl,
      backgroundOffset: form.backgroundOffset,
      fitMode: form.fitMode,
      locationBanner: form.locationBanner || form.name.trim(),
      subtitle: form.subtitle,
      locationBannerVisible: form.locationBannerVisible,
      weather: form.weather,
      weatherIntensity: form.weatherIntensity,
      lighting: form.lighting,
      ambientAudioUrl: form.ambientAudioUrl,
      ambientAudioName: form.ambientAudioName,
      ambientVolume: form.ambientVolume,
      ambientPlaying: form.ambientPlaying,
      sceneTransitionStyle: form.sceneTransitionStyle,
      presentationCueSettings: { ...form.presentationCueSettings },
      dmNotes: form.dmNotes,
      props: sceneProps,
      variants,
      activeVariantId: form.activeVariantId || undefined,
      suggestedNpcIds: [...form.suggestedNpcIds],
      characterRevealSettings: { ...form.characterRevealSettings },
      activeCharacters,
      visibilityBaseline: createSceneVisibilityBaseline(sceneProps, baselineCharacters, activeCharacterSettings),
      tacticalGrid: form.tacticalGrid ? { ...form.tacticalGrid } : undefined,
      defaultCamera: form.defaultCamera ? {
        focalPoint: { ...form.defaultCamera.focalPoint },
        zoom: form.defaultCamera.zoom,
      } : undefined,
      lights: form.lights?.map((light) => ({ ...light })),
      emitters: form.emitters?.map((emitter) => ({ ...emitter })),
      mapFog: form.mapFog ? {
        enabled: form.mapFog.enabled,
        revealedAreas: [...form.mapFog.revealedAreas],
      } : undefined,
    };
  };

  const openSceneTemplatePicker = async () => {
    if (!isSceneDraftReady) return;
    setShowTemplatePicker(true);
    setTemplateError('');
    setIsLoadingTemplates(true);
    try {
      setSceneTemplates(await getReusableSceneTemplates());
    } catch {
      setTemplateError('No se pudieron cargar las plantillas.');
    } finally {
      setIsLoadingTemplates(false);
    }
  };

  const selectSceneTemplate = async (templateId: string) => {
    if (!isSceneDraftReady || isPreparingTemplate || isSavingScene || isSavingSceneDraft) return;
    setIsPreparingTemplate(true);
    setPreparingTemplateId(templateId);
    setTemplateError('');
    try {
      const snapshot = await instantiateReusableSceneTemplate(templateId);
      const recoveredTemplate = await recoverSceneImageSources({ ...EMPTY_FORM(), ...snapshot });
      const sourceName = recoveredTemplate.name;
      const remapCharacters = (characters?: CharacterOnScreen[]) => (characters || []).map((character) => {
        const match = campaignCharacters.find((candidate) =>
          candidate.name.trim().toLocaleLowerCase() === character.name.trim().toLocaleLowerCase()
        );
        return {
          ...character,
          id: `active-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          instanceId: undefined,
          characterId: match?.id,
          avatarUrl: match?.defaultAvatarUrl || character.avatarUrl,
          privateLabel: undefined,
        };
      });
      const preparedSnapshot: Scene = {
        ...snapshot,
        backgroundUrl: recoveredTemplate.backgroundUrl,
        props: recoveredTemplate.props,
        activeCharacters: remapCharacters(recoveredTemplate.activeCharacters),
        variants: recoveredTemplate.variants?.map((variant) => ({
          ...variant,
          activeCharacters: variant.activeCharacters === undefined
            ? undefined
            : remapCharacters(variant.activeCharacters),
        })),
      };
      setTemplateSourceScene(preparedSnapshot);
      setForm({
        name: `${sourceName} (Copia)`,
        backgroundUrl: preparedSnapshot.backgroundUrl,
        backgroundOffset: preparedSnapshot.backgroundOffset,
        fitMode: preparedSnapshot.fitMode || 'cover',
        locationBanner: preparedSnapshot.locationBanner || sourceName,
        subtitle: preparedSnapshot.subtitle || '',
        locationBannerVisible: preparedSnapshot.locationBannerVisible ?? true,
        weather: preparedSnapshot.weather || 'none',
        weatherIntensity: preparedSnapshot.weatherIntensity ?? 0.5,
        lighting: preparedSnapshot.lighting || 'normal',
        ambientAudioUrl: preparedSnapshot.ambientAudioUrl || '',
        ambientAudioName: preparedSnapshot.ambientAudioName || '',
        ambientVolume: preparedSnapshot.ambientVolume ?? 0.5,
        ambientPlaying: preparedSnapshot.ambientPlaying ?? true,
        sceneTransitionStyle: preparedSnapshot.sceneTransitionStyle || 'fade',
        presentationCueSettings: { ...(preparedSnapshot.presentationCueSettings || {}) },
        dmNotes: '',
        props: cloneSceneProps(preparedSnapshot.props),
        variants: (preparedSnapshot.variants || []).map((variant) => ({ ...variant })),
        activeVariantId: preparedSnapshot.activeVariantId || null,
        suggestedNpcIds: [],
        characterRevealSettings: { ...(preparedSnapshot.characterRevealSettings || {}) },
        activeCharacters: preparedSnapshot.activeCharacters === undefined
          ? undefined
          : cloneCharactersOnScreen(preparedSnapshot.activeCharacters),
        tacticalGrid: preparedSnapshot.tacticalGrid ? { ...preparedSnapshot.tacticalGrid } : undefined,
        defaultCamera: preparedSnapshot.defaultCamera ? {
          focalPoint: { ...preparedSnapshot.defaultCamera.focalPoint },
          zoom: preparedSnapshot.defaultCamera.zoom,
        } : {
          focalPoint: { ...(preparedSnapshot.focalPoint || { x: 50, y: 50 }) },
          zoom: preparedSnapshot.zoom ?? 1,
        },
        lights: preparedSnapshot.lights?.map((light) => ({ ...light })),
        emitters: preparedSnapshot.emitters?.map((emitter) => ({ ...emitter })),
        mapFog: preparedSnapshot.mapFog ? {
          enabled: preparedSnapshot.mapFog.enabled,
          revealedAreas: [...preparedSnapshot.mapFog.revealedAreas],
        } : undefined,
      });
      setShowTemplatePicker(false);
      setTemplateSavedMessage('');
    } catch {
      setTemplateError('No se pudo abrir esta plantilla.');
    } finally {
      setIsPreparingTemplate(false);
      setPreparingTemplateId(null);
    }
  };

  const previewSceneTemplate = async (template: SceneCompositionPreset) => {
    if (isPreparingTemplate || previewingTemplateId || !template.sceneSnapshot) return;
    setPreviewingTemplateId(template.id);
    setTemplateError('');
    try {
      const snapshot = template.sceneSnapshot;
      const recovered = await recoverSceneImageSources({ ...EMPTY_FORM(), ...snapshot });
      setPreviewScene({
        ...snapshot,
        backgroundUrl: recovered.backgroundUrl,
        props: recovered.props,
        activeCharacters: recovered.activeCharacters,
        variants: recovered.variants,
      });
    } catch {
      setTemplateError('No se pudo preparar la vista previa de esta plantilla.');
    } finally {
      setPreviewingTemplateId(null);
    }
  };

  const handleSaveTemplate = async () => {
    const sceneSnapshot = buildSceneSnapshot(true);
    if (!isSceneDraftReady || !templateName.trim() || !sceneSnapshot.backgroundUrl || isSavingTemplate) return;
    setIsSavingTemplate(true);
    setTemplateError('');
    try {
      await saveSceneAsReusableTemplate(sceneSnapshot, templateName, templateDescription);
      setTemplateSavedMessage(`Plantilla «${templateName.trim()}» guardada.`);
      setShowSaveTemplateForm(false);
      setTemplateDescription('');
    } catch {
      setTemplateError('No se pudo guardar la plantilla.');
    } finally {
      setIsSavingTemplate(false);
    }
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setActiveTab('conditions');
    setPresentationVariantId('base');
    setTemplateSourceScene(null);
    setShowTemplatePicker(false);
    setShowSaveTemplateForm(openSaveTemplateOnOpen);
    setTemplateName(openSaveTemplateOnOpen ? sceneToEdit?.name || '' : '');
    setTemplateError('');
    setTemplateSavedMessage('');
    setIsPreparingTemplate(false);
    setPreparingTemplateId(null);
    setPreviewingTemplateId(null);
    setSaveError('');
    setKeepGalleryOriginal(true);
    setGalleryImportSummary(null);
    setIsSceneDraftReady(false);
    setRecoveredSceneDraft(null);
    setRecoveredImageSources(false);
    setSceneDraftSavedForm(null);
    setSceneDraftSaveError('');
    setSceneDraftErrorForm(null);
    if (sceneToEdit) {
      const loadedForm: SceneFormState = {
        name: sceneToEdit.name,
        backgroundUrl: sceneToEdit.backgroundUrl,
        backgroundOffset: sceneToEdit.backgroundOffset,
        fitMode: sceneToEdit.fitMode || 'cover',
        locationBanner: sceneToEdit.locationBanner || sceneToEdit.name,
        subtitle: sceneToEdit.subtitle || '',
        locationBannerVisible: sceneToEdit.locationBannerVisible ?? true,
        weather: sceneToEdit.weather || 'none',
        weatherIntensity: sceneToEdit.weatherIntensity ?? 0.5,
        lighting: sceneToEdit.lighting || 'normal',
        ambientAudioUrl: sceneToEdit.ambientAudioUrl || '',
        ambientAudioName: sceneToEdit.ambientAudioName || '',
        ambientVolume: sceneToEdit.ambientVolume ?? 0.5,
        ambientPlaying: sceneToEdit.ambientPlaying ?? true,
        sceneTransitionStyle: sceneToEdit.sceneTransitionStyle || 'fade',
        presentationCueSettings: { ...(sceneToEdit.presentationCueSettings || {}) },
        dmNotes: sceneToEdit.dmNotes || '',
        props: cloneSceneProps(sceneToEdit.props),
        variants: (sceneToEdit.variants || []).map((v) => ({ ...v })),
        activeVariantId: sceneToEdit.activeVariantId || null,
        suggestedNpcIds: [...(sceneToEdit.suggestedNpcIds || [])],
        characterRevealSettings: { ...(sceneToEdit.characterRevealSettings || {}) },
        activeCharacters:
          sceneToEdit.activeCharacters !== undefined
            ? cloneCharactersOnScreen(sceneToEdit.activeCharacters)
            : undefined,
        tacticalGrid: sceneToEdit.tacticalGrid ? { ...sceneToEdit.tacticalGrid } : undefined,
        defaultCamera: sceneToEdit.defaultCamera
          ? { focalPoint: { ...sceneToEdit.defaultCamera.focalPoint }, zoom: sceneToEdit.defaultCamera.zoom }
          : {
            focalPoint: { ...(sceneToEdit.focalPoint || { x: 50, y: 50 }) },
            zoom: sceneToEdit.zoom ?? 1,
          },
        lights: sceneToEdit.lights ? sceneToEdit.lights.map((l) => ({ ...l })) : undefined,
        emitters: sceneToEdit.emitters ? sceneToEdit.emitters.map((e) => ({ ...e })) : undefined,
        mapFog: sceneToEdit.mapFog
          ? { enabled: sceneToEdit.mapFog.enabled, revealedAreas: [...sceneToEdit.mapFog.revealedAreas] }
          : undefined,
      };
      setForm(loadedForm);
      initialFormSnapshotRef.current = JSON.stringify(loadedForm);
      void (async () => {
        let initialForm = loadedForm;
        let recoveredDraft: SceneFormState | null = null;
        let foundHigherQualityImageSources = false;
        try {
          initialForm = await recoverSceneImageSources(loadedForm);
          foundHigherQualityImageSources = JSON.stringify(initialForm) !== JSON.stringify(loadedForm);
          const draft = await db.sceneEditorDrafts.get(sceneDraftId);
          if (draft) {
            recoveredDraft = await recoverSceneImageSources(draft.form as SceneFormState);
          }
        } catch (error) {
          console.warn('No se pudo recuperar la calidad de las imágenes de la escena:', error);
          try {
            const draft = await db.sceneEditorDrafts.get(sceneDraftId);
            recoveredDraft = draft?.form as SceneFormState | undefined || null;
          } catch (draftError) {
            console.warn('No se pudo revisar el borrador del Estudio de Escena:', draftError);
          }
        }
        if (cancelled) return;
        setForm(initialForm);
        setRecoveredImageSources(foundHigherQualityImageSources);
        // Compare against the persisted scene so a recovered full-quality image
        // is surfaced as an unsaved improvement and protected by the local draft.
        initialFormSnapshotRef.current = JSON.stringify(loadedForm);
        if (recoveredDraft && JSON.stringify(recoveredDraft) !== JSON.stringify(initialForm)) {
          setRecoveredSceneDraft(recoveredDraft);
        }
        setIsSceneDraftReady(true);
      })();
    } else {
      const emptyForm = EMPTY_FORM();
      setForm(emptyForm);
      setRecoveredImageSources(false);
      initialFormSnapshotRef.current = JSON.stringify(emptyForm);
      void db.sceneEditorDrafts.get(sceneDraftId).then((draft) => {
        if (cancelled) return;
        if (draft && JSON.stringify(draft.form) !== JSON.stringify(emptyForm)) {
          setRecoveredSceneDraft(draft.form as SceneFormState);
        }
      }).catch((error) => {
        console.warn('No se pudo revisar el borrador del Estudio de Escena:', error);
      }).finally(() => {
        if (!cancelled) setIsSceneDraftReady(true);
      });
    }
    return () => { cancelled = true; };
  }, [sceneToEdit, isOpen, openSaveTemplateOnOpen, sceneDraftId]);

  const writeSceneDraft = useCallback(async (draftForm: SceneFormState) => {
    const version = (sceneDraftVersionsRef.current.get(sceneDraftId) || 0) + 1;
    sceneDraftVersionsRef.current.set(sceneDraftId, version);
    const pendingWrites = (sceneDraftPendingWritesRef.current.get(sceneDraftId) || 0) + 1;
    sceneDraftPendingWritesRef.current.set(sceneDraftId, pendingWrites);
    if (sceneDraftIdRef.current === sceneDraftId) setIsSavingSceneDraft(true);
    try {
      await enqueueSceneDraftOperation(async () => {
        if (sceneDraftVersionsRef.current.get(sceneDraftId) !== version) return;
        await db.sceneEditorDrafts.put({
          id: sceneDraftId,
          campaignId: campaign?.id || 'local',
          sceneId: sceneToEdit?.id || 'new',
          updatedAt: Date.now(),
          form: draftForm,
        });
      });
      if (sceneDraftVersionsRef.current.get(sceneDraftId) === version && sceneDraftIdRef.current === sceneDraftId) {
        setSceneDraftSavedForm(draftForm);
        setSceneDraftSaveError('');
        setSceneDraftErrorForm(null);
      }
    } catch (error) {
      console.warn('No se pudo guardar el borrador del Estudio de Escena:', error);
      if (sceneDraftVersionsRef.current.get(sceneDraftId) === version && sceneDraftIdRef.current === sceneDraftId) {
        setSceneDraftSavedForm(null);
        setSceneDraftSaveError('No se pudo proteger el borrador en este dispositivo. Guardá la escena antes de cerrar.');
        setSceneDraftErrorForm(draftForm);
      }
    } finally {
      const remainingWrites = Math.max(0, (sceneDraftPendingWritesRef.current.get(sceneDraftId) || 1) - 1);
      sceneDraftPendingWritesRef.current.set(sceneDraftId, remainingWrites);
      if (sceneDraftIdRef.current === sceneDraftId) setIsSavingSceneDraft(remainingWrites > 0);
    }
  }, [campaign?.id, enqueueSceneDraftOperation, sceneDraftId, sceneToEdit?.id]);

  useEffect(() => {
    if (!isOpen || !isSceneDraftReady || isSavingScene || isPreparingTemplate) return;
    const serializedForm = JSON.stringify(form);
    if (serializedForm === initialFormSnapshotRef.current) {
      void deleteSceneDraft().catch(() => {});
      setSceneDraftSavedForm(null);
      setSceneDraftSaveError('');
      setSceneDraftErrorForm(null);
      return;
    }
    setSceneDraftSaveError('');
    setSceneDraftErrorForm(null);
    const timeoutId = window.setTimeout(() => {
      void writeSceneDraft(form);
    }, 650);
    return () => window.clearTimeout(timeoutId);
  }, [deleteSceneDraft, form, isOpen, isSceneDraftReady, isSavingScene, isPreparingTemplate, sceneDraftId, writeSceneDraft]);

  const restoreSceneDraft = () => {
    if (!recoveredSceneDraft) return;
    setForm(recoveredSceneDraft);
    setRecoveredSceneDraft(null);
    setSceneDraftSavedForm(null);
    setSceneDraftSaveError('');
    setSceneDraftErrorForm(null);
  };

  const discardRecoveredSceneDraft = () => {
    setRecoveredSceneDraft(null);
    setSceneDraftSavedForm(null);
    setSceneDraftSaveError('');
    setSceneDraftErrorForm(null);
    void deleteSceneDraft().catch(() => {});
  };

  if (!isOpen) return null;

  const readOptimizedOrRaw = async (
    file: File,
    purpose: 'background' | 'prop',
    preserveOriginal = false
  ): Promise<{ dataUrl: string; cleanName: string } | null> => {
    selectedAssetQualityCheckRef.current += 1;
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    try {
      const optimized = await optimizeUploadedImage(file, purpose, { keepOriginal: preserveOriginal });
      if (optimized?.dataUrl) {
        const wasDownscaled = Math.max(optimized.sourceDimensions.width, optimized.sourceDimensions.height)
          > Math.max(optimized.width, optimized.height);
        const recommendedLongestSide = purpose === 'background' ? 1200 : 700;
        const sourceLongestSide = Math.max(optimized.sourceDimensions.width, optimized.sourceDimensions.height);
        const lowResolutionMessage = sourceLongestSide < recommendedLongestSide
          ? `La fuente mide ${sourceLongestSide} px en el lado mayor; puede verse borrosa al ampliarla. Para este uso se recomienda una imagen de al menos ${recommendedLongestSide} px.`
          : '';
        try {
          const stored = await registerOptimizedAsset({
            name: cleanName || 'Imagen de escena',
            type: 'image',
            dataUrl: optimized.dataUrl,
            thumbnailUrl: optimized.thumbnailUrl,
            originalDataUrl: preserveOriginal ? optimized.originalDataUrl : undefined,
            isOriginalFile: optimized.isOriginalFile,
            originalSize: optimized.originalSize,
            optimizedSize: optimized.optimizedSize,
            sourceDimensions: optimized.sourceDimensions,
            sha256: optimized.sha256,
            dimensions: { width: optimized.width, height: optimized.height },
          });
          toast.success('Imagen guardada en Mi Biblioteca para reutilizarla.');
          const originalWillBeUsed = Boolean(stored.originalDataUrl || stored.isOriginalFile);
          const requestedOriginalWasNotKept = preserveOriginal && !originalWillBeUsed;
          const importMessage = requestedOriginalWasNotKept
            ? `No se pudo conservar la fuente completa (${formatBytes(optimized.originalSize)}). Se usará la versión guardada a ${optimized.width}×${optimized.height} px (${formatBytes(optimized.optimizedSize)}) en esta escena y al reutilizarla.`
            : wasDownscaled && !originalWillBeUsed
              ? `Se usará ${optimized.width}×${optimized.height} px (${formatBytes(optimized.optimizedSize)}) en esta escena y al reutilizarla. Activá «Conservar también el original al cargar desde Galería» para usar la fuente completa.`
              : originalWillBeUsed
                ? optimized.isOriginalFile
                  ? `Se usará el original completo (${optimized.sourceDimensions.width}×${optimized.sourceDimensions.height} px, ${formatBytes(optimized.originalSize)}); no se guarda una copia extra.`
                  : `Se usará el original completo (${optimized.sourceDimensions.width}×${optimized.sourceDimensions.height} px, ${formatBytes(optimized.originalSize)}). La versión optimizada (${optimized.width}×${optimized.height} px) ocupa ${formatBytes(optimized.optimizedSize)} en Mi Biblioteca.`
                : `Imagen guardada a ${optimized.width}×${optimized.height} px (${formatBytes(optimized.optimizedSize)}; origen: ${optimized.sourceDimensions.width}×${optimized.sourceDimensions.height} px).`;
          setGalleryImportSummary({
            warning: requestedOriginalWasNotKept || (wasDownscaled && !originalWillBeUsed) || Boolean(lowResolutionMessage),
            message: [importMessage, lowResolutionMessage].filter(Boolean).join(' '),
          });
          return {
            dataUrl: stored.originalDataUrl || (preserveOriginal ? optimized.originalDataUrl : undefined) || stored.dataUrl,
            cleanName,
          };
        } catch (error) {
          console.warn('No se pudo guardar la imagen del Estudio en Mi Biblioteca:', error);
          toast.error('La imagen se agregó a la escena, pero no se pudo guardar en Mi Biblioteca.');
          const originalWillBeUsed = Boolean(optimized.isOriginalFile || (preserveOriginal && optimized.originalDataUrl));
          const importMessage = preserveOriginal && !originalWillBeUsed
            ? `No se pudo guardar en Mi Biblioteca ni conservar la fuente completa (${formatBytes(optimized.originalSize)}); se usará ${optimized.width}×${optimized.height} px (${formatBytes(optimized.optimizedSize)}) en esta escena.`
            : wasDownscaled && !originalWillBeUsed
              ? `Se usará ${optimized.width}×${optimized.height} px (${formatBytes(optimized.optimizedSize)}) en esta escena. No se pudo guardar en Mi Biblioteca; activá «Conservar también el original al cargar desde Galería» para usar la fuente completa.`
              : originalWillBeUsed
                ? `Se usará el original completo (${optimized.sourceDimensions.width}×${optimized.sourceDimensions.height} px, ${formatBytes(optimized.originalSize)}). No se pudo guardar en Mi Biblioteca para reutilizarlo.`
                : `La imagen se agregó a la escena a ${optimized.width}×${optimized.height} px (${formatBytes(optimized.optimizedSize)}), pero no pudo guardarse en Mi Biblioteca para reutilizarla.`;
          setGalleryImportSummary({
            warning: true,
            message: [importMessage, lowResolutionMessage].filter(Boolean).join(' '),
          });
          return { dataUrl: preserveOriginal ? optimized.originalDataUrl || optimized.dataUrl : optimized.dataUrl, cleanName };
        }
      }
    } catch {
      // Fallback to FileReader below
    }

    const rawDataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result) {
          resolve(String(reader.result));
        } else {
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
    if (!rawDataUrl) return null;
    const rawDimensions = await readSceneImageDimensions(rawDataUrl);
    const rawLongestSide = rawDimensions ? Math.max(rawDimensions.width, rawDimensions.height) : null;
    const fallbackResolutionNotice = rawLongestSide !== null && rawLongestSide < (purpose === 'background' ? 1200 : 700)
      ? `La fuente mide ${rawLongestSide} px en el lado mayor; puede verse borrosa al ampliarla.`
      : '';

    try {
      const stored = await registerImmutableAsset(cleanName || 'Imagen de escena', 'image', rawDataUrl);
      toast.success('Imagen guardada en Mi Biblioteca para reutilizarla.');
      setGalleryImportSummary({
        message: [`Se usó y guardó el archivo original completo (${formatBytes(file.size)}).`, fallbackResolutionNotice].filter(Boolean).join(' '),
        warning: Boolean(fallbackResolutionNotice),
      });
      return { dataUrl: stored.dataUrl, cleanName };
    } catch (error) {
      console.warn('No se pudo guardar la imagen del Estudio en Mi Biblioteca:', error);
      toast.error('La imagen se agregó a la escena, pero no se pudo guardar en Mi Biblioteca.');
      setGalleryImportSummary({
        message: [`Se usó el archivo original completo (${formatBytes(file.size)}), pero no pudo guardarse en Mi Biblioteca para reutilizarlo.`, fallbackResolutionNotice].filter(Boolean).join(' '),
        warning: true,
      });
      return { dataUrl: rawDataUrl, cleanName };
    }
  };

  const showSelectedAssetQuality = (
    asset: {
      url: string;
      name: string;
      type?: string;
      hasOriginal?: boolean;
      sourceDimensions?: { width: number; height: number };
      originalSize?: number;
      optimizedSize?: number;
    },
    purpose: 'background' | 'prop'
  ) => {
    const checkId = ++selectedAssetQualityCheckRef.current;
    if (asset.type === 'video') {
      setGalleryImportSummary({ message: `Se usará el video «${asset.name}» seleccionado.`, warning: false });
      return;
    }
    setGalleryImportSummary({ message: `Revisando la resolución de «${asset.name}»…`, warning: false });
    void readSceneImageDimensions(asset.url).then((dimensions) => {
      if (selectedAssetQualityCheckRef.current !== checkId) return;
      const renditionLabel = asset.hasOriginal === undefined
        ? 'archivo seleccionado'
        : asset.hasOriginal ? 'original guardado' : 'versión guardada';
      const renditionSize = asset.hasOriginal ? asset.originalSize : asset.optimizedSize;
      const sizeLabel = renditionSize ? ` · ${formatBytes(renditionSize)}` : '';
      if (!dimensions) {
        setGalleryImportSummary({
          message: `Se usará «${asset.name}», pero no se pudieron medir sus dimensiones.`,
          warning: false,
        });
        return;
      }
      const longestSide = Math.max(dimensions.width, dimensions.height);
      const threshold = purpose === 'background' ? 1200 : 700;
      const isLowResolution = longestSide < threshold;
      const sourceDimensionsLabel = asset.sourceDimensions
        && (asset.sourceDimensions.width !== dimensions.width || asset.sourceDimensions.height !== dimensions.height)
        ? ` · origen: ${asset.sourceDimensions.width} × ${asset.sourceDimensions.height} px`
        : '';
      setGalleryImportSummary({
        warning: isLowResolution,
        message: isLowResolution
          ? `Se usará el ${renditionLabel} de «${asset.name}» a ${dimensions.width} × ${dimensions.height} px${sizeLabel}${sourceDimensionsLabel}. Puede verse borrosa al ampliarla; en Mi Biblioteca podés usar «Importar mejor versión» antes de volver a elegirla.`
          : `Se usará el ${renditionLabel} de «${asset.name}» a ${dimensions.width} × ${dimensions.height} px${sizeLabel}${sourceDimensionsLabel}.`,
      });
    });
  };

  const handleQuickGalleryPick = async (file: File) => {
    setIsOptimizingGallery(true);
    setGalleryImportSummary(null);
    const result = await readOptimizedOrRaw(file, 'background', keepGalleryOriginal);
    if (result) {
      setForm((prev) => ({
        ...prev,
        backgroundUrl: result.dataUrl,
        backgroundOffset: undefined,
        name: prev.name || result.cleanName || 'Nuevo Mapa',
        locationBanner: prev.locationBanner || result.cleanName || prev.name,
      }));
      triggerHaptic('confirm');
    }
    setIsOptimizingGallery(false);
  };

  const handleAddPropFromGallery = async (file: File) => {
    setIsOptimizingGallery(true);
    setGalleryImportSummary(null);
    const result = await readOptimizedOrRaw(file, 'prop', keepGalleryOriginal);
    if (result) {
      const nextProp: SceneProp = {
        id: `prop-${Date.now()}`,
        name: result.cleanName || 'Imagen en mapa',
        assetUrl: result.dataUrl,
        normalizedX: 50,
        normalizedY: 50,
        scale: 1.0,
        zIndex: 15,
        anchor: 'center',
        visible: true,
      };
      setForm((prev) => ({ ...prev, props: [...prev.props, nextProp] }));
      triggerHaptic('confirm');
    }
    setIsOptimizingGallery(false);
  };

  const handleDuplicateProp = (prop: SceneProp, variantId?: string) => {
    const duplicate = duplicateSceneProp(prop);
    if (variantId) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => {
          if (variant.id !== variantId || variant.props === undefined) return variant;
          const nextProps = [...variant.props];
          const sourceIndex = nextProps.findIndex((item) => item.id === prop.id);
          if (sourceIndex < 0) return variant;
          nextProps.splice(sourceIndex + 1, 0, duplicate);
          return { ...variant, props: nextProps };
        }),
      }));
    } else {
      setForm((previous) => {
        const nextProps = [...previous.props];
        const sourceIndex = nextProps.findIndex((item) => item.id === prop.id);
        if (sourceIndex < 0) return previous;
        nextProps.splice(sourceIndex + 1, 0, duplicate);
        return { ...previous, props: nextProps };
      });
    }
    triggerHaptic('confirm');
    toast.success(`Se duplicó «${prop.name || 'Imagen'}».`);
  };

  const handleDeleteProp = (prop: SceneProp, variantId?: string) => {
    const sourceProps = variantId
      ? form.variants.find((variant) => variant.id === variantId)?.props || []
      : form.props;
    const originalIndex = sourceProps.findIndex((item) => item.id === prop.id);
    if (originalIndex < 0) return;
    const propSnapshot = JSON.parse(JSON.stringify(prop)) as SceneProp;
    setForm((previous) => variantId
      ? {
          ...previous,
          variants: previous.variants.map((variant) => variant.id === variantId
            ? { ...variant, props: (variant.props || []).filter((item) => item.id !== prop.id) }
            : variant),
        }
      : { ...previous, props: previous.props.filter((item) => item.id !== prop.id) });
    toast(`Imagen «${prop.name || 'Sin nombre'}» quitada.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => {
          if (variantId) {
            const variant = previous.variants.find((item) => item.id === variantId);
            if (!variant || (variant.props || []).some((item) => item.id === propSnapshot.id)) return previous;
            const props = [...(variant.props || [])];
            props.splice(Math.min(originalIndex, props.length), 0, propSnapshot);
            return {
              ...previous,
              variants: previous.variants.map((item) => item.id === variantId ? { ...item, props } : item),
            };
          }
          if (previous.props.some((item) => item.id === propSnapshot.id)) return previous;
          const props = [...previous.props];
          props.splice(Math.min(originalIndex, props.length), 0, propSnapshot);
          return { ...previous, props };
        }),
      },
    });
  };

  const handleSetAllPropsVisibility = (visible: boolean, variantId?: string) => {
    const variant = variantId ? form.variants.find((item) => item.id === variantId) : undefined;
    const targetProps = variantId ? variant?.props || [] : form.props;
    if (targetProps.length === 0 || targetProps.every((prop) => (prop.visible !== false) === visible)) return;
    const previousVisibility = new Map(targetProps.map((prop) => [prop.id, prop.visible]));
    setForm((previous) => variantId
      ? {
          ...previous,
          variants: previous.variants.map((item) => item.id === variantId
            ? { ...item, props: (item.props || []).map((prop) => ({ ...prop, visible })) }
            : item),
        }
      : { ...previous, props: previous.props.map((prop) => ({ ...prop, visible })) });
    const targetLabel = variant ? ` de ${variant.name || 'la variante'}` : '';
    toast(visible ? `Todas las imágenes${targetLabel} quedarán visibles al entrar.` : `Todas las imágenes${targetLabel} quedarán ocultas al entrar.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => variantId
          ? {
              ...previous,
              variants: previous.variants.map((item) => item.id === variantId
                ? { ...item, props: (item.props || []).map((prop) => previousVisibility.has(prop.id)
                  ? { ...prop, visible: previousVisibility.get(prop.id) }
                  : prop) }
                : item),
            }
          : {
              ...previous,
              props: previous.props.map((prop) => previousVisibility.has(prop.id)
                ? { ...prop, visible: previousVisibility.get(prop.id) }
                : prop),
            }),
      },
    });
  };

  const handleSetPropsVisibilityForIds = (visible: boolean, propIds: string[], variantId?: string) => {
    const variant = variantId ? form.variants.find((item) => item.id === variantId) : undefined;
    const selectedIds = new Set(propIds);
    const targetProps = (variantId ? variant?.props || [] : form.props)
      .filter((prop) => selectedIds.has(prop.id));
    if (targetProps.length === 0 || targetProps.every((prop) => (prop.visible !== false) === visible)) return;
    const previousVisibility = new Map(targetProps.map((prop) => [prop.id, prop.visible]));
    setForm((previous) => variantId
      ? {
          ...previous,
          variants: previous.variants.map((item) => item.id === variantId
            ? { ...item, props: (item.props || []).map((prop) => selectedIds.has(prop.id) ? { ...prop, visible } : prop) }
            : item),
        }
      : { ...previous, props: previous.props.map((prop) => selectedIds.has(prop.id) ? { ...prop, visible } : prop) });
    const targetLabel = variant ? ` de ${variant.name || 'la variante'}` : '';
    const targetCount = targetProps.length === 1 ? '1 imagen filtrada' : `${targetProps.length} imágenes filtradas`;
    const verb = targetProps.length === 1 ? 'quedará' : 'quedarán';
    toast(`${targetCount}${targetLabel} ${verb} ${visible ? 'visible' : 'oculta'}${targetProps.length === 1 ? '' : 's'} al entrar.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => variantId
          ? {
              ...previous,
              variants: previous.variants.map((item) => item.id === variantId
                ? { ...item, props: (item.props || []).map((prop) => previousVisibility.has(prop.id)
                  ? { ...prop, visible: previousVisibility.get(prop.id) }
                  : prop) }
                : item),
            }
          : {
              ...previous,
              props: previous.props.map((prop) => previousVisibility.has(prop.id)
                ? { ...prop, visible: previousVisibility.get(prop.id) }
                : prop),
            }),
      },
    });
  };

  const handleSetAllCharactersVisibility = (visible: boolean) => {
    const targets = form.activeCharacters !== undefined
      ? form.activeCharacters
        .filter((character) => character.presence !== 'in_reserve')
        .map((character) => ({ id: character.id, isHidden: character.isHidden }))
      : form.suggestedNpcIds.map((id) => ({ id, isHidden: form.characterRevealSettings[id]?.isHidden }));
    if (targets.length === 0 || targets.every((character) => (character.isHidden !== true) === visible)) return;
    const previousVisibility = new Map(targets.map((character) => [character.id, character.isHidden]));
    setForm((previous) => previous.activeCharacters !== undefined
      ? {
          ...previous,
          activeCharacters: previous.activeCharacters.map((character) =>
            character.presence === 'in_reserve' ? character : { ...character, isHidden: !visible }
          ),
        }
      : {
          ...previous,
          characterRevealSettings: previous.suggestedNpcIds.reduce((settings, id) => ({
            ...settings,
            [id]: { ...(settings[id] || {}), isHidden: !visible },
          }), { ...previous.characterRevealSettings }),
        });
    toast(visible ? 'Todos los personajes en escena quedarán visibles al entrar.' : 'Todos los personajes en escena quedarán ocultos al entrar.', {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => previous.activeCharacters !== undefined
          ? {
              ...previous,
              activeCharacters: previous.activeCharacters.map((character) => previousVisibility.has(character.id)
                ? { ...character, isHidden: previousVisibility.get(character.id) }
                : character),
            }
          : {
              ...previous,
              characterRevealSettings: previous.suggestedNpcIds.reduce((settings, id) => previousVisibility.has(id)
                ? { ...settings, [id]: { ...(settings[id] || {}), isHidden: previousVisibility.get(id) } }
                : settings, { ...previous.characterRevealSettings }),
            }),
      },
    });
  };

  const handleSetAllVariantCharactersVisibility = (variantId: string, visible: boolean) => {
    const variant = form.variants.find((item) => item.id === variantId);
    const targets = (variant?.activeCharacters || [])
      .filter((character) => character.presence !== 'in_reserve');
    if (!variant || targets.length === 0 || targets.every((character) => (character.isHidden !== true) === visible)) return;
    const previousVisibility = new Map(targets.map((character) => [character.id, character.isHidden]));
    setForm((previous) => ({
      ...previous,
      variants: previous.variants.map((item) => item.id === variantId
        ? {
            ...item,
            activeCharacters: (item.activeCharacters || []).map((character) =>
              character.presence === 'in_reserve' ? character : { ...character, isHidden: !visible }
            ),
          }
        : item),
    }));
    toast(visible ? `Los personajes de ${variant.name} quedarán visibles al entrar.` : `Los personajes de ${variant.name} quedarán ocultos al entrar.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => ({
          ...previous,
          variants: previous.variants.map((item) => item.id === variantId
            ? {
                ...item,
                activeCharacters: (item.activeCharacters || []).map((character) => previousVisibility.has(character.id)
                  ? { ...character, isHidden: previousVisibility.get(character.id) }
                  : character),
              }
            : item),
        })),
      },
    });
  };

  const handleSetAllVariantSuggestedVisibility = (variantId: string, visible: boolean) => {
    const variant = form.variants.find((item) => item.id === variantId);
    if (!variant || form.suggestedNpcIds.length === 0) return;
    const targets = form.suggestedNpcIds.map((id) =>
      variant.characterRevealSettings?.[id]?.isHidden ?? form.characterRevealSettings[id]?.isHidden
    );
    if (targets.every((isHidden) => (isHidden !== true) === visible)) return;
    const previousOverrides = new Map(form.suggestedNpcIds.map((id) => [id, variant.characterRevealSettings?.[id]?.isHidden]));
    setForm((previous) => ({
      ...previous,
      variants: previous.variants.map((item) => item.id === variantId
        ? {
            ...item,
            characterRevealSettings: previous.suggestedNpcIds.reduce((settings, id) => ({
              ...settings,
              [id]: { ...(settings[id] || {}), isHidden: !visible },
            }), { ...item.characterRevealSettings }),
          }
        : item),
    }));
    toast(visible ? `Los NPCs sugeridos de ${variant.name} quedarán visibles al entrar.` : `Los NPCs sugeridos de ${variant.name} quedarán ocultos al entrar.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => ({
          ...previous,
          variants: previous.variants.map((item) => {
            if (item.id !== variantId) return item;
            const characterRevealSettings = { ...item.characterRevealSettings };
            previousOverrides.forEach((isHidden, id) => {
              const setting = { ...(characterRevealSettings[id] || {}) };
              if (isHidden === undefined) delete setting.isHidden;
              else setting.isHidden = isHidden;
              if (Object.keys(setting).length === 0) delete characterRevealSettings[id];
              else characterRevealSettings[id] = setting;
            });
            return { ...item, characterRevealSettings };
          }),
        })),
      },
    });
  };

  const handleSetFilteredCharactersVisibility = (visible: boolean) => {
    const selectedIds = form.activeCharacters !== undefined
      ? form.activeCharacters
        .filter((character) => matchesCharacterSearch(character.name)
          && matchesCharacterVisibility(character)
          && character.presence !== 'in_reserve')
        .map((character) => character.id)
      : campaignCharacters
        .filter((character) => form.suggestedNpcIds.includes(character.id)
          && matchesCharacterSearch(character.name)
          && (characterVisibilityFilter === 'all'
            || (characterVisibilityFilter === 'hidden'
              ? form.characterRevealSettings[character.id]?.isHidden === true
              : form.characterRevealSettings[character.id]?.isHidden !== true)))
        .map((character) => character.id);
    const selected = new Set(selectedIds);
    const previousVisibility = new Map(selectedIds.map((id) => [id, form.activeCharacters !== undefined
      ? form.activeCharacters.find((character) => character.id === id)?.isHidden
      : form.characterRevealSettings[id]?.isHidden]));
    if (selectedIds.length === 0 || Array.from(previousVisibility.values()).every((isHidden) => (isHidden !== true) === visible)) return;

    setForm((previous) => previous.activeCharacters !== undefined
      ? {
          ...previous,
          activeCharacters: previous.activeCharacters.map((character) => selected.has(character.id)
            ? { ...character, isHidden: !visible }
            : character),
        }
      : {
          ...previous,
          characterRevealSettings: selectedIds.reduce((settings, id) => ({
            ...settings,
            [id]: { ...(settings[id] || {}), isHidden: !visible },
          }), { ...previous.characterRevealSettings }),
        });
    const count = selectedIds.length;
    toast(`${count} ${count === 1 ? 'personaje filtrado' : 'personajes filtrados'} quedarán ${visible ? 'visibles' : 'ocultos'} al entrar.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => previous.activeCharacters !== undefined
          ? {
              ...previous,
              activeCharacters: previous.activeCharacters.map((character) => previousVisibility.has(character.id)
                ? { ...character, isHidden: previousVisibility.get(character.id) }
                : character),
            }
          : {
              ...previous,
              characterRevealSettings: selectedIds.reduce((settings, id) => {
                const setting = { ...(settings[id] || {}) };
                const isHidden = previousVisibility.get(id);
                if (isHidden === undefined) delete setting.isHidden;
                else setting.isHidden = isHidden;
                if (Object.keys(setting).length === 0) delete settings[id];
                else settings[id] = setting;
                return settings;
              }, { ...previous.characterRevealSettings }),
            }),
      },
    });
  };

  const handleSetFilteredVariantCharactersVisibility = (variantId: string, visible: boolean) => {
    const variant = form.variants.find((item) => item.id === variantId);
    if (!variant) return;
    const filter = variantCharacterFilters[variantId] || { query: '', visibility: 'all' as const };
    const query = filter.query.trim().toLocaleLowerCase();
    const matchesFilter = (name: string, isHidden: boolean | undefined, inReserve = false) => {
      if (query && !name.toLocaleLowerCase().includes(query)) return false;
      if (filter.visibility === 'all') return true;
      if (inReserve) return false;
      return filter.visibility === 'hidden' ? isHidden === true : isHidden !== true;
    };
    if (variant.activeCharacters !== undefined) {
      const selectedIds = new Set(variant.activeCharacters
        .filter((character) => character.presence !== 'in_reserve'
          && matchesFilter(character.name, character.isHidden))
        .map((character) => character.id));
      const previousVisibility = new Map(variant.activeCharacters
        .filter((character) => selectedIds.has(character.id))
        .map((character) => [character.id, character.isHidden]));
      if (selectedIds.size === 0 || Array.from(previousVisibility.values()).every((isHidden) => (isHidden !== true) === visible)) return;
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((item) => item.id === variantId
          ? { ...item, activeCharacters: (item.activeCharacters || []).map((character) => selectedIds.has(character.id) ? { ...character, isHidden: !visible } : character) }
          : item),
      }));
      toast(`${selectedIds.size} ${selectedIds.size === 1 ? 'personaje filtrado' : 'personajes filtrados'} de ${variant.name} quedarán ${visible ? 'visibles' : 'ocultos'} al entrar.`, {
        action: { label: 'Deshacer', onClick: () => setForm((previous) => ({
          ...previous,
          variants: previous.variants.map((item) => item.id === variantId
            ? { ...item, activeCharacters: (item.activeCharacters || []).map((character) => previousVisibility.has(character.id) ? { ...character, isHidden: previousVisibility.get(character.id) } : character) }
            : item),
        })) },
      });
      return;
    }

    const selectedIds = campaignCharacters
      .filter((character) => form.suggestedNpcIds.includes(character.id))
      .filter((character) => {
        const isHidden = variant.characterRevealSettings?.[character.id]?.isHidden ?? form.characterRevealSettings[character.id]?.isHidden;
        return matchesFilter(character.name, isHidden);
      })
      .map((character) => character.id);
    if (selectedIds.length === 0) return;
    const previousOverrides = new Map(selectedIds.map((id) => [id, variant.characterRevealSettings?.[id]?.isHidden]));
    const effectiveStates = selectedIds.map((id) => variant.characterRevealSettings?.[id]?.isHidden ?? form.characterRevealSettings[id]?.isHidden);
    if (effectiveStates.every((isHidden) => (isHidden !== true) === visible)) return;
    setForm((previous) => ({
      ...previous,
      variants: previous.variants.map((item) => item.id === variantId
        ? { ...item, characterRevealSettings: selectedIds.reduce((settings, id) => ({ ...settings, [id]: { ...(settings[id] || {}), isHidden: !visible } }), { ...item.characterRevealSettings }) }
        : item),
    }));
    toast(`${selectedIds.length} ${selectedIds.length === 1 ? 'NPC filtrado' : 'NPCs filtrados'} de ${variant.name} quedarán ${visible ? 'visibles' : 'ocultos'} al entrar.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => ({
          ...previous,
          variants: previous.variants.map((item) => {
            if (item.id !== variantId) return item;
            const characterRevealSettings = { ...item.characterRevealSettings };
            previousOverrides.forEach((isHidden, id) => {
              const setting = { ...(characterRevealSettings[id] || {}) };
              if (isHidden === undefined) delete setting.isHidden;
              else setting.isHidden = isHidden;
              if (Object.keys(setting).length === 0) delete characterRevealSettings[id];
              else characterRevealSettings[id] = setting;
            });
            return { ...item, characterRevealSettings };
          }),
        })),
      },
    });
  };

  const handleDuplicateCharacter = (characterId: string, variantId?: string) => {
    if (variantId) {
      const variant = form.variants.find((item) => item.id === variantId);
      if (!variant) return;
      const baseCharacters = form.activeCharacters !== undefined
        ? cloneCharactersOnScreen(form.activeCharacters)
        : resolveSuggestedCharacters({
            suggestedNpcIds: form.suggestedNpcIds,
            characterRevealSettings: form.characterRevealSettings,
          }, campaignCharacters);
      const characters = variant.activeCharacters !== undefined
        ? cloneCharactersOnScreen(variant.activeCharacters)
        : form.activeCharacters !== undefined
          ? baseCharacters
          : resolveSuggestedCharacters({
              suggestedNpcIds: form.suggestedNpcIds,
              characterRevealSettings: { ...form.characterRevealSettings, ...variant.characterRevealSettings },
            }, campaignCharacters);
      const sourceIndex = characters.findIndex((character) => character.id === characterId || character.characterId === characterId);
      const source = characters[sourceIndex];
      if (!source || source.presence === 'in_reserve') return;
      const duplicate = duplicateSceneCharacter(source, characters);
      characters.splice(sourceIndex + 1, 0, duplicate);
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((item) => item.id === variantId
          ? { ...item, activeCharacters: characters }
          : item),
      }));
      toast.success(`Se duplicó «${source.name}» en ${variant.name}.`);
    } else {
      const characters = form.activeCharacters !== undefined
        ? cloneCharactersOnScreen(form.activeCharacters)
        : resolveSuggestedCharacters({
            suggestedNpcIds: form.suggestedNpcIds,
            characterRevealSettings: form.characterRevealSettings,
          }, campaignCharacters);
      const sourceIndex = characters.findIndex((character) => character.id === characterId || character.characterId === characterId);
      const source = characters[sourceIndex];
      if (!source || source.presence === 'in_reserve') return;
      const duplicate = duplicateSceneCharacter(source, characters);
      characters.splice(sourceIndex + 1, 0, duplicate);
      setForm((previous) => ({ ...previous, activeCharacters: characters }));
      toast.success(`Se duplicó «${source.name}».`);
    }
    triggerHaptic('confirm');
  };

  const handleVariantPropGalleryPick = async (file: File) => {
    const targetVariantId = variantPropUploadId;
    if (!targetVariantId) return;
    setIsOptimizingGallery(true);
    setGalleryImportSummary(null);
    const result = await readOptimizedOrRaw(file, 'prop', keepGalleryOriginal);
    if (result) {
      const nextProp = createScenePropFromAsset({ url: result.dataUrl, name: result.cleanName });
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => {
          if (variant.id !== targetVariantId) return variant;
          return appendScenePropToVariant(variant, previous.props, nextProp);
        }),
      }));
      triggerHaptic('confirm');
      toast.success(`Se agregó «${result.cleanName}» a la variante.`);
    }
    setVariantPropUploadId(null);
    setIsOptimizingGallery(false);
  };

  const handleVariantGalleryPick = async (file: File) => {
    if (!variantUploadId) return;
    setIsOptimizingGallery(true);
    setGalleryImportSummary(null);
    const result = await readOptimizedOrRaw(file, 'background', keepGalleryOriginal);
    if (result) {
      setForm((prev) => ({
        ...prev,
        variants: prev.variants.map((v) =>
          v.id === variantUploadId
            ? {
              ...v,
              backgroundUrl: result.dataUrl,
              name: v.name || result.cleanName || 'Variante',
            }
            : v
        ),
      }));
      triggerHaptic('confirm');
    }
    setVariantUploadId(null);
    setIsOptimizingGallery(false);
  };

  const handleCaptureLiveState = () => {
    if (!isSceneDraftReady || !currentDisplayState) return;
    const snapshot = captureSceneConditionsFromDisplay(currentDisplayState, sceneToEdit);
    const formBeforeCapture = form;
    setForm((prev) => ({
      ...prev,
      name: prev.name || currentDisplayState.sceneName || 'Escena Capturada',
      backgroundUrl: snapshot.backgroundUrl || prev.backgroundUrl,
      backgroundOffset: snapshot.backgroundOffset,
      fitMode: snapshot.fitMode || 'cover',
      locationBanner: snapshot.locationBanner || prev.locationBanner || currentDisplayState.sceneName,
      subtitle: snapshot.subtitle ?? prev.subtitle,
      locationBannerVisible: snapshot.locationBannerVisible ?? true,
      weather: snapshot.weather || 'none',
      weatherIntensity: snapshot.weatherIntensity ?? 0.5,
      lighting: snapshot.lighting || 'normal',
      ambientAudioUrl: snapshot.ambientAudioUrl ?? prev.ambientAudioUrl,
      ambientVolume: snapshot.ambientVolume ?? prev.ambientVolume,
      ambientPlaying: snapshot.ambientPlaying ?? prev.ambientPlaying,
      sceneTransitionStyle: snapshot.sceneTransitionStyle || prev.sceneTransitionStyle,
      props: snapshot.props || [],
      activeCharacters: snapshot.activeCharacters || [],
      tacticalGrid: snapshot.tacticalGrid,
      defaultCamera: snapshot.defaultCamera || prev.defaultCamera,
      lights: snapshot.lights,
      emitters: snapshot.emitters,
      mapFog: snapshot.mapFog,
      activeVariantId: snapshot.activeVariantId || prev.activeVariantId,
    }));
    triggerHaptic('confirm');
    toast.success('Se copió la mesa actual a esta escena', {
      description: 'Reemplazó fondo, ambiente, imágenes y personajes del formulario.',
      action: { label: 'Deshacer', onClick: () => setForm(formBeforeCapture) },
    });
  };

  const openVisualEditor = (variantId: string | null = null) => {
    setVisualEditorVariantId(variantId);
    setIsVisualEditorOpen(true);
  };

  const baseEntryCamera: CameraTransform = form.defaultCamera || {
    focalPoint: { x: 50, y: 50 },
    zoom: 1,
  };
  const openEntryCameraEditor = (variantId: string | null = null) => {
    setEntryCameraVariantId(variantId);
    setIsEntryCameraEditorOpen(true);
  };
  const entryCameraVariant = isEntryCameraEditorOpen && entryCameraVariantId
    ? form.variants.find((variant) => variant.id === entryCameraVariantId) || null
    : null;
  const entryCameraInheritsBase = Boolean(entryCameraVariant) &&
    entryCameraVariant?.focalPoint === undefined && entryCameraVariant?.zoom === undefined;
  const entryCameraInitialValue: CameraTransform = {
    focalPoint: { ...(entryCameraVariant?.focalPoint || baseEntryCamera.focalPoint) },
    zoom: entryCameraVariant?.zoom ?? baseEntryCamera.zoom,
  };

  const baseEntryCharacters = form.activeCharacters !== undefined
    ? cloneCharactersOnScreen(form.activeCharacters)
    : resolveSuggestedCharacters({ suggestedNpcIds: form.suggestedNpcIds, characterRevealSettings: form.characterRevealSettings }, campaignCharacters);
  const entryCameraCharacters = entryCameraVariant?.activeCharacters !== undefined
    ? cloneCharactersOnScreen(entryCameraVariant.activeCharacters)
    : form.activeCharacters !== undefined
      ? baseEntryCharacters
      : resolveSuggestedCharacters({
          suggestedNpcIds: form.suggestedNpcIds,
          characterRevealSettings: { ...form.characterRevealSettings, ...entryCameraVariant?.characterRevealSettings },
        }, campaignCharacters);
  const entryCameraProps = cloneSceneProps(
    entryCameraVariant?.props !== undefined ? entryCameraVariant.props : form.props
  );
  const presentationVariant = form.variants.find((variant) => variant.id === presentationVariantId) || null;
  const presentationProps = cloneSceneProps(presentationVariant?.props ?? form.props);
  const presentationCharacters = presentationVariant?.activeCharacters !== undefined
    ? cloneCharactersOnScreen(presentationVariant.activeCharacters)
    : form.activeCharacters !== undefined
      ? baseEntryCharacters
      : resolveSuggestedCharacters({
          suggestedNpcIds: form.suggestedNpcIds,
          characterRevealSettings: { ...form.characterRevealSettings, ...presentationVariant?.characterRevealSettings },
        }, campaignCharacters);
  const presentationCues = getSceneRevealCueSequence(presentationProps, presentationCharacters);
  const presentationAvailableElements = [
    ...presentationProps.filter((prop) => prop.visible !== false).map((prop) => ({ id: `prop:${prop.id}`, name: prop.name || 'Imagen', type: 'prop' as const })),
    ...presentationCharacters
      .filter((character) => character.isHidden !== true && character.presence !== 'in_reserve')
      .map((character) => ({ id: `character:${character.id}`, name: character.name || 'Personaje', type: 'character' as const })),
  ];
  const presentationElementNames = Object.fromEntries([
    ...presentationProps.map((prop) => [`prop:${prop.id}`, prop.name || 'Imagen']),
    ...presentationCharacters.map((character) => [`character:${character.id}`, character.name || 'Personaje']),
  ]);
  const presentationSettings = { ...form.presentationCueSettings, ...presentationVariant?.presentationCueSettings };
  const presentationSoundTracks = [...BUILTIN_SFX, ...(campaign?.customSfx || [])];

  const handleCreateSequentialMoments = () => {
    const props = cloneSceneProps(presentationProps).map((prop, index) => ({
      ...prop,
      visible: false,
      revealGroup: undefined,
      revealOrder: index + 1,
    }));
    const characters = cloneCharactersOnScreen(presentationCharacters).map((character, index) => character.presence === 'in_reserve'
      ? character
      : {
        ...character,
        isHidden: true,
        revealGroup: undefined,
        revealOrder: props.length + index + 1,
      });

    if (presentationVariant) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => variant.id === presentationVariant.id
          ? { ...variant, props, activeCharacters: characters }
          : variant),
      }));
    } else if (form.activeCharacters !== undefined) {
      setForm((previous) => ({ ...previous, props, activeCharacters: characters }));
    } else {
      const characterRevealSettings = { ...form.characterRevealSettings };
      characters.forEach((character, index) => {
        if (character.presence === 'in_reserve') return;
        const characterId = character.characterId || character.id;
        characterRevealSettings[characterId] = {
          ...characterRevealSettings[characterId],
          isHidden: true,
          revealGroup: undefined,
          revealOrder: props.length + index + 1,
        };
      });
      setForm((previous) => ({ ...previous, props, characterRevealSettings }));
    }
  };

  const handleAppendSequentialMoments = () => {
    if (presentationAvailableElements.length === 0) return;
    const availableIds = new Set(presentationAvailableElements.map((element) => element.id));
    const hiddenOrders = [
      ...presentationProps.flatMap((prop, index) => prop.visible === false
        ? [Number.isFinite(prop.revealOrder) ? prop.revealOrder! : index]
        : []),
      ...presentationCharacters.flatMap((character, index) => character.isHidden === true && character.presence !== 'in_reserve'
        ? [Number.isFinite(character.revealOrder) ? character.revealOrder! : presentationProps.length + index]
        : []),
    ];
    let nextOrder = Math.max(-1, ...hiddenOrders) + 1;
    const props = cloneSceneProps(presentationProps).map((prop) => availableIds.has(`prop:${prop.id}`)
      ? { ...prop, visible: false, revealGroup: undefined, revealOrder: nextOrder++ }
      : prop);
    const characters = cloneCharactersOnScreen(presentationCharacters).map((character) => availableIds.has(`character:${character.id}`)
      ? { ...character, isHidden: true, revealGroup: undefined, revealOrder: nextOrder++ }
      : character);
    const selectedCharacters = characters.filter((character) => availableIds.has(`character:${character.id}`));
    const hasSelectedProps = presentationProps.some((prop) => availableIds.has(`prop:${prop.id}`));
    const hasSelectedCharacters = selectedCharacters.length > 0;
    const updateCharacterSettings = (current: Record<string, SceneCharacterRevealSetting>) => {
      const next = { ...current };
      selectedCharacters.forEach((character) => {
        const characterId = character.characterId || character.id;
        next[characterId] = {
          ...next[characterId],
          isHidden: true,
          revealGroup: undefined,
          revealOrder: character.revealOrder,
        };
      });
      return next;
    };

    if (presentationVariant) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => {
          if (variant.id !== presentationVariant.id) return variant;
          const updatedVariant = { ...variant };
          if (hasSelectedProps) updatedVariant.props = props;
          if (hasSelectedCharacters) {
            if (variant.activeCharacters !== undefined || form.activeCharacters !== undefined) {
              updatedVariant.activeCharacters = characters;
            } else {
              updatedVariant.characterRevealSettings = updateCharacterSettings(variant.characterRevealSettings || {});
            }
          }
          return updatedVariant;
        }),
      }));
    } else if (form.activeCharacters !== undefined) {
      setForm((previous) => ({
        ...previous,
        ...(hasSelectedProps ? { props } : {}),
        ...(hasSelectedCharacters ? { activeCharacters: characters } : {}),
      }));
    } else {
      setForm((previous) => ({
        ...previous,
        ...(hasSelectedProps ? { props } : {}),
        ...(hasSelectedCharacters ? { characterRevealSettings: updateCharacterSettings(previous.characterRevealSettings) } : {}),
      }));
    }
    toast.success(`Se agregaron ${presentationAvailableElements.length} momento(s) al final de la secuencia.`);
  };

  const handleCreateMoment = (label: string, elementIds: string[]) => {
    const selected = new Set(elementIds);
    const hiddenOrders = [
      ...presentationProps.flatMap((prop, index) => prop.visible === false
        ? [Number.isFinite(prop.revealOrder) ? prop.revealOrder! : index]
        : []),
      ...presentationCharacters.flatMap((character, index) => character.isHidden === true && character.presence !== 'in_reserve'
        ? [Number.isFinite(character.revealOrder) ? character.revealOrder! : presentationProps.length + index]
        : []),
    ];
    const nextOrder = Math.max(-1, ...hiddenOrders) + 1;
    const existingGroups = new Set([
      ...presentationProps.filter((prop) => prop.visible === false).map((prop) => prop.revealGroup?.trim().toLocaleLowerCase()).filter(Boolean),
      ...presentationCharacters.filter((character) => character.isHidden === true).map((character) => character.revealGroup?.trim().toLocaleLowerCase()).filter(Boolean),
    ]);
    const baseLabel = label.trim() || `Momento ${presentationCues.length + 1}`;
    let group = baseLabel;
    let suffix = 2;
    while (existingGroups.has(group.toLocaleLowerCase())) {
      group = `${baseLabel} (${suffix})`;
      suffix += 1;
    }

    const props = cloneSceneProps(presentationProps).map((prop) => selected.has(`prop:${prop.id}`)
      ? { ...prop, visible: false, revealGroup: group, revealOrder: nextOrder }
      : prop);
    const characters = cloneCharactersOnScreen(presentationCharacters).map((character) => selected.has(`character:${character.id}`)
      ? { ...character, isHidden: true, revealGroup: group, revealOrder: nextOrder }
      : character);
    const hasSelectedProps = presentationProps.some((prop) => selected.has(`prop:${prop.id}`));
    const hasSelectedCharacters = presentationCharacters.some((character) => selected.has(`character:${character.id}`));
    const selectedCharacters = characters.filter((character) => selected.has(`character:${character.id}`));
    const updateCharacterSettings = (current: Record<string, SceneCharacterRevealSetting>) => {
      const next = { ...current };
      selectedCharacters.forEach((character) => {
        const characterId = character.characterId || character.id;
        next[characterId] = { ...next[characterId], isHidden: true, revealGroup: group, revealOrder: nextOrder };
      });
      return next;
    };

    if (presentationVariant) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => {
          if (variant.id !== presentationVariant.id) return variant;
          const updatedVariant = { ...variant };
          if (hasSelectedProps) updatedVariant.props = props;
          if (hasSelectedCharacters) {
            if (variant.activeCharacters !== undefined || form.activeCharacters !== undefined) {
              updatedVariant.activeCharacters = characters;
            } else {
              updatedVariant.characterRevealSettings = updateCharacterSettings(variant.characterRevealSettings || {});
            }
          }
          return updatedVariant;
        }),
      }));
    } else if (form.activeCharacters !== undefined) {
      setForm((previous) => ({
        ...previous,
        ...(hasSelectedProps ? { props } : {}),
        ...(hasSelectedCharacters ? { activeCharacters: characters } : {}),
      }));
    } else {
      setForm((previous) => ({
        ...previous,
        ...(hasSelectedProps ? { props } : {}),
        ...(hasSelectedCharacters ? { characterRevealSettings: updateCharacterSettings(previous.characterRevealSettings) } : {}),
      }));
    }
  };

  const handleMovePresentationCue = (index: number, direction: 'up' | 'down') => {
    const targetIndex = index + (direction === 'up' ? -1 : 1);
    if (index < 0 || targetIndex < 0 || targetIndex >= presentationCues.length) return;

    const reorderedCues = [...presentationCues];
    const [movedCue] = reorderedCues.splice(index, 1);
    reorderedCues.splice(targetIndex, 0, movedCue);
    const revealOrderByElement = new Map<string, number>();
    reorderedCues.forEach((cue, cueIndex) => {
      cue.elements.forEach((element) => revealOrderByElement.set(`${element.type}:${element.id}`, cueIndex + 1));
    });

    const hasOrderedProps = presentationCues.some((cue) => cue.elements.some((element) => element.type === 'prop'));
    const hasOrderedCharacters = presentationCues.some((cue) => cue.elements.some((element) => element.type === 'character'));
    const props = cloneSceneProps(presentationProps).map((prop) => {
      const revealOrder = revealOrderByElement.get(`prop:${prop.id}`);
      return revealOrder === undefined ? prop : { ...prop, revealOrder };
    });
    const characters = cloneCharactersOnScreen(presentationCharacters).map((character) => {
      const revealOrder = revealOrderByElement.get(`character:${character.id}`);
      return revealOrder === undefined ? character : { ...character, revealOrder };
    });
    const updateCharacterSettings = (current: Record<string, SceneCharacterRevealSetting>) => {
      const next = { ...current };
      presentationCharacters.forEach((character) => {
        const revealOrder = revealOrderByElement.get(`character:${character.id}`);
        if (revealOrder === undefined) return;
        const characterId = character.characterId || character.id;
        next[characterId] = { ...next[characterId], revealOrder };
      });
      return next;
    };

    if (presentationVariant) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => {
          if (variant.id !== presentationVariant.id) return variant;
          const updatedVariant = { ...variant };
          if (hasOrderedProps) updatedVariant.props = props;
          if (hasOrderedCharacters) {
            if (variant.activeCharacters !== undefined || form.activeCharacters !== undefined) {
              updatedVariant.activeCharacters = characters;
            } else {
              updatedVariant.characterRevealSettings = updateCharacterSettings(variant.characterRevealSettings || {});
            }
          }
          return updatedVariant;
        }),
      }));
    } else if (form.activeCharacters !== undefined) {
      setForm((previous) => ({
        ...previous,
        ...(hasOrderedProps ? { props } : {}),
        ...(hasOrderedCharacters ? { activeCharacters: characters } : {}),
      }));
    } else {
      setForm((previous) => ({
        ...previous,
        ...(hasOrderedProps ? { props } : {}),
        ...(hasOrderedCharacters ? { characterRevealSettings: updateCharacterSettings(previous.characterRevealSettings) } : {}),
      }));
    }
  };

  const handleShowPresentationCueAtEntry = (index: number) => {
    const cue = presentationCues[index];
    if (!cue) return;
    const propIds = new Set(cue.propIds);
    const characterIds = new Set(cue.characterIds);
    const hasProps = propIds.size > 0;
    const hasCharacters = characterIds.size > 0;
    const props = cloneSceneProps(presentationProps).map((prop) => propIds.has(prop.id)
      ? { ...prop, visible: true, revealGroup: undefined, revealOrder: undefined }
      : prop);
    const characters = cloneCharactersOnScreen(presentationCharacters).map((character) => characterIds.has(character.id)
      ? { ...character, isHidden: false, revealGroup: undefined, revealOrder: undefined }
      : character);
    const updateCharacterSettings = (current: Record<string, SceneCharacterRevealSetting>) => {
      const next = { ...current };
      presentationCharacters.filter((character) => characterIds.has(character.id)).forEach((character) => {
        const characterId = character.characterId || character.id;
        next[characterId] = { ...next[characterId], isHidden: false, revealGroup: undefined, revealOrder: undefined };
      });
      return next;
    };
    if (presentationVariant) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => {
          if (variant.id !== presentationVariant.id) return variant;
          const updatedVariant = { ...variant };
          if (hasProps) updatedVariant.props = props;
          if (hasCharacters) {
            if (variant.activeCharacters !== undefined || form.activeCharacters !== undefined) {
              updatedVariant.activeCharacters = characters;
            } else {
              updatedVariant.characterRevealSettings = updateCharacterSettings(variant.characterRevealSettings || {});
            }
          }
          return updatedVariant;
        }),
      }));
    } else if (form.activeCharacters !== undefined) {
      setForm((previous) => ({
        ...previous,
        ...(hasProps ? { props } : {}),
        ...(hasCharacters ? { activeCharacters: characters } : {}),
      }));
    } else {
      setForm((previous) => ({
        ...previous,
        ...(hasProps ? { props } : {}),
        ...(hasCharacters ? { characterRevealSettings: updateCharacterSettings(previous.characterRevealSettings) } : {}),
      }));
    }
  };

  const handlePresentationCueChange = (key: string, value: ScenePresentationCueSettings) => {
    if (presentationVariant) {
      const variantId = presentationVariant.id;
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => variant.id === variantId
          ? { ...variant, presentationCueSettings: { ...(variant.presentationCueSettings || {}), [key]: value } }
          : variant),
      }));
      return;
    }
    setForm((previous) => ({
      ...previous,
      presentationCueSettings: { ...previous.presentationCueSettings, [key]: value },
    }));
  };
  const entryCameraPreviewState: DisplayState = {
    ...(currentDisplayState || {
      sceneName: form.name,
      backgroundUrl: form.backgroundUrl,
      characters: [],
      weather: 'none',
      weatherIntensity: 0.5,
      lighting: 'normal',
      locationBanner: { text: form.name, visible: true },
      isBlackout: false,
      shakeTrigger: 0,
      lightningTrigger: 0,
      ambientAudioUrl: '',
      ambientPlaying: false,
      ambientVolume: 0.5,
      lastSfx: null,
      combatState: { isActive: false, round: 0, currentTurnIndex: 0, combatants: [] },
    }),
    currentSceneId: sceneToEdit?.id,
    sceneName: form.name,
    backgroundUrl: entryCameraVariant?.backgroundUrl || form.backgroundUrl,
    backgroundOffset: entryCameraVariant?.backgroundUrl && entryCameraVariant.backgroundUrl !== form.backgroundUrl
      ? undefined
      : form.backgroundOffset,
    backgroundType: (templateSourceScene || sceneToEdit)?.backgroundType || 'image',
    videoConfig: (templateSourceScene || sceneToEdit)?.videoConfig,
    fitMode: entryCameraVariant?.fitMode || form.fitMode,
    focalPoint: entryCameraInitialValue.focalPoint,
    zoom: entryCameraInitialValue.zoom,
    camera: entryCameraInitialValue,
    cameraTransition: { transitionId: 'scene-entry-editor-preview', durationMs: 0 },
    characters: entryCameraCharacters,
    props: entryCameraProps,
    weather: entryCameraVariant?.weather || form.weather,
    weatherIntensity: entryCameraVariant?.weatherIntensity ?? form.weatherIntensity,
    lighting: entryCameraVariant?.lighting || form.lighting,
    locationBanner: {
      text: entryCameraVariant?.locationBanner || form.locationBanner || form.name,
      subtitle: entryCameraVariant?.subtitle ?? form.subtitle,
      visible: entryCameraVariant?.locationBannerVisible ?? form.locationBannerVisible,
    },
    ambientAudioUrl: entryCameraVariant?.ambientAudioUrl || form.ambientAudioUrl,
    ambientVolume: entryCameraVariant?.ambientVolume ?? form.ambientVolume,
    ambientPlaying: entryCameraVariant?.ambientPlaying ?? form.ambientPlaying,
    mapFog: form.mapFog || { enabled: false, revealedAreas: [] },
    lights: entryCameraVariant?.lights || form.lights || [],
    emitters: entryCameraVariant?.emitters || form.emitters || [],
    tacticalGrid: entryCameraVariant?.tacticalGrid || form.tacticalGrid,
    isBlackout: false,
    activeHandout: null,
    activeRecap: null,
    dialogue: null,
    cinematicDialogue: null,
    lastSfx: null,
    spotlightCharId: null,
    stagePing: undefined,
    combatState: { isActive: false, round: 0, currentTurnIndex: 0, combatants: [] },
  };

  const handleSaveEntryCamera = (camera: CameraTransform | null) => {
    if (entryCameraVariantId) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => variant.id === entryCameraVariantId
          ? {
            ...variant,
            focalPoint: camera ? { ...camera.focalPoint } : undefined,
            zoom: camera?.zoom,
          }
          : variant),
      }));
    } else if (camera) {
      setForm((previous) => ({
        ...previous,
        defaultCamera: { focalPoint: { ...camera.focalPoint }, zoom: camera.zoom },
      }));
    }
    setIsEntryCameraEditorOpen(false);
  };

  const visualEditorVariant = isVisualEditorOpen && visualEditorVariantId
    ? form.variants.find((variant) => variant.id === visualEditorVariantId) || null
    : null;
  const visualEditorCharacters = visualEditorVariant?.activeCharacters !== undefined
    ? cloneCharactersOnScreen(visualEditorVariant.activeCharacters)
    : form.activeCharacters !== undefined
      ? cloneCharactersOnScreen(form.activeCharacters)
      : resolveSuggestedCharacters({
          suggestedNpcIds: form.suggestedNpcIds,
          characterRevealSettings: { ...form.characterRevealSettings, ...visualEditorVariant?.characterRevealSettings },
        }, campaignCharacters);
  const visualEditorProps = cloneSceneProps(
    visualEditorVariant?.props !== undefined ? visualEditorVariant.props : form.props
  );
  const visualEditorBackground = visualEditorVariant?.backgroundUrl || form.backgroundUrl;
  const visualEditorInitialState: DisplayState = {
    ...(currentDisplayState || {
      sceneName: form.name,
      backgroundUrl: visualEditorBackground,
      characters: [],
      weather: 'none',
      weatherIntensity: 0.5,
      lighting: 'normal',
      locationBanner: { text: form.name, visible: true },
      isBlackout: false,
      shakeTrigger: 0,
      lightningTrigger: 0,
      ambientAudioUrl: '',
      ambientPlaying: false,
      ambientVolume: 0.5,
      lastSfx: null,
      combatState: { isActive: false, round: 0, currentTurnIndex: 0, combatants: [] },
    }),
    currentSceneId: sceneToEdit?.id,
    sceneName: form.name,
    backgroundUrl: visualEditorBackground,
    fitMode: visualEditorVariant?.fitMode || form.fitMode,
    focalPoint: visualEditorVariant?.focalPoint || sceneToEdit?.focalPoint || currentDisplayState?.focalPoint,
    characters: visualEditorCharacters,
    props: visualEditorProps,
    weather: visualEditorVariant?.weather || form.weather,
    lighting: visualEditorVariant?.lighting || form.lighting,
    tacticalGrid: visualEditorVariant?.tacticalGrid || form.tacticalGrid,
  };

  const handleApplyVisualEditor = async (
    characters: CharacterOnScreen[],
    props: SceneProp[],
    _applyDirectlyToLive: boolean,
    _transitions?: ElementTransitionDirective[],
    backgroundUrl?: string,
    tacticalGrid?: TacticalGridConfig
  ) => {
    if (visualEditorVariantId) {
      setForm((previous) => ({
        ...previous,
        variants: previous.variants.map((variant) => variant.id === visualEditorVariantId
          ? {
            ...variant,
            backgroundUrl: backgroundUrl || variant.backgroundUrl || previous.backgroundUrl,
            props: cloneSceneProps(props),
            activeCharacters: cloneCharactersOnScreen(characters),
            tacticalGrid: tacticalGrid ? { ...tacticalGrid } : variant.tacticalGrid,
          }
          : variant),
      }));
    } else {
      setForm((previous) => ({
        ...previous,
        backgroundUrl: backgroundUrl || previous.backgroundUrl,
        backgroundOffset: backgroundUrl && backgroundUrl !== previous.backgroundUrl
          ? undefined
          : previous.backgroundOffset,
        props: cloneSceneProps(props),
        activeCharacters: cloneCharactersOnScreen(characters),
        tacticalGrid: tacticalGrid ? { ...tacticalGrid } : previous.tacticalGrid,
      }));
    }
    setIsVisualEditorOpen(false);
  };

  const handleAddVariant = () => {
    const idx = form.variants.length + 1;
    const nextVariant: SceneVariant = {
      id: `variant-${Date.now()}-${idx}`,
      name: idx === 1 ? 'Noche / Alternativo' : `Variante ${idx}`,
      backgroundUrl: form.backgroundUrl,
      fitMode: form.fitMode,
      lighting: form.lighting === 'normal' ? 'night' : form.lighting,
      weather: form.weather,
      weatherIntensity: form.weatherIntensity,
    };
    setForm((prev) => ({ ...prev, variants: [...prev.variants, nextVariant] }));
    triggerHaptic('light');
  };

  const handleDuplicateVariant = (variant: SceneVariant) => {
    const duplicate = JSON.parse(JSON.stringify(variant)) as SceneVariant;
    duplicate.id = generateId('variant');
    duplicate.name = `${variant.name || 'Variante'} (copia)`;
    setForm((previous) => ({ ...previous, variants: [...previous.variants, duplicate] }));
    triggerHaptic('light');
    toast.success(`Variante «${duplicate.name}» duplicada.`);
  };

  const handleDeleteVariant = (variant: SceneVariant, variantIndex: number) => {
    const variantSnapshot = JSON.parse(JSON.stringify(variant)) as SceneVariant;
    const wasInitial = form.activeVariantId === variant.id;
    setForm((previous) => ({
      ...previous,
      variants: previous.variants.filter((item) => item.id !== variant.id),
      activeVariantId: previous.activeVariantId === variant.id ? null : previous.activeVariantId,
    }));
    toast(`Variante «${variant.name || 'Sin nombre'}» eliminada.`, {
      action: {
        label: 'Deshacer',
        onClick: () => setForm((previous) => {
          if (previous.variants.some((item) => item.id === variantSnapshot.id)) return previous;
          const variants = [...previous.variants];
          variants.splice(Math.min(variantIndex, variants.length), 0, variantSnapshot);
          return {
            ...previous,
            variants,
            activeVariantId: wasInitial && previous.activeVariantId === null
              ? variantSnapshot.id
              : previous.activeVariantId,
          };
        }),
      },
    });
  };

  const handleMoveVariant = (variantId: string, direction: -1 | 1) => {
    setForm((previous) => {
      const fromIndex = previous.variants.findIndex((variant) => variant.id === variantId);
      const toIndex = fromIndex + direction;
      if (fromIndex < 0 || toIndex < 0 || toIndex >= previous.variants.length) return previous;
      const variants = [...previous.variants];
      [variants[fromIndex], variants[toIndex]] = [variants[toIndex], variants[fromIndex]];
      return { ...previous, variants };
    });
    triggerHaptic('light');
  };

  const handleToggleSuggestedNpc = (charId: string) => {
    setForm((prev) => {
      const exists = prev.suggestedNpcIds.includes(charId);
      const suggestedNpcIds = exists
        ? prev.suggestedNpcIds.filter((id) => id !== charId)
        : [...prev.suggestedNpcIds, charId];
      return { ...prev, suggestedNpcIds };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.backgroundUrl || isSavingScene || isSavingSceneDraft) return;
    setIsSavingScene(true);
    setSaveError('');
    try {
      await onSave(buildSceneSnapshot());
      initialFormSnapshotRef.current = JSON.stringify(form);
      await deleteSceneDraft().catch(() => {});
      setSceneDraftSavedForm(null);
      setSceneDraftSaveError('');
      setSceneDraftErrorForm(null);
      onClose();
    } catch (error) {
      console.error('Error guardando escena:', error);
      setSaveError('No se pudieron guardar los cambios. La escena sigue abierta; revisá el almacenamiento e intentá de nuevo.');
    } finally {
      setIsSavingScene(false);
    }
  };

  const requestClose = () => {
    if (isSavingScene || isPreparingTemplate || previewingTemplateId) return;
    if (isSavingSceneDraft) {
      toast.info('Esperá a que termine la protección del borrador antes de cerrar.');
      return;
    }
    if (JSON.stringify(form) !== initialFormSnapshotRef.current) {
      const shouldDiscard = window.confirm('Hay cambios sin guardar. ¿Querés cerrar el Estudio de Escena y descartarlos?');
      if (!shouldDiscard) return;
      void deleteSceneDraft().catch(() => {});
    }
    onClose();
  };

  const tabButtonStyle = (tab: StudioTab): React.CSSProperties => ({
    flex: 1,
    minWidth: '84px',
    padding: '8px 10px',
    borderRadius: '8px',
    border:
      activeTab === tab
        ? '1px solid rgba(245, 158, 11, 0.55)'
        : '1px solid rgba(148, 163, 184, 0.2)',
    background: activeTab === tab ? 'rgba(245, 158, 11, 0.16)' : 'rgba(15, 23, 42, 0.65)',
    color: activeTab === tab ? '#fde68a' : '#cbd5e1',
    fontSize: '0.78rem',
    fontWeight: 700,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    cursor: 'pointer',
  });

  const missingSceneName = !form.name.trim();
  const missingSceneBackground = !form.backgroundUrl;
  const normalizedSceneName = form.name.trim().toLocaleLowerCase();
  const duplicateSceneNameCount = normalizedSceneName
    ? (campaign?.scenes || []).filter((scene) => scene.id !== sceneToEdit?.id
      && scene.id !== templateSourceScene?.id
      && scene.name?.trim().toLocaleLowerCase() === normalizedSceneName).length
    : 0;
  const incompleteVariants = form.variants.filter((variant) => !variant.backgroundUrl);
  const unnamedVariants = form.variants.filter((variant) => !variant.name.trim());
  const variantNameCounts = new Map<string, number>();
  form.variants.forEach((variant) => {
    const normalizedName = variant.name.trim().toLocaleLowerCase();
    if (normalizedName) variantNameCounts.set(normalizedName, (variantNameCounts.get(normalizedName) || 0) + 1);
  });
  const duplicatedVariantCount = form.variants.filter((variant) => {
    const normalizedName = variant.name.trim().toLocaleLowerCase();
    return normalizedName && (variantNameCounts.get(normalizedName) || 0) > 1;
  }).length;
  const essentialPreparationCount = Number(!missingSceneName) + Number(!missingSceneBackground);
  const preparedCharacterCount = form.activeCharacters !== undefined
    ? form.activeCharacters.length
    : form.suggestedNpcIds.length;
  const preparedCharacterVisibility = form.activeCharacters !== undefined
    ? form.activeCharacters.filter((character) => character.presence !== 'in_reserve').map((character) => character.isHidden)
    : form.suggestedNpcIds.map((id) => form.characterRevealSettings[id]?.isHidden);
  const canShowAllPreparedCharacters = preparedCharacterVisibility.length > 0
    && preparedCharacterVisibility.some((isHidden) => isHidden === true);
  const canHideAllPreparedCharacters = preparedCharacterVisibility.length > 0
    && preparedCharacterVisibility.some((isHidden) => isHidden !== true);
  const hiddenBasePropCount = form.props.filter((prop) => prop.visible === false).length;
  const hiddenBaseCharacterCount = form.activeCharacters !== undefined
    ? form.activeCharacters.filter((character) => character.presence !== 'in_reserve' && character.isHidden === true).length
    : form.suggestedNpcIds.filter((id) => form.characterRevealSettings[id]?.isHidden === true).length;
  const hiddenVariantPropCount = form.variants.reduce(
    (count, variant) => count + (variant.props ?? form.props).filter((prop) => prop.visible === false).length,
    0
  );
  const getHiddenVariantCharacterCount = (variant: SceneVariant) => {
    const variantCharacters = variant.activeCharacters ?? form.activeCharacters;
    if (variantCharacters !== undefined) {
      return variantCharacters.filter((character) => character.presence !== 'in_reserve'
        && (variant.characterRevealSettings?.[character.id]?.isHidden ?? character.isHidden) === true).length;
    }
    return form.suggestedNpcIds.filter((id) =>
      (variant.characterRevealSettings?.[id]?.isHidden ?? form.characterRevealSettings[id]?.isHidden) === true
    ).length;
  };
  const hiddenVariantCharacterCount = form.variants.reduce(
    (count, variant) => count + getHiddenVariantCharacterCount(variant),
    0
  );
  const currentFormSnapshot = JSON.stringify(form);
  const hasUnsavedChanges = currentFormSnapshot !== initialFormSnapshotRef.current;
  const hasCurrentDraftSaveError = Boolean(sceneDraftSaveError && sceneDraftErrorForm === form);

  return (
    <div className="modal-overlay" onClick={requestClose}>
      <div
        className="modal-content scene-studio"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '660px', overflowY: 'auto' }}
      >
        <div className="modal-header">
          <h2>{sceneToEdit ? 'Estudio de Escena' : 'Nueva Escena Preparada'}</h2>
          <button type="button" className="modal-close" onClick={requestClose} aria-label="Cerrar" disabled={isSavingScene || isSavingSceneDraft || isPreparingTemplate || Boolean(previewingTemplateId)}>
            <X size={20} />
          </button>
        </div>

        {!sceneToEdit && (
          <div style={{ marginBottom: '12px' }}>
            <button type="button" className="btn-secondary-sm" disabled={!isSceneDraftReady || isSavingScene || isPreparingTemplate} onClick={() => void openSceneTemplatePicker()}>
              <BookOpen size={14} />
              <span>Crear desde plantilla</span>
            </button>
          </div>
        )}

        {showTemplatePicker && (
          <div style={{ marginBottom: '12px', padding: '12px', borderRadius: '10px', background: 'rgba(15,23,42,0.82)', border: '1px solid rgba(148,163,184,0.25)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <strong style={{ color: '#e2e8f0', fontSize: '0.84rem' }}>Plantillas de escena</strong>
              <button type="button" className="btn-secondary-sm" disabled={isSavingScene || isPreparingTemplate} onClick={() => setShowTemplatePicker(false)}>Cerrar</button>
            </div>
            {isPreparingTemplate && (
              <p role="status" style={{ margin: '0 0 8px', color: '#bae6fd', fontSize: '0.74rem' }}>
                Preparando la plantilla y revisando la calidad de sus imágenes…
              </p>
            )}
            {previewingTemplateId && (
              <p role="status" style={{ margin: '0 0 8px', color: '#bae6fd', fontSize: '0.74rem' }}>
                Cargando la vista previa y revisando sus imágenes…
              </p>
            )}
            {isLoadingTemplates ? (
              <p style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Cargando plantillas…</p>
            ) : sceneTemplates.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '0.78rem' }}>Todavía no guardaste plantillas. Podés guardar una desde el Estudio de Escena.</p>
            ) : (
              <div style={{ display: 'grid', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
                {sceneTemplates.map((template) => (
                  <div key={template.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', padding: '7px', borderRadius: '8px', border: '1px solid rgba(148,163,184,0.2)', background: 'rgba(30,41,59,0.7)' }}>
                    {template.thumbnailUrl && <img src={template.thumbnailUrl} alt="" style={{ width: '56px', height: '36px', objectFit: 'cover', borderRadius: '5px', flexShrink: 0 }} />}
                    <button
                      type="button"
                      disabled={!isSceneDraftReady || isSavingScene || isPreparingTemplate || Boolean(previewingTemplateId)}
                      onClick={() => void selectSceneTemplate(template.id)}
                      style={{ display: 'block', flex: 1, minWidth: 0, padding: '4px', border: 0, background: 'transparent', color: '#e2e8f0', textAlign: 'left', cursor: 'pointer' }}
                    >
                      <strong style={{ display: 'block', fontSize: '0.8rem' }}>{preparingTemplateId === template.id ? 'Preparando…' : template.name}</strong>
                      {template.description && <span style={{ display: 'block', color: '#94a3b8', fontSize: '0.7rem' }}>{template.description}</span>}
                      <span style={{ display: 'block', color: '#fbbf24', fontSize: '0.66rem', marginTop: '2px' }}>Usar esta plantilla</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary-sm"
                      disabled={isSavingScene || isPreparingTemplate || Boolean(previewingTemplateId) || !template.sceneSnapshot}
                      onClick={() => void previewSceneTemplate(template)}
                      aria-label={`Vista previa de ${template.name}`}
                      style={{ flexShrink: 0 }}
                    >
                      {previewingTemplateId === template.id ? 'Cargando…' : 'Vista previa'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {templateSavedMessage && <p role="status" style={{ color: '#6ee7b7', fontSize: '0.76rem', margin: '0 0 10px' }}>{templateSavedMessage}</p>}
        {templateError && <p role="alert" style={{ color: '#fca5a5', fontSize: '0.76rem', margin: '0 0 10px' }}>{templateError}</p>}
        {saveError && <p role="alert" style={{ color: '#fca5a5', fontSize: '0.8rem', margin: '0 0 10px' }}>{saveError}</p>}

        {/* 1-Tap capture from live stage */}
        {currentDisplayState && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '8px 12px',
              marginBottom: '12px',
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.32)',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '0.78rem', color: '#a7f3d0', fontWeight: 600 }}>
              ¿Ya armaste el mapa, personajes o clima en la mesa?
            </span>
            <button
              type="button"
              data-testid="scene-edit-capture-live-btn"
              disabled={!isSceneDraftReady || isSavingScene || isPreparingTemplate}
              onClick={handleCaptureLiveState}
              style={{
                background: 'rgba(16, 185, 129, 0.24)',
                border: '1px solid rgba(16, 185, 129, 0.55)',
                color: '#ecfdf5',
                borderRadius: '8px',
                padding: '6px 10px',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <BookmarkCheck size={14} />
              <span>Capturar mesa actual</span>
            </button>
          </div>
        )}

        {recoveredSceneDraft && (
          <section
            aria-label="Borrador recuperable"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              marginBottom: '12px',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid rgba(96,165,250,0.42)',
              background: 'rgba(30,64,175,0.2)',
            }}
          >
            <span style={{ color: '#dbeafe', fontSize: '0.78rem', fontWeight: 600 }}>
              Hay cambios recientes del Estudio que no se guardaron en la escena.
            </span>
            <div style={{ display: 'flex', gap: '7px' }}>
              <button type="button" className="btn-secondary-sm" onClick={discardRecoveredSceneDraft}>Descartar borrador</button>
              <button type="button" className="btn-primary-sm" onClick={restoreSceneDraft}>Recuperar cambios</button>
            </div>
          </section>
        )}

        {recoveredImageSources && (
          <p
            role="status"
            style={{ margin: '0 0 12px', padding: '9px 11px', borderRadius: '9px', border: '1px solid rgba(96,165,250,0.4)', background: 'rgba(30,64,175,0.16)', color: '#dbeafe', fontSize: '0.76rem' }}
          >
            Se recuperó una versión de mayor calidad desde Mi Biblioteca. Guardá los cambios para actualizar la escena.
          </p>
        )}

        <section
          aria-label="Progreso de preparación"
          className="scene-studio-progress"
          style={{
            marginBottom: '12px',
            padding: '10px 12px',
            borderRadius: '10px',
            border: '1px solid rgba(148,163,184,0.2)',
            background: 'rgba(15,23,42,0.62)',
          }}
        >
          <div className="scene-studio-summary" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              {essentialPreparationCount === 2
                ? <CircleCheck size={16} color="#6ee7b7" />
                : <AlertCircle size={16} color="#fbbf24" />}
              <strong style={{ color: '#e2e8f0', fontSize: '0.8rem' }}>
                Preparación esencial: {essentialPreparationCount}/2
              </strong>
            </div>
            <span role="status" style={{ color: !isSceneDraftReady || isSavingScene || isPreparingTemplate ? '#bae6fd' : hasCurrentDraftSaveError ? '#fca5a5' : hasUnsavedChanges ? '#fde68a' : '#a7f3d0', fontSize: '0.7rem', fontWeight: 600 }}>
              {!isSceneDraftReady
                ? sceneToEdit ? 'Cargando escena y revisando imágenes…' : 'Preparando borrador…'
                : isPreparingTemplate
                ? 'Preparando plantilla e imágenes…'
                : isSavingScene
                ? 'Guardando cambios…'
                : isSavingSceneDraft
                ? 'Protegiendo cambios…'
                : hasCurrentDraftSaveError
                ? 'Borrador sin proteger'
                : sceneDraftSavedForm === form && hasUnsavedChanges
                ? 'Cambios protegidos en este dispositivo'
                : hasUnsavedChanges
                ? 'Hay cambios sin guardar'
                : sceneToEdit ? 'Escena guardada' : 'Borrador nuevo'}
            </span>
            <button
              type="button"
              className="btn-secondary-sm"
              disabled={!isSceneDraftReady || missingSceneBackground || isOptimizingGallery || isSavingScene || isPreparingTemplate}
              onClick={() => setPreviewScene(buildSceneSnapshot(true))}
              title={missingSceneBackground ? 'Elegí un fondo para previsualizar la escena' : 'Ver la escena como la verá el grupo'}
            >
              <Eye size={14} />
              <span>Vista previa</span>
            </button>
          </div>
          {hasCurrentDraftSaveError && (
            <div role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
              <p style={{ margin: 0, color: '#fecaca', fontSize: '0.72rem', lineHeight: 1.4 }}>
                {sceneDraftSaveError}
              </p>
              <button
                type="button"
                className="btn-secondary-sm"
                disabled={isSavingSceneDraft}
                onClick={() => void writeSceneDraft(form)}
              >
                {isSavingSceneDraft ? 'Reintentando…' : 'Reintentar'}
              </button>
            </div>
          )}
          <div className="scene-studio-issues" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
            {missingSceneName ? (
              <button type="button" onClick={() => setActiveTab('conditions')} style={preparationIssueStyle}>
                Falta el nombre · Ir a Condiciones
              </button>
            ) : (
              <span className="scene-studio-extra" style={preparationReadyStyle}>Nombre listo</span>
            )}
            {duplicateSceneNameCount > 0 && (
              <button type="button" onClick={() => setActiveTab('conditions')} style={preparationIssueStyle}>
                El nombre coincide con {duplicateSceneNameCount} {duplicateSceneNameCount === 1 ? 'escena' : 'escenas'} · Ir a Condiciones
              </button>
            )}
            {missingSceneBackground ? (
              <button type="button" onClick={() => setActiveTab('conditions')} style={preparationIssueStyle}>
                Falta el fondo · Ir a Condiciones
              </button>
            ) : (
              <span className="scene-studio-extra" style={preparationReadyStyle}>Fondo listo</span>
            )}
            {incompleteVariants.map((variant) => (
              <button key={variant.id} type="button" onClick={() => setActiveTab('variants')} style={preparationIssueStyle}>
                Variante «{variant.name || 'Sin nombre'}» usa el fondo base
              </button>
            ))}
            {unnamedVariants.length > 0 && (
              <button type="button" onClick={() => setActiveTab('variants')} style={preparationIssueStyle}>
                {unnamedVariants.length} {unnamedVariants.length === 1 ? 'variante sin nombre' : 'variantes sin nombre'} · Ir a Variantes
              </button>
            )}
            {duplicatedVariantCount > 0 && (
              <button type="button" onClick={() => setActiveTab('variants')} style={preparationIssueStyle}>
                {duplicatedVariantCount} {duplicatedVariantCount === 1 ? 'variante repite nombre' : 'variantes repiten nombre'} · Ir a Variantes
              </button>
            )}
          </div>
          <div className="scene-studio-extra" style={{ marginTop: '7px', color: '#94a3b8', fontSize: '0.72rem' }}>
            {form.props.length} imágenes · {preparedCharacterCount} personajes · {form.variants.length} variantes
            <span style={{ color: '#64748b' }}> · Imágenes, personajes y variantes son opcionales.</span>
          </div>
          <div aria-label="Resumen de elementos ocultos al entrar" className={hiddenBasePropCount + hiddenBaseCharacterCount + hiddenVariantPropCount + hiddenVariantCharacterCount === 0 ? 'scene-studio-extra' : undefined} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginTop: '7px', color: '#cbd5e1', fontSize: '0.72rem' }}>
            {hiddenBasePropCount + hiddenBaseCharacterCount + hiddenVariantPropCount + hiddenVariantCharacterCount === 0 ? (
              <span style={{ color: '#94a3b8' }}>Sin elementos ocultos al entrar.</span>
            ) : (
              <>
                <span>Ocultos al entrar · Base: {hiddenBasePropCount} imágenes y {hiddenBaseCharacterCount} personajes</span>
                <span style={{ color: '#64748b' }}>·</span>
                <span>Variantes: {hiddenVariantPropCount} apariciones de imágenes y {hiddenVariantCharacterCount} de personajes</span>
                {(hiddenBasePropCount > 0 || hiddenBaseCharacterCount > 0) && (
                  <button type="button" className="btn-secondary-sm" onClick={() => setActiveTab(hiddenBasePropCount > 0 ? 'props' : 'characters')}>
                    Revisar base
                  </button>
                )}
                {(hiddenVariantPropCount > 0 || hiddenVariantCharacterCount > 0) && (
                  <button type="button" className="btn-secondary-sm" onClick={() => setActiveTab('variants')}>
                    Revisar variantes
                  </button>
                )}
              </>
            )}
          </div>
        </section>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Secciones de escena"
          className="scene-studio-tabs"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}
        >
          <button
            type="button"
            role="tab"
            disabled={isSavingScene || isPreparingTemplate}
            aria-selected={activeTab === 'conditions'}
            onClick={() => setActiveTab('conditions')}
            style={tabButtonStyle('conditions')}
          >
            <Sliders size={13} />
            <span>Condiciones</span>
          </button>
          <button
            type="button"
            role="tab"
            disabled={isSavingScene || isPreparingTemplate}
            aria-selected={activeTab === 'props'}
            data-testid="scene-edit-tab-props"
            onClick={() => setActiveTab('props')}
            style={tabButtonStyle('props')}
          >
            <Layers size={13} />
            <span>Imágenes ({form.props.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            disabled={isSavingScene || isPreparingTemplate}
            aria-selected={activeTab === 'variants'}
            data-testid="scene-edit-tab-variants"
            onClick={() => setActiveTab('variants')}
            style={tabButtonStyle('variants')}
          >
            <Sparkles size={13} />
            <span>Variantes ({form.variants.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            disabled={isSavingScene || isPreparingTemplate}
            aria-selected={activeTab === 'characters'}
            data-testid="scene-edit-tab-characters"
            onClick={() => setActiveTab('characters')}
            style={tabButtonStyle('characters')}
          >
            <Users size={13} />
            <span>
              Personajes ({form.activeCharacters?.length ?? form.suggestedNpcIds.length})
            </span>
          </button>
          <button
            type="button"
            role="tab"
            disabled={isSavingScene || isPreparingTemplate}
            aria-selected={activeTab === 'moments'}
            onClick={() => setActiveTab('moments')}
            style={tabButtonStyle('moments')}
          >
            <Clapperboard size={13} />
            <span>Momentos</span>
          </button>
        </div>

        {galleryImportSummary && (
          <div
            role="status"
            style={{
              margin: '0 0 12px',
              padding: '8px 10px',
              borderRadius: '8px',
              border: galleryImportSummary.warning ? '1px solid rgba(251,191,36,0.38)' : '1px solid rgba(52,211,153,0.32)',
              background: galleryImportSummary.warning ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)',
              color: galleryImportSummary.warning ? '#fde68a' : '#a7f3d0',
              fontSize: '0.74rem',
              lineHeight: 1.45,
            }}
          >
            {galleryImportSummary.message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="master-form">
          <fieldset disabled={!isSceneDraftReady || isSavingScene || isPreparingTemplate} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <datalist id={REVEAL_GROUP_DATALIST_ID}>
            {revealGroupSuggestions.map((group) => <option key={group} value={group} />)}
          </datalist>
          {activeTab === 'moments' && (
            <div style={{ display: 'grid', gap: '12px' }}>
              {form.variants.length > 0 && (
                <label style={{ display: 'grid', gap: '5px', color: '#cbd5e1', fontSize: '0.76rem' }}>
                  Preparación de la secuencia
                  <select
                    className="master-input"
                    value={presentationVariantId}
                    onChange={(event) => setPresentationVariantId(event.target.value)}
                  >
                    <option value="base">Escena base</option>
                    {form.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name}</option>)}
                  </select>
                </label>
              )}
              <ScenePresentationEditor
                key={presentationVariantId}
                cues={presentationCues}
                availableElementCount={presentationProps.length + presentationCharacters.filter((character) => character.presence !== 'in_reserve').length}
                availableElements={presentationAvailableElements}
                elementNames={presentationElementNames}
                settings={presentationSettings}
                soundTracks={presentationSoundTracks}
                onChange={handlePresentationCueChange}
                onMoveCue={handleMovePresentationCue}
                onShowCueAtEntry={handleShowPresentationCueAtEntry}
                onCreateMoment={handleCreateMoment}
                onCreateSequentialMoments={handleCreateSequentialMoments}
                onAppendSequentialMoments={handleAppendSequentialMoments}
              />
            </div>
          )}
          {activeTab === 'conditions' && (
            <>
              <label>Nombre de la Escena</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="ej: Bosque Sombrío, Posada del Dragón"
                className="master-input"
              />

              <label>Imagen de Fondo de la Escena</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                <div
                  style={{
                    width: '100px',
                    height: '56px',
                    borderRadius: '8px',
                    background: '#090d16',
                    border: '1px solid rgba(255,255,255,0.15)',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {form.backgroundUrl ? (
                    <img
                      src={form.backgroundUrl}
                      alt="Fondo"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: form.fitMode === 'contain' ? 'contain' : 'cover',
                      }}
                    />
                  ) : (
                    <ImageIcon size={20} className="text-amber-400" />
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', flex: 1 }}>
                  <input
                    ref={quickGalleryRef}
                    type="file"
                    accept="image/*"
                    data-testid="scene-edit-quick-gallery-input"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleQuickGalleryPick(file);
                      }
                      e.currentTarget.value = '';
                    }}
                  />
                  <button
                    type="button"
                    data-testid="scene-edit-quick-gallery-btn"
                    disabled={isOptimizingGallery}
                    onClick={() => {
                      triggerHaptic('light');
                      quickGalleryRef.current?.click();
                    }}
                    style={{
                      background: 'rgba(56, 189, 248, 0.16)',
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      color: '#bae6fd',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      cursor: isOptimizingGallery ? 'wait' : 'pointer',
                    }}
                    title="Elegir foto directo desde tu galería o dispositivo"
                  >
                    <Camera size={15} />
                    <span>{isOptimizingGallery ? 'Procesando…' : 'Galería'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickerTarget({ kind: 'main' })}
                    style={{
                      background: 'linear-gradient(135deg, #d97706, #b45309)',
                      border: 'none',
                      color: '#fff',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      cursor: 'pointer',
                    }}
                  >
                    <ImageIcon size={16} />
                    <span>{form.backgroundUrl ? 'Cambiar' : 'Biblioteca / URL'}</span>
                  </button>
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', margin: '2px 0 12px', color: '#cbd5e1', fontSize: '0.74rem', lineHeight: 1.4, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={keepGalleryOriginal}
                  onChange={(event) => setKeepGalleryOriginal(event.target.checked)}
                  style={{ marginTop: '2px', accentColor: '#f59e0b' }}
                />
                <span>Conservar también el original al cargar desde Galería (ocupa más espacio). Se aplica a fondos, variantes y props.</span>
              </label>
              {/* FitMode selector */}
              <div style={{ marginBottom: '12px' }}>
                <label style={{ marginBottom: '6px', display: 'block' }}>Encuadre en pantalla</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, fitMode: 'cover' })}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border:
                        form.fitMode === 'cover'
                          ? '1px solid rgba(245, 158, 11, 0.6)'
                          : '1px solid rgba(148, 163, 184, 0.25)',
                      background:
                        form.fitMode === 'cover' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(15, 23, 42, 0.5)',
                      color: form.fitMode === 'cover' ? '#fde68a' : '#cbd5e1',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      cursor: 'pointer',
                    }}
                  >
                    <Maximize2 size={13} />
                    <span>Llenar pantalla</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, fitMode: 'contain' })}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border:
                        form.fitMode === 'contain'
                          ? '1px solid rgba(245, 158, 11, 0.6)'
                          : '1px solid rgba(148, 163, 184, 0.25)',
                      background:
                        form.fitMode === 'contain' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(15, 23, 42, 0.5)',
                      color: form.fitMode === 'contain' ? '#fde68a' : '#cbd5e1',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      cursor: 'pointer',
                    }}
                  >
                    <Minimize2 size={13} />
                    <span>Mapa entero</span>
                  </button>
                </div>
              </div>

              <div className="form-grid-2" style={{ alignItems: 'end', marginBottom: '12px' }}>
                <div>
                  <label>Transición al entrar</label>
                  <select
                    value={form.sceneTransitionStyle}
                    onChange={(event) => setForm((previous) => ({
                      ...previous,
                      sceneTransitionStyle: event.target.value as NonNullable<Scene['sceneTransitionStyle']>,
                    }))}
                    className="master-input"
                    data-testid="scene-edit-transition-select"
                  >
                    <option value="fade">Suave</option>
                    <option value="cut">Corte</option>
                    <option value="dip_black">Negro</option>
                  </select>
                </div>
                <button
                  type="button"
                  className="btn-secondary-sm"
                  onClick={() => openEntryCameraEditor()}
                  data-testid="scene-edit-entry-camera-btn"
                >
                  <Camera size={13} />
                  <span>Ajustar encuadre de entrada</span>
                </button>
              </div>

              <div className="form-grid-2">
                <div>
                  <label>Banner Principal (Opcional)</label>
                  <input
                    type="text"
                    value={form.locationBanner}
                    onChange={(e) => setForm({ ...form, locationBanner: e.target.value })}
                    placeholder="Título en Pantalla"
                    className="master-input"
                  />
                </div>
                <div>
                  <label>Subtítulo de Escena</label>
                  <input
                    type="text"
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    placeholder="ej: Región Norte, Año 432"
                    className="master-input"
                  />
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.8rem',
                  color: '#cbd5e1',
                  marginBottom: '12px',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={form.locationBannerVisible}
                  onChange={(e) => setForm({ ...form, locationBannerVisible: e.target.checked })}
                />
                <span>Mostrar cartel de lugar automáticamente al entrar a este escenario</span>
              </label>

              <div className="form-grid-2">
                <div>
                  <label>Clima Inicial</label>
                  <select
                    value={form.weather}
                    onChange={(e) => setForm({ ...form, weather: e.target.value as WeatherType })}
                    className="master-input"
                    data-testid="scene-edit-weather-select"
                  >
                    {SCENE_WEATHER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Iluminación</label>
                  <select
                    value={form.lighting}
                    onChange={(e) => setForm({ ...form, lighting: e.target.value as LightingFilter })}
                    className="master-input"
                    data-testid="scene-edit-lighting-select"
                  >
                    {SCENE_LIGHTING_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {form.weather !== 'none' && (
                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Intensidad del clima</span>
                    <span>{Math.round(form.weatherIntensity * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={form.weatherIntensity}
                    onChange={(e) =>
                      setForm({ ...form, weatherIntensity: parseFloat(e.target.value) || 0.5 })
                    }
                    style={{ width: '100%' }}
                  />
                </div>
              )}

              <label>Audio Ambiental URL (Opcional)</label>
              <input
                type="url"
                value={form.ambientAudioUrl}
                onChange={(e) => setForm({ ...form, ambientAudioUrl: e.target.value })}
                placeholder="https://example.com/ambient.mp3"
                className="master-input"
              />

              {form.ambientAudioUrl && (
                <div className="form-grid-2" style={{ alignItems: 'center', marginBottom: '10px' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '0.78rem',
                      margin: 0,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={form.ambientPlaying}
                      onChange={(e) => setForm({ ...form, ambientPlaying: e.target.checked })}
                    />
                    <span>Reproducir al entrar</span>
                  </label>
                  <div>
                    <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                      <span>Volumen</span>
                      <span>{Math.round(form.ambientVolume * 100)}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={form.ambientVolume}
                      onChange={(e) =>
                        setForm({ ...form, ambientVolume: parseFloat(e.target.value) })
                      }
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              )}

              <label>Notas Secretas del DM</label>
              <textarea
                rows={2}
                value={form.dmNotes}
                onChange={(e) => setForm({ ...form, dmNotes: e.target.value })}
                placeholder="Pistas, trampas, criaturas ocultas..."
                className="master-input textarea"
              />
            </>
          )}

          {activeTab === 'props' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                  Elegí cuáles empiezan ocultas y ordená cómo las vas a revelar. «Revelar siguiente» muestra la próxima oculta.
                </span>
                <div className="scene-studio-image-tools" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '6px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', margin: 0, color: '#94a3b8', fontSize: '0.72rem' }}>
                    Mostrar:
                    <select
                      aria-label="Filtrar imágenes por visibilidad al entrar"
                      value={propVisibilityFilter}
                      onChange={(event) => setPropVisibilityFilter(event.target.value as typeof propVisibilityFilter)}
                      className="master-input"
                      style={{ margin: 0, height: '30px', maxWidth: '170px', fontSize: '0.72rem' }}
                    >
                      <option value="all">Todas ({form.props.length})</option>
                      <option value="hidden">Ocultas al entrar ({form.props.filter((prop) => prop.visible === false).length})</option>
                      <option value="visible">Visibles al entrar ({form.props.filter((prop) => prop.visible !== false).length})</option>
                    </select>
                  </label>
                  <input
                    type="search"
                    aria-label="Buscar imagen por nombre"
                    value={propSearchQuery}
                    onChange={(event) => setPropSearchQuery(event.target.value)}
                    placeholder="Buscar imagen…"
                    className="master-input"
                    style={{ margin: 0, height: '30px', width: '145px', fontSize: '0.72rem' }}
                  />
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    disabled={!form.props.some(matchesBasePropFilter) || form.props.filter(matchesBasePropFilter).every((prop) => prop.visible !== false)}
                    onClick={() => handleSetPropsVisibilityForIds(true, form.props.filter(matchesBasePropFilter).map((prop) => prop.id))}
                    title="Mostrar solo las imágenes que coinciden con la búsqueda y el filtro"
                  >Mostrar filtradas</button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    disabled={!form.props.some(matchesBasePropFilter) || form.props.filter(matchesBasePropFilter).every((prop) => prop.visible === false)}
                    onClick={() => handleSetPropsVisibilityForIds(false, form.props.filter(matchesBasePropFilter).map((prop) => prop.id))}
                    title="Ocultar solo las imágenes que coinciden con la búsqueda y el filtro"
                  >Ocultar filtradas</button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    aria-label="Mostrar todas las imágenes al entrar"
                    title="Mostrar todas las imágenes al entrar"
                    disabled={form.props.length === 0 || form.props.every((prop) => prop.visible !== false)}
                    onClick={() => handleSetAllPropsVisibility(true)}
                  >
                    <Eye size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    aria-label="Ocultar todas las imágenes al entrar"
                    title="Ocultar todas las imágenes al entrar"
                    disabled={form.props.length === 0 || form.props.every((prop) => prop.visible === false)}
                    onClick={() => handleSetAllPropsVisibility(false)}
                  >
                    <EyeOff size={13} />
                  </button>
                  <button type="button" className="btn-secondary-sm" onClick={() => openVisualEditor()}>
                    <Maximize2 size={13} />
                    <span>Editar en lienzo</span>
                  </button>
                  <input
                    ref={propGalleryRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleAddPropFromGallery(file);
                      e.currentTarget.value = '';
                    }}
                  />
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => propGalleryRef.current?.click()}
                  >
                    <Camera size={13} />
                    <span>Galería</span>
                  </button>
                  <button
                    type="button"
                    className="btn-primary-sm"
                    data-testid="scene-edit-add-prop-btn"
                    onClick={() => setPickerTarget({ kind: 'prop' })}
                  >
                    <Plus size={13} />
                    <span>Biblioteca</span>
                  </button>
                </div>
              </div>

              {form.props.length === 0 ? (
                <div
                  style={{
                    padding: '18px',
                    borderRadius: '10px',
                    border: '1px dashed rgba(148, 163, 184, 0.3)',
                    textAlign: 'center',
                    fontSize: '0.8rem',
                    color: '#94a3b8',
                  }}
                >
                  Todavía no preparaste imágenes sobre este mapa. Agregá una o capturá la mesa actual.
                </div>
              ) : (
                sortPropsByRevealOrder(form.props)
                  .map((prop, revealOrderIndex) => ({ prop, revealOrderIndex }))
                  .filter(({ prop }) => matchesBasePropFilter(prop))
                  .map(({ prop, revealOrderIndex: propIndex }) => {
                  const currentScale = prop.scale ?? 1.0;
                  const isHidden = prop.visible === false;
                  return (
                    <div
                      key={prop.id}
                      style={{
                        padding: '10px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.72)',
                        border: '1px solid rgba(148, 163, 184, 0.2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img
                          src={prop.assetUrl}
                          alt={prop.name}
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '6px',
                            objectFit: 'contain',
                            background: '#090d16',
                            flexShrink: 0,
                          }}
                        />
                        <input
                          type="text"
                          value={prop.name}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              props: prev.props.map((p) =>
                                p.id === prop.id ? { ...p, name: e.target.value } : p
                              ),
                            }))
                          }
                          className="master-input"
                          style={{ margin: 0, flex: 1, height: '32px', fontSize: '0.82rem' }}
                        />
                        <button
                          type="button"
                          aria-label={`Subir ${prop.name} en el orden`}
                          title="Revelar antes"
                          disabled={propIndex === 0}
                          className="btn-secondary-sm"
                          style={{ padding: '5px', opacity: propIndex === 0 ? 0.4 : 1 }}
                          onClick={() => setForm((prev) => ({
                            ...prev,
                            props: movePropInRevealOrder(prev.props, prop.id, -1),
                          }))}
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Bajar ${prop.name} en el orden`}
                          title="Revelar después"
                          disabled={propIndex === form.props.length - 1}
                          className="btn-secondary-sm"
                          style={{ padding: '5px', opacity: propIndex === form.props.length - 1 ? 0.4 : 1 }}
                          onClick={() => setForm((prev) => ({
                            ...prev,
                            props: movePropInRevealOrder(prev.props, prop.id, 1),
                          }))}
                        >
                          <ChevronDown size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicar ${prop.name}`}
                          title="Duplicar imagen y conservar sus ajustes"
                          className="btn-secondary-sm"
                          style={{ padding: '5px' }}
                          onClick={() => handleDuplicateProp(prop)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              props: prev.props.map((p) =>
                                p.id === prop.id ? { ...p, visible: !isHidden ? false : true } : p
                              ),
                            }))
                          }
                          title={isHidden ? 'Mostrar al entrar' : 'Ocultar al entrar'}
                          className="btn-secondary-sm"
                        >
                          {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProp(prop)}
                          title="Quitar imagen"
                          className="btn-secondary-sm"
                          style={{ color: '#fca5a5' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', color: '#94a3b8', margin: 0 }}>
                          Grupo:
                          <input
                            type="text"
                            list={REVEAL_GROUP_DATALIST_ID}
                            value={prop.revealGroup || ''}
                            onChange={(event) => setForm((prev) => ({
                              ...prev,
                              props: prev.props.map((item) => item.id === prop.id ? { ...item, revealGroup: event.target.value } : item),
                            }))}
                            placeholder="Ej. Emboscada"
                            className="master-input"
                            style={{ margin: 0, height: '28px', width: '120px', fontSize: '0.72rem' }}
                          />
                        </label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', color: '#94a3b8', margin: 0 }}>
                          Orden:
                          <input
                            type="number"
                            value={prop.revealOrder ?? propIndex + 1}
                            onChange={(event) => setForm((prev) => ({
                              ...prev,
                              props: prev.props.map((item) => item.id === prop.id ? { ...item, revealOrder: event.target.value === '' ? undefined : Number(event.target.value) } : item),
                            }))}
                            className="master-input"
                            style={{ margin: 0, height: '28px', width: '64px', fontSize: '0.72rem' }}
                          />
                        </label>
                      </div>

                      <SceneRevealMotionControls
                        itemName={prop.name}
                        animation={prop.revealAnimation}
                        durationMs={prop.revealDurationMs}
                        onAnimationChange={(revealAnimation) => setForm((prev) => ({
                          ...prev,
                          props: prev.props.map((item) => item.id === prop.id ? { ...item, revealAnimation } : item),
                        }))}
                        onDurationChange={(revealDurationMs) => setForm((prev) => ({
                          ...prev,
                          props: prev.props.map((item) => item.id === prop.id ? { ...item, revealDurationMs } : item),
                        }))}
                      />

                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Tamaño:</span>
                          {PROP_SCALE_CHIPS.map((chip) => {
                            const active = Math.abs(currentScale - chip.value) < 0.15;
                            return (
                              <button
                                key={chip.label}
                                type="button"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    props: prev.props.map((p) =>
                                      p.id === prop.id ? { ...p, scale: chip.value } : p
                                    ),
                                  }))
                                }
                                style={{
                                  padding: '3px 7px',
                                  borderRadius: '6px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  border: active
                                    ? '1px solid #f59e0b'
                                    : '1px solid rgba(148,163,184,0.25)',
                                  background: active ? 'rgba(245,158,11,0.2)' : 'transparent',
                                  color: active ? '#fde68a' : '#cbd5e1',
                                  cursor: 'pointer',
                                }}
                              >
                                {chip.label}
                              </button>
                            );
                          })}
                        </div>

                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Zona:</span>
                          {PROP_ZONES.map((zone) => {
                            const active =
                              Math.abs(prop.normalizedX - zone.x) <= 6 &&
                              Math.abs(prop.normalizedY - zone.y) <= 6;
                            return (
                              <button
                                key={zone.id}
                                type="button"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    props: prev.props.map((p) =>
                                      p.id === prop.id
                                        ? { ...p, normalizedX: zone.x, normalizedY: zone.y }
                                        : p
                                    ),
                                  }))
                                }
                                title={`Ubicar en ${zone.label}`}
                                style={{
                                  padding: '2px 6px',
                                  borderRadius: '5px',
                                  fontSize: '0.68rem',
                                  border: active
                                    ? '1px solid #38bdf8'
                                    : '1px solid rgba(148,163,184,0.2)',
                                  background: active ? 'rgba(56,189,248,0.2)' : 'transparent',
                                  color: active ? '#bae6fd' : '#94a3b8',
                                  cursor: 'pointer',
                                }}
                              >
                                {zone.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              {form.props.length > 0 && !sortPropsByRevealOrder(form.props).some((prop) =>
                matchesBasePropFilter(prop)
              ) && (
                <div role="status" style={{ padding: '14px', borderRadius: '9px', border: '1px dashed rgba(148,163,184,0.3)', color: '#94a3b8', textAlign: 'center', fontSize: '0.76rem' }}>
                  {propSearchQuery.trim()
                    ? `No hay imágenes que coincidan con «${propSearchQuery.trim()}» y este filtro.`
                    : propVisibilityFilter === 'hidden' ? 'No hay imágenes ocultas al entrar.' : propVisibilityFilter === 'visible' ? 'No hay imágenes visibles al entrar.' : 'No hay imágenes con ese nombre.'}
                  {(propVisibilityFilter !== 'all' || propSearchQuery.trim()) && (
                    <button type="button" className="btn-secondary-sm" style={{ marginLeft: '8px' }} onClick={() => { setPropVisibilityFilter('all'); setPropSearchQuery(''); }}>Limpiar filtro</button>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'variants' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
              <input
                ref={variantGalleryRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleVariantGalleryPick(file);
                  e.currentTarget.value = '';
                }}
              />
              <input
                ref={variantPropGalleryRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleVariantPropGalleryPick(file);
                  event.currentTarget.value = '';
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                  Fondos alternativos y climas listos dentro del mismo lugar (ej: Día, Noche, Incendio).
                </span>
                <button
                  type="button"
                  className="btn-primary-sm"
                  data-testid="scene-edit-add-variant-btn"
                  onClick={handleAddVariant}
                >
                  <Plus size={13} />
                  <span>+ Variante</span>
                </button>
              </div>

              {form.variants.length === 0 ? (
                <div
                  style={{
                    padding: '18px',
                    borderRadius: '10px',
                    border: '1px dashed rgba(148, 163, 184, 0.3)',
                    textAlign: 'center',
                    fontSize: '0.8rem',
                    color: '#94a3b8',
                  }}
                >
                  Todavía no agregaste variantes. Podés preparar versiones de Día/Noche o con distinto clima para cambiarlas en 1 toque.
                </div>
              ) : (
                form.variants.map((variant, variantIndex) => {
                  const isDefaultVariant = form.activeVariantId === variant.id;
                  const variantCharacterFilter = variantCharacterFilters[variant.id] || { query: '', visibility: 'all' as const };
                  const variantPropFilter = variantPropFilters[variant.id] || { query: '', visibility: 'all' as const };
                  const variantPropMatches = (name: string, visible: boolean | undefined) => {
                    const query = variantPropFilter.query.trim().toLocaleLowerCase();
                    if (query && !name.toLocaleLowerCase().includes(query)) return false;
                    if (variantPropFilter.visibility === 'all') return true;
                    return variantPropFilter.visibility === 'hidden' ? visible === false : visible !== false;
                  };
                  const filteredVariantProps = (variant.props || []).filter((prop) => variantPropMatches(prop.name, prop.visible));
                  const variantSuggestedCharacters = form.activeCharacters === undefined && !variant.activeCharacters
                    ? campaignCharacters.filter((character) => form.suggestedNpcIds.includes(character.id))
                    : [];
                  const variantHasCharacterRows = (variant.activeCharacters?.length || 0) > 0 || variantSuggestedCharacters.length > 0;
                  const variantCharacterMatches = (name: string, isHidden: boolean | undefined, inReserve = false) => {
                    const query = variantCharacterFilter.query.trim().toLocaleLowerCase();
                    if (query && !name.toLocaleLowerCase().includes(query)) return false;
                    if (variantCharacterFilter.visibility === 'all') return true;
                    if (inReserve) return false;
                    return variantCharacterFilter.visibility === 'hidden' ? isHidden === true : isHidden !== true;
                  };
                  return (
                    <div
                      key={variant.id}
                      style={{
                        padding: '10px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.72)',
                        border: isDefaultVariant
                          ? '1px solid rgba(245, 158, 11, 0.55)'
                          : '1px solid rgba(148, 163, 184, 0.2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <img
                          src={variant.backgroundUrl || form.backgroundUrl}
                          alt={variant.name}
                          style={{
                            width: '56px',
                            height: '36px',
                            borderRadius: '6px',
                            objectFit: 'cover',
                            background: '#090d16',
                            flexShrink: 0,
                          }}
                        />
                        <input
                          type="text"
                          value={variant.name}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              variants: prev.variants.map((v) =>
                                v.id === variant.id ? { ...v, name: e.target.value } : v
                              ),
                            }))
                          }
                          placeholder="ej: Noche, Lluvia intensa"
                          className="master-input"
                          style={{ margin: 0, flex: 1, height: '32px', fontSize: '0.82rem' }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              activeVariantId: isDefaultVariant ? null : variant.id,
                            }))
                          }
                          className="btn-secondary-sm"
                          style={
                            isDefaultVariant
                              ? { background: 'rgba(245,158,11,0.2)', borderColor: '#f59e0b', color: '#fde68a' }
                              : undefined
                          }
                          title="Usar esta variante automáticamente al abrir la escena"
                        >
                          <Check size={13} />
                          <span>{isDefaultVariant ? 'Inicial' : 'Fijar'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVariant(variant, variantIndex)}
                          className="btn-secondary-sm"
                          style={{ color: '#fca5a5' }}
                          title="Eliminar variante"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.74rem', color: '#cbd5e1' }}>
                          {variant.props === undefined ? 'Usa las imágenes base de la escena.' : `Secuencia propia: ${variant.props.length} imagen(es).`}
                          {' '}{variant.focalPoint !== undefined || variant.zoom !== undefined ? 'Encuadre propio.' : 'Encuadre de escena.'}
                        </span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '5px' }}>
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            disabled={variantIndex === 0}
                            onClick={() => handleMoveVariant(variant.id, -1)}
                            title={`Mover ${variant.name} antes`}
                            aria-label={`Subir variante ${variant.name}`}
                          >
                            <ChevronUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            disabled={variantIndex === form.variants.length - 1}
                            onClick={() => handleMoveVariant(variant.id, 1)}
                            title={`Mover ${variant.name} después`}
                            aria-label={`Bajar variante ${variant.name}`}
                          >
                            <ChevronDown size={12} />
                          </button>
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => handleDuplicateVariant(variant)}
                            title={`Duplicar fondo, condiciones, imágenes y personajes de ${variant.name}`}
                            aria-label={`Duplicar variante ${variant.name}`}
                          >
                            <Copy size={12} />
                            <span>Duplicar</span>
                          </button>
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => openEntryCameraEditor(variant.id)}
                            title={`Ajustar el encuadre inicial de ${variant.name}`}
                          >
                            <Camera size={12} />
                            <span>Encuadre</span>
                          </button>
                          {(variant.focalPoint !== undefined || variant.zoom !== undefined) && (
                            <button
                              type="button"
                              className="btn-secondary-sm"
                              onClick={() => setForm((previous) => ({
                                ...previous,
                                variants: previous.variants.map((item) => item.id === variant.id
                                  ? { ...item, focalPoint: undefined, zoom: undefined }
                                  : item),
                              }))}
                              title="Volver a usar el encuadre inicial de la escena"
                            >
                              <span>Usar encuadre base</span>
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => openVisualEditor(variant.id)}
                            title={`Editar fondo, imágenes y personajes de ${variant.name} en el lienzo`}
                          >
                            <Maximize2 size={12} />
                            <span>Editar en lienzo</span>
                          </button>
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => {
                              setVariantPropUploadId(variant.id);
                              variantPropGalleryRef.current?.click();
                            }}
                            title={`Agregar una imagen propia a ${variant.name} desde el dispositivo`}
                          >
                            <Camera size={12} />
                            <span>Imagen Galería</span>
                          </button>
                          <button
                            type="button"
                            className="btn-secondary-sm"
                            onClick={() => setPickerTarget({ kind: 'variantProp', variantId: variant.id })}
                            title={`Agregar una imagen de Mi Biblioteca a ${variant.name}`}
                          >
                            <Plus size={12} />
                            <span>Imagen Biblioteca</span>
                          </button>
                          {variant.props === undefined ? (
                            <button
                              type="button"
                              className="btn-secondary-sm"
                              disabled={form.props.length === 0}
                              title="Crear una secuencia propia a partir de las imágenes base"
                              onClick={() => setForm((prev) => ({
                                ...prev,
                                variants: prev.variants.map((item) => item.id === variant.id
                                  ? { ...item, props: cloneSceneProps(prev.props) }
                                  : item),
                              }))}
                            >
                              <Layers size={12} />
                              <span>Personalizar imágenes</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-secondary-sm"
                              onClick={() => setForm((prev) => ({
                                ...prev,
                                variants: prev.variants.map((item) => item.id === variant.id
                                  ? { ...item, props: undefined }
                                  : item),
                              }))}
                            >
                              <span>Usar imágenes base</span>
                            </button>
                          )}
                        </div>
                      </div>
                      {variant.props !== undefined && variant.props.length > 0 && (
                        <div style={{ display: 'grid', gap: '5px' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(145px, 0.55fr)', gap: '7px' }}>
                            <label style={{ display: 'grid', gap: '4px', color: '#cbd5e1', fontSize: '0.68rem' }}>
                              Buscar imagen en {variant.name || 'esta variante'}
                              <input
                                type="search"
                                aria-label={`Buscar imagen en ${variant.name || 'esta variante'}`}
                                className="master-input"
                                value={variantPropFilter.query}
                                placeholder="Ej. puerta, antorcha…"
                                onChange={(event) => setVariantPropFilters((previous) => ({
                                  ...previous,
                                  [variant.id]: { ...variantPropFilter, query: event.target.value },
                                }))}
                                style={{ margin: 0, height: '30px', fontSize: '0.72rem' }}
                              />
                            </label>
                            <label style={{ display: 'grid', gap: '4px', color: '#cbd5e1', fontSize: '0.68rem' }}>
                              Visibilidad al entrar
                              <select
                                aria-label={`Filtrar imágenes por visibilidad en ${variant.name || 'esta variante'}`}
                                className="master-input"
                                value={variantPropFilter.visibility}
                                onChange={(event) => setVariantPropFilters((previous) => ({
                                  ...previous,
                                  [variant.id]: { ...variantPropFilter, visibility: event.target.value as typeof variantPropFilter.visibility },
                                }))}
                                style={{ margin: 0, height: '30px', fontSize: '0.72rem' }}
                              >
                                <option value="all">Todas ({variant.props.length})</option>
                                <option value="hidden">Ocultas ({variant.props.filter((prop) => prop.visible === false).length})</option>
                                <option value="visible">Visibles ({variant.props.filter((prop) => prop.visible !== false).length})</option>
                              </select>
                            </label>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Imágenes propias de esta variante</span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '4px' }}>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                disabled={filteredVariantProps.length === 0 || filteredVariantProps.every((prop) => prop.visible !== false)}
                                onClick={() => handleSetPropsVisibilityForIds(true, filteredVariantProps.map((prop) => prop.id), variant.id)}
                                title={`Mostrar solo las imágenes filtradas de ${variant.name}`}
                              >Mostrar filtradas</button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                disabled={filteredVariantProps.length === 0 || filteredVariantProps.every((prop) => prop.visible === false)}
                                onClick={() => handleSetPropsVisibilityForIds(false, filteredVariantProps.map((prop) => prop.id), variant.id)}
                                title={`Ocultar solo las imágenes filtradas de ${variant.name}`}
                              >Ocultar filtradas</button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Mostrar todas las imágenes de ${variant.name} al entrar`}
                                title={`Mostrar todas las imágenes de ${variant.name} al entrar`}
                                disabled={variant.props.every((prop) => prop.visible !== false)}
                                onClick={() => handleSetAllPropsVisibility(true, variant.id)}
                              ><Eye size={12} /> Todas visibles</button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Ocultar todas las imágenes de ${variant.name} al entrar`}
                                title={`Ocultar todas las imágenes de ${variant.name} al entrar`}
                                disabled={variant.props.every((prop) => prop.visible === false)}
                                onClick={() => handleSetAllPropsVisibility(false, variant.id)}
                              ><EyeOff size={12} /> Todas ocultas</button>
                            </div>
                          </div>
                          {sortPropsByRevealOrder(variant.props).map((prop, index) => ({ prop, index }))
                            .filter(({ prop }) => variantPropMatches(prop.name, prop.visible))
                            .map(({ prop, index }) => (
                            <div key={prop.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', padding: '5px 7px', borderRadius: '7px', background: 'rgba(2,6,23,0.55)' }}>
                              <span style={{ flex: 1, minWidth: 0, fontSize: '0.74rem', color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prop.name}</span>
                              <input
                                aria-label={`Grupo de revelación para ${prop.name} en ${variant.name}`}
                                type="text"
                                list={REVEAL_GROUP_DATALIST_ID}
                                value={prop.revealGroup || ''}
                                onChange={(event) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, props: (item.props || []).map((image) => image.id === prop.id ? { ...image, revealGroup: event.target.value } : image) }
                                    : item),
                                }))}
                                placeholder="Grupo"
                                className="master-input"
                                style={{ margin: 0, height: '27px', width: '90px', fontSize: '0.7rem' }}
                              />
                              <input
                                aria-label={`Orden de aparición para ${prop.name} en ${variant.name}`}
                                type="number"
                                value={prop.revealOrder ?? index + 1}
                                onChange={(event) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, props: (item.props || []).map((image) => image.id === prop.id ? { ...image, revealOrder: event.target.value === '' ? undefined : Number(event.target.value) } : image) }
                                    : item),
                                }))}
                                className="master-input"
                                style={{ margin: 0, height: '27px', width: '58px', fontSize: '0.7rem' }}
                              />
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`${prop.visible === false ? 'Mostrar' : 'Ocultar'} ${prop.name} en ${variant.name}`}
                                title={prop.visible === false ? 'Mostrar en esta variante' : 'Ocultar en esta variante'}
                                onClick={() => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, props: (item.props || []).map((image) => image.id === prop.id ? { ...image, visible: image.visible === false } : image) }
                                    : item),
                                }))}
                              >
                                {prop.visible === false ? <EyeOff size={12} /> : <Eye size={12} />}
                              </button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Subir ${prop.name} en el orden de ${variant.name}`}
                                disabled={index === 0}
                                onClick={() => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, props: movePropInRevealOrder(item.props || [], prop.id, -1) }
                                    : item),
                                }))}
                              >
                                <ChevronUp size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Bajar ${prop.name} en el orden de ${variant.name}`}
                                disabled={index === (variant.props?.length ?? 0) - 1}
                                onClick={() => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, props: movePropInRevealOrder(item.props || [], prop.id, 1) }
                                    : item),
                                }))}
                              >
                                <ChevronDown size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Duplicar ${prop.name} en ${variant.name}`}
                                title="Duplicar imagen y conservar sus ajustes"
                                onClick={() => handleDuplicateProp(prop, variant.id)}
                              >
                                <Copy size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Quitar ${prop.name} de ${variant.name}`}
                                title="Quitar imagen de esta variante"
                                style={{ color: '#fca5a5' }}
                                onClick={() => handleDeleteProp(prop, variant.id)}
                              >
                                <Trash2 size={12} />
                              </button>
                              <SceneRevealMotionControls
                                itemName={`${prop.name} en ${variant.name}`}
                                animation={prop.revealAnimation}
                                durationMs={prop.revealDurationMs}
                                onAnimationChange={(revealAnimation) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, props: (item.props || []).map((image) => image.id === prop.id ? { ...image, revealAnimation } : image) }
                                    : item),
                                }))}
                                onDurationChange={(revealDurationMs) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, props: (item.props || []).map((image) => image.id === prop.id ? { ...image, revealDurationMs } : image) }
                                    : item),
                                }))}
                              />
                            </div>
                          ))}
                          {!variant.props.some((prop) => variantPropMatches(prop.name, prop.visible)) && (
                            <span role="status" style={{ color: '#94a3b8', fontSize: '0.68rem' }}>No hay imágenes que coincidan con estos filtros.</span>
                          )}
                        </div>
                      )}

                      {variantHasCharacterRows && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(145px, 0.55fr)', gap: '7px' }}>
                          <label style={{ display: 'grid', gap: '4px', color: '#cbd5e1', fontSize: '0.68rem' }}>
                            Buscar personaje en {variant.name || 'esta variante'}
                            <input
                              type="search"
                              aria-label={`Buscar personaje en ${variant.name || 'esta variante'}`}
                              className="master-input"
                              value={variantCharacterFilter.query}
                              placeholder="Ej. Aria, guardia…"
                              onChange={(event) => setVariantCharacterFilters((previous) => ({
                                ...previous,
                                [variant.id]: { ...variantCharacterFilter, query: event.target.value },
                              }))}
                              style={{ margin: 0, height: '30px', fontSize: '0.72rem' }}
                            />
                          </label>
                          <label style={{ display: 'grid', gap: '4px', color: '#cbd5e1', fontSize: '0.68rem' }}>
                            Visibilidad al entrar
                            <select
                              aria-label={`Filtrar personajes por visibilidad en ${variant.name || 'esta variante'}`}
                              className="master-input"
                              value={variantCharacterFilter.visibility}
                              onChange={(event) => setVariantCharacterFilters((previous) => ({
                                ...previous,
                                [variant.id]: { ...variantCharacterFilter, visibility: event.target.value as typeof variantCharacterFilter.visibility },
                              }))}
                              style={{ margin: 0, height: '30px', fontSize: '0.72rem' }}
                            >
                              <option value="all">Todos</option>
                              <option value="hidden">Ocultos</option>
                              <option value="visible">Visibles</option>
                            </select>
                          </label>
                        </div>
                      )}

                      {variant.activeCharacters && variant.activeCharacters.length > 0 && (
                        <div style={{ display: 'grid', gap: '5px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Apariciones de personajes en esta variante</span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              <button type="button" className="btn-secondary-sm" aria-label={`Mostrar personajes filtrados de ${variant.name} al entrar`} disabled={!variant.activeCharacters.some((character) => character.presence !== 'in_reserve' && character.isHidden === true && variantCharacterMatches(character.name, character.isHidden))} onClick={() => handleSetFilteredVariantCharactersVisibility(variant.id, true)}><Eye size={12} /> Mostrar filtrados</button>
                              <button type="button" className="btn-secondary-sm" aria-label={`Ocultar personajes filtrados de ${variant.name} al entrar`} disabled={!variant.activeCharacters.some((character) => character.presence !== 'in_reserve' && character.isHidden !== true && variantCharacterMatches(character.name, character.isHidden))} onClick={() => handleSetFilteredVariantCharactersVisibility(variant.id, false)}><EyeOff size={12} /> Ocultar filtrados</button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Mostrar todos los personajes de ${variant.name} al entrar`}
                                disabled={!variant.activeCharacters.some((character) => character.presence !== 'in_reserve' && character.isHidden === true)}
                                onClick={() => handleSetAllVariantCharactersVisibility(variant.id, true)}
                              ><Eye size={12} /> Mostrar todos</button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Ocultar todos los personajes de ${variant.name} al entrar`}
                                disabled={!variant.activeCharacters.some((character) => character.presence !== 'in_reserve' && character.isHidden !== true)}
                                onClick={() => handleSetAllVariantCharactersVisibility(variant.id, false)}
                              ><EyeOff size={12} /> Ocultar todos</button>
                            </div>
                          </div>
                          {variant.activeCharacters.map((character, index) => ({ character, index }))
                            .filter(({ character }) => variantCharacterMatches(character.name, character.isHidden, character.presence === 'in_reserve'))
                            .map(({ character, index }) => (
                            <div key={character.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', padding: '5px 7px', borderRadius: '7px', background: 'rgba(2,6,23,0.55)' }}>
                              <span style={{ flex: 1, minWidth: 0, fontSize: '0.72rem', color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{character.name}</span>
                              <input
                                aria-label={`Grupo de revelación para ${character.name} en ${variant.name}`}
                                type="text"
                                list={REVEAL_GROUP_DATALIST_ID}
                                value={character.revealGroup || ''}
                                onChange={(event) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, activeCharacters: (item.activeCharacters || []).map((entry) => entry.id === character.id ? { ...entry, revealGroup: event.target.value } : entry) }
                                    : item),
                                }))}
                                placeholder="Grupo"
                                className="master-input"
                                style={{ margin: 0, height: '27px', width: '90px', fontSize: '0.7rem' }}
                              />
                              <input
                                aria-label={`Orden de aparición para ${character.name} en ${variant.name}`}
                                type="number"
                                value={character.revealOrder ?? (variant.props?.length || 0) + index + 1}
                                onChange={(event) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, activeCharacters: (item.activeCharacters || []).map((entry) => entry.id === character.id ? { ...entry, revealOrder: event.target.value === '' ? undefined : Number(event.target.value) } : entry) }
                                    : item),
                                }))}
                                className="master-input"
                                style={{ margin: 0, height: '27px', width: '58px', fontSize: '0.7rem' }}
                              />
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Duplicar ${character.name} en ${variant.name}`}
                                title="Crear otra instancia y conservar sus ajustes"
                                disabled={character.presence === 'in_reserve'}
                                onClick={() => handleDuplicateCharacter(character.id, variant.id)}
                              >
                                <Copy size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                title={character.isHidden ? 'Visible al entrar' : 'Oculto al entrar'}
                                aria-label={character.isHidden ? `Mostrar ${character.name} al entrar` : `Ocultar ${character.name} al entrar`}
                                onClick={() => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, activeCharacters: (item.activeCharacters || []).map((entry) => entry.id === character.id ? { ...entry, isHidden: !entry.isHidden } : entry) }
                                    : item),
                                }))}
                              >
                                {character.isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                              </button>
                              <SceneRevealMotionControls
                                itemName={`${character.name} en ${variant.name}`}
                                animation={character.revealAnimation}
                                durationMs={character.revealDurationMs}
                                onAnimationChange={(revealAnimation) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, activeCharacters: (item.activeCharacters || []).map((entry) => entry.id === character.id ? { ...entry, revealAnimation } : entry) }
                                    : item),
                                }))}
                                onDurationChange={(revealDurationMs) => setForm((prev) => ({
                                  ...prev,
                                  variants: prev.variants.map((item) => item.id === variant.id
                                    ? { ...item, activeCharacters: (item.activeCharacters || []).map((entry) => entry.id === character.id ? { ...entry, revealDurationMs } : entry) }
                                    : item),
                                }))}
                              />
                            </div>
                          ))}
                          {!variant.activeCharacters.some((character) => variantCharacterMatches(character.name, character.isHidden, character.presence === 'in_reserve')) && (
                            <span role="status" style={{ color: '#94a3b8', fontSize: '0.68rem' }}>No hay personajes que coincidan con estos filtros.</span>
                          )}
                        </div>
                      )}
                      {form.activeCharacters === undefined && !variant.activeCharacters && form.suggestedNpcIds.length > 0 && (
                        <div style={{ display: 'grid', gap: '5px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Ajustes de revelado de los NPCs sugeridos para esta variante</span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              <button type="button" className="btn-secondary-sm" aria-label={`Mostrar NPCs filtrados de ${variant.name} al entrar`} disabled={!variantSuggestedCharacters.some((character) => {
                                const isHidden = variant.characterRevealSettings?.[character.id]?.isHidden ?? form.characterRevealSettings[character.id]?.isHidden;
                                return isHidden === true && variantCharacterMatches(character.name, isHidden);
                              })} onClick={() => handleSetFilteredVariantCharactersVisibility(variant.id, true)}><Eye size={12} /> Mostrar filtrados</button>
                              <button type="button" className="btn-secondary-sm" aria-label={`Ocultar NPCs filtrados de ${variant.name} al entrar`} disabled={!variantSuggestedCharacters.some((character) => {
                                const isHidden = variant.characterRevealSettings?.[character.id]?.isHidden ?? form.characterRevealSettings[character.id]?.isHidden;
                                return isHidden !== true && variantCharacterMatches(character.name, isHidden);
                              })} onClick={() => handleSetFilteredVariantCharactersVisibility(variant.id, false)}><EyeOff size={12} /> Ocultar filtrados</button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Mostrar todos los NPCs sugeridos de ${variant.name} al entrar`}
                                disabled={form.suggestedNpcIds.every((id) => {
                                  const isHidden = variant.characterRevealSettings?.[id]?.isHidden ?? form.characterRevealSettings[id]?.isHidden;
                                  return isHidden !== true;
                                })}
                                onClick={() => handleSetAllVariantSuggestedVisibility(variant.id, true)}
                              ><Eye size={12} /> Mostrar todos</button>
                              <button
                                type="button"
                                className="btn-secondary-sm"
                                aria-label={`Ocultar todos los NPCs sugeridos de ${variant.name} al entrar`}
                                disabled={form.suggestedNpcIds.every((id) => {
                                  const isHidden = variant.characterRevealSettings?.[id]?.isHidden ?? form.characterRevealSettings[id]?.isHidden;
                                  return isHidden === true;
                                })}
                                onClick={() => handleSetAllVariantSuggestedVisibility(variant.id, false)}
                              ><EyeOff size={12} /> Ocultar todos</button>
                            </div>
                          </div>
                          {campaignCharacters.filter((character) => form.suggestedNpcIds.includes(character.id)).map((character, index) => ({ character, index }))
                            .filter(({ character }) => {
                              const isHidden = variant.characterRevealSettings?.[character.id]?.isHidden ?? form.characterRevealSettings[character.id]?.isHidden;
                              return variantCharacterMatches(character.name, isHidden);
                            })
                            .map(({ character, index }) => {
                            const setting = { ...form.characterRevealSettings[character.id], ...variant.characterRevealSettings?.[character.id] };
                            return (
                              <div key={character.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', padding: '5px 7px', borderRadius: '7px', background: 'rgba(2,6,23,0.55)' }}>
                                <span style={{ flex: 1, minWidth: 0, fontSize: '0.72rem', color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{character.name}</span>
                                <input
                                  aria-label={`Grupo de revelación para ${character.name} en ${variant.name}`}
                                  type="text"
                                  list={REVEAL_GROUP_DATALIST_ID}
                                  value={setting.revealGroup || ''}
                                  onChange={(event) => setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((item) => item.id === variant.id
                                      ? { ...item, characterRevealSettings: { ...item.characterRevealSettings, [character.id]: { ...item.characterRevealSettings?.[character.id], revealGroup: event.target.value } } }
                                      : item),
                                  }))}
                                  placeholder="Grupo"
                                  className="master-input"
                                  style={{ margin: 0, height: '27px', width: '90px', fontSize: '0.7rem' }}
                                />
                                <input
                                  aria-label={`Orden de aparición para ${character.name} en ${variant.name}`}
                                  type="number"
                                  value={setting.revealOrder ?? (variant.props?.length ?? form.props.length) + index + 1}
                                  onChange={(event) => setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((item) => item.id === variant.id
                                      ? { ...item, characterRevealSettings: { ...item.characterRevealSettings, [character.id]: { ...item.characterRevealSettings?.[character.id], revealOrder: event.target.value === '' ? undefined : Number(event.target.value) } } }
                                      : item),
                                  }))}
                                  className="master-input"
                                  style={{ margin: 0, height: '27px', width: '58px', fontSize: '0.7rem' }}
                                />
                                <button
                                  type="button"
                                  className="btn-secondary-sm"
                                  aria-label={`Duplicar ${character.name} en ${variant.name}`}
                                  title="Crear otra instancia y conservar sus ajustes"
                                  onClick={() => handleDuplicateCharacter(character.id, variant.id)}
                                >
                                  <Copy size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="btn-secondary-sm"
                                  title={setting.isHidden ? 'Visible al entrar' : 'Oculto al entrar'}
                                  aria-label={setting.isHidden ? `Mostrar ${character.name} al entrar` : `Ocultar ${character.name} al entrar`}
                                  onClick={() => setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((item) => item.id === variant.id
                                      ? { ...item, characterRevealSettings: { ...item.characterRevealSettings, [character.id]: { ...item.characterRevealSettings?.[character.id], isHidden: !setting.isHidden } } }
                                      : item),
                                  }))}
                                >
                                  {setting.isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                                </button>
                                <SceneRevealMotionControls
                                  itemName={`${character.name} en ${variant.name}`}
                                  animation={setting.revealAnimation}
                                  durationMs={setting.revealDurationMs}
                                  onAnimationChange={(revealAnimation) => setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((item) => item.id === variant.id
                                      ? { ...item, characterRevealSettings: { ...item.characterRevealSettings, [character.id]: { ...item.characterRevealSettings?.[character.id], revealAnimation } } }
                                      : item),
                                  }))}
                                  onDurationChange={(revealDurationMs) => setForm((prev) => ({
                                    ...prev,
                                    variants: prev.variants.map((item) => item.id === variant.id
                                      ? { ...item, characterRevealSettings: { ...item.characterRevealSettings, [character.id]: { ...item.characterRevealSettings?.[character.id], revealDurationMs } } }
                                      : item),
                                  }))}
                                />
                              </div>
                            );
                          })}
                          {!campaignCharacters.some((character) => {
                            if (!form.suggestedNpcIds.includes(character.id)) return false;
                            const isHidden = variant.characterRevealSettings?.[character.id]?.isHidden ?? form.characterRevealSettings[character.id]?.isHidden;
                            return variantCharacterMatches(character.name, isHidden);
                          }) && (
                            <span role="status" style={{ color: '#94a3b8', fontSize: '0.68rem' }}>No hay NPCs sugeridos que coincidan con estos filtros.</span>
                          )}
                        </div>
                      )}

                      <div className="form-grid-2" style={{ gap: '8px' }}>
                        <select
                          value={variant.lighting || 'normal'}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              variants: prev.variants.map((v) =>
                                v.id === variant.id
                                  ? { ...v, lighting: e.target.value as LightingFilter }
                                  : v
                              ),
                            }))
                          }
                          className="master-input"
                          style={{ margin: 0, height: '32px', fontSize: '0.78rem' }}
                        >
                          {SCENE_LIGHTING_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Luz: {opt.label}
                            </option>
                          ))}
                        </select>

                        <select
                          value={variant.weather || 'none'}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              variants: prev.variants.map((v) =>
                                v.id === variant.id
                                  ? { ...v, weather: e.target.value as WeatherType }
                                  : v
                              ),
                            }))
                          }
                          className="master-input"
                          style={{ margin: 0, height: '32px', fontSize: '0.78rem' }}
                        >
                          {SCENE_WEATHER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Clima: {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn-secondary-sm"
                          onClick={() => {
                            setVariantUploadId(variant.id);
                            variantGalleryRef.current?.click();
                          }}
                        >
                          <Camera size={12} />
                          <span>Fondo Galería</span>
                        </button>
                        <button
                          type="button"
                          className="btn-secondary-sm"
                          onClick={() => setPickerTarget({ kind: 'variant', variantId: variant.id })}
                        >
                          <ImageIcon size={12} />
                          <span>Fondo Biblioteca</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'characters' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
              <div
                style={{
                  padding: '10px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.72)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                  {form.activeCharacters !== undefined
                    ? `Posiciones exactas guardadas: ${form.activeCharacters.length} personaje(s) en mesa`
                    : 'Sin posiciones fijas guardadas (usará los sugeridos de abajo o los actuales)'}
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    aria-label="Mostrar todos los personajes al entrar"
                    title="Mostrar todos los personajes en escena al entrar"
                    disabled={!canShowAllPreparedCharacters}
                    onClick={() => handleSetAllCharactersVisibility(true)}
                  ><Eye size={13} /> Mostrar todos</button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    aria-label="Ocultar todos los personajes al entrar"
                    title="Ocultar todos los personajes en escena al entrar"
                    disabled={!canHideAllPreparedCharacters}
                    onClick={() => handleSetAllCharactersVisibility(false)}
                  ><EyeOff size={13} /> Ocultar todos</button>
                  <button type="button" className="btn-secondary-sm" onClick={() => openVisualEditor()}>
                    <Maximize2 size={13} />
                    <span>Editar en lienzo</span>
                  </button>
                  {form.activeCharacters !== undefined && (
                    <button
                      type="button"
                      className="btn-secondary-sm"
                      onClick={() => setForm((prev) => ({ ...prev, activeCharacters: undefined }))}
                    >
                      <span>Usar sugeridos</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => setForm((prev) => ({ ...prev, activeCharacters: [] }))}
                    title="Garantiza que al entrar a esta escena no queden personajes de la escena anterior"
                  >
                    <span>Escena vacía</span>
                  </button>
                </div>
              </div>

              {form.activeCharacters !== undefined && form.activeCharacters.length > 0 && (
                <div style={{ display: 'grid', gap: '6px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Apariciones preparadas (orden independiente de las capas)</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      <button type="button" className="btn-secondary-sm" aria-label="Mostrar personajes filtrados al entrar" disabled={!form.activeCharacters.some((character) => character.presence !== 'in_reserve' && character.isHidden === true && matchesCharacterSearch(character.name) && matchesCharacterVisibility(character))} onClick={() => handleSetFilteredCharactersVisibility(true)}><Eye size={12} /> Mostrar filtrados</button>
                      <button type="button" className="btn-secondary-sm" aria-label="Ocultar personajes filtrados al entrar" disabled={!form.activeCharacters.some((character) => character.presence !== 'in_reserve' && character.isHidden !== true && matchesCharacterSearch(character.name) && matchesCharacterVisibility(character))} onClick={() => handleSetFilteredCharactersVisibility(false)}><EyeOff size={12} /> Ocultar filtrados</button>
                    </div>
                  </div>
                  {form.activeCharacters.filter((character) => matchesCharacterSearch(character.name)
                    && matchesCharacterVisibility(character)).map((character) => (
                    <div key={character.id} className="scene-studio-reveal-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', padding: '6px 8px', borderRadius: '8px', background: 'rgba(15,23,42,0.72)' }}>
                      <span style={{ flex: 1, minWidth: 0, color: '#e2e8f0', fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{character.name}</span>
                      <input
                        aria-label={`Grupo de revelación para ${character.name}`}
                        type="text"
                        list={REVEAL_GROUP_DATALIST_ID}
                        value={character.revealGroup || ''}
                        onChange={(event) => setForm((prev) => ({
                          ...prev,
                          activeCharacters: (prev.activeCharacters || []).map((item) => item.id === character.id ? { ...item, revealGroup: event.target.value } : item),
                        }))}
                        placeholder="Grupo"
                        className="master-input"
                        style={{ margin: 0, height: '28px', width: '100px', fontSize: '0.72rem' }}
                      />
                      <input
                        aria-label={`Orden de aparición para ${character.name}`}
                        type="number"
                        value={character.revealOrder ?? form.props.length + (form.activeCharacters?.findIndex((item) => item.id === character.id) ?? 0) + 1}
                        onChange={(event) => setForm((prev) => ({
                          ...prev,
                          activeCharacters: (prev.activeCharacters || []).map((item) => item.id === character.id ? { ...item, revealOrder: event.target.value === '' ? undefined : Number(event.target.value) } : item),
                        }))}
                        className="master-input"
                        style={{ margin: 0, height: '28px', width: '60px', fontSize: '0.72rem' }}
                      />
                      <button
                        type="button"
                        className="btn-secondary-sm"
                        aria-label={`Duplicar ${character.name}`}
                        title="Crear otra instancia y conservar sus ajustes"
                        disabled={character.presence === 'in_reserve'}
                        onClick={() => handleDuplicateCharacter(character.id)}
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-secondary-sm"
                        title={character.isHidden ? 'Visible al entrar' : 'Oculto al entrar'}
                        aria-label={character.isHidden ? `Mostrar ${character.name} al entrar` : `Ocultar ${character.name} al entrar`}
                        onClick={() => setForm((prev) => ({
                          ...prev,
                          activeCharacters: (prev.activeCharacters || []).map((item) => item.id === character.id ? { ...item, isHidden: !item.isHidden } : item),
                        }))}
                      >
                        {character.isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <SceneRevealMotionControls
                        itemName={character.name}
                        animation={character.revealAnimation}
                        durationMs={character.revealDurationMs}
                        onAnimationChange={(revealAnimation) => setForm((prev) => ({
                          ...prev,
                          activeCharacters: (prev.activeCharacters || []).map((item) => item.id === character.id ? { ...item, revealAnimation } : item),
                        }))}
                        onDurationChange={(revealDurationMs) => setForm((prev) => ({
                          ...prev,
                          activeCharacters: (prev.activeCharacters || []).map((item) => item.id === character.id ? { ...item, revealDurationMs } : item),
                        }))}
                      />
                    </div>
                  ))}
                  {form.activeCharacters.length > 0 && !form.activeCharacters.some((character) => matchesCharacterSearch(character.name)
                    && matchesCharacterVisibility(character)) && (
                    <span role="status" style={{ color: '#94a3b8', fontSize: '0.72rem' }}>
                      {characterVisibilityFilter === 'all' ? 'No hay personajes con ese nombre.' : `No hay personajes ${characterVisibilityFilter === 'hidden' ? 'ocultos' : 'visibles'} con ese nombre.`}
                    </span>
                  )}
                </div>
              )}
              <label style={{ margin: 0 }}>Personajes / NPCs sugeridos para esta escena</label>
              {(campaignCharacters.length > 0 || (form.activeCharacters?.length || 0) > 0) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(150px, 0.55fr)', gap: '8px' }}>
                  <label style={{ display: 'grid', gap: '4px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
                    Buscar personaje
                    <input
                      type="search"
                      aria-label="Buscar personaje o NPC en la escena"
                      className="master-input"
                      value={characterSearchQuery}
                      placeholder="Ej. Aria, guardia…"
                      onChange={(event) => setCharacterSearchQuery(event.target.value)}
                    />
                  </label>
                  {(form.activeCharacters !== undefined ? form.activeCharacters.length > 0 : form.suggestedNpcIds.length > 0) && (
                    <label style={{ display: 'grid', gap: '4px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
                      Visibilidad al entrar
                      <select
                        aria-label="Filtrar personajes por visibilidad al entrar"
                        className="master-input"
                        value={characterVisibilityFilter}
                        onChange={(event) => setCharacterVisibilityFilter(event.target.value as typeof characterVisibilityFilter)}
                      >
                        <option value="all">Todos ({form.activeCharacters !== undefined
                          ? form.activeCharacters.length
                          : form.suggestedNpcIds.length})</option>
                        <option value="hidden">Ocultos ({form.activeCharacters !== undefined
                          ? form.activeCharacters.filter((character) => character.presence !== 'in_reserve' && character.isHidden === true).length
                          : form.suggestedNpcIds.filter((id) => form.characterRevealSettings[id]?.isHidden === true).length})</option>
                        <option value="visible">Visibles ({form.activeCharacters !== undefined
                          ? form.activeCharacters.filter((character) => character.presence !== 'in_reserve' && character.isHidden !== true).length
                          : form.suggestedNpcIds.filter((id) => form.characterRevealSettings[id]?.isHidden !== true).length})</option>
                      </select>
                    </label>
                  )}
                </div>
              )}
              {campaignCharacters.length === 0 ? (
                <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: 0 }}>
                  Creá personajes o NPCs en tu campaña para asignarlos rápido a cada escenario.
                </p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {campaignCharacters.filter((char) => matchesCharacterSearch(char.name)).map((char) => {
                    const selected = form.suggestedNpcIds.includes(char.id);
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => handleToggleSuggestedNpc(char.id)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '999px',
                          border: selected
                            ? '1px solid rgba(16, 185, 129, 0.7)'
                            : '1px solid rgba(148, 163, 184, 0.25)',
                          background: selected ? 'rgba(16, 185, 129, 0.18)' : 'rgba(15, 23, 42, 0.6)',
                          color: selected ? '#a7f3d0' : '#cbd5e1',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                        }}
                      >
                        <img
                          src={char.defaultAvatarUrl}
                          alt={char.name}
                          style={{ width: '18px', height: '18px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                        <span>{char.name}</span>
                      </button>
                    );
                  })}
                  {!campaignCharacters.some((character) => matchesCharacterSearch(character.name)) && (
                    <span role="status" style={{ color: '#94a3b8', fontSize: '0.72rem' }}>No hay personajes con ese nombre.</span>
                  )}
                </div>
              )}
              {form.activeCharacters === undefined && form.suggestedNpcIds.length > 0 && (
                <div style={{ display: 'grid', gap: '6px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Revelado de NPCs sugeridos (usá «Usar sugeridos» para mostrarlos al entrar)</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      <button type="button" className="btn-secondary-sm" aria-label="Mostrar NPCs filtrados al entrar" disabled={!campaignCharacters.some((character) => form.suggestedNpcIds.includes(character.id)
                        && characterVisibilityFilter !== 'visible'
                        && matchesCharacterSearch(character.name)
                        && form.characterRevealSettings[character.id]?.isHidden === true)} onClick={() => handleSetFilteredCharactersVisibility(true)}><Eye size={12} /> Mostrar filtrados</button>
                      <button type="button" className="btn-secondary-sm" aria-label="Ocultar NPCs filtrados al entrar" disabled={!campaignCharacters.some((character) => form.suggestedNpcIds.includes(character.id)
                        && characterVisibilityFilter !== 'hidden'
                        && matchesCharacterSearch(character.name)
                        && form.characterRevealSettings[character.id]?.isHidden !== true)} onClick={() => handleSetFilteredCharactersVisibility(false)}><EyeOff size={12} /> Ocultar filtrados</button>
                    </div>
                  </div>
                  {campaignCharacters.filter((character) => form.suggestedNpcIds.includes(character.id)
                    && matchesCharacterSearch(character.name)
                    && (characterVisibilityFilter === 'all'
                      || (characterVisibilityFilter === 'hidden'
                        ? form.characterRevealSettings[character.id]?.isHidden === true
                        : form.characterRevealSettings[character.id]?.isHidden !== true))).map((character) => {
                    const setting = form.characterRevealSettings[character.id] || {};
                    return (
                      <div key={character.id} className="scene-studio-reveal-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', padding: '6px 8px', borderRadius: '8px', background: 'rgba(15,23,42,0.72)' }}>
                        <span style={{ flex: 1, minWidth: 0, color: '#e2e8f0', fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{character.name}</span>
                        <input
                          aria-label={`Grupo de revelación para ${character.name}`}
                          type="text"
                          list={REVEAL_GROUP_DATALIST_ID}
                          value={setting.revealGroup || ''}
                          onChange={(event) => setForm((prev) => ({ ...prev, characterRevealSettings: { ...prev.characterRevealSettings, [character.id]: { ...prev.characterRevealSettings[character.id], revealGroup: event.target.value } } }))}
                          placeholder="Grupo"
                          className="master-input"
                          style={{ margin: 0, height: '28px', width: '100px', fontSize: '0.72rem' }}
                        />
                        <input
                          aria-label={`Orden de aparición para ${character.name}`}
                          type="number"
                          value={setting.revealOrder ?? form.props.length + campaignCharacters.filter((item) => form.suggestedNpcIds.includes(item.id)).findIndex((item) => item.id === character.id) + 1}
                          onChange={(event) => setForm((prev) => ({ ...prev, characterRevealSettings: { ...prev.characterRevealSettings, [character.id]: { ...prev.characterRevealSettings[character.id], revealOrder: event.target.value === '' ? undefined : Number(event.target.value) } } }))}
                          className="master-input"
                          style={{ margin: 0, height: '28px', width: '60px', fontSize: '0.72rem' }}
                        />
                        <button
                          type="button"
                          className="btn-secondary-sm"
                          aria-label={`Duplicar ${character.name}`}
                          title="Crear otra instancia y conservar sus ajustes"
                          onClick={() => handleDuplicateCharacter(character.id)}
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn-secondary-sm"
                          title={setting.isHidden ? 'Visible al entrar' : 'Oculto al entrar'}
                          aria-label={setting.isHidden ? `Mostrar ${character.name} al entrar` : `Ocultar ${character.name} al entrar`}
                          onClick={() => setForm((prev) => ({ ...prev, characterRevealSettings: { ...prev.characterRevealSettings, [character.id]: { ...prev.characterRevealSettings[character.id], isHidden: !prev.characterRevealSettings[character.id]?.isHidden } } }))}
                        >
                          {setting.isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                        <SceneRevealMotionControls
                          itemName={character.name}
                          animation={setting.revealAnimation}
                          durationMs={setting.revealDurationMs}
                          onAnimationChange={(revealAnimation) => setForm((prev) => ({
                            ...prev,
                            characterRevealSettings: { ...prev.characterRevealSettings, [character.id]: { ...prev.characterRevealSettings[character.id], revealAnimation } },
                          }))}
                          onDurationChange={(revealDurationMs) => setForm((prev) => ({
                            ...prev,
                            characterRevealSettings: { ...prev.characterRevealSettings, [character.id]: { ...prev.characterRevealSettings[character.id], revealDurationMs } },
                          }))}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div style={{ marginTop: '8px' }}>
            {!showSaveTemplateForm ? (
              <button
                type="button"
                className="btn-secondary-sm full"
                disabled={!form.name.trim() || !form.backgroundUrl || isOptimizingGallery}
                onClick={() => {
                  setTemplateName(form.name.trim());
                  setShowSaveTemplateForm(true);
                  setTemplateError('');
                }}
              >
                <BookOpen size={14} />
                <span>Guardar como plantilla</span>
              </button>
            ) : (
              <div style={{ display: 'grid', gap: '7px', padding: '10px', borderRadius: '9px', background: 'rgba(15,23,42,0.7)' }}>
                <label style={{ fontSize: '0.76rem' }}>Nombre de la plantilla</label>
                <input className="master-input" value={templateName} onChange={(e) => setTemplateName(e.target.value)} maxLength={80} />
                <label style={{ fontSize: '0.76rem' }}>Descripción (opcional)</label>
                <input className="master-input" value={templateDescription} onChange={(e) => setTemplateDescription(e.target.value)} maxLength={180} />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                  <button type="button" className="btn-secondary-sm" onClick={() => setShowSaveTemplateForm(false)}>Cancelar</button>
                  <button type="button" className="btn-primary-sm" disabled={!templateName.trim() || isSavingTemplate} onClick={() => void handleSaveTemplate()}>
                    <BookOpen size={13} />
                    <span>{isSavingTemplate ? 'Guardando…' : 'Guardar plantilla'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="scene-studio-save">
            {!form.backgroundUrl && (
              <p style={{ fontSize: '0.76rem', color: '#fbbf24', margin: '0 0 8px 0' }}>
                Elegí una imagen de fondo (desde Galería o Biblioteca) para guardar la escena.
              </p>
            )}

            <button
              type="submit"
              className="btn-primary full"
              disabled={!isSceneDraftReady || !form.name.trim() || !form.backgroundUrl || isOptimizingGallery || isSavingScene || isSavingSceneDraft || isPreparingTemplate}
              style={
                !isSceneDraftReady || !form.name.trim() || !form.backgroundUrl || isOptimizingGallery || isSavingScene || isSavingSceneDraft || isPreparingTemplate
                  ? { opacity: 0.55, cursor: 'not-allowed' }
                  : undefined
              }
            >
              {isSavingScene ? 'Guardando…' : sceneToEdit ? 'Guardar Cambios' : 'Crear Escena'}
            </button>
          </div>
          </fieldset>
        </form>

        {isVisualEditorOpen && (
          <SceneCompositorModal
            key={visualEditorVariantId || 'base-scene'}
            initialState={visualEditorInitialState}
            campaign={campaign}
            operationMode="staging"
            sceneEditing
            onSaveState={handleApplyVisualEditor}
            onClose={() => setIsVisualEditorOpen(false)}
          />
        )}

        {isEntryCameraEditorOpen && (
          <SceneEntryCameraPreviewModal
            key={entryCameraVariantId || 'base-entry-camera'}
            sceneName={form.name}
            variantName={entryCameraVariant ? (entryCameraVariant.name || 'Variante') : undefined}
            previewState={entryCameraPreviewState}
            initialCamera={entryCameraInitialValue}
            baseCamera={baseEntryCamera}
            inheritsBaseCamera={entryCameraInheritsBase}
            onSave={handleSaveEntryCamera}
            onClose={() => setIsEntryCameraEditorOpen(false)}
          />
        )}

        {previewScene && (
          <ScenePreviewModal
            key={previewScene.id}
            scene={previewScene}
            campaignCharacters={campaignCharacters}
            onClose={() => setPreviewScene(null)}
          />
        )}

        <AssetPickerModal
          isOpen={pickerTarget !== null}
          mode={pickerTarget?.kind === 'prop' || pickerTarget?.kind === 'variantProp' ? 'prop' : 'background'}
          currentUrl={pickerTarget?.kind === 'main' ? form.backgroundUrl : undefined}
          onSelectAsset={(asset) => {
            if (pickerTarget) {
              const purpose = pickerTarget.kind === 'prop' || pickerTarget.kind === 'variantProp' ? 'prop' : 'background';
              showSelectedAssetQuality(asset, purpose);
            }
            if (pickerTarget?.kind === 'main') {
              setForm((prev) => ({
                ...prev,
                backgroundUrl: asset.url,
                backgroundOffset: undefined,
                name: prev.name || asset.name,
                locationBanner: prev.locationBanner || asset.name,
              }));
            } else if (pickerTarget?.kind === 'prop') {
              const nextProp = createScenePropFromAsset(asset);
              setForm((prev) => ({ ...prev, props: [...prev.props, nextProp] }));
            } else if (pickerTarget?.kind === 'variantProp') {
              const targetId = pickerTarget.variantId;
              const nextProp = createScenePropFromAsset(asset);
              setForm((prev) => ({
                ...prev,
                variants: prev.variants.map((variant) => variant.id === targetId
                  ? appendScenePropToVariant(variant, prev.props, nextProp)
                  : variant),
              }));
            } else if (pickerTarget?.kind === 'variant') {
              const targetId = pickerTarget.variantId;
              setForm((prev) => ({
                ...prev,
                variants: prev.variants.map((v) =>
                  v.id === targetId ? { ...v, backgroundUrl: asset.url } : v
                ),
              }));
            }
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      </div>
    </div>
  );
};
