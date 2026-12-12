import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type {
  Campaign,
  Character,
  DisplayState,
  Scene,
  SceneVariant,
  CharacterOnScreen,
  DMFavoriteItem,
} from '../../../types';
import { ModularCardsView } from './ModularCardsView';
import { ContextualCharacterInspector } from './ContextualCharacterInspector';
import { ContextualPropInspector } from './ContextualPropInspector';
import { useLiveModularControl } from './live/useLiveModularControl';
import { LiveStageSection } from './live/LiveStageSection';
import { StageQuickControlsBar } from './live/StageQuickControlsBar';
import { LiveModalsSection } from './live/LiveModalsSection';
import { LiveDrawersSection } from './live/LiveDrawersSection';
import { optimizeUploadedImage } from '../../../utils/imageOptimizer';
import { triggerHaptic } from '../../../utils/haptics';
import { registerImmutableAsset, registerOptimizedAsset } from '../../../db';

export interface LiveModularControlPanelProps {
  campaign: Campaign | null;
  liveState: DisplayState;
  isConnected?: boolean;
  isSimpleMode?: boolean;
  mesaAspectRatio?: number;
  onUpdateCharacter?: (
    id: string,
    updates: Partial<CharacterOnScreen>,
    description: string
  ) => void;
  onUpdateDisplayField?: <K extends keyof DisplayState>(
    field: K,
    value: DisplayState[K],
    description: string
  ) => void;
  onSelectScene?: (scene: Scene) => void;
  onSelectSceneVariant?: (variant: SceneVariant) => void;
  onOpenScenePicker?: () => void;
  onCreateNewScene?: () => void;
  onEditScene?: (scene: Scene) => void;
  onSavePropsToScene?: () => void;
  onSaveFullSceneState?: () => void;
  onRevealNextSceneCue?: () => void;
  onUndoLastSceneReveal?: () => void;
  lastSceneRevealLabel?: string;
  presentationStep?: { label: string; index: number; total: number; elements?: string[] };
  onResetSceneVisibility?: () => void;
  previousScene?: Scene | null;
  onReturnToPreviousScene?: () => void;
  onSaveAtmosphereToScene?: () => void;
  onTriggerTransition?: () => void;
  onUploadBackground?: () => void;
  onOpenCharacterLibrary?: () => void;
  onCreateCharacter?: () => void;
  onEditCharacterSheet?: (character: Character) => void;
  onSetExactScale?: (id: string, scale: number) => void;
  onOpenQuickDialogue?: (characterId: string) => void;
  onDismissCharacter?: (characterId: string) => void;
  onUndo?: () => void;
  canUndo?: boolean;
  onSavePreset?: () => void;
  onOpenAtmospherePresets?: () => void;
  onOpenSoundtrack?: () => void;
  onToggleAmbientAudio?: () => void;
  onOpenFullScreen?: () => void;
  onNextCombatTurn?: () => void;
  onPrevCombatTurn?: () => void;
  onUpdateCombatantHp?: (combatantId: string, newHp: number) => void;
  onToggleCombatantCondition?: (combatantId: string, condition: string) => void;
  onStartCombat?: () => void;
  onEndCombat?: () => void;
  onFocusCombatant?: (combatantId: string) => void;
  onOpenCombatTab?: () => void;
  combatTimerRemaining?: number;
  isTimerRunning?: boolean;
  onToggleTimer?: () => void;
  // Edge Drawer actions
  onTriggerLightning?: () => void;
  onTriggerShake?: () => void;
  onToggleBlackout?: () => void;
  onToggleBanner?: () => void;
  favorites?: DMFavoriteItem[];
  onExecuteFavorite?: (item: DMFavoriteItem) => Promise<boolean> | boolean;
  onOpenNotes?: () => void;
  onOpenRevelationJournal?: () => void;
  onOpenManageFavorites?: () => void;
  onTriggerSfx?: (preset: string) => void;
}

