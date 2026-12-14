import React, { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Camera, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { CameraTransform, DisplayState } from '../../../types';
import { StageViewport } from '../../display/StageViewport';

export interface SceneEntryCameraPreviewModalProps {
  sceneName: string;
  variantName?: string;
  previewState: DisplayState;
  initialCamera: CameraTransform;
  baseCamera: CameraTransform;
  inheritsBaseCamera?: boolean;
  onSave: (camera: CameraTransform | null) => void;
  onClose: () => void;
}

export const SceneEntryCameraPreviewModal: React.FC<SceneEntryCameraPreviewModalProps> = ({
  sceneName,
  variantName,
  previewState,
  initialCamera,
  baseCamera,
  inheritsBaseCamera = false,
  onSave,
  onClose,
}) => {
  const [camera, setCamera] = useState<CameraTransform>({
    focalPoint: { ...initialCamera.focalPoint },
    zoom: initialCamera.zoom,
  });
  const [inheritsBase, setInheritsBase] = useState(inheritsBaseCamera);
  const dragRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    camera: CameraTransform;
  } | null>(null);

  const updateZoom = (zoom: number) => {
    setCamera((current) => ({ ...current, zoom }));
    setInheritsBase(false);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      camera: { focalPoint: { ...camera.focalPoint }, zoom: camera.zoom },
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!drag || drag.pointerId !== event.pointerId || bounds.width === 0 || bounds.height === 0 || drag.camera.zoom <= 1.01) return;
    const zoomEffect = drag.camera.zoom - 1;
    const dx = ((event.clientX - drag.x) / bounds.width) * 100 / zoomEffect;
    const dy = ((event.clientY - drag.y) / bounds.height) * 100 / zoomEffect;
    setCamera({
      focalPoint: {
        x: Math.max(0, Math.min(100, drag.camera.focalPoint.x - dx)),
        y: Math.max(0, Math.min(100, drag.camera.focalPoint.y - dy)),
      },
      zoom: drag.camera.zoom,
    });
    setInheritsBase(false);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const resetToBase = () => {
    setCamera({ focalPoint: { ...baseCamera.focalPoint }, zoom: baseCamera.zoom });
    setInheritsBase(true);
  };

  const resetToCenter = () => {
    setCamera({ focalPoint: { x: 50, y: 50 }, zoom: 1 });
    setInheritsBase(false);
  };

  const previewDisplayState: DisplayState = {
    ...previewState,
    focalPoint: camera.focalPoint,
    zoom: camera.zoom,
    camera,
    cameraTransition: { transitionId: 'scene-entry-camera-preview', durationMs: 0 },
  };

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby="scene-entry-camera-description"
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          className="entry-camera-dialog fixed inset-0 z-[120] flex items-center justify-center p-3 outline-none"
        >
          <div className="w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
            <header className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Camera size={18} className="shrink-0 text-amber-400" />
                <div className="min-w-0">
                  <Dialog.Title className="truncate text-sm font-bold text-white">
                    Encuadre de entrada · {variantName || sceneName}
                  </Dialog.Title>
                  <Dialog.Description id="scene-entry-camera-description" className="text-xs text-slate-400">
                    Arrastrá la vista para encuadrar el escenario como querés que lo vea el grupo.
                  </Dialog.Description>
                </div>
              </div>
              <button type="button" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={onClose} aria-label="Cancelar ajuste de encuadre">
                <X size={18} />
              </button>
            </header>

            <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_230px]">
              <div
                className="relative aspect-video touch-none overflow-hidden rounded-xl border border-slate-700 bg-black"
                aria-label="Vista previa 16:9 del encuadre de entrada"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ cursor: camera.zoom > 1.01 ? 'grab' : 'default' }}
              >
                <StageViewport
                  state={previewDisplayState}
                  isScaledPreview
                  aspectRatio={16 / 9}
                  showBanner
                  className="pointer-events-none"
                />
                <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-slate-950/80 px-2 py-1 text-[10px] font-semibold text-slate-200">
                  Vista de entrada del grupo
                </span>
              </div>

              <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                <div>
                  <label className="mb-2 flex items-center justify-between text-xs text-slate-300">
                    <span>Zoom inicial</span>
                    <strong className="text-amber-300">{camera.zoom.toFixed(1)}×</strong>
                  </label>
                  <div className="flex items-center gap-2">
                    <ZoomOut size={14} className="text-slate-400" />
                    <input
                      aria-label="Zoom inicial"
                      type="range"
                      min="1"
                      max="3"
                      step="0.1"
                      value={camera.zoom}
                      onChange={(event) => updateZoom(Number(event.target.value))}
                      className="min-w-0 flex-1 accent-amber-400"
                    />
                    <ZoomIn size={14} className="text-slate-400" />
                  </div>
                </div>

                {variantName ? (
                  <button type="button" className="btn-secondary-sm" onClick={resetToBase}>
                    Usar encuadre de la escena
                  </button>
                ) : (
                  <button type="button" className="btn-secondary-sm" onClick={resetToCenter}>
                    Centrar y restablecer
                  </button>
                )}

                <p className="m-0 text-[11px] leading-relaxed text-slate-400">
                  {camera.zoom <= 1.01
                    ? 'Acercá la vista para poder desplazarla.'
                    : 'Arrastrá el mapa para elegir qué parte queda centrada.'}
                </p>
              </div>
            </div>

            <footer className="flex justify-end gap-2 border-t border-slate-800 px-4 py-3">
              <button type="button" className="btn-secondary-sm" onClick={onClose}>Cancelar</button>
              <button
                type="button"
                className="btn-primary-sm"
                onClick={() => onSave(variantName && inheritsBase ? null : camera)}
              >
                {variantName && inheritsBase ? 'Usar encuadre de la escena' : 'Guardar encuadre'}
              </button>
            </footer>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
