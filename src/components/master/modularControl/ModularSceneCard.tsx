import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  ImagePlus,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Wand2,
  Upload,
  Eye,
  EyeOff,
  Trash2,
  Search,
  Map as MapIcon,
  Plus,
  Save,
  Maximize,
  Minimize2,
  Camera,
  Lock,
  Undo2,
  Star,
  Pencil,
  BookmarkCheck,
  Sparkles,
} from 'lucide-react';
import type { Scene, SceneProp, SceneVariant } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { ConfirmTapButton } from '../../common/ConfirmTapButton';

export interface ModularSceneCardProps {
  currentScene?: Scene | null;
  scenes?: Scene[];
  sceneName: string;
  backgroundUrl: string;
  activeVariantId?: string;
  onSelectScene?: (scene: Scene) => void;
  onSelectSceneVariant?: (variant: SceneVariant) => void;
  onOpenScenePicker?: () => void;
  onCreateNewScene?: () => void;
  onEditScene?: (scene: Scene) => void;
  onTriggerTransition?: () => void;
  onUploadBackground?: () => void;
  onQuickUploadBackgroundFile?: (file: File) => void;
  isUploadingGalleryBg?: boolean;
  fitMode?: 'cover' | 'contain';
  onToggleFitMode?: () => void;
  propsOnMap?: SceneProp[];
  selectedPropId?: string | null;
  onAddMapImage?: () => void;
  onSelectProp?: (id: string) => void;
  onTogglePropVisibility?: (id: string) => void;
  onRemoveProp?: (id: string) => void;
  onSavePropsToScene?: () => void;
  onSaveFullSceneState?: () => void;
  /** Present only while the scene differs from how it was prepared */
  onRestorePreparedScene?: () => void;
  onRevealNextSceneCue?: () => void;
  onUndoLastSceneReveal?: () => void;
  lastSceneRevealLabel?: string;
  presentationStep?: { label: string; index: number; total: number; elements?: string[] };
  onResetSceneVisibility?: () => void;
  hasHiddenCharacters?: boolean;
  previousScene?: Scene | null;
  onReturnToPreviousScene?: () => void;
  sceneTransitionStyle?: 'fade' | 'cut' | 'dip_black';
  onChangeTransitionStyle?: (style: 'fade' | 'cut' | 'dip_black') => void;
}

const FALLBACK_THUMB =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90" viewBox="0 0 160 90"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%25" stop-color="%231e293b"/><stop offset="100%25" stop-color="%230f172a"/></linearGradient></defs><rect width="160" height="90" fill="url(%23g)"/><path d="M52 62l18-22 14 16 10-12 16 18H52z" fill="%23334155"/><circle cx="64" cy="34" r="6" fill="%23475569"/></svg>';

