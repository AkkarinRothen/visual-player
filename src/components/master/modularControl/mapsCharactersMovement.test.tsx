import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { StageViewport } from '../../display/StageViewport';
import { StageTouchOverlay } from './StageTouchOverlay';
import { LiveStageSection } from './live/LiveStageSection';
import { ModularSceneCard } from './ModularSceneCard';
import { ModularCharactersCard } from './ModularCharactersCard';
import { ModularCardsView } from './ModularCardsView';
import { ContextualCharacterInspector } from './ContextualCharacterInspector';
import { SummonCharacterModal } from '../modals/SummonCharacterModal';
import type { Character, CharacterOnScreen, DisplayState } from '../../../types';

afterEach(() => {
  cleanup();
});

const charA: CharacterOnScreen = {
  id: 'char-a',
  characterId: 'camp-a',
  name: 'Elena',
  avatarUrl: 'data:image/svg+xml,<svg/>',
  position: 'center',
  normalizedX: 50,
  normalizedY: 20,
  scale: 1,
  zIndex: 10,
  isHidden: false,
};

const campaignChars: Character[] = [
  {
    id: 'camp-a',
    name: 'Elena',
    roleOrTitle: 'Exploradora',
    defaultAvatarUrl: 'data:image/svg+xml,<svg/>',
  },
  {
    id: 'camp-b',
    name: 'Garrick',
    roleOrTitle: 'Herrero',
    defaultAvatarUrl: 'data:image/svg+xml,<svg/>',
  },
];

const baseState: DisplayState = {
  sceneName: 'Taberna',
  backgroundUrl: 'data:image/svg+xml,<svg/>',
  fitMode: 'cover',
  characters: [charA],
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
  camera: { focalPoint: { x: 50, y: 50 }, zoom: 1 },
  combatState: {
    isActive: false,
    round: 1,
    currentTurnIndex: 0,
    combatants: [],
  },
};

