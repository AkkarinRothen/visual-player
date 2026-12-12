import React, { useState, useEffect, useRef } from 'react';
import { confirmDialog } from '../../ui/confirmDialogStore';
import {
  ArrowLeft,
  Plus,
  Image as ImageIcon,
  Users,
  FolderOpen,
  Compass,
  FolderArchive,
} from 'lucide-react';
import type { Campaign, Scene, Character } from '../../../types';
import {
  getAllCampaigns,
  getActiveCampaignId,
  setActiveCampaignId,
  createCampaign,
  saveCampaignScene,
  updateCampaign,
} from '../../../db/campaignDb';
import { SceneCanvasComposer } from '../composer/SceneCanvasComposer';
import { CharacterEditModal } from '../modals/CharacterEditModal';
import { AssetPickerModal } from '../../common/AssetPickerModal';
import { TransferSceneModal } from './TransferSceneModal';
import { BackupManagerModal } from '../modals/BackupManagerModal';
import { StorageAuditModal } from '../modals/StorageAuditModal';
import { ResourcePacksModal } from '../modals/ResourcePacksModal';
import { SceneEditModal } from '../modals/SceneEditModal';
import { ScenePreviewModal } from '../modals/ScenePreviewModal';
import { WorkshopScenesTab } from './WorkshopScenesTab';
import { WorkshopCharactersTab } from './WorkshopCharactersTab';
import { WorkshopAssetsTab } from './WorkshopAssetsTab';
import { getScenesUsingCharacter } from './sceneCharacterUsage';
import { getLowResolutionSceneImageIssues } from './sceneImageQuality';
import {
  recoverCampaignImageSources,
  recoverSceneCollectionImageSources,
  recoverSceneImageSources,
} from '../../../domain/display/sceneImageSources';
import { WorkshopNewCampaignModal } from './WorkshopNewCampaignModal';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import { reinsertScene, restorePreparedScene } from '../../../domain/display/preparedScene';
import { Preferences } from '@capacitor/preferences';
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels';
import { getPlatformBridge } from '../../../platform';

const WORKSHOP_TAB_KEY = 'visual-player-workshop-tab';
type WorkshopTab = 'scenes' | 'characters' | 'assets';

export interface WorkshopViewProps {
  onExitToLobby: () => void;
  onOpenPreparation?: (sessionId: string, sceneId: string) => void;
}

