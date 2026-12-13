import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ConnectionStatus } from '../types';

const { peer } = vi.hoisted(() => ({
  peer: {
    status: 'disconnected' as ConnectionStatus,
    listeners: new Set<(status: ConnectionStatus) => void>(),
  },
}));

vi.mock('../services/peerService', () => ({
  peerService: {
    getStatus: () => peer.status,
    onStatusChange: (handler: (status: ConnectionStatus) => void) => {
      peer.listeners.add(handler);
      handler(peer.status);
      return () => peer.listeners.delete(handler);
    },
    onMessage: () => () => {},
    connectAsMaster: vi.fn(async () => {}),
    send: vi.fn(),
    destroy: vi.fn(),
  },
}));

vi.mock('../services/iceConfig', () => ({
  // The token request is still pending: the real connection attempt has not started yet
  acquireServerSessionToken: () => new Promise(() => {}),
  startTurnRenewalWatcher: () => () => {},
}));

import { useMasterConnection } from './useMasterConnection';

const emit = (status: ConnectionStatus) =>
  act(() => {
    peer.status = status;
    peer.listeners.forEach((listener) => listener(status));
  });

afterEach(() => {
  cleanup();
  peer.listeners.clear();
  peer.status = 'disconnected';
});

describe('useMasterConnection initial status', () => {
  it('reports "connecting" instead of "disconnected" while joining a room', () => {
    const { result } = renderHook(() =>
      useMasterConnection({ initialRoomCode: 'VP-TEST', pairingSecret: 's' })
    );
    expect(result.current.connectionStatus).toBe('connecting');

    emit('connected');
    expect(result.current.connectionStatus).toBe('connected');
  });

  it('still reports a real disconnection', () => {
    const { result } = renderHook(() =>
      useMasterConnection({ initialRoomCode: 'VP-TEST', pairingSecret: 's' })
    );
    emit('connected');
    emit('disconnected');
    expect(result.current.connectionStatus).toBe('disconnected');
  });

  it('stays "disconnected" when there is no room to join', () => {
    const { result } = renderHook(() => useMasterConnection());
    expect(result.current.connectionStatus).toBe('disconnected');
  });
});