describe('Maps, Characters & On-Screen Movement Improvements', () => {
  it('StageViewport applies backgroundSize contain for static maps when fitMode is contain', () => {
    const { container } = render(
      <StageViewport state={{ ...baseState, fitMode: 'contain' }} />
    );
    const activeBg = container.querySelector('.display-bg.active-bg') as HTMLElement;
    expect(activeBg).toBeTruthy();
    expect(activeBg.style.backgroundSize).toBe('contain');
  });

  it('StageTouchOverlay aligns layer to camera zoom and supports Tap-to-Move compensating for zoom', () => {
    const onMoveCharacter = vi.fn();
    const { getByTestId } = render(
      <StageTouchOverlay
        characters={[charA]}
        selectedCharId="char-a"
        onSelectCharacter={vi.fn()}
        onMoveCharacter={onMoveCharacter}
        camera={{ focalPoint: { x: 50, y: 50 }, zoom: 2.0 }}
        tapToMoveEnabled={true}
      />
    );

    const alignedLayer = getByTestId('stage-camera-aligned-layer');
    expect(alignedLayer.style.transform).toBe('scale(2)');
    expect(alignedLayer.style.transformOrigin).toBe('50% 50%');

    const bg = getByTestId('stage-background-touch-area');
    const wrapper = bg.parentElement!;
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => { },
    });

    // Tapping at screen (90%, 50% top) with zoom=2 around (50%,50%) maps to nx = 50 + (90-50)/2 = 70, normY = 50
    fireEvent.pointerUp(bg, { pointerId: 1, clientX: 900, clientY: 250 });
    expect(onMoveCharacter).toHaveBeenCalledWith('char-a', 70, 50);
  });

  it('StageTouchOverlay supports Pan-by-Drag on zoomed background', () => {
    const onCameraChange = vi.fn();
    const { getByTestId } = render(
      <StageTouchOverlay
        characters={[charA]}
        selectedCharId={null}
        onSelectCharacter={vi.fn()}
        onCameraChange={onCameraChange}
        camera={{ focalPoint: { x: 50, y: 50 }, zoom: 2.0 }}
      />
    );

    const bg = getByTestId('stage-background-touch-area');
    const wrapper = bg.parentElement!;
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 500,
      right: 1000,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => { },
    });

    fireEvent.pointerDown(bg, { pointerId: 1, clientX: 500, clientY: 250 });
    fireEvent.pointerMove(bg, { pointerId: 1, clientX: 400, clientY: 250 });
    fireEvent.pointerUp(bg, { pointerId: 1, clientX: 400, clientY: 250 });

    expect(onCameraChange).toHaveBeenCalledWith(
      expect.objectContaining({
        zoom: 2.0,
        focalPoint: expect.objectContaining({ x: expect.any(Number) }),
      })
    );
    const calledCam = onCameraChange.mock.calls[0][0];
    expect(calledCam.focalPoint.x).toBeGreaterThan(50);
  });

  it('LiveStageSection renders selected character toolbar and supports arrow-key fine nudge', () => {
    const onMoveCharacter = vi.fn();
    const setSelectedCharId = vi.fn();
    const onToggleMirrorCharacter = vi.fn();
    const onToggleCharacterVisibility = vi.fn();
    const onCameraChange = vi.fn();

    render(
      <LiveStageSection
        liveState={baseState}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId="char-a"
        setSelectedCharId={setSelectedCharId}
        onMoveCharacter={onMoveCharacter}
        onToggleMirrorCharacter={onToggleMirrorCharacter}
        onToggleCharacterVisibility={onToggleCharacterVisibility}
        onCameraChange={onCameraChange}
      />
    );

    expect(screen.getByTestId('stage-selected-char-toolbar')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Voltear a Elena'));
    expect(onToggleMirrorCharacter).toHaveBeenCalledWith('char-a');

    fireEvent.click(screen.getByLabelText('Ocultar a Elena'));
    expect(onToggleCharacterVisibility).toHaveBeenCalledWith('char-a', false);

    fireEvent.click(screen.getByLabelText('Enfocar cámara en Elena'));
    expect(screen.getByTestId('stage-camera-hud').textContent).toContain('150%');

    // Keyboard arrow nudge: ArrowRight moves +2%, Shift+ArrowUp moves +6%
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onMoveCharacter).toHaveBeenCalledWith('char-a', 52, 20);

    fireEvent.keyDown(window, { key: 'ArrowUp', shiftKey: true });
    expect(onMoveCharacter).toHaveBeenCalledWith('char-a', 50, 26);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(setSelectedCharId).toHaveBeenCalledWith(null);
  });

  it('ModularSceneCard toggles Mapa entero / Llenar fitMode', () => {
    const onToggleFitMode = vi.fn();
    render(
      <ModularSceneCard
        sceneName="Taberna"
        backgroundUrl=""
        fitMode="cover"
        onToggleFitMode={onToggleFitMode}
      />
    );

    const btn = screen.getByTestId('modular-fit-mode-btn');
    expect(btn.textContent).toContain('Llenar');
    fireEvent.click(btn);
    expect(onToggleFitMode).toHaveBeenCalledTimes(1);
  });

  it('ModularCharactersCard supports Solo mapa toggle and 1-tap quick summon for unsummoned campaign characters', () => {
    const onToggleAll = vi.fn();
    const onQuickSummon = vi.fn();

    render(
      <ModularCharactersCard
        characters={[charA]}
        campaignCharacters={campaignChars}
        selectedCharId={null}
        onSelectCharacter={vi.fn()}
        onToggleCharacterVisibility={vi.fn()}
        onToggleAllCharactersVisibility={onToggleAll}
        onQuickSummonCharacter={onQuickSummon}
      />
    );

    // Solo mapa button hides all characters
    fireEvent.click(screen.getByTestId('modular-toggle-all-chars-btn'));
    expect(onToggleAll).toHaveBeenCalledWith(true);

    // Only Garrick (not on screen) appears in 1-tap quick summon strip
    expect(screen.getByTestId('modular-quick-summon-strip')).toBeTruthy();
    expect(screen.queryByTestId('quick-summon-char-camp-a')).toBeNull();
    fireEvent.click(screen.getByTestId('quick-summon-char-camp-b'));
    expect(onQuickSummon).toHaveBeenCalledWith(campaignChars[1]);
  });

  it('ModularCardsView renders mobile 1-thumb Mapas | Personajes switcher in Simple Mode', () => {
    render(
      <ModularCardsView
        isSimpleMode={true}
        sceneName="Taberna"
        backgroundUrl=""
        characters={[charA]}
        campaignCharacters={campaignChars}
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

    const mapsTab = screen.getByTestId('mobile-simple-tab-maps');
    const charsTab = screen.getByTestId('mobile-simple-tab-chars');
    expect(mapsTab.getAttribute('aria-selected')).toBe('true');
    expect(charsTab.getAttribute('aria-selected')).toBe('false');

    fireEvent.click(charsTab);
    expect(mapsTab.getAttribute('aria-selected')).toBe('false');
    expect(charsTab.getAttribute('aria-selected')).toBe('true');
  });

  it('ModularSceneCard supports 1-tap direct gallery file upload', () => {
    const onQuickUploadBackgroundFile = vi.fn();
    render(
      <ModularSceneCard
        sceneName="Taberna"
        backgroundUrl=""
        onQuickUploadBackgroundFile={onQuickUploadBackgroundFile}
      />
    );

    expect(screen.getByTestId('modular-quick-gallery-btn')).toBeTruthy();
    const input = screen.getByTestId('modular-quick-gallery-input') as HTMLInputElement;
    const file = new File(['img'], 'mapa-nuevo.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onQuickUploadBackgroundFile).toHaveBeenCalledWith(file);
  });

  it('LiveStageSection mirrors Tablet 1:1 via isScaledPreview, aspectRatio, Espejo/Solo DM zoom toggle, Vista Jugador, and Blackout veil', () => {
    const onCameraChange = vi.fn();

    const { container } = render(
      <LiveStageSection
        liveState={{
          ...baseState,
          isBlackout: true,
          mapFog: { enabled: true, revealedAreas: [] },
        }}
        isConnected={true}
        mesaAspectRatio={1.6}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        onCameraChange={onCameraChange}
        onMoveCharacter={vi.fn()}
      />
    );

    // 1. Uses scaled 1920x1080 virtual canvas & tablet 16:10 aspect ratio
    expect(container.querySelector('.stage-viewport-virtual-canvas')).toBeTruthy();
    const section = screen.getByLabelText('Escenario en vivo 16:9') as HTMLElement;
    expect(section.style.aspectRatio).toContain('1.6');

    // 2. Blackout veil visible when tablet is blacked out
    expect(screen.getByTestId('stage-blackout-veil')).toBeTruthy();

    // 3. Default zoom mode is Espejo -> zooming publishes camera to tablet
    fireEvent.click(screen.getByLabelText('Acercar vista del DM'));
    expect(onCameraChange).toHaveBeenCalledWith({ focalPoint: { x: 50, y: 50 }, zoom: 1.25 });

    // Switch to Solo DM -> zooming stays local and does not publish to tablet
    onCameraChange.mockClear();
    fireEvent.click(screen.getByTestId('stage-camera-sync-toggle'));
    fireEvent.click(screen.getByLabelText('Acercar vista del DM'));
    expect(onCameraChange).not.toHaveBeenCalled();

    // 4. Vista Jugador switches fog preview to opaque player mode & hides touch overlay
    expect(screen.getByTestId('stage-map-fog-layer').getAttribute('data-fog-mode')).toBe('dm');
    fireEvent.click(screen.getByTestId('stage-player-mirror-btn'));
    expect(screen.getByTestId('stage-map-fog-layer').getAttribute('data-fog-mode')).toBe('player');
    expect(screen.queryByTestId('stage-background-touch-area')).toBeNull();
  });

  it('StageTouchOverlay treats a 6px touch micro-jitter as tap selection and keeps stage HUD z-index above capture layers', () => {
    const onSelectCharacter = vi.fn();
    const onMoveCharacter = vi.fn();

    render(
      <StageTouchOverlay
        characters={[charA]}
        selectedCharId={null}
        onSelectCharacter={onSelectCharacter}
        onMoveCharacter={onMoveCharacter}
      />
    );

    const hitbox = screen.getByTestId('stage-char-hitbox-char-a');
    expect(hitbox.style.minWidth).toBe('40px');
    expect(hitbox.style.minHeight).toBe('44px');
    fireEvent.pointerDown(hitbox, { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100 });
    fireEvent.pointerMove(hitbox, { pointerId: 1, pointerType: 'touch', clientX: 106, clientY: 103 });
    fireEvent.pointerUp(hitbox, { pointerId: 1, pointerType: 'touch', clientX: 106, clientY: 103 });

    expect(onSelectCharacter).toHaveBeenCalledWith('char-a');
    expect(onMoveCharacter).not.toHaveBeenCalled();
  });

  it('LiveStageSection keeps unselected prop handles above StageTouchOverlay and clears drag/fog on lostpointercapture', () => {
    const onSelectProp = vi.fn();
    const onMoveProp = vi.fn();
    const onChangeMapFog = vi.fn();
    const prop = {
      id: 'prop-1',
      name: 'Cofre',
      imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
      normalizedX: 50,
      normalizedY: 50,
      scale: 1,
      visible: true,
    };

    render(
      <LiveStageSection
        liveState={{
          ...baseState,
          props: [prop],
          mapFog: { enabled: true, revealedAreas: [] },
        }}
        isConnected={true}
        isTacticalModeActive={false}
        setIsTacticalModeActive={vi.fn()}
        selectedCharId={null}
        setSelectedCharId={vi.fn()}
        selectedProp={null}
        onSelectProp={onSelectProp}
        onMoveProp={onMoveProp}
        onChangeMapFog={onChangeMapFog}
        onMoveCharacter={vi.fn()}
      />
    );

    // 1. Unselected prop handle is above StageTouchOverlay (zIndex 30) and responds to tap
    const propHandle = screen.getByTestId('stage-prop-handle-prop-1') as HTMLElement;
    expect(Number(propHandle.style.zIndex)).toBeGreaterThan(30);
    fireEvent.pointerDown(propHandle, { pointerId: 2, pointerType: 'touch', clientX: 100, clientY: 100 });
    expect(onSelectProp).toHaveBeenCalledWith('prop-1');
    fireEvent(propHandle, new Event('lostpointercapture', { bubbles: true }));
    expect(screen.queryByTestId('stage-prop-drag-pill')).toBeNull();

    // 2. Fog brush releases drawing state cleanly on lostpointercapture
    fireEvent.click(screen.getByTestId('stage-fog-mode-btn'));
    const fogLayer = screen.getByTestId('stage-fog-brush-layer');
    onChangeMapFog.mockClear();
    fireEvent.pointerDown(fogLayer, { pointerId: 3, pointerType: 'touch', clientX: 50, clientY: 50 });
    expect(onChangeMapFog).toHaveBeenCalledTimes(1);
    fireEvent(fogLayer, new Event('lostpointercapture', { bubbles: true }));
    fireEvent.pointerMove(fogLayer, { pointerId: 3, pointerType: 'touch', clientX: 120, clientY: 120 });
    expect(onChangeMapFog).toHaveBeenCalledTimes(1);
  });

  it('StageTouchOverlay triggers quick ping on 450ms stationary long-press and cancels when finger moves >8px', () => {
    vi.useFakeTimers();
    try {
      const onQuickPing = vi.fn();
      render(
        <StageTouchOverlay
          characters={[charA]}
          selectedCharId={null}
          onSelectCharacter={vi.fn()}
          onQuickPing={onQuickPing}
        />
      );

      const bg = screen.getByTestId('stage-background-touch-area');
      const container = bg.parentElement as HTMLElement;
      vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        right: 400,
        bottom: 200,
        width: 400,
        height: 200,
        x: 0,
        y: 0,
        toJSON: () => { },
      });

      // 1. Stationary 450ms hold -> shows charge ring at 150ms, then triggers quick ping at (50%, 50%)
      fireEvent.pointerDown(bg, { pointerId: 10, pointerType: 'touch', clientX: 200, clientY: 100 });
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(screen.getByTestId('stage-longpress-ping-ring')).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(310);
      });
      expect(onQuickPing).toHaveBeenCalledTimes(1);
      expect(onQuickPing).toHaveBeenCalledWith(50, 50);
      expect(screen.queryByTestId('stage-longpress-ping-ring')).toBeNull();
      fireEvent.pointerUp(bg, { pointerId: 10, pointerType: 'touch', clientX: 200, clientY: 100 });

      // 2. Moving >8px before 450ms -> cancels quick ping and hides ring
      onQuickPing.mockClear();
      fireEvent.pointerDown(bg, { pointerId: 11, pointerType: 'touch', clientX: 100, clientY: 100 });
      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(screen.getByTestId('stage-longpress-ping-ring')).toBeTruthy();
      fireEvent.pointerMove(bg, { pointerId: 11, pointerType: 'touch', clientX: 120, clientY: 100 });
      expect(screen.queryByTestId('stage-longpress-ping-ring')).toBeNull();
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(onQuickPing).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('StageTouchOverlay smart double-tap zooms in to 1.8x at tapped point and resets to 1.0x on next double-tap', () => {
    const onCameraChange = vi.fn();
    const { rerender } = render(
      <StageTouchOverlay
        characters={[charA]}
        selectedCharId={null}
        onSelectCharacter={vi.fn()}
        camera={{ focalPoint: { x: 50, y: 50 }, zoom: 1.0 }}
        onCameraChange={onCameraChange}
      />
    );

    const bg = screen.getByTestId('stage-background-touch-area');
    const container = bg.parentElement as HTMLElement;
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 400,
      bottom: 200,
      width: 400,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => { },
    });

    // Double-tap at (300, 50) => 75%, 25% while unzoomed -> zooms in to 1.8x
    fireEvent.pointerDown(bg, { pointerId: 20, pointerType: 'touch', clientX: 300, clientY: 50 });
    fireEvent.pointerUp(bg, { pointerId: 20, pointerType: 'touch', clientX: 300, clientY: 50 });
    fireEvent.pointerDown(bg, { pointerId: 21, pointerType: 'touch', clientX: 300, clientY: 50 });
    fireEvent.pointerUp(bg, { pointerId: 21, pointerType: 'touch', clientX: 300, clientY: 50 });

    expect(onCameraChange).toHaveBeenCalledWith({ focalPoint: { x: 75, y: 25 }, zoom: 1.8 });

    // Re-render zoomed in and double-tap again -> resets to 1.0x
    onCameraChange.mockClear();
    rerender(
      <StageTouchOverlay
        characters={[charA]}
        selectedCharId={null}
        onSelectCharacter={vi.fn()}
        camera={{ focalPoint: { x: 75, y: 25 }, zoom: 1.8 }}
        onCameraChange={onCameraChange}
      />
    );

    fireEvent.pointerDown(bg, { pointerId: 22, pointerType: 'touch', clientX: 200, clientY: 100 });
    fireEvent.pointerUp(bg, { pointerId: 22, pointerType: 'touch', clientX: 200, clientY: 100 });
    fireEvent.pointerDown(bg, { pointerId: 23, pointerType: 'touch', clientX: 200, clientY: 100 });
    fireEvent.pointerUp(bg, { pointerId: 23, pointerType: 'touch', clientX: 200, clientY: 100 });

    expect(onCameraChange).toHaveBeenCalledWith({ focalPoint: { x: 50, y: 50 }, zoom: 1.0 });
  });

  it('ContextualCharacterInspector applies modular-range-slider class for touch-friendly Android sliders', () => {
    render(
      <ContextualCharacterInspector
        character={charA}
        onClose={vi.fn()}
        onToggleVisibility={vi.fn()}
        onScaleChange={vi.fn()}
        onLayerChange={vi.fn()}
        onToggleMirror={vi.fn()}
      />
    );
    const slider = screen.getByLabelText('Deslizador de tamaño');
    expect(slider.className).toContain('modular-range-slider');
  });

  it('SummonCharacterModal avoids intrusive mobile autoFocus and uses touch-friendly stage-fx-pill on Sumar', () => {
    render(
      <SummonCharacterModal
        isOpen={true}
        characters={campaignChars}
        onSummon={vi.fn()}
        onClose={vi.fn()}
      />
    );
    const searchInput = screen.getByPlaceholderText('Buscar por nombre o rol…');
    expect(document.activeElement).not.toBe(searchInput);
    const addBtn = screen.getByTestId('summon-keep-open-camp-a');
    expect(addBtn.className).toContain('stage-fx-pill');
  });
});
