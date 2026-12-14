import React, { useMemo, useState } from 'react';
import { Plus, Edit, Trash2, Search, X, Users, ChevronDown } from 'lucide-react';
import type { Character, Scene } from '../../../types';
import { getScenesUsingCharacter } from './sceneCharacterUsage';

type CharacterSceneFilter = 'all' | 'assigned' | 'unassigned';

export interface WorkshopCharactersTabProps {
  characters: Character[];
  scenes: Scene[];
  onAddCharacter: () => void;
  onEditCharacter: (character: Character) => void;
  onDeleteCharacter: (charId: string, charName: string) => void;
  onOpenScene: (scene: Scene) => void;
}

export const WorkshopCharactersTab: React.FC<WorkshopCharactersTabProps> = ({
  characters,
  scenes,
  onAddCharacter,
  onEditCharacter,
  onDeleteCharacter,
  onOpenScene,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('all');
  const [sceneFilter, setSceneFilter] = useState<CharacterSceneFilter>('all');
  const [expandedSceneCharacterId, setExpandedSceneCharacterId] = useState<string | null>(null);

  const availableRoles = useMemo(
    () => [...new Set(characters.map((character) => character.roleOrTitle.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
    [characters]
  );

  const scenesByCharacterId = useMemo(() => {
    return new Map(characters.map((character) => [
      character.id,
      getScenesUsingCharacter(scenes, character.id),
    ]));
  }, [characters, scenes]);

  const filteredCharacters = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    return characters.filter((character) => {
      const searchableText = [character.name, character.roleOrTitle, character.bio]
        .filter(Boolean)
        .join(' ')
        .concat(` ${(scenesByCharacterId.get(character.id) || []).map((scene) => scene.name).join(' ')}`)
        .toLocaleLowerCase();
      const assignedToScene = (scenesByCharacterId.get(character.id)?.length || 0) > 0;
      return (!query || searchableText.includes(query))
        && (selectedRole === 'all' || character.roleOrTitle.trim() === selectedRole)
        && (sceneFilter === 'all' || (sceneFilter === 'assigned' ? assignedToScene : !assignedToScene));
    });
  }, [characters, scenesByCharacterId, searchQuery, selectedRole, sceneFilter]);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>Personajes & NPCs</h2>
          <span style={{ fontSize: '0.8rem', color: '#94a3af' }}>
            Fichas listas para invocar en cualquier escena
          </span>
        </div>

        <button
          type="button"
          onClick={onAddCharacter}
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
          }}
        >
          <Plus size={16} />
          <span>Nuevo Personaje</span>
        </button>
      </div>

      {characters.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '14px' }} className="workshop-scene-search">
          <div style={{ display: 'flex', flex: '2 1 220px', alignItems: 'center', gap: '7px', padding: '0 10px', minHeight: '38px', border: '1px solid rgba(148,163,184,0.25)', borderRadius: '8px', background: 'rgba(15,23,42,0.65)' }}>
            <Search size={15} color="#94a3b8" />
            <input
              type="search"
              aria-label="Buscar personajes por nombre, rol, escena o descripción"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Nombre, rol, escena o descripción…"
              style={{ minWidth: 0, flex: 1, border: 0, outline: 0, background: 'transparent', color: '#e2e8f0', fontSize: '0.8rem' }}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} aria-label="Limpiar búsqueda" style={{ border: 0, background: 'transparent', color: '#94a3b8', cursor: 'pointer', display: 'grid', placeItems: 'center' }}>
                <X size={14} />
              </button>
            )}
          </div>
          {availableRoles.length > 1 && (
            <select
              aria-label="Filtrar personajes por rol"
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value)}
              style={{ flex: '1 1 150px', minWidth: 0, minHeight: '38px', border: '1px solid rgba(148,163,184,0.25)', borderRadius: '8px', padding: '0 9px', background: 'rgba(15,23,42,0.65)', color: '#e2e8f0', fontSize: '0.78rem' }}
            >
              <option value="all">Todos los roles</option>
              {availableRoles.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
          )}
          <select
            aria-label="Filtrar personajes por uso en escenas"
            value={sceneFilter}
            onChange={(event) => setSceneFilter(event.target.value as CharacterSceneFilter)}
            style={{ flex: '1 1 150px', minWidth: 0, minHeight: '38px', border: '1px solid rgba(148,163,184,0.25)', borderRadius: '8px', padding: '0 9px', background: 'rgba(15,23,42,0.65)', color: '#e2e8f0', fontSize: '0.78rem' }}
          >
            <option value="all">Todas las fichas</option>
            <option value="assigned">En escenas</option>
            <option value="unassigned">Sin escena</option>
          </select>
          <span aria-live="polite" style={{ color: '#94a3b8', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
            {filteredCharacters.length} de {characters.length}
          </span>
        </div>
      )}

      {filteredCharacters.length === 0 ? (
        <div style={{ border: '1px dashed rgba(148,163,184,0.3)', borderRadius: '12px', padding: '28px 18px', textAlign: 'center', color: '#94a3b8' }}>
          <Users size={28} style={{ margin: '0 auto 8px', opacity: 0.7 }} />
          <h3 style={{ color: '#e2e8f0', margin: '0 0 5px', fontSize: '0.95rem' }}>
            {characters.length === 0 ? 'Todavía no hay personajes' : 'No encontramos personajes'}
          </h3>
          <p style={{ fontSize: '0.8rem', margin: '0 0 12px' }}>
            {characters.length === 0 ? 'Creá una ficha para tenerla lista en tus escenas.' : 'Probá otro nombre o cambiá los filtros.'}
          </p>
          {characters.length === 0 ? (
            <button type="button" onClick={onAddCharacter} className="btn-primary-sm">Nuevo Personaje</button>
          ) : (
            <button type="button" onClick={() => { setSearchQuery(''); setSelectedRole('all'); setSceneFilter('all'); }} className="btn-secondary-sm">Mostrar todos</button>
          )}
        </div>
      ) : <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: '12px',
        }}
      >
        {filteredCharacters.map((ch) => {
          const characterScenes = scenesByCharacterId.get(ch.id) || [];
          const isSceneListOpen = expandedSceneCharacterId === ch.id;
          const sceneListId = `character-scenes-${ch.id}`;
          return (
          <div
            key={ch.id}
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '10px',
              padding: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <img
              src={ch.defaultAvatarUrl}
              alt={ch.name}
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid rgba(245, 158, 11, 0.4)',
              }}
            />

            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: '0.95rem', color: '#fff', lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                {ch.name}
              </strong>
              <span style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8' }}>{ch.roleOrTitle}</span>
              {characterScenes.length > 0 ? (
                <>
                  <button
                    type="button"
                    className="workshop-character-scenes"
                    aria-expanded={isSceneListOpen}
                    aria-controls={sceneListId}
                    aria-label={`Ver ${characterScenes.length} escenas de ${ch.name}`}
                    onClick={() => setExpandedSceneCharacterId((current) => current === ch.id ? null : ch.id)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', marginTop: '3px', padding: 0, border: 0, background: 'transparent', color: '#86efac', fontSize: '0.68rem', cursor: 'pointer' }}
                  >
                    <span>En {characterScenes.length} {characterScenes.length === 1 ? 'escena' : 'escenas'}</span>
                    <ChevronDown size={12} style={{ transform: isSceneListOpen ? 'rotate(180deg)' : undefined, transition: 'transform 0.15s' }} />
                  </button>
                  {isSceneListOpen && (
                    <div id={sceneListId} className="workshop-character-scene-list" aria-label={`Escenas de ${ch.name}`} style={{ display: 'grid', gap: '4px', marginTop: '6px' }}>
                      {characterScenes.map((scene) => (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => {
                            setExpandedSceneCharacterId(null);
                            onOpenScene(scene);
                          }}
                          style={{ padding: '5px 7px', border: '1px solid rgba(148,163,184,0.16)', borderRadius: '6px', background: 'rgba(15,23,42,0.7)', color: '#cbd5e1', fontSize: '0.7rem', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}
                          title={`Abrir ${scene.name} en el Estudio de Escena`}
                        >
                          {scene.name}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <span style={{ display: 'block', marginTop: '3px', color: '#fcd34d', fontSize: '0.68rem' }}>Sin escena asignada</span>
              )}
            </div>

            <div className="workshop-character-actions" style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                onClick={() => onEditCharacter(ch)}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: 'none',
                  color: '#cbd5e1',
                  borderRadius: '6px',
                  padding: '6px',
                  cursor: 'pointer',
                }}
                title="Editar"
              >
                <Edit size={14} />
              </button>
              <button
                type="button"
                onClick={() => onDeleteCharacter(ch.id, ch.name)}
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: 'none',
                  color: '#f87171',
                  borderRadius: '6px',
                  padding: '6px',
                  cursor: 'pointer',
                }}
                title="Eliminar"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          );
        })}
      </div>}
    </div>
  );
};
