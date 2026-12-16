import React, { useEffect, useState, useRef, useCallback } from 'react';
import { App as CapApp } from '@capacitor/app';
import type { ConnectionStatus, DisplayState, WeatherStormEvent } from '../../types';
import type { DisplayAssetsStatus } from '../../domain/protocol/types';
import { peerService } from '../../services/peerService';
import { soundEngine } from '../../services/soundEngine';
import { startTurnRenewalWatcher } from '../../services/iceConfig';
import { connectivityStateMachine } from '../../services/connectivityStateMachine';
import { sessionRecoveryService } from '../../services/sessionRecovery';
import { normalizeRoomCode, recordRoomVisit } from '../../services/roomHistoryService';
import { getPlatformBridge } from '../../platform';
import { StageViewport } from './StageViewport';
import { Volume2, Wifi, X, Lock } from 'lucide-react';
import { ConnectionDiagnosticModal } from '../common/ConnectionDiagnosticModal';
import { pairingEngine, type PairingPhaseInfo } from '../../services/pairingEngine';
import { displayCommandExecutor } from '../../services/displayCommandExecutor';
import { syncAssetDeduplicator } from '../../services/syncAssetDeduplicator';
import { DisplayPairingOverlay } from './DisplayPairingOverlay';
import { DisplayHUD } from './DisplayHUD';
import { HandoutDisplayLayer } from './HandoutDisplayLayer';
import { RecapDisplayLayer } from './RecapDisplayLayer';
import { APP_VERSION, BUILD_ID, PROTOCOL_VERSION, APP_CAPABILITIES } from '../../version';
import { videoChunkSyncService } from '../../services/videoChunkSyncService';
import { db } from '../../db';
import defaultStageBg from '../../assets/default-stage-bg.svg';
import { confirmDialog } from '../ui/confirmDialogStore';

/** Maximum auto-reconnect attempts before showing "Session lost" screen (~5 min total with backoff) */
const MAX_DISPLAY_RECONNECT_ATTEMPTS = 10;

interface PlayerDisplayProps {
  initialRoomCode?: string;
  onExitToLobby?: () => void;
}

