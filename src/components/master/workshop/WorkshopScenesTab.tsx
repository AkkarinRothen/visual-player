import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  FolderArchive,
  Image as ImageIcon,
  Users,
  Edit,
  Send,
  Trash2,
  GripVertical,
  Copy,
  Eye,
  SlidersHorizontal,
  Search,
  X,
  MoreHorizontal,
  BookOpen,
  Undo2,
} from 'lucide-react';
import { DragDropProvider } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { move } from '@dnd-kit/helpers';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import type { Character, PropAsset, Scene } from '../../../types';
import { getSceneCharacterIds } from './sceneCharacterUsage';

type SceneFilter = 'all' | 'variants' | 'images' | 'characters' | 'reveals' | 'needs_review' | 'low_resolution';
type SceneSort = 'manual' | 'name' | 'review';

export interface WorkshopScenesTabProps {
  scenes: Scene[];
  campaignCharacters?: Character[];
  campaignPropAssets?: PropAsset[];
  lowResolutionImageIssues?: Record<string, { count: number; references: string[] }>;
  isCheckingSceneImageQuality?: boolean;
  onComposeScene: (scene: Scene | null) => void;
  onPrepareScene: (scene: Scene | null) => void;
  onPreviewScene: (scene: Scene) => void;
  onSaveAsTemplate: (scene: Scene) => void;
  onDuplicateScene: (scene: Scene) => void;
  onTransferScene: (scene: Scene) => void;
  onDeleteScene: (sceneId: string, sceneName: string) => void;
  onRestorePreparedScene?: (scene: Scene) => void;
  onOpenBackupModal: () => void;
  onReorderScenes: (scenes: Scene[]) => void;
}

const iconButtonStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(148,163,184,0.2)',
  borderRadius: '6px',
  color: '#cbd5e1',
  padding: '8px',
  cursor: 'pointer',
  display: 'grid',
  placeItems: 'center',
};

const menuActionStyle: React.CSSProperties = {
  width: '100%',
  border: 0,
  borderRadius: '6px',
  padding: '8px 9px',
  background: 'transparent',
  color: '#e2e8f0',
  fontSize: '0.76rem',
  textAlign: 'left',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  cursor: 'pointer',
};

const sceneMetaStyle: React.CSSProperties = {
  borderRadius: '999px',
  background: 'rgba(148,163,184,0.1)',
  color: '#cbd5e1',
  padding: '2px 6px',
  fontSize: '0.64rem',
  whiteSpace: 'nowrap',
};

const sceneSelectStyle: React.CSSProperties = {
  flex: '1 1 145px',
  minWidth: 0,
  minHeight: '38px',
  border: '1px solid rgba(148,163,184,0.25)',
  borderRadius: '8px',
  padding: '0 9px',
  background: 'rgba(15,23,42,0.65)',
  color: '#e2e8f0',
  fontSize: '0.78rem',
};

const getSceneImageCount = (scene: Scene) => (scene.props?.length || 0)
  + (scene.variants || []).reduce((total, variant) => total + (variant.props?.length || 0), 0);

const getSceneCharacterCount = (scene: Scene) => getSceneCharacterIds(scene).size;

const matchesSceneSearch = (
  scene: Scene,
  searchQuery: string,
  campaignCharacters: Character[],
  campaignPropAssets: PropAsset[]
) => {
  const query = searchQuery.trim().toLocaleLowerCase();
  if (!query) return true;
  const suggestedNames = (scene.activeCharacters === undefined ? scene.suggestedNpcIds || [] : [])
    .map((id) => campaignCharacters.find((character) => character.id === id)?.name || '')
    .filter(Boolean);
  const getCharacterTerms = (character: NonNullable<Scene['activeCharacters']>[number]) => {
    const source = character.characterId
      ? campaignCharacters.find((candidate) => candidate.id === character.characterId)
      : undefined;
    const visualStateName = source?.visualStates?.find((state) => state.id === character.visualStateId)?.name;
    return [character.name, character.activeExpression, visualStateName];
  };
  const getPropTerms = (prop: NonNullable<Scene['props']>[number]) => {
    const source = campaignPropAssets.find((candidate) => candidate.id === prop.assetId);
    const visualStateName = source?.visualStates?.find((state) => state.id === prop.visualStateId)?.name;
    return [prop.name, source?.name, visualStateName];
  };
  const searchableText = [
    scene.name,
    scene.subtitle,
    scene.locationBanner,
    ...(scene.variants || []).map((variant) => variant.name),
    ...(scene.props || []).flatMap(getPropTerms),
    ...(scene.activeCharacters || []).flatMap(getCharacterTerms),
    ...(scene.variants || []).flatMap((variant) => [
      ...(variant.props || []).flatMap(getPropTerms),
      ...(variant.activeCharacters || []).flatMap(getCharacterTerms),
    ]),
    ...suggestedNames,
  ].join(' ').toLocaleLowerCase();
  return searchableText.includes(query);
};

