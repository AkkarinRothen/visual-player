import 'fake-indexeddb/auto';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, waitFor } from '@testing-library/react';
import type { ConnectionStatus } from '../../types';

// A Mesa that opens its room normally. The status listener fires right away, before the
// room exists, exactly like the real peerService does.
const fake = vi.hoisted(() => {
  const state = { ready: false, listeners: new Set<(s: ConnectionStatus) => void>() };
  return {
    state,
    peerService: {
      initDisplay: vi.fn(async (code?: string) => {
        await new Promise((r) => setTimeout(r, 50));
        state.ready = true;
        state.listeners.forEach((fn) => fn('disconnected'));
        return code || 'VP-TAB1';
      }),
      isDisplayReady: vi.fn(() => state.ready),
      onMessage: vi.fn(() => () => {}),
      onStatusChange: vi.fn((fn: (s: ConnectionStatus) => void) => {
        state.listeners.add(fn);
        fn('disconnected');
        return () => state.listeners.delete(fn);
      }),
      send: vi.fn(),
      destroy: vi.fn(() => {
        state.ready = false;
      }),
      getMyId: vi.fn(() => 'mesa'),
    },
  };
});

vi.mock('../../services/peerService', () => ({ peerService: fake.peerService }));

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

import { PlayerDisplay } from './PlayerDisplay';

describe('Mesa: primera apertura de la sala', () => {
  afterEach(() => cleanup());

  it('no vuelve a crear la sala cuando ya quedó abierta esperando al Master', async () => {
    render(<PlayerDisplay initialRoomCode="VP-TAB1" />);
    await waitFor(() => expect(fake.state.ready).toBe(true));

    // The first auto-reconnect would have fired after about 1 to 1.25 s.
    await new Promise((r) => setTimeout(r, 1800));

    expect(fake.peerService.initDisplay).toHaveBeenCalledTimes(1);
    expect(fake.state.ready).toBe(true);
  });
});
