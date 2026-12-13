import React from 'react';
import { Camera, ChevronDown, ChevronUp, Clapperboard, Eye, Volume2 } from 'lucide-react';
import type {
  CameraTransform,
  LightingFilter,
  ScenePresentationCueSettings,
  SFXTrack,
} from '../../../types';
import type { SceneRevealCue } from '../../../domain/display/sceneVisibility';
import { SCENE_LIGHTING_OPTIONS } from '../../../domain/display/sceneStateSnapshot';

interface ScenePresentationEditorProps {
  cues: SceneRevealCue[];
  availableElementCount: number;
  availableElements: Array<{ id: string; name: string; type: 'prop' | 'character' }>;
  elementNames: Record<string, string>;
  settings: Record<string, ScenePresentationCueSettings>;
  soundTracks: SFXTrack[];
  onChange: (key: string, value: ScenePresentationCueSettings) => void;
  onMoveCue: (index: number, direction: 'up' | 'down') => void;
  onShowCueAtEntry: (index: number) => void;
  onCreateMoment: (label: string, elementIds: string[]) => void;
  onCreateSequentialMoments: () => void;
  onAppendSequentialMoments: () => void;
}

export const ScenePresentationEditor: React.FC<ScenePresentationEditorProps> = ({
  cues,
  availableElementCount,
  availableElements,
  elementNames,
  settings,
  soundTracks,
  onChange,
  onMoveCue,
  onShowCueAtEntry,
  onCreateMoment,
  onCreateSequentialMoments,
  onAppendSequentialMoments,
}) => {
  const [selectedElementIds, setSelectedElementIds] = React.useState<string[]>([]);
  const [newMomentName, setNewMomentName] = React.useState('');
  const [elementSearchQuery, setElementSearchQuery] = React.useState('');
  const availableElementIds = React.useMemo(() => new Set(availableElements.map((element) => element.id)), [availableElements]);
  const filteredAvailableElements = React.useMemo(() => {
    const query = elementSearchQuery.trim().toLocaleLowerCase();
    if (!query) return availableElements;
    return availableElements.filter((element) =>
      `${element.name} ${element.type === 'prop' ? 'imagen' : 'personaje'}`.toLocaleLowerCase().includes(query)
    );
  }, [availableElements, elementSearchQuery]);

  React.useEffect(() => {
    setSelectedElementIds((current) => {
      const next = current.filter((id) => availableElementIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [availableElementIds]);

  const submitNewMoment = () => {
    const selectedAvailableElements = selectedElementIds.filter((id) => availableElementIds.has(id));
    if (selectedAvailableElements.length === 0) return;
    onCreateMoment(newMomentName.trim() || `Momento ${cues.length + 1}`, selectedAvailableElements);
    setSelectedElementIds([]);
    setNewMomentName('');
  };

  return (
    <section style={{ display: 'grid', gap: '12px' }}>
      <div style={{ padding: '12px', borderRadius: '10px', background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.22)', color: '#bae6fd', fontSize: '0.78rem', lineHeight: 1.45 }}>
        <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
          <Clapperboard size={14} /> Secuencia de presentación
        </strong>
        El orden y los grupos se toman de las pestañas Imágenes y Personajes. Al tocar <b>Siguiente momento</b> en Control, se revela el próximo grupo y se aplican los efectos que configures acá. La entrada de la escena muestra primero el fondo y los elementos visibles al iniciar.
      </div>

      <div style={{ display: 'grid', gap: '9px', padding: '12px', borderRadius: '10px', background: 'rgba(15,23,42,0.78)', border: '1px solid rgba(148,163,184,0.22)' }}>
        <strong style={{ color: '#e2e8f0', fontSize: '0.8rem' }}>Crear un momento eligiendo qué aparece</strong>
        {availableElements.length > 0 ? (
          <>
            <label style={{ display: 'grid', gap: '4px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
              Nombre del momento
              <input className="master-input" value={newMomentName} maxLength={60} placeholder={`Momento ${cues.length + 1}`} onChange={(event) => setNewMomentName(event.target.value)} />
            </label>
            <label style={{ display: 'grid', gap: '4px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
              Buscar imagen o personaje
              <input
                type="search"
                aria-label="Buscar imagen o personaje para el momento"
                className="master-input"
                value={elementSearchQuery}
                placeholder="Ej. puerta, goblin…"
                onChange={(event) => setElementSearchQuery(event.target.value)}
              />
            </label>
            <div style={{ display: 'grid', gap: '4px', maxHeight: '180px', overflowY: 'auto' }}>
              {filteredAvailableElements.map((element) => {
                const selected = selectedElementIds.includes(element.id);
                return (
                  <label key={`${element.type}:${element.id}`} style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, padding: '6px 8px', borderRadius: '7px', background: selected ? 'rgba(245,158,11,0.1)' : 'rgba(15,23,42,0.5)', color: '#cbd5e1', fontSize: '0.74rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(event) => setSelectedElementIds((current) => event.target.checked
                        ? [...current, element.id]
                        : current.filter((id) => id !== element.id))}
                    />
                    <span style={{ color: '#94a3b8', minWidth: '68px' }}>{element.type === 'prop' ? 'Imagen' : 'Personaje'}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{element.name}</span>
                  </label>
                );
              })}
              {filteredAvailableElements.length === 0 && (
                <span role="status" style={{ padding: '7px 8px', color: '#94a3b8', fontSize: '0.72rem' }}>
                  No hay imágenes ni personajes con ese nombre.
                </span>
              )}
            </div>
            <button type="button" className="btn-secondary-sm" disabled={selectedElementIds.length === 0} onClick={submitNewMoment}>
              Crear momento con {selectedElementIds.length || '…'} elemento{selectedElementIds.length === 1 ? '' : 's'}
            </button>
            {cues.length > 0 && (
              <button type="button" className="btn-secondary-sm" onClick={onAppendSequentialMoments}>
                Ocultar los {availableElements.length} elementos restantes y crear un momento por elemento
              </button>
            )}
            <span style={{ color: '#94a3b8', fontSize: '0.7rem' }}>Los elementos elegidos quedan ocultos al entrar y aparecen juntos en el mismo momento.</span>
          </>
        ) : (
          <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>Todos los elementos de esta preparación ya están en la secuencia.</span>
        )}
      </div>

      {cues.length === 0 ? (
        <div style={{ padding: '18px', borderRadius: '10px', border: '1px dashed rgba(148,163,184,0.3)', color: '#94a3b8', textAlign: 'center', fontSize: '0.8rem' }}>
          {availableElementCount > 0 ? (
            <div style={{ display: 'grid', justifyItems: 'center', gap: '8px' }}>
              <span>Podés preparar una entrada por elemento y ajustar el orden después.</span>
              <button type="button" className="btn-secondary-sm" onClick={onCreateSequentialMoments}>
                Ocultar todo y crear un momento por elemento
              </button>
              <span style={{ maxWidth: '420px', fontSize: '0.7rem' }}>
                Oculta las imágenes y personajes de esta preparación al entrar. Cada uno tendrá su propio momento para revelar.
              </span>
            </div>
          ) : (
            'No hay imágenes ni personajes en esta preparación. Agregalos en sus pestañas para crear momentos.'
          )}
        </div>
      ) : cues.map((cue, index) => {
        const value = settings[cue.key] || {};
        const currentSound = soundTracks.find((track) =>
          (track.audioUrl || '') === (value.sfxAudioUrl || '') &&
          (track.synthPreset || (track.audioUrl ? 'custom' : '')) === (value.sfxPreset || '') &&
          Boolean(value.sfxPreset || value.sfxAudioUrl)
        );
        const camera = value.camera;

        const update = (changes: Partial<ScenePresentationCueSettings>) =>
          onChange(cue.key, { ...value, ...changes });

        const updateCamera = (changes: { focalPoint?: Partial<CameraTransform['focalPoint']>; zoom?: number }) => {
          const previous = camera || { focalPoint: { x: 50, y: 50 }, zoom: 1 };
          const focalPoint = { ...previous.focalPoint, ...changes.focalPoint };
          update({
            camera: {
              focalPoint: {
                x: Math.max(0, Math.min(100, Number.isFinite(focalPoint.x) ? focalPoint.x : 50)),
                y: Math.max(0, Math.min(100, Number.isFinite(focalPoint.y) ? focalPoint.y : 50)),
              },
              zoom: Math.max(1, Math.min(2.5, Number.isFinite(changes.zoom) ? changes.zoom! : previous.zoom)),
            },
          });
        };

        return (
          <article key={cue.key} style={{ padding: '12px', borderRadius: '10px', background: 'rgba(15,23,42,0.78)', border: '1px solid rgba(148,163,184,0.22)', display: 'grid', gap: '9px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ color: '#fbbf24', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Momento {index + 1}</span>
                <button type="button" className="btn-secondary-sm" aria-label={`Subir momento ${index + 1}`} title="Mostrar antes" disabled={index === 0} onClick={() => onMoveCue(index, 'up')} style={{ padding: '3px 5px', minWidth: 0 }}><ChevronUp size={13} /></button>
                <button type="button" className="btn-secondary-sm" aria-label={`Bajar momento ${index + 1}`} title="Mostrar después" disabled={index === cues.length - 1} onClick={() => onMoveCue(index, 'down')} style={{ padding: '3px 5px', minWidth: 0 }}><ChevronDown size={13} /></button>
                <button type="button" className="btn-secondary-sm" aria-label={`Mostrar elementos del momento ${index + 1} al entrar`} title="Mostrar al entrar" onClick={() => onShowCueAtEntry(index)} style={{ padding: '3px 5px', minWidth: 0 }}><Eye size={13} /></button>
              </div>
              <span style={{ color: '#94a3b8', fontSize: '0.7rem' }}>{cue.propIds.length} imágenes · {cue.characterIds.length} personajes</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {cue.elements.map((element) => (
                <span key={`${element.type}:${element.id}`} style={{ borderRadius: '999px', padding: '3px 7px', background: 'rgba(148,163,184,0.1)', color: '#cbd5e1', fontSize: '0.67rem' }}>
                  {element.type === 'prop' ? 'Imagen' : 'Personaje'} · {elementNames[`${element.type}:${element.id}`] || 'Elemento'}
                </span>
              ))}
            </div>
            <label style={{ display: 'grid', gap: '4px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
              Nombre del momento
              <input className="master-input" value={value.label ?? cue.label} maxLength={60} onChange={(event) => update({ label: event.target.value })} />
            </label>
            <label style={{ display: 'grid', gap: '4px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
              Al revelar, cambiar iluminación
              <select className="master-input" value={value.lighting || ''} onChange={(event) => update({ lighting: (event.target.value || undefined) as LightingFilter | undefined })}>
                <option value="">Mantener la actual</option>
                {SCENE_LIGHTING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label style={{ display: 'grid', gap: '4px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><Volume2 size={12} /> Efecto de sonido</span>
              <select
                className="master-input"
                value={currentSound?.id || ''}
                onChange={(event) => {
                  const track = soundTracks.find((candidate) => candidate.id === event.target.value);
                  update({ sfxName: track?.name, sfxPreset: track?.synthPreset || (track?.audioUrl ? 'custom' : undefined), sfxAudioUrl: track?.audioUrl });
                }}
              >
                <option value="">Sin sonido</option>
                {soundTracks.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
              </select>
            </label>
            <div style={{ display: 'grid', gap: '7px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', margin: 0, color: '#cbd5e1', fontSize: '0.72rem' }}>
                <input type="checkbox" checked={Boolean(camera)} onChange={(event) => update({ camera: event.target.checked ? camera || { focalPoint: { x: 50, y: 50 }, zoom: 1.25 } : undefined })} />
                <Camera size={12} /> Ajustar cámara al revelar
              </label>
              {camera && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '7px' }}>
                  <label style={{ display: 'grid', gap: '3px', margin: 0, color: '#94a3b8', fontSize: '0.68rem' }}>Centro X
                    <input className="master-input" type="number" min="0" max="100" value={camera.focalPoint.x} onChange={(event) => updateCamera({ focalPoint: { x: Number(event.target.value) } })} />
                  </label>
                  <label style={{ display: 'grid', gap: '3px', margin: 0, color: '#94a3b8', fontSize: '0.68rem' }}>Centro Y
                    <input className="master-input" type="number" min="0" max="100" value={camera.focalPoint.y} onChange={(event) => updateCamera({ focalPoint: { y: Number(event.target.value) } })} />
                  </label>
                  <label style={{ display: 'grid', gap: '3px', margin: 0, color: '#94a3b8', fontSize: '0.68rem' }}>Zoom
                    <input className="master-input" type="number" min="1" max="2.5" step="0.1" value={camera.zoom} onChange={(event) => updateCamera({ zoom: Number(event.target.value) })} />
                  </label>
                </div>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
};
