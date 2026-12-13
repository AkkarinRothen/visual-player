import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FilePenLine, Plus, Search, Settings2, Star, X } from 'lucide-react';
import type { Character, PropAsset, Scene } from '../../types';
import { matchesSceneSearch } from '../../domain/display/sceneSearch';
import { usePinnedScenes } from '../../hooks/usePinnedScenes';
import { backButtonStack } from '../../services/backButtonStack';
import { triggerHaptic } from '../../utils/haptics';
import { SceneThumbnail } from '../ui/SceneThumbnail';
import { VisualDialog } from '../ui/VisualDialog';

export interface ScenePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scenes: Scene[];
  campaignCharacters?: Character[];
  campaignPropAssets?: PropAsset[];
  activeSceneId?: string;
  /** Staging: the choice goes to the draft and the Mesa does not change */
  isStaging?: boolean;
  onLaunchScene: (scene: Scene) => void;
  /** Leaves the scene in the draft without touching the Mesa */
  onPrepareScene?: (scene: Scene) => void;
  onCreateScene?: () => void;
  onManageScenes?: () => void;
}

const FIRST_SCREEN = 12;

const describeScene = (scene: Scene): string => {
  const characterCount = scene.activeCharacters?.length ?? scene.suggestedNpcIds?.length ?? 0;
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return [
    characterCount ? plural(characterCount, 'personaje', 'personajes') : '',
    scene.props?.length ? plural(scene.props.length, 'imagen', 'imágenes') : '',
    scene.variants?.length ? plural(scene.variants.length, 'variante', 'variantes') : '',
  ].filter(Boolean).join(' · ');
};

/** Searchable list of every scene in the campaign, to send one to the Mesa. */
export const ScenePickerDialog: React.FC<ScenePickerDialogProps> = (props) =>
  // While closed it must cost nothing: the control panel renders all the time
  props.open ? <OpenScenePicker {...props} /> : null;

const OpenScenePicker: React.FC<ScenePickerDialogProps> = ({
  open,
  onOpenChange,
  scenes,
  campaignCharacters = [],
  campaignPropAssets = [],
  activeSceneId,
  isStaging = false,
  onLaunchScene,
  onPrepareScene,
  onCreateScene,
  onManageScenes,
}) => {
  const [query, setQuery] = useState('');
  const [onlyPinned, setOnlyPinned] = useState(false);
  const { pinnedSceneIds, togglePinScene } = usePinnedScenes();

  useEffect(() => {
    return backButtonStack.register({
      id: 'scene-picker',
      priority: 'modal',
      handleBack: () => {
        onOpenChange(false);
        return true;
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pinnedCount = scenes.filter((scene) => pinnedSceneIds.includes(scene.id)).length;
  const visibleScenes = useMemo(() => {
    const matching = scenes.filter((scene) =>
      (!onlyPinned || pinnedSceneIds.includes(scene.id))
      && matchesSceneSearch(scene, query, campaignCharacters, campaignPropAssets));
    const isPinned = (scene: Scene) => Number(pinnedSceneIds.includes(scene.id));
    return matching.sort((a, b) => isPinned(b) - isPinned(a));
  }, [scenes, query, onlyPinned, pinnedSceneIds, campaignCharacters, campaignPropAssets]);

  // Opens at once with the first screen of scenes; the rest follows
  const shownScenes = useDeferredValue(visibleScenes, visibleScenes.slice(0, FIRST_SCREEN));

  const launchLabel = isStaging ? 'Al borrador' : 'Lanzar';
  const choose = (action: (scene: Scene) => void, scene: Scene) => {
    triggerHaptic('confirm');
    onOpenChange(false);
    action(scene);
  };

  return (
    <VisualDialog open={open} onOpenChange={onOpenChange} title="Elegir escena" className="scene-picker-dialog">
      <div className="scene-picker-tools">
        <label className="scene-picker-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Escena, personaje, imagen…"
            aria-label="Buscar escena"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Limpiar búsqueda"><X size={16} /></button>
          )}
        </label>
        {pinnedCount > 0 && (
          <button
            type="button"
            className="scene-picker-chip"
            aria-pressed={onlyPinned}
            onClick={() => setOnlyPinned((value) => !value)}
          >
            <Star size={15} fill={onlyPinned ? 'currentColor' : 'none'} /> Favoritas ({pinnedCount})
          </button>
        )}
        <span className="scene-picker-count" aria-live="polite">{visibleScenes.length} de {scenes.length}</span>
      </div>

      {isStaging && (
        <p className="scene-picker-note">Estás en <strong>Preparación</strong>: la escena va al borrador y la Mesa no cambia hasta que publiques.</p>
      )}

      {visibleScenes.length === 0 ? (
        <p className="scene-picker-empty">No hay escenas que coincidan. Probá con otra palabra.</p>
      ) : (
        <ul className="scene-picker-grid">
          {shownScenes.map((scene) => {
            const isActive = scene.id === activeSceneId;
            const isPinned = pinnedSceneIds.includes(scene.id);
            const details = describeScene(scene);
            return (
              <li key={scene.id} className={`scene-picker-item ${isActive ? 'is-active' : ''}`}>
                <div className="scene-picker-thumb">
                  <SceneThumbnail src={scene.backgroundUrl} />
                  {isActive && <span className="scene-picker-badge">{isStaging ? 'EN BORRADOR' : 'EN MESA'}</span>}
                </div>
                <div className="scene-picker-info">
                  <strong title={scene.name}>{scene.name}</strong>
                  {scene.subtitle && <span title={scene.subtitle}>{scene.subtitle}</span>}
                  {details && <small>{details}</small>}
                </div>
                <button
                  type="button"
                  className="scene-picker-pin"
                  aria-pressed={isPinned}
                  aria-label={isPinned ? `Quitar ${scene.name} de favoritas` : `Marcar ${scene.name} como favorita`}
                  onClick={() => togglePinScene(scene.id)}
                >
                  <Star size={17} fill={isPinned ? 'currentColor' : 'none'} />
                </button>
                <div className="scene-picker-actions">
                  <button
                    type="button"
                    className="scene-picker-launch"
                    disabled={isActive}
                    aria-label={`${launchLabel}: ${scene.name}`}
                    onClick={() => choose(onLaunchScene, scene)}
                  >
                    {isActive ? 'Activa' : launchLabel}
                  </button>
                  {onPrepareScene && !isStaging && !isActive && (
                    <button
                      type="button"
                      className="scene-picker-prepare"
                      aria-label={`Preparar en borrador: ${scene.name}`}
                      title="Dejarla en el borrador sin cambiar la Mesa"
                      onClick={() => choose(onPrepareScene, scene)}
                    >
                      <FilePenLine size={17} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(onCreateScene || onManageScenes) && (
        <footer className="scene-picker-footer">
          {onCreateScene && (
            <button type="button" onClick={() => { onOpenChange(false); onCreateScene(); }}><Plus size={16} /> Nueva escena</button>
          )}
          {onManageScenes && (
            <button type="button" onClick={() => { onOpenChange(false); onManageScenes(); }}><Settings2 size={16} /> Editar o eliminar</button>
          )}
        </footer>
      )}
    </VisualDialog>
  );
};
