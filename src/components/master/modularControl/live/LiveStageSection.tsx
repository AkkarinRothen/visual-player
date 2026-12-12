import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid,
  Maximize2,
  ImagePlus,
  Move,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  FlipHorizontal,
  Eye,
  EyeOff,
  Focus,
  X,
  Lock,
  Unlock,
  Target,
  CloudFog,
  Star,
  Undo2,
  Monitor,
  Link2,
  Wrench,
} from 'lucide-react';
import type { AoeTemplate, DisplayState, MapFogState, Scene, SceneProp } from '../../../../types';
import { PROP_ZONES, snapPropToZoneHint } from '../../../../domain/display/propZones';
import { triggerHaptic } from '../../../../utils/haptics';
import { StageViewport } from '../../../display/StageViewport';
import { StageTouchOverlay } from '../StageTouchOverlay';
import { StageFormationActionsMenu } from './StageFormationActionsMenu';
import { StageAoeMenu } from './StageAoeMenu';

interface LiveStageSectionProps {
  liveState: DisplayState;
  isConnected: boolean;
  isSimpleMode?: boolean;
  mesaAspectRatio?: number;
  isTacticalModeActive: boolean;
  setIsTacticalModeActive: React.Dispatch<React.SetStateAction<boolean>>;
  selectedCharId: string | null;
  setSelectedCharId: (id: string | null) => void;
  selectedProp?: SceneProp | null;
  onSelectProp?: (id: string | null) => void;
  onMoveProp?: (id: string, normalizedX: number, normalizedY: number) => void;
  onStreamMoveProp?: (id: string, normalizedX: number, normalizedY: number) => void;
  onTogglePropLock?: (id: string, currentlyLocked: boolean) => void;
  onTogglePropVisibility?: (id: string) => void;
  onQuickTransformProp?: (id: string, updates: Partial<SceneProp>, description: string) => void;
  onAddMapImage?: () => void;
  onDropImageFile?: (file: File, normalizedX: number, normalizedY: number) => void;
  scenes?: Scene[];
  onSelectScene?: (scene: Scene) => void;
  onOpenScenePicker?: () => void;
  onMoveCharacter: (id: string, normalizedX: number, normalizedY: number) => void;
  onStreamMoveCharacter?: (id: string, normalizedX: number, normalizedY: number) => void;
  onScaleCharacter?: (id: string, scale: number) => void;
  onStreamScaleCharacter?: (id: string, scale: number) => void;
  onToggleCharacterVisibility?: (id: string, currentlyHidden: boolean) => void;
  onToggleCharacterLock?: (id: string, currentlyLocked: boolean) => void;
  onToggleMirrorCharacter?: (id: string) => void;
  onToggleSpotlightCharacter?: (id: string) => void;
  onTriggerPing?: (x: number, y: number, color?: string) => void;
  onChangeMapFog?: (fog: MapFogState, description: string) => void;
  onCameraChange?: (camera: { focalPoint: { x: number; y: number }; zoom: number }) => void;
  onStreamCameraChange?: (camera: { focalPoint: { x: number; y: number }; zoom: number }) => void;
  onOpenFullScreen?: () => void;
  onApplyBattleRanks?: () => void;
  onSnapAllToGrid?: () => void;
  onDistributeHorizontally?: () => void;
  onFitScaleToGrid?: () => void;
  onChangeAoeTemplates?: (templates: AoeTemplate[], description: string) => void;
}

