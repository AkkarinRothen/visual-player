import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ModularSceneCard } from './ModularSceneCard';
import { ModularCardsView } from './ModularCardsView';
import { ContextualPropInspector } from './ContextualPropInspector';
import { LiveStageSection } from './live/LiveStageSection';
import { StageQuickControlsBar } from './live/StageQuickControlsBar';
import { ClassicMapImagesSection } from '../controller/ClassicMapImagesSection';
import { DEMO_CHARACTERS, DEMO_SCENES } from '../../../db/demoData';
import type { DisplayState, Scene, SceneProp } from '../../../types';

afterEach(() => {
  cleanup();
});

const sampleScenes: Scene[] = [
  { id: 'sc-1', name: 'Taberna', backgroundUrl: 'data:image/png;base64,AAA', weather: 'none', weatherIntensity: 0.5, lighting: 'normal' },
  { id: 'sc-2', name: 'Bosque Oscuro', backgroundUrl: 'data:image/png;base64,BBB', weather: 'rain', weatherIntensity: 0.6, lighting: 'night' },
  { id: 'sc-3', name: 'Cripta', backgroundUrl: 'data:image/png;base64,CCC', weather: 'fog', weatherIntensity: 0.5, lighting: 'torch_flicker' },
  { id: 'sc-4', name: 'Puerto', backgroundUrl: 'data:image/png;base64,DDD', weather: 'none', weatherIntensity: 0.5, lighting: 'sunset' },
  { id: 'sc-5', name: 'Torre Arcana', backgroundUrl: 'data:image/png;base64,EEE', weather: 'embers', weatherIntensity: 0.5, lighting: 'mystic_violet' },
];

const sampleProp: SceneProp = {
  id: 'prop-1',
  name: 'Portal Arcano',
  assetUrl: 'data:image/png;base64,PPP',
  normalizedX: 50,
  normalizedY: 50,
  scale: 1.0,
  rotation: 0,
  opacity: 1.0,
  zIndex: 15,
  anchor: 'center',
  visible: true,
};

const baseDisplayState: DisplayState = {
  currentSceneId: 'sc-1',
  sceneName: 'Taberna',
  backgroundUrl: 'data:image/png;base64,AAA',
  characters: [],
  props: [sampleProp],
  weather: 'none',
  weatherIntensity: 0.5,
  lighting: 'normal',
  locationBanner: { text: 'Taberna', visible: false },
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
};

