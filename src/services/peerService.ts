import Peer, { type DataConnection } from 'peerjs';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import type { ConnectionStatus, SyncMessage } from '../types';
import type {
  AckPayload,
  SyncMessageType,
  VersionedSyncMessage,
} from '../domain/protocol/types';
import {
  createVersionedMessage,
  validateIncomingMessage,
  MessageDeduplicator,
  SequenceTracker,
} from '../domain/protocol/protocolEngine';
import { ReliableDeliveryQueue } from '../domain/protocol/reliableQueue';
import { type ChaosConfig, DEFAULT_CHAOS_CONFIG } from '../domain/protocol/transport';
import { getIceConfiguration } from './iceConfig';
import { getPeerServerOptions } from './peerServerConfig';
import { iceTelemetry, type IceTelemetrySnapshot } from './iceTelemetry';
import { connectionDiagnostics } from './connectionDiagnostics';
import { connectivityStateMachine } from './connectivityStateMachine';
import { syncAssetDeduplicator } from './syncAssetDeduplicator';

import { getPlatformBridge } from '../platform';
import type { NetworkStatusInfo } from '../platform/types';

export type MessageHandler = (msg: SyncMessage | VersionedSyncMessage) => void;
export type StatusHandler = (status: ConnectionStatus, peerId?: string, latencyMs?: number) => void;

class PeerService {
  private peer: Peer | null = null;
  private connection: DataConnection | null = null;
  private connections: Map<string, DataConnection> = new Map();
  private messageListeners: Set<MessageHandler> = new Set();
  private statusListeners: Set<StatusHandler> = new Set();
  private status: ConnectionStatus = 'disconnected';
  private currentRoomId: string = '';
  private isDisplayRole: boolean = false;
  private pingInterval: number | null = null;
  private lastPingSentAt: number = 0;
  private lastInboundActivityAt: number = 0;
  private latencyMs: number = 0;
  private reconnectTimeout: number | null = null;
  private connectHandshakeTimeout: number | null = null;
  private signalingVerifyTimeout: number | null = null;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 10;
  private readonly heartbeatTimeoutMs: number = 16000;
  private readonly displayIceDisconnectGraceMs: number = 12000;
  private readonly connectHandshakeTimeoutMs: number = 10000;

  // Anti-Storm & Single-Flight State
  private connectionGeneration: number = 0;
  private isIntentionalDestroy: boolean = false;
  private activeConnectPromise: Promise<any> | null = null;
  private unavailableIdRetries: number = 0;
  private maxUnavailableIdRetries: number = 10;

  // Native Network Transition Tracking
  private lastObservedNetworkEpoch: string = '';
  private networkDebounceTimer: number | null = null;

  // WebRTC ICE / TURN Configuration
  private forceRelayOnly: boolean = false;
  private connectionEpoch: number = Date.now();

  // Protocol v1 Components
  private deduplicator: MessageDeduplicator = new MessageDeduplicator(100);
  private sequenceTracker: SequenceTracker = new SequenceTracker();
  private reliableQueue: ReliableDeliveryQueue;

  // Dev Chaos Simulation Config
  private chaosConfig: ChaosConfig = { ...DEFAULT_CHAOS_CONFIG };

  constructor() {
    this.reliableQueue = new ReliableDeliveryQueue((msg) => this.sendRaw(msg));
    this.initNetworkObserver();
  }