export const WorkshopView: React.FC<WorkshopViewProps> = ({ onExitToLobby, onOpenPreparation }) => {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const activeCampaignRef = useRef(activeCampaign);
  activeCampaignRef.current = activeCampaign;
  const [lowResolutionImageIssues, setLowResolutionImageIssues] = useState<Record<string, { count: number; references: string[] }>>({});
  const [isCheckingSceneImageQuality, setIsCheckingSceneImageQuality] = useState(false);
  const analyzedCampaignId = useRef<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkshopTab>(() => {
    if (typeof window === 'undefined') return 'scenes';
    const stored = window.localStorage.getItem(WORKSHOP_TAB_KEY);
    return stored === 'characters' || stored === 'assets' ? stored : 'scenes';
  });

  // Composers and Modals
  const [isComposingScene, setIsComposingScene] = useState(false);
  const [isPreparingScene, setIsPreparingScene] = useState(false);
  const [sceneToEdit, setSceneToEdit] = useState<Scene | null>(null);
  const [sceneToSaveAsTemplate, setSceneToSaveAsTemplate] = useState<string | null>(null);
  const [sceneToPreview, setSceneToPreview] = useState<Scene | null>(null);
  const [sceneToTransfer, setSceneToTransfer] = useState<Scene | null>(null);
  const [showCharModal, setShowCharModal] = useState(false);
  const [charToEdit, setCharToEdit] = useState<Character | null>(null);
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [assetPickerPurpose, setAssetPickerPurpose] = useState<'browse' | 'import'>('browse');
  const [showResourcePacksModal, setShowResourcePacksModal] = useState(false);
  const [showNewCampaignModal, setShowNewCampaignModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showStorageAuditModal, setShowStorageAuditModal] = useState(false);
  const [newCampaignTitle, setNewCampaignTitle] = useState('');
  const [isCompactLayout, setIsCompactLayout] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768
  );
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: 'visual-player-workshop-layout',
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    panelIds: ['workshop-navigation', 'workshop-content'],
  });

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void Preferences.get({ key: WORKSHOP_TAB_KEY }).then(({ value }) => {
      if (value === 'scenes' || value === 'characters' || value === 'assets') {
        setActiveTab(value);
      }
    });
  }, []);

  const handleTabChange = (tab: WorkshopTab) => {
    setActiveTab(tab);
    if (Capacitor.isNativePlatform()) {
      void Preferences.set({ key: WORKSHOP_TAB_KEY, value: tab });
    } else {
      window.localStorage.setItem(WORKSHOP_TAB_KEY, tab);
    }
  };

  // Cargar campañas
  const resolveCampaignSceneImages = async (campaign: Campaign): Promise<Campaign> => {
    try {
      const resolvedCampaign = {
        ...campaign,
        scenes: await recoverSceneCollectionImageSources(campaign.scenes || []),
      };
      return recoverCampaignImageSources(resolvedCampaign);
    } catch (error) {
      console.warn('No se pudieron resolver las imágenes de las escenas del Taller:', error);
      return campaign;
    }
  };

  /** Shows the campaign at once and looks for better images afterwards. */
  const openCampaign = (campaign: Campaign) => {
    activeCampaignRef.current = campaign;
    setActiveCampaign(campaign);
    const improveImages = async (shown: Campaign): Promise<void> => {
      const resolved = await resolveCampaignSceneImages(shown);
      const current = activeCampaignRef.current;
      if (current !== shown) {
        // Edited meanwhile: start again from the edited one, never put the older back
        return current?.id === shown.id ? improveImages(current) : undefined;
      }
      if (resolved === shown) return;
      activeCampaignRef.current = resolved;
      setActiveCampaign(resolved);
    };
    void improveImages(campaign);
  };

  /** Saves and shows a change without reading every campaign again. */
  const saveCampaign = async (updated: Campaign, changedScene?: Scene) => {
    await (changedScene ? saveCampaignScene(updated, changedScene) : updateCampaign(updated));
    activeCampaignRef.current = updated;
    setActiveCampaign(updated);
    setCampaigns((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
  };

  const loadCampaigns = async () => {
    try {
      let all = await getAllCampaigns();
      if (all.length === 0) {
        const { DEMO_CAMPAIGN } = await import('../../../db/demoData');
        await createCampaign(DEMO_CAMPAIGN);
        all = [DEMO_CAMPAIGN];
      }
      setCampaigns(all);
      const activeId = await getActiveCampaignId();
      const current = all.find((c) => c.id === activeId) || all[0];
      openCampaign(current);
    } catch (err) {
      console.warn('Error cargando campañas en taller:', err);
    }
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!activeCampaign) {
      analyzedCampaignId.current = null;
      setLowResolutionImageIssues({});
      setIsCheckingSceneImageQuality(false);
      return;
    }
    if (analyzedCampaignId.current !== activeCampaign.id) {
      analyzedCampaignId.current = activeCampaign.id;
      setLowResolutionImageIssues({});
    }
    setIsCheckingSceneImageQuality(true);
    // It reads the whole image library, so it waits until the edits settle
    const timer = window.setTimeout(() => void getLowResolutionSceneImageIssues(activeCampaign)
      .then((issues) => {
        if (cancelled) return;
        setLowResolutionImageIssues(issues);
        setIsCheckingSceneImageQuality(false);
      })
      .catch((error) => {
        console.warn('No se pudo revisar la resolución de las imágenes de escena:', error);
        if (!cancelled) setIsCheckingSceneImageQuality(false);
      }), 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeCampaign]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const handleViewportChange = () => setIsCompactLayout(mediaQuery.matches);
    handleViewportChange();
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  // Manejo del botón Atrás de Android
  useEffect(() => {
    const unsubscribe = getPlatformBridge().lifecycle.onBackButton(() => {
      if (isComposingScene) {
        setIsComposingScene(false);
        setSceneToEdit(null);
        return true;
      }
      if (sceneToTransfer) {
        setSceneToTransfer(null);
        return true;
      }
      if (sceneToPreview) {
        setSceneToPreview(null);
        return true;
      }
      if (isPreparingScene) {
        setIsPreparingScene(false);
        setSceneToEdit(null);
        setSceneToSaveAsTemplate(null);
        return true;
      }
      if (showCharModal) {
        setShowCharModal(false);
        setCharToEdit(null);
        return true;
      }
      if (showAssetPicker) {
        setShowAssetPicker(false);
        return true;
      }
      if (showStorageAuditModal) {
        setShowStorageAuditModal(false);
        return true;
      }
      if (showResourcePacksModal) {
        setShowResourcePacksModal(false);
        return true;
      }
      if (showNewCampaignModal) {
        setShowNewCampaignModal(false);
        return true;
      }
      onExitToLobby();
      return true;
    });

    return unsubscribe;
  }, [isComposingScene, isPreparingScene, sceneToPreview, sceneToTransfer, showCharModal, showAssetPicker, showStorageAuditModal, showResourcePacksModal, showNewCampaignModal, onExitToLobby]);

  // Cambiar campaña activa
  const handleSelectCampaign = async (campaignId: string) => {
    await setActiveCampaignId(campaignId);
    const target = campaigns.find((c) => c.id === campaignId);
    if (target) openCampaign(target);
  };

  // Crear nueva campaña
  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaignTitle.trim()) return;

    const newCamp: Campaign = {
      id: `campaign-${Date.now()}`,
      title: newCampaignTitle.trim(),
      description: 'Campaña creada desde el Taller',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      scenes: [],
      characters: [],
    };

    await createCampaign(newCamp);
    setNewCampaignTitle('');
    setShowNewCampaignModal(false);
    await loadCampaigns();
  };

  // Guardar o actualizar escena desde el compositor táctil
  const handleSaveSceneFromComposer = async (savedScene: Scene) => {
    if (!activeCampaign) return;

    const exists = activeCampaign.scenes.some((s) => s.id === savedScene.id);
    const updatedScenes = exists
      ? activeCampaign.scenes.map((s) => (s.id === savedScene.id ? { ...s, ...savedScene } : s))
      : [...activeCampaign.scenes, savedScene];

    const updatedCampaign: Campaign = {
      ...activeCampaign,
      scenes: updatedScenes,
      updatedAt: Date.now(),
    };

    await saveCampaign(updatedCampaign, exists ? updatedScenes.find((s) => s.id === savedScene.id) : undefined);
  };

  const handleSaveSceneFromStudio = async (sceneData: Partial<Scene>) => {
    if (!activeCampaign || !sceneData.name?.trim() || !sceneData.backgroundUrl) return;
    const sceneId = sceneToEdit?.id || `scene-${Date.now()}`;
    const savedScene = {
      ...(sceneToEdit || {}),
      ...sceneData,
      preparedState: undefined, // Saved on purpose: this is the new preparation
      id: sceneId,
      name: sceneData.name.trim(),
      backgroundUrl: sceneData.backgroundUrl,
    } as Scene;
    const exists = activeCampaign.scenes.some((scene) => scene.id === sceneId);
    const updatedScenes = exists
      ? activeCampaign.scenes.map((scene) => (scene.id === sceneId ? savedScene : scene))
      : [...activeCampaign.scenes, savedScene];
    const updatedCampaign = { ...activeCampaign, scenes: updatedScenes, updatedAt: Date.now() };
    await saveCampaign(updatedCampaign, exists ? savedScene : undefined);
    setIsPreparingScene(false);
    setSceneToEdit(null);
    setSceneToSaveAsTemplate(null);
  };

  const handlePreviewScene = async (scene: Scene) => {
    try {
      setSceneToPreview(await recoverSceneImageSources(scene));
    } catch (error) {
      console.warn('No se pudieron resolver las imágenes de la escena antes de la vista previa:', error);
      setSceneToPreview(scene);
    }
  };

  const handleDuplicateScene = async (scene: Scene) => {
    const duplicate: Scene = {
      ...structuredClone(scene),
      id: `scene-${Date.now()}`,
      name: `${scene.name} (Copia)`,
    };
    const saved = await updateScenes((scenes) => {
      const originalIndex = scenes.findIndex((item) => item.id === scene.id);
      return reinsertScene(scenes, duplicate, originalIndex < 0 ? scenes.length : originalIndex + 1);
    });
    if (!saved) return;
    toast.success(`"${duplicate.name}" quedó junto a la original`, {
      action: {
        label: 'Deshacer',
        onClick: () => void updateScenes((scenes) => scenes.filter((item) => item.id !== duplicate.id)),
      },
    });
  };

  // Guardar personaje
  const handleSaveCharacter = async (charData: Partial<Character>) => {
    if (!activeCampaign) return;

    let updatedCharacters: Character[];
    if (charToEdit) {
      updatedCharacters = activeCampaign.characters.map((c) =>
        c.id === charToEdit.id ? ({ ...c, ...charData } as Character) : c
      );
    } else {
      const newChar: Character = {
        id: `char-${Date.now()}`,
        name: charData.name || 'Nuevo Personaje',
        roleOrTitle: charData.roleOrTitle || 'NPC',
        defaultAvatarUrl: charData.defaultAvatarUrl || '',
        bio: charData.bio || '',
        maxHp: charData.maxHp || 30,
      };
      updatedCharacters = [...activeCampaign.characters, newChar];
    }

    const updatedCamp: Campaign = {
      ...activeCampaign,
      characters: updatedCharacters,
      updatedAt: Date.now(),
    };

    await saveCampaign(updatedCamp);
    setShowCharModal(false);
    setCharToEdit(null);
  };

  // Eliminar escena
  const handleDeleteScene = async (sceneId: string, sceneName: string) => {
    if (!activeCampaign) return;
    if (activeCampaign.scenes.length <= 1) {
      alert('Debe quedar al menos una escena en la campaña.');
      return;
    }
    if (
      await confirmDialog({
        title: 'Eliminar escena',
        message: `¿Eliminar la escena "${sceneName}"?`,
        confirmLabel: 'Eliminar',
      })
    ) {
      const deletedIndex = activeCampaign.scenes.findIndex((s) => s.id === sceneId);
      const deletedScene = activeCampaign.scenes[deletedIndex];
      const updatedScenes = activeCampaign.scenes.filter((s) => s.id !== sceneId);
      const updatedCamp = { ...activeCampaign, scenes: updatedScenes, updatedAt: Date.now() };
      await saveCampaign(updatedCamp);
      toast(`Escena "${sceneName}" eliminada`, {
        action: {
          label: 'Deshacer',
          onClick: () => {
            void updateScenes((scenes) => reinsertScene(scenes, deletedScene, deletedIndex)).then((saved) => {
              if (saved) toast.success(`Escena "${sceneName}" recuperada`);
            });
          },
        },
      });
    }
  };

  /** Scene change made from a toast, over the campaign as it is at that moment. */
  const updateScenes = async (change: (scenes: Scene[]) => Scene[]) => {
    const current = activeCampaignRef.current;
    if (!current) return false;
    const updated = { ...current, scenes: change(current.scenes), updatedAt: Date.now() };
    activeCampaignRef.current = updated;
    setActiveCampaign(updated);
    setCampaigns((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    try {
      await updateCampaign(updated);
      return true;
    } catch {
      toast.error('No se pudo guardar el cambio.');
      return false;
    }
  };

  const replaceWorkshopScene = (scene: Scene) =>
    updateScenes((scenes) => scenes.map((item) => (item.id === scene.id ? scene : item)));

  const handleRestorePreparedScene = async (scene: Scene) => {
    if (!(await replaceWorkshopScene(restorePreparedScene(scene)))) return;
    toast.success(`"${scene.name}" volvió a lo preparado`, {
      action: { label: 'Deshacer', onClick: () => void replaceWorkshopScene(scene) },
    });
  };

  const handleReorderScenes = async (updatedScenes: Scene[]) => {
    if (!activeCampaign || updatedScenes.length !== activeCampaign.scenes.length) return;
    const updatedCampaign = { ...activeCampaign, scenes: updatedScenes, updatedAt: Date.now() };
    setActiveCampaign(updatedCampaign);
    setCampaigns((previous) => previous.map((item) => (item.id === updatedCampaign.id ? updatedCampaign : item)));
    await updateCampaign(updatedCampaign);
  };

  // Eliminar personaje
  const handleDeleteCharacter = async (charId: string, charName: string) => {
    if (!activeCampaign) return;
    const linkedScenes = getScenesUsingCharacter(activeCampaign.scenes, charId);
    const visibleSceneNames = linkedScenes.slice(0, 6).map((scene) => `• ${scene.name}`).join('\n');
    const remainingSceneCount = linkedScenes.length - Math.min(linkedScenes.length, 6);
    const sceneImpact = linkedScenes.length > 0
      ? `\n\nEsta ficha aparece en ${linkedScenes.length} escenas:\n${visibleSceneNames}${remainingSceneCount > 0 ? `\n• y ${remainingSceneCount} más` : ''}\n\nEliminarla de la campaña no borra las copias ya guardadas en esas escenas.`
      : '';
    if (
      await confirmDialog({
        title: 'Eliminar personaje',
        message: `¿Eliminar al personaje "${charName}"?${sceneImpact}`,
        confirmLabel: 'Eliminar',
      })
    ) {
      const updatedChars = activeCampaign.characters.filter((c) => c.id !== charId);
      const updatedCamp = { ...activeCampaign, characters: updatedChars, updatedAt: Date.now() };
      await saveCampaign(updatedCamp);
    }
  };

  return (
    <div
      className="workshop-view-root"
      style={{
        width: '100%',
        minHeight: '100vh',
        background: '#070b13',
        color: '#f3f4f6',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* 1. Cabecera del Taller */}
      <header
        className="workshop-header"
        style={{
          background: 'rgba(15, 23, 42, 0.95)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={onExitToLobby}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              padding: '8px',
              color: '#cbd5e1',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Volver al Inicio"
          >
            <ArrowLeft size={18} />
          </button>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Compass size={18} className="text-amber-400" />
              <h1 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>
                Taller de Preparación
              </h1>
            </div>
            <span className="workshop-desktop-only" style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              Modo sin Mesa • Creación y biblioteca local
            </span>
          </div>
        </div>

        {/* Selector de Campaña */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <select
            aria-label="Campaña abierta en el Taller"
            value={activeCampaign?.id || ''}
            onChange={(e) => handleSelectCampaign(e.target.value)}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '8px',
              color: '#fbbf24',
              padding: '6px 10px',
              fontSize: '0.85rem',
              fontWeight: 600,
              maxWidth: '160px',
            }}
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id} style={{ background: '#0f172a', color: '#fff' }}>
                {c.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewCampaignModal(true)}
            style={{
              background: 'rgba(245, 158, 11, 0.15)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '8px',
              color: '#fbbf24',
              padding: '6px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Nueva Campaña"
          >
            <Plus size={16} />
          </button>

          <button
            type="button"
            onClick={() => setShowBackupModal(true)}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '8px',
              color: '#cbd5e1',
              padding: '6px 8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.8rem',
            }}
            title="Respaldos y Restauración (.vpbackup)"
          >
            <FolderArchive size={15} className="text-amber-400" />
            <span>Respaldos</span>
          </button>
        </div>
      </header>

      <Group
        className="workshop-content-layout"
        orientation={isCompactLayout ? 'vertical' : 'horizontal'}
        defaultLayout={isCompactLayout ? undefined : defaultLayout}
        onLayoutChanged={isCompactLayout ? undefined : onLayoutChanged}
      >
        <Panel
          id="workshop-navigation"
          className="workshop-navigation-panel"
          defaultSize={isCompactLayout ? '56px' : '24%'}
          minSize={isCompactLayout ? '56px' : '18%'}
          maxSize={isCompactLayout ? '56px' : '36%'}
        >
          {/* 2. Pestañas Principales del Taller */}
          <div className="workshop-tab-navigation">
        <button
          type="button"
          onClick={() => handleTabChange('scenes')}
          style={{
            flex: 1,
            padding: '12px 8px',
            border: 'none',
            background: activeTab === 'scenes' ? 'rgba(245, 158, 11, 0.12)' : 'transparent',
            color: activeTab === 'scenes' ? '#fbbf24' : '#94a3b8',
            borderBottom: activeTab === 'scenes' ? '2px solid #fbbf24' : '2px solid transparent',
            fontWeight: 600,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            cursor: 'pointer',
          }}
        >
          <ImageIcon size={16} />
          <span>Escenas ({activeCampaign?.scenes.length || 0})</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('characters')}
          style={{
            flex: 1,
            padding: '12px 8px',
            border: 'none',
            background: activeTab === 'characters' ? 'rgba(245, 158, 11, 0.12)' : 'transparent',
            color: activeTab === 'characters' ? '#fbbf24' : '#94a3b8',
            borderBottom: activeTab === 'characters' ? '2px solid #fbbf24' : '2px solid transparent',
            fontWeight: 600,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            cursor: 'pointer',
          }}
        >
          <Users size={16} />
          <span>Personajes ({activeCampaign?.characters.length || 0})</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('assets')}
          style={{
            flex: 1,
            padding: '12px 8px',
            border: 'none',
            background: activeTab === 'assets' ? 'rgba(245, 158, 11, 0.12)' : 'transparent',
            color: activeTab === 'assets' ? '#fbbf24' : '#94a3b8',
            borderBottom: activeTab === 'assets' ? '2px solid #fbbf24' : '2px solid transparent',
            fontWeight: 600,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            cursor: 'pointer',
          }}
        >
          <FolderOpen size={16} />
          <span>Banco<span className="workshop-desktop-only"> de Imágenes</span></span>
        </button>
          </div>
        </Panel>

        <Separator className="workshop-panel-separator" />

        <Panel id="workshop-content" className="workshop-main-panel" defaultSize="76%" minSize="64%">
          {/* 3. Contenido de la Pestaña Activa */}
          <main className="workshop-main-content">
            {activeTab === 'scenes' && (
              <WorkshopScenesTab
                scenes={activeCampaign?.scenes || []}
                campaignCharacters={activeCampaign?.characters || []}
                campaignPropAssets={activeCampaign?.propAssets || []}
                lowResolutionImageIssues={lowResolutionImageIssues}
                isCheckingSceneImageQuality={isCheckingSceneImageQuality}
                onComposeScene={(sc) => {
                  setSceneToEdit(sc);
                  setIsComposingScene(true);
                }}
                onPrepareScene={(sc) => {
                  setSceneToEdit(sc);
                  setSceneToSaveAsTemplate(null);
                  setIsPreparingScene(true);
                }}
                onPreviewScene={(sc) => void handlePreviewScene(sc)}
                onSaveAsTemplate={(sc) => {
                  setSceneToEdit(sc);
                  setSceneToSaveAsTemplate(sc.id);
                  setIsPreparingScene(true);
                }}
                onDuplicateScene={(sc) => void handleDuplicateScene(sc)}
            onTransferScene={(sc) => setSceneToTransfer(sc)}
            onDeleteScene={handleDeleteScene}
            onRestorePreparedScene={handleRestorePreparedScene}
            onOpenBackupModal={() => setShowBackupModal(true)}
            onReorderScenes={handleReorderScenes}
          />
            )}

            {activeTab === 'characters' && (
              <WorkshopCharactersTab
                characters={activeCampaign?.characters || []}
                scenes={activeCampaign?.scenes || []}
                onAddCharacter={() => {
                  setCharToEdit(null);
                  setShowCharModal(true);
                }}
                onEditCharacter={(ch) => {
                  setCharToEdit(ch);
                  setShowCharModal(true);
                }}
                onDeleteCharacter={handleDeleteCharacter}
                onOpenScene={(scene) => {
                  setSceneToEdit(scene);
                  setSceneToSaveAsTemplate(null);
                  setIsPreparingScene(true);
                }}
              />
            )}

            {activeTab === 'assets' && (
              <WorkshopAssetsTab
                onOpenResourcePacksModal={() => setShowResourcePacksModal(true)}
                onOpenStorageAudit={() => setShowStorageAuditModal(true)}
                onOpenAssetPicker={() => {
                  setAssetPickerPurpose('browse');
                  setShowAssetPicker(true);
                }}
                onImportAsset={() => {
                  setAssetPickerPurpose('import');
                  setShowAssetPicker(true);
                }}
                onOpenBackupModal={() => setShowBackupModal(true)}
              />
            )}
          </main>
        </Panel>
      </Group>

      {/* COMPOSITOR TÁCTIL A PANTALLA COMPLETA */}
      {isComposingScene && activeCampaign && (
        <SceneCanvasComposer
          campaign={activeCampaign}
          initialScene={sceneToEdit}
          onSaveScene={handleSaveSceneFromComposer}
          onOpenSession={onOpenPreparation}
          onClose={() => {
            setIsComposingScene(false);
            setSceneToEdit(null);
          }}
        />
      )}

      {isPreparingScene && activeCampaign && (
        <SceneEditModal
          isOpen
          sceneToEdit={sceneToEdit}
          openSaveTemplateOnOpen={Boolean(sceneToEdit && sceneToSaveAsTemplate === sceneToEdit.id)}
          campaign={activeCampaign}
          campaignCharacters={activeCampaign.characters}
          onSave={handleSaveSceneFromStudio}
          onClose={() => {
            setIsPreparingScene(false);
            setSceneToEdit(null);
            setSceneToSaveAsTemplate(null);
          }}
        />
      )}

      {sceneToPreview && (
        <ScenePreviewModal
          key={sceneToPreview.id}
          scene={sceneToPreview}
          campaignCharacters={activeCampaign?.characters || []}
          onClose={() => setSceneToPreview(null)}
        />
      )}

      {/* MODAL DE PERSONAJE */}
      <CharacterEditModal
        isOpen={showCharModal}
        charToEdit={charToEdit}
        linkedSceneNames={charToEdit && activeCampaign
          ? getScenesUsingCharacter(activeCampaign.scenes, charToEdit.id).map((scene) => scene.name)
          : []}
        onSave={handleSaveCharacter}
        onClose={() => {
          setShowCharModal(false);
          setCharToEdit(null);
        }}
      />

      {/* ASSET PICKER MODAL */}
      <AssetPickerModal
        isOpen={showAssetPicker}
        mode="all"
        initialTab={assetPickerPurpose === 'browse' ? 'library' : 'device'}
        browseOnly={assetPickerPurpose === 'browse'}
        libraryImportMode={assetPickerPurpose === 'import'}
        onSelectAsset={() => {
          setShowAssetPicker(false);
        }}
        onClose={() => setShowAssetPicker(false)}
      />

      {/* RESOURCE PACKS MODAL */}
      <ResourcePacksModal
        isOpen={showResourcePacksModal}
        onClose={() => setShowResourcePacksModal(false)}
      />

      {/* MODAL NUEVA CAMPAÑA */}
      <WorkshopNewCampaignModal
        isOpen={showNewCampaignModal}
        title={newCampaignTitle}
        onTitleChange={setNewCampaignTitle}
        onCreateCampaign={handleCreateCampaign}
        onClose={() => setShowNewCampaignModal(false)}
      />

      {/* Modal de Traslado a Sesión Preparada */}
      {sceneToTransfer && (
        <TransferSceneModal
          scene={sceneToTransfer}
          campaign={activeCampaign}
          onClose={() => setSceneToTransfer(null)}
          onOpenSession={(sessionId) => onOpenPreparation?.(sessionId, sceneToTransfer.id)}
        />
      )}

      {/* Modal de Respaldos Autónomos (.vpbackup) */}
      <BackupManagerModal
        isOpen={showBackupModal}
        onClose={() => setShowBackupModal(false)}
        onRefreshCampaigns={loadCampaigns}
      />

      {showStorageAuditModal && (
        <StorageAuditModal onClose={() => setShowStorageAuditModal(false)} />
      )}
    </div>
  );
};
