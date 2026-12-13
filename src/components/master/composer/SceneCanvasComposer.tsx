import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import type {
  Campaign,
  Scene,
  Character,
  CharacterOnScreen,
  WeatherType,
  LightingFilter,
  BackgroundType,
  SceneVideoConfig,
  ShadowPreset,
  CinematicDialogue,
} from '../../../types';
import { db } from '../../../db';
import {
  saveSceneDraft,
  getSceneDraft,
  clearSceneDraft,
  createSceneCopyFromDraft,
  type SceneDraftState,
} from '../../../services/draftStorageService';
import {
  type TouchMode,
  type DpadPreset,
  type ComposerBottomTab,
} from './composerTypes';
import {
  type SceneLayoutTemplate,
  applySceneLayoutTemplate,
} from '../../../domain/display/sceneLayoutTemplates';
import { ComposerHeader } from './ComposerHeader';
import { ComposerTouchModeBar } from './ComposerTouchModeBar';
import { ComposerViewport } from './ComposerViewport';
import { ComposerSelectedCharPanel } from './ComposerSelectedCharPanel';
import { ComposerBottomTabs } from './ComposerBottomTabs';
import { ComposerModals } from './ComposerModals';
import { ComposerDialogueQuickModal } from './ComposerDialogueQuickModal';
import { ApplyTemplateModal } from './ApplyTemplateModal';
import { CinematicDialogueLayer } from '../../display/CinematicDialogueLayer';
import { cloneCharactersOnScreen, resolveSuggestedCharacters } from '../../../domain/display/sceneStateSnapshot';
import { clampBackgroundOffset, clampStageX, clampStageY, hasBackgroundOffset } from '../../../domain/display/stageCoordinates';
import { getSlotPositionPercent } from '../compositor/compositorTypes';

export interface SceneCanvasComposerProps {
  campaign: Campaign;
  initialScene?: Scene | null;
  onSaveScene: (scene: Scene) => Promise<void> | void;
  onClose: () => void;
  onUpdateCampaign?: (campaign: Campaign) => Promise<void> | void;
  onOpenSession?: (sessionId: string, sceneId: string) => void;
}

/** Figures as the Mesa will show them, back to front. */
const getInitialCharacters = (scene: Scene | null | undefined, campaign: Campaign): CharacterOnScreen[] => {
  if (!scene) return [];
  const characters = scene.activeCharacters !== undefined
    ? cloneCharactersOnScreen(scene.activeCharacters)
    : resolveSuggestedCharacters(scene, campaign.characters);
  return characters
    .map((character, index) => ({ character, layer: character.zIndex ?? index + 1 }))
    .sort((a, b) => a.layer - b.layer)
    .map(({ character }) => character);
};