  private initNetworkObserver() {
    try {
      getPlatformBridge().network.onNetworkChange((status) => {
        this.handleNetworkTransition(status);
      });
    } catch {
      // Graceful fallback if platform bridge is not yet initialized
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.triggerImmediateRecovery('browser_online');
      });
      // Release PeerJS signaling room ID cleanly on tab/app close so reopening the same PIN works immediately
      const releaseOnUnload = () => {
        if (this.peer && !this.peer.destroyed) {
          try {
            this.isIntentionalDestroy = true;
            this.peer.destroy();
          } catch {
            // Ignore teardown errors on unload
          }
        }
      };
      window.addEventListener('pagehide', releaseOnUnload);
      window.addEventListener('beforeunload', releaseOnUnload);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          this.handleAppForegroundResume('visibility_resume');
        }
      });
    }

    if (Capacitor.isNativePlatform()) {
      try {
        void CapApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            this.handleAppForegroundResume('native_app_resume');
          } else {
            connectivityStateMachine.dispatch({ type: 'APP_BACKGROUND' });
          }
        });
      } catch {
        // Ignore if native App plugin is unavailable
      }
    }
  }

  private handleAppForegroundResume(reason: string) {
    connectivityStateMachine.dispatch({ type: 'APP_FOREGROUND' });
    if (!this.currentRoomId || this.isIntentionalDestroy) return;
    if (this.status === 'connected' && !this.isDisplayRole) {
      // Immediately probe link liveness on wake
      this.lastPingSentAt = Date.now();
      this.sendRaw(createVersionedMessage('PING', { timestamp: this.lastPingSentAt }));
    } else if (this.isDisplayRole && this.isDisplayReady()) {
      // Display peer is already open and waiting cleanly; no need to tear it down
      return;
    } else {
      this.triggerImmediateRecovery(reason);
    }
  }

  /**
   * Resets retry counters and immediately re-establishes connection when Wi-Fi returns or app wakes up.
   */
  public triggerImmediateRecovery(reason: string = 'manual') {
    if (!this.currentRoomId || this.isIntentionalDestroy) return;
    if (this.status === 'connected') return;

    this.reconnectAttempts = 0;
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.connectHandshakeTimeout) {
      clearTimeout(this.connectHandshakeTimeout);
      this.connectHandshakeTimeout = null;
    }
    if (this.signalingVerifyTimeout) {
      clearTimeout(this.signalingVerifyTimeout);
      this.signalingVerifyTimeout = null;
    }
    if (this.networkDebounceTimer) {
      clearTimeout(this.networkDebounceTimer);
      this.networkDebounceTimer = null;
    }
    this.activeConnectPromise = null;
    if (this.networkDebounceTimer) {
      clearTimeout(this.networkDebounceTimer);
    }

    connectionDiagnostics.logEvent('signaling', 'IMMEDIATE_RECOVERY_TRIGGERED', {
      reason,
      roomId: this.currentRoomId,
      role: this.isDisplayRole ? 'display' : 'master',
    });

    this.networkDebounceTimer = window.setTimeout(() => {
      if (this.isIntentionalDestroy || !this.currentRoomId || this.status === 'connected') return;
      if (this.isDisplayRole) {
        void this.initDisplay(this.currentRoomId);
      } else {
        void this.connectAsMaster(this.currentRoomId);
      }
    }, 350);
  }

  public handleNetworkTransition(status: NetworkStatusInfo) {
    if (!this.currentRoomId || this.isIntentionalDestroy) return;

    if (status.networkEpoch === this.lastObservedNetworkEpoch) return;
    this.lastObservedNetworkEpoch = status.networkEpoch;

    if (!status.connected || !status.validated) {
      console.warn(`[PeerService] Network lost or unvalidated (Transport: ${status.transport}). Transitioning to READ_ONLY.`);
      connectivityStateMachine.dispatch({ type: 'NETWORK_LOST' });
      return;
    }

    console.log(`[PeerService] Default network transition detected: ${status.transport} (Epoch: ${status.networkEpoch}). Re-establishing single-flight connection.`);
    connectionDiagnostics.logEvent('signaling', 'NETWORK_TRANSITION_RECOVERY', {
      epoch: status.networkEpoch,
      transport: status.transport,
      roomId: this.currentRoomId,
    });

    // Invalidate stale in-flight callbacks from dead network interface
    this.connectionGeneration++;

    if (this.networkDebounceTimer) {
      clearTimeout(this.networkDebounceTimer);
    }

    this.networkDebounceTimer = window.setTimeout(() => {
      this.networkDebounceTimer = null;
      if (this.isIntentionalDestroy || !this.currentRoomId) return;
      if (this.isDisplayRole) {
        void this.initDisplay(this.currentRoomId);
      } else {
        void this.connectAsMaster(this.currentRoomId);
      }
    }, 500);
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  /**
   * True when Display's PeerJS signaling peer is open and ready to accept incoming Master connections.
   */
  public isDisplayReady(): boolean {
    return (
      this.isDisplayRole &&
      !this.isIntentionalDestroy &&
      Boolean(this.peer && !this.peer.destroyed && !this.peer.disconnected)
    );
  }

  public getRoomId(): string {
    return this.currentRoomId;
  }

  public getLatency(): number {
    return this.latencyMs;
  }

  public getConnectionEpoch(): number {
    return this.connectionEpoch;
  }

  public onMessage(handler: MessageHandler): () => void {
    this.messageListeners.add(handler);
    return () => this.messageListeners.delete(handler);
  }

  public onStatusChange(handler: StatusHandler): () => void {
    this.statusListeners.add(handler);
    handler(this.status, this.currentRoomId, this.latencyMs);
    return () => this.statusListeners.delete(handler);
  }

  private notifyStatus(status: ConnectionStatus, peerId?: string) {
    this.status = status;
    connectionDiagnostics.setStatus(status);
    this.statusListeners.forEach((fn) => fn(status, peerId || this.currentRoomId, this.latencyMs));
  }

  private notifyMessage(msg: SyncMessage | VersionedSyncMessage) {
    this.messageListeners.forEach((fn) => fn(msg));
  }

  public generateRoomCode(): string {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = 'VP-';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  public getFullPeerId(code: string): string {
    return `visual-player-${code.toUpperCase().trim()}`;
  }

  /**
   * Initialize DISPLAY mode (Tablet / Screen) with single-flight and generation control.
   */
  public async initDisplay(customCode?: string): Promise<string> {
    const roomCode = customCode || this.currentRoomId || this.generateRoomCode();

    if (this.activeConnectPromise && this.isDisplayRole && this.currentRoomId === roomCode) {
      return this.activeConnectPromise;
    }

    this.destroy();
    this.isIntentionalDestroy = false;
    this.connectionGeneration++;
    const currentGen = this.connectionGeneration;

    this.isDisplayRole = true;
    this.currentRoomId = roomCode;
    this.connectionEpoch = Date.now();
    const fullPeerId = this.getFullPeerId(roomCode);

    connectionDiagnostics.initSession('display', roomCode, fullPeerId);
    this.notifyStatus('connecting');

    this.activeConnectPromise = (async () => {
      const iceConfig = await getIceConfiguration({ forceRelay: this.forceRelayOnly });

      return new Promise<string>((resolve, reject) => {
        if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) {
          return reject(new Error('Aborted by newer connection generation'));
        }

        try {
          this.peer = new Peer(fullPeerId, {
            ...getPeerServerOptions(),
            debug: 1,
            config: iceConfig,
          });

          this.peer.on('open', (id) => {
            if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
            console.log('[PeerDisplay] Ready with ID:', id);
            this.reconnectAttempts = 0;
            this.unavailableIdRetries = 0;
            this.notifyStatus('disconnected');
            connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_CLOSED' });
            resolve(this.currentRoomId);
          });

          this.peer.on('connection', (conn) => {
            if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
            console.log('[PeerDisplay] Incoming connection from Master:', conn.peer);
            this.handleIncomingConnection(conn, currentGen);
          });

          this.peer.on('error', (err) => {
            if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
            console.error('[PeerDisplay] Peer error:', err);
            connectionDiagnostics.logEvent('error', 'PEER_ERROR', { type: err.type, message: err.message });

            if (err.type === 'unavailable-id') {
              if (this.unavailableIdRetries < this.maxUnavailableIdRetries) {
                this.unavailableIdRetries++;
                const retryDelayMs = this.unavailableIdRetries <= 3 ? 1500 : this.unavailableIdRetries <= 6 ? 2500 : 3500;
                console.log(`[PeerDisplay] Room ID busy, waiting for release (Attempt ${this.unavailableIdRetries}/${this.maxUnavailableIdRetries})...`);
                this.activeConnectPromise = null;
                this.notifyStatus('connecting');
                this.scheduleReconnect(() => {
                  void this.initDisplay(roomCode);
                }, currentGen, retryDelayMs);
              } else {
                console.warn('[PeerDisplay] Room ID persistently busy on signaling server.');
                this.activeConnectPromise = null;
                this.notifyStatus('error');
                connectivityStateMachine.dispatch({ type: 'NETWORK_LOST' });
                reject(err);
              }
            } else {
              this.activeConnectPromise = null;
              this.notifyStatus('error');
              this.scheduleReconnect(() => {
                void this.initDisplay(roomCode);
              }, currentGen);
            }
          });

          this.peer.on('disconnected', () => {
            if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
            console.warn('[PeerDisplay] Disconnected from signaling server, reconnecting...');
            connectionDiagnostics.logEvent('signaling', 'DISCONNECTED_SIGNALING', {});
            try {
              this.peer?.reconnect();
            } catch {
              // Fall through to verification timer
            }
            if (this.signalingVerifyTimeout) clearTimeout(this.signalingVerifyTimeout);
            this.signalingVerifyTimeout = window.setTimeout(() => {
              this.signalingVerifyTimeout = null;
              if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
              if (!this.peer || this.peer.destroyed || this.peer.disconnected) {
                console.warn('[PeerDisplay] Signaling reconnect stalled after 4s; re-initializing room...');
                this.activeConnectPromise = null;
                void this.initDisplay(roomCode);
              }
            }, 4000);
          });
        } catch (err) {
          this.notifyStatus('error');
          reject(err);
        }
      });
    })();

    try {
      const result = await this.activeConnectPromise;
      return result;
    } finally {
      this.activeConnectPromise = null;
    }
  }

  private handleIncomingConnection(conn: DataConnection, generation: number) {
    const existing = this.connections.get(conn.peer);
    if (existing) {
      existing.close();
    }

    this.connections.set(conn.peer, conn);

    conn.on('open', () => {
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      console.log('[PeerDisplay] Master connected:', conn.peer);
      this.notifyStatus('connected');
      connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_OPEN' });

      if ((conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection) {
        const pc = (conn as unknown as { peerConnection: RTCPeerConnection }).peerConnection;
        iceTelemetry.attach(pc);
        if (typeof pc.addEventListener === 'function') {
          let disconnectGraceTimer: number | null = null;
          const clearDisconnectGrace = () => {
            if (disconnectGraceTimer !== null) {
              window.clearTimeout(disconnectGraceTimer);
              disconnectGraceTimer = null;
            }
          };
          const dropDeadLink = (reason: string) => {
            clearDisconnectGrace();
            if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
            if (this.connections.get(conn.peer) !== conn) return;
            console.warn(`[PeerDisplay] ${reason} for Master ${conn.peer}; cleaning up dead link.`);
            this.connections.delete(conn.peer);
            try {
              conn.close();
            } catch {
              // Ignore close error
            }
            if (this.connections.size === 0) {
              this.notifyStatus('disconnected');
              connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_CLOSED' });
            }
          };
          pc.addEventListener('iceconnectionstatechange', () => {
            if (generation !== this.connectionGeneration || this.isIntentionalDestroy) {
              clearDisconnectGrace();
              return;
            }
            const state = pc.iceConnectionState;
            if (state === 'failed' || state === 'closed') {
              dropDeadLink(`ICE state "${state}"`);
            } else if (state === 'disconnected') {
              // Chromium (and Android WebView) can stay in "disconnected" forever when the
              // Master phone is killed abruptly, so the Mesa kept showing "Master Conectado".
              // Give the link a grace period to recover before treating it as dead.
              if (disconnectGraceTimer === null) {
                disconnectGraceTimer = window.setTimeout(() => {
                  disconnectGraceTimer = null;
                  if (pc.iceConnectionState === 'disconnected') {
                    dropDeadLink(`ICE "disconnected" for ${this.displayIceDisconnectGraceMs} ms`);
                  }
                }, this.displayIceDisconnectGraceMs);
              }
            } else {
              clearDisconnectGrace();
            }
          });
        }
      }
      this.send({
        type: 'REQUEST_FULL_STATE' as SyncMessageType,
        payload: {
          knownAssetHashes: syncAssetDeduplicator.getDisplayKnownHashes(),
        },
      });
    });

    conn.on('data', (data) => {
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      this.processIncomingData(data, conn);
    });

    conn.on('close', () => {
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      // Ignore stale close events from a previous connection that was already replaced by a newer one
      if (this.connections.get(conn.peer) !== conn) return;
      console.log('[PeerDisplay] Master connection closed:', conn.peer);
      this.connections.delete(conn.peer);
      if (this.connections.size === 0) {
        this.notifyStatus('disconnected');
        connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_CLOSED' });
      }
    });

    conn.on('error', (err) => {
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      console.error('[PeerDisplay] Connection error:', err);
      connectionDiagnostics.logEvent('error', 'DATA_CONNECTION_ERROR', { error: String(err) });
    });
  }

  /**
   * Initialize MASTER mode (Cell Phone / DM Remote) with single-flight and generation control.
   */
  public async connectAsMaster(roomCode: string): Promise<boolean> {
    const formattedCode = roomCode.toUpperCase().trim();

    if (this.activeConnectPromise && !this.isDisplayRole && this.currentRoomId === formattedCode) {
      return this.activeConnectPromise;
    }

    this.destroy();
    this.isIntentionalDestroy = false;
    this.connectionGeneration++;
    const currentGen = this.connectionGeneration;

    this.isDisplayRole = false;
    this.currentRoomId = formattedCode;
    this.connectionEpoch = Date.now();
    const targetPeerId = this.getFullPeerId(formattedCode);

    connectionDiagnostics.initSession('master', formattedCode, targetPeerId);
    this.notifyStatus('connecting');

    this.activeConnectPromise = (async () => {
      const iceConfig = await getIceConfiguration({ forceRelay: this.forceRelayOnly });

      return new Promise<boolean>((resolve, reject) => {
        if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) {
          return reject(new Error('Aborted by newer connection generation'));
        }

        try {
          this.peer = new Peer({
            ...getPeerServerOptions(),
            debug: 1,
            config: iceConfig,
          });

          this.peer.on('open', (id) => {
            if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
            console.log('[PeerMaster] Opened with ID:', id, 'Connecting to Display:', targetPeerId);
            this.establishConnectionToDisplay(targetPeerId, currentGen, resolve, reject);
          });

          this.peer.on('error', (err) => {
            if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
            connectionDiagnostics.logEvent('error', 'MASTER_PEER_ERROR', { type: err.type, message: err.message });
            if (err.type === 'peer-unavailable') {
              console.log(`[PeerMaster] Tablet room ${formattedCode} not open yet, waiting cleanly...`);
              this.activeConnectPromise = null;
              this.notifyStatus('connecting');
              this.scheduleReconnect(() => {
                void this.connectAsMaster(formattedCode);
              }, currentGen, 2500);
              return;
            }
            console.error('[PeerMaster] Peer error:', err);
            this.activeConnectPromise = null;
            this.notifyStatus('error');
            this.scheduleReconnect(() => {
              void this.connectAsMaster(formattedCode);
            }, currentGen);
          });

          this.peer.on('disconnected', () => {
            if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
            console.warn('[PeerMaster] Disconnected from signaling server, reconnecting...');
            try {
              this.peer?.reconnect();
            } catch {
              // Fall through to verification timer
            }
            if (this.signalingVerifyTimeout) clearTimeout(this.signalingVerifyTimeout);
            this.signalingVerifyTimeout = window.setTimeout(() => {
              this.signalingVerifyTimeout = null;
              if (currentGen !== this.connectionGeneration || this.isIntentionalDestroy) return;
              if (!this.peer || this.peer.destroyed || this.peer.disconnected) {
                console.warn('[PeerMaster] Signaling reconnect stalled after 4s; re-establishing Master peer...');
                this.activeConnectPromise = null;
                void this.connectAsMaster(formattedCode);
              }
            }, 4000);
          });
        } catch (err) {
          this.notifyStatus('error');
          reject(err);
        }
      });
    })();

    try {
      const result = await this.activeConnectPromise;
      return result;
    } finally {
      this.activeConnectPromise = null;
    }
  }

  private establishConnectionToDisplay(
    targetPeerId: string,
    generation: number,
    resolve?: (value: boolean) => void,
    reject?: (reason?: unknown) => void
  ) {
    if (!this.peer || this.peer.destroyed || this.peer.disconnected) {
      this.activeConnectPromise = null;
      if (this.currentRoomId && !this.isIntentionalDestroy) {
        void this.connectAsMaster(this.currentRoomId);
      }
      return;
    }

    if (this.connection) {
      this.connection.close();
      this.connection = null;
    }

    if (this.connectHandshakeTimeout) {
      clearTimeout(this.connectHandshakeTimeout);
      this.connectHandshakeTimeout = null;
    }

    const conn = this.peer.connect(targetPeerId, {
      reliable: true,
    });

    this.connection = conn;

    // Guard against silent ICE/NAT handshake stalls where neither 'open' nor 'error' ever fires
    this.connectHandshakeTimeout = window.setTimeout(() => {
      this.connectHandshakeTimeout = null;
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      if (this.connection === conn && !conn.open) {
        console.warn(`[PeerMaster] DataConnection handshake timed out after ${this.connectHandshakeTimeoutMs}ms. Retrying...`);
        connectionDiagnostics.logEvent('signaling', 'HANDSHAKE_TIMEOUT', {
          targetPeerId,
          roomId: this.currentRoomId,
        });
        try {
          conn.close();
        } catch {
          // Ignore close error
        }
        this.activeConnectPromise = null;
        this.notifyStatus('connecting');
        if (this.currentRoomId) {
          this.scheduleReconnect(() => {
            void this.connectAsMaster(this.currentRoomId);
          }, generation, 1200);
        }
      }
    }, this.connectHandshakeTimeoutMs);

    conn.on('open', () => {
      if (this.connectHandshakeTimeout) {
        clearTimeout(this.connectHandshakeTimeout);
        this.connectHandshakeTimeout = null;
      }
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      console.log('[PeerMaster] Connected to Display successfully!');
      this.reconnectAttempts = 0;
      this.lastInboundActivityAt = Date.now();
      syncAssetDeduplicator.resetPeerKnownHashes();
      this.notifyStatus('connected');
      connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_OPEN' });

      if ((conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection) {
        const pc = (conn as unknown as { peerConnection: RTCPeerConnection }).peerConnection;
        iceTelemetry.attach(pc);
        if (typeof pc.addEventListener === 'function') {
          pc.addEventListener('iceconnectionstatechange', () => {
            if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
            if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
              if (this.connection !== conn) return;
              console.warn(`[PeerMaster] ICE state "${pc.iceConnectionState}"; triggering immediate recovery.`);
              this.stopHeartbeat();
              try {
                conn.close();
              } catch {
                // Ignore close error
              }
              this.notifyStatus('disconnected');
              connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_CLOSED' });
              this.triggerImmediateRecovery(`ice_${pc.iceConnectionState}`);
            }
          });
        }
      }
      this.startHeartbeat();
      if (resolve) resolve(true);
    });

    conn.on('data', (data) => {
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      this.processIncomingData(data, conn);
    });

    conn.on('close', () => {
      if (this.connectHandshakeTimeout) {
        clearTimeout(this.connectHandshakeTimeout);
        this.connectHandshakeTimeout = null;
      }
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      console.warn('[PeerMaster] Connection to Display closed');
      this.notifyStatus('disconnected');
      connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_CLOSED' });
      this.stopHeartbeat();
      this.scheduleReconnect(() => this.establishConnectionToDisplay(targetPeerId, generation), generation);
    });

    conn.on('error', (err) => {
      if (this.connectHandshakeTimeout) {
        clearTimeout(this.connectHandshakeTimeout);
        this.connectHandshakeTimeout = null;
      }
      if (generation !== this.connectionGeneration || this.isIntentionalDestroy) return;
      console.error('[PeerMaster] Connection error:', err);
      this.activeConnectPromise = null;
      this.notifyStatus('error');
      if (reject) reject(err);
    });
  }

  /**
   * Process raw data using the Versioned Protocol v1 pipeline.
   */
  private processIncomingData(raw: unknown, conn: DataConnection) {
    this.lastInboundActivityAt = Date.now();
    try {
      const approxBytes = typeof raw === 'string' ? raw.length : JSON.stringify(raw).length;
      syncAssetDeduplicator.recordBytesReceived(approxBytes);
    } catch {
      // Ignore byte estimation failure
    }

    const validation = validateIncomingMessage(raw);
    if (!validation.isValid || !validation.message) {
      console.warn('[PeerProtocol] Rejected malformed message:', raw, validation.error);
      return;
    }

    const msg = validation.message;

    // Heartbeat PING / PONG handling
    if (msg.type === 'PING') {
      const pongMsg = createVersionedMessage('PONG', msg.payload);
      if (conn.open) {
        try {
          conn.send(pongMsg);
        } catch {
          // Ignore send failure on closing channel
        }
      }
      return;
    }
    if (msg.type === 'PONG') {
      const sentTime = typeof msg.payload === 'object' && msg.payload && 'timestamp' in msg.payload
        ? (msg.payload as { timestamp: number }).timestamp
        : msg.sentAt;
      this.latencyMs = Math.max(1, Math.round((Date.now() - sentTime) / 2));
      connectionDiagnostics.recordRtt(this.latencyMs);
      connectivityStateMachine.dispatch({ type: 'LATENCY_SAMPLE', payload: { latencyMs: this.latencyMs } });
      connectivityStateMachine.dispatch({ type: 'HEARTBEAT_ACK' });
      this.notifyStatus(this.status);
      return;
    }

    // Handle ACK receipt
    if (msg.type === 'ACK_MESSAGE') {
      this.reliableQueue.handleAck(msg.payload as AckPayload);
      return;
    }

    // Auto-respond with ACK if requested (Critical messages)
    if (msg.requiresAck) {
      const ackMsg = createVersionedMessage('ACK_MESSAGE', {
        ackMessageId: msg.messageId,
        receivedSequence: msg.sequenceNumber,
      });
      if (conn.open) {
        try {
          conn.send(ackMsg);
        } catch {
          // Ignore send failure on closing channel
        }
      }
    }

    // Tier 1: Deduplication for Critical messages
    if (msg.tier === 'critical') {
      if (!this.deduplicator.shouldProcess(msg.messageId)) {
        console.log('[PeerProtocol] Ignored duplicate critical message:', msg.messageId);
        return;
      }
    }

    // Tier 2: Sequence check for Continuous messages
    if (msg.tier === 'continuous') {
      if (!this.sequenceTracker.isNewer(msg.type, msg.sequenceNumber)) {
        console.log('[PeerProtocol] Dropped stale continuous message sequence:', msg.sequenceNumber);
        return;
      }
    }

    // Forward validated message to application subscribers
    this.notifyMessage(msg);
  }

  private scheduleReconnect(action: () => void, generation: number, customDelayMs?: number) {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.connectHandshakeTimeout) {
      clearTimeout(this.connectHandshakeTimeout);
      this.connectHandshakeTimeout = null;
    }
    if (this.signalingVerifyTimeout) {
      clearTimeout(this.signalingVerifyTimeout);
      this.signalingVerifyTimeout = null;
    }
    if (this.networkDebounceTimer) {
      clearTimeout(this.networkDebounceTimer);
      this.networkDebounceTimer = null;
    }
    this.activeConnectPromise = null;

    if (this.reconnectAttempts < this.maxReconnectAttempts && !this.isIntentionalDestroy) {
      this.reconnectAttempts++;
      const delay = customDelayMs !== undefined ? customDelayMs : connectivityStateMachine.getReconnectDelay();
      console.log(`[PeerService] Scheduling auto-reconnect in ${Math.round(delay)}ms (Attempt ${this.reconnectAttempts}, Gen ${generation})`);

      this.reconnectTimeout = window.setTimeout(() => {
        if (generation === this.connectionGeneration && !this.isIntentionalDestroy) {
          action();
        }
      }, delay);
    } else if (!this.isIntentionalDestroy) {
      console.warn(`[PeerService] Auto-reconnect exhausted after ${this.maxReconnectAttempts} attempts.`);
      this.activeConnectPromise = null;
      this.notifyStatus('disconnected');
      connectivityStateMachine.dispatch({ type: 'RETRY_EXHAUSTED' });
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.lastInboundActivityAt = Date.now();
    let backgroundSkipCounter = 0;

    this.pingInterval = window.setInterval(() => {
      if (this.isIntentionalDestroy || this.status !== 'connected') return;

      const now = Date.now();
      const isHidden = typeof document !== 'undefined' && document.hidden;

      // Watchdog: detect silent zombie WebRTC drops when no PONG or inbound traffic arrives
      const silenceMs = now - this.lastInboundActivityAt;
      const effectiveTimeoutMs = isHidden ? this.heartbeatTimeoutMs * 2 : this.heartbeatTimeoutMs;
      if (this.lastInboundActivityAt > 0 && silenceMs > effectiveTimeoutMs) {
        console.warn(`[PeerService] Heartbeat watchdog triggered after ${Math.round(silenceMs)}ms silence. Reconnecting...`);
        connectionDiagnostics.logEvent('signaling', 'HEARTBEAT_WATCHDOG_TIMEOUT', {
          silenceMs,
          roomId: this.currentRoomId,
        });
        this.stopHeartbeat();
        try {
          this.connection?.close();
        } catch {
          // Ignore close errors
        }
        this.notifyStatus('disconnected');
        connectivityStateMachine.dispatch({ type: 'DATA_CHANNEL_CLOSED' });
        this.triggerImmediateRecovery('heartbeat_watchdog');
        return;
      }

      // Adaptive cadence: every 5s when foreground, every 15s when hidden to save battery/data
      if (isHidden) {
        backgroundSkipCounter = (backgroundSkipCounter + 1) % 3;
        if (backgroundSkipCounter !== 0) return;
      } else {
        backgroundSkipCounter = 0;
      }

      this.lastPingSentAt = now;
      const ping = createVersionedMessage('PING', { timestamp: this.lastPingSentAt });
      this.sendRaw(ping);
    }, 5000);
  }

  private stopHeartbeat() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  public setForceRelayOnly(force: boolean) {
    this.forceRelayOnly = force;
  }

  public getForceRelayOnly(): boolean {
    return this.forceRelayOnly;
  }

  public getIceTelemetry(): IceTelemetrySnapshot {
    return iceTelemetry.getSnapshot();
  }

  public setChaosConfig(newConfig: Partial<ChaosConfig>) {
    this.chaosConfig = { ...this.chaosConfig, ...newConfig };
  }

  public getChaosConfig(): ChaosConfig {
    return { ...this.chaosConfig };
  }

  public isChaosActive(): boolean {
    return (
      this.chaosConfig.latencyMs > 0 ||
      this.chaosConfig.packetLossRate > 0 ||
      this.chaosConfig.duplicationRate > 0 ||
      this.chaosConfig.isPartitioned
    );
  }

  public resetChaos(): void {
    this.chaosConfig = { ...DEFAULT_CHAOS_CONFIG };
  }

  /**
   * Low-level raw send to all active DataConnections, respecting dev chaos configuration.
   */
  private sendRaw(msg: VersionedSyncMessage) {
    if (this.chaosConfig.isPartitioned) {
      console.log('[PeerChaos] Dropped message due to simulated network partition:', msg.type);
      return;
    }

    if (this.chaosConfig.packetLossRate > 0 && Math.random() < this.chaosConfig.packetLossRate) {
      console.log('[PeerChaos] Dropped message due to simulated packet loss:', msg.type);
      return;
    }

    const actualDispatch = () => {
      let sentBytes = 0;
      try {
        sentBytes = JSON.stringify(msg).length;
      } catch {
        sentBytes = 0;
      }
      if (this.isDisplayRole) {
        this.connections.forEach((conn) => {
          if (conn.open) {
            conn.send(msg);
            if (sentBytes > 0) syncAssetDeduplicator.recordBytesSent(sentBytes);
          }
        });
      } else {
        if (this.connection && this.connection.open) {
          this.connection.send(msg);
          if (sentBytes > 0) syncAssetDeduplicator.recordBytesSent(sentBytes);
        }
      }
    };

    const delay = this.chaosConfig.latencyMs;
    if (delay === 0) {
      actualDispatch();
    } else {
      setTimeout(actualDispatch, delay);
    }

    if (this.chaosConfig.duplicationRate > 0 && Math.random() < this.chaosConfig.duplicationRate) {
      setTimeout(actualDispatch, delay + 35);
    }
  }

  /**
   * High-level send wrapped with Protocol v1 envelope and reliable delivery queue.
   */
  public send(msg: SyncMessage | VersionedSyncMessage | { type: SyncMessageType; payload?: unknown }) {
    let versioned: VersionedSyncMessage;
    if ('protocolVersion' in msg && msg.protocolVersion === 1) {
      versioned = msg as VersionedSyncMessage;
    } else {
      versioned = createVersionedMessage(
        msg.type as SyncMessageType,
        'payload' in msg ? msg.payload : undefined,
        { commandId: 'commandId' in msg ? (msg.commandId as string) : undefined }
      );
    }

    if (versioned.tier === 'critical') {
      this.reliableQueue.sendWithAck(versioned);
    } else {
      this.sendRaw(versioned);
    }
  }

  /**
   * Explicit and intentional teardown, preventing orphan reconnect triggers.
   */
  public destroy() {
    this.isIntentionalDestroy = true;
    this.connectionGeneration++;
    this.stopHeartbeat();
    this.reliableQueue.clear();
    this.deduplicator.clear();
    this.sequenceTracker.reset();

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.connectHandshakeTimeout) {
      clearTimeout(this.connectHandshakeTimeout);
      this.connectHandshakeTimeout = null;
    }
    if (this.signalingVerifyTimeout) {
      clearTimeout(this.signalingVerifyTimeout);
      this.signalingVerifyTimeout = null;
    }
    if (this.networkDebounceTimer) {
      clearTimeout(this.networkDebounceTimer);
      this.networkDebounceTimer = null;
    }
    this.activeConnectPromise = null;
    if (this.connection) {
      this.connection.close();
      this.connection = null;
    }
    this.connections.forEach((conn) => conn.close());
    this.connections.clear();
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
    this.status = 'disconnected';
    this.latencyMs = 0;
    this.unavailableIdRetries = 0;
  }

  public getMyId(): string {
    return this.peer?.id || this.currentRoomId || 'mesa-display';
  }
}

export const peerService = new PeerService();
