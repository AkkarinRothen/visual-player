import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { StageViewport } from '../../display/StageViewport';
import { LiveStageSection } from './live/LiveStageSection';
import { StageQuickControlsBar } from './live/StageQuickControlsBar';
import { SummonCharacterModal } from '../modals/SummonCharacterModal';
import { SceneEditModal } from '../modals/SceneEditModal';
import { CharacterEditModal } from '../modals/CharacterEditModal';
import { ModularAtmosphereCard } from './ModularAtmosphereCard';
import { ModularSceneCard } from './ModularSceneCard';
import { ContextualCharacterInspector } from './ContextualCharacterInspector';
import { ContextualPropInspector } from './ContextualPropInspector';
import { MasterHeader, type MasterHeaderProps } from '../controller/MasterHeader';
import type { CharacterOnScreen, DisplayState } from '../../../types';

afterEach(() => {
  cleanup();
});

const char1: CharacterOnScreen = {
  id: 'c1',
  name: 'Elena',
  avatarUrl: 'data:image/svg+xml,<svg/>',
  position: 'left',
  normalizedX: 30,
  normalizedY: 20,
  scale: 1,
  zIndex: 5,
};

const char2: CharacterOnScreen = {
  id: 'c2',
  name: 'Garrick',
  avatarUrl: 'data:image/svg+xml,<svg/>',
  position: 'right',
  normalizedX: 70,
  normalizedY: 20,
  scale: 1,
  zIndex: 6,
};

const baseState: DisplayState = {
  sceneName: 'Mazmorra',
  backgroundUrl: 'data:image/svg+xml,<svg/>',
  characters: [char1, char2],
  weather: 'none',
  weatherIntensity: 0.5,
  lighting: 'normal',
  locationBanner: { text: 'Mazmorra', visible: false },
  isBlackout: false,
  shakeTrigger: 0,
  lightningTrigger: 0,
  ambientAudioUrl: '',
  ambientPlaying: false,
  ambientVolume: 0.5,
  lastSfx: null,
  combatState: { isActive: false, round: 1, currentTurnIndex: 0, combatants: [] },
};