export const ModularSceneCard: React.FC<ModularSceneCardProps> = ({
  currentScene,
  scenes = [],
  sceneName,
  backgroundUrl,
  activeVariantId,
  onSelectScene,
  onSelectSceneVariant,
  onOpenScenePicker,
  onCreateNewScene,
  onEditScene,
  onTriggerTransition,
  onUploadBackground,
  onQuickUploadBackgroundFile,
  isUploadingGalleryBg = false,
  fitMode = 'cover',
  onToggleFitMode,
  propsOnMap = [],
  selectedPropId,
  onAddMapImage,
  onSelectProp,
  onTogglePropVisibility,
  onRemoveProp,
  onSavePropsToScene,
  onSaveFullSceneState,
  onRestorePreparedScene,
  onRevealNextSceneCue,
  onUndoLastSceneReveal,
  lastSceneRevealLabel,
  presentationStep,
  onResetSceneVisibility,
  hasHiddenCharacters = false,
  previousScene = null,
  onReturnToPreviousScene,
  sceneTransitionStyle = 'fade',
  onChangeTransitionStyle,
}) => {
  const [mapQuery, setMapQuery] = useState('');
  const [pinnedSceneIds, setPinnedSceneIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('vp_pinned_scene_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const quickGalleryInputRef = useRef<HTMLInputElement>(null);
  const activeMapBtnRef = useRef<HTMLButtonElement | null>(null);

  const togglePinScene = (sceneId: string) => {
    triggerHaptic('light');
    setPinnedSceneIds((prev) => {
      const next = prev.includes(sceneId) ? prev.filter((id) => id !== sceneId) : [sceneId, ...prev];
      try {
        localStorage.setItem('vp_pinned_scene_ids', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const el = activeMapBtnRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentScene?.id, sceneName]);

  const filteredScenes = (
    mapQuery.trim()
      ? scenes.filter((sc) => sc.name.toLowerCase().includes(mapQuery.trim().toLowerCase()))
      : scenes
  )
    .slice()
    .sort((a, b) => {
      const aPinned = pinnedSceneIds.includes(a.id) ? 0 : 1;
      const bPinned = pinnedSceneIds.includes(b.id) ? 0 : 1;
      return aPinned - bPinned;
    });

  const activeSceneIndex = currentScene
    ? scenes.findIndex((sc) => sc.id === currentScene.id)
    : scenes.findIndex((sc) => sc.name === sceneName);
  const nextHiddenProp = propsOnMap.find((prop) => prop.visible === false);

  const cycleMap = (delta: -1 | 1) => {
    if (!onSelectScene || scenes.length < 2) return;
    triggerHaptic('light');
    const base = activeSceneIndex >= 0 ? activeSceneIndex : 0;
    const next = (base + delta + scenes.length) % scenes.length;
    onSelectScene(scenes[next]);
  };

  return (
    <section className="modular-card" aria-label="Escena actual">
      <div className="modular-card-header">
        <div className="modular-card-title-group">
          <MapIcon size={18} className="modular-card-icon" />
          <span>Mapa y escena</span>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {(nextHiddenProp || hasHiddenCharacters) && onRevealNextSceneCue && (
            <button type="button" className="stage-fx-pill" onClick={onRevealNextSceneCue} title={`Revela ${presentationStep?.label || 'el siguiente grupo de imágenes o personajes'}`}>
              <Eye size={13} /><span>{presentationStep ? `${presentationStep.index}/${presentationStep.total} · ${presentationStep.label}` : 'Siguiente momento'}</span>
            </button>
          )}
          {lastSceneRevealLabel && onUndoLastSceneReveal && (
            <button type="button" className="stage-fx-pill" onClick={onUndoLastSceneReveal} title={`Volver a ocultar: ${lastSceneRevealLabel}`}>
              <EyeOff size={13} /><span>Ocultar anterior</span>
            </button>
          )}
          {currentScene && onResetSceneVisibility && (
            <ConfirmTapButton
              key={currentScene.id}
              className="stage-fx-pill"
              data-testid="modular-reset-visibility-btn"
              onConfirm={onResetSceneVisibility}
              title="Volver a la visibilidad preparada de esta escena (pide confirmar)"
              confirmTitle="Confirmar: volver a la visibilidad preparada de esta escena"
            >
              <EyeOff size={13} /><span>Restablecer</span>
            </ConfirmTapButton>
          )}
          {onToggleFitMode && (
            <button
              type="button"
              className="stage-fx-pill"
              data-testid="modular-fit-mode-btn"
              onClick={() => {
                triggerHaptic('light');
                onToggleFitMode();
              }}
              aria-pressed={fitMode === 'contain'}
              title={
                fitMode === 'contain'
                  ? 'Mostrando mapa entero sin recortes (tocá para llenar pantalla)'
                  : 'Llenando pantalla (tocá para ver el mapa entero sin recortar bordes)'
              }
              style={{
                gap: '4px',
                borderRadius: '999px',
                border:
                  fitMode === 'contain'
                    ? '1px solid rgba(56, 189, 248, 0.55)'
                    : '1px solid rgba(148, 163, 184, 0.25)',
                background:
                  fitMode === 'contain'
                    ? 'rgba(56, 189, 248, 0.16)'
                    : 'rgba(15, 23, 42, 0.55)',
                color: fitMode === 'contain' ? '#7dd3fc' : '#cbd5e1',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {fitMode === 'contain' ? <Minimize2 size={13} /> : <Maximize size={13} />}
              <span>{fitMode === 'contain' ? 'Mapa entero' : 'Llenar'}</span>
            </button>
          )}
          {onOpenScenePicker && (
            <button
              type="button"
              className="modular-card-arrow"
              onClick={onOpenScenePicker}
              aria-label="Abrir biblioteca de escenas"
              title="Ver catálogo completo de escenas"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      </div>

      {presentationStep?.elements && presentationStep.elements.length > 0 && onRevealNextSceneCue && (
        <div
          role="status"
          aria-label={`Próximo momento: ${presentationStep.label}. Aparecen: ${presentationStep.elements.join(', ')}`}
          style={{ marginTop: '8px', padding: '7px 9px', borderRadius: '8px', background: 'rgba(14, 165, 233, 0.08)', border: '1px solid rgba(56, 189, 248, 0.16)', color: '#bae6fd', fontSize: '0.7rem', lineHeight: 1.4 }}
        >
          <strong>Próximo: </strong>{presentationStep.elements.slice(0, 4).join(' · ')}
          {presentationStep.elements.length > 4 ? ` · +${presentationStep.elements.length - 4} más` : ''}
        </div>
      )}

      {/* Active scene summary */}
      <div className="modular-scene-row">
        <img
          src={backgroundUrl || FALLBACK_THUMB}
          alt={sceneName || 'Escena'}
          className="modular-scene-thumb"
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_THUMB) {
              e.currentTarget.src = FALLBACK_THUMB;
            }
          }}
        />
        <div className="modular-scene-details">
          <span className="modular-scene-name" title={sceneName || 'Sin escena'}>
            {sceneName || 'Sin escena'}
          </span>
          <span className="modular-scene-tag">
            {currentScene?.name ? 'Mapa activo en mesa' : 'Mesa en vivo'}
          </span>
        </div>
        {currentScene && (onEditScene || onSaveFullSceneState) && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
            {onSaveFullSceneState && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('confirm');
                  onSaveFullSceneState();
                }}
                className="modular-scene-inline-btn"
                data-testid="modular-save-full-scene-btn"
                title={`Guardar fondo, imágenes, personajes, clima y luz dentro de "${currentScene.name}"`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 8px',
                  borderRadius: '8px',
                  border: '1px solid rgba(52, 211, 153, 0.48)',
                  background: 'rgba(16, 185, 129, 0.16)',
                  color: '#6ee7b7',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <BookmarkCheck size={13} />
                <span>Guardar</span>
              </button>
            )}
            {onEditScene && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onEditScene(currentScene);
                }}
                className="modular-scene-inline-btn"
                data-testid="modular-edit-scene-btn"
                title={`Editar condiciones, imágenes y variantes de "${currentScene.name}"`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 8px',
                  borderRadius: '8px',
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  background: 'rgba(15, 23, 42, 0.72)',
                  color: '#e2e8f0',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Pencil size={12} />
                <span>Editar</span>
              </button>
            )}
          </div>
        )}
      </div>

      {currentScene && onRestorePreparedScene && (
        <div className="modular-scene-changed" data-testid="modular-scene-changed">
          <span>Cambió durante la partida</span>
          <ConfirmTapButton
            key={currentScene.id}
            className="stage-fx-pill"
            onConfirm={onRestorePreparedScene}
            title={`Dejar "${currentScene.name}" como la habías preparado (pide confirmar)`}
            confirmTitle={`Confirmar: volver a lo preparado en "${currentScene.name}"`}
          >
            <Undo2 size={13} /><span>Volver a lo preparado</span>
          </ConfirmTapButton>
        </div>
      )}

      {/* Primary actions */}
      <div className="modular-scene-actions modular-scene-actions-grid">
        {onAddMapImage && (
          <button
            type="button"
            className="modular-btn-action accent"
            onClick={onAddMapImage}
            title="Integrar una imagen, objeto o superposición sobre el mapa actual"
            data-testid="modular-add-map-image-btn"
          >
            <ImagePlus size={14} />
            <span>+ Imagen</span>
          </button>
        )}

        {onQuickUploadBackgroundFile && (
          <>
            <input
              ref={quickGalleryInputRef}
              type="file"
              accept="image/*"
              data-testid="modular-quick-gallery-input"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  triggerHaptic('confirm');
                  onQuickUploadBackgroundFile(file);
                }
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              className="modular-btn-action"
              disabled={isUploadingGalleryBg}
              onClick={() => {
                triggerHaptic('light');
                quickGalleryInputRef.current?.click();
              }}
              title="Elegir un mapa directo desde tu galería o cámara en 1 toque"
              data-testid="modular-quick-gallery-btn"
              style={isUploadingGalleryBg ? { opacity: 0.72, cursor: 'wait' } : undefined}
            >
              <Camera size={14} />
              <span>{isUploadingGalleryBg ? 'Enviando…' : 'Galería'}</span>
            </button>
          </>
        )}

        {onUploadBackground && (
          <button
            type="button"
            className="modular-btn-action"
            onClick={onUploadBackground}
            title="Subir foto o fondo desde este dispositivo"
            data-testid="modular-upload-bg-btn"
          >
            <Upload size={14} />
            <span>Subir Fondo</span>
          </button>
        )}

        <button
          type="button"
          className="modular-btn-action"
          onClick={onOpenScenePicker}
          title="Cambiar la escena en vivo"
        >
          <Shuffle size={14} />
          <span>Escenas</span>
        </button>

        {onTriggerTransition && (
          <button
            type="button"
            className="modular-btn-action"
            onClick={onTriggerTransition}
            title="Efecto de transición cinemática"
          >
            <Wand2 size={14} />
            <span>Transición</span>
          </button>
        )}
      </div>

      {/* Prepared Scene Variants Strip */}
      {currentScene?.variants && currentScene.variants.length > 0 && onSelectSceneVariant && (
        <div
          data-testid="modular-scene-variants-strip"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            overflowX: 'auto',
            padding: '2px 0',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.68rem',
              fontWeight: 700,
              color: '#fbbf24',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap',
            }}
          >
            <Sparkles size={11} />
            Estados:
          </span>
          {onSelectScene && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onSelectScene({ ...currentScene, activeVariantId: undefined });
              }}
              style={{
                padding: '4px 9px',
                borderRadius: '999px',
                border: !activeVariantId
                  ? '1px solid rgba(245, 158, 11, 0.7)'
                  : '1px solid rgba(148, 163, 184, 0.25)',
                background: !activeVariantId ? 'rgba(245, 158, 11, 0.2)' : 'rgba(15, 23, 42, 0.65)',
                color: !activeVariantId ? '#fde68a' : '#cbd5e1',
                fontSize: '0.7rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              Base
            </button>
          )}
          {currentScene.variants.map((variant) => {
            const isVariantActive = activeVariantId === variant.id;
            return (
              <button
                key={variant.id}
                type="button"
                data-testid={`modular-scene-variant-${variant.id}`}
                onClick={() => {
                  triggerHaptic('light');
                  onSelectSceneVariant(variant);
                }}
                style={{
                  padding: '4px 9px',
                  borderRadius: '999px',
                  border: isVariantActive
                    ? '1px solid rgba(245, 158, 11, 0.75)'
                    : '1px solid rgba(148, 163, 184, 0.25)',
                  background: isVariantActive ? 'rgba(245, 158, 11, 0.22)' : 'rgba(15, 23, 42, 0.65)',
                  color: isVariantActive ? '#fde68a' : '#e2e8f0',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {variant.name}
              </button>
            );
          })}
        </div>
      )}

      {/* 1-Tap Map Switcher Carousel */}
      {scenes.length > 0 && onSelectScene && (
        <div
          style={{
            borderTop: '1px solid rgba(148, 163, 184, 0.14)',
            paddingTop: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Cambio rápido de mapa ({scenes.length})
              </span>
              {scenes.length > 1 && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <button
                    type="button"
                    className="stage-hud-btn"
                    onClick={() => cycleMap(-1)}
                    aria-label="Mapa anterior"
                    title="Mapa anterior"
                    style={{
                      background: 'rgba(15, 23, 42, 0.85)',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      borderRadius: '8px',
                      color: '#cbd5e1',
                      cursor: 'pointer',
                    }}
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="stage-hud-btn"
                    onClick={() => cycleMap(1)}
                    aria-label="Mapa siguiente"
                    title="Mapa siguiente"
                    style={{
                      background: 'rgba(15, 23, 42, 0.85)',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      borderRadius: '8px',
                      color: '#cbd5e1',
                      cursor: 'pointer',
                    }}
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              )}
              {previousScene && onReturnToPreviousScene && (
                <button
                  type="button"
                  className="stage-fx-pill"
                  data-testid="quick-map-return-prev-btn"
                  onClick={() => {
                    triggerHaptic('medium');
                    onReturnToPreviousScene();
                  }}
                  title={`Volver al mapa anterior: ${previousScene.name} (Alt+B)`}
                  style={{
                    background: 'rgba(56, 189, 248, 0.14)',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    borderRadius: '8px',
                    color: '#7dd3fc',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    gap: '4px',
                  }}
                >
                  <Undo2 size={12} />
                  <span>Anterior</span>
                </button>
              )}
              {onCreateNewScene && (
                <button
                  type="button"
                  className="stage-fx-pill"
                  onClick={onCreateNewScene}
                  aria-label="Crear nuevo mapa"
                  title="Crear un nuevo mapa en esta campaña"
                  style={{
                    background: 'rgba(245, 158, 11, 0.14)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    borderRadius: '8px',
                    color: '#fbbf24',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    gap: '4px',
                  }}
                >
                  <Plus size={12} />
                  <span>Nuevo</span>
                </button>
              )}
            </div>
            {onChangeTransitionStyle && (
              <div
                data-testid="quick-map-transition-selector"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '2px',
                  padding: '2px',
                  borderRadius: '999px',
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                }}
              >
                {(
                  [
                    { id: 'fade', label: 'Suave' },
                    { id: 'cut', label: 'Corte' },
                    { id: 'dip_black', label: 'Negro' },
                  ] as const
                ).map((opt) => {
                  const isSelected = sceneTransitionStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className="stage-fx-pill"
                      data-testid={`quick-map-transition-${opt.id}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        triggerHaptic('light');
                        onChangeTransitionStyle(opt.id);
                      }}
                      title={`Transición al cambiar de mapa: ${opt.label}`}
                      style={{
                        borderRadius: '999px',
                        border: 'none',
                        background: isSelected ? 'rgba(245, 158, 11, 0.28)' : 'transparent',
                        color: isSelected ? '#fde68a' : '#94a3b8',
                        fontSize: '0.68rem',
                        fontWeight: isSelected ? 800 : 600,
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
            {scenes.length > 4 && (
              <div style={{ position: 'relative', width: '126px' }}>
                <Search size={12} style={{ position: 'absolute', left: '7px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  placeholder="Filtrar mapa..."
                  aria-label="Filtrar mapas"
                  style={{
                    width: '100%',
                    padding: '3px 7px 3px 22px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148, 163, 184, 0.22)',
                    background: 'rgba(15, 23, 42, 0.8)',
                    color: '#e2e8f0',
                    fontSize: '0.72rem',
                  }}
                />
              </div>
            )}
          </div>

          <div
            data-testid="quick-map-carousel"
            className="modular-thin-hscroll"
            style={{
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              paddingBottom: '4px',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {filteredScenes.map((sc) => {
              const isActive = currentScene?.id === sc.id || (!currentScene && sc.name === sceneName);
              const isPinned = pinnedSceneIds.includes(sc.id);
              return (
                <div
                  key={sc.id}
                  style={{
                    flex: '0 0 112px',
                    position: 'relative',
                  }}
                >
                  <button
                    ref={isActive ? activeMapBtnRef : undefined}
                    type="button"
                    onClick={() => onSelectScene(sc)}
                    title={`Cambiar a ${sc.name}`}
                    style={{
                      width: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      padding: '4px',
                      borderRadius: '10px',
                      border: `1px solid ${isActive ? '#f59e0b' : isPinned ? 'rgba(251, 191, 36, 0.45)' : 'rgba(148, 163, 184, 0.2)'}`,
                      background: isActive ? 'rgba(245, 158, 11, 0.16)' : 'rgba(15, 23, 42, 0.72)',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      textAlign: 'left',
                      position: 'relative',
                    }}
                  >
                    <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', borderRadius: '6px', overflow: 'hidden', background: '#0f172a' }}>
                      <img
                        src={sc.backgroundUrl || FALLBACK_THUMB}
                        alt={sc.name}
                        onError={(e) => {
                          if (e.currentTarget.src !== FALLBACK_THUMB) {
                            e.currentTarget.src = FALLBACK_THUMB;
                          }
                        }}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      {isActive && (
                        <span
                          style={{
                            position: 'absolute',
                            top: '3px',
                            left: '3px',
                            fontSize: '0.58rem',
                            fontWeight: 800,
                            padding: '1px 5px',
                            borderRadius: '999px',
                            background: 'rgba(16, 185, 129, 0.92)',
                            color: '#022c22',
                          }}
                        >
                          EN MESA
                        </span>
                      )}
                      {((sc.variants && sc.variants.length > 0) || (sc.props && sc.props.length > 0)) && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: '3px',
                            left: '3px',
                            fontSize: '0.56rem',
                            fontWeight: 700,
                            padding: '1px 5px',
                            borderRadius: '999px',
                            background: 'rgba(15, 23, 42, 0.85)',
                            color: '#fde68a',
                          }}
                        >
                          {[
                            sc.variants && sc.variants.length > 0 ? `${sc.variants.length} var` : '',
                            sc.props && sc.props.length > 0 ? `${sc.props.length} img` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </div>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        width: '100%',
                        padding: '0 2px',
                      }}
                    >
                      {sc.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="quick-map-pin-btn"
                    data-testid={`quick-map-pin-${sc.id}`}
                    aria-label={isPinned ? `Quitar ${sc.name} de favoritos` : `Fijar ${sc.name} como favorito`}
                    aria-pressed={isPinned}
                    title={isPinned ? 'Quitar de favoritos' : 'Fijar al principio'}
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePinScene(sc.id);
                    }}
                    style={{
                      position: 'absolute',
                      top: '5px',
                      right: '5px',
                      borderRadius: '999px',
                      border: 'none',
                      background: isPinned ? 'rgba(245, 158, 11, 0.92)' : 'rgba(15, 23, 42, 0.78)',
                      color: isPinned ? '#0f172a' : '#cbd5e1',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      padding: 0,
                      zIndex: 2,
                    }}
                  >
                    <Star size={13} fill={isPinned ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Integrated Images on Map (SceneProps) */}
      {propsOnMap.length > 0 && (
        <div
          data-testid="integrated-map-images-list"
          style={{
            borderTop: '1px solid rgba(148, 163, 184, 0.14)',
            paddingTop: '8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', fontWeight: 700, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <ImageIcon size={13} />
              Imágenes integradas en el mapa ({propsOnMap.length})
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            {currentScene && onSavePropsToScene && (
              <button
                type="button"
                onClick={onSavePropsToScene}
                title={`Guardar estas imágenes en el mapa "${currentScene.name}" para conservarlas al cambiar de escena`}
                data-testid="save-props-to-scene-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '7px',
                  border: '1px solid rgba(52, 211, 153, 0.45)',
                  background: 'rgba(16, 185, 129, 0.16)',
                  color: '#6ee7b7',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Save size={11} />
                <span>Guardar en mapa</span>
              </button>
            )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {propsOnMap.map((prop) => {
              const isVisible = prop.visible !== false;
              const isSelected = selectedPropId === prop.id;
              return (
                <div
                  key={prop.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '5px 8px',
                    borderRadius: '9px',
                    border: `1px solid ${isSelected ? '#38bdf8' : 'rgba(148, 163, 184, 0.2)'}`,
                    background: isSelected ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.65)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProp?.(prop.id)}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: 'transparent',
                      border: 'none',
                      color: '#f8fafc',
                      padding: 0,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    title={`Ajustar ${prop.name} en el mapa`}
                  >
                    <img
                      src={prop.assetUrl}
                      alt={prop.name}
                      style={{
                        width: '30px',
                        height: '30px',
                        objectFit: 'contain',
                        borderRadius: '6px',
                        background: '#020617',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {prop.name}
                      </div>
                      <div style={{ fontSize: '0.67rem', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span>{Math.round((prop.scale ?? 1) * 100)}% · Capa {prop.zIndex}</span>
                        {prop.isLocked && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#fbbf24', fontWeight: 700 }}>
                            <Lock size={10} />
                            Fija
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {onTogglePropVisibility && (
                    <button
                      type="button"
                      className="stage-hud-btn"
                      onClick={() => {
                        triggerHaptic('light');
                        onTogglePropVisibility(prop.id);
                      }}
                      aria-label={isVisible ? `Ocultar ${prop.name}` : `Mostrar ${prop.name}`}
                      style={{
                        background: 'rgba(15, 23, 42, 0.55)',
                        border: 'none',
                        color: isVisible ? '#34d399' : '#64748b',
                        cursor: 'pointer',
                      }}
                    >
                      {isVisible ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  )}

                  {onRemoveProp && (
                    <button
                      type="button"
                      className="stage-hud-btn"
                      onClick={() => {
                        triggerHaptic('medium');
                        onRemoveProp(prop.id);
                      }}
                      aria-label={`Quitar ${prop.name} del mapa`}
                      style={{
                        background: 'rgba(239, 68, 68, 0.12)',
                        border: 'none',
                        color: '#f87171',
                        cursor: 'pointer',
                        marginLeft: '4px',
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
