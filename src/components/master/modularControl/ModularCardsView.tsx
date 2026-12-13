import React, { useState } from 'react';
import { Undo, Bookmark, ShieldCheck, Map as MapIcon, Users, CloudSun, Music, Swords, LayoutGrid } from 'lucide-react';
import { triggerHaptic } from '../../../utils/haptics';
import type {
  Scene,
  SceneProp,
  SceneVariant,
  Character,
  CharacterOnScreen,
  WeatherType,
  LightingFilter,
  CombatState,
  AmbientLayerState,
} from '../../../types';
import { ModularSceneCard } from './ModularSceneCard';
import { ModularCharactersCard } from './ModularCharactersCard';
import { ModularCombatCard } from './ModularCombatCard';
import { ModularAtmosphereCard } from './ModularAtmosphereCard';
import { ModularAudioCard } from './ModularAudioCard';

export interface ModularCardsViewProps {
  isSimpleMode?: boolean;
  currentScene?: Scene | null;
  scenes?: Scene[];
  sceneName: string;
  backgroundUrl: string;
  activeVariantId?: string;
  onSelectScene?: (scene: Scene) => void;
  onSelectSceneVariant?: (variant: SceneVariant) => void;
  onOpenScenePicker?: () => void;
  onCreateNewScene?: () => void;
  onEditScene?: (scene: Scene) => void;
  onTriggerTransition?: () => void;
  onUploadBackground?: () => void;
  onQuickUploadBackgroundFile?: (file: File) => void;
  isUploadingGalleryBg?: boolean;
  fitMode?: 'cover' | 'contain';
  onToggleFitMode?: () => void;
  propsOnMap?: SceneProp[];
  selectedPropId?: string | null;
  onAddMapImage?: () => void;
  onSelectProp?: (id: string) => void;
  onTogglePropVisibility?: (id: string) => void;
  onRemoveProp?: (id: string) => void;
  onSavePropsToScene?: () => void;
  onSaveFullSceneState?: () => void;
  onRestorePreparedScene?: () => void;
  onRevealNextSceneCue?: () => void;
  onUndoLastSceneReveal?: () => void;
  lastSceneRevealLabel?: string;
  presentationStep?: { label: string; index: number; total: number; elements?: string[] };
  onResetSceneVisibility?: () => void;
  previousScene?: Scene | null;
  onReturnToPreviousScene?: () => void;
  sceneTransitionStyle?: 'fade' | 'cut' | 'dip_black';
  onChangeTransitionStyle?: (style: 'fade' | 'cut' | 'dip_black') => void;

  characters: CharacterOnScreen[];
  campaignCharacters?: Character[];
  selectedCharId: string | null;
  spotlightCharId?: string | null;
  onSelectCharacter: (id: string) => void;
  onToggleCharacterVisibility: (id: string, currentlyHidden: boolean) => void;
  onToggleSpotlightCharacter?: (id: string) => void;
  onToggleAllCharactersVisibility?: (hideAll: boolean) => void;
  onQuickSummonCharacter?: (char: Character) => void;
  onOpenCharacterLibrary?: () => void;
  onCreateCharacter?: () => void;

  combatState?: CombatState;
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

  weather: WeatherType;
  weatherIntensity: number;
  lighting: LightingFilter;
  onWeatherChange: (weather: WeatherType) => void;
  onWeatherIntensityChange: (intensity: number) => void;
  onLightingChange: (filter: LightingFilter) => void;
  onOpenAtmospherePresets?: () => void;

  audioTrackTitle?: string;
  isAudioPlaying: boolean;
  audioVolume: number;
  onToggleAudioPlay: () => void;
  onAudioVolumeChange: (volume: number) => void;
  onNextTrack?: () => void;
  onPrevTrack?: () => void;
  onOpenSoundtrack?: () => void;
  ambientLayer?: AmbientLayerState;
  onChangeAmbientLayer?: (next: AmbientLayerState) => void;

  onUndo?: () => void;
  canUndo?: boolean;
  onSavePreset?: () => void;
}

