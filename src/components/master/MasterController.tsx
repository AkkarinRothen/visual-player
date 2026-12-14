import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense, lazy } from 'react';
import type {
  Campaign,
  Character,
  CinematicMacro,
  DisplayState,
  MapFogState,
  Scene,
  SavedEncounter,
  GameSession,
  SavedConversation,
} from '../../types';
import {
  applySceneConditionsToDisplay,
  mergeDisplayIntoScene,
} from '../../domain/display/sceneStateSnapshot';
import {
  commitSceneFields,
  commitWholeScene,
  getPreparedStage,
  isSameStage,
  rememberPlayedScene,
  restorePreparedScene,
} from '../../domain/display/preparedScene';
import {
  recoverCampaignImageSources,
  recoverDisplayStateImageSources,
  recoverSceneCollectionImageSources,
} from '../../domain/display/sceneImageSources';
import {
  createRevealTransitions,
  createHideTransitions,
  getNextSceneRevealCue,
  getSceneRevealCueSequence,
  getSceneVisibilityBaseline,
  resetSceneVisibility,
} from '../../domain/display/sceneVisibility';
import { soundEngine } from '../../services/soundEngine';
import { sessionRecoveryService } from '../../services/sessionRecovery';
import {
  initDefaultDataIfNeeded,
  getAllCampaigns,
  getCampaignCheckpoints,
  getCampaignEncounters,
  saveCheckpoint,
  saveCampaignScene,
  db,
} from '../../db';
import { gameSessionService } from '../../services/gameSessionService';
import { useMasterConnection } from '../../hooks/useMasterConnection';
import { useDisplaySession } from '../../hooks/useDisplaySession';
import { useMacroSequencer } from '../../hooks/useMacroSequencer';
import { CinematicSequenceHUD } from './cinematic/CinematicSequenceHUD';
import { accumulateMacroToState } from '../../domain/macros/macroEngine';
import { useEmergencyActions } from '../../hooks/useEmergencyActions';
import { useFavoritesActions } from '../../hooks/useFavoritesActions';
import { sessionCommandBus } from '../../services/sessionCommandBus';
import { peerService } from '../../services/peerService';
import { useStormCoordinator } from './controller/useStormCoordinator';
import { useDirectorHandlers } from './controller/useDirectorHandlers';
import { useSessionSceneHandlers } from './controller/useSessionSceneHandlers';
import { useCombatCoordinator } from './controller/useCombatCoordinator';
import { useCampaignManagement } from './controller/useCampaignManagement';
import { useMasterBackButton } from './controller/useMasterBackButton';
import { useMasterAtmosphereActions } from './controller/useMasterAtmosphereActions';
import { useCheckpointManagement } from './controller/useCheckpointManagement';
import { useVersionTelemetry } from './controller/useVersionTelemetry';
import { PartyModeControl } from './controller/PartyModeControl';
import { MasterHeader } from './controller/MasterHeader';
import { MasterPrimaryModals } from './modals/MasterPrimaryModals';
import { MasterMainTabs } from './controller/MasterMainTabs';
import { SessionPanel } from './SessionPanel';
import { EmergencyDock } from './EmergencyDock';
import { MasterAuxiliaryModals } from './modals/MasterAuxiliaryModals';
import { MasterBottomNav } from './navigation/MasterBottomNav';
import { MobileToolsDrawer } from '../common/lazyWindows';
import { preloadWindows } from '../common/lazyWindow';
import { MasterCommandPalette } from './navigation/MasterCommandPalette';
import { useMasterModalStore } from '../../stores/useMasterModalStore';

const ResourcePacksModal = lazy(() =>
  import('./modals/ResourcePacksModal').then((m) => ({ default: m.ResourcePacksModal }))
);

import { getPlatformBridge } from '../../platform';
import { useHotkey } from '@tanstack/react-hotkeys';
import { toast } from 'sonner';
import { clearMesaDisconnectNotification, notifyMesaDisconnected } from '../../services/sessionNotificationService';
import { recordRoomVisit } from '../../services/roomHistoryService';
import {
  getStoredComplexityMode,
  setStoredComplexityMode,
  type UiComplexityMode,
} from '../../services/uiSimpleModeService';

const createSceneHandoffSeed = (scene: Scene): DisplayState => ({
  currentSceneId: scene.id,
  sceneName: scene.name,
  backgroundUrl: scene.backgroundUrl,
  characters: [],
  weather: scene.weather || 'none',
  weatherIntensity: scene.weatherIntensity ?? 0.5,
  lighting: scene.lighting || 'normal',
  locationBanner: {
    text: scene.locationBanner || scene.name,
    subtitle: scene.subtitle || '',
    visible: scene.locationBannerVisible !== false,
  },
  isBlackout: false,
  shakeTrigger: 0,
  lightningTrigger: 0,
  ambientAudioUrl: scene.ambientAudioUrl || '',
  ambientPlaying: false,
  ambientVolume: scene.ambientVolume ?? 0.5,
  lastSfx: null,
  combatState: {
    isActive: false,
    round: 0,
    currentTurnIndex: 0,
    combatants: [],
  },
});

export interface MasterControllerProps {
  initialRoomCode?: string;
  pairingSecret?: string;
  onExitToLobby?: () => void;
  initialCheckpointId?: string;
  initialSessionId?: string;
  initialSceneId?: string;
}

