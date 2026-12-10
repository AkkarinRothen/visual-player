import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { DisplayState } from '../types';
import { ASSET_REF_PREFIX, syncAssetDeduplicator } from './syncAssetDeduplicator';
import { DisplayCommandExecutor } from './displayCommandExecutor';
import { SessionCommandBus } from './sessionCommandBus';
import { CommandReceiptStore } from './commandReceiptStore';
import { createVersionedMessage } from '../domain/protocol/protocolEngine';

type Listener = (...args: any[]) => void;

const { MockDataConnection, MockPeer, createdPeers } = vi.hoisted(() => {
  class MockDataConnection {
    public peer: string;
    public open = false;
    public sent: any[] = [];
    public peerConnection?: any;
    private listeners = new Map<string, Listener[]>();

    constructor(peer: string) {
      this.peer = peer;
    }

    on(event: string, fn: Listener) {
      const arr = this.listeners.get(event) || [];
      arr.push(fn);
      this.listeners.set(event, arr);
      return this;
    }

    emit(event: string, ...args: any[]) {
      if (event === 'open') this.open = true;
      if (event === 'close') this.open = false;
      (this.listeners.get(event) || []).forEach((fn) => fn(...args));
    }

    send(data: any) {
      this.sent.push(data);
    }

    close() {
      this.open = false;
    }
  }

  const createdPeers: MockPeer[] = [];

  class MockPeer {
    public id: string;
    public destroyed = false;
    public disconnected = false;
    public outgoingConnections: MockDataConnection[] = [];
    private listeners = new Map<string, Listener[]>();

    constructor(idOrOpts?: any) {
      this.id = typeof idOrOpts === 'string' ? idOrOpts : `mock-master-${createdPeers.length + 1}`;
      createdPeers.push(this);
    }

    on(event: string, fn: Listener) {
      const arr = this.listeners.get(event) || [];
      arr.push(fn);
      this.listeners.set(event, arr);
      return this;
    }

    emit(event: string, ...args: any[]) {
      (this.listeners.get(event) || []).forEach((fn) => fn(...args));
    }

    connect(targetPeerId: string) {
      const conn = new MockDataConnection(targetPeerId);
      this.outgoingConnections.push(conn);
      return conn;
    }

    reconnect() {
      this.disconnected = false;
    }

    destroy() {
      this.destroyed = true;
    }
  }

  return { MockDataConnection, MockPeer, createdPeers };
});

vi.mock('peerjs', () => ({
  default: MockPeer,
}));

vi.mock('./iceConfig', () => ({
  getIceConfiguration: vi.fn().mockResolvedValue({ iceServers: [] }),
  acquireServerSessionToken: vi.fn().mockResolvedValue(null),
  startTurnRenewalWatcher: vi.fn().mockReturnValue(() => {}),
}));

const baseDisplayState: DisplayState = {
  sceneName: 'Taberna',
  backgroundUrl: 'data:image/png;base64,VALID_PREVIOUS_BG',
  fitMode: 'cover',
  characters: [
    {
      id: 'char-1',
      characterId: 'camp-1',
      name: 'Elena',
      avatarUrl: 'data:image/png;base64,VALID_PREVIOUS_AVATAR',
      position: 'center',
      normalizedX: 50,
      normalizedY: 20,
      scale: 1,
      zIndex: 10,
      isHidden: false,
    },
  ],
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
    turnTimerSeconds: 60,
    showTurnTimerToPlayers: true,
  },
};

