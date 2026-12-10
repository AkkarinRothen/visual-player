import React from 'react';
import {
  X,
  Eye,
  EyeOff,
  Minus,
  Plus,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  FlipHorizontal,
  Trash2,
  ArrowLeft,
  Sparkles,
  Edit3,
  Lock,
  Unlock,
  Copy,
  Ghost,
} from 'lucide-react';
import type { Character, CharacterOnScreen } from '../../../types';
import { sessionCommandBus } from '../../../services/sessionCommandBus';
import { useLiveStreamSlider } from '../../../hooks/useLiveStreamSlider';
import { triggerHaptic } from '../../../utils/haptics';

const QUICK_STATUS_BADGES = [
  { label: 'Herido', color: '#f87171' },
  { label: 'Caído', color: '#94a3b8' },
  { label: 'Veneno', color: '#4ade80' },
  { label: 'Aturdido', color: '#fbbf24' },
  { label: 'Concentración', color: '#38bdf8' },
] as const;

export interface ContextualCharacterInspectorProps {
  character: CharacterOnScreen;
  campaignCharacters?: Character[];
  onClose: () => void;
  onToggleVisibility: (id: string, currentlyHidden: boolean) => void;
  onToggleLock?: (id: string, currentlyLocked: boolean) => void;
  onScaleChange: (id: string, delta: number) => void;
  onSetExactScale?: (id: string, scale: number) => void;
  onLayerChange: (id: string, direction: 'up' | 'down') => void;
  onToggleMirror: (id: string) => void;
  onDuplicateCharacter?: (character: CharacterOnScreen) => void;
  onUpdateStatusBadge?: (id: string, badge: string | undefined) => void;
  onToggleSilhouette?: (id: string, currentlySilhouette: boolean) => void;
  onOpenQuickDialogue?: () => void;
  onDismissCharacter?: (id: string) => void;
  onEditCharacterSheet?: (characterId: string) => void;
  onUpdateDisplayStyle?: (id: string, style: 'auto' | 'standee' | 'token') => void;
}

