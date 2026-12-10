import 'fake-indexeddb/auto';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { PlayerDisplay } from './PlayerDisplay';
import { getPreferredDeviceRole, setPreferredDeviceRole } from '../../services/deviceRolePreference';
import { recordRoomVisit } from '../../services/roomHistoryService';
import { Lobby } from '../lobby/Lobby';
import * as Tooltip from '@radix-ui/react-tooltip';
import { MasterHeader, type MasterHeaderProps } from '../master/controller/MasterHeader';
import type { DisplayState } from '../../types';

vi.mock('../../services/peerService', () => ({
  peerService: {
    initDisplay: vi.fn(async (code?: string) => code || 'VP-TAB1'),
    initHost: vi.fn(async (code?: string) => code || 'VP-TAB1'),
    onMessage: vi.fn(() => () => {}),
    onStatusChange: vi.fn(() => () => {}),
    onLatencyChange: vi.fn(() => () => {}),
    send: vi.fn(),
    disconnect: vi.fn(),
    getRoomCode: vi.fn(() => 'VP-TAB1'),
    isChaosActive: vi.fn(() => false),
  },
}));

vi.mock('../../services/soundEngine', () => ({
  soundEngine: {
    unlockAudio: vi.fn(async () => false),
    isUnlocked: vi.fn(() => false),
    playSynth: vi.fn(),
    stopAll: vi.fn(),
    setAmbient: vi.fn(),
    setVolume: vi.fn(),
    setAmbientLayer: vi.fn(),
    stopAmbientLayer: vi.fn(),
    applyAmbientLayer: vi.fn(),
    setDucking: vi.fn(),
  },
}));

describe('Tablet-as-Display Mode (Rotate 180, Table Lock, Discreet Audio Pill)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('supports Rotate 180 with localStorage persistence, Table Lock with triple-tap unlock, and dismissible audio pill', () => {
    render(<PlayerDisplay initialRoomCode="VP-TAB1" />);

    const root = screen.getByTestId('player-display-root');
    expect(root.getAttribute('data-rotated-180')).toBe('false');
    expect(root.getAttribute('data-table-locked')).toBe('false');

    // 1. Discreet corner audio pill can be dismissed without blocking the map
    expect(screen.getByTestId('display-audio-unlock-pill')).toBeTruthy();
    fireEvent.click(screen.getByTestId('display-audio-dismiss-btn'));
    expect(screen.queryByTestId('display-audio-unlock-pill')).toBeNull();

    // 2. Rotate 180 button flips the display and persists preference
    fireEvent.click(screen.getByTestId('display-rotate-180-btn'));
    expect(root.getAttribute('data-rotated-180')).toBe('true');
    expect(window.localStorage.getItem('vp_display_rotate_180')).toBe('1');

    // 3. Table Lock hides HUD and shows brief notice; triple-tap unlocks cleanly
    fireEvent.click(screen.getByTestId('display-table-lock-btn'));
    expect(root.getAttribute('data-table-locked')).toBe('true');
    expect(screen.getByTestId('display-table-lock-notice')).toBeTruthy();

    fireEvent.click(root);
    fireEvent.click(root);
    expect(root.getAttribute('data-table-locked')).toBe('true');

    fireEvent.click(root);
    expect(root.getAttribute('data-table-locked')).toBe('false');
  });

  it('supports dedicated tablet auto-open preference and 1-tap phone reconnect in Lobby', () => {
    recordRoomVisit({ roomCode: 'VP-TAB9', lastRole: 'master' });
    const onSelectRole = vi.fn();
    render(<Lobby onSelectRole={onSelectRole} />);

    // 1. Toggle dedicated tablet auto-display preference
    const toggle = screen.getByTestId('lobby-auto-display-toggle') as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    fireEvent.click(toggle);
    expect(getPreferredDeviceRole()).toBe('display');
    setPreferredDeviceRole('none');

    // 2. 1-tap reconnect button connects phone directly to last tablet room
    fireEvent.click(screen.getByTestId('lobby-quick-reconnect-master-btn'));
    expect(onSelectRole).toHaveBeenCalledWith('master', 'VP-TAB9');
  });

  it('MasterHeader shows tablet low-battery alert, En Tablet delivery badge, and remote rotate button', () => {
    const onToggleRemoteRotateTablet = vi.fn();
    const state: DisplayState = {
      sceneName: 'Bosque',
      backgroundUrl: '',
      characters: [],
      weather: 'none',
      weatherIntensity: 0.5,
      lighting: 'normal',
      locationBanner: { text: 'Bosque', visible: false },
      isBlackout: false,
      shakeTrigger: 0,
      lightningTrigger: 0,
      ambientAudioUrl: '',
      ambientPlaying: false,
      ambientVolume: 0.5,
      lastSfx: null,
      combatState: { isActive: false, round: 1, currentTurnIndex: 0, combatants: [] },
    };

    const props: MasterHeaderProps = {
      campaign: null,
      roomCode: 'VP-TAB9',
      connectionStatus: 'connected',
      latencyMs: 14,
      onToggleRemoteRotateTablet,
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
      liveState: state,
      stagedState: state,
      activeDisplay: state,
      currentScene: null,
      mesaTelemetry: {
        batteryLevel: 0.12,
        batteryCharging: false,
        appliedSceneName: 'Bosque',
      },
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
        <MasterHeader {...props} />
      </Tooltip.Provider>
    );

    expect(screen.getByTestId('tablet-low-battery-pill').textContent).toContain('Tablet 12%');
    expect(screen.getByTestId('tablet-delivery-status').textContent).toContain('En Tablet');
    fireEvent.click(screen.getByTestId('header-remote-rotate-tablet-btn'));
    expect(onToggleRemoteRotateTablet).toHaveBeenCalledTimes(1);
  });
});
