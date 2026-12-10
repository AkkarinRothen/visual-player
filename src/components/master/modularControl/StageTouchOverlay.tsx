import React, { useEffect, useRef, useState, useMemo } from 'react';
import { ZoomIn, RotateCcw, Lock } from 'lucide-react';
import type { CharacterOnScreen, TacticalGridConfig, CameraTransform } from '../../../types';
import { tacticalDistanceInCells } from '../../../domain/display/tacticalDistance';
import {
  shouldRenderAsToken,
  findContextualMagneticSnap,
  snapToCellCenter,
} from '../../../domain/display/tacticalFormations';
import { triggerHaptic } from '../../../utils/haptics';

export interface StageTouchOverlayProps {
  characters: CharacterOnScreen[];
  selectedCharId: string | null;
  onSelectCharacter: (id: string) => void;
  onMoveCharacter?: (id: string, normalizedX: number, normalizedY: number) => void;
  onStreamMoveCharacter?: (id: string, normalizedX: number, normalizedY: number) => void;
  onScaleCharacter?: (id: string, scale: number) => void;
  onStreamScaleCharacter?: (id: string, scale: number) => void;
  onCameraChange?: (camera: CameraTransform) => void;
  onStreamCameraChange?: (camera: CameraTransform) => void;
  camera?: CameraTransform;
  isTacticalMode?: boolean;
  gridConfig?: TacticalGridConfig;
  tapToMoveEnabled?: boolean;
  onTapToMoveCompleted?: () => void;
  onQuickPing?: (x: number, y: number) => void;
}

interface PointerInfo {
  x: number;
  y: number;
  targetCharId: string | null;
  updatedAt: number;
}

const STALE_POINTER_MS = 3500;

const getDndScaleLabel = (scale: number): string => {
  if (scale <= 0.35) return 'Diminuto';
  if (scale <= 0.75) return 'Pequeño';
  if (scale >= 1.75) return 'Enorme';
  if (scale >= 1.35) return 'Grande';
  return 'Mediano';
};

