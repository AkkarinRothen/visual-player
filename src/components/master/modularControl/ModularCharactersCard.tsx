import React, { useState } from 'react';
import { Users, Eye, EyeOff, UserPlus, ChevronRight, Plus, Star, Lock, Ghost, Search } from 'lucide-react';
import type { Character, CharacterOnScreen } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';

export interface ModularCharactersCardProps {
  characters: CharacterOnScreen[];
  campaignCharacters?: Character[];
  selectedCharId: string | null;
  spotlightCharId?: string | null;
  onSelectCharacter: (id: string) => void;
  onToggleCharacterVisibility: (id: string, currentlyHidden: boolean) => void;
  onToggleSpotlightCharacter?: (id: string) => void;
  onToggleAllCharactersVisibility?: (hideAll: boolean) => void;
  onRevealNextSceneCue?: () => void;
  onQuickSummonCharacter?: (char: Character) => void;
  onOpenCharacterLibrary?: () => void;
  onCreateCharacter?: () => void;
}

export const ModularCharactersCard: React.FC<ModularCharactersCardProps> = ({
  characters,
  campaignCharacters = [],
  selectedCharId,
  spotlightCharId = null,
  onSelectCharacter,
  onToggleCharacterVisibility,
  onToggleSpotlightCharacter,
  onToggleAllCharactersVisibility,
  onRevealNextSceneCue,
  onQuickSummonCharacter,
  onOpenCharacterLibrary,
  onCreateCharacter,
}) => {
  const [summonQuery, setSummonQuery] = useState('');
  const anyVisible = characters.some((c) => !c.isHidden);
  const nextHiddenCharacter = characters.find((character) => character.isHidden === true && character.presence !== 'in_reserve');
  const summonableCampaignChars = campaignCharacters.filter(
    (cc) =>
      !characters.some(
        (onScreen) =>
          (onScreen.characterId && onScreen.characterId === cc.id) ||
          onScreen.name.trim().toLowerCase() === cc.name.trim().toLowerCase()
      )
  );
  const filteredSummonChars = summonQuery.trim()
    ? summonableCampaignChars.filter((cc) =>
        cc.name.toLowerCase().includes(summonQuery.trim().toLowerCase()) ||
        (cc.roleOrTitle || '').toLowerCase().includes(summonQuery.trim().toLowerCase())
      )
    : summonableCampaignChars;
  const getCharacterSubtitle = (char: CharacterOnScreen): string => {
    const meta = campaignCharacters.find((c) => c.id === char.characterId || c.name === char.name);
    if (meta?.roleOrTitle) return meta.roleOrTitle;
    return char.isHidden ? 'Oculto' : 'En mesa';
  };

  return (
    <section className="modular-card" aria-label="Personajes en mesa">
      <div className="modular-card-header">
        <div className="modular-card-title-group">
          <Users size={18} className="modular-card-icon" />
          <span>Personajes en mesa</span>
          <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 500 }}>
            ({characters.length})
          </span>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {nextHiddenCharacter && onRevealNextSceneCue && (
            <button type="button" className="stage-fx-pill" data-testid="modular-reveal-next-character-btn" onClick={onRevealNextSceneCue} aria-label={`Revelar siguiente aparición: ${nextHiddenCharacter.name}`} title="Revela el siguiente elemento o grupo, incluyendo imágenes">
              <Eye size={13} /><span>Revelar siguiente</span>
            </button>
          )}
          {characters.length > 0 && onToggleAllCharactersVisibility && (
            <button
              type="button"
              className="stage-fx-pill"
              data-testid="modular-toggle-all-chars-btn"
              onClick={() => {
                triggerHaptic('medium');
                onToggleAllCharactersVisibility(anyVisible);
              }}
              title={
                anyVisible
                  ? 'Ocultar todos los personajes para mostrar solo el mapa limpio'
                  : 'Volver a mostrar todos los personajes en la mesa'
              }
              style={{
                gap: '4px',
                borderRadius: '999px',
                border: !anyVisible
                  ? '1px solid rgba(245, 158, 11, 0.55)'
                  : '1px solid rgba(148, 163, 184, 0.25)',
                background: !anyVisible
                  ? 'rgba(245, 158, 11, 0.16)'
                  : 'rgba(15, 23, 42, 0.55)',
                color: !anyVisible ? '#fde68a' : '#cbd5e1',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {anyVisible ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{anyVisible ? 'Solo mapa' : 'Mostrar PJ'}</span>
            </button>
          )}
          {onOpenCharacterLibrary && (
            <button
              type="button"
              className="modular-card-arrow"
              onClick={onOpenCharacterLibrary}
              aria-label="Abrir biblioteca de personajes"
              title="Invocar o gestionar personajes"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="modular-chars-carousel">
        {characters.length === 0 ? (
          <div
            style={{
              padding: '12px',
              fontSize: '0.82rem',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>No hay personajes en escena.</span>
            {onOpenCharacterLibrary && (
              <button
                type="button"
                className="modular-btn-action"
                style={{ height: '30px', padding: '0 10px' }}
                onClick={onOpenCharacterLibrary}
              >
                <UserPlus size={13} />
                <span>Invocar</span>
              </button>
            )}
          </div>
        ) : (
          characters.map((char) => {
            const isSelected = char.id === selectedCharId;
            const isVisible = !char.isHidden;
            const subtitle = getCharacterSubtitle(char);

            return (
              <div
                key={char.id}
                data-testid={`modular-char-chip-${char.id}`}
                className={`modular-char-chip ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectCharacter(char.id)}
                title={`Tocar para editar a ${char.name}`}
              >
                <img
                  src={char.avatarUrl}
                  alt=""
                  className="modular-char-avatar"
                />
                <div className="modular-char-info">
                  <span className="modular-char-name" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span>{char.name}</span>
                    {char.isLocked && (
                      <Lock size={11} aria-label="Posición fija" style={{ color: '#fbbf24', flexShrink: 0 }} />
                    )}
                    {char.revelation?.isAppearanceRevealed === false && (
                      <Ghost size={11} aria-label="Silueta misteriosa" style={{ color: '#c4b5fd', flexShrink: 0 }} />
                    )}
                  </span>
                  <span className="modular-char-role" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span>{subtitle}</span>
                    {char.statusBadge && (
                      <span
                        data-testid={`modular-char-status-${char.id}`}
                        style={{
                          padding: '0 5px',
                          borderRadius: '999px',
                          fontSize: '0.62rem',
                          fontWeight: 800,
                          background: 'rgba(251, 191, 36, 0.18)',
                          border: '1px solid rgba(251, 191, 36, 0.45)',
                          color: '#fde68a',
                        }}
                      >
                        {char.statusBadge}
                      </span>
                    )}
                  </span>
                </div>
                {onToggleSpotlightCharacter && (
                  <button
                    type="button"
                    data-testid={`modular-char-spotlight-${char.id}`}
                    className={`modular-char-eye-btn ${spotlightCharId === char.id ? 'visible' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('medium');
                      onToggleSpotlightCharacter(char.id);
                    }}
                    title={
                      spotlightCharId === char.id
                        ? 'Quitar destacado (Spotlight)'
                        : 'Destacar este personaje en la mesa (Spotlight)'
                    }
                    aria-label={
                      spotlightCharId === char.id
                        ? `Quitar destacado a ${char.name}`
                        : `Destacar a ${char.name}`
                    }
                    style={{
                      color: spotlightCharId === char.id ? '#fbbf24' : undefined,
                      borderColor: spotlightCharId === char.id ? 'rgba(251, 191, 36, 0.55)' : undefined,
                    }}
                  >
                    <Star size={14} />
                  </button>
                )}
                <button
                  type="button"
                  className={`modular-char-eye-btn ${isVisible ? 'visible' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCharacterVisibility(char.id, !!char.isHidden);
                  }}
                  title={isVisible ? 'Ocultar de la mesa' : 'Mostrar en la mesa'}
                  aria-label={isVisible ? `Ocultar ${char.name}` : `Mostrar ${char.name}`}
                >
                  {isVisible ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </div>
            );
          })
        )}

        {onCreateCharacter && (
          <button
            type="button"
            className="modular-char-chip"
            data-testid="modular-create-char-btn"
            style={{
              justifyContent: 'center',
              minWidth: '108px',
              maxWidth: '124px',
              borderStyle: 'dashed',
              background: 'rgba(56, 189, 248, 0.08)',
              borderColor: 'rgba(56, 189, 248, 0.4)',
            }}
            onClick={onCreateCharacter}
            title="Crear un nuevo personaje o NPC"
          >
            <Plus size={16} style={{ color: '#38bdf8' }} />
            <span style={{ fontSize: '0.78rem', color: '#38bdf8', fontWeight: 600 }}>
              + Nuevo NPC
            </span>
          </button>
        )}

        {characters.length > 0 && onOpenCharacterLibrary && (
          <button
            type="button"
            className="modular-char-chip"
            style={{
              justifyContent: 'center',
              minWidth: '100px',
              maxWidth: '120px',
              borderStyle: 'dashed',
              background: 'rgba(255, 255, 255, 0.03)',
            }}
            onClick={onOpenCharacterLibrary}
            title="Invocar más personajes"
          >
            <UserPlus size={16} style={{ color: '#fbbf24' }} />
            <span style={{ fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600 }}>
              Invocar
            </span>
          </button>
        )}
      </div>

      {/* 1-Tap Quick Summon strip for campaign characters not currently on screen */}
      {onQuickSummonCharacter && summonableCampaignChars.length > 0 && (
        <div
          data-testid="modular-quick-summon-strip"
          style={{
            marginTop: '8px',
            paddingTop: '8px',
            borderTop: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Sumar al mapa en 1 toque
            </span>
            {summonableCampaignChars.length > 5 && (
              <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                <Search size={11} style={{ position: 'absolute', left: '7px', color: '#64748b', pointerEvents: 'none' }} />
                <input
                  type="text"
                  data-testid="modular-quick-summon-search"
                  value={summonQuery}
                  onChange={(e) => setSummonQuery(e.target.value)}
                  placeholder="Filtrar NPC…"
                  aria-label="Filtrar personajes para sumar al mapa"
                  style={{
                    width: '115px',
                    padding: '2px 7px 2px 22px',
                    borderRadius: '999px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    background: 'rgba(15, 23, 42, 0.7)',
                    color: '#f8fafc',
                    fontSize: '0.7rem',
                    outline: 'none',
                  }}
                />
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
            {(summonQuery.trim() ? filteredSummonChars : filteredSummonChars.slice(0, 12)).map((cc) => (
              <button
                key={cc.id}
                type="button"
                className="stage-fx-pill"
                data-testid={`quick-summon-char-${cc.id}`}
                onClick={() => {
                  triggerHaptic('medium');
                  onQuickSummonCharacter(cc);
                }}
                title={`Sumar a ${cc.name} al mapa`}
                style={{
                  gap: '6px',
                  borderRadius: '999px',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  background: 'rgba(245, 158, 11, 0.08)',
                  color: '#fef3c7',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {cc.defaultAvatarUrl && (
                  <img
                    src={cc.defaultAvatarUrl}
                    alt=""
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                    }}
                  />
                )}
                <span>{cc.name}</span>
                <Plus size={12} style={{ color: '#fbbf24' }} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