export const LiveStageSection: React.FC<LiveStageSectionProps> = ({
  liveState,
  isConnected,
  isSimpleMode = false,
  mesaAspectRatio,
  isTacticalModeActive,
  setIsTacticalModeActive,
  selectedCharId,
  setSelectedCharId,
  selectedProp,
  onSelectProp,
  onMoveProp,
  onStreamMoveProp,
  onTogglePropLock,
  onTogglePropVisibility,
  onQuickTransformProp,
  onAddMapImage,
  onDropImageFile,
  scenes = [],
  onSelectScene,
  onOpenScenePicker,
  onMoveCharacter,
  onStreamMoveCharacter,
  onScaleCharacter,
  onStreamScaleCharacter,
  onToggleCharacterVisibility,
  onToggleCharacterLock,
  onToggleMirrorCharacter,
  onToggleSpotlightCharacter,
  onTriggerPing,
  onChangeMapFog,
  onCameraChange: onPublishCamera,
  onOpenFullScreen,
  onApplyBattleRanks,
  onSnapAllToGrid,
  onDistributeHorizontally,
  onFitScaleToGrid,
  onChangeAoeTemplates,
}) => {
  const stageRef = useRef<HTMLElement>(null);
  const [isDragFileOver, setIsDragFileOver] = useState(false);
  const [tapToMoveEnabled, setTapToMoveEnabled] = useState(false);
  const [tapToPlacePropEnabled, setTapToPlacePropEnabled] = useState(false);
  const [pingModeEnabled, setPingModeEnabled] = useState(false);
  // Phones only: the map tools are folded behind one button (see mobileControlArea.css)
  const [areToolsOpen, setAreToolsOpen] = useState(false);
  const [pingColor, setPingColor] = useState<string>('#fbbf24');
  const [fogModeEnabled, setFogModeEnabled] = useState(false);
  const [fogBrushAction, setFogBrushAction] = useState<'reveal' | 'cover'>('reveal');
  const [isPlayerMirrorView, setIsPlayerMirrorView] = useState(false);
  const [syncCameraToTablet, setSyncCameraToTablet] = useState(true);
  const effectiveAspectRatio =
    mesaAspectRatio && mesaAspectRatio > 0.5 && mesaAspectRatio < 3 ? mesaAspectRatio : 16 / 9;
  const [fogBrushRadius, setFogBrushRadius] = useState<number>(12);
  const lastPropStreamRef = useRef<number>(0);
  const fogDrawingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: -999,
    lastY: -999,
  });
  const [draggingProp, setDraggingProp] = useState<{
    id: string;
    x: number;
    y: number;
    zoneLabel?: string | null;
  } | null>(null);
  const draggingPropRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    x: number;
    y: number;
    hasMoved: boolean;
  } | null>(null);

  // Clean up in-flight prop drag or fog brush stroke if OS steals focus (e.g. Android notification/gesture)
  useEffect(() => {
    const clearInFlightTouch = () => {
      if (draggingPropRef.current) {
        draggingPropRef.current = null;
        setDraggingProp(null);
      }
      fogDrawingRef.current.active = false;
    };
    const handleVisibility = () => {
      if (document.hidden) clearInFlightTouch();
    };
    window.addEventListener('blur', clearInFlightTouch);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', clearInFlightTouch);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const visibleProps = useMemo(
    () => (liveState.props || []).filter((p) => p.visible !== false),
    [liveState.props]
  );

  const [privateView, setPrivateView] = useState<{
    scene: string;
    camera: { focalPoint: { x: number; y: number }; zoom: number };
  } | null>(null);
  const sceneKey = liveState.currentSceneId || liveState.sceneName || '';
  const localCamera = privateView?.scene === sceneKey ? privateView.camera : undefined;
  const camera = localCamera ?? {
    zoom: liveState.camera?.zoom ?? liveState.zoom ?? 1,
    focalPoint: liveState.camera?.focalPoint ?? liveState.focalPoint ?? { x: 50, y: 50 },
  };
  const onCameraChange = (nextCamera: typeof camera) => {
    setPrivateView({ scene: sceneKey, camera: nextCamera });
    if (syncCameraToTablet && onPublishCamera) {
      onPublishCamera(nextCamera);
    }
  };

  // Local preview state so dragging a prop animates smoothly at 60fps without flooding Undo/WebRTC
  const renderedLiveState = useMemo(() => {
    if (!draggingProp || !liveState.props) return { ...liveState, camera };
    return {
      ...liveState,
      camera,
      props: liveState.props.map((p) =>
        p.id === draggingProp.id
          ? { ...p, normalizedX: draggingProp.x, normalizedY: draggingProp.y }
          : p
      ),
    };
  }, [liveState, draggingProp, camera]);

  const activeSceneIndex = useMemo(() => {
    if (!scenes.length) return -1;
    const byId = liveState.currentSceneId
      ? scenes.findIndex((s) => s.id === liveState.currentSceneId)
      : -1;
    if (byId >= 0) return byId;
    return scenes.findIndex((s) => s.name === liveState.sceneName);
  }, [scenes, liveState.currentSceneId, liveState.sceneName]);

  const handleCycleScene = (delta: -1 | 1) => {
    if (!onSelectScene || scenes.length < 2) return;
    const baseIdx = activeSceneIndex >= 0 ? activeSceneIndex : 0;
    const nextIdx = (baseIdx + delta + scenes.length) % scenes.length;
    onSelectScene(scenes[nextIdx]);
  };

  const computeNormalizedCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return { x: 50, y: 50 };
    }
    const screenX = ((clientX - rect.left) / rect.width) * 100;
    const x = Math.max(0, Math.min(100, (screenX - camera.focalPoint.x) / camera.zoom + camera.focalPoint.x));
    // SceneProps use normalizedY as bottom% (0 = bottom, 100 = top)
    const focalY = 100 - camera.focalPoint.y;
    const screenY = ((rect.bottom - clientY) / rect.height) * 100;
    const y = Math.max(0, Math.min(100, (screenY - focalY) / camera.zoom + focalY));
    return { x, y };
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!onDropImageFile) return;
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDragFileOver) setIsDragFileOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!stageRef.current?.contains(e.relatedTarget as Node)) {
      setIsDragFileOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!onDropImageFile) return;
    e.preventDefault();
    setIsDragFileOver(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length === 0) return;
    const { x, y } = computeNormalizedCoords(e.clientX, e.clientY);
    files.forEach((file, idx) => {
      const offsetX = Math.max(5, Math.min(95, x + idx * 3));
      const offsetY = Math.max(5, Math.min(95, y - idx * 3));
      onDropImageFile(file, offsetX, offsetY);
    });
  };

  const handlePropPointerDown = (prop: SceneProp, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (selectedProp?.id !== prop.id) {
      onSelectProp?.(prop.id);
    }
    if (!onMoveProp || prop.isLocked) return;
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in unsupported environments
      }
    }
    draggingPropRef.current = {
      id: prop.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      x: prop.normalizedX,
      y: prop.normalizedY,
      hasMoved: false,
    };
  };

  const handlePropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = draggingPropRef.current;
    if (!active || !onMoveProp) return;
    e.stopPropagation();
    const dx = Math.abs(e.clientX - active.startClientX);
    const dy = Math.abs(e.clientY - active.startClientY);
    const moveThreshold = e.pointerType === 'touch' ? 8 : 3;
    if (!active.hasMoved && dx < moveThreshold && dy < moveThreshold) return;
    active.hasMoved = true;
    const { x, y } = computeNormalizedCoords(e.clientX, e.clientY);
    const snapped = snapPropToZoneHint(x, y, 3.5);
    active.x = snapped.x;
    active.y = snapped.y;
    setDraggingProp({
      id: active.id,
      x: snapped.x,
      y: snapped.y,
      zoneLabel: snapped.zone?.label ?? null,
    });
    if (onStreamMoveProp) {
      const now = Date.now();
      if (now - lastPropStreamRef.current >= 60) {
        lastPropStreamRef.current = now;
        onStreamMoveProp(active.id, snapped.x, snapped.y);
      }
    }
  };

  const handlePropPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = draggingPropRef.current;
    if (!active) return;
    e.stopPropagation();
    draggingPropRef.current = null;
    setDraggingProp(null);
    if (typeof e.currentTarget.hasPointerCapture === 'function' && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (active.hasMoved && onMoveProp) {
      onMoveProp(active.id, active.x, active.y);
    }
  };

  const currentZoom = camera.zoom;
  const currentFocal = camera.focalPoint;
  const selectedCharacter = useMemo(
    () => (selectedCharId ? liveState.characters.find((c) => c.id === selectedCharId) || null : null),
    [selectedCharId, liveState.characters]
  );

  // Reset tap-to-move when selection clears
  useEffect(() => {
    if (!selectedCharId) {
      setTapToMoveEnabled(false);
    }
  }, [selectedCharId]);

  // Reset tap-to-place when selected prop clears or becomes locked
  useEffect(() => {
    if (!selectedProp || selectedProp.isLocked) {
      setTapToPlacePropEnabled(false);
    }
  }, [selectedProp]);

  // Keyboard arrow-key precision nudge for selected map image (SceneProp)
  useEffect(() => {
    if (!selectedProp || !onMoveProp) return;
    const handlePropKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        setTapToPlacePropEnabled(false);
        onSelectProp?.(null);
        return;
      }

      if (selectedProp.isLocked) return;
      if (
        e.key !== 'ArrowLeft' &&
        e.key !== 'ArrowRight' &&
        e.key !== 'ArrowUp' &&
        e.key !== 'ArrowDown'
      ) {
        return;
      }

      e.preventDefault();
      const step = e.shiftKey ? 6 : 2;
      let nextX = selectedProp.normalizedX;
      let nextY = selectedProp.normalizedY;
      if (e.key === 'ArrowLeft') nextX -= step;
      if (e.key === 'ArrowRight') nextX += step;
      if (e.key === 'ArrowUp') nextY += step;
      if (e.key === 'ArrowDown') nextY -= step;

      onMoveProp(
        selectedProp.id,
        Math.max(0, Math.min(100, Math.round(nextX * 10) / 10)),
        Math.max(0, Math.min(100, Math.round(nextY * 10) / 10))
      );
    };

    window.addEventListener('keydown', handlePropKeyDown);
    return () => window.removeEventListener('keydown', handlePropKeyDown);
  }, [selectedProp, onMoveProp, onSelectProp]);

  // Keyboard arrow-key precision nudge for selected character on desktop
  useEffect(() => {
    if (!selectedCharacter) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        setTapToMoveEnabled(false);
        setSelectedCharId(null);
        return;
      }

      if (selectedCharacter.isLocked) return;

      if (
        e.key !== 'ArrowLeft' &&
        e.key !== 'ArrowRight' &&
        e.key !== 'ArrowUp' &&
        e.key !== 'ArrowDown'
      ) {
        return;
      }

      e.preventDefault();
      const cols = Math.max(2, liveState.tacticalGrid?.columns || 10);
      const rows = Math.max(2, Math.round((cols * 9) / 16));
      const stepX = isTacticalModeActive ? 100 / cols : e.shiftKey ? 6 : 2;
      const stepY = isTacticalModeActive ? 100 / rows : e.shiftKey ? 6 : 2;

      const curX = selectedCharacter.normalizedX ?? 50;
      const curY = selectedCharacter.normalizedY ?? 15;
      let nextX = curX;
      let nextY = curY;

      if (e.key === 'ArrowLeft') nextX -= stepX;
      if (e.key === 'ArrowRight') nextX += stepX;
      if (e.key === 'ArrowUp') nextY += stepY;
      if (e.key === 'ArrowDown') nextY -= stepY;

      onMoveCharacter(
        selectedCharacter.id,
        Math.max(0, Math.min(100, Math.round(nextX * 10) / 10)),
        Math.max(0, Math.min(100, Math.round(nextY * 10) / 10))
      );
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCharacter, isTacticalModeActive, liveState.tacticalGrid?.columns, onMoveCharacter, setSelectedCharId]);

  // Escape exits active Ping or Fog brush modes cleanly
  useEffect(() => {
    if (!pingModeEnabled && !fogModeEnabled) return;
    const handleEscMode = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPingModeEnabled(false);
        setFogModeEnabled(false);
      }
    };
    window.addEventListener('keydown', handleEscMode);
    return () => window.removeEventListener('keydown', handleEscMode);
  }, [pingModeEnabled, fogModeEnabled]);

  const handleFocusSelectedCharacter = () => {
    if (!selectedCharacter) return;
    const charX = selectedCharacter.normalizedX ?? 50;
    const charYTop = Math.max(15, Math.min(85, 100 - (selectedCharacter.normalizedY ?? 15) - 12));
    const alreadyFocused =
      currentZoom > 1.35 &&
      Math.abs(currentFocal.x - charX) < 10 &&
      Math.abs(currentFocal.y - charYTop) < 12;
    if (alreadyFocused) {
      resetCamera();
    } else {
      onCameraChange({
        focalPoint: { x: Math.round(charX), y: Math.round(charYTop) },
        zoom: 1.5,
      });
    }
  };

  const applyZoomDelta = (delta: number) => {
    const nextZoom = Math.max(1.0, Math.min(3.0, Math.round((currentZoom + delta) * 100) / 100));
    const nextFocal = nextZoom <= 1.01 ? { x: 50, y: 50 } : currentFocal;
    onCameraChange({ focalPoint: nextFocal, zoom: nextZoom });
  };

  const resetCamera = () => {
    onCameraChange({ focalPoint: { x: 50, y: 50 }, zoom: 1.0 });
  };

  const panCamera = (dx: number, dy: number) => {
    const nextX = Math.max(10, Math.min(90, Math.round(currentFocal.x + dx)));
    const nextY = Math.max(10, Math.min(90, Math.round(currentFocal.y + dy)));
    onCameraChange({ focalPoint: { x: nextX, y: nextY }, zoom: currentZoom });
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLElement>) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    applyZoomDelta(e.deltaY < 0 ? 0.25 : -0.25);
  };

  return (
    <>
    <section
      ref={stageRef}
      className="modular-stage-wrapper"
      aria-label="Escenario en vivo 16:9"
      style={{ aspectRatio: String(effectiveAspectRatio) }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onWheel={handleStageWheel}
      onClick={(e) => {
        if (e.altKey && onTriggerPing) {
          e.stopPropagation();
          const { x, y } = computeNormalizedCoords(e.clientX, e.clientY);
          triggerHaptic('light');
          onTriggerPing(Math.round(x * 10) / 10, Math.round(y * 10) / 10, pingColor);
        }
      }}
    >
      {/* Live indicator pill + Quick Map Cycle HUD */}
      <div
        className="modular-stage-top-hud"
        style={{
          position: 'absolute',
          top: '10px',
          left: '10px',
          zIndex: 48,
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          flexWrap: 'wrap',
          maxWidth: 'calc(100% - 170px)',
        }}
      >
        <div
          className="modular-stage-live-pill"
          style={{ position: 'static' }}
        >
          <span className="modular-stage-live-dot" />
          <span>{isConnected ? 'Mesa conectada' : 'Control local'}</span>
        </div>

        {scenes.length > 1 && onSelectScene && (
          <div
            data-testid="stage-quick-map-switcher"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              padding: '2px 4px',
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.82)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              backdropFilter: 'blur(6px)',
              color: '#f8fafc',
              fontSize: '0.7rem',
              fontWeight: 600,
            }}
          >
            <button
              type="button"
              className="stage-hud-btn"
              onClick={() => handleCycleScene(-1)}
              aria-label="Mapa anterior"
              title="Mapa anterior (Alt+←)"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#fbbf24',
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="stage-fx-pill"
              onClick={onOpenScenePicker}
              disabled={!onOpenScenePicker}
              aria-label={`Elegir escena. Ahora: ${liveState.sceneName || 'sin escena'}`}
              style={{
                display: 'block',
                border: 0,
                background: 'transparent',
                color: 'inherit',
                font: 'inherit',
                cursor: onOpenScenePicker ? 'pointer' : 'default',
                maxWidth: '125px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                padding: '0 2px',
              }}
              title={liveState.sceneName || 'Mapa actual'}
            >
              {liveState.sceneName || 'Mapa'}
              {activeSceneIndex >= 0 ? ` (${activeSceneIndex + 1}/${scenes.length})` : ''}
            </button>
            <button
              type="button"
              className="stage-hud-btn"
              onClick={() => handleCycleScene(1)}
              aria-label="Mapa siguiente"
              title="Mapa siguiente (Alt+→)"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#fbbf24',
                cursor: 'pointer',
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Floating actions */}
      <div
        className={`modular-stage-floating-actions ${areToolsOpen ? 'is-tools-open' : ''}`}
        onClick={(e) => {
          // Fold after picking a tool; formations and AoE keep their own menu open
          const button = (e.target as HTMLElement).closest('button');
          if (button?.parentElement === e.currentTarget && !button.matches('.modular-stage-tools-toggle')) {
            setAreToolsOpen(false);
          }
        }}
      >
        <button
          type="button"
          data-testid="stage-tools-toggle"
          className="modular-stage-btn modular-stage-tools-toggle"
          onClick={() => {
            triggerHaptic('light');
            setAreToolsOpen((prev) => !prev);
          }}
          aria-expanded={areToolsOpen}
          aria-label={areToolsOpen ? 'Cerrar herramientas del mapa' : 'Abrir herramientas del mapa'}
          title="Herramientas del mapa"
        >
          {areToolsOpen ? <X size={20} /> : <Wrench size={20} />}
        </button>

        <button
          type="button"
          data-testid="stage-player-mirror-btn"
          className={`modular-stage-btn ${isPlayerMirrorView ? 'active' : ''}`}
          onClick={() => {
            triggerHaptic('light');
            setPingModeEnabled(false);
            setFogModeEnabled(false);
            setIsPlayerMirrorView((prev) => !prev);
          }}
          aria-pressed={isPlayerMirrorView}
          aria-label={isPlayerMirrorView ? 'Salir de Vista Jugador' : 'Ver exactamente como en la Tablet (Vista Jugador)'}
          title={
            isPlayerMirrorView
              ? 'Mostrando exactamente lo que ven los jugadores (tocá para volver a editar)'
              : 'Vista Jugador: ver exactamente lo mismo que la Tablet (sin controles ni niebla transparente)'
          }
          style={{
            backgroundColor: isPlayerMirrorView ? 'rgba(16, 185, 129, 0.28)' : undefined,
            borderColor: isPlayerMirrorView ? '#34d399' : undefined,
            color: isPlayerMirrorView ? '#6ee7b7' : undefined,
          }}
        >
          <Monitor size={18} />
        </button>

        <button
          type="button"
          className={`modular-stage-btn ${isTacticalModeActive ? 'active' : ''}`}
          onClick={() => setIsTacticalModeActive((prev) => !prev)}
          title={isTacticalModeActive ? 'Desactivar cuadrícula táctica' : 'Activar cuadrícula táctica'}
          aria-label="Cuadrícula táctica"
          id="stage-tactical-toggle-btn"
          style={{
            backgroundColor: isTacticalModeActive ? 'rgba(56, 189, 248, 0.25)' : undefined,
            borderColor: isTacticalModeActive ? '#38bdf8' : undefined,
            color: isTacticalModeActive ? '#38bdf8' : undefined,
          }}
        >
          <Grid size={18} />
        </button>

        {onTriggerPing && (
          <button
            type="button"
            data-testid="stage-ping-mode-btn"
            className={`modular-stage-btn ${pingModeEnabled ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setFogModeEnabled(false);
              setPingModeEnabled((prev) => !prev);
            }}
            aria-pressed={pingModeEnabled}
            aria-label={pingModeEnabled ? 'Desactivar puntero láser Ping' : 'Activar puntero láser Ping'}
            title={pingModeEnabled ? 'Tocá el mapa para señalar (Ping activo)' : 'Puntero láser / Ping en vivo (o Alt+Clic)'}
            style={{
              backgroundColor: pingModeEnabled ? 'rgba(251, 191, 36, 0.28)' : undefined,
              borderColor: pingModeEnabled ? '#fbbf24' : undefined,
              color: pingModeEnabled ? '#fde68a' : undefined,
            }}
          >
            <Target size={18} />
          </button>
        )}

        {onChangeMapFog && (
          <button
            type="button"
            data-testid="stage-fog-mode-btn"
            className={`modular-stage-btn ${fogModeEnabled || liveState.mapFog?.enabled ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setPingModeEnabled(false);
              const nextOpen = !fogModeEnabled;
              setFogModeEnabled(nextOpen);
              if (nextOpen && !liveState.mapFog?.enabled) {
                onChangeMapFog(
                  { enabled: true, revealedAreas: liveState.mapFog?.revealedAreas || [] },
                  'Activar Niebla de Guerra en mapa'
                );
              }
            }}
            aria-pressed={fogModeEnabled}
            aria-label="Niebla de Guerra en el mapa"
            title={
              liveState.mapFog?.enabled
                ? 'Niebla de Guerra activa (tocá para revelar habitaciones o quitarla)'
                : 'Activar Niebla de Guerra y revelar zonas con el dedo'
            }
            style={{
              backgroundColor:
                fogModeEnabled || liveState.mapFog?.enabled ? 'rgba(139, 92, 246, 0.28)' : undefined,
              borderColor: fogModeEnabled || liveState.mapFog?.enabled ? '#a78bfa' : undefined,
              color: fogModeEnabled || liveState.mapFog?.enabled ? '#ddd6fe' : undefined,
            }}
          >
            <CloudFog size={18} />
          </button>
        )}

        {onAddMapImage && (
          <button
            type="button"
            className="modular-stage-btn"
            onClick={onAddMapImage}
            title="Integrar imagen al mapa (o arrastrá un archivo sobre el visor)"
            aria-label="Integrar imagen al mapa"
            id="stage-add-image-btn"
          >
            <ImagePlus size={18} />
          </button>
        )}

        {!isSimpleMode && onApplyBattleRanks && onSnapAllToGrid && onDistributeHorizontally && onFitScaleToGrid && (
          <StageFormationActionsMenu
            onApplyBattleRanks={onApplyBattleRanks}
            onSnapAllToGrid={onSnapAllToGrid}
            onDistributeHorizontally={onDistributeHorizontally}
            onFitScaleToGrid={onFitScaleToGrid}
            disabled={!liveState.characters || liveState.characters.length === 0}
          />
        )}

        {!isSimpleMode && onChangeAoeTemplates && (
          <StageAoeMenu
            templates={liveState.aoeTemplates || []}
            onChangeTemplates={onChangeAoeTemplates}
          />
        )}

        {onOpenFullScreen && (
          <button
            type="button"
            className="modular-stage-btn"
            onClick={onOpenFullScreen}
            title="Pantalla completa"
            aria-label="Maximizar visor"
          >
            <Maximize2 size={18} />
          </button>
        )}
      </div>

      {/* The Scaled Stage Viewport (1:1 parity with Tablet Display) */}
      <StageViewport
        state={renderedLiveState}
        isScaledPreview={true}
        aspectRatio={effectiveAspectRatio}
        isDmPreview={!isPlayerMirrorView}
      />

      {/* Blackout parity veil when Tablet Display is blacked out */}
      {liveState.isBlackout && (
        <div
          data-testid="stage-blackout-veil"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 49,
            background: 'rgba(2, 6, 23, 0.88)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              padding: '6px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(248, 113, 113, 0.5)',
              background: 'rgba(15, 23, 42, 0.9)',
              color: '#fca5a5',
              fontSize: '0.75rem',
              fontWeight: 800,
              letterSpacing: '0.06em',
            }}
          >
            BLACKOUT EN TABLET
          </span>
        </div>
      )}

      {/* Interactive Direct Touch Overlay for Characters (hidden during clean Player Mirror view) */}
      {!isPlayerMirrorView && (
        <StageTouchOverlay
          characters={liveState.characters}
          selectedCharId={selectedCharId}
          onSelectCharacter={(id) => setSelectedCharId(id)}
          onMoveCharacter={onMoveCharacter}
          onStreamMoveCharacter={onStreamMoveCharacter}
          onScaleCharacter={onScaleCharacter}
          onStreamScaleCharacter={onStreamScaleCharacter}
          onCameraChange={onCameraChange}
          onStreamCameraChange={onCameraChange}
          camera={camera}
          isTacticalMode={isTacticalModeActive}
          gridConfig={liveState.tacticalGrid}
          tapToMoveEnabled={tapToMoveEnabled}
          onQuickPing={
            onTriggerPing
              ? (x, y) => {
                  onTriggerPing(x, y, pingColor);
                }
              : undefined
          }
        />
      )}

      {/* Direct tap-to-select & drag handles for visible map images (SceneProps) */}
      {!isPlayerMirrorView && (onMoveProp || onSelectProp) &&
        visibleProps.map((prop) => {
          const isSelected = selectedProp?.id === prop.id;
          const posX = draggingProp?.id === prop.id ? draggingProp.x : prop.normalizedX;
          const posY = draggingProp?.id === prop.id ? draggingProp.y : prop.normalizedY;
          return (
            <div
              key={prop.id}
              role="slider"
              aria-label={
                isSelected
                  ? `Arrastrar imagen ${prop.name} en el mapa`
                  : `Seleccionar o arrastrar imagen ${prop.name} en el mapa`
              }
              aria-valuetext={`${Math.round(posX)}%, ${Math.round(posY)}%`}
              tabIndex={0}
              data-testid={isSelected ? 'selected-prop-drag-handle' : `stage-prop-handle-${prop.id}`}
              onPointerDown={(e) => handlePropPointerDown(prop, e)}
              onPointerMove={handlePropPointerMove}
              onPointerUp={handlePropPointerUp}
              onPointerCancel={handlePropPointerUp}
              onLostPointerCapture={handlePropPointerUp}
              onClick={(e) => {
                e.stopPropagation();
                onSelectProp?.(prop.id);
              }}
              style={{
                position: 'absolute',
                left: `${(posX - camera.focalPoint.x) * camera.zoom + camera.focalPoint.x}%`,
                bottom: `${(posY - (100 - camera.focalPoint.y)) * camera.zoom + (100 - camera.focalPoint.y)}%`,
                transform: 'translate(-50%, 50%)',
                zIndex: isSelected ? 36 : 32,
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                minHeight: '30px',
                padding: isSelected ? '6px 11px' : '4px 9px',
                borderRadius: '999px',
                background: isSelected
                  ? 'rgba(14, 165, 233, 0.94)'
                  : 'rgba(15, 23, 42, 0.72)',
                color: isSelected ? '#020617' : '#e0f2fe',
                fontSize: isSelected ? '0.72rem' : '0.64rem',
                fontWeight: isSelected ? 800 : 600,
                cursor: prop.isLocked ? 'not-allowed' : 'grab',
                touchAction: 'none',
                boxShadow: isSelected
                  ? '0 4px 16px rgba(14, 165, 233, 0.5)'
                  : '0 2px 8px rgba(0, 0, 0, 0.4)',
                border: prop.isLocked
                  ? '1px solid rgba(245, 158, 11, 0.65)'
                  : isSelected
                  ? '2px solid #ffffff'
                  : '1px solid rgba(56, 189, 248, 0.45)',
                whiteSpace: 'nowrap',
                opacity: isSelected ? 1 : 0.78,
              }}
            >
              {prop.isLocked ? <Lock size={isSelected ? 12 : 10} /> : <Move size={isSelected ? 13 : 11} />}
              <span style={{ maxWidth: '110px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {prop.name}
              </span>
            </div>
          );
        })}

      {/* Tap-to-Place transparent capture overlay for selected unlocked map image */}
      {tapToPlacePropEnabled && selectedProp && !selectedProp.isLocked && onMoveProp && (
        <div
          data-testid="stage-prop-tap-to-place-layer"
          onPointerUp={(e) => {
            e.stopPropagation();
            const { x, y } = computeNormalizedCoords(e.clientX, e.clientY);
            const snapped = snapPropToZoneHint(x, y, 3.5);
            triggerHaptic('light');
            onMoveProp(selectedProp.id, snapped.x, snapped.y);
          }}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 35,
            cursor: 'crosshair',
            touchAction: 'none',
          }}
        />
      )}

      {/* Subtle 9-zone guide dots while dragging a map image or using Tap-to-Place */}
      {(draggingProp || (tapToPlacePropEnabled && selectedProp && !selectedProp.isLocked)) && (
        <div
          data-testid="stage-prop-zone-guides"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 34,
            pointerEvents: 'none',
          }}
        >
          {PROP_ZONES.map((zone) => {
            const isSnapMatch = draggingProp?.zoneLabel === zone.label;
            const leftPct = (zone.x - camera.focalPoint.x) * camera.zoom + camera.focalPoint.x;
            const bottomPct = (zone.y - (100 - camera.focalPoint.y)) * camera.zoom + (100 - camera.focalPoint.y);
            return (
              <div
                key={zone.id}
                style={{
                  position: 'absolute',
                  left: `${leftPct}%`,
                  bottom: `${bottomPct}%`,
                  transform: 'translate(-50%, 50%)',
                  width: isSnapMatch ? '14px' : '8px',
                  height: isSnapMatch ? '14px' : '8px',
                  borderRadius: '50%',
                  background: isSnapMatch ? '#38bdf8' : 'rgba(248, 250, 252, 0.35)',
                  border: isSnapMatch ? '2px solid #ffffff' : '1px solid rgba(56, 189, 248, 0.65)',
                  boxShadow: isSnapMatch ? '0 0 12px rgba(56, 189, 248, 0.9)' : 'none',
                  transition: 'all 0.12s ease',
                }}
              />
            );
          })}
        </div>
      )}

      {/* Elevated drag feedback pill for map images */}
      {draggingProp && (
        <div
          data-testid="stage-prop-drag-pill"
          style={{
            position: 'absolute',
            top: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 46,
            padding: '4px 12px',
            borderRadius: '999px',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1px solid rgba(56, 189, 248, 0.65)',
            color: '#e0f2fe',
            fontSize: '0.72rem',
            fontWeight: 700,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.5)',
          }}
        >
          {draggingProp.zoneLabel
            ? `Zona: ${draggingProp.zoneLabel}`
            : `Libre · ${Math.round(draggingProp.x)}%, ${Math.round(draggingProp.y)}%`}
        </div>
      )}

      {/* Compact Camera / Zoom & Pan HUD (bottom-left of 16:9 stage) */}
      <div
        data-testid="stage-camera-hud"
        className="stage-hud-bar"
        aria-label={syncCameraToTablet ? 'Encuadre Espejo con Tablet' : 'Encuadre privado del DM'}
        role="group"
        style={{
          position: 'absolute',
          bottom: '10px',
          left: '10px',
          zIndex: 48,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px',
          padding: '3px 5px',
          borderRadius: '999px',
          background: 'rgba(15, 23, 42, 0.86)',
          border: '1px solid rgba(148, 163, 184, 0.28)',
          backdropFilter: 'blur(6px)',
          color: '#f8fafc',
          maxWidth: 'calc(100% - 20px)',
        }}
      >
        {onPublishCamera && (
          <button
            type="button"
            className="stage-hud-pill"
            data-testid="stage-camera-sync-toggle"
            onClick={() => {
              triggerHaptic('light');
              const nextSync = !syncCameraToTablet;
              setSyncCameraToTablet(nextSync);
              if (nextSync) {
                onPublishCamera(camera);
              }
            }}
            aria-pressed={syncCameraToTablet}
            title={
              syncCameraToTablet
                ? 'Modo Espejo activo: el zoom se sincroniza con la Tablet (tocá para cambiar a Solo DM)'
                : 'Modo Solo DM: el zoom solo cambia en tu celular (tocá para sincronizar con la Tablet)'
            }
            style={{
              borderRadius: '999px',
              border: syncCameraToTablet ? '1px solid rgba(52, 211, 153, 0.5)' : '1px solid rgba(148, 163, 184, 0.25)',
              background: syncCameraToTablet ? 'rgba(16, 185, 129, 0.18)' : 'rgba(255, 255, 255, 0.06)',
              color: syncCameraToTablet ? '#6ee7b7' : '#94a3b8',
              fontSize: '0.64rem',
              fontWeight: 700,
              cursor: 'pointer',
              marginRight: '2px',
            }}
          >
            <Link2 size={12} />
            <span>{syncCameraToTablet ? 'En Mesa' : 'Solo DM'}</span>
          </button>
        )}
          <button
            type="button"
            className="stage-hud-btn"
            onClick={() => applyZoomDelta(-0.25)}
            disabled={currentZoom <= 1.01}
            aria-label="Alejar vista del DM"
            title="Alejar zoom (-25%)"
            style={{
              background: 'transparent',
              border: 'none',
              color: currentZoom <= 1.01 ? '#475569' : '#e2e8f0',
              cursor: currentZoom <= 1.01 ? 'not-allowed' : 'pointer',
            }}
          >
            <ZoomOut size={15} />
          </button>

          <button
            type="button"
            className="stage-hud-pill"
            onClick={resetCamera}
            aria-label="Restablecer zoom de cámara al 100%"
            title={currentZoom > 1.01 ? 'Clic para volver a 100%' : 'Zoom actual 100%'}
            style={{
              background: currentZoom > 1.01 ? 'rgba(245, 158, 11, 0.2)' : 'transparent',
              border: 'none',
              borderRadius: '999px',
              color: currentZoom > 1.01 ? '#fde68a' : '#cbd5e1',
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: 'pointer',
              minWidth: '42px',
            }}
          >
            {Math.round(currentZoom * 100)}%
          </button>

          <button
            type="button"
            className="stage-hud-btn"
            onClick={() => applyZoomDelta(0.25)}
            disabled={currentZoom >= 2.99}
            aria-label="Acercar vista del DM"
            title="Acercar zoom (+25%)"
            style={{
              background: 'transparent',
              border: 'none',
              color: currentZoom >= 2.99 ? '#475569' : '#e2e8f0',
              cursor: currentZoom >= 2.99 ? 'not-allowed' : 'pointer',
            }}
          >
            <ZoomIn size={15} />
          </button>

          {currentZoom > 1.01 && (
            <>
              <span style={{ width: '1px', height: '16px', background: 'rgba(148, 163, 184, 0.25)', margin: '0 2px', flexShrink: 0 }} />
              <button
                type="button"
                className="stage-hud-btn"
                onClick={() => panCamera(-12, 0)}
                aria-label="Mover cámara izquierda"
                title="Paneo izquierda"
                style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}
              >
                <ArrowLeft size={14} />
              </button>
              <button
                type="button"
                className="stage-hud-btn"
                onClick={() => panCamera(0, -12)}
                aria-label="Mover cámara arriba"
                title="Paneo arriba"
                style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="stage-hud-btn"
                onClick={() => panCamera(0, 12)}
                aria-label="Mover cámara abajo"
                title="Paneo abajo"
                style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                className="stage-hud-btn"
                onClick={() => panCamera(12, 0)}
                aria-label="Mover cámara derecha"
                title="Paneo derecha"
                style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}
              >
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                className="stage-hud-btn"
                onClick={resetCamera}
                aria-label="Reiniciar encuadre de cámara"
                title="Reiniciar encuadre (100%)"
                style={{ background: 'transparent', border: 'none', color: '#fbbf24', cursor: 'pointer' }}
              >
                <RotateCcw size={14} />
              </button>
            </>
          )}
      </div>

      {/* Floating Quick Toolbar for Selected Character (bottom-right of 16:9 stage) */}
      {selectedCharacter && (
        <div
          data-testid="stage-selected-char-toolbar"
          className="stage-hud-bar"
          style={{
            position: 'absolute',
            bottom: '10px',
            right: '10px',
            zIndex: 47,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            padding: '4px 6px',
            borderRadius: '999px',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
            maxWidth: 'calc(100% - 20px)',
          }}
        >
          <button
            type="button"
            className="stage-hud-pill"
            data-testid="stage-tap-to-move-btn"
            disabled={Boolean(selectedCharacter.isLocked)}
            onClick={() => {
              if (selectedCharacter.isLocked) return;
              setTapToMoveEnabled((v) => !v);
            }}
            aria-pressed={tapToMoveEnabled}
            aria-label={tapToMoveEnabled ? 'Desactivar tocar mapa para mover' : 'Tocar mapa para mover personaje'}
            title={
              selectedCharacter.isLocked
                ? 'Personaje fijo (desbloquealo para moverlo)'
                : tapToMoveEnabled
                ? 'Tocá cualquier punto del mapa para mover al personaje'
                : 'Activar mover al tocar el mapa'
            }
            style={{
              borderRadius: '999px',
              border: tapToMoveEnabled ? '1px solid #38bdf8' : '1px solid transparent',
              background: tapToMoveEnabled ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255,255,255,0.06)',
              color: selectedCharacter.isLocked ? '#64748b' : tapToMoveEnabled ? '#7dd3fc' : '#e2e8f0',
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: selectedCharacter.isLocked ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Crosshair size={14} />
            <span>{tapToMoveEnabled ? 'Tocá el mapa' : 'Mover'}</span>
          </button>

          {onToggleCharacterLock && (
            <button
              type="button"
              className="stage-hud-btn"
              data-testid="stage-char-lock-btn"
              onClick={() => {
                triggerHaptic('light');
                if (!selectedCharacter.isLocked) setTapToMoveEnabled(false);
                onToggleCharacterLock(selectedCharacter.id, Boolean(selectedCharacter.isLocked));
              }}
              aria-pressed={Boolean(selectedCharacter.isLocked)}
              aria-label={selectedCharacter.isLocked ? `Desbloquear a ${selectedCharacter.name}` : `Fijar posición de ${selectedCharacter.name}`}
              title={selectedCharacter.isLocked ? 'Desbloquear posición' : 'Fijar posición (evitar arrastres accidentales)'}
              style={{
                background: selectedCharacter.isLocked ? 'rgba(245, 158, 11, 0.22)' : 'transparent',
                border: selectedCharacter.isLocked ? '1px solid rgba(245, 158, 11, 0.55)' : 'none',
                borderRadius: '999px',
                color: selectedCharacter.isLocked ? '#fbbf24' : '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              {selectedCharacter.isLocked ? <Lock size={15} /> : <Unlock size={15} />}
            </button>
          )}

          {onScaleCharacter && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <button
                type="button"
                className="stage-hud-btn"
                data-testid="stage-char-scale-down-btn"
                aria-label={`Achicar a ${selectedCharacter.name}`}
                title="Reducir tamaño"
                onClick={() => {
                  triggerHaptic('light');
                  const next = Math.max(0.15, Math.round(((selectedCharacter.scale || 1) - 0.15) * 100) / 100);
                  onScaleCharacter(selectedCharacter.id, next);
                }}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  borderRadius: '999px',
                  color: '#e2e8f0',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                }}
              >
                −
              </button>
              <button
                type="button"
                className="stage-hud-btn"
                data-testid="stage-char-scale-up-btn"
                aria-label={`Agrandar a ${selectedCharacter.name}`}
                title="Aumentar tamaño"
                onClick={() => {
                  triggerHaptic('light');
                  const next = Math.min(2.5, Math.round(((selectedCharacter.scale || 1) + 0.15) * 100) / 100);
                  onScaleCharacter(selectedCharacter.id, next);
                }}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  borderRadius: '999px',
                  color: '#e2e8f0',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                }}
              >
                +
              </button>
            </div>
          )}

          {onToggleSpotlightCharacter && (
            <button
              type="button"
              className="stage-hud-btn"
              data-testid="stage-char-spotlight-btn"
              onClick={() => {
                triggerHaptic('medium');
                onToggleSpotlightCharacter(selectedCharacter.id);
              }}
              aria-pressed={liveState.spotlightCharId === selectedCharacter.id}
              aria-label={
                liveState.spotlightCharId === selectedCharacter.id
                  ? `Quitar destacado a ${selectedCharacter.name}`
                  : `Destacar a ${selectedCharacter.name}`
              }
              title={
                liveState.spotlightCharId === selectedCharacter.id
                  ? 'Quitar Spotlight'
                  : 'Destacar personaje en primer plano (Spotlight)'
              }
              style={{
                background:
                  liveState.spotlightCharId === selectedCharacter.id
                    ? 'rgba(251, 191, 36, 0.24)'
                    : 'transparent',
                border:
                  liveState.spotlightCharId === selectedCharacter.id
                    ? '1px solid #fbbf24'
                    : 'none',
                borderRadius: '999px',
                color: liveState.spotlightCharId === selectedCharacter.id ? '#fde68a' : '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              <Star size={15} />
            </button>
          )}

          {onToggleMirrorCharacter && (
            <button
              type="button"
              className="stage-hud-btn"
              onClick={() => onToggleMirrorCharacter(selectedCharacter.id)}
              aria-label={`Voltear a ${selectedCharacter.name}`}
              title="Espejo horizontal"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              <FlipHorizontal size={15} />
            </button>
          )}

          {onToggleCharacterVisibility && (
            <button
              type="button"
              className="stage-hud-btn"
              onClick={() => onToggleCharacterVisibility(selectedCharacter.id, !!selectedCharacter.isHidden)}
              aria-label={selectedCharacter.isHidden ? `Mostrar a ${selectedCharacter.name}` : `Ocultar a ${selectedCharacter.name}`}
              title={selectedCharacter.isHidden ? 'Mostrar en mesa' : 'Ocultar de la mesa'}
              style={{
                background: 'transparent',
                border: 'none',
                color: selectedCharacter.isHidden ? '#94a3b8' : '#fbbf24',
                cursor: 'pointer',
              }}
            >
              {selectedCharacter.isHidden ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          )}

          <button
            type="button"
            className="stage-hud-btn"
            onClick={handleFocusSelectedCharacter}
            aria-label={`Enfocar cámara en ${selectedCharacter.name}`}
            title="Enfocar cámara en este personaje (1.5x / 1.0x)"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#38bdf8',
              cursor: 'pointer',
            }}
          >
            <Focus size={15} />
          </button>

          <button
            type="button"
            className="stage-hud-btn"
            onClick={() => {
              setTapToMoveEnabled(false);
              setSelectedCharId(null);
            }}
            aria-label="Deseleccionar personaje"
            title="Cerrar selección (Esc)"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {localCamera && onPublishCamera && (
        <button
          type="button"
          className="modular-share-camera"
          disabled={!isConnected}
          onClick={() => onPublishCamera(localCamera)}
        >
          Mostrar encuadre en Mesa
        </button>
      )}

      {/* Floating Quick Toolbar for Selected Map Image (bottom-right of 16:9 stage) */}
      {!selectedCharacter && selectedProp && (
        <div
          data-testid="stage-selected-prop-toolbar"
          className="stage-hud-bar"
          style={{
            position: 'absolute',
            bottom: '10px',
            right: '10px',
            zIndex: 47,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            padding: '4px 6px',
            borderRadius: '999px',
            background: 'rgba(15, 23, 42, 0.92)',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
            maxWidth: 'calc(100% - 20px)',
          }}
        >
          {onMoveProp && (
            <button
              type="button"
              className="stage-hud-pill"
              data-testid="stage-prop-tap-to-place-btn"
              disabled={Boolean(selectedProp.isLocked)}
              onClick={() => {
                triggerHaptic('light');
                setTapToPlacePropEnabled((v) => !v);
              }}
              aria-pressed={tapToPlacePropEnabled}
              aria-label={
                tapToPlacePropEnabled
                  ? 'Desactivar tocar mapa para colocar imagen'
                  : 'Tocar mapa para colocar imagen'
              }
              title={
                selectedProp.isLocked
                  ? 'Desbloqueá la imagen para moverla'
                  : 'Tocá cualquier punto del mapa para colocar esta imagen'
              }
              style={{
                borderRadius: '999px',
                border: tapToPlacePropEnabled ? '1px solid #38bdf8' : '1px solid transparent',
                background: tapToPlacePropEnabled ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255,255,255,0.06)',
                color: selectedProp.isLocked ? '#64748b' : tapToPlacePropEnabled ? '#7dd3fc' : '#e2e8f0',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: selectedProp.isLocked ? 'not-allowed' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <Crosshair size={14} />
              <span>{tapToPlacePropEnabled ? 'Tocá el mapa' : 'Colocar'}</span>
            </button>
          )}

          {onTogglePropLock && (
            <button
              type="button"
              className="stage-hud-btn"
              onClick={() => {
                triggerHaptic('light');
                onTogglePropLock(selectedProp.id, Boolean(selectedProp.isLocked));
              }}
              aria-label={
                selectedProp.isLocked
                  ? `Desbloquear imagen ${selectedProp.name}`
                  : `Bloquear imagen ${selectedProp.name}`
              }
              title={selectedProp.isLocked ? 'Desbloquear posición' : 'Bloquear posición'}
              style={{
                background: 'transparent',
                border: 'none',
                color: selectedProp.isLocked ? '#fbbf24' : '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              {selectedProp.isLocked ? <Lock size={15} /> : <Unlock size={15} />}
            </button>
          )}

          {onQuickTransformProp && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <button
                type="button"
                className="stage-hud-btn"
                data-testid="stage-prop-scale-down-btn"
                aria-label={`Achicar imagen ${selectedProp.name}`}
                title="Reducir tamaño"
                onClick={() => {
                  triggerHaptic('light');
                  const next = Math.max(0.2, Math.round(((selectedProp.scale ?? 1) - 0.15) * 100) / 100);
                  onQuickTransformProp(selectedProp.id, { scale: next }, `Escala de ${selectedProp.name}: ${Math.round(next * 100)}%`);
                }}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  borderRadius: '999px',
                  color: '#e2e8f0',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                }}
              >
                −
              </button>
              <button
                type="button"
                className="stage-hud-btn"
                data-testid="stage-prop-scale-up-btn"
                aria-label={`Agrandar imagen ${selectedProp.name}`}
                title="Aumentar tamaño"
                onClick={() => {
                  triggerHaptic('light');
                  const next = Math.min(3.0, Math.round(((selectedProp.scale ?? 1) + 0.15) * 100) / 100);
                  onQuickTransformProp(selectedProp.id, { scale: next }, `Escala de ${selectedProp.name}: ${Math.round(next * 100)}%`);
                }}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  borderRadius: '999px',
                  color: '#e2e8f0',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                }}
              >
                +
              </button>
              <button
                type="button"
                className="stage-hud-btn"
                data-testid="stage-prop-rotate-btn"
                aria-label={`Rotar imagen ${selectedProp.name} 45 grados`}
                title="Rotar +45°"
                onClick={() => {
                  triggerHaptic('light');
                  const nextRot = ((selectedProp.rotation ?? 0) + 45) % 360;
                  onQuickTransformProp(selectedProp.id, { rotation: nextRot }, `Rotar ${selectedProp.name} a ${nextRot}°`);
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                }}
              >
                <RotateCw size={15} />
              </button>
            </div>
          )}

          {onTogglePropVisibility && (
            <button
              type="button"
              className="stage-hud-btn"
              onClick={() => {
                triggerHaptic('light');
                onTogglePropVisibility(selectedProp.id);
              }}
              aria-label={
                selectedProp.visible === false
                  ? `Mostrar imagen ${selectedProp.name}`
                  : `Ocultar imagen ${selectedProp.name}`
              }
              title={selectedProp.visible === false ? 'Mostrar en mapa' : 'Ocultar del mapa'}
              style={{
                background: 'transparent',
                border: 'none',
                color: selectedProp.visible === false ? '#94a3b8' : '#fbbf24',
                cursor: 'pointer',
              }}
            >
              {selectedProp.visible === false ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          )}

          <button
            type="button"
            className="stage-hud-btn"
            onClick={() => {
              setTapToPlacePropEnabled(false);
              onSelectProp?.(null);
            }}
            aria-label="Deseleccionar imagen"
            title="Cerrar selección (Esc)"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Live Laser Ping Capture Layer */}
      {pingModeEnabled && onTriggerPing && (
        <>
          <div
            data-testid="stage-ping-capture-layer"
            onPointerUp={(e) => {
              e.stopPropagation();
              const { x, y } = computeNormalizedCoords(e.clientX, e.clientY);
              triggerHaptic('light');
              onTriggerPing(Math.round(x * 10) / 10, Math.round(y * 10) / 10, pingColor);
            }}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 43,
              cursor: 'crosshair',
              touchAction: 'none',
            }}
          />
          <div
            data-testid="stage-ping-color-bar"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              bottom: '10px',
              right: '10px',
              zIndex: 47,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 9px',
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.94)',
              border: '1px solid rgba(251, 191, 36, 0.45)',
              backdropFilter: 'blur(8px)',
              boxShadow: '0 6px 18px rgba(0,0,0,0.5)',
            }}
          >
            <span style={{ fontSize: '0.66rem', color: '#cbd5e1', fontWeight: 700 }}>Ping:</span>
            {[
              { color: '#fbbf24', label: 'Ámbar' },
              { color: '#ef4444', label: 'Rojo' },
              { color: '#22d3ee', label: 'Cian' },
            ].map((opt) => (
              <button
                key={opt.color}
                type="button"
                className="stage-ping-color-btn"
                data-testid={`stage-ping-color-${opt.label.toLowerCase()}`}
                aria-label={`Color de ping ${opt.label}`}
                aria-pressed={pingColor === opt.color}
                title={`Ping ${opt.label}`}
                onClick={() => {
                  triggerHaptic('light');
                  setPingColor(opt.color);
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <span
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '999px',
                    background: opt.color,
                    border: pingColor === opt.color ? '2px solid #fff' : '1px solid rgba(255,255,255,0.35)',
                    boxShadow: pingColor === opt.color ? `0 0 8px ${opt.color}` : 'none',
                    display: 'block',
                  }}
                />
              </button>
            ))}
          </div>
        </>
      )}

      {/* Map Fog of War Reveal / Cover Brush Capture Layer */}
      {fogModeEnabled && onChangeMapFog && (
        <div
          data-testid="stage-fog-brush-layer"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (typeof e.currentTarget.setPointerCapture === 'function') {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore in unsupported environments
              }
            }
            const { x, y } = computeNormalizedCoords(e.clientX, e.clientY);
            const rx = Math.round(x * 10) / 10;
            const ry = Math.round(y * 10) / 10;
            fogDrawingRef.current = { active: true, lastX: rx, lastY: ry };
            triggerHaptic('light');
            const prevAreas = liveState.mapFog?.revealedAreas || [];
            if (fogBrushAction === 'cover') {
              const eraseDist = fogBrushRadius * 1.15;
              const nextAreas = prevAreas.filter((area) => Math.hypot(area.x - rx, area.y - ry) > eraseDist);
              if (nextAreas.length !== prevAreas.length) {
                onChangeMapFog({ enabled: true, revealedAreas: nextAreas }, 'Tapar zona de niebla');
              }
              return;
            }
            onChangeMapFog(
              {
                enabled: true,
                revealedAreas: [
                  ...prevAreas,
                  { id: `fog_${Date.now()}_${Math.floor(Math.random() * 1000)}`, x: rx, y: ry, radius: fogBrushRadius },
                ],
              },
              'Revelar zona de niebla'
            );
          }}
          onPointerMove={(e) => {
            if (!fogDrawingRef.current.active) return;
            e.stopPropagation();
            const { x, y } = computeNormalizedCoords(e.clientX, e.clientY);
            const rx = Math.round(x * 10) / 10;
            const ry = Math.round(y * 10) / 10;
            if (Math.hypot(rx - fogDrawingRef.current.lastX, ry - fogDrawingRef.current.lastY) < fogBrushRadius * 0.45) {
              return;
            }
            fogDrawingRef.current.lastX = rx;
            fogDrawingRef.current.lastY = ry;
            const prevAreas = liveState.mapFog?.revealedAreas || [];
            if (fogBrushAction === 'cover') {
              const eraseDist = fogBrushRadius * 1.15;
              const nextAreas = prevAreas.filter((area) => Math.hypot(area.x - rx, area.y - ry) > eraseDist);
              if (nextAreas.length !== prevAreas.length) {
                onChangeMapFog({ enabled: true, revealedAreas: nextAreas }, 'Tapar zona de niebla');
              }
              return;
            }
            onChangeMapFog(
              {
                enabled: true,
                revealedAreas: [
                  ...prevAreas,
                  { id: `fog_${Date.now()}_${Math.floor(Math.random() * 1000)}`, x: rx, y: ry, radius: fogBrushRadius },
                ],
              },
              'Revelar zona de niebla'
            );
          }}
          onPointerUp={(e) => {
            fogDrawingRef.current.active = false;
            try {
              if (typeof e.currentTarget.hasPointerCapture === 'function' && e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // Ignore
            }
          }}
          onPointerCancel={(e) => {
            fogDrawingRef.current.active = false;
            try {
              if (typeof e.currentTarget.hasPointerCapture === 'function' && e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // Ignore
            }
          }}
          onLostPointerCapture={() => {
            fogDrawingRef.current.active = false;
          }}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 43,
            cursor: fogBrushAction === 'cover' ? 'not-allowed' : 'cell',
            touchAction: 'none',
          }}
        />
      )}

      {/* Floating Map Fog of War Mini-Toolbar */}
      {fogModeEnabled && onChangeMapFog && (
        <div
          data-testid="stage-fog-toolbar"
          className="stage-hud-bar"
          style={{
            position: 'absolute',
            bottom: '10px',
            right: '10px',
            zIndex: 47,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 7px',
            borderRadius: '999px',
            background: 'rgba(15, 23, 42, 0.94)',
            border: '1px solid rgba(167, 139, 250, 0.55)',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 6px 18px rgba(0,0,0,0.5)',
            maxWidth: 'calc(100% - 20px)',
          }}
        >
          {(
            [
              { key: 'reveal', label: 'Revelar' },
              { key: 'cover', label: 'Tapar' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.key}
              type="button"
              className="stage-hud-pill"
              data-testid={`stage-fog-action-${mode.key}`}
              aria-pressed={fogBrushAction === mode.key}
              onClick={() => {
                triggerHaptic('light');
                setFogBrushAction(mode.key);
              }}
              style={{
                borderRadius: '999px',
                border:
                  fogBrushAction === mode.key
                    ? mode.key === 'cover'
                      ? '1px solid #f87171'
                      : '1px solid #34d399'
                    : '1px solid transparent',
                background:
                  fogBrushAction === mode.key
                    ? mode.key === 'cover'
                      ? 'rgba(239, 68, 68, 0.24)'
                      : 'rgba(16, 185, 129, 0.24)'
                    : 'rgba(255,255,255,0.06)',
                color:
                  fogBrushAction === mode.key
                    ? mode.key === 'cover'
                      ? '#fecaca'
                      : '#a7f3d0'
                    : '#cbd5e1',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {mode.label}
            </button>
          ))}

          {[
            { label: 'Peq', r: 7 },
            { label: 'Med', r: 12 },
            { label: 'Gra', r: 19 },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              className="stage-hud-pill"
              onClick={() => setFogBrushRadius(b.r)}
              style={{
                borderRadius: '999px',
                border: fogBrushRadius === b.r ? '1px solid #a78bfa' : '1px solid transparent',
                background: fogBrushRadius === b.r ? 'rgba(139, 92, 246, 0.28)' : 'rgba(255,255,255,0.06)',
                color: fogBrushRadius === b.r ? '#ede9fe' : '#cbd5e1',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {b.label}
            </button>
          ))}

          <button
            type="button"
            className="stage-hud-btn"
            aria-label="Deshacer último trazo de niebla"
            title="Deshacer último trazo"
            disabled={!liveState.mapFog?.revealedAreas?.length}
            onClick={() => {
              const areas = liveState.mapFog?.revealedAreas || [];
              if (!areas.length) return;
              onChangeMapFog(
                { enabled: true, revealedAreas: areas.slice(0, -1) },
                'Deshacer trazo de niebla'
              );
            }}
            style={{
              background: 'transparent',
              border: 'none',
              color: liveState.mapFog?.revealedAreas?.length ? '#e2e8f0' : '#475569',
              cursor: liveState.mapFog?.revealedAreas?.length ? 'pointer' : 'not-allowed',
            }}
          >
            <Undo2 size={15} />
          </button>

          <button
            type="button"
            className="stage-hud-pill"
            data-testid="stage-fog-cover-all-btn"
            onClick={() => {
              triggerHaptic('medium');
              onChangeMapFog({ enabled: true, revealedAreas: [] }, 'Cubrir todo el mapa con niebla');
            }}
            style={{
              borderRadius: '999px',
              border: '1px solid rgba(148,163,184,0.28)',
              background: 'rgba(255,255,255,0.05)',
              color: '#e2e8f0',
              fontSize: '0.68rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Cubrir
          </button>

          <button
            type="button"
            className="stage-hud-pill"
            data-testid="stage-fog-disable-btn"
            onClick={() => {
              triggerHaptic('medium');
              onChangeMapFog({ enabled: false, revealedAreas: [] }, 'Quitar Niebla de Guerra');
              setFogModeEnabled(false);
            }}
            style={{
              borderRadius: '999px',
              border: '1px solid rgba(248, 113, 113, 0.45)',
              background: 'rgba(239, 68, 68, 0.16)',
              color: '#fecaca',
              fontSize: '0.68rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Quitar
          </button>

          <button
            type="button"
            className="stage-hud-btn"
            onClick={() => setFogModeEnabled(false)}
            aria-label="Cerrar pincel de niebla"
            title="Listo (mantener niebla activa)"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Drag & Drop File Overlay */}
      {isDragFileOver && (
        <div
          data-testid="stage-image-drop-overlay"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 50,
            background: 'rgba(14, 165, 233, 0.24)',
            border: '2px dashed #38bdf8',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            color: '#f0f9ff',
            pointerEvents: 'none',
          }}
        >
          <ImagePlus size={34} />
          <strong style={{ fontSize: '0.95rem' }}>Soltá la imagen para integrarla al mapa</strong>
          <span style={{ fontSize: '0.75rem', opacity: 0.9 }}>Se colocará justo en este punto</span>
        </div>
      )}
    </section>
    {isPlayerMirrorView && (() => {
      const stillHidden = [
        ...(liveState.props || []).filter((prop) => prop.visible === false).map((prop) => prop.name),
        ...liveState.characters.filter((character) => character.isHidden === true && character.presence !== 'in_reserve').map((character) => character.privateLabel || character.name),
      ];
      return stillHidden.length > 0 ? (
        <div data-testid="player-preview-hidden-items" style={{ marginTop: '6px', padding: '6px 9px', borderRadius: '8px', border: '1px solid rgba(251,191,36,0.4)', background: 'rgba(15,23,42,0.9)', color: '#fde68a', fontSize: '0.68rem', lineHeight: 1.35 }}>
          <strong>Fuera de la vista del público:</strong> {stillHidden.join(', ')}
        </div>
      ) : null;
    })()}
    </>
  );
};