export const StageTouchOverlay: React.FC<StageTouchOverlayProps> = ({
  characters,
  selectedCharId,
  onSelectCharacter,
  onMoveCharacter,
  onStreamMoveCharacter,
  onScaleCharacter,
  onStreamScaleCharacter,
  onCameraChange,
  onStreamCameraChange,
  camera,
  isTacticalMode = false,
  gridConfig,
  tapToMoveEnabled = false,
  onTapToMoveCompleted,
  onQuickPing,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastStreamEmitRef = useRef<number>(0);
  const lastCameraStreamEmitRef = useRef<number>(0);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressRingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressOriginRef = useRef<{ pointerId: number; startX: number; startY: number } | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);
  const [longPressRing, setLongPressRing] = useState<{ xPct: number; yTopPct: number } | null>(null);

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (longPressRingTimerRef.current !== null) {
      clearTimeout(longPressRingTimerRef.current);
      longPressRingTimerRef.current = null;
    }
    longPressOriginRef.current = null;
    setLongPressRing(null);
  };

  // Active pointers registry across the stage
  const activePointersRef = useRef<Map<number, PointerInfo>>(new Map());

  const purgeStalePointers = () => {
    const now = Date.now();
    for (const [id, info] of activePointersRef.current.entries()) {
      if (now - info.updatedAt > STALE_POINTER_MS) {
        activePointersRef.current.delete(id);
      }
    }
  };

  useEffect(() => {
    const clearAllPointers = () => {
      cancelLongPress();
      longPressTriggeredRef.current = false;
      activePointersRef.current.clear();
      activeDragRef.current = null;
      activeCharPinchRef.current = null;
      activeCameraPinchRef.current = null;
      activeCameraPanRef.current = null;
      isCameraPinchingRef.current = false;
      setDragState(null);
      setPinchScaleState(null);
      setCameraPinchState(null);
    };
    const handleVisibility = () => {
      if (document.hidden) clearAllPointers();
    };
    window.addEventListener('blur', clearAllPointers);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelLongPress();
      window.removeEventListener('blur', clearAllPointers);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // ── Dragging State ──
  const [dragState, setDragState] = useState<{
    charId: string;
    initialNormX: number;
    initialNormY: number;
    currentNormX: number;
    currentNormY: number;
  } | null>(null);

  const activeDragRef = useRef<{
    charId: string;
    pointerId: number;
    startX: number;
    startY: number;
    initialNormX: number;
    initialNormY: number;
    currentNormX: number;
    currentNormY: number;
    hasMoved: boolean;
  } | null>(null);

  // ── Character Pinch-to-Scale State ──
  const [pinchScaleState, setPinchScaleState] = useState<{
    charId: string;
    scale: number;
  } | null>(null);

  const activeCharPinchRef = useRef<{
    charId: string;
    initialDistance: number;
    initialScale: number;
    currentScale: number;
  } | null>(null);

  // ── Camera Pinch-to-Zoom State ──
  const activeCameraRef = useRef<CameraTransform>({
    focalPoint: camera?.focalPoint || { x: 50, y: 50 },
    zoom: camera?.zoom || 1.0,
  });

  // Keep activeCameraRef in sync with external camera prop changes when not pinching
  const isCameraPinchingRef = useRef(false);
  if (!isCameraPinchingRef.current && camera) {
    activeCameraRef.current = {
      focalPoint: camera.focalPoint || { x: 50, y: 50 },
      zoom: camera.zoom || 1.0,
    };
  }

  const [cameraPinchState, setCameraPinchState] = useState<CameraTransform | null>(null);
  const activeCameraPinchRef = useRef<{
    initialDistance: number;
    initialZoom: number;
    currentZoom: number;
  } | null>(null);
  const activeCameraPanRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    initialFocalX: number;
    initialFocalY: number;
    currentFocalX: number;
    currentFocalY: number;
    hasMoved: boolean;
  } | null>(null);

  const lastBackgroundTapTimeRef = useRef<number>(0);

  const activeGrid: TacticalGridConfig = useMemo(() => {
    return gridConfig || { enabled: true, type: 'square', columns: 10, opacity: 0.55 };
  }, [gridConfig]);

  const columns = Math.max(2, activeGrid.columns || 10);
  const rows = Math.max(2, Math.round((columns * 9) / 16));

  // ── Character Pointer Handlers ──
  const handlePointerDown = (
    char: CharacterOnScreen,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.stopPropagation();
    if (char.isLocked) {
      triggerHaptic('light');
      onSelectCharacter(char.id);
      return;
    }
    const target = e.currentTarget;
    if (typeof target.setPointerCapture === 'function') {
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors in testing/unsupported environments
      }
    }

    purgeStalePointers();
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      targetCharId: char.id,
      updatedAt: Date.now(),
    });

    const pointersForChar = Array.from(activePointersRef.current.values()).filter(
      (p) => p.targetCharId === char.id
    );

    // If 2 pointers touch down on this character, initiate pinch-to-scale!
    if (pointersForChar.length >= 2) {
      const p1 = pointersForChar[0];
      const p2 = pointersForChar[1];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const startScale = char.scale || 1.0;

      activeCharPinchRef.current = {
        charId: char.id,
        initialDistance: Math.max(10, dist),
        initialScale: startScale,
        currentScale: startScale,
      };
      setPinchScaleState({
        charId: char.id,
        scale: startScale,
      });

      // Clear any single-finger drag
      activeDragRef.current = null;
      setDragState(null);
      return;
    }

    // Otherwise initiate single-finger drag
    const normX = char.normalizedX !== undefined ? char.normalizedX : 50;
    const normY = char.normalizedY !== undefined ? char.normalizedY : 15;

    activeDragRef.current = {
      charId: char.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      initialNormX: normX,
      initialNormY: normY,
      currentNormX: normX,
      currentNormY: normY,
      hasMoved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // Update pointer position in registry
    if (activePointersRef.current.has(e.pointerId)) {
      const prev = activePointersRef.current.get(e.pointerId)!;
      activePointersRef.current.set(e.pointerId, {
        ...prev,
        x: e.clientX,
        y: e.clientY,
        updatedAt: Date.now(),
      });
    }

    const lp = longPressOriginRef.current;
    if (lp && lp.pointerId === e.pointerId) {
      if (Math.hypot(e.clientX - lp.startX, e.clientY - lp.startY) > 8) {
        cancelLongPress();
      }
    }

    // 1. Check Character Pinch
    const charPinch = activeCharPinchRef.current;
    if (charPinch) {
      const pointersForChar = Array.from(activePointersRef.current.values()).filter(
        (p) => p.targetCharId === charPinch.charId
      );
      if (pointersForChar.length >= 2) {
        const p1 = pointersForChar[0];
        const p2 = pointersForChar[1];
        const currentDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const ratio = currentDist / charPinch.initialDistance;
        const newScale = Math.max(0.15, Math.min(2.5, Math.round(charPinch.initialScale * ratio * 100) / 100));

        charPinch.currentScale = newScale;
        setPinchScaleState({
          charId: charPinch.charId,
          scale: newScale,
        });

        if (onStreamScaleCharacter) {
          const now = performance.now();
          if (now - lastStreamEmitRef.current >= 50) {
            lastStreamEmitRef.current = now;
            onStreamScaleCharacter(charPinch.charId, newScale);
          }
        }
        return;
      }
    }

    // 2. Check Single-finger Drag
    const drag = activeDragRef.current;
    if (!drag || !containerRef.current || !onMoveCharacter) return;

    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const deltaPixelX = e.clientX - drag.startX;
    const deltaPixelY = e.clientY - drag.startY;

    const dragThreshold = e.pointerType === 'touch' ? 8 : 4;
    if (!drag.hasMoved && (Math.abs(deltaPixelX) > dragThreshold || Math.abs(deltaPixelY) > dragThreshold)) {
      drag.hasMoved = true;
    }

    if (drag.hasMoved) {
      const zoomDivisor = Math.max(1, cameraPinchState?.zoom ?? camera?.zoom ?? activeCameraRef.current.zoom ?? 1.0);
      const deltaPercentX = (deltaPixelX / (rect.width * zoomDivisor)) * 100;
      const deltaPercentY = -(deltaPixelY / (rect.height * zoomDivisor)) * 100;

      const rawX = Math.max(0, Math.min(100, Math.round(drag.initialNormX + deltaPercentX)));
      const rawY = Math.max(0, Math.min(100, Math.round(drag.initialNormY + deltaPercentY)));

      const activeGridSnap = isTacticalMode ? (gridConfig || { enabled: true, columns, type: 'square', opacity: 0.5 }) : undefined;
      const snapResult = findContextualMagneticSnap(
        rawX,
        rawY,
        characters,
        drag.charId,
        activeGridSnap
      );

      const targetX = snapResult.snapped ? snapResult.x : rawX;
      const targetY = snapResult.snapped ? snapResult.y : rawY;

      drag.currentNormX = targetX;
      drag.currentNormY = targetY;

      // Always maintain instant responsive local visual feedback on the mobile device
      setDragState({
        charId: drag.charId,
        initialNormX: drag.initialNormX,
        initialNormY: drag.initialNormY,
        currentNormX: targetX,
        currentNormY: targetY,
      });

      if (onStreamMoveCharacter) {
        const now = performance.now();
        if (now - lastStreamEmitRef.current >= 50) {
          lastStreamEmitRef.current = now;
          onStreamMoveCharacter(drag.charId, targetX, targetY);
        }
      } else if (!isTacticalMode && onMoveCharacter) {
        // Fallback for non-stream callers or legacy tests
        onMoveCharacter(drag.charId, targetX, targetY);
      }
    }
  };

  const handlePointerUp = (
    char: CharacterOnScreen,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    activePointersRef.current.delete(e.pointerId);

    // If we were pinching this character
    const charPinch = activeCharPinchRef.current;
    if (charPinch && charPinch.charId === char.id) {
      if (onScaleCharacter) {
        onScaleCharacter(char.id, charPinch.currentScale);
      }
      activeCharPinchRef.current = null;
      setPinchScaleState(null);
    }

    // If we were dragging this character
    const drag = activeDragRef.current;
    if (drag && drag.charId === char.id) {
      if (!drag.hasMoved) {
        // Tap/click => select
        triggerHaptic('light');
        onSelectCharacter(char.id);
      } else if (onMoveCharacter) {
        triggerHaptic('light');
        if (isTacticalMode) {
          const snapped = snapToCellCenter(drag.currentNormX, drag.currentNormY, columns, rows);
          onMoveCharacter(char.id, snapped.x, snapped.y);
        } else {
          const snapResult = findContextualMagneticSnap(
            drag.currentNormX,
            drag.currentNormY,
            characters,
            char.id
          );
          onMoveCharacter(char.id, snapResult.x, snapResult.y);
        }
      }
      activeDragRef.current = null;
      setDragState(null);
    }

    try {
      if (typeof e.currentTarget.releasePointerCapture === 'function') {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if pointer capture already released
    }
  };

  // ── Background Stage Handlers (Pinch-to-Zoom, Pan-by-Drag & Tap-to-Move) ──
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    purgeStalePointers();
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      targetCharId: null,
      updatedAt: Date.now(),
    });

    const bgPointers = Array.from(activePointersRef.current.values()).filter(
      (p) => p.targetCharId === null
    );

    if (bgPointers.length >= 2) {
      cancelLongPress();
      activeCameraPanRef.current = null;
      isCameraPinchingRef.current = true;
      const p1 = bgPointers[0];
      const p2 = bgPointers[1];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const startZoom = activeCameraRef.current.zoom || 1.0;

      activeCameraPinchRef.current = {
        initialDistance: Math.max(10, dist),
        initialZoom: startZoom,
        currentZoom: startZoom,
      };
      setCameraPinchState({
        ...activeCameraRef.current,
        zoom: startZoom,
      });
      return;
    }

    // Single pointer on background when zoomed in and not in tap-to-move: initiate Pan-by-Drag
    const effectiveZoom = cameraPinchState?.zoom ?? camera?.zoom ?? activeCameraRef.current.zoom ?? 1.0;
    if (!tapToMoveEnabled && effectiveZoom > 1.01 && (onCameraChange || onStreamCameraChange)) {
      const focal = cameraPinchState?.focalPoint ?? camera?.focalPoint ?? activeCameraRef.current.focalPoint ?? { x: 50, y: 50 };
      activeCameraPanRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        initialFocalX: focal.x,
        initialFocalY: focal.y,
        currentFocalX: focal.x,
        currentFocalY: focal.y,
        hasMoved: false,
      };
      if (typeof e.currentTarget.setPointerCapture === 'function') {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore in unsupported environments
        }
      }
    }

    // Long-press (450ms stationary touch/click on empty map) triggers an instant Laser Ping
    if (onQuickPing && !tapToMoveEnabled && bgPointers.length === 1) {
      cancelLongPress();
      longPressTriggeredRef.current = false;
      const startX = e.clientX;
      const startY = e.clientY;
      longPressOriginRef.current = { pointerId: e.pointerId, startX, startY };
      longPressRingTimerRef.current = setTimeout(() => {
        longPressRingTimerRef.current = null;
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const xPct = Math.max(0, Math.min(100, ((startX - rect.left) / rect.width) * 100));
        const yTopPct = Math.max(0, Math.min(100, ((startY - rect.top) / rect.height) * 100));
        setLongPressRing({ xPct, yTopPct });
      }, 120);
      longPressTimerRef.current = setTimeout(() => {
        longPressTimerRef.current = null;
        longPressOriginRef.current = null;
        setLongPressRing(null);
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const sx = ((startX - rect.left) / rect.width) * 100;
        const syTop = ((startY - rect.top) / rect.height) * 100;
        const z = Math.max(1, activeCameraRef.current.zoom ?? 1.0);
        const focal = activeCameraRef.current.focalPoint ?? { x: 50, y: 50 };
        const nx = Math.max(0, Math.min(100, Math.round((focal.x + (sx - focal.x) / z) * 10) / 10));
        const nyTop = Math.max(0, Math.min(100, focal.y + (syTop - focal.y) / z));
        const normY = Math.max(0, Math.min(100, Math.round((100 - nyTop) * 10) / 10));
        activeCameraPanRef.current = null;
        longPressTriggeredRef.current = true;
        triggerHaptic('medium');
        onQuickPing(nx, normY);
      }, 450);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      const prev = activePointersRef.current.get(e.pointerId)!;
      activePointersRef.current.set(e.pointerId, {
        ...prev,
        x: e.clientX,
        y: e.clientY,
        updatedAt: Date.now(),
      });
    }

    const lp = longPressOriginRef.current;
    if (lp && lp.pointerId === e.pointerId) {
      if (Math.hypot(e.clientX - lp.startX, e.clientY - lp.startY) > 8) {
        cancelLongPress();
      }
    }

    const camPinch = activeCameraPinchRef.current;
    if (camPinch) {
      const bgPointers = Array.from(activePointersRef.current.values()).filter(
        (p) => p.targetCharId === null
      );
      if (bgPointers.length >= 2) {
        const p1 = bgPointers[0];
        const p2 = bgPointers[1];
        const currentDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const ratio = currentDist / camPinch.initialDistance;
        const newZoom = Math.max(1.0, Math.min(2.5, Math.round(camPinch.initialZoom * ratio * 100) / 100));

        camPinch.currentZoom = newZoom;
        const nextCam = {
          ...activeCameraRef.current,
          zoom: newZoom,
        };
        setCameraPinchState(nextCam);

        if (onStreamCameraChange) {
          const now = performance.now();
          if (now - lastCameraStreamEmitRef.current >= 50) {
            lastCameraStreamEmitRef.current = now;
            onStreamCameraChange(nextCam);
          }
        }
      }
      return;
    }

    // Single-pointer Pan-by-Drag when zoomed in
    const pan = activeCameraPanRef.current;
    if (pan && pan.pointerId === e.pointerId && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      if (!pan.hasMoved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      pan.hasMoved = true;

      const z = Math.max(1.05, camera?.zoom ?? activeCameraRef.current.zoom ?? 1.25);
      const sensitivity = Math.max(0.6, z - 0.35);
      const nextFocalX = Math.max(5, Math.min(95, Math.round(pan.initialFocalX - (dx / rect.width) * 100 / sensitivity)));
      const nextFocalY = Math.max(5, Math.min(95, Math.round(pan.initialFocalY - (dy / rect.height) * 100 / sensitivity)));

      pan.currentFocalX = nextFocalX;
      pan.currentFocalY = nextFocalY;
      const nextCam: CameraTransform = {
        focalPoint: { x: nextFocalX, y: nextFocalY },
        zoom: z,
      };
      activeCameraRef.current = nextCam;
      setCameraPinchState(nextCam);

      if (onStreamCameraChange) {
        const now = performance.now();
        if (now - lastCameraStreamEmitRef.current >= 50) {
          lastCameraStreamEmitRef.current = now;
          onStreamCameraChange(nextCam);
        }
      }
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    cancelLongPress();
    activePointersRef.current.delete(e.pointerId);

    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      activeCameraPanRef.current = null;
      return;
    }

    const camPinch = activeCameraPinchRef.current;
    if (camPinch) {
      const bgPointers = Array.from(activePointersRef.current.values()).filter(
        (p) => p.targetCharId === null
      );
      if (bgPointers.length < 2) {
        const committedCam = {
          ...activeCameraRef.current,
          zoom: camPinch.currentZoom,
        };
        activeCameraRef.current = committedCam;
        if (onCameraChange) {
          onCameraChange(committedCam);
        }
        activeCameraPinchRef.current = null;
        isCameraPinchingRef.current = false;
        setCameraPinchState(null);
      }
      return;
    }

    // Complete Pan-by-Drag if user dragged the zoomed map
    const pan = activeCameraPanRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      activeCameraPanRef.current = null;
      try {
        if (typeof e.currentTarget.releasePointerCapture === 'function') {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      if (pan.hasMoved) {
        const committedCam: CameraTransform = {
          focalPoint: { x: pan.currentFocalX, y: pan.currentFocalY },
          zoom: activeCameraRef.current.zoom || 1.0,
        };
        activeCameraRef.current = committedCam;
        setCameraPinchState(null);
        onCameraChange?.(committedCam);
        return;
      }
    }

    // Tap-to-Move: move selected character to tapped coordinate (compensating for camera zoom & focalPoint)
    if (tapToMoveEnabled && selectedCharId && onMoveCharacter && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const sx = ((e.clientX - rect.left) / rect.width) * 100;
        const syTop = ((e.clientY - rect.top) / rect.height) * 100;
        const z = Math.max(1, cameraPinchState?.zoom ?? camera?.zoom ?? activeCameraRef.current.zoom ?? 1.0);
        const focal = cameraPinchState?.focalPoint ?? camera?.focalPoint ?? activeCameraRef.current.focalPoint ?? { x: 50, y: 50 };
        const nx = Math.max(2, Math.min(98, Math.round(focal.x + (sx - focal.x) / z)));
        const nyTop = Math.max(2, Math.min(98, focal.y + (syTop - focal.y) / z));
        const normY = Math.max(2, Math.min(98, Math.round(100 - nyTop)));

        if (isTacticalMode) {
          const snapped = snapToCellCenter(nx, normY, columns, rows);
          onMoveCharacter(selectedCharId, snapped.x, snapped.y);
        } else {
          onMoveCharacter(selectedCharId, nx, normY);
        }
        triggerHaptic('light');
        onTapToMoveCompleted?.();
        return;
      }
    }

    // Smart double-tap on background: zoom in to 1.8x at tapped point if unzoomed, or reset to 1.0x if zoomed in
    const now = Date.now();
    if (now - lastBackgroundTapTimeRef.current < 300) {
      lastBackgroundTapTimeRef.current = 0;
      const currentZoom = cameraPinchState?.zoom ?? camera?.zoom ?? activeCameraRef.current.zoom ?? 1.0;
      if (currentZoom <= 1.05 && containerRef.current && (onCameraChange || onStreamCameraChange)) {
        const rect = containerRef.current.getBoundingClientRect();
        const fx = rect.width > 0
          ? Math.max(10, Math.min(90, Math.round(((e.clientX - rect.left) / rect.width) * 100)))
          : 50;
        const fy = rect.height > 0
          ? Math.max(10, Math.min(90, Math.round(((e.clientY - rect.top) / rect.height) * 100)))
          : 50;
        const zoomedCam: CameraTransform = { focalPoint: { x: fx, y: fy }, zoom: 1.8 };
        activeCameraRef.current = zoomedCam;
        setCameraPinchState(null);
        triggerHaptic('light');
        onCameraChange?.(zoomedCam);
      } else {
        triggerHaptic('light');
        handleResetCameraZoom();
      }
      return;
    }
    lastBackgroundTapTimeRef.current = now;
  };

  const handleResetCameraZoom = () => {
    const resetCam: CameraTransform = {
      focalPoint: { x: 50, y: 50 },
      zoom: 1.0,
    };
    activeCameraRef.current = resetCam;
    if (onCameraChange) {
      onCameraChange(resetCam);
    }
    if (onStreamCameraChange) {
      onStreamCameraChange(resetCam);
    }
    setCameraPinchState(null);
  };

  const currentEffectiveZoom = cameraPinchState?.zoom ?? camera?.zoom ?? activeCameraRef.current.zoom ?? 1.0;
  const currentEffectiveFocal = cameraPinchState?.focalPoint ?? camera?.focalPoint ?? activeCameraRef.current.focalPoint ?? { x: 50, y: 50 };
  const draggingChar = dragState ? characters.find((c) => c.id === dragState.charId) || null : null;

  // Find dragging or selected character for tactical distance calculation
  const activeCharForTactics = useMemo(() => {
    if (!isTacticalMode) return null;
    const targetId = dragState?.charId || selectedCharId;
    if (!targetId) return null;
    const baseChar = characters.find((c) => c.id === targetId);
    if (!baseChar) return null;

    if (dragState && dragState.charId === targetId) {
      return {
        ...baseChar,
        normalizedX: dragState.currentNormX,
        normalizedY: dragState.currentNormY,
      };
    }
    return baseChar;
  }, [isTacticalMode, dragState, selectedCharId, characters]);

  // Nearest opponent calculation
  const nearestOpponent = useMemo(() => {
    if (!isTacticalMode || !activeCharForTactics) return null;
    const opponents = characters.filter(
      (c) =>
        c.id !== activeCharForTactics.id &&
        !c.isHidden &&
        c.tacticalTeam &&
        c.tacticalTeam !== activeCharForTactics.tacticalTeam
    );
    if (opponents.length === 0) return null;

    const mapped = opponents.map((opp) => ({
      character: opp,
      distance: tacticalDistanceInCells(activeCharForTactics, opp, columns),
    }));
    mapped.sort((a, b) => a.distance - b.distance);
    return mapped[0] || null;
  }, [isTacticalMode, activeCharForTactics, characters, columns]);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      {/* 0. BACKGROUND HITBOX FOR CAMERA PINCH-TO-ZOOM, PAN-BY-DRAG, TAP-TO-MOVE & DOUBLE-TAP RESET */}
      <div
        data-testid="stage-background-touch-area"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onLostPointerCapture={handleStagePointerUp}
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'auto',
          touchAction: 'none',
          cursor: tapToMoveEnabled && selectedCharId
            ? 'crosshair'
            : currentEffectiveZoom > 1.01
              ? 'grab'
              : 'default',
          zIndex: 0,
        }}
      />

      {/* 0.25 VISUAL CHARGE RING FOR LONG-PRESS QUICK PING */}
      {longPressRing && (
        <div
          data-testid="stage-longpress-ping-ring"
          style={{
            position: 'absolute',
            left: `${longPressRing.xPct}%`,
            top: `${longPressRing.yTopPct}%`,
            transform: 'translate(-50%, -50%)',
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            border: '2.5px solid #fbbf24',
            background: 'rgba(251, 191, 36, 0.16)',
            boxShadow: '0 0 18px rgba(251, 191, 36, 0.75)',
            pointerEvents: 'none',
            zIndex: 44,
            animation: 'pulse 0.35s ease-in-out infinite',
          }}
        />
      )}

      {/* 0.5 ELEVATED DRAG FEEDBACK PILL (VISIBLE ABOVE THUMB ON MOBILE) */}
      {dragState && draggingChar && (
        <div
          data-testid="stage-drag-feedback-pill"
          style={{
            position: 'absolute',
            top: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'rgba(15, 23, 42, 0.92)',
            border: '1px solid rgba(56, 189, 248, 0.65)',
            borderRadius: '9999px',
            padding: '4px 12px',
            color: '#e0f2fe',
            fontSize: '0.73rem',
            fontWeight: 700,
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55)',
            zIndex: 45,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {draggingChar.name} ·{' '}
          {isTacticalMode
            ? `${tacticalDistanceInCells(
              { normalizedX: dragState.initialNormX, normalizedY: dragState.initialNormY },
              { normalizedX: dragState.currentNormX, normalizedY: dragState.currentNormY },
              columns
            ).toFixed(1)} casillas`
            : `${Math.round(dragState.currentNormX)}%, ${Math.round(dragState.currentNormY)}%`}
        </div>
      )}

      {/* 2. PRIVATE DM HUD DISTANCE BADGE */}
      {!dragState && isTacticalMode && activeCharForTactics && nearestOpponent && (
        <div
          className="stage-tactical-hud-distance"
          data-testid="stage-tactical-hud-distance"
          style={{
            position: 'absolute',
            top: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: 'rgba(15, 23, 42, 0.88)',
            border: '1px solid rgba(245, 158, 11, 0.6)',
            borderRadius: '9999px',
            padding: '4px 12px',
            color: '#fef3c7',
            fontSize: '0.75rem',
            fontWeight: 700,
            letterSpacing: '0.02em',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5), 0 0 10px rgba(245, 158, 11, 0.2)',
            zIndex: 40,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span style={{ color: '#f59e0b' }}>📏</span>
          <span>
            {nearestOpponent.distance.toFixed(1)} celdas ({(nearestOpponent.distance * 5).toFixed(0)} ft) a{' '}
            <strong style={{ color: '#f8fafc' }}>{nearestOpponent.character.name}</strong>
          </span>
        </div>
      )}

      {/* 2.5 FLOATING CAMERA ZOOM PILL (WHEN ZOOM > 1.0X) */}
      {currentEffectiveZoom > 1.01 && (
        <div
          data-testid="stage-camera-zoom-pill"
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: '9999px',
            padding: '4px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            color: '#38bdf8',
            fontSize: '0.75rem',
            fontWeight: 700,
            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
            zIndex: 42,
            pointerEvents: 'auto',
          }}
        >
          <ZoomIn size={14} />
          <span>Zoom: {currentEffectiveZoom.toFixed(1)}x</span>
          <button
            type="button"
            data-testid="stage-camera-reset-zoom-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleResetCameraZoom();
            }}
            title="Restablecer zoom a 1.0x"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              padding: '2px',
              marginLeft: '2px',
              borderRadius: '4px',
            }}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      )}

      {/* CAMERA-ALIGNED INTERACTIVE LAYER (MATCHES StageViewport ZOOM & FOCAL POINT 1:1) */}
      <div
        data-testid="stage-camera-aligned-layer"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          transformOrigin: `${currentEffectiveFocal.x}% ${currentEffectiveFocal.y}%`,
          transform: `scale(${currentEffectiveZoom})`,
          transition: activeCameraPinchRef.current || activeCameraPanRef.current ? 'none' : 'transform 0.18s ease-out',
        }}
      >
        {/* 0.8 DRAG ORIGIN-TO-DESTINATION TRAIL */}
        {dragState && (
          <svg
            viewBox="0 0 1000 562.5"
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          >
            <circle
              cx={(dragState.initialNormX / 100) * 1000}
              cy={562.5 - (dragState.initialNormY / 100) * 562.5}
              r="6"
              fill="rgba(56, 189, 248, 0.35)"
              stroke="#38bdf8"
              strokeWidth="2"
            />
            <line
              x1={(dragState.initialNormX / 100) * 1000}
              y1={562.5 - (dragState.initialNormY / 100) * 562.5}
              x2={(dragState.currentNormX / 100) * 1000}
              y2={562.5 - (dragState.currentNormY / 100) * 562.5}
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeDasharray="6,4"
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* 1. TACTICAL GRID SVG LAYER (LINES / HEXES & DISTANCE ELASTIC LINE) */}
        {isTacticalMode && (
          <svg
            viewBox="0 0 1000 562.5"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 1,
              opacity: activeGrid.opacity || 0.55,
            }}
            aria-hidden="true"
          >
            {/* Square Grid */}
            {activeGrid.type === 'square' && (
              <>
                {Array.from({ length: columns + 1 }, (_, i) => {
                  const x = (i * 1000) / columns;
                  return (
                    <line
                      key={`grid-v-${i}`}
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={562.5}
                      stroke="rgba(56, 189, 248, 0.45)"
                      strokeWidth="1"
                    />
                  );
                })}
                {Array.from({ length: rows + 1 }, (_, j) => {
                  const y = (j * 562.5) / rows;
                  return (
                    <line
                      key={`grid-h-${j}`}
                      x1={0}
                      y1={y}
                      x2={1000}
                      y2={y}
                      stroke="rgba(56, 189, 248, 0.45)"
                      strokeWidth="1"
                    />
                  );
                })}
              </>
            )}

            {/* Hexagonal Grid */}
            {activeGrid.type === 'hex' &&
              (() => {
                const radius = 1000 / columns / Math.sqrt(3);
                const verticalStep = radius * 1.5;
                const hexRows = Math.ceil(562.5 / verticalStep) + 1;
                const hexes: React.ReactNode[] = [];

                for (let r = -1; r < hexRows; r++) {
                  for (let c = -1; c < columns + 1; c++) {
                    const cx = c * radius * Math.sqrt(3) + (r % 2 ? (radius * Math.sqrt(3)) / 2 : 0);
                    const cy = r * verticalStep;
                    const pts = Array.from({ length: 6 }, (_, idx) => {
                      const angle = (Math.PI / 180) * (60 * idx + 30);
                      return `${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`;
                    }).join(' ');
                    hexes.push(
                      <polygon
                        key={`hex-${r}-${c}`}
                        points={pts}
                        fill="none"
                        stroke="rgba(56, 189, 248, 0.45)"
                        strokeWidth="1"
                      />
                    );
                  }
                }
                return hexes;
              })()}

            {/* Elastic Distance Line to Nearest Opponent */}
            {activeCharForTactics && nearestOpponent && (
              <line
                x1={((activeCharForTactics.normalizedX ?? 50) / 100) * 1000}
                y1={562.5 - ((activeCharForTactics.normalizedY ?? 15) / 100) * 562.5}
                x2={((nearestOpponent.character.normalizedX ?? 50) / 100) * 1000}
                y2={562.5 - ((nearestOpponent.character.normalizedY ?? 15) / 100) * 562.5}
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeDasharray="6,4"
                strokeLinecap="round"
              />
            )}
          </svg>
        )}

        {/* 3. CHARACTERS: EITHER TACTICAL CIRCULAR TOKENS OR STAND-EE HITBOXES */}
        {characters.map((char) => {
          if (char.isHidden) return null;
          const isSelected = char.id === selectedCharId;
          const isDragging = dragState?.charId === char.id;
          const isPinching = pinchScaleState?.charId === char.id;

          const posX = isDragging
            ? dragState.currentNormX
            : char.normalizedX !== undefined
              ? char.normalizedX
              : 50;
          const posY = isDragging
            ? dragState.currentNormY
            : char.normalizedY !== undefined
              ? char.normalizedY
              : 15;
          const scale = isPinching ? pinchScaleState.scale : (char.scale || 1.0);

          const isToken = shouldRenderAsToken(char, isTacticalMode);

          if (isToken) {
            const nearbyTokens = characters
              .filter((other) => {
                if (other.isHidden) return false;
                const otherX = other.normalizedX ?? 50;
                const otherY = other.normalizedY ?? 15;
                return Math.abs(otherX - posX) <= 16 && Math.abs(otherY - posY) <= 14;
              })
              .sort((a, b) => {
                const xDifference = (a.normalizedX ?? 50) - (b.normalizedX ?? 50);
                return xDifference || a.id.localeCompare(b.id);
              });
            const nearbyTokenIndex = nearbyTokens.findIndex((other) => other.id === char.id);
            const placeNameAbove = nearbyTokenIndex > 0 && nearbyTokenIndex % 2 === 1;

            // TACTICAL CIRCULAR TOKEN
            const teamColor =
              char.tacticalTeam === 'enemies'
                ? '#ef4444'
                : char.tacticalTeam === 'allies'
                  ? '#22c55e'
                  : '#fbbf24';

            const tokenSizeStyle = `clamp(24px, calc(var(--stage-height, 100vh) * 0.14 * ${scale}), 120px)`;

            return (
              <div
                key={char.id}
                data-testid={`stage-char-hitbox-${char.id}`}
                onPointerDown={(e) => handlePointerDown(char, e)}
                onPointerMove={handlePointerMove}
                onPointerUp={(e) => handlePointerUp(char, e)}
                onPointerCancel={(e) => handlePointerUp(char, e)}
                onLostPointerCapture={(e) => handlePointerUp(char, e)}
                style={{
                  position: 'absolute',
                  left: `${posX}%`,
                  bottom: `${posY}%`,
                  transform: 'translate(-50%, 50%)',
                  width: tokenSizeStyle,
                  height: `calc(${tokenSizeStyle} + 18px)`,
                  minWidth: '40px',
                  minHeight: '40px',
                  cursor: 'pointer',
                  pointerEvents: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  touchAction: 'none',
                  zIndex: isSelected || isDragging || isPinching ? 35 : char.zIndex || 10,
                }}
                title={`${char.name} (Token táctico - arrastrar para mover)`}
              >
                {/* Floating Live Pinch Badge */}
                {isPinching && (
                  <div
                    data-testid={`stage-pinch-scale-chip-${char.id}`}
                    style={{
                      position: 'absolute',
                      top: '-26px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      backgroundColor: 'rgba(15, 23, 42, 0.92)',
                      border: '1px solid #38bdf8',
                      borderRadius: '9999px',
                      padding: '2px 8px',
                      color: '#38bdf8',
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.6)',
                      pointerEvents: 'none',
                      zIndex: 50,
                    }}
                  >
                    {Math.round(scale * 100)}% · {getDndScaleLabel(scale)}
                  </div>
                )}

                <div
                  style={{
                    width: tokenSizeStyle,
                    height: tokenSizeStyle,
                    borderRadius: '50%',
                    border: `3px solid ${isSelected ? '#fef3c7' : teamColor}`,
                    backgroundColor: '#020617',
                    backgroundImage: char.avatarUrl ? `url(${char.avatarUrl})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    boxShadow: isSelected
                      ? `0 0 16px ${teamColor}, inset 0 0 8px rgba(254, 243, 199, 0.8)`
                      : '0 4px 10px rgba(0, 0, 0, 0.7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.875rem',
                    textShadow: '0 1px 3px rgba(0,0,0,0.8)',
                    transform: isDragging || isPinching ? 'scale(1.12)' : 'scale(1)',
                    transition: isDragging || isPinching ? 'none' : 'transform 0.15s ease',
                  }}
                >
                  {!char.avatarUrl && char.name.charAt(0)}
                </div>
                {char.isLocked && (
                  <span
                    data-testid={`stage-char-lock-badge-${char.id}`}
                    aria-label="Posición fija"
                    style={{
                      position: 'absolute',
                      top: '-4px',
                      right: '-4px',
                      width: '16px',
                      height: '16px',
                      borderRadius: '999px',
                      background: 'rgba(15, 23, 42, 0.92)',
                      border: '1px solid rgba(251, 191, 36, 0.7)',
                      color: '#fbbf24',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                      zIndex: 6,
                    }}
                  >
                    <Lock size={9} />
                  </span>
                )}
                <span
                  style={{
                    position: placeNameAbove ? 'absolute' : undefined,
                    top: placeNameAbove ? '-18px' : undefined,
                    left: placeNameAbove ? '50%' : undefined,
                    transform: placeNameAbove ? 'translateX(-50%)' : undefined,
                    fontSize: '0.625rem',
                    fontWeight: 700,
                    color: '#f8fafc',
                    backgroundColor: 'rgba(2, 6, 23, 0.85)',
                    padding: '1px 5px',
                    borderRadius: '4px',
                    marginTop: placeNameAbove ? 0 : '2px',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    maxWidth: '70px',
                    overflow: 'hidden',
                    textAlign: 'center',
                    zIndex: 2,
                  }}
                >
                  {char.name}
                </span>
              </div>
            );
          }

          // CLASSIC STANDEE HITBOX (NON-TACTICAL MODE)
          const standeeWidthStyle = `clamp(22px, calc(var(--stage-height, 100vh) * 0.28 * ${scale}), 260px)`;
          const standeeHeightStyle = `clamp(32px, calc(var(--stage-height, 100vh) * 0.46 * ${scale}), 400px)`;

          return (
            <div
              key={char.id}
              data-testid={`stage-char-hitbox-${char.id}`}
              onPointerDown={(e) => handlePointerDown(char, e)}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => handlePointerUp(char, e)}
              onPointerCancel={(e) => handlePointerUp(char, e)}
              onLostPointerCapture={(e) => handlePointerUp(char, e)}
              style={{
                position: 'absolute',
                left: `${posX}%`,
                bottom: `${posY}%`,
                transform: 'translate(-50%, 0)',
                width: standeeWidthStyle,
                height: standeeHeightStyle,
                minWidth: '40px',
                minHeight: '44px',
                cursor: 'pointer',
                pointerEvents: 'auto',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                touchAction: 'none',
                zIndex: isSelected || isPinching ? 35 : char.zIndex || 10,
              }}
              title={`${char.name} (Tocar para editar)`}
            >
              {/* Floating Live Pinch Badge */}
              {isPinching && (
                <div
                  data-testid={`stage-pinch-scale-chip-${char.id}`}
                  style={{
                    position: 'absolute',
                    top: '-26px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: 'rgba(15, 23, 42, 0.92)',
                    border: '1px solid #38bdf8',
                    borderRadius: '9999px',
                    padding: '2px 8px',
                    color: '#38bdf8',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.6)',
                    pointerEvents: 'none',
                    zIndex: 50,
                  }}
                >
                  {Math.round(scale * 100)}% · {getDndScaleLabel(scale)}
                </div>
              )}

              {/* Subtle Lock Badge on Locked Standee */}
              {char.isLocked && (
                <span
                  data-testid={`stage-char-lock-badge-${char.id}`}
                  aria-label="Posición fija"
                  style={{
                    position: 'absolute',
                    top: '4px',
                    right: '4px',
                    width: '18px',
                    height: '18px',
                    borderRadius: '999px',
                    background: 'rgba(15, 23, 42, 0.92)',
                    border: '1px solid rgba(251, 191, 36, 0.7)',
                    color: '#fbbf24',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                    zIndex: 45,
                  }}
                >
                  <Lock size={10} />
                </span>
              )}

              {/* Cyan/Gold RPG Ring under selected character */}
              {isSelected && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: '4px',
                    width: `clamp(20px, calc(var(--stage-height, 100vh) * 0.22 * ${scale}), 200px)`,
                    height: `clamp(6px, calc(var(--stage-height, 100vh) * 0.07 * ${scale}), 55px)`,
                    borderRadius: '50%',
                    border: '2.5px solid #38bdf8',
                    boxShadow: '0 0 16px #38bdf8, inset 0 0 10px rgba(56, 189, 248, 0.6)',
                    pointerEvents: 'none',
                    animation: 'pulse 1.8s infinite',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

