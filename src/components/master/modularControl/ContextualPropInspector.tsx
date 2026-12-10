import React from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FlipHorizontal,
  RotateCcw,
  RotateCw,
  Trash2,
  Image as ImageIcon,
  Layers,
  Crosshair,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  Copy,
  Lock,
  Unlock,
} from 'lucide-react';
import type { SceneProp } from '../../../types';
import {
  PROP_ZONES,
  PROP_LAYOUT_PRESETS,
  findMatchingPropZone,
} from '../../../domain/display/propZones';
import { triggerHaptic } from '../../../utils/haptics';

export interface ContextualPropInspectorProps {
  prop: SceneProp;
  onClose: () => void;
  onUpdateProp: (id: string, updates: Partial<SceneProp>, description: string) => void;
  onRemoveProp: (id: string) => void;
  onDuplicateProp?: (prop: SceneProp) => void;
  onPromoteToBackground?: (prop: SceneProp) => void;
}

const SCALE_PRESETS = [
  { label: 'Peq', value: 0.5 },
  { label: 'Med', value: 1.0 },
  { label: 'Gra', value: 1.6 },
  { label: 'Mapa', value: 2.4 },
];

const LAYER_PRESETS = [
  { label: 'Fondo', zIndex: 1, title: 'Detrás de los personajes y tokens' },
  { label: 'Medio', zIndex: 15, title: 'A la altura de los personajes' },
  { label: 'Frente', zIndex: 35, title: 'Delante de personajes y tokens' },
];