const getSceneHiddenElementCount = (scene: Scene) => {
  let hiddenElementCount = 0;
  const addHiddenProps = (props: Scene['props'] = []) => {
    props.forEach((prop) => {
      if (prop.visible === false) hiddenElementCount += 1;
    });
  };
  const addHiddenCharacters = (
    characters: Scene['activeCharacters'],
    settings: Scene['characterRevealSettings'] = {}
  ) => {
    characters?.forEach((character) => {
      if (character.presence !== 'in_reserve'
        && (settings?.[character.id]?.isHidden ?? character.isHidden) === true) {
        hiddenElementCount += 1;
      }
    });
  };

  addHiddenProps(scene.props || []);
  addHiddenCharacters(scene.activeCharacters, scene.characterRevealSettings);
  if (scene.activeCharacters === undefined) {
    (scene.suggestedNpcIds || []).forEach((id) => {
      if (scene.characterRevealSettings?.[id]?.isHidden === true) hiddenElementCount += 1;
    });
  }
  (scene.variants || []).forEach((variant) => {
    addHiddenProps(variant.props ?? scene.props ?? []);
    const variantCharacters = variant.activeCharacters ?? scene.activeCharacters;
    if (variantCharacters !== undefined) {
      addHiddenCharacters(variantCharacters, variant.characterRevealSettings);
    } else {
      (scene.suggestedNpcIds || []).forEach((id) => {
        const isHidden = variant.characterRevealSettings?.[id]?.isHidden
          ?? scene.characterRevealSettings?.[id]?.isHidden;
        if (isHidden === true) hiddenElementCount += 1;
      });
    }
  });
  return hiddenElementCount;
};

const getDuplicateSceneNameCount = (scene: Scene, scenes: Scene[]) => {
  const normalizedName = scene.name?.trim().toLocaleLowerCase();
  if (!normalizedName) return 0;
  return scenes.filter((candidate) => candidate.id !== scene.id
    && candidate.name?.trim().toLocaleLowerCase() === normalizedName).length;
};

const getScenePreparationIssues = (scene: Scene, lowResolutionImageCount = 0, duplicateSceneNameCount = 0) => {
  const issues: string[] = [];
  if (!scene.name?.trim()) issues.push('Falta el nombre de la escena');
  else if (duplicateSceneNameCount > 0) {
    issues.push(`Nombre repetido con ${duplicateSceneNameCount} ${duplicateSceneNameCount === 1 ? 'escena' : 'escenas'}`);
  }
  if (!scene.backgroundUrl?.trim()) issues.push('Falta el fondo de la escena base');
  const variantsWithoutBackground = (scene.variants || []).filter((variant) => !variant.backgroundUrl?.trim());
  if (variantsWithoutBackground.length > 0) {
    issues.push(`${variantsWithoutBackground.length} ${variantsWithoutBackground.length === 1 ? 'variante sin fondo' : 'variantes sin fondo'}`);
  }
  const variantsWithoutName = (scene.variants || []).filter((variant) => !variant.name?.trim());
  if (variantsWithoutName.length > 0) {
    issues.push(`${variantsWithoutName.length} ${variantsWithoutName.length === 1 ? 'variante sin nombre' : 'variantes sin nombre'}`);
  }
  const duplicateVariantNameCount = getDuplicateVariantNameCount(scene);
  if (duplicateVariantNameCount > 0) {
    issues.push(`${duplicateVariantNameCount} ${duplicateVariantNameCount === 1 ? 'variante con nombre repetido' : 'variantes con nombre repetido'}`);
  }
  if (lowResolutionImageCount > 0) {
    issues.push(`${lowResolutionImageCount} ${lowResolutionImageCount === 1 ? 'imagen con resolución baja' : 'imágenes con resolución baja'}`);
  }
  return issues;
};