export const ModularCardsView: React.FC<ModularCardsViewProps> = ({
  isSimpleMode = false,
  currentScene,
  scenes,
  sceneName,
  backgroundUrl,
  activeVariantId,
  onSelectScene,
  onSelectSceneVariant,
  onOpenScenePicker,
  onCreateNewScene,
  onEditScene,
  onTriggerTransition,
  onUploadBackground,
  onQuickUploadBackgroundFile,
  isUploadingGalleryBg = false,
  fitMode,
  onToggleFitMode,
  propsOnMap,
  selectedPropId,
  onAddMapImage,
  onSelectProp,
  onTogglePropVisibility,
  onRemoveProp,
  onSavePropsToScene,
  onSaveFullSceneState,
  onRestorePreparedScene,
  onRevealNextSceneCue,
  onUndoLastSceneReveal,
  lastSceneRevealLabel,
  presentationStep,
  onResetSceneVisibility,
  previousScene,
  onReturnToPreviousScene,
  sceneTransitionStyle,
  onChangeTransitionStyle,
  characters,
  campaignCharacters,
  selectedCharId,
  spotlightCharId,
  onSelectCharacter,
  onToggleCharacterVisibility,
  onToggleSpotlightCharacter,
  onToggleAllCharactersVisibility,
  onQuickSummonCharacter,
  onOpenCharacterLibrary,
  onCreateCharacter,
  combatState,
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
  weather,
  weatherIntensity,
  lighting,
  onWeatherChange,
  onWeatherIntensityChange,
  onLightingChange,
  onOpenAtmospherePresets,
  audioTrackTitle,
  isAudioPlaying,
  audioVolume,
  onToggleAudioPlay,
  onAudioVolumeChange,
  onNextTrack,
  onPrevTrack,
  onOpenSoundtrack,
  ambientLayer,
  onChangeAmbientLayer,
  onUndo,
  canUndo = false,
  onSavePreset,
}) => {
  type SectionFilter = 'all' | 'scene' | 'characters' | 'atmosphere' | 'audio' | 'combat';
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
  const [mobileSimpleTab, setMobileSimpleTab] = useState<'maps' | 'characters'>('maps');

  const showSection = (section: Exclude<SectionFilter, 'all'>) =>
    sectionFilter === 'all' || sectionFilter === section;

  const isCombatActive = Boolean(combatState?.isActive);

  return (
    <div className="modular-control-scroll-area">
      {/* Sticky quick section filter pills for zero-scroll jumps (Full Mode only) */}
      {!isSimpleMode && (
        <nav
          className="modular-section-filter-bar"
          aria-label="Filtrar secciones de control"
          data-testid="modular-section-filter-bar"
        >
          <button
            type="button"
            className={`modular-filter-pill ${sectionFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSectionFilter('all')}
          >
            <LayoutGrid size={12} />
            <span>Todo</span>
          </button>
          <button
            type="button"
            className={`modular-filter-pill ${sectionFilter === 'scene' ? 'active' : ''}`}
            onClick={() => setSectionFilter((cur) => (cur === 'scene' ? 'all' : 'scene'))}
          >
            <MapIcon size={12} />
            <span>Mapa</span>
          </button>
          <button
            type="button"
            className={`modular-filter-pill ${sectionFilter === 'characters' ? 'active' : ''}`}
            onClick={() => setSectionFilter((cur) => (cur === 'characters' ? 'all' : 'characters'))}
          >
            <Users size={12} />
            <span>PJ ({characters.length})</span>
          </button>
          <button
            type="button"
            className={`modular-filter-pill ${sectionFilter === 'atmosphere' ? 'active' : ''}`}
            onClick={() => setSectionFilter((cur) => (cur === 'atmosphere' ? 'all' : 'atmosphere'))}
          >
            <CloudSun size={12} />
            <span>Ambiente</span>
          </button>
          <button
            type="button"
            className={`modular-filter-pill ${sectionFilter === 'audio' ? 'active' : ''}`}
            onClick={() => setSectionFilter((cur) => (cur === 'audio' ? 'all' : 'audio'))}
          >
            <Music size={12} />
            <span>Audio</span>
          </button>
          {combatState && (
            <button
              type="button"
              className={`modular-filter-pill ${sectionFilter === 'combat' ? 'active' : ''} ${isCombatActive ? 'is-live-combat' : ''}`}
              onClick={() => setSectionFilter((cur) => (cur === 'combat' ? 'all' : 'combat'))}
            >
              <Swords size={12} />
              <span>Combate</span>
            </button>
          )}
        </nav>
      )}

      {/* Mobile 1-Thumb Switcher for Simple Mode (hidden on desktop >= 768px via CSS) */}
      {isSimpleMode && (
        <div
          className="modular-mobile-simple-tabs"
          data-testid="mobile-simple-thumb-tabs"
          role="tablist"
          aria-label="Cambiar entre Mapas y Personajes"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileSimpleTab === 'maps'}
            data-testid="mobile-simple-tab-maps"
            className={`modular-mobile-simple-tab ${mobileSimpleTab === 'maps' ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setMobileSimpleTab('maps');
            }}
          >
            <MapIcon size={15} />
            <span>Mapas</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileSimpleTab === 'characters'}
            data-testid="mobile-simple-tab-chars"
            className={`modular-mobile-simple-tab ${mobileSimpleTab === 'characters' ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setMobileSimpleTab('characters');
            }}
          >
            <Users size={15} />
            <span>Personajes ({characters.length})</span>
          </button>
        </div>
      )}

      {/* 1. Escena actual */}
      {(isSimpleMode || showSection('scene')) && (
        <div
          className={
            isSimpleMode
              ? `modular-simple-pane ${mobileSimpleTab === 'maps' ? 'is-mobile-active' : 'is-mobile-inactive'}`
              : undefined
          }
        >
          <ModularSceneCard
            currentScene={currentScene}
            scenes={scenes}
            sceneName={sceneName}
            backgroundUrl={backgroundUrl}
            activeVariantId={activeVariantId}
            onSelectScene={onSelectScene}
            onSelectSceneVariant={onSelectSceneVariant}
            onOpenScenePicker={onOpenScenePicker}
            onCreateNewScene={onCreateNewScene}
            onEditScene={onEditScene}
            onTriggerTransition={isSimpleMode ? undefined : onTriggerTransition}
            onUploadBackground={onUploadBackground}
            onQuickUploadBackgroundFile={onQuickUploadBackgroundFile}
            isUploadingGalleryBg={isUploadingGalleryBg}
            fitMode={fitMode}
            onToggleFitMode={onToggleFitMode}
            propsOnMap={propsOnMap}
            selectedPropId={selectedPropId}
            onAddMapImage={onAddMapImage}
            onSelectProp={onSelectProp}
            onTogglePropVisibility={onTogglePropVisibility}
            onRemoveProp={onRemoveProp}
            onSavePropsToScene={onSavePropsToScene}
            onSaveFullSceneState={onSaveFullSceneState}
            onRestorePreparedScene={onRestorePreparedScene}
            onRevealNextSceneCue={onRevealNextSceneCue}
            onUndoLastSceneReveal={onUndoLastSceneReveal}
            lastSceneRevealLabel={lastSceneRevealLabel}
            presentationStep={presentationStep}
            onResetSceneVisibility={onResetSceneVisibility}
            hasHiddenCharacters={characters.some((character) => character.isHidden === true && character.presence !== 'in_reserve')}
            previousScene={previousScene}
            onReturnToPreviousScene={onReturnToPreviousScene}
            sceneTransitionStyle={sceneTransitionStyle}
            onChangeTransitionStyle={onChangeTransitionStyle}
          />
        </div>
      )}

      {/* 2. Personajes en mesa */}
      {(isSimpleMode || showSection('characters')) && (
        <div
          className={
            isSimpleMode
              ? `modular-simple-pane ${mobileSimpleTab === 'characters' ? 'is-mobile-active' : 'is-mobile-inactive'}`
              : undefined
          }
        >
          <ModularCharactersCard
            characters={characters}
            campaignCharacters={campaignCharacters}
            selectedCharId={selectedCharId}
            spotlightCharId={spotlightCharId}
            onSelectCharacter={onSelectCharacter}
            onToggleCharacterVisibility={onToggleCharacterVisibility}
            onToggleSpotlightCharacter={onToggleSpotlightCharacter}
            onToggleAllCharactersVisibility={onToggleAllCharactersVisibility}
            onRevealNextSceneCue={onRevealNextSceneCue}
            onQuickSummonCharacter={onQuickSummonCharacter}
            onOpenCharacterLibrary={onOpenCharacterLibrary}
            onCreateCharacter={onCreateCharacter}
          />
        </div>
      )}

      {/* 3. Combate táctico (Full Mode only) */}
      {!isSimpleMode && combatState && showSection('combat') && (
        <ModularCombatCard
          combatState={combatState}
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
        />
      )}

      {/* 4. Ambiente (Full Mode only) */}
      {!isSimpleMode && showSection('atmosphere') && (
        <ModularAtmosphereCard
          weather={weather}
          weatherIntensity={weatherIntensity}
          lighting={lighting}
          onWeatherChange={onWeatherChange}
          onWeatherIntensityChange={onWeatherIntensityChange}
          onLightingChange={onLightingChange}
          onOpenAtmospherePresets={onOpenAtmospherePresets}
        />
      )}

      {/* 5. Audio (Full Mode only) */}
      {!isSimpleMode && showSection('audio') && (
        <ModularAudioCard
          trackTitle={audioTrackTitle}
          isPlaying={isAudioPlaying}
          volume={audioVolume}
          onTogglePlay={onToggleAudioPlay}
          onVolumeChange={onAudioVolumeChange}
          onNextTrack={onNextTrack}
          onPrevTrack={onPrevTrack}
          onOpenSoundtrack={onOpenSoundtrack}
          ambientLayer={ambientLayer}
          onChangeAmbientLayer={onChangeAmbientLayer}
        />
      )}

      {/* 5. Footer Actions: Deshacer & Guardar Preset (Full Mode only) */}
      {!isSimpleMode && (
        <>
          <div className="modular-footer-actions">
            {onUndo && (
              <button
                type="button"
                className="modular-footer-btn undo"
                onClick={onUndo}
                disabled={!canUndo}
                title="Deshacer el último cambio"
              >
                <Undo size={16} />
                <span>Deshacer</span>
              </button>
            )}

            {onSavePreset && (
              <button
                type="button"
                className="modular-footer-btn save-preset"
                onClick={onSavePreset}
                title="Guardar estado como preset de escena"
              >
                <Bookmark size={16} />
                <span>Guardar preset</span>
              </button>
            )}
          </div>

          {/* 6. Live Status legend */}
          <div className="modular-status-badge">
            <ShieldCheck size={14} style={{ color: '#34d399' }} />
            <span>Todos los cambios se aplican <strong>al instante</strong>. No se publica nada.</span>
          </div>
        </>
      )}
    </div>
  );
};
