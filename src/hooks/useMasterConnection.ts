import { useState, useEffect, useCallback, useRef } from 'react';
import type { ConnectionStatus, DisplayState, SyncMessage } from '../types';
import { db } from '../db';
import { peerService } from '../services/peerService';
import { sessionCommandBus, type MesaTelemetryInfo } from '../services/sessionCommandBus';
import { acquireServerSessionToken, startTurnRenewalWatcher } from '../services/iceConfig';
import { createVideoChunks } from '../services/videoChunkSyncService';
import { syncAssetDeduplicator } from '../services/syncAssetDeduplicator';

interface UseMasterConnectionOptions {
  initialRoomCode?: string;
  pairingSecret?: string;
  onFullStateRequested?: () => void;
}

export function useMasterConnection(options: UseMasterConnectionOptions = {}) {
  const { initialRoomCode, pairingSecret, onFullStateRequested } = options;
  const [roomCode, setRoomCode] = useState<string>(initialRoomCode || '');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    // With a room to join, the first attempt starts on mount: never report "no Mesa" before trying
    initialRoomCode ? 'connecting' : 'disconnected'
  );
  const [latencyMs, setLatencyMs] = useState<number>(0);
  const [mesaTelemetry, setMesaTelemetry] = useState<MesaTelemetryInfo | null>(() =>
    sessionCommandBus.getMesaTelemetry()
  );

  // Store latest callback in a ref to avoid infinite re-render reconnection storms
  const onFullStateRequestedRef = useRef(onFullStateRequested);
  onFullStateRequestedRef.current = onFullStateRequested;

  const hasConnectedRef = useRef<string | null>(null);

  const connectToRoom = useCallback(async (code: string, secret?: string) => {
    if (!code) return;
    try {
      setRoomCode(code);
      hasConnectedRef.current = code;
      sessionCommandBus.setSessionId(code);
      if (secret) {
        await acquireServerSessionToken(code, secret, 'master');
      }
      await peerService.connectAsMaster(code);
    } catch (e) {
      console.error('Master connection failed:', e);
      setConnectionStatus(peerService.getStatus());
    }
  }, []);

  const [pendingCommandsCount, setPendingCommandsCount] = useState<number>(0);

  const broadcastFullState = useCallback((state: DisplayState) => {
    sessionCommandBus.recordConfirmedState(state);
    peerService.send({
      type: 'FULL_STATE',
      payload: syncAssetDeduplicator.dehydrateDisplayState(state),
    });
  }, []);

  const broadcastMessage = useCallback((msg: SyncMessage) => {
    peerService.send(msg);
  }, []);

  useEffect(() => {
    const activeCode = initialRoomCode || roomCode || 'VP-DEMO';
    sessionCommandBus.setSessionId(activeCode);
    const stopWatcher = startTurnRenewalWatcher(activeCode);

    if (initialRoomCode && hasConnectedRef.current !== initialRoomCode) {
      connectToRoom(initialRoomCode, pairingSecret);
    }

    let prevStatus: ConnectionStatus = peerService.getStatus();
    let connectSyncFallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const clearConnectSyncFallback = () => {
      if (connectSyncFallbackTimer !== null) {
        clearTimeout(connectSyncFallbackTimer);
        connectSyncFallbackTimer = null;
      }
    };

    // onStatusChange replays the current status on subscribe. While the session token is being
    // requested that is still 'disconnected', although the first attempt is already under way.
    let isInitialReplay = true;
    const unsubStatus = peerService.onStatusChange((status, _, lat) => {
      setConnectionStatus(
        isInitialReplay && initialRoomCode && status === 'disconnected' ? 'connecting' : status
      );
      if (lat !== undefined) {
        setLatencyMs(lat);
      }
      // Give the Display a brief 350ms window to send REQUEST_FULL_STATE with its cached knownAssetHashes
      // so we avoid blasting a duplicate un-deduplicated FULL_STATE right before the handshake arrives.
      if (status === 'connected' && prevStatus !== 'connected') {
        clearConnectSyncFallback();
        connectSyncFallbackTimer = setTimeout(() => {
          connectSyncFallbackTimer = null;
          if (peerService.getStatus() === 'connected') {
            syncAssetDeduplicator.resetPeerKnownHashes();
            onFullStateRequestedRef.current?.();
          }
        }, 350);
      } else if (status !== 'connected') {
        clearConnectSyncFallback();
      }
      prevStatus = status;
    });
    isInitialReplay = false;

    const unsubMsg = peerService.onMessage(async (msg: any) => {
      if (msg.type === 'REQUEST_FULL_STATE') {
        clearConnectSyncFallback();
        syncAssetDeduplicator.resetPeerKnownHashes();
        const knownHashes = msg.payload?.knownAssetHashes;
        if (Array.isArray(knownHashes) && knownHashes.length > 0 && !msg.payload?.resetAssetCache) {
          syncAssetDeduplicator.seedPeerKnownHashes(knownHashes);
        }
        onFullStateRequestedRef.current?.();
      } else if (msg.type === 'VIDEO_AVAILABILITY_QUERY') {
        const { assetId } = msg.payload || {};
        if (assetId) {
          try {
            const asset = await db.assets.get(assetId);
            if (asset && asset.dataUrl) {
              const chunks = createVideoChunks({
                assetId: asset.id,
                name: asset.name,
                dataUrl: asset.dataUrl,
                sha256: asset.sha256 || 'sha256-legacy',
                durationSeconds: asset.durationSeconds,
                posterDataUrl: asset.posterDataUrl || asset.thumbnailUrl,
              });
              for (const chunk of chunks) {
                peerService.send({
                  type: 'VIDEO_CHUNK_TRANSFER',
                  payload: chunk,
                });
              }
            }
          } catch (err) {
            console.warn('[useMasterConnection] Failed to stream video chunks:', err);
          }
        }
      }
    });

    const unsubTelemetry = sessionCommandBus.onMesaTelemetry((telem) => {
      setMesaTelemetry(telem ? { ...telem } : null);
      setPendingCommandsCount(sessionCommandBus.getPendingCommandsCount());
    });

    const pendingInterval = setInterval(() => {
      setPendingCommandsCount(sessionCommandBus.getPendingCommandsCount());
    }, 300);

    return () => {
      clearConnectSyncFallback();
      clearInterval(pendingInterval);
      stopWatcher();
      unsubStatus();
      unsubMsg();
      unsubTelemetry();
      sessionCommandBus.cancelPendingCommands('Desconectado de la sala');
      peerService.destroy?.();
    };
  }, [initialRoomCode, pairingSecret, connectToRoom]);

  return {
    roomCode,
    connectionStatus,
    latencyMs,
    mesaTelemetry,
    pendingCommandsCount,
    connectToRoom,
    broadcastFullState,
    broadcastMessage,
  };
}