describe('Connection Reliability & Race Condition Regression Suite', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    createdPeers.length = 0;
    syncAssetDeduplicator.resetAll();
  });

  afterEach(async () => {
    const { peerService } = await import('./peerService');
    peerService.destroy();
    vi.useRealTimers();
  });

  it('1. Master retries cleanly after peer-unavailable without deadlocking on activeConnectPromise', async () => {
    const { peerService } = await import('./peerService');

    void peerService.connectAsMaster('VP-TEST');
    await vi.advanceTimersByTimeAsync(10);
    expect(createdPeers).toHaveLength(1);

    // First attempt: Tablet has not opened room yet -> peer-unavailable
    createdPeers[0].emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer' });
    expect(peerService.getStatus()).toBe('connecting');

    // Wait 2.5s for scheduled reconnect -> must create a fresh Peer (not deadlock on old promise)
    await vi.advanceTimersByTimeAsync(2600);
    expect(createdPeers).toHaveLength(2);

    // Second attempt succeeds
    createdPeers[1].emit('open', 'mock-master-2');
    expect(createdPeers[1].outgoingConnections).toHaveLength(1);
    createdPeers[1].outgoingConnections[0].emit('open');
    expect(peerService.getStatus()).toBe('connected');
  });

  it('2. Display retries cleanly after unavailable-id without deadlocking on activeConnectPromise', async () => {
    const { peerService } = await import('./peerService');

    void peerService.initDisplay('VP-BUSY');
    await vi.advanceTimersByTimeAsync(10);
    expect(createdPeers).toHaveLength(1);

    // First attempt: signaling server still holds old room ID -> unavailable-id
    createdPeers[0].emit('error', { type: 'unavailable-id', message: 'ID is taken' });
    expect(peerService.getStatus()).toBe('connecting');

    // Wait 1.5s for scheduled retry -> must create a fresh Peer
    await vi.advanceTimersByTimeAsync(1600);
    expect(createdPeers).toHaveLength(2);

    createdPeers[1].emit('open', 'visual-player-VP-BUSY');
    expect(peerService.getStatus()).toBe('disconnected'); // Ready and waiting for Master
  });

  it('3. Display ignores stale close event from replaced Master connection (no false disconnect)', async () => {
    const { peerService } = await import('./peerService');

    const initPromise = peerService.initDisplay('VP-RACE');
    await vi.advanceTimersByTimeAsync(10);
    const displayPeer = createdPeers[0];
    displayPeer.emit('open', 'visual-player-VP-RACE');
    await initPromise;

    const oldConn = new MockDataConnection('master-phone-1');
    displayPeer.emit('connection', oldConn);
    oldConn.emit('open');
    expect(peerService.getStatus()).toBe('connected');

    // Same Master reconnects with a newer DataConnection before oldConn's close event fires
    const newConn = new MockDataConnection('master-phone-1');
    displayPeer.emit('connection', newConn);
    newConn.emit('open');
    expect(peerService.getStatus()).toBe('connected');

    // Late close event from oldConn must NOT delete newConn or flip Display to disconnected
    oldConn.emit('close');
    expect(peerService.getStatus()).toBe('connected');
  });

  it('4. destroy() clears pending networkDebounceTimer so exiting to Lobby never spawns a ghost peer', async () => {
    const { peerService } = await import('./peerService');

    void peerService.initDisplay('VP-EXIT');
    await vi.advanceTimersByTimeAsync(10);
    expect(createdPeers).toHaveLength(1);

    // Trigger a network transition that schedules a 500ms reconnect debounce
    peerService.handleNetworkTransition({
      connected: true,
      validated: true,
      transport: 'wifi',
      networkEpoch: 'epoch-ghost-test',
    });

    // User exits to Lobby immediately
    peerService.destroy();
    await vi.advanceTimersByTimeAsync(1000);

    // No second peer should ever be created after destroy()
    expect(createdPeers).toHaveLength(1);
    expect(peerService.getStatus()).toBe('disconnected');
  });

  it('5. DisplayCommandExecutor requests cache reset and never commits raw __VP_ASSET_REF__ tokens on cache miss', async () => {
    const executor = new DisplayCommandExecutor();
    executor.setSessionContext('VP-CACHE', 1);

    let committed: DisplayState = baseDisplayState;
    const sentMessages: any[] = [];

    const incomingMsg = createVersionedMessage(
      'FULL_STATE',
      {
        ...baseDisplayState,
        sceneName: 'Cueva',
        backgroundUrl: `${ASSET_REF_PREFIX}vp-missing-bg`,
        characters: [
          {
            ...baseDisplayState.characters[0],
            avatarUrl: `${ASSET_REF_PREFIX}vp-missing-avatar`,
          },
        ],
      },
      { commandId: 'cmd-miss-1', sessionId: 'VP-CACHE', connectionEpoch: 1 }
    );

    await executor.enqueueCommand(incomingMsg, {
      getCurrentState: () => committed,
      onCommitState: (next) => {
        committed = next;
      },
      transportSend: (msg) => {
        sentMessages.push(msg);
      },
    });

    // 1. Requested full state with explicit resetAssetCache: true
    const resetReq = sentMessages.find((m) => m.type === 'REQUEST_FULL_STATE');
    expect(resetReq).toBeTruthy();
    expect(resetReq.payload?.resetAssetCache).toBe(true);

    // 2. Preserved previous valid URLs instead of rendering broken __VP_ASSET_REF__ strings
    expect(committed.backgroundUrl).toBe('data:image/png;base64,VALID_PREVIOUS_BG');
    expect(committed.characters[0].avatarUrl).toBe('data:image/png;base64,VALID_PREVIOUS_AVATAR');
  });

  it('6. SessionCommandBus preserves batteryLevel and appliedSceneName across COMMAND_RESULT updates', () => {
    const handlers: Array<(msg: unknown) => void> = [];
    const mockTransport = {
      send: vi.fn(),
      onMessage: (h: (msg: unknown) => void) => {
        handlers.push(h);
        return () => {};
      },
      getStatus: () => 'connected',
    };

    const bus = new SessionCommandBus(
      { sessionId: 'VP-TEL', transport: mockTransport },
      new CommandReceiptStore()
    );

    // Tablet reports battery & scene via MESA_VIEWPORT_CHANGED
    handlers.forEach((h) =>
      h({
        type: 'MESA_VIEWPORT_CHANGED',
        payload: {
          viewport: { width: 1920, height: 1200, aspectRatio: 1.6, isFullscreen: true },
          batteryLevel: 0.12,
          batteryCharging: false,
          appliedSceneName: 'Mazmorra',
        },
      })
    );

    // Next COMMAND_RESULT arrives without battery fields
    handlers.forEach((h) =>
      h({
        type: 'COMMAND_RESULT',
        payload: {
          commandId: 'cmd-1',
          status: 'applied',
          revision: 5,
          checksum: 'abc',
          appliedAt: Date.now(),
          sessionId: 'VP-TEL',
        },
      })
    );

    const telemetry = bus.getMesaTelemetry();
    expect(telemetry?.batteryLevel).toBe(0.12);
    expect(telemetry?.batteryCharging).toBe(false);
    expect(telemetry?.appliedSceneName).toBe('Mazmorra');
    expect(telemetry?.lastAppliedRevision).toBe(5);
  });

  it('7. useMasterConnection waits for REQUEST_FULL_STATE handshake to avoid duplicate un-deduplicated FULL_STATE', async () => {
    const { peerService } = await import('./peerService');
    const { useMasterConnection } = await import('../hooks/useMasterConnection');
    const onFullStateRequested = vi.fn();

    renderHook(() =>
      useMasterConnection({
        initialRoomCode: 'VP-SYNC',
        onFullStateRequested,
      })
    );

    await vi.advanceTimersByTimeAsync(10);
    const masterPeer = createdPeers[0];
    masterPeer.emit('open', 'mock-master-sync');
    const conn = masterPeer.outgoingConnections[0];

    act(() => {
      conn.emit('open');
    });

    // Immediately after open, should NOT blast a duplicate FULL_STATE yet (waiting 350ms for Display's hashes)
    expect(onFullStateRequested).not.toHaveBeenCalled();

    // Display sends REQUEST_FULL_STATE with cached hashes 40ms later
    await vi.advanceTimersByTimeAsync(40);
    act(() => {
      conn.emit(
        'data',
        createVersionedMessage('REQUEST_FULL_STATE', {
          knownAssetHashes: ['vp-cached-hash-1'],
        })
      );
    });

    expect(onFullStateRequested).toHaveBeenCalledTimes(1);

    // Advance past the 350ms fallback window -> fallback was cancelled, so still ONLY 1 sync!
    await vi.advanceTimersByTimeAsync(500);
    expect(onFullStateRequested).toHaveBeenCalledTimes(1);
  });

  it('8. Display stays ready (isDisplayReady=true) when Master exits so Master can re-enter the same room cleanly', async () => {
    const { peerService } = await import('./peerService');

    const initPromise = peerService.initDisplay('VP-REJOIN');
    await vi.advanceTimersByTimeAsync(10);
    const displayPeer = createdPeers[0];
    displayPeer.emit('open', 'visual-player-VP-REJOIN');
    await initPromise;

    expect(peerService.isDisplayReady()).toBe(true);
    expect(peerService.getStatus()).toBe('disconnected');

    // First phone session connects
    const firstMasterConn = new MockDataConnection('phone-session-1');
    displayPeer.emit('connection', firstMasterConn);
    firstMasterConn.emit('open');
    expect(peerService.getStatus()).toBe('connected');

    // Phone exits session -> Display returns to waiting ('disconnected') while Peer stays alive & ready
    firstMasterConn.emit('close');
    expect(peerService.getStatus()).toBe('disconnected');
    expect(peerService.isDisplayReady()).toBe(true);
    expect(displayPeer.destroyed).toBe(false);
    expect(createdPeers).toHaveLength(1);

    // Phone re-enters the same room with a new Peer ID -> connects immediately on first try
    const secondMasterConn = new MockDataConnection('phone-session-2');
    displayPeer.emit('connection', secondMasterConn);
    secondMasterConn.emit('open');
    expect(peerService.getStatus()).toBe('connected');
    expect(createdPeers).toHaveLength(1);
  });

  it('9. Master recovers from a silently stalled WebRTC handshake after 10s timeout instead of staying stuck in connecting', async () => {
    const { peerService } = await import('./peerService');

    void peerService.connectAsMaster('VP-HANG');
    await vi.advanceTimersByTimeAsync(10);
    expect(createdPeers).toHaveLength(1);

    // First Peer opens signaling and calls peer.connect(), but ICE/NAT stalls silently (never fires open or error)
    createdPeers[0].emit('open', 'mock-master-hang-1');
    expect(createdPeers[0].outgoingConnections).toHaveLength(1);
    expect(peerService.getStatus()).toBe('connecting');

    // After 10s handshake timeout + 1.2s retry delay, PeerService must spawn a fresh Peer and retry
    await vi.advanceTimersByTimeAsync(11500);
    expect(createdPeers).toHaveLength(2);

    // Second attempt opens cleanly
    createdPeers[1].emit('open', 'mock-master-hang-2');
    createdPeers[1].outgoingConnections[0].emit('open');
    expect(peerService.getStatus()).toBe('connected');
  });

  it('10. Display detects silent ICE failed immediately and stays ready for Master rejoin', async () => {
    const { peerService } = await import('./peerService');

    const initPromise = peerService.initDisplay('VP-ICE-D');
    await vi.advanceTimersByTimeAsync(10);
    const displayPeer = createdPeers[0];
    displayPeer.emit('open', 'visual-player-VP-ICE-D');
    await initPromise;

    const iceListeners: Array<() => void> = [];
    const mockPc = {
      iceConnectionState: 'connected',
      addEventListener: (ev: string, fn: () => void) => {
        if (ev === 'iceconnectionstatechange') iceListeners.push(fn);
      },
      getStats: vi.fn().mockResolvedValue(new Map()),
    };

    const masterConn = new MockDataConnection('phone-ice-1');
    masterConn.peerConnection = mockPc;
    displayPeer.emit('connection', masterConn);
    masterConn.emit('open');
    expect(peerService.getStatus()).toBe('connected');

    // Phone goes into Airplane mode: ICE transitions to 'failed' without sending close
    mockPc.iceConnectionState = 'failed';
    iceListeners.forEach((fn) => fn());

    expect(peerService.getStatus()).toBe('disconnected');
    expect(peerService.isDisplayReady()).toBe(true);
    expect(displayPeer.destroyed).toBe(false);
  });

  it('11. Master triggers immediate recovery when ICE transitions to failed', async () => {
    const { peerService } = await import('./peerService');

    void peerService.connectAsMaster('VP-ICE-M');
    await vi.advanceTimersByTimeAsync(10);
    const peer1 = createdPeers[0];
    peer1.emit('open', 'mock-master-ice-1');
    const conn1 = peer1.outgoingConnections[0];

    const iceListeners: Array<() => void> = [];
    const mockPc = {
      iceConnectionState: 'connected',
      addEventListener: (ev: string, fn: () => void) => {
        if (ev === 'iceconnectionstatechange') iceListeners.push(fn);
      },
      getStats: vi.fn().mockResolvedValue(new Map()),
    };
    conn1.peerConnection = mockPc;
    conn1.emit('open');
    expect(peerService.getStatus()).toBe('connected');

    // ICE fails silently -> Master must immediately recover with a fresh Peer after 350ms debounce
    mockPc.iceConnectionState = 'failed';
    iceListeners.forEach((fn) => fn());
    expect(peerService.getStatus()).toBe('disconnected');

    await vi.advanceTimersByTimeAsync(500);
    expect(createdPeers).toHaveLength(2);
  });

  it('12. Display re-initializes room if signaling peer.reconnect() remains disconnected after 4s', async () => {
    const { peerService } = await import('./peerService');

    const initPromise = peerService.initDisplay('VP-DOZE');
    await vi.advanceTimersByTimeAsync(10);
    const peer1 = createdPeers[0];
    peer1.emit('open', 'visual-player-VP-DOZE');
    await initPromise;

    // Simulate PeerJS signaling disconnect where peer.reconnect() fails silently (stays disconnected=true)
    peer1.disconnected = true;
    peer1.reconnect = () => {
      // Stays disconnected
    };
    peer1.emit('disconnected');

    await vi.advanceTimersByTimeAsync(4100);
    expect(createdPeers).toHaveLength(2);
  });

  it('13. Master transitions cleanly to disconnected (not stuck in connecting) when max reconnect attempts exhaust', async () => {
    const { peerService } = await import('./peerService');

    void peerService.connectAsMaster('VP-DEAD');
    await vi.advanceTimersByTimeAsync(10);

    // Exhaust all 10 peer-unavailable retries
    for (let i = 0; i < 11; i++) {
      const latestPeer = createdPeers[createdPeers.length - 1];
      latestPeer.emit('error', { type: 'peer-unavailable', message: 'Not open' });
      await vi.advanceTimersByTimeAsync(2600);
    }

    expect(peerService.getStatus()).toBe('disconnected');
  });
});
