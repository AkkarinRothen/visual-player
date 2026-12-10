import React, { useMemo, useState } from 'react';
import { X, ChevronRight, Search, Plus, Check } from 'lucide-react';
import type { Character } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';

interface SummonCharacterModalProps {
  isOpen: boolean;
  characters: Character[];
  onSummon: (char: Character) => void;
  onClose: () => void;
}

export const SummonCharacterModal: React.FC<SummonCharacterModalProps> = ({
  isOpen,
  characters,
  onSummon,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [recentlySummonedIds, setRecentlySummonedIds] = useState<string[]>([]);
  const filteredCharacters = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return characters;
    return characters.filter((character) =>
      `${character.name} ${character.roleOrTitle || ''}`.toLocaleLowerCase().includes(normalizedQuery)
    );
  }, [characters, query]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Invocar Personaje a la Escena</h2>
          <button type="button" className="modal-close stage-hud-btn" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        <label className="relative block mb-3">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nombre o rol…"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-slate-100 outline-none focus:border-amber-400"
          />
        </label>
        <div className="summon-roster">
          {filteredCharacters.map((ch) => {
            const justAdded = recentlySummonedIds.includes(ch.id);
            return (
              <div
                key={ch.id}
                className="roster-card"
                onClick={() => {
                  triggerHaptic('medium');
                  onSummon(ch);
                  onClose();
                }}
              >
                <img src={ch.defaultAvatarUrl} alt={ch.name} className="roster-avatar" />
                <div className="roster-meta">
                  <strong>{ch.name}</strong>
                  <span>{ch.roleOrTitle}</span>
                </div>
                <button
                  type="button"
                  className="stage-fx-pill"
                  data-testid={`summon-keep-open-${ch.id}`}
                  aria-label={`Sumar a ${ch.name} sin cerrar`}
                  title="Sumar al mapa y seguir eligiendo otros personajes"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('confirm');
                    onSummon(ch);
                    setRecentlySummonedIds((prev) => (prev.includes(ch.id) ? prev : [...prev, ch.id]));
                  }}
                  style={{
                    gap: '4px',
                    borderRadius: '999px',
                    border: justAdded
                      ? '1px solid rgba(52, 211, 153, 0.55)'
                      : '1px solid rgba(251, 191, 36, 0.4)',
                    background: justAdded ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.12)',
                    color: justAdded ? '#6ee7b7' : '#fde68a',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    marginRight: '4px',
                    flexShrink: 0,
                  }}
                >
                  {justAdded ? <Check size={13} /> : <Plus size={13} />}
                  <span>{justAdded ? 'Sumado' : 'Sumar'}</span>
                </button>
                <ChevronRight size={18} className="text-amber-400" />
              </div>
            );
          })}
          {filteredCharacters.length === 0 && (
            <div className="p-5 text-center text-sm text-slate-400">
              No hay personajes que coincidan con la búsqueda.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
