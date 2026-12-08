import React, { useState } from 'react';
import { Flame, RotateCw, Trash2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import type { AoeTemplate } from '../../../../types';
import { AOE_PRESETS, createAoeFromPreset } from '../../../../domain/display/aoeGeometry';

interface StageAoeMenuProps {
  templates: AoeTemplate[];
  onChangeTemplates: (next: AoeTemplate[], description: string) => void;
}

export const StageAoeMenu: React.FC<StageAoeMenuProps> = ({
  templates,
  onChangeTemplates,
}) => {
  const [open, setOpen] = useState(false);
  const activeCount = templates.length;
  const activeTemplate = activeCount > 0 ? templates[activeCount - 1] : null;

  const handleAddPreset = (presetId: string) => {
    const preset = AOE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const created = createAoeFromPreset(preset, 50, 50);
    onChangeTemplates([...templates, created], `Plantilla AoE: ${preset.label}`);
  };

  const updateLatest = (updater: (tpl: AoeTemplate) => AoeTemplate, desc: string) => {
    if (!activeTemplate) return;
    const next = templates.map((t, idx) => (idx === templates.length - 1 ? updater(t) : t));
    onChangeTemplates(next, desc);
  };

  const handleNudge = (dx: number, dy: number) => {
    updateLatest(
      (t) => ({
        ...t,
        originX: Math.max(5, Math.min(95, t.originX + dx)),
        originY: Math.max(5, Math.min(95, t.originY + dy)),
      }),
      'Mover plantilla AoE'
    );
  };

  const handleRotate = (deltaDeg: number) => {
    updateLatest(
      (t) => ({
        ...t,
        angleDeg: (t.angleDeg + deltaDeg + 360) % 360,
      }),
      'Rotar plantilla AoE'
    );
  };

  const handleClearAll = () => {
    onChangeTemplates([], 'Limpiar plantillas AoE');
    setOpen(false);
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        className={`modular-stage-btn ${activeCount > 0 ? 'active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        title="Plantillas de área de efecto (AoE)"
        aria-label="Plantillas de área de efecto"
        aria-expanded={open}
        id="stage-aoe-toggle-btn"
        style={{
          backgroundColor: activeCount > 0 ? 'rgba(249, 115, 22, 0.25)' : undefined,
          borderColor: activeCount > 0 ? '#f97316' : undefined,
          color: activeCount > 0 ? '#fb923c' : undefined,
        }}
      >
        <Flame size={18} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Menú de plantillas AoE"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 45,
            width: '236px',
            padding: '10px',
            borderRadius: '14px',
            background: 'rgba(11, 17, 32, 0.96)',
            border: '1px solid rgba(148, 163, 184, 0.28)',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.55)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Plantillas AoE (1 celda = 5 ft)
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {AOE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleAddPreset(preset.id)}
                style={{
                  padding: '7px 8px',
                  borderRadius: '9px',
                  border: `1px solid ${preset.color}66`,
                  background: `${preset.color}1f`,
                  color: '#f8fafc',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div>{preset.label}</div>
                <div style={{ fontSize: '0.67rem', color: '#cbd5e1', opacity: 0.85 }}>
                  {preset.radiusFeet} ft
                </div>
              </button>
            ))}
          </div>

          {activeTemplate && (
            <div
              style={{
                borderTop: '1px solid rgba(148, 163, 184, 0.2)',
                paddingTop: '8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ fontSize: '0.72rem', color: '#e2e8f0', fontWeight: 600 }}>
                Ajustar: {activeTemplate.label || `${activeTemplate.radiusFeet} ft`}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                <button type="button" className="modular-stage-btn" onClick={() => handleNudge(-6, 0)} aria-label="Mover AoE izquierda">
                  <ArrowLeft size={14} />
                </button>
                <button type="button" className="modular-stage-btn" onClick={() => handleNudge(0, -6)} aria-label="Mover AoE arriba">
                  <ArrowUp size={14} />
                </button>
                <button type="button" className="modular-stage-btn" onClick={() => handleNudge(0, 6)} aria-label="Mover AoE abajo">
                  <ArrowDown size={14} />
                </button>
                <button type="button" className="modular-stage-btn" onClick={() => handleNudge(6, 0)} aria-label="Mover AoE derecha">
                  <ArrowRight size={14} />
                </button>
                <button type="button" className="modular-stage-btn" onClick={() => handleRotate(45)} aria-label="Rotar AoE 45 grados" title="Rotar +45°">
                  <RotateCw size={14} />
                </button>
              </div>
              <button
                type="button"
                onClick={handleClearAll}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(248, 113, 113, 0.45)',
                  background: 'rgba(220, 38, 38, 0.2)',
                  color: '#fca5a5',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={14} />
                <span>Limpiar AoE ({activeCount})</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