export const ContextualPropInspector: React.FC<ContextualPropInspectorProps> = ({
  prop,
  onClose,
  onUpdateProp,
  onRemoveProp,
  onDuplicateProp,
  onPromoteToBackground,
}) => {
  const scale = prop.scale ?? 1.0;
  const opacity = prop.opacity ?? 1.0;
  const rotation = prop.rotation ?? 0;
  const isVisible = prop.visible !== false;
  const isLocked = Boolean(prop.isLocked);
  const matchedZone = findMatchingPropZone(prop.normalizedX, prop.normalizedY);

  const nudge = (dx: number, dy: number) => {
    if (isLocked) return;
    triggerHaptic('light');
    const nextX = Math.max(0, Math.min(100, Math.round((prop.normalizedX + dx) * 10) / 10));
    const nextY = Math.max(0, Math.min(100, Math.round((prop.normalizedY + dy) * 10) / 10));
    onUpdateProp(prop.id, { normalizedX: nextX, normalizedY: nextY }, `Mover imagen: ${prop.name}`);
  };

  return (
    <section
      className="modular-control-scroll-area"
      aria-label={`Inspector de imagen ${prop.name}`}
      data-testid="contextual-prop-inspector"
    >
      <div className="modular-card" style={{ gap: '12px' }}>
        <div className="modular-card-header">
          <button
            type="button"
            className="modular-btn-action"
            onClick={onClose}
            style={{ padding: '5px 10px', flex: '0 0 auto' }}
          >
            <ChevronLeft size={16} />
            <span>Volver al panel</span>
          </button>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              data-testid="prop-lock-toggle-btn"
              className="modular-btn-action"
              onClick={() => {
                triggerHaptic('light');
                onUpdateProp(
                  prop.id,
                  { isLocked: !isLocked },
                  `${!isLocked ? 'Bloquear' : 'Desbloquear'} posición de ${prop.name}`
                );
              }}
              aria-pressed={isLocked}
              title={
                isLocked
                  ? 'Posición bloqueada (tocá para poder moverla)'
                  : 'Bloquear posición para no moverla por accidente'
              }
              style={{
                padding: '5px 9px',
                flex: '0 0 auto',
                borderColor: isLocked ? 'rgba(245, 158, 11, 0.55)' : 'rgba(148, 163, 184, 0.3)',
                color: isLocked ? '#fbbf24' : '#cbd5e1',
                background: isLocked ? 'rgba(245, 158, 11, 0.14)' : undefined,
              }}
            >
              {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
              <span>{isLocked ? 'Fija' : 'Libre'}</span>
            </button>

            <button
              type="button"
              className="modular-btn-action"
              onClick={() => {
                triggerHaptic('light');
                onUpdateProp(
                  prop.id,
                  { visible: !isVisible },
                  `${!isVisible ? 'Mostrar' : 'Ocultar'} imagen: ${prop.name}`
                );
              }}
              style={{
                padding: '5px 10px',
                flex: '0 0 auto',
                borderColor: isVisible ? 'rgba(52, 211, 153, 0.45)' : 'rgba(148, 163, 184, 0.3)',
                color: isVisible ? '#34d399' : '#94a3b8',
              }}
            >
              {isVisible ? <Eye size={15} /> : <EyeOff size={15} />}
              <span>{isVisible ? 'Visible' : 'Oculta'}</span>
            </button>
          </div>
        </div>

        {/* Preview + Name */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img
            src={prop.assetUrl}
            alt={prop.name}
            style={{
              width: '62px',
              height: '62px',
              objectFit: 'contain',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              padding: '4px',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '0.7rem', color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Imagen en el mapa
            </span>
            <input
              type="text"
              value={prop.name}
              aria-label="Nombre de imagen en mapa"
              onChange={(e) =>
                onUpdateProp(prop.id, { name: e.target.value }, `Renombrar imagen: ${e.target.value}`)
              }
              style={{
                width: '100%',
                padding: '6px 9px',
                borderRadius: '8px',
                border: '1px solid rgba(148, 163, 184, 0.25)',
                background: 'rgba(15, 23, 42, 0.85)',
                color: '#f8fafc',
                fontSize: '0.86rem',
                fontWeight: 600,
              }}
            />
          </div>
        </div>

        {/* Scale */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: '#cbd5e1' }}>
            <span>Tamaño</span>
            <strong style={{ color: '#fbbf24' }}>{Math.round(scale * 100)}%</strong>
          </div>
          <input
            type="range"
            min={20}
            max={300}
            value={Math.round(scale * 100)}
            aria-label="Tamaño de imagen en mapa"
            className="modular-range-slider"
            onChange={(e) =>
              onUpdateProp(
                prop.id,
                { scale: Number(e.target.value) / 100 },
                `Escala de ${prop.name}: ${e.target.value}%`
              )
            }
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
            {SCALE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="modular-btn-action"
                onClick={() =>
                  onUpdateProp(
                    prop.id,
                    { scale: preset.value },
                    `Escala de ${prop.name}: ${Math.round(preset.value * 100)}%`
                  )
                }
                style={{
                  padding: '5px 4px',
                  fontSize: '0.73rem',
                  borderColor: Math.abs(scale - preset.value) < 0.08 ? '#fbbf24' : undefined,
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Opacity */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: '#cbd5e1' }}>
            <span>Opacidad</span>
            <strong style={{ color: '#38bdf8' }}>{Math.round(opacity * 100)}%</strong>
          </div>
          <input
            type="range"
            min={15}
            max={100}
            value={Math.round(opacity * 100)}
            aria-label="Opacidad de imagen en mapa"
            className="modular-range-slider"
            style={{ accentColor: '#38bdf8' }}
            onChange={(e) =>
              onUpdateProp(
                prop.id,
                { opacity: Number(e.target.value) / 100 },
                `Opacidad de ${prop.name}: ${e.target.value}%`
              )
            }
          />
        </div>

        {/* Preset 3x3 Zones + Quick Layout Presets */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', color: '#cbd5e1' }}>
            <span>Zonas predeterminadas</span>
            <span style={{ fontSize: '0.7rem', color: matchedZone ? '#38bdf8' : '#94a3b8', fontWeight: 600 }}>
              {matchedZone ? matchedZone.label : `Libre (${Math.round(prop.normalizedX)}%, ${Math.round(prop.normalizedY)}%)`}
            </span>
          </div>

          <div
            data-testid="prop-zone-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '5px',
              padding: '6px',
              borderRadius: '10px',
              background: 'rgba(15, 23, 42, 0.7)',
              border: '1px solid rgba(148, 163, 184, 0.18)',
              opacity: isLocked ? 0.55 : 1,
            }}
          >
            {PROP_ZONES.map((zone) => {
              const isActive = matchedZone?.id === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  className="prop-zone-btn"
                  disabled={isLocked}
                  data-testid={`prop-zone-btn-${zone.id}`}
                  aria-label={`Ubicar en zona ${zone.label}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    triggerHaptic('light');
                    onUpdateProp(
                      prop.id,
                      { normalizedX: zone.x, normalizedY: zone.y },
                      `Zona ${zone.label}: ${prop.name}`
                    );
                  }}
                  style={{
                    borderRadius: '7px',
                    border: isActive
                      ? '1px solid #38bdf8'
                      : '1px solid rgba(148, 163, 184, 0.2)',
                    background: isActive
                      ? 'rgba(56, 189, 248, 0.22)'
                      : 'rgba(30, 41, 59, 0.65)',
                    color: isActive ? '#e0f2fe' : '#cbd5e1',
                    fontSize: '0.72rem',
                    fontWeight: isActive ? 800 : 600,
                    cursor: isLocked ? 'not-allowed' : 'pointer',
                  }}
                >
                  {zone.shortLabel}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
            {PROP_LAYOUT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isLocked}
                data-testid={`prop-preset-btn-${preset.id}`}
                title={preset.title}
                className="modular-btn-action"
                onClick={() => {
                  triggerHaptic('medium');
                  onUpdateProp(
                    prop.id,
                    { normalizedX: preset.x, normalizedY: preset.y, scale: preset.scale },
                    `Preset ${preset.label}: ${prop.name}`
                  );
                }}
                style={{
                  minHeight: '36px',
                  fontSize: '0.74rem',
                  opacity: isLocked ? 0.55 : 1,
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Position & Rotation */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
            {isLocked
              ? 'Posición bloqueada · Tocá «Fija» arriba para volver a moverla'
              : 'Ajuste libre y giro (o arrastrala directo sobre el mapa)'}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            <button type="button" className="modular-stage-btn" onClick={() => nudge(-5, 0)} aria-label="Mover imagen izquierda">
              <ArrowLeft size={15} />
            </button>
            <button type="button" className="modular-stage-btn" onClick={() => nudge(0, 5)} aria-label="Mover imagen arriba">
              <ArrowUp size={15} />
            </button>
            <button type="button" className="modular-stage-btn" onClick={() => nudge(0, -5)} aria-label="Mover imagen abajo">
              <ArrowDown size={15} />
            </button>
            <button type="button" className="modular-stage-btn" onClick={() => nudge(5, 0)} aria-label="Mover imagen derecha">
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="modular-stage-btn"
              onClick={() => onUpdateProp(prop.id, { normalizedX: 50, normalizedY: 50 }, `Centrar ${prop.name}`)}
              title="Centrar en el mapa"
              aria-label="Centrar imagen en el mapa"
            >
              <Crosshair size={15} />
            </button>
            <button
              type="button"
              className="modular-stage-btn"
              onClick={() => onUpdateProp(prop.id, { rotation: rotation - 45 }, `Rotar ${prop.name}`)}
              title="Rotar -45°"
              aria-label="Rotar imagen -45 grados"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              className="modular-stage-btn"
              onClick={() => onUpdateProp(prop.id, { rotation: rotation + 45 }, `Rotar ${prop.name}`)}
              title="Rotar +45°"
              aria-label="Rotar imagen +45 grados"
            >
              <RotateCw size={15} />
            </button>
            <button
              type="button"
              className="modular-stage-btn"
              onClick={() => onUpdateProp(prop.id, { isFlipped: !prop.isFlipped }, `Espejar ${prop.name}`)}
              title="Espejar horizontalmente"
              aria-label="Espejar imagen"
            >
              <FlipHorizontal size={15} />
            </button>
            {rotation !== 0 && (
              <button
                type="button"
                className="modular-stage-btn"
                onClick={() => onUpdateProp(prop.id, { rotation: 0 }, `Enderezar ${prop.name}`)}
                title="Restablecer rotación a 0°"
                aria-label="Restablecer rotación"
                style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0 7px' }}
              >
                0°
              </button>
            )}
          </div>
        </div>

        {/* Layer / Depth */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', color: '#cbd5e1' }}>
            <Layers size={14} style={{ color: '#a78bfa' }} />
            Profundidad en el mapa
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {LAYER_PRESETS.map((layer) => {
              const isSelected =
                (layer.zIndex === 1 && prop.zIndex <= 5) ||
                (layer.zIndex === 15 && prop.zIndex > 5 && prop.zIndex <= 25) ||
                (layer.zIndex === 35 && prop.zIndex > 25);
              return (
                <button
                  key={layer.label}
                  type="button"
                  className="modular-btn-action"
                  title={layer.title}
                  onClick={() =>
                    onUpdateProp(prop.id, { zIndex: layer.zIndex }, `Capa de ${prop.name}: ${layer.label}`)
                  }
                  style={{
                    padding: '6px 6px',
                    fontSize: '0.74rem',
                    borderColor: isSelected ? '#a78bfa' : undefined,
                    color: isSelected ? '#ddd6fe' : undefined,
                  }}
                >
                  {layer.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer actions */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '4px' }}>
          <button
            type="button"
            data-testid="prop-reset-transform-btn"
            className="modular-btn-action"
            onClick={() => {
              triggerHaptic('light');
              onUpdateProp(
                prop.id,
                { scale: 1.0, rotation: 0, opacity: 1.0, isFlipped: false },
                `Restablecer tamaño y rotación de ${prop.name}`
              );
            }}
            style={{ flex: '0 0 auto' }}
            title="Restablecer tamaño (100%), rotación (0°), opacidad y espejo"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          {onDuplicateProp && (
            <button
              type="button"
              className="modular-btn-action"
              onClick={() => onDuplicateProp(prop)}
              style={{ flex: 1 }}
              title="Crear una copia de esta imagen en el mapa"
            >
              <Copy size={14} />
              <span>Duplicar</span>
            </button>
          )}

          {onPromoteToBackground && (
            <button
              type="button"
              className="modular-btn-action"
              onClick={() => onPromoteToBackground(prop)}
              style={{ flex: 1 }}
              title="Usar esta imagen como fondo completo del mapa actual"
            >
              <ImageIcon size={14} />
              <span>Usar como fondo</span>
            </button>
          )}

          <button
            type="button"
            className="modular-btn-action"
            onClick={() => onRemoveProp(prop.id)}
            style={{
              flex: 1,
              borderColor: 'rgba(248, 113, 113, 0.45)',
              color: '#fca5a5',
              background: 'rgba(220, 38, 38, 0.16)',
            }}
          >
            <Trash2 size={14} />
            <span>Quitar del mapa</span>
          </button>
        </div>
      </div>
    </section>
  );
};