const getDuplicateVariantNameCount = (scene: Scene) => {
  const nameCounts = new Map<string, number>();
  (scene.variants || []).forEach((variant) => {
    const normalizedName = variant.name?.trim().toLocaleLowerCase();
    if (normalizedName) nameCounts.set(normalizedName, (nameCounts.get(normalizedName) || 0) + 1);
  });
  return (scene.variants || []).filter((variant) => {
    const normalizedName = variant.name?.trim().toLocaleLowerCase();
    return normalizedName ? (nameCounts.get(normalizedName) || 0) > 1 : false;
  }).length;
};

const getScenePreparationIssueCount = (scene: Scene, lowResolutionImageCount = 0, duplicateSceneNameCount = 0) =>
  Number(!scene.name?.trim())
  + Number(Boolean(scene.name?.trim()) && duplicateSceneNameCount > 0)
  + Number(!scene.backgroundUrl?.trim())
  + (scene.variants || []).filter((variant) => !variant.backgroundUrl?.trim()).length
  + (scene.variants || []).filter((variant) => !variant.name?.trim()).length
  + getDuplicateVariantNameCount(scene)
  + lowResolutionImageCount;

interface SortableSceneCardProps {
  scene: Scene;
  duplicateSceneNameCount?: number;
  lowResolutionImageIssue?: { count: number; references: string[] };
  index: number;
  canReorder: boolean;
  onComposeScene: (scene: Scene) => void;
  onPrepareScene: (scene: Scene) => void;
  onPreviewScene: (scene: Scene) => void;
  onSaveAsTemplate: (scene: Scene) => void;
  onDuplicateScene: (scene: Scene) => void;
  onTransferScene: (scene: Scene) => void;
  onDeleteScene: (sceneId: string, sceneName: string) => void;
  onRestorePreparedScene?: (scene: Scene) => void;
}

