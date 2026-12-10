import React, { useState } from 'react';
import { Tv, Swords, Sparkles, MoreHorizontal, BookOpen, FolderOpen, Gamepad2, ImagePlus } from 'lucide-react';
import { AndroidSheet } from '../../ui/AndroidSheet';
import { ActionTile } from '../../ui/ActionTile';
import { triggerHaptic } from '../../../utils/haptics';

export interface MasterBottomNavProps {
  activeTab: string;
  sessionViewMode: 'session' | 'classic';
  isSimpleMode?: boolean;
  onSelectTab: (tab: any) => void;
  onOpenTools: () => void;
  onOpenScene: () => void;
}

export const MasterBottomNav: React.FC<MasterBottomNavProps> = ({
  activeTab,
  sessionViewMode,
  isSimpleMode = false,
  onSelectTab,
  onOpenTools,
  onOpenScene,
}) => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const isSecondaryTabActive = activeTab === 'notes' || activeTab === 'library';

  const selectTab = (tab: string) => {
    triggerHaptic('light');
    setIsMoreOpen(false);
    onSelectTab(tab);
  };

  return (
    <>
      <AndroidSheet
        open={isMoreOpen}
        title="Más herramientas"
        eyebrow="Navegación"
        maxWidth={520}
        onOpenChange={setIsMoreOpen}
      >
        <div className="mobile-more-actions">
          <ActionTile
            compact
            icon={<Gamepad2 size={21} />}
            label="Herramientas de mesa"
            hint="Publicación y sistema"
            onClick={() => { setIsMoreOpen(false); onOpenTools(); }}
          />
          <ActionTile
            compact
            icon={<BookOpen size={21} />}
            label="Notas y dados"
            hint="Registro del DM"
            onClick={() => selectTab('notes')}
          />
          <ActionTile
            compact
            icon={<FolderOpen size={21} />}
            label="Campaña"
            hint="Biblioteca y recursos"
            onClick={() => selectTab('library')}
          />
        </div>
      </AndroidSheet>

      <nav
        className={`mobile-bottom-nav ${isSimpleMode ? 'is-simple' : ''}`}
        aria-label="Navegación Móvil del Master"
      >
      <button
        type="button"
        className={`mobile-nav-item ${activeTab === 'live' ? 'active' : ''}`}
        onClick={() => selectTab('live')}
      >
        <Tv size={20} />
        <span>{isSimpleMode ? 'Mapas' : (sessionViewMode === 'session' ? 'Sesión' : 'En Vivo')}</span>
      </button>

      <button
        type="button"
        className="mobile-nav-item scene-entry"
        onClick={() => { triggerHaptic('light'); setIsMoreOpen(false); onOpenScene(); }}
      >
        <ImagePlus size={20} />
        <span>Escena</span>
      </button>

      {isSimpleMode ? (
        <button
          type="button"
          className={`mobile-nav-item ${activeTab === 'library' ? 'active' : ''}`}
          onClick={() => selectTab('library')}
        >
          <FolderOpen size={20} />
          <span>Campañas</span>
        </button>
      ) : (
        <>
          <button
            type="button"
            className={`mobile-nav-item ${activeTab === 'combat' ? 'active' : ''}`}
            onClick={() => selectTab('combat')}
          >
            <Swords size={20} />
            <span>Combate</span>
          </button>

          <button
            type="button"
            className={`mobile-nav-item ${activeTab === 'moments' ? 'active' : ''}`}
            onClick={() => selectTab('moments')}
          >
            <Sparkles size={20} />
            <span>Momentos</span>
          </button>

          <button
            type="button"
            className={`mobile-nav-item ${isSecondaryTabActive ? 'active' : ''}`}
            onClick={() => { triggerHaptic('light'); setIsMoreOpen(true); }}
            aria-expanded={isMoreOpen}
          >
            <MoreHorizontal size={20} />
            <span>Más</span>
          </button>
        </>
      )}
      </nav>
    </>
  );
};