export const PlayerDisplay: React.FC<PlayerDisplayProps> = ({ initialRoomCode, onExitToLobby }) => {
  const [roomCode, setRoomCode] = useState<string>(initialRoomCode || '');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [latencyMs, setLatencyMs] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [audioNoticeDismissed, setAudioNoticeDismissed] = useState<boolean>(false);
  const [isRotated180, setIsRotated180] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('vp_display_rotate_180') === '1';
    } catch {
      return false;
    }
  });
  const [isTableLocked, setIsTableLocked] = useState<boolean>(false);
  const [lockNoticeVisible, setLockNoticeVisible] = useState<boolean>(false);
  const tapTimestampsRef = useRef<number[]>([]);
  const lockNoticeTimerRef = useRef<number | null>(null);
  const batteryRef = useRef<{ level?: number; charging?: boolean }>({});
  const [showDiagnosticModal, setShowDiagnosticModal] = useState<boolean>(false);
  const [pairingInfo, setPairingInfo] = useState<PairingPhaseInfo>(pairingEngine.getPhaseInfo());
  const [isOverlayMinimized, setIsOverlayMinimized] = useState<boolean>(false);
  const hasPlayedChimeRef = useRef<boolean>(false);

  // ─── Auto-reconnect state ───────────────────────────────────────────────
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);
  const [reconnectAttempt, setReconnectAttempt] = useState<number>(0);
  const [isSessionLost, setIsSessionLost] = useState<boolean>(false);
  const reconnectAttemptsRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const isIntentionalExitRef = useRef<boolean>(false);
  const savedRoomCodeRef = useRef<string>(initialRoomCode || '');

  const pairingAuthorizationInProgress =
    pairingInfo.phase !== 'IDLE_WAITING' && pairingInfo.phase !== 'CONTROL_READY';
  const showPairingOverlay = Boolean(roomCode) &&
    (connectionStatus !== 'connected' || pairingAuthorizationInProgress) &&
    !isOverlayMinimized;

  // Auto-minimize overlay and play subtle success chime on CONTROL_READY or connected
  useEffect(() => {
    if (connectionStatus === 'connected' || pairingInfo.phase === 'CONTROL_READY') {
      if (!hasPlayedChimeRef.current) {
        hasPlayedChimeRef.current = true;
        try {
          soundEngine.playSynth('magic_spell');
        } catch {
          // Ignore
        }
      }
      const timer = window.setTimeout(() => {
        setIsOverlayMinimized(true);
      }, 1000);
      return () => clearTimeout(timer);
    } else {
      hasPlayedChimeRef.current = false;
    }
  }, [connectionStatus, pairingInfo.phase]);

  // Native Android Back Button Handler
  useEffect(() => {
    const bridge = getPlatformBridge();
    const unsubscribe = bridge.lifecycle.onBackButton(() => {
      if (isTableLocked) {
        return true;
      }
      if (showDiagnosticModal) {
        setShowDiagnosticModal(false);
        return true;
      }
      if (!isOverlayMinimized) {
        setIsOverlayMinimized(true);
        return true;
      }
      if (onExitToLobby) {
        void confirmDialog({
          title: 'Salir de la Mesa',
          message: '¿Deseas salir de la pantalla de la mesa y volver al inicio?',
          confirmLabel: 'Volver al inicio',
          cancelLabel: 'Quedarme',
          tone: 'primary',
        }).then((confirmed) => {
          if (confirmed) {
            onExitToLobby();
          }
        });
        return true;
      }
      return false;
    });
    return () => {
      unsubscribe();
    };
  }, [showDiagnosticModal, isOverlayMinimized, isTableLocked, onExitToLobby]);

  // Core Display State
  const [state, setState] = useState<DisplayState>({
    sceneName: 'Cargando Aventura...',
    backgroundUrl: defaultStageBg,
    characters: [],
    weather: 'none',
    weatherIntensity: 0.5,
    lighting: 'normal',
    locationBanner: {
      text: 'Visual Player',
      subtitle: 'Conectando con el Master...',
      visible: true,
    },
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
  });
  const stateRef = useRef<DisplayState>(state);
  stateRef.current = state;

  // Background Crossfade handling
  const [activeBg, setActiveBg] = useState<string>(state.backgroundUrl);
  const [prevBg, setPrevBg] = useState<string | null>(null);
  const [isCrossfading, setIsCrossfading] = useState<boolean>(false);
  const hideControlsTimeout = useRef<number | null>(null);

  // Real assets loading tracker (Preguntas 4 y 5)
  const [assetsStatus, setAssetsStatus] = useState<DisplayAssetsStatus>({
    isReady: true,
    missingCount: 0,
    failedCount: 0,
  });
  const assetsStatusRef = useRef<DisplayAssetsStatus>(assetsStatus);
  assetsStatusRef.current = assetsStatus;

  // 1. Platform Bridge: Keep Awake, Landscape Lock, Immersive Mode for Players Display
  useEffect(() => {
    const bridge = getPlatformBridge();
    const applyDisplayMode = () => {
      void Promise.all([
        bridge.screen.setKeepAwake(true),
        bridge.screen.setOrientation('landscape'),
        bridge.screen.setImmersive(true),
      ]);
    };

    applyDisplayMode();
    const appStateListener = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        applyDisplayMode();
      } else {
        void bridge.screen.setKeepAwake(false);
      }
    });

    return () => {
      void bridge.screen.setKeepAwake(false);
      void bridge.screen.setOrientation('unlocked');
      void bridge.screen.setImmersive(false);
      void appStateListener.then((listener) => listener.remove()).catch(() => { });
    };
  }, []);

  // ─── Auto-reconnect loop (runs in background, no player action required) ──
  const scheduleAutoReconnect = useCallback((codeToReconnect: string) => {
    if (reconnectAttemptsRef.current >= MAX_DISPLAY_RECONNECT_ATTEMPTS) {
      console.warn('[PlayerDisplay] Auto-reconnect exhausted after', MAX_DISPLAY_RECONNECT_ATTEMPTS, 'attempts.');
      setIsReconnecting(false);
      setIsSessionLost(true);
      connectivityStateMachine.dispatch({ type: 'RETRY_EXHAUSTED' });
      return;
    }

    reconnectAttemptsRef.current += 1;
    setReconnectAttempt(reconnectAttemptsRef.current);
    setIsReconnecting(true);

    const delayMs = connectivityStateMachine.getReconnectDelay(Math.random());
    console.log(
      `[PlayerDisplay] Auto-reconnect scheduled in ${Math.round(delayMs)}ms (attempt ${reconnectAttemptsRef.current}/${MAX_DISPLAY_RECONNECT_ATTEMPTS})`
    );

    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
    }

    reconnectTimerRef.current = window.setTimeout(async () => {
      reconnectTimerRef.current = null;
      if (isIntentionalExitRef.current) return;
      // The room may have opened on its own while we waited (for example the first setup
      // finished). Re-creating it now would drop a Master that is connecting at this moment.
      if (typeof peerService.isDisplayReady === 'function' && peerService.isDisplayReady()) {
        reconnectAttemptsRef.current = 0;
        setReconnectAttempt(0);
        setIsReconnecting(false);
        return;
      }
      try {
        console.log('[PlayerDisplay] Attempting reconnect with room code:', codeToReconnect);
        const code = await peerService.initDisplay(codeToReconnect);
        // Success: reset counters (status listener will handle UI)
        reconnectAttemptsRef.current = 0;
        setReconnectAttempt(0);
        setIsReconnecting(false);
        setIsSessionLost(false);
        setRoomCode(code);
        savedRoomCodeRef.current = code;
        displayCommandExecutor.setSessionContext(code, 1);
      } catch (err) {
        console.warn('[PlayerDisplay] Reconnect attempt failed:', err);
        // scheduleAutoReconnect will be called again via the status listener
      }
    }, delayMs);
  }, []);

  // 2. Initialize WebRTC Display Peer
  useEffect(() => {
    let unmounted = false;
    const activeCode = initialRoomCode || 'VP-DEMO';
    displayCommandExecutor.setSessionContext(activeCode, 1);
    const stopWatcher = startTurnRenewalWatcher(activeCode);
    isIntentionalExitRef.current = false;

    const setupPeer = async () => {
      try {
        await syncAssetDeduplicator.warmDisplayCacheFromDisk();
        const code = await peerService.initDisplay(initialRoomCode);
        if (!unmounted) {
          setRoomCode(code);
          savedRoomCodeRef.current = code;
          displayCommandExecutor.setSessionContext(code, 1);
          recordRoomVisit({
            roomCode: code,
            lastRole: 'display',
            lastSceneName: stateRef.current.sceneName,
          });
          if (typeof window !== 'undefined' && window.location && window.history?.replaceState) {
            try {
              const nextUrl = `${window.location.pathname}?role=display&room=${encodeURIComponent(code)}`;
              window.history.replaceState(null, '', nextUrl);
            } catch {
              // Ignore in restricted environments
            }
          }
        }
      } catch (err) {
        console.error('Failed to init display peer:', err);
      }
    };

    setupPeer();

    const unsubStatus = peerService.onStatusChange((status, _, lat) => {
      setConnectionStatus(status);
      if (lat !== undefined) {
        setLatencyMs(lat);
      }

      if (status === 'connected') {
        // Persist room code for autonomous reconnection & room history
        const codeToSave = savedRoomCodeRef.current || initialRoomCode || '';
        if (codeToSave) {
          recordRoomVisit({
            roomCode: codeToSave,
            lastRole: 'display',
            lastSceneName: stateRef.current.sceneName,
          });
          void sessionRecoveryService.saveIncrementalSnapshot({
            role: 'display',
            roomId: codeToSave,
            masterPeerId: codeToSave,
            sessionId: codeToSave,
            connectionEpoch: Date.now(),
            sessionRevision: displayCommandExecutor.getCurrentRevision(),
            combatActive: false,
            hasStagedChanges: false,
            liveState: stateRef.current,
          });
        }
        // Reset reconnect state on successful connection
        reconnectAttemptsRef.current = 0;
        setReconnectAttempt(0);
        setIsReconnecting(false);
        setIsSessionLost(false);
        if (reconnectTimerRef.current !== null) {
          window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
      } else if (
        status === 'disconnected' &&
        typeof peerService.isDisplayReady === 'function' &&
        peerService.isDisplayReady()
      ) {
        // Room open and waiting for the Master: cancel any pending re-creation of the room.
        // On startup the listener fires before the room exists and schedules one; if it ran
        // after the room opened it would cut off the Master's first connection attempt.
        if (reconnectTimerRef.current !== null) {
          window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        reconnectAttemptsRef.current = 0;
        setReconnectAttempt(0);
        setIsReconnecting(false);
      } else if (
        (status === 'error' ||
          (status === 'disconnected' &&
            typeof peerService.isDisplayReady === 'function' &&
            !peerService.isDisplayReady())) &&
        !isIntentionalExitRef.current
      ) {
        // Only trigger Display Peer recreation if the Display signaling peer itself died/errored.
        // When status === 'disconnected' and isDisplayReady() is true, the Tablet is healthy and simply
        // waiting for the Master phone to (re)connect — destroying it here would cause an unavailable-id loop!
        const codeToUse = savedRoomCodeRef.current || initialRoomCode || '';
        if (codeToUse) {
          scheduleAutoReconnect(codeToUse);
        }
      }
    });

    const unsubMsg = peerService.onMessage((msg: any) => {
      if (msg && msg.type === 'AUDIT_MESA_REQUEST') {
        const w = typeof window !== 'undefined' ? window.innerWidth : 1920;
        const h = typeof window !== 'undefined' ? window.innerHeight : 1080;
        const isAudioUnlocked = typeof (soundEngine as any).isUnlocked === 'function' ? (soundEngine as any).isUnlocked() : true;
        peerService.send({
          type: 'AUDIT_MESA_RESPONSE',
          payload: {
            deviceId: peerService.getMyId() || 'mesa-display',
            appVersion: APP_VERSION,
            buildId: BUILD_ID,
            protocolVersion: PROTOCOL_VERSION,
            capabilities: APP_CAPABILITIES,
            sessionId: initialRoomCode || 'mesa-session',
            revision: displayCommandExecutor.getCurrentRevision(),
            checksum: displayCommandExecutor.getLastChecksum(),
            viewport: {
              width: w,
              height: h,
              aspectRatio: h > 0 ? Number((w / h).toFixed(3)) : 1.778,
            },
            assetsStatus: assetsStatusRef.current,
            audioStatus: isAudioUnlocked ? 'enabled' : 'interaction_required',
            timestamp: Date.now(),
          },
        });
        return;
      }
      if (msg && msg.type === 'VIDEO_CHUNK_TRANSFER') {
        videoChunkSyncService.receiveChunk(msg.payload).then((progress) => {
          if (progress.isComplete && progress.dataUrl) {
            setState((prev) => ({
              ...prev,
              videoConfig: prev.videoConfig ? { ...prev.videoConfig } : undefined,
            }));
          }
        }).catch((err) => {
          console.warn('[PlayerDisplay] Error receiving video chunk:', err);
        });
        return;
      }
      handleIncomingMessage(msg as any);
    });

    const unsubPairing = pairingEngine.onPhaseChange((info) => {
      setPairingInfo(info);
    });

    return () => {
      unmounted = true;
      isIntentionalExitRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      stopWatcher();
      unsubStatus();
      unsubMsg();
      unsubPairing();
      peerService.destroy?.();
      displayCommandExecutor.reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomCode, scheduleAutoReconnect]);

  // Background crossfade helper
  const triggerBgTransition = (newBgUrl: string) => {
    if (newBgUrl === activeBg) return;
    setPrevBg(activeBg);
    setActiveBg(newBgUrl);
    setIsCrossfading(true);
    setTimeout(() => {
      setIsCrossfading(false);
      setPrevBg(null);
    }, 1000);
  };

  const loadGenerationRef = useRef<number>(0);

  // Track image downloads and broken resources reactively (Preguntas 4, 5 y 9)
  useEffect(() => {
    loadGenerationRef.current++;
    const currentGeneration = loadGenerationRef.current;

    const urls: string[] = [];
    if (state.backgroundUrl) urls.push(state.backgroundUrl);
    state.characters.forEach((c) => {
      if (c.avatarUrl) urls.push(c.avatarUrl);
      if ((c as any).expressionUrl) urls.push((c as any).expressionUrl);
    });
    state.props?.forEach((p) => {
      if (p.assetUrl) urls.push(p.assetUrl);
    });
    if (state.activeHandout?.imageUrl) {
      urls.push(state.activeHandout.imageUrl);
    }
    if (state.dialogue?.avatarUrl) {
      urls.push(state.dialogue.avatarUrl);
    }

    if (urls.length === 0) {
      const readyStatus: DisplayAssetsStatus = { isReady: true, missingCount: 0, failedCount: 0 };
      setAssetsStatus(readyStatus);
      return;
    }

    let isCancelled = false;
    let pending = 0;
    let failed = 0;

    const checkAndBroadcast = () => {
      // Isolation guarantee (Pregunta 5): discard completions from older scenes/epochs
      if (isCancelled || currentGeneration !== loadGenerationRef.current) return;
      const updated: DisplayAssetsStatus = {
        isReady: pending === 0 && failed === 0,
        missingCount: pending,
        failedCount: failed,
      };
      setAssetsStatus(updated);

      // Immediately notify Master so that GM indicators update WITHOUT needing another command!
      const w = typeof window !== 'undefined' ? window.innerWidth : 1920;
      const h = typeof window !== 'undefined' ? window.innerHeight : 1080;
      const isAudioUnlocked = typeof (soundEngine as any).isUnlocked === 'function' ? (soundEngine as any).isUnlocked() : true;
      peerService.send({
        type: 'MESA_VIEWPORT_CHANGED',
        payload: {
          viewport: {
            width: w,
            height: h,
            aspectRatio: h > 0 ? Number((w / h).toFixed(3)) : 16 / 9,
          },
          assetsStatus: updated,
          audioStatus: isAudioUnlocked ? 'enabled' : 'interaction_required',
          batteryLevel: batteryRef.current.level,
          batteryCharging: batteryRef.current.charging,
          appliedSceneName: state.sceneName,
        },
      });
    };

    urls.forEach((url) => {
      if (typeof window === 'undefined' || typeof window.Image === 'undefined') return;
      const img = new window.Image();
      img.src = url;
      if (!img.complete) {
        pending++;
        img.onload = () => {
          pending = Math.max(0, pending - 1);
          checkAndBroadcast();
        };
        img.onerror = () => {
          pending = Math.max(0, pending - 1);
          failed++;
          checkAndBroadcast();
        };
      } else if (img.naturalWidth === 0) {
        failed++;
      }
    });

    const initialStatus = {
      isReady: pending === 0 && failed === 0,
      missingCount: pending,
      failedCount: failed,
    };
    setAssetsStatus(initialStatus);

    return () => {
      isCancelled = true;
    };
  }, [state.backgroundUrl, state.characters, state.props]);

  // Consulta automática de fragmentos de video al Master si no existen en IndexedDB local
  useEffect(() => {
    const assetId = state.videoConfig?.videoAssetId;
    if (!assetId) return;

    db.assets.get(assetId).then((found) => {
      if (!found || !found.dataUrl) {
        peerService.send({
          type: 'VIDEO_AVAILABILITY_QUERY',
          payload: {
            assetId,
            sha256: (state.videoConfig as any)?.sha256,
          },
        });
      }
    }).catch(() => { });
  }, [state.videoConfig?.videoAssetId]);

  // Handle incoming messages from Master Remote via sequential transactional executor
  const handleIncomingMessage = (msg: any) => {
    displayCommandExecutor.enqueueCommand(msg, {
      getCurrentState: () => stateRef.current,
      onCommitState: (next) => {
        stateRef.current = next;
        setState(next);
      },
      transportSend: (outMsg) => {
        peerService.send(outMsg as any);
      },
      getViewportInfo: () => {
        const w = typeof window !== 'undefined' ? window.innerWidth : 1920;
        const h = typeof window !== 'undefined' ? window.innerHeight : 1080;
        return {
          width: w,
          height: h,
          aspectRatio: h > 0 ? Number((w / h).toFixed(3)) : 16 / 9,
        };
      },
      getAssetsStatus: () => assetsStatusRef.current,
      getAudioStatus: () => {
        const isUnlocked = typeof (soundEngine as any).isUnlocked === 'function' ? (soundEngine as any).isUnlocked() : true;
        return isUnlocked ? 'enabled' : 'interaction_required';
      },
      onSideEffect: (eff) => {
        if (eff.type === 'trigger_bg_transition') {
          triggerBgTransition(eff.payload.backgroundUrl);
        } else if (eff.type === 'set_ambient') {
          soundEngine.setAmbient(
            eff.payload.url,
            eff.payload.playing,
            eff.payload.volume,
            eff.payload.crossfade
          );
        } else if (eff.type === 'set_ambient_volume') {
          soundEngine.setVolumeDirect(eff.payload.volume);
        } else if (eff.type === 'play_synth') {
          soundEngine.playSynth(eff.payload.preset);
        } else if (eff.type === 'stop_sfx') {
          soundEngine.stopAllSfx();
        } else if (eff.type === 'storm_lightning') {
          const event = eff.payload as WeatherStormEvent;
          if (event && event.expiresAt && Date.now() > event.expiresAt) {
            return; // Anti-burst guarantee: skip expired lightning strike
          }
          const delay = event?.thunderDelayMs ?? 600;
          setTimeout(() => {
            soundEngine.playSynth('thunder');
          }, delay);
        }
      },
    });
  };

  // Real-time viewport telemetry on orientation or window resize (even without new scene commands)
  useEffect(() => {
    const layer = state.ambientLayer;
    if (layer && layer.playing && layer.preset !== 'none') {
      soundEngine.setAmbientLayer(layer.preset, true, layer.volume);
    } else {
      soundEngine.stopAmbientLayer();
    }
  }, [state.ambientLayer]);

  useEffect(() => {
    return () => {
      soundEngine.stopAmbientLayer();
    };
  }, []);

  useEffect(() => {
    let resizeTimer: number;
    const handleResizeOrOrientation = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (typeof window === 'undefined') return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const isAudioUnlocked = typeof (soundEngine as any).isUnlocked === 'function' ? (soundEngine as any).isUnlocked() : true;
        peerService.send({
          type: 'MESA_VIEWPORT_CHANGED',
          payload: {
            viewport: {
              width: w,
              height: h,
              aspectRatio: h > 0 ? Number((w / h).toFixed(3)) : 16 / 9,
            },
            assetsStatus: assetsStatusRef.current,
            audioStatus: isAudioUnlocked ? 'enabled' : 'interaction_required',
          },
        });
      }, 150);
    };

    window.addEventListener('resize', handleResizeOrOrientation);
    window.addEventListener('orientationchange', handleResizeOrOrientation);
    document.addEventListener('fullscreenchange', handleResizeOrOrientation);
    document.addEventListener('visibilitychange', handleResizeOrOrientation);

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResizeOrOrientation);
      window.removeEventListener('orientationchange', handleResizeOrOrientation);
      document.removeEventListener('fullscreenchange', handleResizeOrOrientation);
      document.removeEventListener('visibilitychange', handleResizeOrOrientation);
    };
  }, []);

  // Fullscreen toggle handler
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.warn('Error attempting fullscreen:', err);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch((err) => {
        console.warn('Error attempting exit fullscreen:', err);
      });
      setIsFullscreen(false);
    }
  };

  // Sync remote rotation command from Master phone (0 | 180)
  useEffect(() => {
    if (state.displayRotation === 180) {
      setIsRotated180(true);
    } else if (state.displayRotation === 0) {
      setIsRotated180(false);
    }
  }, [state.displayRotation]);

  // Monitor tablet battery (where supported) & confirm scene delivery to Master phone
  useEffect(() => {
    const sendTabletTelemetry = () => {
      if (connectionStatus !== 'connected') return;
      const w = typeof window !== 'undefined' ? window.innerWidth : 1920;
      const h = typeof window !== 'undefined' ? window.innerHeight : 1080;
      const isAudioUnlocked = typeof (soundEngine as any).isUnlocked === 'function' ? (soundEngine as any).isUnlocked() : true;
      peerService.send({
        type: 'MESA_VIEWPORT_CHANGED',
        payload: {
          viewport: {
            width: w,
            height: h,
            aspectRatio: h > 0 ? Number((w / h).toFixed(3)) : 16 / 9,
          },
          assetsStatus: assetsStatusRef.current,
          audioStatus: isAudioUnlocked ? 'enabled' : 'interaction_required',
          batteryLevel: batteryRef.current.level,
          batteryCharging: batteryRef.current.charging,
          appliedSceneName: state.sceneName,
        },
      });
    };

    sendTabletTelemetry();

    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener?: (type: string, fn: () => void) => void;
        removeEventListener?: (type: string, fn: () => void) => void;
      }>;
    }) : null;

    let batteryObj: {
      level: number;
      charging: boolean;
      addEventListener?: (type: string, fn: () => void) => void;
      removeEventListener?: (type: string, fn: () => void) => void;
    } | null = null;
    const onBatteryChange = () => {
      if (!batteryObj) return;
      batteryRef.current = { level: batteryObj.level, charging: batteryObj.charging };
      sendTabletTelemetry();
    };

    if (nav && typeof nav.getBattery === 'function') {
      nav.getBattery().then((bat) => {
        batteryObj = bat;
        batteryRef.current = { level: bat.level, charging: bat.charging };
        bat.addEventListener?.('levelchange', onBatteryChange);
        bat.addEventListener?.('chargingchange', onBatteryChange);
        sendTabletTelemetry();
      }).catch(() => { });
    }

    return () => {
      if (batteryObj) {
        batteryObj.removeEventListener?.('levelchange', onBatteryChange);
        batteryObj.removeEventListener?.('chargingchange', onBatteryChange);
      }
    };
  }, [connectionStatus, state.sceneName]);

  // Handle user activity to show HUD (mouse or touch on tablet)
  const handleMouseMove = () => {
    if (isTableLocked) return;
    setShowControls(true);
    if (hideControlsTimeout.current) {
      window.clearTimeout(hideControlsTimeout.current);
    }
    hideControlsTimeout.current = window.setTimeout(() => {
      setShowControls(false);
    }, 3500);
  };

  const handleToggleRotate180 = () => {
    setIsRotated180((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('vp_display_rotate_180', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleEnableTableLock = () => {
    setIsTableLocked(true);
    setShowControls(false);
    setLockNoticeVisible(true);
    if (lockNoticeTimerRef.current) {
      window.clearTimeout(lockNoticeTimerRef.current);
    }
    lockNoticeTimerRef.current = window.setTimeout(() => {
      setLockNoticeVisible(false);
    }, 2200);
  };

  const handleDisplayTap = () => {
    void unlockAudio();

    if (isTableLocked) {
      const now = Date.now();
      const recent = tapTimestampsRef.current.filter((t) => now - t < 750);
      recent.push(now);
      tapTimestampsRef.current = recent;
      if (recent.length >= 3) {
        tapTimestampsRef.current = [];
        setIsTableLocked(false);
        setLockNoticeVisible(false);
        setShowControls(true);
        if (hideControlsTimeout.current) {
          window.clearTimeout(hideControlsTimeout.current);
        }
        hideControlsTimeout.current = window.setTimeout(() => {
          setShowControls(false);
        }, 4000);
      }
      return;
    }

    handleMouseMove();
  };

  // Audio unlock banner and physical interaction handler (Pregunta 7: intento frente a resultado confirmado)
  const unlockAudio = async () => {
    const isRunning = await soundEngine.unlockAudio();
    if (isRunning) {
      setAudioUnlocked(true);
      // Broadcast confirmed enabled state to Master
      const w = typeof window !== 'undefined' ? window.innerWidth : 1920;
      const h = typeof window !== 'undefined' ? window.innerHeight : 1080;
      peerService.send({
        type: 'MESA_VIEWPORT_CHANGED',
        payload: {
          viewport: {
            width: w,
            height: h,
            aspectRatio: h > 0 ? Number((w / h).toFixed(3)) : 16 / 9,
          },
          assetsStatus: assetsStatusRef.current,
          audioStatus: 'enabled',
        },
      });
    } else {
      console.warn('[PlayerDisplay] Audio touch gesture did not transition AudioContext to running');
    }
  };

  const handleSwitchRoomCode = useCallback(async (rawCode: string) => {
    const normalized = normalizeRoomCode(rawCode);
    if (!normalized || normalized === savedRoomCodeRef.current) return;
    reconnectAttemptsRef.current = 0;
    setReconnectAttempt(0);
    setIsReconnecting(false);
    setIsSessionLost(false);
    try {
      const code = await peerService.initDisplay(normalized);
      setRoomCode(code);
      savedRoomCodeRef.current = code;
      displayCommandExecutor.setSessionContext(code, 1);
      recordRoomVisit({
        roomCode: code,
        lastRole: 'display',
        lastSceneName: stateRef.current.sceneName,
      });
      if (typeof window !== 'undefined' && window.location && window.history?.replaceState) {
        try {
          window.history.replaceState(
            null,
            '',
            `${window.location.pathname}?role=display&room=${encodeURIComponent(code)}`
          );
        } catch {
          // Ignore
        }
      }
    } catch (err) {
      console.error('[PlayerDisplay] Failed to switch room code:', err);
    }
  }, []);

  return (
    <div
      data-testid="player-display-root"
      data-rotated-180={isRotated180 ? 'true' : 'false'}
      data-table-locked={isTableLocked ? 'true' : 'false'}
      className={`player-display-root ${state.isBlackout ? 'blackout' : ''}`}
      onMouseMove={handleMouseMove}
      onClick={handleDisplayTap}
      style={{
        cursor: showControls && !isTableLocked ? 'default' : 'none',
        transform: isRotated180 ? 'rotate(180deg)' : undefined,
        transition: 'transform 0.28s ease',
      }}
    >
      {/* ─── UNIFIED STAGE VIEWPORT (BACKGROUND, CAMERA, CHARACTERS, ATMOSPHERE, BANNER, DIALOGUE, COMBAT) ─── */}
      <StageViewport
        state={state}
        prevBg={prevBg}
        isCrossfading={isCrossfading}
        showBanner={true}
      />

      {/* Handout, Document & Map Projection Layer */}
      <HandoutDisplayLayer handout={state.activeHandout} />

      {/* Opening Cinematic Recap Layer ("Anteriormente en la campaña...") */}
      <RecapDisplayLayer recap={state.activeRecap} />

      {/* Discreet corner Audio Unlock Pill (never blocks the center map, dismissible) */}
      {!audioUnlocked && !audioNoticeDismissed && !isTableLocked && (
        <div
          data-testid="display-audio-unlock-pill"
          style={{
            position: 'fixed',
            bottom: '16px',
            left: '16px',
            zIndex: 60,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 10px',
            borderRadius: '999px',
            background: 'rgba(15, 23, 42, 0.88)',
            border: '1px solid rgba(251, 191, 36, 0.45)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
            color: '#fef3c7',
            fontSize: '0.78rem',
            fontWeight: 600,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              void unlockAudio();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'transparent',
              border: 'none',
              color: '#fef3c7',
              cursor: 'pointer',
              padding: 0,
              font: 'inherit',
            }}
          >
            <Volume2 size={15} style={{ color: '#fbbf24' }} />
            <span>Activar sonido</span>
          </button>
          <button
            type="button"
            data-testid="display-audio-dismiss-btn"
            aria-label="Ocultar aviso de sonido"
            title="Jugar sin sonido"
            onClick={() => setAudioNoticeDismissed(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '2px',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Brief Table Lock Confirmation Toast */}
      {lockNoticeVisible && (
        <div
          data-testid="display-table-lock-notice"
          style={{
            position: 'fixed',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '999px',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1px solid rgba(251, 191, 36, 0.5)',
            color: '#fde68a',
            fontSize: '0.8rem',
            fontWeight: 700,
            pointerEvents: 'none',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
          }}
        >
          <Lock size={14} />
          <span>Mesa bloqueada · Triple toque para mostrar controles</span>
        </div>
      )}

      {/* ─── Auto-Reconnect Badge (non-intrusive, audience-visible) ─── */}
      {isReconnecting && !isSessionLost && (
        <div className="display-reconnecting-overlay" aria-live="polite" aria-label="Reconectando...">
          <div className="display-reconnect-badge" id="display-reconnect-badge">
            <Wifi />
            <span>Reconectando…</span>
            <span className="display-reconnect-attempt">
              {reconnectAttempt}/{MAX_DISPLAY_RECONNECT_ATTEMPTS}
            </span>
          </div>
        </div>
      )}

      {/* ─── Session Lost Screen (after MAX_DISPLAY_RECONNECT_ATTEMPTS exhausted) ─── */}
      {isSessionLost && (
        <div className="display-session-lost-overlay" id="display-session-lost-overlay">
          <Wifi size={40} style={{ opacity: 0.5, color: '#fde68a' }} />
          <h2>Sesión perdida</h2>
          <p>
            No se pudo restablecer la conexión con el Master.
            Pedile al Director el código QR para volver a conectar.
          </p>
        </div>
      )}

      {/* QR Code & Room PIN Pairing Overlay for PC/TV Display */}
      {!isSessionLost && (
        <DisplayPairingOverlay
          isVisible={showPairingOverlay}
          roomCode={roomCode}
          pairingInfo={pairingInfo}
          onMinimize={() => setIsOverlayMinimized(true)}
          onSwitchRoomCode={(nextCode) => {
            void handleSwitchRoomCode(nextCode);
          }}
        />
      )}

      {/* Top HUD Controls */}
      <DisplayHUD
        showControls={showControls && !isTableLocked}
        connectionStatus={connectionStatus}
        latencyMs={latencyMs}
        roomCode={roomCode}
        isOverlayMinimized={isOverlayMinimized}
        isFullscreen={isFullscreen}
        isRotated180={isRotated180}
        onOpenDiagnostic={() => setShowDiagnosticModal(true)}
        onRestoreOverlay={() => setIsOverlayMinimized(false)}
        onToggleFullscreen={toggleFullscreen}
        onToggleRotate180={handleToggleRotate180}
        onEnableTableLock={handleEnableTableLock}
        onExitToLobby={onExitToLobby}
      />

      {/* Connection Diagnostic Modal */}
      <ConnectionDiagnosticModal
        isOpen={showDiagnosticModal}
        onClose={() => setShowDiagnosticModal(false)}
      />
    </div>
  );
};