export const ContextualCharacterInspector: React.FC<ContextualCharacterInspectorProps> = ({
  character,
  campaignCharacters = [],
  onClose,
  onToggleVisibility,
  onToggleLock,
  onScaleChange,
  onSetExactScale,
  onLayerChange,
  onToggleMirror,
  onDuplicateCharacter,
  onUpdateStatusBadge,
  onToggleSilhouette,
  onOpenQuickDialogue,
  onDismissCharacter,
  onEditCharacterSheet,
  onUpdateDisplayStyle,
}) => {
  const meta = campaignCharacters.find(
    (c) => c.id === character.characterId || c.name === character.name
  );
  const roleSubtitle = meta?.roleOrTitle || 'Personaje en escena';

  const isVisible = !character.isHidden;
  const isLocked = Boolean(character.isLocked);
  const isSilhouette = character.revelation?.isAppearanceRevealed === false;
  const currentScale = character.scale || 1.0;
  const currentLayer = character.zIndex || 1;

  const { displayValue: liveScale, sliderProps } = useLiveStreamSlider({
    value: currentScale,
    min: 0.15,
    max: 2.5,
    step: 0.05,
    throttleMs: 50,
    onStreamChange: (val) => {
      sessionCommandBus.dispatchStreamCharacterTransform(character.id, undefined, undefined, val);
    },
    onCommit: (val) => {
      if (onSetExactScale) {
        onSetExactScale(character.id, val);
      } else {
        onScaleChange(character.id, val - currentScale);
      }
    },
  });

  const getScaleLabel = (scale: number): string => {
    if (scale <= 0.35) return 'Mini';
    if (scale <= 0.75) return 'Pequeño';
    if (scale >= 1.35) return 'Grande';
    return 'Mediano';
  };

  return (
    <div className="modular-control-scroll-area">
      <section className="modular-inspector-panel" aria-label={`Inspector de ${character.name}`}>
        {/* Cabecera del Inspector */}
        <div className="modular-inspector-header">
          <div className="modular-inspector-avatar-group">
            <div className="modular-inspector-avatar-wrap">
              <img
                src={character.avatarUrl}
                alt=""
                className="modular-inspector-avatar"
              />
              <span className="modular-inspector-avatar-indicator" />
            </div>
            <div className="modular-inspector-meta">
              <span className="modular-inspector-name">{character.name}</span>
              <span className="modular-inspector-sub">{roleSubtitle}</span>
            </div>
          </div>

          <div className="modular-inspector-header-actions" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            {onToggleLock && (
              <button
                type="button"
                className="stage-fx-pill"
                data-testid="character-lock-toggle-btn"
                aria-pressed={isLocked}
                onClick={() => {
                  triggerHaptic('light');
                  onToggleLock(character.id, isLocked);
                }}
                title={isLocked ? 'Posición bloqueada (tocá para moverlo)' : 'Fijar posición para no moverlo por accidente'}
                style={{
                  gap: '4px',
                  borderRadius: '8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: isLocked ? '1px solid rgba(245, 158, 11, 0.55)' : '1px solid rgba(148, 163, 184, 0.3)',
                  background: isLocked ? 'rgba(245, 158, 11, 0.16)' : 'rgba(15, 23, 42, 0.6)',
                  color: isLocked ? '#fbbf24' : '#cbd5e1',
                }}
              >
                {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
                <span>{isLocked ? 'Fija' : 'Libre'}</span>
              </button>
            )}
            <button
              type="button"
              className="modular-inspector-close-btn"
              onClick={onClose}
              title="Cerrar inspector y volver al panel modular"
              aria-label="Cerrar inspector"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 1. Visibilidad en mesa */}
        <div className="modular-inspector-visibility-row">
          <span className="modular-inspector-vis-label">
            {isVisible ? (
              <Eye size={18} style={{ color: '#fbbf24' }} />
            ) : (
              <EyeOff size={18} style={{ color: '#94a3b8' }} />
            )}
            <span>Visible en mesa</span>
          </span>

          <label className="modular-switch" title={isVisible ? 'Ocultar de la mesa' : 'Hacer visible en la mesa'}>
            <input
              type="checkbox"
              checked={isVisible}
              onChange={() => onToggleVisibility(character.id, !!character.isHidden)}
            />
            <span className="modular-switch-slider" />
          </label>
        </div>

        {/* 2. Tamaño y Capa en cuadrícula */}
        <div className="modular-inspector-controls-grid">
          {/* Stepper Tamaño Híbrido */}
          <div className="modular-inspector-stepper-box" style={{ padding: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span className="modular-inspector-stepper-label">
                <Sparkles size={13} style={{ color: '#38bdf8' }} />
                <span>Tamaño</span>
              </span>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#38bdf8' }}>
                {Math.round(liveScale * 100)}% ({getScaleLabel(liveScale)})
              </span>
            </div>

            <div className="modular-inspector-stepper-controls">
              <button
                type="button"
                className="modular-stepper-btn"
                onClick={() => onScaleChange(character.id, -0.1)}
                title="Reducir tamaño"
                aria-label="Reducir tamaño"
              >
                <Minus size={15} />
              </button>
              <input
                {...sliderProps}
                className="modular-range-slider"
                style={{ flex: 1, margin: '0 6px' }}
                aria-label="Deslizador de tamaño"
              />
              <button
                type="button"
                className="modular-stepper-btn"
                onClick={() => onScaleChange(character.id, 0.1)}
                title="Aumentar tamaño"
                aria-label="Aumentar tamaño"
              >
                <Plus size={15} />
              </button>
            </div>

            {/* Presets de tamaño D&D */}
            <div style={{ display: 'flex', gap: '4px', marginTop: '8px' }}>
              {[
                { label: 'Mini', scale: 0.25 },
                { label: 'Peq', scale: 0.6 },
                { label: 'Med', scale: 1.0 },
                { label: 'Gra', scale: 1.4 },
                { label: 'Enor', scale: 1.9 },
              ].map((p) => {
                const isActive = Math.abs(liveScale - p.scale) < 0.08;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className="stage-fx-pill"
                    onClick={() => {
                      triggerHaptic('light');
                      if (onSetExactScale) {
                        onSetExactScale(character.id, p.scale);
                      } else {
                        onScaleChange(character.id, p.scale - currentScale);
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: '4px 0',
                      borderRadius: '6px',
                      fontSize: '0.7rem',
                      fontWeight: isActive ? 800 : 500,
                      backgroundColor: isActive ? 'rgba(56, 189, 248, 0.25)' : 'rgba(15, 23, 42, 0.6)',
                      border: isActive ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                      color: isActive ? '#38bdf8' : '#94a3b8',
                      cursor: 'pointer',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stepper Capa / Orden */}
          <div className="modular-inspector-stepper-box">
            <span className="modular-inspector-stepper-label">
              <span>Capa / Orden</span>
            </span>
            <div className="modular-inspector-stepper-controls">
              <button
                type="button"
                className="modular-stepper-btn"
                onClick={() => onLayerChange(character.id, 'down')}
                title="Enviar atrás"
                aria-label="Enviar capa atrás"
              >
                <ChevronDown size={17} />
              </button>
              <span className="modular-stepper-val">
                Capa {currentLayer}
              </span>
              <button
                type="button"
                className="modular-stepper-btn"
                onClick={() => onLayerChange(character.id, 'up')}
                title="Traer al frente"
                aria-label="Traer capa al frente"
              >
                <ChevronUp size={17} />
              </button>
            </div>
          </div>
        </div>

        {/* 2.5 Formato Visual: Auto / Standee / Token */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(15, 23, 42, 0.5)', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.08)', marginBottom: '10px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#cbd5e1' }}>Formato visual:</span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {(['auto', 'standee', 'token'] as const).map((mode) => {
              const currentMode = character.displayStyle || 'auto';
              const isActive = currentMode === mode;
              const labels = { auto: 'Auto', standee: 'Standee', token: 'Token' };
              return (
                <button
                  key={mode}
                  type="button"
                  className="stage-fx-pill"
                  onClick={() => {
                    triggerHaptic('light');
                    onUpdateDisplayStyle?.(character.id, mode);
                  }}
                  style={{
                    borderRadius: '6px',
                    fontSize: '0.74rem',
                    fontWeight: isActive ? 700 : 500,
                    backgroundColor: isActive ? 'rgba(56, 189, 248, 0.25)' : 'rgba(30, 41, 59, 0.6)',
                    border: isActive ? '1px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.08)',
                    color: isActive ? '#38bdf8' : '#94a3b8',
                    cursor: 'pointer',
                  }}
                >
                  {labels[mode]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2.6 Estados rápidos y Silueta misteriosa */}
        {(onUpdateStatusBadge || onToggleSilhouette) && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '10px 12px',
              background: 'rgba(15, 23, 42, 0.5)',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              marginBottom: '10px',
            }}
          >
            {onUpdateStatusBadge && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '0.73rem', fontWeight: 600, color: '#cbd5e1' }}>Estado rápido:</span>
                  {character.statusBadge && (
                    <button
                      type="button"
                      data-testid="character-status-clear-btn"
                      onClick={() => {
                        triggerHaptic('light');
                        onUpdateStatusBadge(character.id, undefined);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#94a3b8',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: '0 4px',
                      }}
                    >
                      Quitar ({character.statusBadge})
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  {QUICK_STATUS_BADGES.map((st) => {
                    const isActive = character.statusBadge === st.label;
                    return (
                      <button
                        key={st.label}
                        type="button"
                        className="stage-fx-pill"
                        data-testid={`character-status-btn-${st.label.toLowerCase()}`}
                        aria-pressed={isActive}
                        onClick={() => {
                          triggerHaptic('light');
                          onUpdateStatusBadge(character.id, isActive ? undefined : st.label);
                        }}
                        style={{
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: isActive ? 800 : 600,
                          border: isActive ? `1px solid ${st.color}` : '1px solid rgba(255,255,255,0.1)',
                          background: isActive ? `${st.color}28` : 'rgba(30, 41, 59, 0.6)',
                          color: isActive ? st.color : '#cbd5e1',
                          cursor: 'pointer',
                        }}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {onToggleSilhouette && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: onUpdateStatusBadge ? '6px' : 0, borderTop: onUpdateStatusBadge ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 600, color: isSilhouette ? '#c4b5fd' : '#cbd5e1' }}>
                  <Ghost size={15} style={{ color: isSilhouette ? '#a78bfa' : '#94a3b8' }} />
                  <span>Silueta misteriosa</span>
                </span>
                <label className="modular-switch" title="Proyectar como silueta oscura antes de revelar quién es">
                  <input
                    type="checkbox"
                    data-testid="character-silhouette-toggle"
                    checked={isSilhouette}
                    onChange={() => {
                      triggerHaptic('medium');
                      onToggleSilhouette(character.id, isSilhouette);
                    }}
                  />
                  <span className="modular-switch-slider" />
                </label>
              </div>
            )}
          </div>
        )}

        {/* 3. Acciones rápidas del personaje */}
        <div className="modular-inspector-action-buttons">
          {onOpenQuickDialogue && (
            <button
              type="button"
              className="modular-inspector-btn dialogue"
              onClick={onOpenQuickDialogue}
              title="Hacer hablar a la figura con globo cinemático o JRPG"
            >
              <MessageSquare size={15} />
              <span>Hablar…</span>
            </button>
          )}

          {onEditCharacterSheet && (
            <button
              type="button"
              className="modular-inspector-btn"
              data-testid="modular-inspector-edit-sheet-btn"
              onClick={() => onEditCharacterSheet(character.characterId || character.id)}
              title="Editar ficha completa de este personaje (nombre, HP, avatar, bio)"
            >
              <Edit3 size={15} style={{ color: '#38bdf8' }} />
              <span>Editar Ficha</span>
            </button>
          )}

          <button
            type="button"
            className={`modular-inspector-btn ${character.isFlipped ? 'active-flip' : ''}`}
            onClick={() => onToggleMirror(character.id)}
            title="Girar figura horizontalmente (reflejo espejo)"
          >
            <FlipHorizontal size={15} />
            <span>Espejo</span>
          </button>

          {onDuplicateCharacter && (
            <button
              type="button"
              data-testid="character-duplicate-btn"
              className="modular-inspector-btn"
              onClick={() => {
                triggerHaptic('confirm');
                onDuplicateCharacter(character);
              }}
              title="Duplicar este personaje en la mesa (ej. Guardia 2)"
            >
              <Copy size={15} style={{ color: '#fbbf24' }} />
              <span>Duplicar</span>
            </button>
          )}

          {onDismissCharacter && (
            <button
              type="button"
              className="modular-inspector-btn"
              style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
              onClick={() => onDismissCharacter(character.id)}
              title="Quitar esta figura de la mesa"
            >
              <Trash2 size={15} />
              <span>Quitar</span>
            </button>
          )}
        </div>

        {/* 4. Botón inferior para regresar al panel modular */}
        <button
          type="button"
          className="modular-inspector-back-btn"
          onClick={onClose}
        >
          <ArrowLeft size={16} />
          <span>Volver al panel modular</span>
        </button>
      </section>
    </div>
  );
};
