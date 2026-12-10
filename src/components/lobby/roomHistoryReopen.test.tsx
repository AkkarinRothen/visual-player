import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { Lobby } from './Lobby';
import { DisplayPairingOverlay } from '../display/DisplayPairingOverlay';
import { clearRoomHistory, normalizeRoomCode, recordRoomVisit } from '../../services/roomHistoryService';

vi.mock('../../services/sessionRecovery', () => ({
  sessionRecoveryService: {
    getPendingRecovery: vi.fn().mockResolvedValue(null),
    clearRecovery: vi.fn(),
  },
}));

vi.mock('../../db', () => ({
  getLatestCheckpoints: vi.fn().mockResolvedValue([]),
}));

describe('Display Room Reopen & Room History Flows', () => {
  beforeEach(() => {
    clearRoomHistory();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    cleanup();
  });

  it('Lobby lets user reopen last display room, enter a custom display PIN, and use room history', () => {
    recordRoomVisit({
      roomCode: 'VP-QWDX',
      lastRole: 'display',
      lastSceneName: 'Ruinas de la Torre Quebrada',
      timestamp: Date.now() - 60000,
    });

    const onSelectRole = vi.fn();
    render(<Lobby onSelectRole={onSelectRole} />);

    // 1. Reabrir última sala button
    fireEvent.click(screen.getByTestId('lobby-reopen-last-display-btn'));
    expect(onSelectRole).toHaveBeenCalledWith('display', 'VP-QWDX');

    // 2. Manual Display PIN input
    const input = screen.getByLabelText('Reabrir pantalla con código de sala');
    fireEvent.change(input, { target: { value: 'ab12' } });
    fireEvent.click(screen.getByTestId('lobby-reopen-display-submit'));
    expect(onSelectRole).toHaveBeenCalledWith('display', 'VP-AB12');

    // 3. Room history section
    expect(screen.getByTestId('lobby-room-history')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Abrir Pantalla/i }));
    expect(onSelectRole).toHaveBeenCalledWith('display', 'VP-QWDX');

    fireEvent.click(screen.getByRole('button', { name: /Conectar Control/i }));
    expect(onSelectRole).toHaveBeenCalledWith('master', 'VP-QWDX');

    // 4. Remove from history
    fireEvent.click(screen.getByLabelText('Quitar sala VP-QWDX del historial'));
    expect(screen.queryByTestId('lobby-room-history')).toBeNull();
  });

  it('DisplayPairingOverlay lets user switch to a previous room code live', () => {
    recordRoomVisit({
      roomCode: 'VP-OLD1',
      lastRole: 'display',
      timestamp: Date.now() - 120000,
    });

    const onSwitchRoomCode = vi.fn();
    render(
      <DisplayPairingOverlay
        isVisible={true}
        roomCode="VP-NEW9"
        pairingInfo={{ phase: 'IDLE_WAITING', message: 'Esperando', progressPercent: 0 }}
        onMinimize={vi.fn()}
        onSwitchRoomCode={onSwitchRoomCode}
      />
    );

    fireEvent.click(screen.getByTestId('display-reopen-code-toggle'));
    fireEvent.click(screen.getByRole('button', { name: 'VP-OLD1' }));
    expect(onSwitchRoomCode).toHaveBeenCalledWith('VP-OLD1');
  });

  it('normalizes room PINs flexibly and copies PIN on 1 tap in DisplayPairingOverlay', async () => {
    expect(normalizeRoomCode('3uvx')).toBe('VP-3UVX');
    expect(normalizeRoomCode('VP3UVX')).toBe('VP-3UVX');
    expect(normalizeRoomCode('  vp 3uvx  ')).toBe('VP-3UVX');
    expect(normalizeRoomCode('vp-3uvx')).toBe('VP-3UVX');

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(
      <DisplayPairingOverlay
        isVisible={true}
        roomCode="VP-3UVX"
        pairingInfo={{ phase: 'IDLE_WAITING', message: 'Esperando', progressPercent: 0 }}
        onMinimize={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTestId('display-pairing-copy-pin-btn'));
    expect(writeText).toHaveBeenCalledWith('VP-3UVX');
  });
});