export const MasterController: React.FC<MasterControllerProps> = ({
  initialRoomCode,
  pairingSecret,
  onExitToLobby,
  initialCheckpointId,
  initialSessionId,
  initialSceneId,
}) => {
  // With the screen already in use, bring the windows so they open at once
  useEffect(() => preloadWindows(), []);

  // Keep screen awake during live Master directing
  useEffect(() => {
    const bridge = getPlatformBridge();
    bridge.screen.setKeepAwake(true).catch(() => { });
    return () => {
      bridge.screen.setKeepAwake(false).catch(() => { });
    };
  }, []);

  // Keep system connectivity feedback separate from the nearby Mesa session.
  useEffect(() => {
    const bridge = getPlatformBridge();
    let previousAvailability: boolean | null = null;
    let disposed = false;
    const availabilityFrom = (status: { connected: boolean; hasInternet: boolean }) =>
      status.connected && status.hasInternet;

    void bridge.network.getStatus().then((status) => {
      if (!disposed && previousAvailability === null) {
        previousAvailability = availabilityFrom(status);
      }
    }).catch(() => { });

    const unsubscribe = bridge.network.onNetworkChange((status) => {
      const available = availabilityFrom(status);
      if (previousAvailability === null) {
        previousAvailability = available;
        return;
      }
      if (available === previousAvailability) return;
      previousAvailability = available;

      if (available) {
        toast.success('Conectividad restaurada', {
          description: 'Visual Player vuelve a tener Internet disponible.',
        });
      } else {
        toast.warning('Sin Internet', {
          description: 'La Mesa local puede seguir conectada si Nearby está disponible.',
        });
      }
    });

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, []);

  const [activeTab, setActiveTab] = useState<'live' | 'moments' | 'combat' | 'notes' | 'library'>('live');
  const [previewTab, setPreviewTab] = useState<'live' | 'staged'>('live');

  // Campaigns & DB State
  const [campaignList, setCampaignList] = useState<Campaign[]>([]);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const campaignRef = useRef(campaign);
  campaignRef.current = campaign;
  const [encountersList, setEncountersList] = useState<SavedEncounter[]>([]);

  // Forms & Edit State
  const [editingScene, setEditingScene] = useState<Scene | null>(null);
  const [editingChar, setEditingChar] = useState<Character | null>(null);
  const [editingConversation, setEditingConversation] = useState<SavedConversation | null>(null);

  // Session View Mode (unified Panel Modular by default on both desktop and mobile/tablet)
  const [sessionViewMode, setSessionViewModeState] = useState<'session' | 'classic'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('vp_master_view_mode');
        if (saved === 'classic' || saved === 'session') {
          return saved;
        }
      } catch {
        // Ignore storage errors in restricted environments
      }
    }
    return 'session';
  });

  const setSessionViewMode = useCallback((mode: 'session' | 'classic') => {
    setSessionViewModeState(mode);
    try {
      window.localStorage.setItem('vp_master_view_mode', mode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const [partyMode, setPartyMode] = useState(false);
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [partyControlsVisible, setPartyControlsVisible] = useState(true);
  const [partyKeepAwake, setPartyKeepAwake] = useState(false);
  const [partyImmersive, setPartyImmersive] = useState(false);
  const [complexityMode, setComplexityModeState] = useState<UiComplexityMode>(() =>
    getStoredComplexityMode()
  );
  const isSimpleMode = complexityMode === 'simple';

  const handleChangeComplexityMode = useCallback((next: UiComplexityMode) => {
    setComplexityModeState(setStoredComplexityMode(next));
    if (next === 'simple') {
      setActiveTab((cur) => (cur === 'library' ? 'library' : 'live'));
      setSessionViewMode('session');
    }
  }, [setSessionViewMode]);

  // Zustand: Centralized Master Modal Store
  const {
    showResourcePacksModal,
    setShowResourcePacksModal,
    mobileToolsOpen,
    setMobileToolsOpen,
    setShowFullScreenPreview,
    setShowUnsavedStagingDialog,
    setShowSelectivePublishModal,
    setShowQuickMoments,
    setShowHistoryModal,
    setShowCheckpointsModal,
    setShowDiagnosticsModal,
    setShowCampaignPickerModal,
    setShowSummonModal,
    setShowNewSceneModal,
    setShowNewCharModal,
    setShowManageFavoritesModal,
    setShowCompositorModal,
    setShowConversationEditor,
    setShowRevelationJournalModal,
    setShowSessionPrepWizardModal,
    setShowHandoutViewerModal,
    setShowCampaignRecapModal,
    setShowSoundboardModal,
    setShowBiomeSoundtrackModal,
    setShowLightingPresetsModal,
    setShowChronicleExportModal,
    setShowSessionLibraryModal,
    setShowScenePresetModal,
    setScenePresetMode,
    setShowReadinessModal,
  } = useMasterModalStore();

  // 1. Connection Hook
  const {
    roomCode,
    connectionStatus,
    latencyMs,
    mesaTelemetry,
    pendingCommandsCount,
    connectToRoom,
    broadcastFullState,
    broadcastMessage,
  } = useMasterConnection({
    initialRoomCode,
    pairingSecret,
    onFullStateRequested: () => {
      broadcastFullState(liveState);
    },
  });

  const previousMesaStatusRef = useRef<typeof connectionStatus | null>(null);
  useEffect(() => {
    const previousStatus = previousMesaStatusRef.current;
    previousMesaStatusRef.current = connectionStatus;
    if (previousStatus === null || previousStatus === connectionStatus) return;

    if (connectionStatus === 'disconnected' && document.visibilityState === 'hidden') {
      void notifyMesaDisconnected().catch(() => { });
    } else if (connectionStatus === 'connected') {
      void clearMesaDisconnectNotification().catch(() => { });
    }
  }, [connectionStatus]);

  // Version & Feature Capability Matrix Evaluation Hook
  const { versionCompatibility } = useVersionTelemetry();

  // 2. Display Session Hook (useReducer)
  const {
    liveState,
    stagedState,
    activeDisplay,
    operationMode,
    pendingChangesCount,
    pastEvents,
    futureEvents,
    sessionRevision,
    initSessionState,
    setStagedStateOnly,
    updateDisplay,
    setOperationMode,
    undo,
    redo,
    publishAllStaged,
    discardStaged,
    restoreSnapshot,
  } = useDisplaySession({
    onBroadcastState: (state) => {
      broadcastFullState(state);
    },
    onCreateAutoCheckpoint: (triggerName, state) => {
      createAutoCheckpoint(triggerName, state);
    },
  });

  useHotkey('Mod+Z', (event) => {
    if (event.shiftKey) {
      redo();
    } else {
      undo();
    }
  }, { ignoreInputs: true, preventDefault: true });
  useHotkey('Mod+Shift+Z', () => redo(), { ignoreInputs: true, preventDefault: true });
  useHotkey('Mod+Y', () => redo(), { ignoreInputs: true, preventDefault: true });

  // Auto-resync current scene to Tablet Display when returning to the phone after screen lock / app switch
  const liveStateForResumeRef = useRef(liveState);
  liveStateForResumeRef.current = liveState;
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && connectionStatus === 'connected') {
        broadcastFullState(liveStateForResumeRef.current);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [connectionStatus, broadcastFullState]);

  // Checkpoints Management Hook
  const {
    checkpointsList,
    setCheckpointsList,
    createAutoCheckpoint,
    handleSaveManualCheckpoint,
    handleQuickSaveSessionCheckpoint,
    handleRestoreCheckpoint,
    handleDeleteCheckpoint,
    handleRestoreFromHistory,
  } = useCheckpointManagement({
    campaign,
    activeDisplay,
    liveState,
    restoreSnapshot,
  });

  // Storm Coordinator Hook
  const {
    lightningConfig,
    handleToggleAutoStorm,
    handleToggleDisableFlash,
  } = useStormCoordinator({ liveState });

  // 3. Macro Sequencer Hook
  const {
    runningMacro,
    executeMacro,
    cancelMacro,
    advanceNextStep,
    pauseMacro,
    resumeMacro,
  } = useMacroSequencer({
    onBroadcastState: (state) => {
      broadcastFullState(state);
    },
    onCreateAutoCheckpoint: (triggerName, state) => {
      createAutoCheckpoint(triggerName, state);
    },
    onRecordHistoryEvent: (description, snapshot) => {
      updateDisplay(() => snapshot, description, false);
    },
  });

  const currentScene =
    campaign?.scenes.find((s) => s.id === activeDisplay.currentSceneId) || campaign?.scenes[0] || null;

  // Load Initial Campaign & DB Data
  useEffect(() => {
    const loadData = async () => {
      const all = await getAllCampaigns();
      setCampaignList(all);
      let camp = await initDefaultDataIfNeeded();
      let workshopSession: GameSession | null = null;
      if (initialSessionId) {
        try {
          workshopSession = await gameSessionService.switchSession(initialSessionId);
          const linkedCampaign = await db.campaigns.get(workshopSession.campaignId);
          if (linkedCampaign) camp = linkedCampaign;
        } catch (error) {
          console.error('No se pudo abrir la preparación trasladada desde el Taller:', error);
          toast.error('No se pudo abrir esa preparación', {
            description: 'La sesión puede haberse eliminado. Podés abrir otra desde la Biblioteca de Sesiones.',
          });
        }
      }
      try {
        camp = await recoverCampaignImageSources({
          ...camp,
          scenes: await recoverSceneCollectionImageSources(camp.scenes || []),
        });
        if (workshopSession?.frozenScenes) {
          workshopSession = {
            ...workshopSession,
            frozenScenes: await recoverSceneCollectionImageSources(workshopSession.frozenScenes),
          };
        }
      } catch (error) {
        console.warn('No se pudieron resolver las imágenes de la escena antes de abrir Control:', error);
      }
      setCampaignList((current) => {
        const alreadyListed = current.some((item) => item.id === camp.id);
        return alreadyListed
          ? current.map((item) => item.id === camp.id ? camp : item)
          : [...current, camp];
      });
      // Show the campaign only once its saved session is loaded: with the maps already on screen,
      // a map picked meanwhile was overwritten by the restored state.
      try {
        await restoreSession(camp, workshopSession);
      } finally {
        setCampaign(camp);
      }
    };

    const restoreSession = async (camp: Campaign, workshopSession: GameSession | null) => {
      const checkpoints = await getCampaignCheckpoints(camp.id);
      setCheckpointsList(checkpoints);
      const encs = await getCampaignEncounters(camp.id);
      setEncountersList(encs.length > 0 ? encs : []);

      let restoredFromCheckpoint = false;
      if (initialCheckpointId) {
        const cp = await db.checkpoints.get(initialCheckpointId);
        if (cp) {
          initSessionState(await recoverDisplayStateImageSources(cp.state));
          if (cp.state.ambientAudioUrl && cp.state.ambientPlaying) {
            soundEngine.setAmbient(
              cp.state.ambientAudioUrl,
              true,
              cp.state.ambientVolume ?? 0.5,
              true
            );
          }
          toast.success('Sesión retomada', {
            description: `Punto restaurado: ${cp.name}`,
          });
          restoredFromCheckpoint = true;
        }
      }

      if (!restoredFromCheckpoint && workshopSession) {
        const savedState = workshopSession.stagedState || workshopSession.liveState;
        const handoffScene = workshopSession.frozenScenes?.find((scene) => scene.id === initialSceneId)
          || camp.scenes.find((scene) => scene.id === initialSceneId)
          || (savedState?.currentSceneId
          ? workshopSession.frozenScenes?.find((scene) => scene.id === savedState.currentSceneId)
            || camp.scenes.find((scene) => scene.id === savedState.currentSceneId)
          : undefined)
          || workshopSession.frozenScenes?.[0]
          || camp.scenes[0];
        const preparedState = handoffScene
          ? applySceneConditionsToDisplay(savedState || createSceneHandoffSeed(handoffScene), handoffScene, camp.characters || [])
          : savedState;

        if (preparedState) {
          setStagedStateOnly(preparedState);
          toast.success('Preparación abierta desde el Taller', {
            description: `${preparedState.sceneName || handoffScene?.name || workshopSession.name} quedó en borrador; todavía no se publicó a la Mesa.`,
          });
          restoredFromCheckpoint = true;
        }
      }

      if (!restoredFromCheckpoint && camp.scenes.length > 0) {
        const activeSession = await gameSessionService.loadOrCreateSession(camp.id);
        const persistedDraft = activeSession?.stagedState;

        if (persistedDraft) {
          initSessionState(await recoverDisplayStateImageSources(persistedDraft));
        } else {
          const initialScene = camp.scenes[0];
          const initialState: DisplayState = {
            ...applySceneConditionsToDisplay(
              createSceneHandoffSeed(initialScene),
              initialScene,
              camp.characters || []
            ),
            backgroundType: initialScene.backgroundType,
            videoConfig: initialScene.videoConfig,
            // Music waits for the Master: it never starts just from opening the control.
            ambientPlaying: false,
            combatState: {
              isActive: false,
              round: 1,
              currentTurnIndex: 0,
              combatants: [],
              turnTimerSeconds: 60,
              showTurnTimerToPlayers: true,
            },
          };
          initSessionState(initialState);
        }
      }
    };
    loadData();
  }, [initSessionState, setCheckpointsList, setStagedStateOnly, initialCheckpointId, initialSessionId, initialSceneId]);

  // Platform Bridge: Native Back Button with LIFO Stack Hook
  useMasterBackButton({
    activeTab,
    setActiveTab,
  });

  // Session Recovery & Debounced Draft Save
  useEffect(() => {
    if (roomCode && campaign) {
      sessionRecoveryService.saveIncrementalSnapshot({
        role: 'master',
        roomId: roomCode,
        sessionId: `sess_${roomCode}`,
        connectionEpoch: peerService.getConnectionEpoch(),
        campaignId: campaign.id,
        activeSceneId: activeDisplay.currentSceneId,
        sessionRevision,
        liveState,
        stagedState,
        combatActive: liveState.combatState?.isActive || false,
        hasStagedChanges: pendingChangesCount > 0,
        lastSceneName: activeDisplay.sceneName,
      });
    }
    gameSessionService.saveDraftDebounced(stagedState);
  }, [
    roomCode,
    campaign,
    activeDisplay.currentSceneId,
    activeDisplay.sceneName,
    sessionRevision,
    liveState,
    stagedState,
    pendingChangesCount,
  ]);

  // Mode Toggle with confirmation if pending changes
  const handleToggleOperationMode = (newMode: 'live' | 'staging') => {
    if (newMode === operationMode) return;

    if (operationMode === 'staging' && pendingChangesCount > 0) {
      setShowUnsavedStagingDialog(true);
      return;
    }

    setOperationMode(newMode);
    setPreviewTab(newMode === 'staging' ? 'staged' : 'live');
  };

  const [previousSceneId, setPreviousSceneId] = useState<string | null>(null);
  // Stage exactly as the current scene opened it, to know whether the game changed something prepared
  const [enteredStage, setEnteredStage] = useState<DisplayState | null>(null);

  const replaceScene = useCallback(async (scene: Scene) => {
    const current = campaignRef.current;
    if (!current) return;
    const updated: Campaign = { ...current, scenes: current.scenes.map((sc) => (sc.id === scene.id ? scene : sc)) };
    campaignRef.current = updated;
    setCampaign(updated);
    await saveCampaignScene(updated, scene);
  }, []);

  /** Saves on purpose over a prepared scene, always offering the way back. */
  const saveSceneWithUndo = useCallback(async (
    before: Scene,
    after: Scene,
    nextEnteredStage: DisplayState,
    message: string,
    errorMessage: string
  ) => {
    try {
      await replaceScene(after);
      setEnteredStage(nextEnteredStage);
      toast.success(message, {
        action: {
          label: 'Deshacer',
          onClick: () => {
            setEnteredStage(null);
            replaceScene(before)
              .then(() => toast.success(`"${before.name}" volvió a como estaba guardada`))
              .catch(() => toast.error('No se pudo deshacer el guardado.'));
          },
        },
      });
    } catch {
      toast.error(errorMessage);
    }
  }, [replaceScene]);

  // Toast buttons act later, on the stage of that moment
  const stageRef = useRef({ display: activeDisplay, entered: enteredStage });
  stageRef.current = { display: activeDisplay, entered: enteredStage };

  // Scene Selection (auto-snapshots outgoing scene & restores target scene's full conditions)
  const selectScene = (scene: Scene, options?: { skipOutgoingSnapshot?: boolean }) => {
    const outgoingSceneId = activeDisplay.currentSceneId;
    if (outgoingSceneId && outgoingSceneId !== scene.id) {
      setPreviousSceneId(outgoingSceneId);
    }

    if (operationMode === 'live') {
      createAutoCheckpoint(`Cambio de Escena a "${scene.name}"`, liveState);
    }

    // Save current scene fog before switching & restore target scene's saved fog (if any)
    let restoredFog: MapFogState = { enabled: false, revealedAreas: [] };
    try {
      const rawFogMap = localStorage.getItem('vp_scene_fog_map');
      const fogMap: Record<string, MapFogState> = rawFogMap ? JSON.parse(rawFogMap) : {};
      if (outgoingSceneId && activeDisplay.mapFog) {
        fogMap[outgoingSceneId] = activeDisplay.mapFog;
        localStorage.setItem('vp_scene_fog_map', JSON.stringify(fogMap));
      }
      if (fogMap[scene.id]) {
        restoredFog = fogMap[scene.id];
      }
    } catch {
      // Ignore storage failures
    }

    // Snapshot outgoing scene changes back to campaign so returning later restores everything cleanly
    let resolvedTargetScene = scene;
    if (!options?.skipOutgoingSnapshot && campaign && outgoingSceneId && outgoingSceneId !== scene.id) {
      const outgoingScene = campaign.scenes.find((s) => s.id === outgoingSceneId);
      if (outgoingScene) {
        const { scene: snapshottedOutgoing, startedToDiffer } = rememberPlayedScene(
          outgoingScene,
          activeDisplay,
          enteredStage,
          campaign.characters || []
        );
        if (startedToDiffer) {
          toast(`"${outgoingScene.name}" quedó como la jugaste`, {
            description: 'Lo que habías preparado se conserva.',
            action: { label: 'Volver a lo preparado', onClick: () => handleRestorePreparedScene(outgoingScene.id) },
          });
        }
        const updatedScenes = campaign.scenes.map((sc) =>
          sc.id === outgoingSceneId ? snapshottedOutgoing : sc
        );
        const updatedCamp: Campaign = { ...campaign, scenes: updatedScenes };
        campaignRef.current = updatedCamp;
        setCampaign(updatedCamp);
        void saveCampaignScene(updatedCamp, snapshottedOutgoing).catch(() => {});
        resolvedTargetScene = updatedScenes.find((sc) => sc.id === scene.id) || scene;
      }
    }

    const nextDisplayPreview = applySceneConditionsToDisplay(
      activeDisplay,
      resolvedTargetScene,
      campaign?.characters || [],
      { fallbackFog: restoredFog }
    );
    setEnteredStage(nextDisplayPreview);

    updateDisplay(
      (prev) =>
        applySceneConditionsToDisplay(prev, resolvedTargetScene, campaign?.characters || [], {
          fallbackFog: restoredFog,
        }),
      `Cambio de Escena a "${resolvedTargetScene.name}"`
    );

    if (operationMode === 'live' && resolvedTargetScene.ambientAudioUrl) {
      soundEngine.setAmbient(
        nextDisplayPreview.ambientAudioUrl,
        Boolean(nextDisplayPreview.ambientPlaying),
        nextDisplayPreview.ambientVolume,
        true
      );
    }
  };

  /** Brings back what was prepared before the game changed it; if the scene is on stage, the stage too. */
  const handleRestorePreparedScene = (sceneId: string) => {
    const before = campaignRef.current?.scenes.find((sc) => sc.id === sceneId);
    if (!before) return;
    const prepared = restorePreparedScene(before);
    const { display: displayBefore, entered: enteredBefore } = stageRef.current;
    const isOnStage = displayBefore.currentSceneId === sceneId;
    replaceScene(prepared).catch(() => toast.error('No se pudo guardar la escena.'));
    if (isOnStage) {
      const restoredStage = applySceneConditionsToDisplay(displayBefore, prepared, campaignRef.current?.characters || []);
      setEnteredStage(restoredStage);
      updateDisplay(() => restoredStage, `Volver a lo preparado en "${prepared.name}"`);
    }
    toast.success(`"${prepared.name}" volvió a lo preparado`, {
      action: {
        label: 'Deshacer',
        onClick: () => {
          replaceScene(before).catch(() => toast.error('No se pudo deshacer.'));
          if (isOnStage && stageRef.current.display.currentSceneId === sceneId) {
            setEnteredStage(enteredBefore);
            updateDisplay(() => displayBefore, `Deshacer: volver a lo preparado en "${prepared.name}"`);
          }
        },
      },
    });
  };

  const activeScene = campaign?.scenes.find((sc) => sc.id === activeDisplay.currentSceneId);
  const canRestorePreparedScene = useMemo(() => {
    if (!activeScene) return false;
    if (activeScene.preparedState) return true;
    const entered = enteredStage?.currentSceneId === activeScene.id
      ? enteredStage
      : getPreparedStage(activeScene, activeDisplay, campaign?.characters || []);
    return !isSameStage(entered, activeDisplay);
  }, [activeScene, activeDisplay, enteredStage, campaign?.characters]);

  // Cycle previous / next map with Alt+ArrowLeft / Alt+ArrowRight
  const cycleCampaignScene = useCallback(
    (delta: -1 | 1) => {
      if (!campaign || campaign.scenes.length < 2) return;
      const currentIdx = campaign.scenes.findIndex((s) => s.id === activeDisplay.currentSceneId);
      const baseIdx = currentIdx >= 0 ? currentIdx : 0;
      const nextIdx = (baseIdx + delta + campaign.scenes.length) % campaign.scenes.length;
      selectScene(campaign.scenes[nextIdx]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [campaign, activeDisplay.currentSceneId, operationMode]
  );

  const previousScene =
    previousSceneId && previousSceneId !== activeDisplay.currentSceneId
      ? campaign?.scenes.find((s) => s.id === previousSceneId) || null
      : null;

  const activeSceneForPresentation = campaign?.scenes.find((item) => item.id === activeDisplay.currentSceneId);
  const activeVariantForPresentation = activeSceneForPresentation?.variants?.find((item) => item.id === activeDisplay.activeVariantId);
  const remainingPresentationCues = getSceneRevealCueSequence(activeDisplay.props || [], activeDisplay.characters || []);
  const currentRevealHistory = (activeDisplay.sceneRevealHistory || []).filter((entry) =>
    entry.sceneId === activeDisplay.currentSceneId && entry.variantId === activeDisplay.activeVariantId
  );
  const nextPresentationCue = remainingPresentationCues[0];
  const nextPresentationSettings = nextPresentationCue
    ? activeVariantForPresentation?.presentationCueSettings?.[nextPresentationCue.key]
      || activeSceneForPresentation?.presentationCueSettings?.[nextPresentationCue.key]
    : undefined;
  const presentationStep = nextPresentationCue
    ? {
        label: nextPresentationSettings?.label?.trim() || nextPresentationCue.label,
        index: currentRevealHistory.length + 1,
        total: currentRevealHistory.length + remainingPresentationCues.length,
        elements: [
          ...nextPresentationCue.propIds.map((id) => activeDisplay.props?.find((prop) => prop.id === id)?.name || 'Imagen'),
          ...nextPresentationCue.characterIds.map((id) => activeDisplay.characters.find((character) => character.id === id)?.name || 'Personaje'),
        ],
      }
    : undefined;

  const handleRevealNextSceneCue = () => {
    const cue = getNextSceneRevealCue(activeDisplay.props || [], activeDisplay.characters || []);
    if (!cue) return;
    const scene = campaign?.scenes.find((item) => item.id === activeDisplay.currentSceneId);
    const variant = scene?.variants?.find((item) => item.id === activeDisplay.activeVariantId);
    const effects = variant?.presentationCueSettings?.[cue.key] || scene?.presentationCueSettings?.[cue.key];
    const transitions = createRevealTransitions(cue);
    const camera = effects?.camera;
    updateDisplay((prev) => ({
      ...prev,
      props: (prev.props || []).map((prop) => cue.propIds.includes(prop.id) ? { ...prop, visible: true } : prop),
      characters: prev.characters.map((character) => cue.characterIds.includes(character.id) ? { ...character, isHidden: false } : character),
      lighting: effects?.lighting || prev.lighting,
      ...(camera ? { camera, focalPoint: camera.focalPoint, zoom: camera.zoom, manualCameraOverride: true } : {}),
      sceneRevealHistory: [
        ...(prev.sceneRevealHistory || []).filter((entry) => entry.sceneId === prev.currentSceneId && entry.variantId === prev.activeVariantId),
        {
          sceneId: prev.currentSceneId || '',
          variantId: prev.activeVariantId,
          cueKey: cue.key,
          label: effects?.label?.trim() || cue.label,
          propIds: cue.propIds,
          characterIds: cue.characterIds,
          previousLighting: prev.lighting,
          previousCamera: prev.camera || (prev.focalPoint ? { focalPoint: prev.focalPoint, zoom: prev.zoom || 1 } : undefined),
          previousManualCameraOverride: prev.manualCameraOverride,
          cameraChanged: Boolean(camera),
        },
      ],
      activeTransitions: [
        ...(prev.activeTransitions || []).filter((transition) => !transitions.some((item) => item.targetId === transition.targetId)),
        ...transitions,
      ],
    }), `Presentación: ${effects?.label?.trim() || cue.label}`);
    if (operationMode === 'live') {
      if (camera) sessionCommandBus.dispatchCameraTransform(camera, 650);
      if (effects?.sfxPreset || effects?.sfxAudioUrl) {
        sessionCommandBus.dispatchSfx(effects.sfxPreset || 'custom', effects.sfxAudioUrl, effects.sfxName || effects.label || cue.label);
      }
    }
  };

  const handleUndoLastSceneReveal = () => {
    const history = activeDisplay.sceneRevealHistory || [];
    const lastReveal = history[history.length - 1];
    const scene = campaign?.scenes.find((item) => item.id === activeDisplay.currentSceneId);
    if (!lastReveal || !scene || lastReveal.sceneId !== scene.id || lastReveal.variantId !== activeDisplay.activeVariantId) return;
    const propById = new Map((activeDisplay.props || []).map((prop) => [prop.id, prop]));
    const characterById = new Map(activeDisplay.characters.map((character) => [character.id, character]));
    const hideCue = {
      key: lastReveal.cueKey,
      label: lastReveal.label,
      propIds: lastReveal.propIds,
      characterIds: lastReveal.characterIds,
      elements: [
        ...lastReveal.propIds.map((id) => ({ id, type: 'prop' as const, animation: propById.get(id)?.revealAnimation || 'fade' as const, durationMs: propById.get(id)?.revealDurationMs || 300 })),
        ...lastReveal.characterIds.map((id) => ({ id, type: 'character' as const, animation: characterById.get(id)?.revealAnimation || 'fade' as const, durationMs: characterById.get(id)?.revealDurationMs || 300 })),
      ],
    };
    const transitions = createHideTransitions(hideCue);
    const shouldRestoreCamera = Boolean(lastReveal.cameraChanged);
    const restoreCamera = lastReveal.previousCamera || {
      focalPoint: scene.defaultCamera?.focalPoint || scene.focalPoint || { x: 50, y: 50 },
      zoom: scene.defaultCamera?.zoom ?? scene.zoom ?? 1,
    };
    updateDisplay((prev) => ({
      ...prev,
      props: (prev.props || []).map((prop) => lastReveal.propIds.includes(prop.id) ? { ...prop, visible: false } : prop),
      characters: prev.characters.map((character) => lastReveal.characterIds.includes(character.id) ? { ...character, isHidden: true } : character),
      lighting: lastReveal.previousLighting,
      ...(shouldRestoreCamera ? {
        camera: restoreCamera,
        focalPoint: restoreCamera.focalPoint,
        zoom: restoreCamera.zoom,
        manualCameraOverride: lastReveal.previousManualCameraOverride ?? false,
      } : {}),
      sceneRevealHistory: history.slice(0, -1),
      activeTransitions: [
        ...(prev.activeTransitions || []).filter((transition) => !transitions.some((item) => item.targetId === transition.targetId)),
        ...transitions,
      ],
    }), `Ocultar momento: ${lastReveal.label}`);
    if (operationMode === 'live' && shouldRestoreCamera) sessionCommandBus.dispatchCameraTransform(restoreCamera, 450);
  };

  const handleResetSceneVisibility = () => {
    const scene = campaign?.scenes.find((item) => item.id === activeDisplay.currentSceneId);
    if (!scene) return;
    const variant = scene.variants?.find((item) => item.id === activeDisplay.activeVariantId);
    const revealHistory = (activeDisplay.sceneRevealHistory || []).filter((entry) =>
      entry.sceneId === scene.id && entry.variantId === activeDisplay.activeVariantId
    );
    const firstReveal = revealHistory[0];
    const firstCameraChange = revealHistory.find((entry) => entry.cameraChanged);
    const reset = resetSceneVisibility(
      activeDisplay.props || [],
      activeDisplay.characters || [],
      getSceneVisibilityBaseline(scene, variant)
    );
    const restoreCamera = firstCameraChange?.previousCamera || {
      focalPoint: scene.defaultCamera?.focalPoint || scene.focalPoint || { x: 50, y: 50 },
      zoom: scene.defaultCamera?.zoom ?? scene.zoom ?? 1,
    };
    updateDisplay((prev) => ({
      ...prev,
      ...reset,
      ...(firstReveal ? { lighting: firstReveal.previousLighting } : {}),
      ...(firstCameraChange ? {
        camera: restoreCamera,
        focalPoint: restoreCamera.focalPoint,
        zoom: restoreCamera.zoom,
        manualCameraOverride: firstCameraChange.previousManualCameraOverride ?? false,
      } : {}),
      activeTransitions: [],
      sceneRevealHistory: [],
    }), `Restablecer presentación de "${scene.name}"`);
    if (operationMode === 'live' && firstCameraChange) sessionCommandBus.dispatchCameraTransform(restoreCamera, 450);
  };

  const handleReturnToPreviousScene = useCallback(() => {
    if (previousScene) {
      selectScene(previousScene);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previousScene, operationMode]);

  useHotkey('Alt+ArrowLeft', () => cycleCampaignScene(-1), { ignoreInputs: true, preventDefault: true });
  useHotkey('Alt+ArrowRight', () => cycleCampaignScene(1), { ignoreInputs: true, preventDefault: true });
  useHotkey('Alt+B', () => handleReturnToPreviousScene(), { ignoreInputs: true, preventDefault: true });
  useHotkey('Alt+R', () => handleRevealNextSceneCue(), { ignoreInputs: true, preventDefault: true });
  useHotkey('Alt+Shift+R', () => handleUndoLastSceneReveal(), { ignoreInputs: true, preventDefault: true });

  // Preload adjacent campaign scene backgrounds (prev/next) for zero-flash map switching
  useEffect(() => {
    if (!campaign || campaign.scenes.length < 2) return;
    const idx = campaign.scenes.findIndex((s) => s.id === activeDisplay.currentSceneId);
    const baseIdx = idx >= 0 ? idx : 0;
    const neighborIndices = [
      (baseIdx + 1) % campaign.scenes.length,
      (baseIdx - 1 + campaign.scenes.length) % campaign.scenes.length,
    ];
    const uniqueUrls = new Set<string>();
    for (const ni of neighborIndices) {
      const url = campaign.scenes[ni]?.backgroundUrl;
      if (url && url !== activeDisplay.backgroundUrl && /^(https?:|data:image\/|blob:|\/)/.test(url)) {
        uniqueUrls.add(url);
      }
    }
    const imgs: HTMLImageElement[] = [];
    uniqueUrls.forEach((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      imgs.push(img);
    });
    return () => {
      imgs.length = 0;
    };
  }, [campaign, activeDisplay.currentSceneId, activeDisplay.backgroundUrl]);

  // Persist per-scene Map Fog of War in localStorage whenever it changes
  useEffect(() => {
    if (!activeDisplay.currentSceneId || !activeDisplay.mapFog) return;
    try {
      const raw = localStorage.getItem('vp_scene_fog_map');
      const fogMap: Record<string, MapFogState> = raw ? JSON.parse(raw) : {};
      fogMap[activeDisplay.currentSceneId] = activeDisplay.mapFog;
      localStorage.setItem('vp_scene_fog_map', JSON.stringify(fogMap));
    } catch {
      // Ignore storage failures
    }
  }, [activeDisplay.currentSceneId, activeDisplay.mapFog]);

  // Persist currently active weather & lighting effects onto the active campaign scene
  const handleSaveAtmosphereToCurrentScene = useCallback(async () => {
    if (!campaign || !activeDisplay.currentSceneId) return;
    const targetScene = campaign.scenes.find((s) => s.id === activeDisplay.currentSceneId);
    if (!targetScene) return;

    const atmosphere = {
      weather: activeDisplay.weather || 'none',
      weatherIntensity: activeDisplay.weatherIntensity ?? 0.5,
      lighting: activeDisplay.lighting || 'normal',
    };
    const isClean = atmosphere.weather === 'none' && atmosphere.lighting === 'normal';
    await saveSceneWithUndo(
      targetScene,
      commitSceneFields(targetScene, atmosphere),
      { ...(enteredStage?.currentSceneId === targetScene.id ? enteredStage : getPreparedStage(targetScene, activeDisplay, campaign.characters || [])), ...atmosphere },
      isClean
        ? `Mapa "${targetScene.name}" guardado sin efectos`
        : `Efectos guardados en "${targetScene.name}"`,
      'No se pudieron guardar los efectos en el mapa.'
    );
  }, [campaign, activeDisplay, enteredStage, saveSceneWithUndo]);

  // Persist currently placed map images (props) onto the active campaign scene
  const handleSavePropsToCurrentScene = useCallback(async () => {
    if (!campaign || !activeDisplay.currentSceneId) return;
    const targetScene = campaign.scenes.find((s) => s.id === activeDisplay.currentSceneId);
    if (!targetScene) return;

    const props = activeDisplay.props || [];
    await saveSceneWithUndo(
      targetScene,
      commitSceneFields(targetScene, { props }),
      { ...(enteredStage?.currentSceneId === targetScene.id ? enteredStage : getPreparedStage(targetScene, activeDisplay, campaign.characters || [])), props },
      `Imágenes guardadas en "${targetScene.name}"`,
      'No se pudieron guardar las imágenes en el mapa.'
    );
  }, [campaign, activeDisplay, enteredStage, saveSceneWithUndo]);

  // Persist complete live stage state (background, fitMode, camera, props, characters, weather, lighting, grid, fog, audio) onto active scene
  const handleSaveFullSceneState = useCallback(async () => {
    if (!campaign || !activeDisplay.currentSceneId) return;
    const targetScene = campaign.scenes.find((s) => s.id === activeDisplay.currentSceneId);
    if (!targetScene) return;

    await saveSceneWithUndo(
      targetScene,
      commitWholeScene(mergeDisplayIntoScene(targetScene, activeDisplay)),
      activeDisplay,
      `Escenario "${targetScene.name}" guardado completo`,
      'No se pudo guardar el escenario completo.'
    );
  }, [campaign, activeDisplay, saveSceneWithUndo]);

  // Macro Execution
  const handleExecuteMacro = (macro: CinematicMacro) => {
    executeMacro(macro, liveState, (updater) => {
      updateDisplay(updater, `Momento: ${macro.name}`, true);
    });
  };

  const handleLoadMacroToStaging = (macro: CinematicMacro) => {
    const accumulated = accumulateMacroToState(macro, stagedState);
    updateDisplay(() => accumulated, `Cargado Borrador: ${macro.name}`, false);
    setOperationMode('staging');
    setPreviewTab('staged');
    soundEngine.playSynth('magic_spell');
  };

  const handleUpdateMacros = async (updatedMacros: CinematicMacro[]) => {
    if (!campaign) return;
    const updatedCamp = { ...campaign, macros: updatedMacros };
    await setCampaign(updatedCamp);
  };

  // Atmospheric / Direct Actions Hook
  const {
    setWeatherEffect,
    setWeatherIntensityVal,
    setLightingPreset,
    toggleBlackout,
    triggerLightning,
    triggerScreenShake,
    updateBanner,
    toggleAmbientAudio,
    toggleAmbientPlay,
    playSfx,
  } = useMasterAtmosphereActions({
    activeDisplay,
    updateDisplay,
    broadcastMessage,
  });

  // Emergency Actions Hook
  const {
    isMuted: isMasterAudioMuted,
    toggleMuteTotal: handleToggleMuteTotal,
    toggleBlackout: handleToggleBlackout,
    cancelRunningMacro: handleCancelRunningMacro,
    createQuickCheckpoint: handleCreateQuickCheckpoint,
    checkpointReceipt,
    muteReceipt,
    blackoutReceipt,
  } = useEmergencyActions({
    isBlackout: activeDisplay.isBlackout,
    updateDisplay,
    runningMacro,
    cancelMacro,
    restoreSnapshot,
    liveState,
    campaignId: campaign?.id || 'camp-default',
    saveCheckpoint,
  });

  // Favorites Actions Hook
  const {
    saveFavorites: handleSaveFavorites,
    executeFavorite: handleExecuteFavorite,
  } = useFavoritesActions({
    campaign,
    updateCampaign: async (c) => {
      setCampaign(c);
    },
    setCampaign,
    selectScene,
    handleExecuteMacro,
    liveState,
    saveCheckpoint,
  });

  const handlePublishAllStagedWithAck = useCallback(async (): Promise<boolean> => {
    publishAllStaged();
    const cmdId = sessionCommandBus.dispatchFullState(stagedState, sessionRevision + 1);
    const receipt = await sessionCommandBus.waitForResult(cmdId, 5000);
    return receipt.status === 'applied';
  }, [publishAllStaged, stagedState, sessionRevision]);

  const handlePrepareSceneInStaging = (scene: Scene) => {
    setOperationMode('staging');
    setPreviewTab('staged');
    updateDisplay(
      (prev) => applySceneConditionsToDisplay(prev, scene, campaign?.characters || []),
      `Preparada en Borrador: "${scene.name}"`
    );
    toast.success(`"${scene.name}" quedó en el borrador`, { description: 'La Mesa no cambia hasta que publiques.' });
  };

  const handleSetCameraTransform = async (camera: any, durationMs: number = 800) => {
    updateDisplay((prev) => ({ ...prev, camera }), `Cámara: Zoom ${camera.zoom.toFixed(1)}x`, true);
    const cmdId = sessionCommandBus.dispatchCameraTransform(camera, durationMs);
    await sessionCommandBus.waitForResult(cmdId, 5000);
  };

  const handleResetCamera = async () => {
    await handleSetCameraTransform({ focalPoint: { x: 50, y: 50 }, zoom: 1.0 }, 600);
  };

  // Director Overlay Handlers Hook
  const {
    handleDirectorUpdateCharacter,
    handleDirectorAddCharacter,
    handleDirectorLiveDragMove,
    handleDirectorUpdateMultiplePositions,
    handleDirectorFocusCamera,
    handleSaveCameraPreset,
    handleDirectorReorderLayers,
    handleDirectorUpdateProp,
    handleDirectorSaveWaypoint,
    handleDirectorDeleteWaypoint,
    handleDirectorSaveOcclusionRegion,
    handleDirectorDeleteOcclusionRegion,
  } = useDirectorHandlers({
    operationMode,
    previewTab,
    liveState,
    sessionRevision,
    currentScene,
    campaign,
    setCampaign,
    updateDisplay,
    handleSetCameraTransform,
  });

  // Combat Coordinator Hook
  const {
    handleNextCombatTurn,
    handlePrevCombatTurn,
    handleToggleCombatTimer,
    handleAddCombatTimerSeconds,
    handleResetCombatTimer,
    handleToggleCombatTimerVisibility,
    handleFocusCombatant,
    handleToggleCombatTrackingMode,
    handleToggleDmSpeakingDucked,
    handleSelectDuckingPreset,
    handleUpdateCombatantHp,
    handleToggleCombatantCondition,
    handleStartCombat,
    handleEndCombat,
  } = useCombatCoordinator({
    liveState,
    updateDisplay,
    handleSetCameraTransform,
    onCombatTurnAdvanced: (desc, nextState) => {
      createAutoCheckpoint(desc, nextState);
    },
  });

  // Session Scene Handlers Hook
  const {
    executedActionLineIds,
    selectedChoiceIds,
    setSelectedChoiceIds,
    executingInteractionId,
    handleSelectSceneVariant,
    handleSelectSituation,
    handleApplySoundtrack,
    handleSaveBiomeProfiles,
    handleApplyLightingPreset,
    handleSaveLightingPreset,
    handleUpdateSceneLights,
    handleUpdateZoneEmitters,
    handleSaveCompositorCharacters,
    handlePreviewCompositorCharacters,
    handleSaveCompositionPreset,
    handleUpdateCampaignCharacter,
    handlePublishDialogue,
    handleRepeatDialogueActions,
    handleDismissDialogue,
    handleCompleteDialogueText,
    handleSaveConversation,
    handleTriggerInteraction,
    handleApplySessionPrepDraft,
    handleSaveSessionPrepDraft,
    handleProjectHandout,
    handleDismissHandout,
    handleSaveHandouts,
    handleDeleteHandout,
    handleProjectRecap,
    handleDismissRecap,
    handleSaveRecap,
    handleRevealCharacterAppearance,
    handleRevealCharacterIdentity,
  } = useSessionSceneHandlers({
    campaign,
    setCampaign,
    liveState,
    activeDisplay,
    sessionRevision,
    updateDisplay,
    setOperationMode,
    handleExecuteMacro,
    handleSetCameraTransform,
    handleResetCamera,
  });

  // Campaign Management Hook
  const {
    diceLog,
    handleSwitchCampaign,
    handleDuplicateCampaign,
    handleDeleteCampaign,
    openEditSceneModal,
    openEditCharModal,
    summonCharacter,
    dismissCharacter,
    dismissCharacters,
    toggleSpeaking,
    changeCharacterPosition,
    changeCharacterExpression,
    rollDice,
    handleResetDemo,
    exportCampaignJSON,
    importCampaignJSON,
  } = useCampaignManagement({
    campaign,
    setCampaign,
    campaignList,
    setCampaignList,
    setCheckpointsList,
    setEncountersList,
    activeDisplay,
    updateDisplay,
    selectScene,
    setShowCampaignPickerModal,
    setShowSummonModal,
    setEditingScene,
    setShowNewSceneModal,
    setEditingChar,
    setShowNewCharModal,
  });

  const handleAmbientVolumeChange = (vol: number) => {
    updateDisplay((prev) => ({ ...prev, ambientVolume: vol }), `Volumen Música: ${Math.round(vol * 100)}%`);
    if (operationMode === 'live' && activeDisplay.ambientAudioUrl) {
      soundEngine.setAmbient(activeDisplay.ambientAudioUrl, activeDisplay.ambientPlaying, vol, false);
    }
  };

  const handleLoadSessionFromLibrary = async (loadedSession: GameSession, mode: 'live' | 'staged') => {
    if (mode === 'live' && loadedSession.liveState) {
      const recoveredLiveState = await recoverDisplayStateImageSources(loadedSession.liveState);
      initSessionState(recoveredLiveState);
      broadcastFullState(recoveredLiveState);
    } else {
      const targetState = loadedSession.stagedState || loadedSession.liveState;
      if (targetState) {
        setStagedStateOnly(await recoverDisplayStateImageSources(targetState));
      }
    }
    setShowSessionLibraryModal(false);
  };

  const handleOpenSaveScenePreset = () => {
    setScenePresetMode('save');
    setShowScenePresetModal(true);
  };

  const handleOpenInsertScenePreset = () => {
    setScenePresetMode('insert');
    setShowScenePresetModal(true);
  };

  const handlePresetInstantiated = async (updatedSession: GameSession) => {
    if (updatedSession.stagedState) {
      setStagedStateOnly(await recoverDisplayStateImageSources(updatedSession.stagedState));
    }
  };

  const handleSaveInitialBaseline = async () => {
    const current = gameSessionService.getCurrentSession();
    if (!current) return;
    try {
      await gameSessionService.saveInitialBaseline(
        current.id,
        stagedState,
        `Línea base fijada (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`
      );
      alert('Configuración inicial guardada con éxito. Los nuevos grupos comenzarán desde este estado preparado.');
    } catch (err) {
      console.error('Error al guardar línea base inicial:', err);
      alert('Error al guardar configuración inicial.');
    }
  };

  // Record active room code in persistent room history so Display or Master can reopen it later
  useEffect(() => {
    if (!roomCode) return;
    recordRoomVisit({
      roomCode,
      lastRole: 'master',
      lastSceneName: liveState.sceneName,
      campaignTitle: campaign?.title,
    });
  }, [roomCode, liveState.sceneName, campaign?.title]);

  const joinUrl = `${window.location.origin}${window.location.pathname}#join=${roomCode}${pairingSecret ? `&secret=${pairingSecret}` : ''}`;

  return (
    <div className={`master-controller-root ${partyMode ? 'party-mode-active' : ''} ${!partyControlsVisible ? 'party-controls-hidden' : ''}`}>
      {/* HEADER SECTION (Modularized) */}
      <MasterHeader
        campaign={campaign}
        roomCode={roomCode}
        pairingSecret={pairingSecret}
        connectionStatus={connectionStatus}
        latencyMs={latencyMs}
        isSimpleMode={isSimpleMode}
        onChangeComplexityMode={handleChangeComplexityMode}
        onForceResync={() => {
          broadcastFullState(liveState);
          toast.success('Escena reenviada a la Mesa');
        }}
        onToggleRemoteRotateTablet={() => {
          const nextRot = liveState.displayRotation === 180 ? 0 : 180;
          updateDisplay(
            (prev) => ({ ...prev, displayRotation: nextRot }),
            nextRot === 180 ? 'Rotar Tablet 180°' : 'Restaurar rotación de Tablet'
          );
        }}
        pastEvents={pastEvents}
        futureEvents={futureEvents}
        undo={undo}
        redo={redo}
        onExitToLobby={onExitToLobby}
        connectToRoom={connectToRoom}
        versionCompatibility={versionCompatibility}
        runningMacro={runningMacro}
        cancelMacro={cancelMacro}
        restoreSnapshot={restoreSnapshot}
        operationMode={operationMode}
        pendingChangesCount={pendingChangesCount}
        onToggleOperationMode={handleToggleOperationMode}
        previewTab={previewTab}
        setPreviewTab={setPreviewTab}
        liveState={liveState}
        stagedState={stagedState}
        activeDisplay={activeDisplay}
        currentScene={currentScene}
        mesaTelemetry={mesaTelemetry}
        pendingCommandsCount={pendingCommandsCount}
        publishAllStaged={publishAllStaged}
        discardStaged={discardStaged}
        toggleBlackout={toggleBlackout}
        triggerLightning={triggerLightning}
        triggerScreenShake={triggerScreenShake}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        sessionViewMode={sessionViewMode}
        hideMiniPreview={activeTab === 'live' && sessionViewMode === 'session'}
        hideQuickActionsBar={true}
        onOpenCampaignPicker={() => setShowCampaignPickerModal(true)}
        onOpenQuickMoments={() => setShowQuickMoments(true)}
        onOpenHistory={() => setShowHistoryModal(true)}
        onOpenCheckpoints={() => setShowCheckpointsModal(true)}
        onOpenDiagnostics={() => setShowDiagnosticsModal(true)}
        onOpenFullScreenPreview={() => setShowFullScreenPreview(true)}
        onOpenSelectivePublish={() => setShowSelectivePublishModal(true)}
        onSaveCameraPreset={handleSaveCameraPreset}
        onSaveWaypoint={handleDirectorSaveWaypoint}
        onSaveOcclusionRegion={handleDirectorSaveOcclusionRegion}
        onDeleteWaypoint={handleDirectorDeleteWaypoint}
        onDeleteOcclusionRegion={handleDirectorDeleteOcclusionRegion}
        onUpdateCharacter={handleDirectorUpdateCharacter}
        onUpdateProp={handleDirectorUpdateProp}
        onReorderLayers={handleDirectorReorderLayers}
        onUpdateCampaignCharacter={handleUpdateCampaignCharacter}
        onUpdateMultipleCharacterPositions={handleDirectorUpdateMultiplePositions}
        onFocusCamera={handleDirectorFocusCamera}
        onOpenCharacterLibrary={() => setShowSummonModal(true)}
        onRemoveCharacters={dismissCharacters}
        onAddCharacter={handleDirectorAddCharacter}
        onLiveDragMove={handleDirectorLiveDragMove}
      />

      <MasterCommandPalette
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        scenes={campaign?.scenes || []}
        currentSceneId={activeDisplay.currentSceneId}
        onSelectScene={selectScene}
        onCreateNewScene={() => {
          setEditingScene(null);
          setShowNewSceneModal(true);
        }}
        onOpenQuickMoments={() => setShowQuickMoments(true)}
        onOpenHistory={() => setShowHistoryModal(true)}
        onOpenCheckpoints={() => setShowCheckpointsModal(true)}
        onOpenDiagnostics={() => setShowDiagnosticsModal(true)}
        onOpenFullScreenPreview={() => setShowFullScreenPreview(true)}
        onOpenSessionPrepWizard={() => setShowSessionPrepWizardModal(true)}
        onOpenReadiness={() => setShowReadinessModal(true)}
      />

      {/* MAIN CONTENT AREA */}
      <main className={`master-content ${activeTab === 'live' && sessionViewMode === 'session' ? 'is-modular-split' : ''}`}>
        {/* TAB 1: LIVE STAGE / SESSION PANEL */}
        {activeTab === 'live' && sessionViewMode === 'session' && (
          <SessionPanel
            campaign={campaign}
            liveState={liveState}
            stagedState={stagedState}
            operationMode={operationMode}
            isSimpleMode={isSimpleMode}
            mesaAspectRatio={mesaTelemetry?.viewport?.aspectRatio}
            pendingChangesCount={pendingChangesCount}
            connectionStatus={connectionStatus}
            latencyMs={latencyMs}
            roomCode={roomCode}
            onSelectScene={selectScene}
            onPrepareSceneInStaging={handlePrepareSceneInStaging}
            onPublishAllStaged={handlePublishAllStagedWithAck}
            onOpenSelectivePublish={() => setShowSelectivePublishModal(true)}
            onDiscardStaged={discardStaged}
            onToggleOperationMode={handleToggleOperationMode}
            onUndo={undo}
            pastEvents={pastEvents}
            onOpenHistory={() => setShowHistoryModal(true)}
            onSaveManualCheckpoint={handleQuickSaveSessionCheckpoint}
            onOpenCheckpoints={() => setShowCheckpointsModal(true)}
            onTriggerLightning={triggerLightning}
            onTriggerShake={triggerScreenShake}
            onToggleBlackout={toggleBlackout}
            onToggleBanner={() => {
              const next = !activeDisplay.locationBanner.visible;
              updateDisplay(
                (prev) => ({ ...prev, locationBanner: { ...prev.locationBanner, visible: next } }),
                `Cartel: ${next ? 'Visible' : 'Oculto'}`
              );
            }}
            onToggleAmbientAudio={toggleAmbientAudio}
            onExecuteFavorite={handleExecuteFavorite}
            onOpenManageFavorites={() => setShowManageFavoritesModal(true)}
            onSwitchToTab={(tab) => setActiveTab(tab)}
            onToggleClassicView={() => setSessionViewMode('classic')}
            onOpenCompositor={() => setShowCompositorModal(true)}
            onSelectSceneVariant={handleSelectSceneVariant}
            onRevealNextSceneCue={handleRevealNextSceneCue}
            onUndoLastSceneReveal={handleUndoLastSceneReveal}
            lastSceneRevealLabel={activeDisplay.sceneRevealHistory?.[activeDisplay.sceneRevealHistory.length - 1]?.label}
            presentationStep={presentationStep}
            onResetSceneVisibility={handleResetSceneVisibility}
            onNextCombatTurn={handleNextCombatTurn}
            onPrevCombatTurn={handlePrevCombatTurn}
            onUpdateCombatantHp={handleUpdateCombatantHp}
            onToggleCombatantCondition={handleToggleCombatantCondition}
            onStartCombat={handleStartCombat}
            onEndCombat={handleEndCombat}
            onPublishDialogue={handlePublishDialogue}
            onDismissDialogue={handleDismissDialogue}
            onCompleteDialogueText={handleCompleteDialogueText}
            onSetCameraTransform={handleSetCameraTransform}
            onResetCamera={handleResetCamera}
            onOpenNewConversation={() => {
              setEditingConversation(null);
              setShowConversationEditor(true);
            }}
            onOpenEditConversation={(conv) => {
              setEditingConversation(conv);
              setShowConversationEditor(true);
            }}
            onRepeatActions={handleRepeatDialogueActions}
            executedActionLineIds={executedActionLineIds}
            selectedChoiceIds={selectedChoiceIds}
            onSelectBranchChoice={(choice) => {
              setSelectedChoiceIds((prev) => ({ ...prev, [choice.id]: choice.id }));
            }}
            onUpdateSceneLights={handleUpdateSceneLights}
            onUpdateZoneEmitters={handleUpdateZoneEmitters}
            onRevealCharacterAppearance={handleRevealCharacterAppearance}
            onRevealCharacterIdentity={handleRevealCharacterIdentity}
            onTriggerInteraction={handleTriggerInteraction}
            executingInteractionId={executingInteractionId}
            onOpenRevelationJournal={() => setShowRevelationJournalModal(true)}
            onOpenSessionPrepWizard={() => setShowSessionPrepWizardModal(true)}
            onFocusCombatant={handleFocusCombatant}
            onToggleCombatTrackingMode={handleToggleCombatTrackingMode}
            onToggleDmSpeakingDucked={handleToggleDmSpeakingDucked}
            onSelectDuckingPreset={handleSelectDuckingPreset}
            onOpenHandoutViewer={() => setShowHandoutViewerModal(true)}
            onOpenCampaignRecap={() => setShowCampaignRecapModal(true)}
            onOpenSoundboard={() => setShowSoundboardModal(true)}
            lightningConfig={lightningConfig}
            onToggleAutoStorm={handleToggleAutoStorm}
            onToggleDisableFlash={handleToggleDisableFlash}
            onOpenBiomeSoundtrack={() => setShowBiomeSoundtrackModal(true)}
            onSelectSituation={handleSelectSituation}
            onOpenLightingPresets={() => setShowLightingPresetsModal(true)}
            onOpenChronicleExport={() => setShowChronicleExportModal(true)}
            onToggleCombatTimer={handleToggleCombatTimer}
            onAddCombatTimerSeconds={handleAddCombatTimerSeconds}
            onResetCombatTimer={handleResetCombatTimer}
            onToggleCombatTimerVisibility={handleToggleCombatTimerVisibility}
            onOpenSessionLibrary={() => setShowSessionLibraryModal(true)}
            onOpenResourcePacks={() => setShowResourcePacksModal(true)}
            onOpenSaveScenePreset={handleOpenSaveScenePreset}
            onOpenInsertScenePreset={handleOpenInsertScenePreset}
            onSaveInitialBaseline={handleSaveInitialBaseline}
            onEvaluateReadiness={() => setShowReadinessModal(true)}
            backupStatus={gameSessionService.getBackupStatus(gameSessionService.getCurrentSession())}
            lastExportIsComplete={gameSessionService.getCurrentSession()?.lastExportIsComplete}
            onUpdateCharacter={handleDirectorUpdateCharacter}
            onUpdateDisplayField={(field, value, desc) => {
              updateDisplay((prev) => ({ ...prev, [field]: value }), desc);
            }}
            onOpenCharacterLibrary={() => setShowSummonModal(true)}
            onDismissCharacter={dismissCharacter}
            onOpenFullScreenPreview={() => setShowFullScreenPreview(true)}
            canUndo={pastEvents.length > 0}
            hasRunningMacro={!!runningMacro}
            runningMacroName={runningMacro?.macro.name}
            onCancelMacro={handleCancelRunningMacro}
            isMuted={isMasterAudioMuted}
            onToggleMuteTotal={handleToggleMuteTotal}
            onCreateNewScene={() => {
              setEditingScene(null);
              setShowNewSceneModal(true);
            }}
            onEditScene={(scene) => openEditSceneModal(scene)}
            onSavePropsToScene={() => {
              void handleSavePropsToCurrentScene();
            }}
            onSaveFullSceneState={() => {
              void handleSaveFullSceneState();
            }}
            onRestorePreparedScene={
              canRestorePreparedScene && activeScene ? () => handleRestorePreparedScene(activeScene.id) : undefined
            }
            previousScene={previousScene}
            onReturnToPreviousScene={previousScene ? handleReturnToPreviousScene : undefined}
            onSaveAtmosphereToScene={() => {
              void handleSaveAtmosphereToCurrentScene();
            }}
          />
        )}

        <MasterMainTabs
          activeTab={activeTab}
          sessionViewMode={sessionViewMode}
          setActiveTab={setActiveTab}
          campaign={campaign}
          campaignRef={campaignRef}
          setCampaign={setCampaign}
          currentScene={currentScene}
          activeDisplay={activeDisplay}
          liveState={liveState}
          operationMode={operationMode}
          updateDisplay={updateDisplay}
          updateBanner={updateBanner}
          selectScene={selectScene}
          toggleAmbientPlay={toggleAmbientPlay}
          handleAmbientVolumeChange={handleAmbientVolumeChange}
          setShowSummonModal={setShowSummonModal}
          onOpenCompositor={() => setShowCompositorModal(true)}
          changeCharacterPosition={changeCharacterPosition}
          dismissCharacter={dismissCharacter}
          toggleSpeaking={toggleSpeaking}
          changeCharacterExpression={changeCharacterExpression}
          setWeatherEffect={setWeatherEffect}
          setWeatherIntensityVal={setWeatherIntensityVal}
          setLightingPreset={setLightingPreset}
          playSfx={playSfx}
          handleExecuteMacro={handleExecuteMacro}
          handleLoadMacroToStaging={handleLoadMacroToStaging}
          handleUpdateMacros={handleUpdateMacros}
          encountersList={encountersList}
          setEncountersList={setEncountersList}
          createAutoCheckpoint={createAutoCheckpoint}
          broadcastMessage={broadcastMessage}
          diceLog={diceLog}
          rollDice={rollDice}
          setShowCampaignPickerModal={setShowCampaignPickerModal}
          exportCampaignJSON={exportCampaignJSON}
          importCampaignJSON={importCampaignJSON}
          handleResetDemo={handleResetDemo}
          setEditingScene={setEditingScene}
          setShowNewSceneModal={setShowNewSceneModal}
          openEditSceneModal={openEditSceneModal}
          setEditingChar={setEditingChar}
          setShowNewCharModal={setShowNewCharModal}
          openEditCharModal={openEditCharModal}
          onOpenResourcePacks={() => setShowResourcePacksModal(true)}
          onRevealNextSceneCue={handleRevealNextSceneCue}
          onResetSceneVisibility={handleResetSceneVisibility}
          onSavePropsToScene={() => {
            void handleSavePropsToCurrentScene();
          }}
          onSwitchToModularView={() => setSessionViewMode('session')}
        />
      </main>

      {/* EMERGENCY DOCK (PERMANENT & ACCESSIBLE) */}
      <EmergencyDock
        isBlackout={activeDisplay.isBlackout}
        onToggleBlackout={handleToggleBlackout}
        isMuted={isMasterAudioMuted}
        onToggleMuteTotal={handleToggleMuteTotal}
        hasRunningMacro={!!runningMacro}
        runningMacroName={runningMacro?.macro.name}
        onCancelMacro={handleCancelRunningMacro}
        onCreateQuickCheckpoint={handleCreateQuickCheckpoint}
        connectionStatus={connectionStatus}
        checkpointReceipt={checkpointReceipt}
        muteReceipt={muteReceipt}
        blackoutReceipt={blackoutReceipt}
        isSimpleMode={isSimpleMode}
      />

      {/* PARTY MODE CONTROL (Modularized) */}
      <PartyModeControl
        partyMode={partyMode}
        setPartyMode={setPartyMode}
        partyMenuOpen={partyMenuOpen}
        setPartyMenuOpen={setPartyMenuOpen}
        partyControlsVisible={partyControlsVisible}
        setPartyControlsVisible={setPartyControlsVisible}
        partyKeepAwake={partyKeepAwake}
        setPartyKeepAwake={setPartyKeepAwake}
        partyImmersive={partyImmersive}
        setPartyImmersive={setPartyImmersive}
      />

      {/* PRIMARY MODALS LAYER (Modularized with Zustand) */}
      <MasterPrimaryModals
        campaign={campaign}
        setCampaign={setCampaign}
        campaignList={campaignList}
        setCampaignList={setCampaignList}
        previewTab={previewTab}
        setPreviewTab={setPreviewTab}
        currentScene={currentScene}
        mesaTelemetry={mesaTelemetry}
        pendingCommandsCount={pendingCommandsCount}
        checkpointsList={checkpointsList}
        roomCode={roomCode}
        pairingSecret={pairingSecret}
        connectionStatus={connectionStatus}
        latencyMs={latencyMs}
        joinUrl={joinUrl}
        editingScene={editingScene}
        setEditingScene={setEditingScene}
        editingChar={editingChar}
        setEditingChar={setEditingChar}
        broadcastFullState={broadcastFullState}
        connectToRoom={connectToRoom}
        handleExecuteMacro={handleExecuteMacro}
        handleLoadMacroToStaging={handleLoadMacroToStaging}
        handleRestoreFromHistory={handleRestoreFromHistory}
        handleSaveManualCheckpoint={handleSaveManualCheckpoint}
        handleRestoreCheckpoint={handleRestoreCheckpoint}
        handleDeleteCheckpoint={handleDeleteCheckpoint}
        handleSwitchCampaign={handleSwitchCampaign}
        handleDuplicateCampaign={handleDuplicateCampaign}
        handleDeleteCampaign={handleDeleteCampaign}
        selectScene={selectScene}
        summonCharacter={summonCharacter}
        onSaveCameraPreset={handleSaveCameraPreset}
        onSaveWaypoint={handleDirectorSaveWaypoint}
        onSaveOcclusionRegion={handleDirectorSaveOcclusionRegion}
        onDeleteWaypoint={handleDirectorDeleteWaypoint}
        onDeleteOcclusionRegion={handleDirectorDeleteOcclusionRegion}
        onUpdateCharacter={handleDirectorUpdateCharacter}
        onUpdateProp={handleDirectorUpdateProp}
        onReorderLayers={handleDirectorReorderLayers}
        onUpdateCampaignCharacter={handleUpdateCampaignCharacter}
        onUpdateMultipleCharacterPositions={handleDirectorUpdateMultiplePositions}
        onFocusCamera={handleDirectorFocusCamera}
        onOpenCharacterLibrary={() => setShowSummonModal(true)}
        onRemoveCharacters={dismissCharacters}
        onAddCharacter={handleDirectorAddCharacter}
        onLiveDragMove={handleDirectorLiveDragMove}
      />

      {/* AUXILIARY CREATIVE & SESSION MODALS LAYER (Modularized with Zustand) */}
      <MasterAuxiliaryModals
        campaign={campaign}
        setCampaign={setCampaign}
        onSaveFavorites={handleSaveFavorites}
        onSaveCompositorCharacters={handleSaveCompositorCharacters}
        onPreviewCompositorCharacters={handlePreviewCompositorCharacters}
        onSaveCompositionPreset={handleSaveCompositionPreset}
        editingConversation={editingConversation}
        onSaveConversation={handleSaveConversation}
        onApplySessionPrepDraft={handleApplySessionPrepDraft}
        onSaveSessionPrepDraft={handleSaveSessionPrepDraft}
        onProjectHandout={handleProjectHandout}
        onDismissHandout={handleDismissHandout}
        onSaveHandouts={handleSaveHandouts}
        onDeleteHandout={handleDeleteHandout}
        onProjectRecap={handleProjectRecap}
        onDismissRecap={handleDismissRecap}
        onSaveRecap={handleSaveRecap}
        onApplySoundtrack={handleApplySoundtrack}
        onSaveBiomeProfiles={handleSaveBiomeProfiles}
        onApplyLightingPreset={handleApplyLightingPreset}
        onSaveLightingPreset={handleSaveLightingPreset}
        onLoadSessionFromLibrary={handleLoadSessionFromLibrary}
        onPresetInstantiated={handlePresetInstantiated}
      />

      {/* MOBILE ONE-HAND BOTTOM NAVIGATION BAR */}
      {mobileToolsOpen && (
        <MobileToolsDrawer
          operationMode={operationMode}
          pendingChangesCount={pendingChangesCount}
          onClose={() => setMobileToolsOpen(false)}
          onToggleOperationMode={handleToggleOperationMode}
          onPublish={() => { void handlePublishAllStagedWithAck(); setMobileToolsOpen(false); }}
          onDiscard={() => { discardStaged(); setMobileToolsOpen(false); }}
          onSelectivePublish={() => { setShowSelectivePublishModal(true); setMobileToolsOpen(false); }}
          onOpenCompositor={() => { setShowCompositorModal(true); setMobileToolsOpen(false); }}
          onOpenFullScreenPreview={() => { setShowFullScreenPreview(true); setMobileToolsOpen(false); }}
          onOpenLighting={() => { setShowLightingPresetsModal(true); setMobileToolsOpen(false); }}
          onOpenSoundboard={() => { setShowSoundboardModal(true); setMobileToolsOpen(false); }}
          onOpenSoundtrack={() => { setShowBiomeSoundtrackModal(true); setMobileToolsOpen(false); }}
          onOpenHandout={() => { setShowHandoutViewerModal(true); setMobileToolsOpen(false); }}
          onOpenDialogue={() => { setEditingConversation(null); setShowConversationEditor(true); setMobileToolsOpen(false); }}
          onOpenPrep={() => { setShowSessionPrepWizardModal(true); setMobileToolsOpen(false); }}
          onOpenRecap={() => { setShowCampaignRecapModal(true); setMobileToolsOpen(false); }}
          onOpenHistory={() => { setShowHistoryModal(true); setMobileToolsOpen(false); }}
          onOpenCheckpoints={() => { setShowCheckpointsModal(true); setMobileToolsOpen(false); }}
          onOpenDiagnostics={() => { setShowDiagnosticsModal(true); setMobileToolsOpen(false); }}
          onOpenSessionLibrary={() => { setShowSessionLibraryModal(true); setMobileToolsOpen(false); }}
          onOpenSavePreset={() => { handleOpenSaveScenePreset(); setMobileToolsOpen(false); }}
          onOpenInsertPreset={() => { handleOpenInsertScenePreset(); setMobileToolsOpen(false); }}
          onOpenPartyMode={() => { setPartyMenuOpen(true); setMobileToolsOpen(false); }}
          onOpenCampaign={() => { setShowCampaignPickerModal(true); setMobileToolsOpen(false); }}
          onOpenResourcePacks={() => { setShowResourcePacksModal(true); setMobileToolsOpen(false); }}
          onSelectTab={(tab) => { setActiveTab(tab); setMobileToolsOpen(false); }}
        />
      )}
      <MasterBottomNav
        activeTab={activeTab}
        sessionViewMode={sessionViewMode}
        isSimpleMode={isSimpleMode}
        onSelectTab={setActiveTab}
        onOpenTools={() => setMobileToolsOpen(true)}
        onOpenScene={() => setShowCompositorModal(true)}
      />

      {/* FLOATING CINEMATIC MACRO SEQUENCER HUD */}
      {runningMacro && (
        <CinematicSequenceHUD
          runningMacro={runningMacro}
          onAdvanceNextStep={advanceNextStep}
          onPause={pauseMacro}
          onResume={resumeMacro}
          onCancel={handleCancelRunningMacro}
        />
      )}

      {showResourcePacksModal && (
        <Suspense fallback={null}>
          <ResourcePacksModal
            isOpen={showResourcePacksModal}
            onClose={() => setShowResourcePacksModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
