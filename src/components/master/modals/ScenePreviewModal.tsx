import React, { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, Eye, Play, RotateCcw, X } from 'lucide-react';
import type { Character, DisplayState, Scene } from '../../../types';
import { applySceneConditionsToDisplay } from '../../../domain/display/sceneStateSnapshot';
import { createHideTransitions, createRevealTransitions, getSceneRevealCueSequence } from '../../../domain/display/sceneVisibility';
import { StageViewport } from '../../display/StageViewport';

export interface ScenePreviewModalProps {
  scene: Scene;
  campaignCharacters?: Character[];
  onClose: () => void;
}

const createPreviewSeed = (scene: Scene): DisplayState => ({
  sceneName: scene.name,
  backgroundUrl: scene.backgroundUrl,
  characters: [],
  weather: 'none',
  weatherIntensity: 0.5,
  lighting: 'normal',
  locationBanner: { text: scene.name, subtitle: '', visible: true },
  isBlackout: false,
  shakeTrigger: 0,
  lightningTrigger: 0,
  ambientAudioUrl: '',
  ambientPlaying: false,
  ambientVolume: 0.5,
  lastSfx: null,
  combatState: { isActive: false, round: 0, currentTurnIndex: 0, combatants: [] },
});

export const ScenePreviewModal: React.FC<ScenePreviewModalProps> = ({
  scene,
  campaignCharacters = [],
  onClose,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState(() =>
    scene.variants?.some((variant) => variant.id === scene.activeVariantId)
      ? scene.activeVariantId!
      : 'base'
  );
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [revealedCueCount, setRevealedCueCount] = useState(0);
  const [activeTransitions, setActiveTransitions] = useState<DisplayState['activeTransitions']>([]);
  const variants = scene.variants || [];
  const variantPreviewLabels = variants.map((variant, index) => {
    const normalizedName = variant.name?.trim().toLocaleLowerCase() || '';
    const duplicateName = normalizedName && variants.filter((candidate) =>
      candidate.name?.trim().toLocaleLowerCase() === normalizedName
    ).length > 1;
    const name = variant.name?.trim() || `Variante ${index + 1}`;
    const duplicateLabel = duplicateName ? ` · opción ${index + 1}` : '';
    const backgroundLabel = variant.backgroundUrl?.trim() ? '' : ' · usa el fondo base';
    return `${name}${duplicateLabel}${backgroundLabel}`;
  });

  const entryState = useMemo(() => {
    const previewScene = {
      ...scene,
      activeVariantId: selectedVariantId === 'base' ? undefined : selectedVariantId,
    };
    const state = applySceneConditionsToDisplay(
      createPreviewSeed(scene),
      previewScene,
      campaignCharacters,
      { now: 0 }
    );
    return state;
  }, [scene, campaignCharacters, selectedVariantId]);
  const revealSequence = useMemo(
    () => getSceneRevealCueSequence(entryState.props || [], entryState.characters || []),
    [entryState]
  );
  const nextCue = revealSequence[revealedCueCount];
  const nextCueElementNames = nextCue?.elements.map((element) => {
    if (element.type === 'prop') {
      return entryState.props?.find((prop) => prop.id === element.id)?.name || 'Imagen';
    }
    return entryState.characters.find((character) => character.id === element.id)?.name || 'Personaje';
  }) || [];
  const previewState = useMemo(() => {
    if (!isPresentationMode) {
      return {
        ...entryState,
        backgroundType: scene.backgroundType,
        videoConfig: scene.videoConfig,
        characters: entryState.characters.filter((character) => !character.isHidden),
        props: (entryState.props || []).filter((prop) => prop.visible !== false),
        activeTransitions: [],
      };
    }
    let props = entryState.props || [];
    let characters = entryState.characters;
    for (const cue of revealSequence.slice(0, revealedCueCount)) {
      props = props.map((prop) => cue.propIds.includes(prop.id) ? { ...prop, visible: true } : prop);
      characters = characters.map((character) => cue.characterIds.includes(character.id) ? { ...character, isHidden: false } : character);
    }
    const previewVariant = scene.variants?.find((variant) => variant.id === selectedVariantId);
    let lighting = entryState.lighting;
    let camera = entryState.camera;
    for (const cue of revealSequence.slice(0, revealedCueCount)) {
      const effects = previewVariant?.presentationCueSettings?.[cue.key] || scene.presentationCueSettings?.[cue.key];
      if (effects?.lighting) lighting = effects.lighting;
      if (effects?.camera) camera = effects.camera;
    }
    return {
      ...entryState,
      backgroundType: scene.backgroundType,
      videoConfig: scene.videoConfig,
      characters,
      props,
      lighting,
      ...(camera ? { camera, focalPoint: camera.focalPoint, zoom: camera.zoom } : {}),
      activeTransitions,
    };
  }, [entryState, scene, selectedVariantId, isPresentationMode, revealSequence, revealedCueCount, activeTransitions]);

  const handleNextMoment = () => {
    const cue = revealSequence[revealedCueCount];
    if (!cue) return;
    setIsPresentationMode(true);
    setActiveTransitions(createRevealTransitions(cue));
    setRevealedCueCount((count) => count + 1);
  };

  const handlePreviousMoment = () => {
    const cue = revealSequence[revealedCueCount - 1];
    if (!cue) return;
    setActiveTransitions(createHideTransitions(cue));
    setRevealedCueCount((count) => Math.max(0, count - 1));
  };

  const handleResetPresentation = () => {
    setRevealedCueCount(0);
    setActiveTransitions([]);
  };

  useEffect(() => {
    const handlePresentationKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement && (
        target.isContentEditable
        || target.closest('button, input, select, textarea, [role="combobox"]')
      )) return;
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        handleNextMoment();
      } else if (event.key === 'ArrowLeft' && isPresentationMode) {
        event.preventDefault();
        handlePreviousMoment();
      }
    };
    window.addEventListener('keydown', handlePresentationKey);
    return () => window.removeEventListener('keydown', handlePresentationKey);
  }, [handleNextMoment, handlePreviousMoment, isPresentationMode]);

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby="scene-preview-description"
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
          className="scene-preview fixed inset-0 z-[120] flex items-center justify-center p-3 outline-none"
        >
          <div className="w-full max-w-6xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
            <header className="scene-preview-header flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <Eye size={18} className="shrink-0 text-amber-400" />
                <div className="min-w-0">
                  <Dialog.Title className="truncate text-sm font-bold text-white">
                    Vista previa · {scene.name}
                  </Dialog.Title>
                  <Dialog.Description id="scene-preview-description" className="text-xs text-slate-400">
                    {isPresentationMode
                      ? 'Simulación local: avanzá por los momentos sin enviar cambios a la Mesa. El sonido no se reproduce.'
                      : 'Así verá el grupo la escena al entrar. Los elementos ocultos no aparecen.'}
                  </Dialog.Description>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {variants.length > 0 && (
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <span>Preparación</span>
                    <select
                      aria-label="Variante para vista previa"
                      value={selectedVariantId}
                      onChange={(event) => {
                        setSelectedVariantId(event.target.value);
                        setRevealedCueCount(0);
                        setActiveTransitions([]);
                      }}
                      className="max-w-48 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
                    >
                      <option value="base">Escena base</option>
                      {variants.map((variant, index) => (
                        <option key={variant.id} value={variant.id}>{variantPreviewLabels[index]}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button type="button" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={onClose} aria-label="Cerrar vista previa">
                  <X size={18} />
                </button>
              </div>
            </header>
            <div className="scene-preview-toolbar flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2">
              <div className="flex gap-2">
                <button type="button" onClick={() => setIsPresentationMode(false)} aria-pressed={!isPresentationMode} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${!isPresentationMode ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  Vista de entrada
                </button>
                <button type="button" onClick={() => setIsPresentationMode(true)} aria-pressed={isPresentationMode} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${isPresentationMode ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  Simular presentación
                </button>
              </div>
              {isPresentationMode && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">{Math.min(revealedCueCount, revealSequence.length)} de {revealSequence.length} momentos</span>
                  <button type="button" onClick={handlePreviousMoment} disabled={revealedCueCount === 0} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 disabled:opacity-40" title="Ocultar el último momento y volver al anterior">
                    <ChevronLeft size={13} /> Anterior
                  </button>
                  <button type="button" onClick={handleResetPresentation} disabled={revealedCueCount === 0} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 disabled:opacity-40">
                    <RotateCcw size={13} /> Reiniciar
                  </button>
                  <button type="button" onClick={handleNextMoment} disabled={revealedCueCount >= revealSequence.length} className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40">
                    <Play size={13} /> Siguiente momento
                  </button>
                </div>
              )}
              {isPresentationMode && (
                <div role="status" className="w-full rounded-lg bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
                  {nextCue ? (
                    <>
                      <strong className="text-sky-300">Próximo: {nextCue.label}</strong>
                      {nextCueElementNames.length > 0 && <span> · {nextCueElementNames.join(', ')}</span>}
                    </>
                  ) : revealSequence.length > 0 ? (
                    <span className="text-emerald-300">Secuencia completa: ya se mostraron todos los momentos.</span>
                  ) : (
                    <span>No hay elementos ocultos para revelar en esta preparación.</span>
                  )}
                  <span className="workshop-desktop-only ml-2 text-slate-500">← anterior · → o espacio: siguiente</span>
                </div>
              )}
            </div>
            <div className="scene-preview-body p-3 sm:p-5">
              <div className="scene-preview-stage mx-auto aspect-video w-full overflow-hidden rounded-xl border border-slate-700 bg-black">
                <StageViewport
                  key={selectedVariantId}
                  state={previewState}
                  isScaledPreview
                  aspectRatio={16 / 9}
                  showBanner
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>{previewState.characters.filter((character) => !character.isHidden).length} personajes visibles</span>
                <span>{(previewState.props || []).filter((prop) => prop.visible !== false).length} imágenes visibles</span>
                {previewState.weather !== 'none' && <span>Clima preparado</span>}
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
