import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { MasterHeader, type MasterHeaderProps } from './MasterHeader';
import type { DisplayState } from '../../../types';

afterEach(() => {
  cleanup();
});

const baseDisplayState: DisplayState = {
  sceneName: 'Taberna del Dragón',
  backgroundUrl: '',
  characters: [],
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

const baseProps: MasterHeaderProps = {
  campaign: null,
  roomCode: 'VP-TEST',
  connectionStatus: 'connected',
  latencyMs: 18,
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
  liveState: baseDisplayState,
  stagedState: baseDisplayState,
  activeDisplay: baseDisplayState,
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

describe('MasterHeader layout deduplication', () => {
  it('hides duplicate LiveMiniPreview and quick-actions-bar when requested', () => {
    const { container } = render(
      <Tooltip.Provider>
        <MasterHeader {...baseProps} hideMiniPreview={true} hideQuickActionsBar={true} />
      </Tooltip.Provider>
    );

    expect(container.querySelector('.quick-actions-bar')).toBeNull();
    expect(screen.queryByText('Blackout (Pánico)')).toBeNull();
    expect(screen.getByText('Sesión')).toBeTruthy();
  });

  it('keeps quick-actions-bar visible when hideQuickActionsBar is false', () => {
    const { container } = render(
      <Tooltip.Provider>
        <MasterHeader {...baseProps} hideMiniPreview={false} hideQuickActionsBar={false} />
      </Tooltip.Provider>
    );

    expect(container.querySelector('.quick-actions-bar')).not.toBeNull();
    expect(screen.getByText('Blackout (Pánico)')).toBeTruthy();
  });

  it('renders Simple/Completo switcher and streamlines tabs when isSimpleMode is true', () => {
    const onChangeComplexityMode = vi.fn();
    render(
      <Tooltip.Provider>
        <MasterHeader
          {...baseProps}
          isSimpleMode={true}
          onChangeComplexityMode={onChangeComplexityMode}
        />
      </Tooltip.Provider>
    );

    expect(screen.getByTestId('complexity-mode-switcher')).toBeTruthy();
    expect(screen.getByText('Mapas y Personajes')).toBeTruthy();
    expect(screen.getByText('Campañas')).toBeTruthy();
    expect(screen.queryByText('Combate')).toBeNull();
    expect(screen.queryByText('Momentos')).toBeNull();
    expect(screen.queryByText('Notas')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Completo/i }));
    expect(onChangeComplexityMode).toHaveBeenCalledWith('full');
  });
});