export const SceneCanvasComposer: React.FC<SceneCanvasComposerProps> = ({
  campaign,
  initialScene,
  onSaveScene,
  onClose,
  onUpdateCampaign,
  onOpenSession,
}) => {
  // Scene metadata
  const [sceneName, setSceneName] = useState(initialScene?.name || 'Nueva Escena');
  const [backgroundUrl, setBackgroundUrl] = useState(
    initialScene ? initialScene.backgroundUrl : campaign.scenes[0]?.backgroundUrl || ''
  );
  const [backgroundType, setBackgroundType] = useState<BackgroundType>(initialScene?.backgroundType || 'image');
  const [videoConfig, setVideoConfig] = useState<SceneVideoConfig | undefined>(initialScene?.videoConfig);
  const [locationBanner, setLocationBanner] = useState(initialScene?.locationBanner || initialScene?.name || '');
  const [subtitle] = useState(initialScene?.subtitle || '');
  const [weather, setWeather] = useState<WeatherType>(initialScene?.weather || 'none');
  const [lighting, setLighting] = useState<LightingFilter>(initialScene?.lighting || 'normal');
  const [ambientAudioUrl] = useState(initialScene?.ambientAudioUrl || '');
  const [ambientAudioName] = useState(initialScene?.ambientAudioName || '');
  const [dmNotes] = useState(initialScene?.dmNotes || '');

  // Characters on scene
  const [initialCharacters] = useState(() => getInitialCharacters(initialScene, campaign));
  const [characters, setCharacters] = useState<CharacterOnScreen[]>(initialCharacters);
  const [selectedCharId, setSelectedCharId] = useState<string | null>(null);

  // Editor zoom vs Mesa camera
  const [editorZoom, setEditorZoom] = useState<number>(1);
  // A new scene keeps the same id however many times it is saved from this canvas
  const [sceneId] = useState(() => initialScene?.id || `scene-${Date.now()}`);
  const draftSceneId = initialScene?.id || 'new_scene';

  // Bottom tray active tab
  const [activeBottomTab, setActiveBottomTab] = useState<ComposerBottomTab>('characters');

  // Modals
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [assetPickerMode, setAssetPickerMode] = useState<'background' | 'character'>('background');

  // Modos táctiles inequívocos
  const [touchMode, setTouchMode] = useState<TouchMode>('characters');
  const [editorPan, setEditorPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [bgOffset, setBgOffset] = useState<{ x: number; y: number }>(
    initialScene?.backgroundOffset || { x: 0, y: 0 }
  );

  // D-pad steps en unidades del escenario 1920x1080 (Fino 1px, Normal 5px, Amplio 20px)
  const [dpadPreset, setDpadPreset] = useState<DpadPreset>('normal');

  // Menú secundario (...)
  const [showSecondaryMenu, setShowSecondaryMenu] = useState(false);
  const [isTrayCollapsed, setIsTrayCollapsed] = useState(false);

  // Creación contextual rápida de personajes
  const [showQuickCharModal, setShowQuickCharModal] = useState(false);
  const [quickCharName, setQuickCharName] = useState('');
  const [quickCharAvatar, setQuickCharAvatar] = useState('');
  const [isCreatingChar, setIsCreatingChar] = useState(false);

  // Modal de traslado a preparación
  const [showTransferModal, setShowTransferModal] = useState(false);

  // Autosave status
  const [draftStatus, setDraftStatus] = useState<'saved' | 'saving'>('saved');
  const [isSaving, setIsSaving] = useState(false);

  // Resiliencia de borrador ante cierres o interrupciones de Android
  const [recoveredDraft, setRecoveredDraft] = useState<SceneDraftState | null>(null);
  const [showDraftModal, setShowDraftModal] = useState(false);

  // Diálogos rápidos y previsualización de ensayo
  const [showQuickDialogueModal, setShowQuickDialogueModal] = useState(false);
  const [rehearsalDialogue, setRehearsalDialogue] = useState<CinematicDialogue | null>(null);

  // Modal de confirmación de plantilla
  const [selectedTemplateForModal, setSelectedTemplateForModal] = useState<SceneLayoutTemplate | null>(null);

  const handleChangeShadowPreset = (id: string, preset: ShadowPreset) => {
    setCharacters((prev) =>
      prev.map((c) => (c.id === id ? { ...c, shadowPreset: preset } : c))
    );
  };

  const handleApplyTemplate = (options: { applyComposition: boolean; applyPresentation: boolean }) => {
    if (!selectedTemplateForModal) return;
    setCharacters((current) =>
      applySceneLayoutTemplate(current, selectedTemplateForModal, options)
    );
    setSelectedTemplateForModal(null);
  };

  const canvasRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragCharIdRef = useRef<string | null>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; initX: number; initY: number } | null>(null);
  const touchStartRef = useRef<{
    clientX: number;
    clientY: number;
    initNormX: number;
    initNormY: number;
    charId: string;
    isDragStarted: boolean;
  } | null>(null);

  // Comprobar al abrir si existe un borrador más reciente
  useEffect(() => {
    // Comprobar si existe un borrador no consolidado
    const draft = getSceneDraft(campaign.id, draftSceneId);
    if (draft && (draft.characters.length > 0 || hasBackgroundOffset(draft.bgOffset))) {
      const savedTime = (initialScene as any)?.updatedAt || 0;
      if (draft.updatedAt > savedTime) {
        setRecoveredDraft(draft);
        setShowDraftModal(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persistencia atómica e inmediata del borrador
  const persistDraftNow = (nextChars: CharacterOnScreen[], nextBg = bgOffset, nextZoom = editorZoom) => {
    setDraftStatus('saving');
    saveSceneDraft({
      campaignId: campaign.id,
      sceneId: draftSceneId,
      sceneName,
      characters: nextChars,
      bgOffset: nextBg,
      bgOffsetUnit: 'percent',
      editorZoom: nextZoom,
      selectedCharId,
      activeTab: 'figures',
      updatedAt: Date.now(),
      revision: Date.now(),
      savedSceneTimestamp: (initialScene as any)?.updatedAt,
    });
    setTimeout(() => {
      setDraftStatus('saved');
    }, 200);
  };

  // Autoguardado debounced para cambios continuos (texto, filtros, zoom).
  // Abrir la escena sin tocarla no es un cambio: no debe dejar un borrador para recuperar.
  const editSignature = JSON.stringify([sceneName, backgroundUrl, weather, lighting, bgOffset, editorZoom]);
  const cleanSignatureRef = useRef(editSignature);
  const cleanCharactersRef = useRef(characters);
  useEffect(() => {
    if (editSignature === cleanSignatureRef.current && characters === cleanCharactersRef.current) return;
    const timer = setTimeout(() => {
      persistDraftNow(characters, bgOffset, editorZoom);
    }, 600);
    return () => clearTimeout(timer);
  }, [editSignature, characters]);

  const getFrontLayer = () =>
    characters.reduce((top, character, index) => Math.max(top, character.zIndex ?? index + 1), 0) + 1;

  // Manejar añadir un personaje existente al lienzo
  const handleAddCharacterToCanvas = (char: Character) => {
    const existingCount = characters.length;
    const spacing = 18;
    const posX = Math.min(85, Math.max(15, 20 + (existingCount % 4) * spacing));

    const newChar: CharacterOnScreen = {
      id: `char-inst-${char.id}-${Date.now()}`,
      characterId: char.id,
      name: char.name,
      avatarUrl: char.defaultAvatarUrl,
      position: 'center-left',
      normalizedX: posX,
      normalizedY: 0, // Apoyo en suelo
      scale: 1,
      zIndex: getFrontLayer(),
      isSpeaking: false,
      visualAnchorOffsetY: 0,
    };

    setCharacters((prev) => [...prev, newChar]);
    setSelectedCharId(newChar.id);
    setTouchMode('characters');
    persistDraftNow([...characters, newChar]);
  };

  // Creación y colocación contextual de un personaje nuevo sin salir
  const handleCreateAndAddCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCharName.trim() || !quickCharAvatar) {
      alert('Por favor indica un nombre y selecciona una imagen para el personaje.');
      return;
    }

    setIsCreatingChar(true);
    try {
      const newCharId = `char-${Date.now()}`;
      const newChar: Character = {
        id: newCharId,
        name: quickCharName.trim(),
        roleOrTitle: 'NPC',
        defaultAvatarUrl: quickCharAvatar,
        bio: '',
        maxHp: 30,
      };

      // 1. Guardar en campaña
      const updatedCampaign: Campaign = {
        ...campaign,
        characters: [...campaign.characters, newChar],
        updatedAt: Date.now(),
      };

      await db.campaigns.put(updatedCampaign);
      if (onUpdateCampaign) {
        await onUpdateCampaign(updatedCampaign);
      }

      // 2. Colocar inmediatamente en el lienzo en posición visible y despejada
      const existingCount = characters.length;
      const posX = Math.min(85, Math.max(15, 25 + (existingCount % 4) * 16));

      const newCharInstance: CharacterOnScreen = {
        id: `char-inst-${newChar.id}-${Date.now()}`,
        characterId: newChar.id,
        name: newChar.name,
        avatarUrl: newChar.defaultAvatarUrl,
        position: 'center-left',
        normalizedX: posX,
        normalizedY: 0,
        scale: 1,
        zIndex: getFrontLayer(),
        isSpeaking: false,
        visualAnchorOffsetY: 0,
      };

      const nextChars = [...characters, newCharInstance];
      setCharacters(nextChars);
      setSelectedCharId(newCharInstance.id);
      setTouchMode('characters');
      persistDraftNow(nextChars);

      // 3. Limpiar y cerrar formulario rápido
      setQuickCharName('');
      setQuickCharAvatar('');
      setShowQuickCharModal(false);
    } catch (err) {
      console.error('Error al crear y colocar personaje:', err);
      alert('Hubo un error al crear la ficha del personaje.');
    } finally {
      setIsCreatingChar(false);
    }
  };

  // Quitar personaje del lienzo
  const handleRemoveCharacter = (id: string) => {
    const nextChars = characters.filter((c) => c.id !== id);
    setCharacters(nextChars);
    if (selectedCharId === id) setSelectedCharId(null);
    persistDraftNow(nextChars);
  };

  const getFigureX = (char: CharacterOnScreen) => char.normalizedX ?? getSlotPositionPercent(char.position);

  // Micro-ajuste fino con D-pad (←, ↑, ↓, →) sin tapar la figura con el dedo
  const handleNudge = (id: string, deltaX: number, deltaY: number) => {
    setCharacters((prev) => {
      const next = prev.map((c) => {
        if (c.id !== id) return c;
        // Deltas are fractions of the stage with Y pointing down; the stage measures Y upwards.
        const nextX = clampStageX(getFigureX(c) + deltaX * 100);
        const nextY = clampStageY((c.normalizedY ?? 0) - deltaY * 100);
        return {
          ...c,
          normalizedX: nextX,
          normalizedY: nextY,
        };
      });
      persistDraftNow(next);
      return next;
    });
  };

  // Cambiar escala de figura seleccionada
  const handleScaleChange = (id: string, delta: number) => {
    setCharacters((prev) => {
      const next = prev.map((c) => {
        if (c.id !== id) return c;
        const currentScale = c.scale ?? 1;
        const nextScale = Math.max(0.4, Math.min(2.5, currentScale + delta));
        return { ...c, scale: nextScale };
      });
      persistDraftNow(next);
      return next;
    });
  };

  // Voltear figura (espejo)
  const handleToggleMirror = (id: string) => {
    setCharacters((prev) => {
      const next = prev.map((c) => {
        if (c.id !== id) return c;
        return { ...c, isFlipped: !c.isFlipped };
      });
      persistDraftNow(next);
      return next;
    });
  };

  // Reordenar capas (traer al frente o atrás)
  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    setCharacters((prev) => {
      const index = prev.findIndex((c) => c.id === id);
      if (index === -1) return prev;
      const targetIndex = direction === 'up' ? index + 1 : index - 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      // The Mesa stacks by zIndex, not by list order: hand the same layers out in the new order.
      const layers = prev.map((c, i) => c.zIndex ?? i + 1);
      for (let i = 1; i < layers.length; i++) layers[i] = Math.max(layers[i], layers[i - 1] + 1);
      const next = copy.map((c, i) => ({ ...c, zIndex: layers[i] }));
      persistDraftNow(next);
      return next;
    });
  };

  // Manejo táctil sobre figura (en modo characters)
  const handleFigureTouchStart = (charId: string, e: React.TouchEvent | React.MouseEvent) => {
    if (touchMode !== 'characters') return;
    e.stopPropagation();
    setSelectedCharId(charId);

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const char = characters.find((c) => c.id === charId);
    if (!char) return;

    touchStartRef.current = {
      clientX,
      clientY,
      initNormX: getFigureX(char),
      initNormY: char.normalizedY ?? 0,
      charId,
      isDragStarted: false,
    };
  };

  // Manejo táctil general sobre el lienzo según el modo activo
  const handleCanvasTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    if (touchMode === 'viewport') {
      panStartRef.current = {
        clientX,
        clientY,
        initX: editorPan.x,
        initY: editorPan.y,
      };
      isDraggingRef.current = true;
    } else if (touchMode === 'background') {
      panStartRef.current = {
        clientX,
        clientY,
        initX: bgOffset.x,
        initY: bgOffset.y,
      };
      isDraggingRef.current = true;
    } else {
      // Modo characters: tocar fondo deselecciona figura
      setSelectedCharId(null);
      touchStartRef.current = null;
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    if (touchMode === 'characters') {
      if (!touchStartRef.current || !canvasRef.current) return;
      const dxScreen = clientX - touchStartRef.current.clientX;
      const dyScreen = clientY - touchStartRef.current.clientY;
      const dist = Math.hypot(dxScreen, dyScreen);

      // Umbral de tolerancia de 10px antes de iniciar arrastre relativo
      if (!touchStartRef.current.isDragStarted) {
        if (dist >= 10) {
          touchStartRef.current.isDragStarted = true;
          isDraggingRef.current = true;
          dragCharIdRef.current = touchStartRef.current.charId;
        }
      }

      if (touchStartRef.current.isDragStarted) {
        const rect = canvasRef.current.getBoundingClientRect();
        const deltaNormX = (dxScreen / rect.width) * 100;
        const deltaNormY = (dyScreen / rect.height) * 100;

        const newX = clampStageX(touchStartRef.current.initNormX + deltaNormX);
        const newY = clampStageY(touchStartRef.current.initNormY - deltaNormY);

        setCharacters((prev) =>
          prev.map((c) => {
            if (c.id !== touchStartRef.current?.charId) return c;
            return {
              ...c,
              normalizedX: newX,
              normalizedY: newY,
            };
          })
        );
      }
    } else if (touchMode === 'viewport') {
      if (!isDraggingRef.current || !panStartRef.current) return;
      const deltaX = clientX - panStartRef.current.clientX;
      const deltaY = clientY - panStartRef.current.clientY;
      setEditorPan({
        x: panStartRef.current.initX + deltaX,
        y: panStartRef.current.initY + deltaY,
      });
    } else if (touchMode === 'background') {
      if (!isDraggingRef.current || !panStartRef.current || !canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      setBgOffset(clampBackgroundOffset({
        x: panStartRef.current.initX + ((clientX - panStartRef.current.clientX) / rect.width) * 100,
        y: panStartRef.current.initY + ((clientY - panStartRef.current.clientY) / rect.height) * 100,
      }));
    }
  };

  const handleTouchEnd = () => {
    if (touchStartRef.current?.isDragStarted) {
      persistDraftNow(characters);
    }
    touchStartRef.current = null;
    isDraggingRef.current = false;
    dragCharIdRef.current = null;
    panStartRef.current = null;
  };

  // Construir objeto Scene completo actual, conservando lo que el lienzo no edita (imágenes, cámara, variantes…)
  const buildCurrentSceneData = (): Scene => ({
    ...initialScene,
    preparedState: undefined, // Saved on purpose: this is the new preparation
    id: sceneId,
    name: sceneName.trim() || 'Escena sin título',
    backgroundUrl,
    backgroundType,
    videoConfig,
    locationBanner: locationBanner.trim() || sceneName.trim(),
    subtitle: subtitle.trim(),
    weather,
    lighting,
    ambientAudioUrl,
    ambientAudioName,
    dmNotes,
    backgroundOffset: hasBackgroundOffset(bgOffset) ? bgOffset : undefined,
    // Untouched suggested characters stay as suggestions instead of becoming fixed positions.
    activeCharacters: characters === initialCharacters ? initialScene?.activeCharacters : characters,
  });

  // La escena quedó guardada y el lienzo sigue abierto: ya no hay borrador pendiente
  const markAsSaved = () => {
    cleanSignatureRef.current = editSignature;
    cleanCharactersRef.current = characters;
    clearSceneDraft(campaign.id, draftSceneId);
  };

  // Guardar escena final
  const handleSave = async () => {
    if (!sceneName.trim() || !backgroundUrl) {
      alert('La escena requiere un nombre y una imagen de fondo.');
      return;
    }

    setIsSaving(true);
    try {
      const sceneData = buildCurrentSceneData();
      await onSaveScene(sceneData);
      clearSceneDraft(campaign.id, draftSceneId);
      onClose();
    } catch (err) {
      console.error('Error guardando escena:', err);
      alert('Hubo un error al guardar la escena.');
    } finally {
      setIsSaving(false);
    }
  };

  // Abrir modal de traslado a preparación (guardando antes si es necesario)
  const handleOpenTransfer = async () => {
    if (!sceneName.trim() || !backgroundUrl) {
      alert('Primero asigna un nombre y fondo a la escena antes de llevarla a preparación.');
      return;
    }
    try {
      await onSaveScene(buildCurrentSceneData());
      markAsSaved();
      setShowTransferModal(true);
    } catch (err) {
      console.error('Error guardando escena antes del traslado:', err);
      alert('Hubo un error al guardar la escena.');
    }
  };

  const selectedChar = characters.find((c) => c.id === selectedCharId);

  return (
    <div
      className="scene-canvas-composer-root"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: '#06090e',
        display: 'flex',
        flexDirection: 'column',
        userSelect: 'none',
      }}
      onMouseUp={handleTouchEnd}
      onTouchEnd={handleTouchEnd}
    >
      {/* 1. TOP HEADER */}
      <ComposerHeader
        sceneName={sceneName}
        setSceneName={setSceneName}
        draftStatus={draftStatus}
        isSaving={isSaving}
        showSecondaryMenu={showSecondaryMenu}
        setShowSecondaryMenu={setShowSecondaryMenu}
        onClose={onClose}
        onSave={handleSave}
        onOpenTransfer={handleOpenTransfer}
        onOpenBackgroundPicker={() => {
          setAssetPickerMode('background');
          setShowAssetPicker(true);
        }}
      />

      {/* 2. BARRA DE MODOS TÁCTILES */}
      <ComposerTouchModeBar
        touchMode={touchMode}
        setTouchMode={setTouchMode}
        onSelectTemplate={(tmpl) => setSelectedTemplateForModal(tmpl)}
      />

      <div className="composer-workspace">
      {/* 3. LIENZO CENTRAL 16:9 */}
      <div style={{ position: 'relative', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden', display: 'flex' }}>
        <ComposerViewport
          canvasRef={canvasRef}
          touchMode={touchMode}
          editorPan={editorPan}
          editorZoom={editorZoom}
          setEditorPan={setEditorPan}
          setEditorZoom={setEditorZoom}
          bgOffset={bgOffset}
          setBgOffset={setBgOffset}
          isDragging={isDraggingRef.current}
          backgroundUrl={backgroundUrl}
          backgroundType={backgroundType}
          fitMode={initialScene?.fitMode}
          groundLineY={initialScene?.groundLineY}
          videoPosterUrl={videoConfig?.videoPosterUrl}
          lighting={lighting}
          locationBanner={locationBanner}
          characters={characters}
          selectedCharId={selectedCharId}
          onOpenBackgroundPicker={() => {
            setAssetPickerMode('background');
            setShowAssetPicker(true);
          }}
          onCanvasTouchStart={handleCanvasTouchStart}
          onCanvasTouchMove={handleCanvasTouchMove}
          onFigureTouchStart={handleFigureTouchStart}
        />

        {/* Previsualización local de Diálogo en Ensayo */}
        {rehearsalDialogue && (
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 60 }}>
            <CinematicDialogueLayer dialogue={rehearsalDialogue} />
          </div>
        )}
      </div>

      {/* 4. BANDEJA INFERIOR FIJA TÁCTIL */}
      <div
        className={`composer-tray ${isTrayCollapsed ? 'is-collapsed' : ''}`}
        style={{
          background: '#090d16',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          className="composer-tray-toggle"
          aria-expanded={!isTrayCollapsed}
          onClick={() => setIsTrayCollapsed((collapsed) => !collapsed)}
        >
          <ChevronDown size={16} aria-hidden="true" />
          <span>{isTrayCollapsed ? 'Mostrar panel' : 'Ocultar panel'}</span>
        </button>
        {isTrayCollapsed ? null : selectedChar && touchMode === 'characters' ? (
          <ComposerSelectedCharPanel
            selectedChar={selectedChar}
            dpadPreset={dpadPreset}
            setDpadPreset={setDpadPreset}
            onToggleMirror={handleToggleMirror}
            onMoveLayer={handleMoveLayer}
            onRemoveCharacter={handleRemoveCharacter}
            onCloseSelection={() => setSelectedCharId(null)}
            onScaleChange={handleScaleChange}
            onNudge={handleNudge}
            onOpenQuickDialogue={() => setShowQuickDialogueModal(true)}
            onChangeShadowPreset={handleChangeShadowPreset}
          />
        ) : (
          <ComposerBottomTabs
            activeBottomTab={activeBottomTab}
            setActiveBottomTab={setActiveBottomTab}
            backgroundUrl={backgroundUrl}
            locationBanner={locationBanner}
            setLocationBanner={setLocationBanner}
            campaign={campaign}
            characters={characters}
            selectedCharId={selectedCharId}
            setSelectedCharId={setSelectedCharId}
            lighting={lighting}
            setLighting={setLighting}
            weather={weather}
            setWeather={setWeather}
            onOpenBackgroundPicker={() => {
              setAssetPickerMode('background');
              setShowAssetPicker(true);
            }}
            onOpenQuickCharModal={() => {
              setQuickCharName('');
              setQuickCharAvatar('');
              setShowQuickCharModal(true);
            }}
            onAddCharacterToCanvas={handleAddCharacterToCanvas}
            onMoveLayer={handleMoveLayer}
          />
        )}
      </div>

      </div>

      {/* 5. MODALES ENCAPSULADOS */}
      <ComposerModals
        showAssetPicker={showAssetPicker}
        assetPickerMode={assetPickerMode}
        backgroundUrl={backgroundUrl}
        quickCharAvatar={quickCharAvatar}
        onSelectAsset={(asset) => {
          if (assetPickerMode === 'background') {
            if (asset.url !== backgroundUrl) setBgOffset({ x: 0, y: 0 });
            setBackgroundUrl(asset.url);
            if (asset.type === 'video') {
              setBackgroundType('video');
              setVideoConfig({
                videoAssetId: asset.videoAssetId,
                videoPosterUrl: asset.posterUrl || asset.url,
                videoDurationSeconds: asset.durationSeconds,
                videoLoop: true,
                videoMuted: true,
                videoAutoplay: true,
              });
            } else {
              setBackgroundType('image');
              setVideoConfig(undefined);
            }
            if (!sceneName || sceneName === 'Nueva Escena') {
              setSceneName(asset.name);
            }
          } else if (assetPickerMode === 'character') {
            setQuickCharAvatar(asset.url);
            if (!quickCharName) {
              setQuickCharName(asset.name);
            }
          }
          setShowAssetPicker(false);
        }}
        onCloseAssetPicker={() => setShowAssetPicker(false)}
        showQuickCharModal={showQuickCharModal}
        onCloseQuickCharModal={() => setShowQuickCharModal(false)}
        quickCharName={quickCharName}
        setQuickCharName={setQuickCharName}
        isCreatingChar={isCreatingChar}
        campaignTitle={campaign.title}
        onOpenAssetPickerForChar={() => {
          setAssetPickerMode('character');
          setShowAssetPicker(true);
        }}
        onCreateAndAddCharacter={handleCreateAndAddCharacter}
        showTransferModal={showTransferModal}
        onCloseTransferModal={() => setShowTransferModal(false)}
        sceneToTransfer={buildCurrentSceneData()}
        campaign={campaign}
        onOpenSession={onOpenSession && ((sessionId) => onOpenSession(sessionId, sceneId))}
        showDraftModal={showDraftModal}
        recoveredDraft={recoveredDraft}
        onAcceptDraft={() => {
          if (recoveredDraft) {
            setCharacters(recoveredDraft.characters);
            setBgOffset(recoveredDraft.bgOffset);
            setEditorZoom(recoveredDraft.editorZoom);
            if (recoveredDraft.selectedCharId) setSelectedCharId(recoveredDraft.selectedCharId);
          }
          setShowDraftModal(false);
        }}
        onDiscardDraft={() => {
          if (recoveredDraft) {
            clearSceneDraft(campaign.id, recoveredDraft.sceneId);
          }
          setShowDraftModal(false);
        }}
        onSaveDraftAsCopy={
          initialScene && onUpdateCampaign && recoveredDraft
            ? async () => {
                const copy = createSceneCopyFromDraft(initialScene, recoveredDraft);
                const updatedCampaign: Campaign = {
                  ...campaign,
                  scenes: [...campaign.scenes, copy],
                  updatedAt: Date.now(),
                };
                await onUpdateCampaign(updatedCampaign);
                clearSceneDraft(campaign.id, recoveredDraft.sceneId);
                setShowDraftModal(false);
                alert('Se ha creado una nueva escena con la copia de tu borrador.');
              }
            : undefined
        }
      />

      {/* Modal de confirmación de plantilla rápida */}
      {selectedTemplateForModal && (
        <ApplyTemplateModal
          isOpen={Boolean(selectedTemplateForModal)}
          onClose={() => setSelectedTemplateForModal(null)}
          template={selectedTemplateForModal}
          onConfirm={handleApplyTemplate}
        />
      )}

      {/* Modal de diálogo rápido con opciones de ensayo y publicación */}
      {showQuickDialogueModal && selectedChar && (
        <ComposerDialogueQuickModal
          isOpen={showQuickDialogueModal}
          onClose={() => setShowQuickDialogueModal(false)}
          selectedChar={selectedChar}
          onRehearse={(dlg) => setRehearsalDialogue(dlg)}
          onPublish={async (_dlg) => {
            setRehearsalDialogue(null);
            const updated = buildCurrentSceneData();
            await onSaveScene(updated);
            markAsSaved();
          }}
        />
      )}
    </div>
  );
};