describe('Next-Wave Tabletop Features (Ping, Map Fog of War, Spotlight, Force Resync)', () => {
  it('StageViewport renders live ping, differentiated DM vs Player Fog of War, and character spotlight', () => {
    const fogState: DisplayState = {
      ...baseState,
      stagePing: { id: 'p1', x: 40, y: 60, color: '#fbbf24', timestamp: Date.now() },
      mapFog: {
        enabled: true,
        revealedAreas: [{ id: 'a1', x: 50, y: 50, radius: 12 }],
      },
      spotlightCharId: 'c1',
    };

    const { container, rerender } = render(<StageViewport state={fogState} isDmPreview={false} />);

    // Live Ping beacon visible
    expect(screen.getByTestId('stage-ping-indicator')).toBeTruthy();

    // Player fog mode is opaque (0.98) with 1 revealed cutout
    const playerFog = screen.getByTestId('stage-map-fog-layer');
    expect(playerFog.getAttribute('data-fog-mode')).toBe('player');
    expect(playerFog.querySelectorAll('circle').length).toBe(1);

    // Spotlighted character highlighted, other dimmed
    const elenaCard = container.querySelector('[data-character-id="c1"] .character-card');
    const garrickCard = container.querySelector('[data-character-id="c2"] .character-card');
    expect(elenaCard?.getAttribute('data-spotlighted')).toBe('true');
    expect(elenaCard?.classList.contains('is-spotlighted')).toBe(true);
    expect(garrickCard?.classList.contains('is-dimmed')).toBe(true);

    // DM preview mode renders translucent fog
    rerender(<StageViewport state={fogState} isDmPreview={true} />);
    expect(screen.getByTestId('stage-map-fog-layer').getAttribute('data-fog-mode')).toBe('dm');
  });

  it('LiveStageSection opens the map tools and folds them after picking one', () => {
    render(
      <LiveStageSection
        liveState={baseState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        onMoveCharacter={vi.fn()}
        onTriggerPing={vi.fn()}
        onChangeMapFog={vi.fn()}
      />
    );
    const toggle = screen.getByTestId('stage-tools-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(screen.getByTestId('stage-ping-mode-btn'));
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    // Phones keep the tool in use visible through this attribute
    expect(screen.getByTestId('stage-ping-mode-btn').getAttribute('aria-pressed')).toBe('true');
  });

  it('LiveStageSection triggers Ping, reveals Map Fog of War, and toggles Character Spotlight', () => {
    const onTriggerPing = vi.fn();
    const onChangeMapFog = vi.fn();
    const onToggleSpotlightCharacter = vi.fn();

    render(
      <LiveStageSection
        liveState={baseState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId="c1"
        setSelectedCharId={vi.fn()}
        onMoveCharacter={vi.fn()}
        onTriggerPing={onTriggerPing}
        onChangeMapFog={onChangeMapFog}
        onToggleSpotlightCharacter={onToggleSpotlightCharacter}
      />
    );

    // 1. Spotlight toggle on selected character toolbar
    fireEvent.click(screen.getByTestId('stage-char-spotlight-btn'));
    expect(onToggleSpotlightCharacter).toHaveBeenCalledWith('c1');

    // 2. Ping mode activation & tap
    fireEvent.click(screen.getByTestId('stage-ping-mode-btn'));
    const pingLayer = screen.getByTestId('stage-ping-capture-layer');
    const stageSection = pingLayer.parentElement!;
    vi.spyOn(stageSection, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    fireEvent.pointerUp(pingLayer, { clientX: 600, clientY: 200 });
    expect(onTriggerPing).toHaveBeenCalledWith(60, 60, '#fbbf24');

    // 3. Map Fog of War activation, brush reveal, and disable
    fireEvent.click(screen.getByTestId('stage-fog-mode-btn'));
    expect(onChangeMapFog).toHaveBeenCalledWith(
      { enabled: true, revealedAreas: [] },
      expect.any(String)
    );
    const fogLayer = screen.getByTestId('stage-fog-brush-layer');
    fireEvent.pointerDown(fogLayer, { clientX: 500, clientY: 250 });
    expect(onChangeMapFog).toHaveBeenLastCalledWith(
      expect.objectContaining({
        enabled: true,
        revealedAreas: expect.arrayContaining([
          expect.objectContaining({ x: 50, y: 50, radius: 12 }),
        ]),
      }),
      expect.any(String)
    );

    fireEvent.click(screen.getByTestId('stage-fog-disable-btn'));
    expect(onChangeMapFog).toHaveBeenLastCalledWith(
      { enabled: false, revealedAreas: [] },
      expect.any(String)
    );
  });

  it('MasterHeader exposes 1-tap Force Resync button when connected', () => {
    const onForceResync = vi.fn();
    const headerProps: MasterHeaderProps = {
      campaign: null,
      roomCode: 'VP-TEST',
      connectionStatus: 'connected',
      latencyMs: 18,
      onForceResync,
      pastEvents: [],
      futureEvents: [],
      undo: vi.fn(),
      redo: vi.fn(),
      connectToRoom: vi.fn(),
      versionCompatibility: null,
      runningMacro: null,
      cancelMacro: vi.fn(),
      restoreSnapshot: vi.fn(),
      operationMode: 'live',
      pendingChangesCount: 0,
      onToggleOperationMode: vi.fn(),
      previewTab: 'live',
      setPreviewTab: vi.fn(),
      liveState: baseState,
      stagedState: baseState,
      activeDisplay: baseState,
      currentScene: null,
      mesaTelemetry: null,
      pendingCommandsCount: 0,
      publishAllStaged: vi.fn(),
      discardStaged: vi.fn(),
      toggleBlackout: vi.fn(),
      triggerLightning: vi.fn(),
      triggerScreenShake: vi.fn(),
      activeTab: 'live',
      setActiveTab: vi.fn(),
      sessionViewMode: 'session',
      onOpenCampaignPicker: vi.fn(),
      onOpenQuickMoments: vi.fn(),
      onOpenHistory: vi.fn(),
      onOpenCheckpoints: vi.fn(),
      onOpenDiagnostics: vi.fn(),
      onOpenFullScreenPreview: vi.fn(),
      onOpenSelectivePublish: vi.fn(),
      onSaveCameraPreset: vi.fn(async () => {}),
      onSaveWaypoint: vi.fn(async () => {}),
      onSaveOcclusionRegion: vi.fn(async () => {}),
      onDeleteWaypoint: vi.fn(async () => {}),
      onDeleteOcclusionRegion: vi.fn(async () => {}),
      onUpdateCharacter: vi.fn(async () => {}),
      onUpdateProp: vi.fn(async () => {}),
      onReorderLayers: vi.fn(),
      onUpdateCampaignCharacter: vi.fn(async () => {}),
      onUpdateMultipleCharacterPositions: vi.fn(async () => {}),
      onFocusCamera: vi.fn(async () => {}),
      onOpenCharacterLibrary: vi.fn(),
      onRemoveCharacters: vi.fn(),
    };

    render(
      <Tooltip.Provider>
        <MasterHeader {...headerProps} />
      </Tooltip.Provider>
    );

    fireEvent.click(screen.getByTestId('header-force-resync-btn'));
    expect(onForceResync).toHaveBeenCalledTimes(1);
  });

  it('supports Fog of War Tapar (cover) mode and Ping Laser color selector', () => {
    const onChangeMapFog = vi.fn();
    const onTriggerPing = vi.fn();

    render(
      <LiveStageSection
        liveState={{
          ...baseState,
          mapFog: {
            enabled: true,
            revealedAreas: [{ id: 'fog_1', x: 50, y: 50, radius: 12 }],
          },
        }}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        onMoveCharacter={vi.fn()}
        onChangeMapFog={onChangeMapFog}
        onTriggerPing={onTriggerPing}
      />
    );

    // Activate Fog mode, switch to Tapar (cover), and click at (50, 50) to erase fog_1
    fireEvent.click(screen.getByTestId('stage-fog-mode-btn'));
    fireEvent.click(screen.getByTestId('stage-fog-action-cover'));
    const fogLayer = screen.getByTestId('stage-fog-brush-layer');
    vi.spyOn(fogLayer.parentElement as HTMLElement, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 400,
      height: 200,
      right: 400,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    fireEvent.pointerDown(fogLayer, { clientX: 200, clientY: 100 });
    expect(onChangeMapFog).toHaveBeenLastCalledWith(
      { enabled: true, revealedAreas: [] },
      'Tapar zona de niebla'
    );

    // Switch to Ping mode, select Rojo (#ef4444), and ping
    fireEvent.click(screen.getByTestId('stage-ping-mode-btn'));
    fireEvent.click(screen.getByTestId('stage-ping-color-rojo'));
    const pingLayer = screen.getByTestId('stage-ping-capture-layer');
    fireEvent.pointerUp(pingLayer, { clientX: 200, clientY: 100 });
    expect(onTriggerPing).toHaveBeenCalledWith(50, 50, '#ef4444');
  });

  it('exposes Lock, Quick Status, Silhouette and Duplicate in ContextualCharacterInspector and Reset in ContextualPropInspector', () => {
    const onToggleLock = vi.fn();
    const onUpdateStatusBadge = vi.fn();
    const onToggleSilhouette = vi.fn();
    const onDuplicateCharacter = vi.fn();

    const { unmount } = render(
      <ContextualCharacterInspector
        character={baseState.characters[0]}
        onClose={vi.fn()}
        onToggleVisibility={vi.fn()}
        onToggleLock={onToggleLock}
        onScaleChange={vi.fn()}
        onLayerChange={vi.fn()}
        onToggleMirror={vi.fn()}
        onUpdateStatusBadge={onUpdateStatusBadge}
        onToggleSilhouette={onToggleSilhouette}
        onDuplicateCharacter={onDuplicateCharacter}
      />
    );

    fireEvent.click(screen.getByTestId('character-lock-toggle-btn'));
    expect(onToggleLock).toHaveBeenCalledWith('c1', false);

    fireEvent.click(screen.getByTestId('character-status-btn-herido'));
    expect(onUpdateStatusBadge).toHaveBeenCalledWith('c1', 'Herido');

    fireEvent.click(screen.getByTestId('character-silhouette-toggle'));
    expect(onToggleSilhouette).toHaveBeenCalledWith('c1', false);

    fireEvent.click(screen.getByTestId('character-duplicate-btn'));
    expect(onDuplicateCharacter).toHaveBeenCalledWith(baseState.characters[0]);

    unmount();

    const onUpdateProp = vi.fn();
    render(
      <ContextualPropInspector
        prop={{
          id: 'p1',
          name: 'Cofre',
          assetUrl: '/chest.png',
          normalizedX: 50,
          normalizedY: 50,
          scale: 1.8,
          rotation: 45,
          opacity: 0.6,
          isFlipped: true,
          zIndex: 15,
          visible: true,
        }}
        onClose={vi.fn()}
        onUpdateProp={onUpdateProp}
        onRemoveProp={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTestId('prop-reset-transform-btn'));
    expect(onUpdateProp).toHaveBeenCalledWith(
      'p1',
      { scale: 1.0, rotation: 0, opacity: 1.0, isFlipped: false },
      expect.stringContaining('Restablecer')
    );
  });

  it('LiveStageSection selected character toolbar supports 1-tap Lock and quick scale -/+', () => {
    const onToggleCharacterLock = vi.fn();
    const onScaleCharacter = vi.fn();

    render(
      <LiveStageSection
        liveState={baseState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId="c1"
        setSelectedCharId={vi.fn()}
        onMoveCharacter={vi.fn()}
        onToggleCharacterLock={onToggleCharacterLock}
        onScaleCharacter={onScaleCharacter}
      />
    );

    fireEvent.click(screen.getByTestId('stage-char-lock-btn'));
    expect(onToggleCharacterLock).toHaveBeenCalledWith('c1', false);

    fireEvent.click(screen.getByTestId('stage-char-scale-up-btn'));
    expect(onScaleCharacter).toHaveBeenCalledWith('c1', 1.15);

    fireEvent.click(screen.getByTestId('stage-char-scale-down-btn'));
    expect(onScaleCharacter).toHaveBeenCalledWith('c1', 0.85);
  });

  it('StageQuickControlsBar exposes 1-tap clear button for banner title', () => {
    const onCommitBannerText = vi.fn();
    render(
      <StageQuickControlsBar
        bannerText="Taberna del Dragón"
        bannerVisible={true}
        ambientPlaying={false}
        hasAmbientAudio={false}
        onToggleBanner={vi.fn()}
        onCommitBannerText={onCommitBannerText}
        onTriggerLightning={vi.fn()}
        onTriggerShake={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTestId('stage-quick-banner-clear'));
    expect(onCommitBannerText).toHaveBeenCalledWith('');
  });

  it('LiveStageSection prop toolbar supports quick scale -/+ and +45 deg rotate', () => {
    const onQuickTransformProp = vi.fn();
    render(
      <LiveStageSection
        liveState={baseState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        selectedProp={{
          id: 'p1',
          name: 'Cofre',
          assetUrl: '/chest.png',
          normalizedX: 50,
          normalizedY: 50,
          scale: 1.0,
          rotation: 0,
          opacity: 1.0,
          zIndex: 15,
          visible: true,
        }}
        onMoveCharacter={vi.fn()}
        onQuickTransformProp={onQuickTransformProp}
      />
    );

    fireEvent.click(screen.getByTestId('stage-prop-scale-up-btn'));
    expect(onQuickTransformProp).toHaveBeenCalledWith('p1', { scale: 1.15 }, expect.any(String));

    fireEvent.click(screen.getByTestId('stage-prop-rotate-btn'));
    expect(onQuickTransformProp).toHaveBeenCalledWith('p1', { rotation: 45 }, expect.any(String));
  });

  it('SummonCharacterModal supports multi-summon without closing via Sumar button', () => {
    const onSummon = vi.fn();
    const onClose = vi.fn();
    render(
      <SummonCharacterModal
        isOpen={true}
        characters={[
          { id: 'npc-1', name: 'Goblin', roleOrTitle: 'Explorador', defaultAvatarUrl: '/goblin.png' },
          { id: 'npc-2', name: 'Guardia', roleOrTitle: 'Vigía', defaultAvatarUrl: '/guard.png' },
        ]}
        onSummon={onSummon}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByTestId('summon-keep-open-npc-1'));
    expect(onSummon).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('summon-keep-open-npc-1').textContent).toContain('Sumado');

    fireEvent.click(screen.getByTestId('summon-keep-open-npc-2'));
    expect(onSummon).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('SceneEditModal exposes 1-tap Gallery picker and disables submit until background image is chosen', () => {
    render(
      <SceneEditModal
        isOpen={true}
        sceneToEdit={null}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByTestId('scene-edit-quick-gallery-btn')).toBeTruthy();
    const submitBtn = screen.getByRole('button', { name: 'Crear Escena' }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);
  });

  it('CharacterEditModal exposes 1-tap Gallery portrait picker', () => {
    render(
      <CharacterEditModal
        isOpen={true}
        charToEdit={null}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByTestId('char-edit-quick-gallery-btn')).toBeTruthy();
    expect(screen.getByTestId('char-edit-quick-gallery-input')).toBeTruthy();
  });

  it('StageQuickControlsBar shows active effect chips with 1-tap remove, Sin efectos, and collapsible Quick FX panel even in Simple Mode', () => {
    const onWeatherChange = vi.fn();
    const onLightingChange = vi.fn();
    const onClearAllMapEffects = vi.fn();
    const onSaveAtmosphereToScene = vi.fn();

    render(
      <StageQuickControlsBar
        isSimpleMode={true}
        bannerText="Bosque"
        bannerVisible={true}
        ambientPlaying={false}
        hasAmbientAudio={false}
        weather="rain"
        lighting="night"
        onWeatherChange={onWeatherChange}
        onLightingChange={onLightingChange}
        onClearAllMapEffects={onClearAllMapEffects}
        onSaveAtmosphereToScene={onSaveAtmosphereToScene}
        onToggleBanner={vi.fn()}
        onCommitBannerText={vi.fn()}
        onTriggerLightning={vi.fn()}
        onTriggerShake={vi.fn()}
      />
    );

    // Removable active chips + Sin efectos
    expect(screen.getByTestId('stage-active-effects-strip')).toBeTruthy();
    fireEvent.click(screen.getByTestId('stage-clear-effect-weather'));
    expect(onWeatherChange).toHaveBeenCalledWith('none');

    fireEvent.click(screen.getByTestId('stage-clear-effect-lighting'));
    expect(onLightingChange).toHaveBeenCalledWith('normal');

    fireEvent.click(screen.getByTestId('stage-clear-all-effects-btn'));
    expect(onClearAllMapEffects).toHaveBeenCalledTimes(1);

    // Open collapsible Quick FX panel
    fireEvent.click(screen.getByTestId('stage-quick-fx-toggle'));
    expect(screen.getByTestId('stage-quick-fx-panel')).toBeTruthy();

    // Re-tap active rain -> turns off; re-tap active night -> returns to normal
    fireEvent.click(screen.getByTestId('quick-fx-weather-rain'));
    expect(onWeatherChange).toHaveBeenLastCalledWith('none');

    fireEvent.click(screen.getByTestId('quick-fx-lighting-night'));
    expect(onLightingChange).toHaveBeenLastCalledWith('normal');

    fireEvent.click(screen.getByTestId('quick-fx-save-scene-btn'));
    expect(onSaveAtmosphereToScene).toHaveBeenCalledTimes(1);
  });

  it('ModularAtmosphereCard exposes all 6 climates and Sin efectos button', () => {
    const onWeatherChange = vi.fn();
    const onLightingChange = vi.fn();

    render(
      <ModularAtmosphereCard
        weather="storm"
        weatherIntensity={0.6}
        lighting="blood_moon"
        onWeatherChange={onWeatherChange}
        onWeatherIntensityChange={vi.fn()}
        onLightingChange={onLightingChange}
      />
    );

    fireEvent.click(screen.getByTestId('atmo-weather-snow'));
    expect(onWeatherChange).toHaveBeenCalledWith('snow');

    fireEvent.click(screen.getByTestId('atmo-weather-storm'));
    expect(onWeatherChange).toHaveBeenCalledWith('none');

    fireEvent.click(screen.getByTestId('atmo-clear-effects-btn'));
    expect(onWeatherChange).toHaveBeenLastCalledWith('none');
    expect(onLightingChange).toHaveBeenLastCalledWith('normal');
  });

  it('ModularSceneCard supports Return to Previous Map, pinning favorites, and transition style selector', () => {
    localStorage.removeItem('vp_pinned_scene_ids');
    const onReturnToPreviousScene = vi.fn();
    const onChangeTransitionStyle = vi.fn();
    const scenes = [
      { id: 's1', name: 'Taberna', backgroundUrl: '/a.jpg', weather: 'none' as const, lighting: 'normal' as const },
      { id: 's2', name: 'Mazmorra', backgroundUrl: '/b.jpg', weather: 'fog' as const, lighting: 'night' as const },
    ];

    render(
      <ModularSceneCard
        currentScene={scenes[1]}
        scenes={scenes}
        sceneName="Mazmorra"
        backgroundUrl="/b.jpg"
        onSelectScene={vi.fn()}
        previousScene={scenes[0]}
        onReturnToPreviousScene={onReturnToPreviousScene}
        sceneTransitionStyle="fade"
        onChangeTransitionStyle={onChangeTransitionStyle}
      />
    );

    fireEvent.click(screen.getByTestId('quick-map-return-prev-btn'));
    expect(onReturnToPreviousScene).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('quick-map-transition-cut'));
    expect(onChangeTransitionStyle).toHaveBeenCalledWith('cut');

    fireEvent.click(screen.getByTestId('quick-map-pin-s2'));
    expect(screen.getByTestId('quick-map-pin-s2').getAttribute('aria-pressed')).toBe('true');
  });

  it('SceneEditModal exposes valid Weather/Lighting options, captures live display state, and creates variants', async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(
      <SceneEditModal
        isOpen={true}
        sceneToEdit={null}
        currentDisplayState={{
          currentSceneId: 's1',
          sceneName: 'Taberna Viva',
          backgroundUrl: '/tavern-live.jpg',
          fitMode: 'contain',
          characters: [
            {
              id: 'c1',
              name: 'Elara',
              avatarUrl: '/elara.png',
              position: 'center-left',
              isSpeaking: false,
            },
          ],
          props: [
            {
              id: 'p1',
              name: 'Candelabro',
              assetUrl: '/candle.png',
              normalizedX: 50,
              normalizedY: 70,
              scale: 1,
              zIndex: 15,
            },
          ],
          weather: 'fireflies',
          weatherIntensity: 0.7,
          lighting: 'torch_flicker',
          locationBanner: { text: 'Taberna Viva', subtitle: 'Piso 2', visible: true },
          isBlackout: false,
          shakeTrigger: 0,
          lightningTrigger: 0,
          ambientAudioUrl: '',
          ambientPlaying: false,
          ambientVolume: 0.5,
          lastSfx: null,
          combatState: { isActive: false, round: 1, currentTurnIndex: 0, combatants: [] },
        }}
        onSave={onSave}
        onClose={onClose}
      />
    );

    const weatherSelect = screen.getByTestId('scene-edit-weather-select') as HTMLSelectElement;
    const lightingSelect = screen.getByTestId('scene-edit-lighting-select') as HTMLSelectElement;
    expect(Array.from(weatherSelect.options).some((o) => o.value === 'fireflies')).toBe(true);
    expect(Array.from(lightingSelect.options).some((o) => o.value === 'torch_flicker')).toBe(true);
    expect(Array.from(lightingSelect.options).some((o) => o.value === 'mystic_violet')).toBe(true);

    // Capturar estado actual de la mesa en 1 toque
    // (el botón se habilita cuando termina de cargar el borrador)
    const captureBtn = screen.getByTestId('scene-edit-capture-live-btn') as HTMLButtonElement;
    await waitFor(() => expect(captureBtn.disabled).toBe(false));
    fireEvent.click(captureBtn);
    expect(weatherSelect.value).toBe('fireflies');
    expect(lightingSelect.value).toBe('torch_flicker');

    // Agregar una variante en la pestaña Variantes
    fireEvent.click(screen.getByTestId('scene-edit-tab-variants'));
    fireEvent.click(screen.getByTestId('scene-edit-add-variant-btn'));

    fireEvent.click(screen.getByRole('button', { name: 'Crear Escena' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    const savedArg = onSave.mock.calls[0][0];
    expect(savedArg.fitMode).toBe('contain');
    expect(savedArg.weather).toBe('fireflies');
    expect(savedArg.lighting).toBe('torch_flicker');
    expect(savedArg.props).toHaveLength(1);
    expect(savedArg.activeCharacters).toHaveLength(1);
    expect(savedArg.variants).toHaveLength(1);
  });
});