const SortableSceneCard: React.FC<SortableSceneCardProps> = ({
  scene,
  duplicateSceneNameCount = 0,
  lowResolutionImageIssue,
  index,
  canReorder,
  onComposeScene,
  onPrepareScene,
  onPreviewScene,
  onSaveAsTemplate,
  onDuplicateScene,
  onTransferScene,
  onDeleteScene,
  onRestorePreparedScene,
}) => {
  const { ref, handleRef, isDragging } = useSortable({ id: scene.id, index });
  const [showMoreActions, setShowMoreActions] = useState(false);
  const moreActionsRef = useRef<HTMLDivElement>(null);
  const lowResolutionImageCount = lowResolutionImageIssue?.count || 0;
  const lowResolutionDetails = lowResolutionImageIssue?.references.length
    ? `Resolución baja en: ${lowResolutionImageIssue.references.join(', ')}`
    : '';
  const preparationIssues = getScenePreparationIssues(scene, lowResolutionImageCount, duplicateSceneNameCount);

  useEffect(() => {
    if (!showMoreActions) return;
    const closeWhenClickedOutside = (event: PointerEvent) => {
      if (!moreActionsRef.current?.contains(event.target as Node)) setShowMoreActions(false);
    };
    document.addEventListener('pointerdown', closeWhenClickedOutside);
    return () => document.removeEventListener('pointerdown', closeWhenClickedOutside);
  }, [showMoreActions]);

  const runMenuAction = (action: () => void) => {
    setShowMoreActions(false);
    action();
  };

  return (
    <div
      ref={ref}
      style={{
        position: 'relative',
        background: 'rgba(15, 23, 42, 0.7)',
        border: isDragging ? '1px solid rgba(245, 158, 11, 0.8)' : '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        overflow: 'visible',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: isDragging ? '0 12px 32px rgba(245, 158, 11, 0.2)' : '0 4px 16px rgba(0,0,0,0.4)',
        opacity: isDragging ? 0.72 : 1,
        zIndex: showMoreActions ? 20 : 'auto',
      }}
    >
      <div
        style={{
          position: 'relative',
          aspectRatio: '16/9',
          width: '100%',
          background: '#020408',
          overflow: 'hidden',
          borderRadius: '11px 11px 0 0',
          cursor: 'pointer',
        }}
        onClick={() => onPrepareScene(scene)}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onPrepareScene(scene);
          }
        }}
        aria-label={`Preparar escena ${scene.name}`}
      >
        <img src={scene.backgroundUrl} alt={scene.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '11px 11px 0 0' }} />
        <div style={{ position: 'absolute', top: '8px', left: '8px', background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)', borderRadius: '6px', padding: '3px 8px', fontSize: '0.75rem', color: '#fbbf24', fontWeight: 700 }}>
          {scene.locationBanner || scene.name}
        </div>
        {scene.activeCharacters && scene.activeCharacters.length > 0 && (
          <div style={{ position: 'absolute', bottom: '8px', right: '8px', background: 'rgba(0,0,0,0.75)', borderRadius: '6px', padding: '3px 8px', fontSize: '0.72rem', color: '#fff', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Users size={12} />
            <span>{scene.activeCharacters.length} en escena</span>
          </div>
        )}
      </div>

      <div style={{ padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', borderRadius: '0 0 11px 11px' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <strong style={{ fontSize: '0.95rem', color: '#fff', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {scene.name}
          </strong>
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{scene.subtitle || 'Sin subtítulo'}</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
            <span style={sceneMetaStyle}>{scene.variants?.length || 0} variantes</span>
            <span title="Imágenes de la escena base y sus variantes" style={sceneMetaStyle}>{getSceneImageCount(scene)} imágenes</span>
            <span title="Personajes únicos de la escena base y sus variantes" style={sceneMetaStyle}>{getSceneCharacterCount(scene)} personajes</span>
            {scene.preparedState && (
              <span title="La partida cambió esta escena. «Volver a lo preparado», en Más acciones, la deja como estaba." style={{ ...sceneMetaStyle, color: '#7dd3fc' }}>Cambió en la partida</span>
            )}
            {(() => {
              const total = getSceneHiddenElementCount(scene);
              return total > 0 ? <span title="Elementos ocultos en la escena base o en sus variantes" style={{ ...sceneMetaStyle, color: '#fcd34d' }}>{total} ocultos</span> : null;
            })()}
          </div>
          <button
            type="button"
            onClick={() => onPrepareScene(scene)}
            title={[...preparationIssues, lowResolutionDetails].filter(Boolean).join(' · ') || 'Nombre y fondos listos para revisar'}
            aria-label={preparationIssues.length > 0 ? `Revisar ${scene.name}: ${preparationIssues.join(', ')}${lowResolutionDetails ? `. ${lowResolutionDetails}` : ''}` : `${scene.name}: preparación esencial lista`}
            style={{
              marginTop: '7px',
              padding: '3px 7px',
              borderRadius: '999px',
              border: `1px solid ${preparationIssues.length > 0 ? 'rgba(251,191,36,0.35)' : 'rgba(52,211,153,0.28)'}`,
              background: preparationIssues.length > 0 ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.08)',
              color: preparationIssues.length > 0 ? '#fcd34d' : '#6ee7b7',
              fontSize: '0.65rem',
              cursor: 'pointer',
            }}
          >
            {preparationIssues.length > 0 ? `Revisar · ${preparationIssues.join(' · ')}` : '✓ Nombre y fondos listos'}
          </button>
          {lowResolutionImageIssue?.references.length ? (
            <div
              role="note"
              title={lowResolutionDetails}
              style={{
                marginTop: '5px',
                color: '#fcd34d',
                fontSize: '0.66rem',
                lineHeight: 1.35,
                display: '-webkit-box',
                WebkitBoxOrient: 'vertical',
                WebkitLineClamp: 2,
                overflow: 'hidden',
                overflowWrap: 'anywhere',
              }}
            >
              Revisar imagen: {lowResolutionImageIssue.references.join(', ')}
            </div>
          ) : null}
        </div>

        <div ref={moreActionsRef} style={{ display: 'flex', justifyContent: 'flex-end', gap: '5px', alignItems: 'center', flexShrink: 0, position: 'relative' }}>
          {canReorder && <button
            ref={handleRef}
            type="button"
            aria-label={`Reordenar escena ${scene.name}`}
            title="Arrastrar para reordenar"
            style={{ background: 'transparent', border: '1px solid rgba(148, 163, 184, 0.2)', borderRadius: '6px', color: '#94a3b8', padding: '8px 6px', cursor: 'grab', display: 'grid', placeItems: 'center' }}
          >
            <GripVertical size={16} />
          </button>}
          <button type="button" onClick={() => onPrepareScene(scene)} aria-label={`Preparar ${scene.name}`} title="Preparar condiciones, variantes e imágenes" style={{ background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '6px', color: '#fbbf24', padding: '8px', cursor: 'pointer' }}>
            <Edit size={14} />
          </button>
          <button type="button" onClick={() => onPreviewScene(scene)} aria-label={`Vista previa de ${scene.name}`} title="Vista previa" style={iconButtonStyle}>
            <Eye size={14} />
          </button>
          <button
            type="button"
            aria-controls={`scene-actions-${scene.id}`}
            aria-label={`Más acciones para ${scene.name}`}
            aria-haspopup="menu"
            aria-expanded={showMoreActions}
            title="Más acciones"
            onClick={() => setShowMoreActions((open) => !open)}
            style={iconButtonStyle}
          >
            <MoreHorizontal size={15} />
          </button>
          {showMoreActions && (
            <div id={`scene-actions-${scene.id}`} aria-label={`Acciones de ${scene.name}`} onKeyDown={(event) => { if (event.key === 'Escape') setShowMoreActions(false); }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setShowMoreActions(false); }} style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 30, width: '210px', padding: '5px', border: '1px solid rgba(148,163,184,0.3)', borderRadius: '9px', background: '#0f172a', boxShadow: '0 12px 28px rgba(0,0,0,0.55)', display: 'grid', gap: '3px' }}>
              <button type="button" onClick={() => runMenuAction(() => onComposeScene(scene))} style={menuActionStyle}>
                <SlidersHorizontal size={14} /> Abrir lienzo táctil
              </button>
              <button type="button" onClick={() => runMenuAction(() => onSaveAsTemplate(scene))} style={menuActionStyle}>
                <BookOpen size={14} /> Guardar como plantilla
              </button>
              <button type="button" onClick={() => runMenuAction(() => onDuplicateScene(scene))} style={menuActionStyle}>
                <Copy size={14} /> Duplicar escena
              </button>
              <button type="button" onClick={() => runMenuAction(() => onTransferScene(scene))} style={menuActionStyle}>
                <Send size={14} /> Llevar a sesión preparada
              </button>
              {scene.preparedState && onRestorePreparedScene && (
                <button type="button" onClick={() => runMenuAction(() => onRestorePreparedScene(scene))} style={menuActionStyle}>
                  <Undo2 size={14} /> Volver a lo preparado
                </button>
              )}
              <button type="button" onClick={() => runMenuAction(() => onDeleteScene(scene.id, scene.name))} style={{ ...menuActionStyle, color: '#fca5a5' }}>
                <Trash2 size={14} /> Eliminar escena
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const WorkshopScenesTab: React.FC<WorkshopScenesTabProps> = ({
  scenes,
  campaignCharacters = [],
  campaignPropAssets = [],
  lowResolutionImageIssues = {},
  isCheckingSceneImageQuality = false,
  onComposeScene,
  onPrepareScene,
  onPreviewScene,
  onSaveAsTemplate,
  onDuplicateScene,
  onTransferScene,
  onDeleteScene,
  onRestorePreparedScene,
  onOpenBackupModal,
  onReorderScenes,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sceneFilter, setSceneFilter] = useState<SceneFilter>('all');
  const [sceneSort, setSceneSort] = useState<SceneSort>('manual');
  const searchedScenes = useMemo(() => scenes.filter((scene) =>
    matchesSceneSearch(scene, searchQuery, campaignCharacters, campaignPropAssets)
  ), [campaignCharacters, campaignPropAssets, scenes, searchQuery]);
  const sceneFilterCounts = useMemo(() => searchedScenes.reduce((counts, scene) => {
    const lowResolutionCount = lowResolutionImageIssues[scene.id]?.count || 0;
    if (scene.variants?.length) counts.variants += 1;
    if (getSceneImageCount(scene) > 0) counts.images += 1;
    if (getSceneCharacterCount(scene) > 0) counts.characters += 1;
    if (getSceneHiddenElementCount(scene) > 0) counts.reveals += 1;
    if (getScenePreparationIssues(scene, lowResolutionCount, getDuplicateSceneNameCount(scene, scenes)).length > 0) counts.needs_review += 1;
    if (lowResolutionCount > 0) counts.low_resolution += 1;
    return counts;
  }, {
    variants: 0,
    images: 0,
    characters: 0,
    reveals: 0,
    needs_review: 0,
    low_resolution: 0,
  }), [lowResolutionImageIssues, searchedScenes]);

  const filteredScenes = useMemo(() => {
    const matchingScenes = searchedScenes.filter((scene) => {
      const hasImages = getSceneImageCount(scene) > 0;
      const hasCharacters = getSceneCharacterCount(scene) > 0;
      const hasHiddenElements = getSceneHiddenElementCount(scene) > 0;
      const hasLowResolutionImages = (lowResolutionImageIssues[scene.id]?.count || 0) > 0;
      const hasPreparationIssues = getScenePreparationIssues(
        scene,
        lowResolutionImageIssues[scene.id]?.count || 0,
        getDuplicateSceneNameCount(scene, scenes)
      ).length > 0;

      if (sceneFilter === 'variants') return Boolean(scene.variants?.length);
      if (sceneFilter === 'images') return hasImages;
      if (sceneFilter === 'characters') return hasCharacters;
      if (sceneFilter === 'reveals') return hasHiddenElements;
      if (sceneFilter === 'needs_review') return hasPreparationIssues;
      if (sceneFilter === 'low_resolution') return hasLowResolutionImages;
      return true;
    });

    if (sceneSort === 'name') {
      return [...matchingScenes].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
    }
    if (sceneSort === 'review') {
      const reviewScore = (scene: Scene) => getScenePreparationIssueCount(
        scene,
        lowResolutionImageIssues[scene.id]?.count || 0,
        getDuplicateSceneNameCount(scene, scenes)
      );
      return [...matchingScenes].sort((a, b) =>
        reviewScore(b) - reviewScore(a) || scenes.indexOf(a) - scenes.indexOf(b)
      );
    }
    return matchingScenes;
  }, [lowResolutionImageIssues, scenes, sceneFilter, sceneSort, searchedScenes]);

  const canReorder = sceneSort === 'manual' && sceneFilter === 'all' && !searchQuery.trim();

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>Escenas Preparadas</h2>
          <span style={{ fontSize: '0.8rem', color: '#9ca3af' }}>
            Prepará detalles, revisá la vista previa o abrí el lienzo táctil.
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={onOpenBackupModal}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#cbd5e1',
              borderRadius: '8px',
              padding: '8px 12px',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
            title="Copias de Seguridad (.vpbackup)"
          >
            <FolderArchive size={16} className="text-amber-400" />
            <span>Respaldos</span>
          </button>

          <button
            type="button"
            onClick={() => onPrepareScene(null)}
            style={{
              background: 'linear-gradient(135deg, #d97706, #b45309)',
              border: 'none',
              color: '#fff',
              borderRadius: '8px',
              padding: '10px 16px',
              fontWeight: 600,
              fontSize: '0.88rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(217, 119, 6, 0.3)',
            }}
          >
            <Plus size={16} />
            <span>Nueva Escena</span>
          </button>
        </div>
      </div>

      {scenes.length > 0 && (
        <>
        <div
          role="search"
          aria-label="Buscar escenas preparadas"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
            marginBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', flex: '2 1 220px', alignItems: 'center', gap: '7px', padding: '0 10px', minHeight: '38px', border: '1px solid rgba(148,163,184,0.25)', borderRadius: '8px', background: 'rgba(15,23,42,0.65)' }}>
            <Search size={15} color="#94a3b8" />
            <input
              type="search"
              aria-label="Buscar por escena, variante, imagen o personaje"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Escena, variante, imagen o personaje…"
              style={{ minWidth: 0, flex: 1, border: 0, outline: 0, background: 'transparent', color: '#e2e8f0', fontSize: '0.8rem' }}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} aria-label="Limpiar búsqueda" style={{ border: 0, background: 'transparent', color: '#94a3b8', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                <X size={14} />
              </button>
            )}
          </div>
          <select
            aria-label="Filtrar escenas"
            value={sceneFilter}
            onChange={(event) => setSceneFilter(event.target.value as SceneFilter)}
            style={sceneSelectStyle}
          >
            <option value="all">Todas las escenas ({searchedScenes.length})</option>
            <option value="variants">Con variantes ({sceneFilterCounts.variants})</option>
            <option value="images">Con imágenes ({sceneFilterCounts.images})</option>
            <option value="characters">Con personajes ({sceneFilterCounts.characters})</option>
            <option value="reveals">Con elementos ocultos ({sceneFilterCounts.reveals})</option>
            <option value="needs_review">Con preparación pendiente ({sceneFilterCounts.needs_review})</option>
            <option value="low_resolution">Con imágenes para mejorar ({isCheckingSceneImageQuality ? 'revisando' : sceneFilterCounts.low_resolution})</option>
          </select>
          <select
            aria-label="Ordenar escenas"
            value={sceneSort}
            onChange={(event) => setSceneSort(event.target.value as SceneSort)}
            style={sceneSelectStyle}
          >
            <option value="manual">Orden de campaña</option>
            <option value="name">Nombre A–Z</option>
            <option value="review">Más por revisar</option>
          </select>
          {(searchQuery.trim() || sceneFilter !== 'all' || sceneSort !== 'manual') && (
            <button
              type="button"
              aria-label="Limpiar búsqueda, filtros y orden"
              title="Volver a todas las escenas en orden de campaña"
              onClick={() => {
                setSearchQuery('');
                setSceneFilter('all');
                setSceneSort('manual');
              }}
              style={{ ...iconButtonStyle, minHeight: '38px', padding: '0 9px', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', whiteSpace: 'nowrap' }}
            >
              <X size={13} />
              <span>Limpiar búsqueda y filtros</span>
            </button>
          )}
          <span aria-live="polite" style={{ flex: '0 0 auto', alignSelf: 'center', color: '#94a3b8', fontSize: '0.72rem', whiteSpace: 'nowrap', textAlign: 'right' }}>
            {filteredScenes.length} de {searchedScenes.length}
          </span>
        </div>
        {isCheckingSceneImageQuality && (
          <p role="status" aria-live="polite" style={{ margin: '-5px 0 12px', color: '#94a3b8', fontSize: '0.75rem' }}>
            Revisando la resolución de las imágenes de escena…
          </p>
        )}
        </>
      )}

      {scenes.length === 0 ? (
        <div
          style={{
            border: '2px dashed rgba(255,255,255,0.15)',
            borderRadius: '12px',
            padding: '40px 20px',
            textAlign: 'center',
            color: '#9ca3af',
          }}
        >
          <ImageIcon size={40} className="text-amber-400" style={{ margin: '0 auto 12px', opacity: 0.8 }} />
          <h3 style={{ color: '#f3f4f6', margin: '0 0 6px' }}>No hay escenas en esta campaña</h3>
          <p style={{ fontSize: '0.85rem', marginBottom: '16px' }}>
            Empieza creando tu primer escenario con un fondo y personajes.
          </p>
          <button
            type="button"
            onClick={() => onPrepareScene(null)}
            style={{
              background: '#d97706',
              border: 'none',
              color: '#fff',
              borderRadius: '8px',
              padding: '8px 16px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Crear Primera Escena
          </button>
        </div>
      ) : filteredScenes.length === 0 ? (
        <div style={{ border: '1px dashed rgba(148,163,184,0.3)', borderRadius: '12px', padding: '28px 18px', textAlign: 'center', color: '#94a3b8' }}>
          <Search size={28} style={{ margin: '0 auto 8px', opacity: 0.7 }} />
          <h3 style={{ color: '#e2e8f0', margin: '0 0 5px', fontSize: '0.95rem' }}>No encontramos escenas</h3>
          <p style={{ fontSize: '0.8rem', margin: '0 0 12px' }}>Probá otro nombre o cambiá el filtro.</p>
          <button type="button" className="btn-secondary-sm" onClick={() => { setSearchQuery(''); setSceneFilter('all'); setSceneSort('manual'); }}>
            Mostrar todas
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '16px',
          }}
        >
          <DragDropProvider
            onDragStart={() => {
              void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
            }}
            onDragEnd={(event) => {
              if (event.canceled || !canReorder) return;
              void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
              onReorderScenes(move(scenes, event));
            }}
          >
          {filteredScenes.map((sc, index) => (
            <SortableSceneCard
              key={sc.id}
              scene={sc}
              duplicateSceneNameCount={getDuplicateSceneNameCount(sc, scenes)}
              lowResolutionImageIssue={lowResolutionImageIssues[sc.id]}
              index={index}
              canReorder={canReorder}
              onComposeScene={onComposeScene}
              onPrepareScene={onPrepareScene}
              onPreviewScene={onPreviewScene}
              onSaveAsTemplate={onSaveAsTemplate}
              onDuplicateScene={onDuplicateScene}
              onTransferScene={onTransferScene}
              onDeleteScene={onDeleteScene}
              onRestorePreparedScene={onRestorePreparedScene}
            />
          ))}
          </DragDropProvider>
          {/*
              Miniatura 16:9
              <div
                style={{
                  position: 'relative',
                  aspectRatio: '16/9',
                  width: '100%',
                  background: '#020408',
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
                onClick={() => onComposeScene(sc)}
              >
                <img
                  src={sc.backgroundUrl}
                  alt={sc.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: '8px',
                    left: '8px',
                    background: 'rgba(0,0,0,0.7)',
                    backdropFilter: 'blur(6px)',
                    borderRadius: '6px',
                    padding: '3px 8px',
                    fontSize: '0.75rem',
                    color: '#fbbf24',
                    fontWeight: 700,
                  }}
                >
                  {sc.locationBanner || sc.name}
                </div>

                {sc.activeCharacters && sc.activeCharacters.length > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '8px',
                      right: '8px',
                      background: 'rgba(0,0,0,0.75)',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontSize: '0.72rem',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <Users size={12} />
                    <span>{sc.activeCharacters.length} en escena</span>
                  </div>
                )}
              </div>

              Metadata y Acciones
              <div style={{ padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <strong style={{ fontSize: '0.95rem', color: '#fff', display: 'block' }}>
                    {sc.name}
                  </strong>
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    {sc.subtitle || 'Sin subtítulo'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => onComposeScene(sc)}
                    style={{
                      background: 'rgba(245, 158, 11, 0.15)',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                      borderRadius: '6px',
                      color: '#fbbf24',
                      padding: '8px 12px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    <Edit size={14} />
                    <span>Componer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTransferScene(sc)}
                    style={{
                      background: 'rgba(59, 130, 246, 0.15)',
                      border: '1px solid rgba(59, 130, 246, 0.3)',
                      borderRadius: '6px',
                      color: '#60a5fa',
                      padding: '8px 10px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                    }}
                    title="Llevar a sesión preparada"
                  >
                    <Send size={14} />
                    <span>Llevar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteScene(sc.id, sc.name)}
                    style={{
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.2)',
                      borderRadius: '6px',
                      color: '#f87171',
                      padding: '8px',
                      cursor: 'pointer',
                    }}
                    title="Eliminar escena"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div> */}
        </div>
      )}
    </div>
  );
};