describe('Quick Map Switcher & Map Image Integration', () => {
  it('ModularSceneCard switches maps in 1 tap and filters when > 4 maps exist', () => {
    const onSelectScene = vi.fn();
    const onAddMapImage = vi.fn();

    render(
      <ModularSceneCard
        currentScene={sampleScenes[0]}
        scenes={sampleScenes}
        sceneName="Taberna"
        backgroundUrl={sampleScenes[0].backgroundUrl}
        onSelectScene={onSelectScene}
        onAddMapImage={onAddMapImage}
      />
    );

    expect(screen.getByTestId('quick-map-carousel')).toBeTruthy();

    // Filter maps by name
    const searchInput = screen.getByLabelText('Filtrar mapas');
    fireEvent.change(searchInput, { target: { value: 'Cripta' } });
    expect(screen.getByTitle('Cambiar a Cripta')).toBeTruthy();
    expect(screen.queryByTitle('Cambiar a Bosque Oscuro')).toBeNull();

    // 1-tap map switch
    fireEvent.click(screen.getByTitle('Cambiar a Cripta'));
    expect(onSelectScene).toHaveBeenCalledWith(sampleScenes[2]);

    // + Imagen al mapa trigger
    fireEvent.click(screen.getByTestId('modular-add-map-image-btn'));
    expect(onAddMapImage).toHaveBeenCalledTimes(1);

    // Clear filter and test Prev / Next map cycle buttons
    fireEvent.change(searchInput, { target: { value: '' } });
    fireEvent.click(screen.getByLabelText('Mapa siguiente'));
    expect(onSelectScene).toHaveBeenCalledWith(sampleScenes[1]);
    fireEvent.click(screen.getByLabelText('Mapa anterior'));
    expect(onSelectScene).toHaveBeenCalledWith(sampleScenes[4]);
  });

  it('ModularSceneCard exposes Guardar en mapa and Nuevo mapa actions', () => {
    const onCreateNewScene = vi.fn();
    const onSavePropsToScene = vi.fn();

    render(
      <ModularSceneCard
        currentScene={sampleScenes[0]}
        scenes={sampleScenes}
        sceneName="Taberna"
        backgroundUrl={sampleScenes[0].backgroundUrl}
        propsOnMap={[sampleProp]}
        onSelectScene={vi.fn()}
        onCreateNewScene={onCreateNewScene}
        onSavePropsToScene={onSavePropsToScene}
      />
    );

    fireEvent.click(screen.getByLabelText('Crear nuevo mapa'));
    expect(onCreateNewScene).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('save-props-to-scene-btn'));
    expect(onSavePropsToScene).toHaveBeenCalledTimes(1);
  });

  it('ModularSceneCard lists integrated map images with select, visibility toggle, and delete', () => {
    const onSelectProp = vi.fn();
    const onTogglePropVisibility = vi.fn();
    const onRemoveProp = vi.fn();

    render(
      <ModularSceneCard
        currentScene={sampleScenes[0]}
        scenes={sampleScenes}
        sceneName="Taberna"
        backgroundUrl={sampleScenes[0].backgroundUrl}
        propsOnMap={[sampleProp]}
        onSelectProp={onSelectProp}
        onTogglePropVisibility={onTogglePropVisibility}
        onRemoveProp={onRemoveProp}
      />
    );

    expect(screen.getByText('Portal Arcano')).toBeTruthy();
    fireEvent.click(screen.getByText('Portal Arcano'));
    expect(onSelectProp).toHaveBeenCalledWith('prop-1');

    fireEvent.click(screen.getByLabelText('Ocultar Portal Arcano'));
    expect(onTogglePropVisibility).toHaveBeenCalledWith('prop-1');

    fireEvent.click(screen.getByLabelText('Quitar Portal Arcano del mapa'));
    expect(onRemoveProp).toHaveBeenCalledWith('prop-1');
  });

  it('ContextualPropInspector updates scale, layer, duplicates, promotes to background, and removes', () => {
    const onUpdateProp = vi.fn();
    const onRemoveProp = vi.fn();
    const onDuplicateProp = vi.fn();
    const onPromoteToBackground = vi.fn();
    const onClose = vi.fn();

    render(
      <ContextualPropInspector
        prop={{ ...sampleProp, rotation: 45 }}
        onClose={onClose}
        onUpdateProp={onUpdateProp}
        onRemoveProp={onRemoveProp}
        onDuplicateProp={onDuplicateProp}
        onPromoteToBackground={onPromoteToBackground}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Gra' }));
    expect(onUpdateProp).toHaveBeenCalledWith('prop-1', { scale: 1.6 }, expect.any(String));

    fireEvent.click(screen.getByRole('button', { name: 'Fondo' }));
    expect(onUpdateProp).toHaveBeenCalledWith('prop-1', { zIndex: 1 }, expect.any(String));

    fireEvent.click(screen.getByLabelText('Restablecer rotación'));
    expect(onUpdateProp).toHaveBeenCalledWith('prop-1', { rotation: 0 }, expect.any(String));

    fireEvent.click(screen.getByRole('button', { name: /Duplicar/i }));
    expect(onDuplicateProp).toHaveBeenCalledWith(expect.objectContaining({ id: 'prop-1' }));

    fireEvent.click(screen.getByRole('button', { name: /Usar como fondo/i }));
    expect(onPromoteToBackground).toHaveBeenCalledWith(expect.objectContaining({ id: 'prop-1' }));

    fireEvent.click(screen.getByRole('button', { name: /Quitar del mapa/i }));
    expect(onRemoveProp).toHaveBeenCalledWith('prop-1');
  });

  it('LiveStageSection handles multi-file drop, quick map switcher HUD, and direct prop selection', () => {
    const onDropImageFile = vi.fn();
    const onAddMapImage = vi.fn();
    const onSelectScene = vi.fn();
    const onSelectProp = vi.fn();

    render(
      <LiveStageSection
        liveState={baseDisplayState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        selectedProp={null}
        onSelectProp={onSelectProp}
        onAddMapImage={onAddMapImage}
        onDropImageFile={onDropImageFile}
        scenes={sampleScenes}
        onSelectScene={onSelectScene}
        onMoveCharacter={vi.fn()}
      />
    );

    // Quick map switcher HUD on stage
    expect(screen.getByTestId('stage-quick-map-switcher')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Mapa siguiente'));
    expect(onSelectScene).toHaveBeenCalledWith(sampleScenes[1]);

    // Click unselected prop handle directly on stage
    fireEvent.click(screen.getByTestId('stage-prop-handle-prop-1'));
    expect(onSelectProp).toHaveBeenCalledWith('prop-1');

    // Multi-file image drop onto 16:9 stage
    const stage = screen.getByLabelText('Escenario en vivo 16:9');
    const file1 = new File(['dummy1'], 'puente.png', { type: 'image/png' });
    const file2 = new File(['dummy2'], 'fogata.png', { type: 'image/png' });

    fireEvent.drop(stage, {
      clientX: 100,
      clientY: 100,
      dataTransfer: { files: [file1, file2], types: ['Files'] },
    });

    expect(onDropImageFile).toHaveBeenCalledTimes(2);
    expect(onDropImageFile.mock.calls[0][0]).toBe(file1);
    expect(onDropImageFile.mock.calls[1][0]).toBe(file2);
  });

  it('ClassicMapImagesSection manages integrated map images in desktop classic view', () => {
    const onChangeProps = vi.fn();
    const onPromotePropToBackground = vi.fn();
    const onSavePropsToScene = vi.fn();

    render(
      <ClassicMapImagesSection
        currentScene={sampleScenes[0]}
        propsOnMap={[sampleProp]}
        onChangeProps={onChangeProps}
        onPromotePropToBackground={onPromotePropToBackground}
        onSavePropsToScene={onSavePropsToScene}
      />
    );

    fireEvent.click(screen.getByLabelText('Aumentar tamaño de Portal Arcano'));
    expect(onChangeProps).toHaveBeenCalledWith(
      [expect.objectContaining({ id: 'prop-1', scale: 1.2 })],
      expect.any(String)
    );

    fireEvent.click(screen.getByLabelText('Cambiar capa de Portal Arcano'));
    expect(onChangeProps).toHaveBeenCalledWith(
      [expect.objectContaining({ id: 'prop-1', zIndex: 35 })],
      expect.any(String)
    );

    fireEvent.click(screen.getByLabelText('Duplicar Portal Arcano'));
    expect(onChangeProps).toHaveBeenCalledWith(
      expect.arrayContaining([
        sampleProp,
        expect.objectContaining({ name: 'Portal Arcano (copia)' }),
      ]),
      expect.any(String)
    );

    fireEvent.click(screen.getByLabelText('Usar Portal Arcano como fondo'));
    expect(onPromotePropToBackground).toHaveBeenCalledWith(sampleProp);

    fireEvent.click(screen.getByTestId('classic-save-props-btn'));
    expect(onSavePropsToScene).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Quitar Portal Arcano del mapa'));
    expect(onChangeProps).toHaveBeenCalledWith([], expect.any(String));
  });

  it('StageQuickControlsBar controls banner, FX, ambient audio, and command palette trigger', () => {
    const onToggleBanner = vi.fn();
    const onCommitBannerText = vi.fn();
    const onTriggerLightning = vi.fn();
    const onTriggerShake = vi.fn();
    const onToggleAmbientAudio = vi.fn();
    const onToggleFxDrawer = vi.fn();
    const onToggleResourcesDrawer = vi.fn();
    const onOpenCommandPalette = vi.fn();

    render(
      <StageQuickControlsBar
        bannerText="Taberna"
        bannerVisible={true}
        ambientPlaying={true}
        hasAmbientAudio={true}
        onToggleBanner={onToggleBanner}
        onCommitBannerText={onCommitBannerText}
        onTriggerLightning={onTriggerLightning}
        onTriggerShake={onTriggerShake}
        onToggleAmbientAudio={onToggleAmbientAudio}
        onToggleFxDrawer={onToggleFxDrawer}
        onToggleResourcesDrawer={onToggleResourcesDrawer}
        onOpenCommandPalette={onOpenCommandPalette}
      />
    );

    fireEvent.click(screen.getByTestId('stage-quick-banner-toggle'));
    expect(onToggleBanner).toHaveBeenCalledTimes(1);

    const input = screen.getByLabelText('Título rápido del cartel');
    fireEvent.change(input, { target: { value: 'Cripta Helada' } });
    fireEvent.blur(input);
    expect(onCommitBannerText).toHaveBeenCalledWith('Cripta Helada');

    fireEvent.click(screen.getByLabelText('Relámpago rápido'));
    expect(onTriggerLightning).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Sacudir pantalla rápido'));
    expect(onTriggerShake).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Pausar música ambiental'));
    expect(onToggleAmbientAudio).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Abrir cajón de FX y Dados'));
    expect(onToggleFxDrawer).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Abrir cajón de Recursos'));
    expect(onToggleResourcesDrawer).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Abrir paleta rápida de mapas y herramientas'));
    expect(onOpenCommandPalette).toHaveBeenCalledTimes(1);
  });

  it('ModularCardsView filters cards cleanly via sticky quick filter pills', () => {
    render(
      <ModularCardsView
        currentScene={sampleScenes[0]}
        scenes={sampleScenes}
        sceneName="Taberna"
        backgroundUrl={sampleScenes[0].backgroundUrl}
        characters={[]}
        selectedCharId={null}
        onSelectCharacter={vi.fn()}
        onToggleCharacterVisibility={vi.fn()}
        weather="none"
        weatherIntensity={0.5}
        lighting="normal"
        onWeatherChange={vi.fn()}
        onWeatherIntensityChange={vi.fn()}
        onLightingChange={vi.fn()}
        isAudioPlaying={false}
        audioVolume={0.5}
        onToggleAudioPlay={vi.fn()}
        onAudioVolumeChange={vi.fn()}
      />
    );

    expect(screen.getByTestId('modular-section-filter-bar')).toBeTruthy();
    expect(screen.getByLabelText('Escena actual')).toBeTruthy();

    // Filter to Atmosphere only
    fireEvent.click(screen.getByRole('button', { name: 'Ambiente' }));
    expect(screen.queryByLabelText('Escena actual')).toBeNull();

    // Restore all sections
    fireEvent.click(screen.getByRole('button', { name: 'Todo' }));
    expect(screen.getByLabelText('Escena actual')).toBeTruthy();
  });

  it('LiveStageSection Camera HUD supports zoom in/out, pan when zoomed, and reset to 100%', () => {
    const onCameraChange = vi.fn();

    const { rerender } = render(
      <LiveStageSection
        liveState={baseDisplayState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        onCameraChange={onCameraChange}
        onMoveCharacter={vi.fn()}
      />
    );

    const hud = screen.getByTestId('stage-camera-hud');
    expect(hud).toBeTruthy();
    expect(hud.textContent).toContain('100%');
    fireEvent.click(screen.getByLabelText('Acercar vista del DM'));
    expect(hud.textContent).toContain('125%');

    // Verify pan and reset buttons appear when zoomed in locally
    expect(screen.getByLabelText('Mover cámara derecha')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Reiniciar encuadre de cámara'));
    expect(hud.textContent).toContain('100%');
  });

  it('Built-in demo scenes and characters use offline self-contained artwork with zero Unsplash URLs', () => {
    for (const sc of DEMO_SCENES) {
      expect(sc.backgroundUrl.startsWith('data:image/svg+xml')).toBe(true);
      expect(sc.backgroundUrl.includes('unsplash.com')).toBe(false);
    }
    for (const ch of DEMO_CHARACTERS) {
      expect(ch.defaultAvatarUrl.startsWith('data:image/svg+xml')).toBe(true);
      expect(ch.defaultAvatarUrl.includes('unsplash.com')).toBe(false);
    }
  });

  it('StageQuickControlsBar hides FX, audio, and drawers in Simple Mode', () => {
    render(
      <StageQuickControlsBar
        bannerText="Taberna"
        bannerVisible={true}
        ambientPlaying={true}
        hasAmbientAudio={true}
        isSimpleMode={true}
        onToggleBanner={vi.fn()}
        onCommitBannerText={vi.fn()}
        onTriggerLightning={vi.fn()}
        onTriggerShake={vi.fn()}
        onToggleAmbientAudio={vi.fn()}
        onToggleFxDrawer={vi.fn()}
        onToggleResourcesDrawer={vi.fn()}
        onOpenCommandPalette={vi.fn()}
      />
    );

    expect(screen.getByTestId('stage-quick-banner-toggle')).toBeTruthy();
    expect(screen.getByLabelText('Título rápido del cartel')).toBeTruthy();
    expect(screen.getByLabelText('Abrir paleta rápida de mapas y herramientas')).toBeTruthy();
    expect(screen.queryByText('Relámpago')).toBeNull();
    expect(screen.queryByText('Sacudir')).toBeNull();
    expect(screen.queryByText('Música')).toBeNull();
    expect(screen.queryByText('FX / Dados')).toBeNull();
    expect(screen.queryByText('Recursos')).toBeNull();
  });

  it('ModularSceneCard omits Transición button when onTriggerTransition is not provided', () => {
    render(
      <ModularSceneCard
        currentScene={sampleScenes[0]}
        scenes={sampleScenes}
        sceneName={sampleScenes[0].name}
        backgroundUrl={sampleScenes[0].backgroundUrl}
        onSelectScene={vi.fn()}
        onOpenScenePicker={vi.fn()}
        onUploadBackground={vi.fn()}
        onAddMapImage={vi.fn()}
      />
    );

    expect(screen.getByText('+ Imagen')).toBeTruthy();
    expect(screen.getByText('Subir Fondo')).toBeTruthy();
    expect(screen.getByText('Escenas')).toBeTruthy();
    expect(screen.queryByText('Transición')).toBeNull();
  });

  it('ContextualPropInspector applies 3x3 preset zones, layout presets, and lock toggle', () => {
    const onUpdateProp = vi.fn();

    render(
      <ContextualPropInspector
        prop={sampleProp}
        onClose={vi.fn()}
        onUpdateProp={onUpdateProp}
        onRemoveProp={vi.fn()}
      />
    );

    expect(screen.getByTestId('prop-zone-grid')).toBeTruthy();
    fireEvent.click(screen.getByTestId('prop-zone-btn-top-right'));
    expect(onUpdateProp).toHaveBeenCalledWith(
      'prop-1',
      { normalizedX: 82, normalizedY: 80 },
      expect.stringContaining('Superior derecha')
    );

    fireEvent.click(screen.getByTestId('prop-preset-btn-card-left'));
    expect(onUpdateProp).toHaveBeenCalledWith(
      'prop-1',
      { normalizedX: 20, normalizedY: 50, scale: 1 },
      expect.stringContaining('Tarjeta Izq.')
    );

    fireEvent.click(screen.getByTestId('prop-lock-toggle-btn'));
    expect(onUpdateProp).toHaveBeenCalledWith(
      'prop-1',
      { isLocked: true },
      expect.stringContaining('Bloquear')
    );
  });

  it('LiveStageSection supports Tap-to-Place, keyboard nudge, and lock for selected map images', () => {
    const onMoveProp = vi.fn();
    const onSelectProp = vi.fn();
    const onTogglePropLock = vi.fn();

    const { rerender } = render(
      <LiveStageSection
        liveState={baseDisplayState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        selectedProp={sampleProp}
        onSelectProp={onSelectProp}
        onMoveProp={onMoveProp}
        onTogglePropLock={onTogglePropLock}
        onMoveCharacter={vi.fn()}
      />
    );

    expect(screen.getByTestId('stage-selected-prop-toolbar')).toBeTruthy();

    // Activate Tap-to-Place and click stage at (82%, 80% from bottom = 20% from top)
    fireEvent.click(screen.getByTestId('stage-prop-tap-to-place-btn'));
    const tapLayer = screen.getByTestId('stage-prop-tap-to-place-layer');
    const stageSection = tapLayer.parentElement!;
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
    fireEvent.pointerUp(tapLayer, { clientX: 820, clientY: 100 });
    expect(onMoveProp).toHaveBeenCalledWith('prop-1', 82, 80);

    // Keyboard arrow nudge: ArrowRight (+2), Shift+ArrowUp (+6)
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onMoveProp).toHaveBeenCalledWith('prop-1', 52, 50);

    fireEvent.keyDown(window, { key: 'ArrowUp', shiftKey: true });
    expect(onMoveProp).toHaveBeenCalledWith('prop-1', 50, 56);

    // Lock prop -> keyboard arrow nudge must be ignored
    onMoveProp.mockClear();
    rerender(
      <LiveStageSection
        liveState={baseDisplayState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        selectedProp={{ ...sampleProp, isLocked: true }}
        onSelectProp={onSelectProp}
        onMoveProp={onMoveProp}
        onTogglePropLock={onTogglePropLock}
        onMoveCharacter={vi.fn()}
      />
    );

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onMoveProp).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onSelectProp).toHaveBeenCalledWith(null);
  });

  it('ModularSceneCard exposes Edit Scene, Save Full Scene, and 1-tap Variants strip', () => {
    const onEditScene = vi.fn();
    const onSaveFullSceneState = vi.fn();
    const onSelectSceneVariant = vi.fn();
    const onSelectScene = vi.fn();
    const sceneWithVariants = {
      ...sampleScenes[0],
      variants: [
        {
          id: 'var-night',
          name: 'Noche Lluviosa',
          backgroundUrl: '/tavern-night.jpg',
          lighting: 'night' as const,
          weather: 'rain' as const,
        },
      ],
    };

    render(
      <ModularSceneCard
        currentScene={sceneWithVariants}
        scenes={[sceneWithVariants, ...sampleScenes.slice(1)]}
        sceneName={sceneWithVariants.name}
        backgroundUrl={sceneWithVariants.backgroundUrl}
        onSelectScene={onSelectScene}
        onSelectSceneVariant={onSelectSceneVariant}
        onEditScene={onEditScene}
        onSaveFullSceneState={onSaveFullSceneState}
      />
    );

    fireEvent.click(screen.getByTestId('modular-edit-scene-btn'));
    expect(onEditScene).toHaveBeenCalledWith(sceneWithVariants);

    fireEvent.click(screen.getByTestId('modular-save-full-scene-btn'));
    expect(onSaveFullSceneState).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('modular-scene-variants-strip')).toBeTruthy();
    fireEvent.click(screen.getByTestId('modular-scene-variant-var-night'));
    expect(onSelectSceneVariant).toHaveBeenCalledWith(sceneWithVariants.variants[0]);
  });
});