export const LiveModularControlPanel: React.FC<LiveModularControlPanelProps> = (props) => {
  const {
    campaign,
    liveState,
    isConnected = true,
    isSimpleMode = false,
    mesaAspectRatio,
    onSelectScene,
    onSelectSceneVariant,
    onOpenScenePicker,
    onCreateNewScene,
    onEditScene,
    onSavePropsToScene,
    onSaveFullSceneState,
    onRevealNextSceneCue,
    onUndoLastSceneReveal,
    lastSceneRevealLabel,
    presentationStep,
    onResetSceneVisibility,
    onTriggerTransition,
    onOpenCharacterLibrary,
    onOpenQuickDialogue,
    onDismissCharacter,
    onUndo,
    canUndo = false,
    onSavePreset,
    onOpenAtmospherePresets,
    onOpenSoundtrack,
    onToggleAmbientAudio,
    onOpenFullScreen,
    onNextCombatTurn,
    onPrevCombatTurn,
    onUpdateCombatantHp,
    onToggleCombatantCondition,
    onStartCombat,
    onEndCombat,
    onFocusCombatant,
    onOpenCombatTab,
    combatTimerRemaining,
    isTimerRunning,
    onToggleTimer,
    favorites = [],
    onExecuteFavorite,
    onOpenNotes,
    onOpenRevelationJournal,
    onOpenManageFavorites,
    onTriggerSfx,
  } = props;

  const {
    selectedCharId,
    setSelectedCharId,
    isTacticalModeActive,
    setIsTacticalModeActive,
    isCreatingCharacter,
    setIsCreatingCharacter,
    charToEditInModal,
    setCharToEditInModal,
    isBgPickerOpen,
    setIsBgPickerOpen,
    isPropPickerOpen,
    setIsPropPickerOpen,
    selectedPropId,
    setSelectedPropId,
    selectedProp,
    isLeftDrawerOpen,
    setIsLeftDrawerOpen,
    isRightDrawerOpen,
    setIsRightDrawerOpen,
    currentScene,
    selectedChar,
    handleTriggerLightning,
    handleTriggerShake,
    handleToggleBlackout,
    handleToggleBanner,
    handleInvokeCharacterFromDrawer,
    handleToggleCharacterVisibility,
    handleScaleChange,
    handleSetExactScale,
    handleOpenCreateCharacter,
    handleOpenUploadBackground,
    handleOpenEditCharacterSheet,
    handleSaveCharacterFromModal,
    handleBackgroundSelected,
    handleOpenAddMapImage,
    handlePropAssetSelected,
    handleDropImageFileOnStage,
    handleUpdateProp,
    handleTogglePropVisibility,
    handleRemoveProp,
    handleDuplicateProp,
    handlePromotePropToBackground,
    handleUseResourceAssetFromDrawer,
    handleLayerChange,
    handleToggleMirror,
    handleMoveCharacter,
    handleStreamMoveCharacter,
    handleWeatherChange,
    handleWeatherIntensityChange,
    handleLightingChange,
    handleAudioVolumeChange,
    handleApplyBattleRanks,
    handleSnapAllToGrid,
    handleDistributeHorizontally,
    handleFitScaleToGrid,
    handleStreamScaleCharacter,
    handleCameraChange,
    handleStreamCameraChange,
  } = useLiveModularControl(props);

  const [isMobileStageCollapsed, setIsMobileStageCollapsed] = useState(false);
  const [isUploadingGalleryBg, setIsUploadingGalleryBg] = useState(false);

  const handleDuplicateCharacter = (source: CharacterOnScreen) => {
    if (!props.onUpdateDisplayField) return;
    const baseName = source.name.replace(/\s+\d+$/, '').trim();
    const existingCount = liveState.characters.filter(
      (c) => c.name.replace(/\s+\d+$/, '').trim().toLowerCase() === baseName.toLowerCase()
    ).length;
    const nextX = Math.min(94, Math.max(6, (source.normalizedX ?? 50) + 6));
    const nextY = source.normalizedY ?? 15;
    const clone: CharacterOnScreen = {
      ...source,
      id: `active-dup-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      instanceId: `inst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: `${baseName} ${existingCount + 1}`,
      normalizedX: nextX,
      normalizedY: nextY,
      isLocked: false,
      isSpeaking: false,
    };
    props.onUpdateDisplayField(
      'characters',
      [...liveState.characters, clone],
      `Duplicar personaje: ${clone.name}`
    );
    setSelectedCharId(clone.id);
  };

  const handleQuickUploadBackgroundFile = async (file: File) => {
    setIsUploadingGalleryBg(true);
    try {
      const optimized = await optimizeUploadedImage(file, 'background', { keepOriginal: true });
      if (optimized?.dataUrl) {
        let selectedUrl = optimized.originalDataUrl || optimized.dataUrl;
        try {
          const stored = await registerOptimizedAsset({
            name: file.name.replace(/\.[^.]+$/, '') || 'Mapa desde galería',
            type: 'image',
            dataUrl: optimized.dataUrl,
            thumbnailUrl: optimized.thumbnailUrl,
            originalDataUrl: optimized.originalDataUrl,
            isOriginalFile: optimized.isOriginalFile,
            originalSize: optimized.originalSize,
            optimizedSize: optimized.optimizedSize,
            sourceDimensions: optimized.sourceDimensions,
            sha256: optimized.sha256,
            dimensions: { width: optimized.width, height: optimized.height },
          });
          selectedUrl = stored.originalDataUrl || selectedUrl || stored.dataUrl;
        } catch (error) {
          console.warn('No se pudo guardar el fondo en Mi Biblioteca:', error);
        }
        handleBackgroundSelected({
          url: selectedUrl,
          name: file.name || 'Mapa desde galería',
          type: 'image',
        });
        triggerHaptic('confirm');
        setIsUploadingGalleryBg(false);
        return;
      }
    } catch {
      // Fallback to raw FileReader below (e.g., jsdom or unsupported canvas)
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result) {
        void registerImmutableAsset(
          file.name.replace(/\.[^.]+$/, '') || 'Mapa desde galería',
          'image',
          reader.result
        ).catch((error) => {
          console.warn('No se pudo guardar el fondo en Mi Biblioteca:', error);
        }).finally(() => {
          handleBackgroundSelected({
            url: reader.result as string,
            name: file.name || 'Mapa desde galería',
            type: 'image',
          });
          triggerHaptic('confirm');
        });
      }
      setIsUploadingGalleryBg(false);
    };
    reader.onerror = () => {
      setIsUploadingGalleryBg(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="modular-control-container" data-testid="modular-control-container">
      {/* 1. LEFT COLUMN: PERSISTENT 16:9 STAGE VIEWPORT + QUICK CONTROLS BAR */}
      <div className={`modular-stage-column ${isMobileStageCollapsed ? 'is-mobile-collapsed' : ''}`}>
        {isMobileStageCollapsed ? (
          <div className="modular-mobile-collapsed-stage-bar" data-testid="mobile-stage-collapsed-bar">
            <span className="modular-collapsed-stage-name">
              {liveState.sceneName || 'Escena en vivo'}
            </span>
            <button
              type="button"
              data-testid="mobile-stage-expand-btn"
              className="modular-collapsed-stage-btn"
              onClick={() => setIsMobileStageCollapsed(false)}
            >
              <ChevronDown size={14} />
              <span>Mostrar visor</span>
            </button>
          </div>
        ) : (
          <>
            <LiveStageSection
          liveState={liveState}
          isConnected={isConnected}
          isSimpleMode={isSimpleMode}
          mesaAspectRatio={mesaAspectRatio}
          isTacticalModeActive={isTacticalModeActive}
          setIsTacticalModeActive={setIsTacticalModeActive}
          selectedCharId={selectedCharId}
          setSelectedCharId={(id) => {
            setSelectedCharId(id);
            if (id) setSelectedPropId(null);
          }}
          selectedProp={selectedProp}
          onSelectProp={(id) => {
            if (id) setSelectedCharId(null);
            setSelectedPropId(id);
          }}
          onMoveProp={(id, x, y) =>
            handleUpdateProp(id, { normalizedX: x, normalizedY: y }, 'Mover imagen en mapa')
          }
          onStreamMoveProp={(id, x, y) =>
            handleUpdateProp(id, { normalizedX: x, normalizedY: y }, 'Mover imagen en mapa')
          }
          onTogglePropLock={(id, currentlyLocked) =>
            handleUpdateProp(
              id,
              { isLocked: !currentlyLocked },
              !currentlyLocked ? 'Bloquear imagen en mapa' : 'Desbloquear imagen en mapa'
            )
          }
          onTogglePropVisibility={handleTogglePropVisibility}
          onQuickTransformProp={handleUpdateProp}
          onAddMapImage={handleOpenAddMapImage}
          onDropImageFile={(file, x, y) => {
            void handleDropImageFileOnStage(file, x, y);
          }}
          scenes={campaign?.scenes}
          onSelectScene={onSelectScene}
          onMoveCharacter={handleMoveCharacter}
          onStreamMoveCharacter={handleStreamMoveCharacter}
          onScaleCharacter={handleSetExactScale}
          onStreamScaleCharacter={handleStreamScaleCharacter}
          onToggleCharacterVisibility={handleToggleCharacterVisibility}
          onToggleCharacterLock={
            props.onUpdateCharacter
              ? (id, currentlyLocked) =>
                  props.onUpdateCharacter?.(
                    id,
                    { isLocked: !currentlyLocked },
                    !currentlyLocked ? 'Fijar posición de personaje' : 'Liberar posición de personaje'
                  )
              : undefined
          }
          onToggleMirrorCharacter={handleToggleMirror}
          onToggleSpotlightCharacter={
            props.onUpdateDisplayField
              ? (id) => {
                  const next = liveState.spotlightCharId === id ? null : id;
                  props.onUpdateDisplayField?.(
                    'spotlightCharId',
                    next,
                    next ? 'Destacar personaje (Spotlight)' : 'Quitar destacado (Spotlight)'
                  );
                }
              : undefined
          }
          onTriggerPing={
            props.onUpdateDisplayField
              ? (x, y, color) => {
                  props.onUpdateDisplayField?.(
                    'stagePing',
                    { id: `ping_${Date.now()}`, x, y, color: color || '#fbbf24', timestamp: Date.now() },
                    'Ping en el mapa'
                  );
                }
              : undefined
          }
          onChangeMapFog={
            props.onUpdateDisplayField
              ? (fog, desc) => props.onUpdateDisplayField?.('mapFog', fog, desc)
              : undefined
          }
          onCameraChange={handleCameraChange}
          onStreamCameraChange={handleStreamCameraChange}
          onOpenFullScreen={onOpenFullScreen}
          onApplyBattleRanks={handleApplyBattleRanks}
          onSnapAllToGrid={handleSnapAllToGrid}
          onDistributeHorizontally={handleDistributeHorizontally}
          onFitScaleToGrid={handleFitScaleToGrid}
          onChangeAoeTemplates={
            props.onUpdateDisplayField
              ? (templates, desc) => props.onUpdateDisplayField?.('aoeTemplates', templates, desc)
              : undefined
          }
        />

        <StageQuickControlsBar
          isSimpleMode={isSimpleMode}
          bannerText={liveState.locationBanner?.text || ''}
          bannerVisible={Boolean(liveState.locationBanner?.visible)}
          ambientPlaying={Boolean(liveState.ambientPlaying)}
          hasAmbientAudio={Boolean(liveState.ambientAudioUrl)}
          weather={liveState.weather}
          lighting={liveState.lighting}
          hasMapFog={Boolean(liveState.mapFog?.enabled)}
          hasAoeTemplates={Boolean(liveState.aoeTemplates && liveState.aoeTemplates.length > 0)}
          hasSceneLightsOrEmitters={Boolean(
            (liveState.lights && liveState.lights.length > 0) ||
              (liveState.emitters && liveState.emitters.length > 0)
          )}
          onWeatherChange={handleWeatherChange}
          onLightingChange={handleLightingChange}
          onApplyMapMoodPreset={(nextWeather, nextLighting, label) => {
            handleWeatherChange(nextWeather);
            handleLightingChange(nextLighting);
            if (nextWeather === 'none' && nextLighting === 'normal') {
              props.onUpdateDisplayField?.('lights', [], `Ambiente: ${label}`);
              props.onUpdateDisplayField?.('emitters', [], `Ambiente: ${label}`);
            }
          }}
          onClearAllMapEffects={() => {
            handleWeatherChange('none');
            handleLightingChange('normal');
            if (liveState.lights?.length) {
              props.onUpdateDisplayField?.('lights', [], 'Quitar luces del mapa');
            }
            if (liveState.emitters?.length) {
              props.onUpdateDisplayField?.('emitters', [], 'Quitar emisores del mapa');
            }
            if (liveState.aoeTemplates?.length) {
              props.onUpdateDisplayField?.('aoeTemplates', [], 'Quitar plantillas AoE');
            }
            if (liveState.mapFog?.enabled) {
              props.onUpdateDisplayField?.('mapFog', { enabled: false, revealedAreas: [] }, 'Quitar niebla del mapa');
            }
          }}
          onClearMapFog={
            props.onUpdateDisplayField
              ? () =>
                  props.onUpdateDisplayField?.(
                    'mapFog',
                    { enabled: false, revealedAreas: [] },
                    'Quitar niebla del mapa'
                  )
              : undefined
          }
          onClearAoeTemplates={
            props.onUpdateDisplayField
              ? () => props.onUpdateDisplayField?.('aoeTemplates', [], 'Quitar plantillas AoE')
              : undefined
          }
          onClearLightsAndEmitters={
            props.onUpdateDisplayField
              ? () => {
                  props.onUpdateDisplayField?.('lights', [], 'Quitar luces del mapa');
                  props.onUpdateDisplayField?.('emitters', [], 'Quitar emisores del mapa');
                }
              : undefined
          }
          onSaveAtmosphereToScene={currentScene ? props.onSaveAtmosphereToScene : undefined}
          onToggleBanner={handleToggleBanner}
          onCommitBannerText={(text) => {
            props.onUpdateDisplayField?.(
              'locationBanner',
              {
                ...(liveState.locationBanner || { visible: true }),
                text,
                visible: text.trim().length > 0 ? true : false,
              },
              `Cartel: ${text || 'Sin título'}`
            );
          }}
          onTriggerLightning={handleTriggerLightning}
          onTriggerShake={handleTriggerShake}
          onToggleAmbientAudio={onToggleAmbientAudio}
          onToggleFxDrawer={() => {
            setIsRightDrawerOpen(false);
            setIsLeftDrawerOpen((prev) => !prev);
          }}
          isFxDrawerOpen={isLeftDrawerOpen}
          onToggleResourcesDrawer={() => {
            setIsLeftDrawerOpen(false);
            setIsRightDrawerOpen((prev) => !prev);
          }}
          isResourcesDrawerOpen={isRightDrawerOpen}
          onOpenCommandPalette={() => {
            window.dispatchEvent(new CustomEvent('vp:open-command-palette'));
          }}
        />
            <button
              type="button"
              className="modular-mobile-collapse-stage-pill"
              data-testid="mobile-stage-collapse-btn"
              onClick={() => setIsMobileStageCollapsed(true)}
              title="Plegar visor para ver más espacio en la lista"
            >
              <ChevronUp size={13} />
              <span>Plegar visor</span>
            </button>
          </>
        )}
      </div>

      {/* 2. BODY: FLUID TRANSITION BETWEEN MODULAR CARDS, CHARACTER INSPECTOR & MAP IMAGE INSPECTOR */}
      {selectedChar ? (
        <ContextualCharacterInspector
          character={selectedChar}
          campaignCharacters={campaign?.characters}
          onClose={() => setSelectedCharId(null)}
          onToggleVisibility={handleToggleCharacterVisibility}
          onToggleLock={
            props.onUpdateCharacter
              ? (id, currentlyLocked) =>
                  props.onUpdateCharacter?.(
                    id,
                    { isLocked: !currentlyLocked },
                    !currentlyLocked ? 'Fijar posición de personaje' : 'Liberar posición de personaje'
                  )
              : undefined
          }
          onScaleChange={handleScaleChange}
          onSetExactScale={handleSetExactScale}
          onUpdateDisplayStyle={(id, style) =>
            props.onUpdateCharacter?.(
              id,
              { displayStyle: style },
              `Formato de figura: ${style === 'auto' ? 'Automático' : style === 'standee' ? 'Standee' : 'Token'}`
            )
          }
          onUpdateStatusBadge={
            props.onUpdateCharacter
              ? (id, badge) =>
                  props.onUpdateCharacter?.(
                    id,
                    { statusBadge: badge },
                    badge ? `Estado: ${badge}` : 'Quitar estado de personaje'
                  )
              : undefined
          }
          onToggleSilhouette={
            props.onUpdateCharacter
              ? (id, currentlySilhouette) =>
                  props.onUpdateCharacter?.(
                    id,
                    {
                      revelation: {
                        ...(selectedChar.revelation || { isAppearanceRevealed: true, isIdentityRevealed: true }),
                        isAppearanceRevealed: currentlySilhouette,
                        isIdentityRevealed: currentlySilhouette,
                        publicAlias: selectedChar.revelation?.publicAlias || 'Desconocido',
                      },
                    },
                    currentlySilhouette ? 'Revelar personaje en mesa' : 'Mostrar como silueta misteriosa'
                  )
              : undefined
          }
          onDuplicateCharacter={props.onUpdateDisplayField ? handleDuplicateCharacter : undefined}
          onEditCharacterSheet={handleOpenEditCharacterSheet}
          onLayerChange={handleLayerChange}
          onToggleMirror={handleToggleMirror}
          onOpenQuickDialogue={
            onOpenQuickDialogue ? () => onOpenQuickDialogue(selectedChar.id) : undefined
          }
          onDismissCharacter={
            onDismissCharacter
              ? () => {
                  onDismissCharacter(selectedChar.id);
                  setSelectedCharId(null);
                }
              : undefined
          }
        />
      ) : selectedProp ? (
        <ContextualPropInspector
          prop={selectedProp}
          onClose={() => setSelectedPropId(null)}
          onUpdateProp={handleUpdateProp}
          onRemoveProp={handleRemoveProp}
          onDuplicateProp={handleDuplicateProp}
          onPromoteToBackground={handlePromotePropToBackground}
        />
      ) : (
        <ModularCardsView
          isSimpleMode={isSimpleMode}
          currentScene={currentScene}
          scenes={campaign?.scenes}
          sceneName={liveState.sceneName}
          backgroundUrl={liveState.backgroundUrl}
          activeVariantId={liveState.activeVariantId}
          onSelectScene={onSelectScene}
          onSelectSceneVariant={onSelectSceneVariant}
          onOpenScenePicker={onOpenScenePicker}
          onCreateNewScene={onCreateNewScene}
          onEditScene={onEditScene}
          onTriggerTransition={onTriggerTransition}
          onUploadBackground={handleOpenUploadBackground}
          onQuickUploadBackgroundFile={handleQuickUploadBackgroundFile}
          isUploadingGalleryBg={isUploadingGalleryBg}
          fitMode={liveState.fitMode || 'cover'}
          onToggleFitMode={
            props.onUpdateDisplayField
              ? () => {
                  const nextFit = liveState.fitMode === 'contain' ? 'cover' : 'contain';
                  props.onUpdateDisplayField?.(
                    'fitMode',
                    nextFit,
                    nextFit === 'contain' ? 'Ajuste de mapa: Mapa entero' : 'Ajuste de mapa: Llenar pantalla'
                  );
                }
              : undefined
          }
          propsOnMap={liveState.props || []}
          selectedPropId={selectedPropId}
          onAddMapImage={handleOpenAddMapImage}
          onSelectProp={(id) => {
            setSelectedCharId(null);
            setSelectedPropId(id);
          }}
          onTogglePropVisibility={handleTogglePropVisibility}
          onRemoveProp={handleRemoveProp}
          onSavePropsToScene={onSavePropsToScene}
          onSaveFullSceneState={onSaveFullSceneState}
          onRevealNextSceneCue={onRevealNextSceneCue}
          onUndoLastSceneReveal={onUndoLastSceneReveal}
          lastSceneRevealLabel={lastSceneRevealLabel}
          presentationStep={presentationStep}
          onResetSceneVisibility={onResetSceneVisibility}
          previousScene={props.previousScene}
          onReturnToPreviousScene={props.onReturnToPreviousScene}
          sceneTransitionStyle={liveState.sceneTransitionStyle || 'fade'}
          onChangeTransitionStyle={
            props.onUpdateDisplayField
              ? (style) =>
                  props.onUpdateDisplayField?.(
                    'sceneTransitionStyle',
                    style,
                    `Transición de mapa: ${style === 'cut' ? 'Corte' : style === 'dip_black' ? 'Negro' : 'Suave'}`
                  )
              : undefined
          }
          characters={liveState.characters}
          campaignCharacters={campaign?.characters}
          selectedCharId={selectedCharId}
          spotlightCharId={liveState.spotlightCharId || null}
          onSelectCharacter={(id) => setSelectedCharId(id)}
          onToggleCharacterVisibility={handleToggleCharacterVisibility}
          onToggleSpotlightCharacter={
            props.onUpdateDisplayField
              ? (id) => {
                  const next = liveState.spotlightCharId === id ? null : id;
                  props.onUpdateDisplayField?.(
                    'spotlightCharId',
                    next,
                    next ? 'Destacar personaje (Spotlight)' : 'Quitar destacado (Spotlight)'
                  );
                }
              : undefined
          }
          onToggleAllCharactersVisibility={
            props.onUpdateDisplayField
              ? (hideAll) => {
                  const updated = liveState.characters.map((c) => ({ ...c, isHidden: hideAll }));
                  props.onUpdateDisplayField?.(
                    'characters',
                    updated,
                    hideAll ? 'Solo mapa: personajes ocultos' : 'Personajes visibles en mesa'
                  );
                }
              : undefined
          }
          onQuickSummonCharacter={handleInvokeCharacterFromDrawer}
          onOpenCharacterLibrary={onOpenCharacterLibrary}
          onCreateCharacter={handleOpenCreateCharacter}
          combatState={liveState.combatState}
          onNextCombatTurn={onNextCombatTurn}
          onPrevCombatTurn={onPrevCombatTurn}
          onUpdateCombatantHp={onUpdateCombatantHp}
          onToggleCombatantCondition={onToggleCombatantCondition}
          onStartCombat={onStartCombat}
          onEndCombat={onEndCombat}
          onFocusCombatant={onFocusCombatant}
          onOpenCombatTab={onOpenCombatTab}
          combatTimerRemaining={combatTimerRemaining}
          isTimerRunning={isTimerRunning}
          onToggleTimer={onToggleTimer}
          weather={liveState.weather}
          weatherIntensity={liveState.weatherIntensity}
          lighting={liveState.lighting}
          onWeatherChange={handleWeatherChange}
          onWeatherIntensityChange={handleWeatherIntensityChange}
          onLightingChange={handleLightingChange}
          onOpenAtmospherePresets={onOpenAtmospherePresets}
          audioTrackTitle={currentScene?.ambientAudioName || 'Pista ambiental'}
          isAudioPlaying={liveState.ambientPlaying}
          audioVolume={liveState.ambientVolume}
          onToggleAudioPlay={onToggleAmbientAudio || (() => {})}
          onAudioVolumeChange={handleAudioVolumeChange}
          onOpenSoundtrack={onOpenSoundtrack}
          ambientLayer={liveState.ambientLayer}
          onChangeAmbientLayer={
            props.onUpdateDisplayField
              ? (next) =>
                  props.onUpdateDisplayField?.(
                    'ambientLayer',
                    next,
                    next.playing ? `Capa ambiental: ${next.preset}` : 'Capa ambiental desactivada'
                  )
              : undefined
          }
          onUndo={onUndo}
          canUndo={canUndo}
          onSavePreset={onSavePreset}
        />
      )}

      {/* 3. Modal para Crear o Editar Ficha de Personaje / Token y Fondo */}
      <LiveModalsSection
        isCreatingCharacter={isCreatingCharacter}
        charToEditInModal={charToEditInModal}
        onSaveCharacter={handleSaveCharacterFromModal}
        onCloseCharacterModal={() => {
          setIsCreatingCharacter(false);
          setCharToEditInModal(null);
        }}
        isBgPickerOpen={isBgPickerOpen}
        currentBackgroundUrl={liveState.backgroundUrl}
        onSelectBackground={handleBackgroundSelected}
        onCloseBgPicker={() => setIsBgPickerOpen(false)}
        isPropPickerOpen={isPropPickerOpen}
        onSelectPropAsset={handlePropAssetSelected}
        onClosePropPicker={() => setIsPropPickerOpen(false)}
      />

      {/* 4. Solapas táctiles y cajones laterales de FX y Recursos (ocultos en Modo Simple) */}
      {!isSimpleMode && (
        <LiveDrawersSection
          liveState={liveState}
          campaign={campaign}
          isLeftDrawerOpen={isLeftDrawerOpen}
          setIsLeftDrawerOpen={setIsLeftDrawerOpen}
          isRightDrawerOpen={isRightDrawerOpen}
          setIsRightDrawerOpen={setIsRightDrawerOpen}
          onTriggerLightning={handleTriggerLightning}
          onTriggerShake={handleTriggerShake}
          onToggleBlackout={handleToggleBlackout}
          onToggleBanner={handleToggleBanner}
          onTriggerSfx={onTriggerSfx}
          favorites={favorites}
          onExecuteFavorite={onExecuteFavorite}
          onSelectScene={onSelectScene}
          onInvokeCharacter={handleInvokeCharacterFromDrawer}
          onUseResourceAsset={handleUseResourceAssetFromDrawer}
          onOpenNotes={onOpenNotes}
          onOpenRevelationJournal={onOpenRevelationJournal}
          onOpenManageFavorites={onOpenManageFavorites}
        />
      )}
    </div>
  );
};
