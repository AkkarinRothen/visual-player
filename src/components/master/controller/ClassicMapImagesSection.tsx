import React, { useState } from 'react';
import {
  ImagePlus,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  Layers,
  Save,
  Minus,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Scene, SceneProp } from '../../../types';
import type { SelectedAssetResult } from '../../common/AssetPickerModal';
import { AssetPickerModal } from '../../common/lazyWindows';
import { ConfirmTapButton } from '../../common/ConfirmTapButton';
import { optimizeImage } from '../../../utils/imageOptimizer';
import { registerImmutableAsset, registerOptimizedAsset } from '../../../db';

export interface ClassicMapImagesSectionProps {
  currentScene: Scene | null;
  propsOnMap: SceneProp[];
  onChangeProps: (nextProps: SceneProp[], description: string) => void;
  onPromotePropToBackground: (prop: SceneProp) => void;
  onSavePropsToScene?: () => void;
  onRevealNextSceneCue?: () => void;
  onResetSceneVisibility?: () => void;
  hasHiddenCharacters?: boolean;
}

const getLayerLabel = (zIndex: number) => {
  if (zIndex <= 5) return 'Fondo';
  if (zIndex <= 25) return 'Medio';
  return 'Frente';
};

const getNextLayerZIndex = (zIndex: number) => {
  if (zIndex <= 5) return 15;
  if (zIndex <= 25) return 35;
  return 1;
};

export const ClassicMapImagesSection: React.FC<ClassicMapImagesSectionProps> = ({
  currentScene,
  propsOnMap,
  onChangeProps,
  onPromotePropToBackground,
  onSavePropsToScene,
  onRevealNextSceneCue,
  onResetSceneVisibility,
  hasHiddenCharacters = false,
}) => {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const addPropFromAsset = (asset: SelectedAssetResult) => {
    const cleanName = asset.name?.trim() || 'Imagen en mapa';
    const nextProp: SceneProp = {
      id: `prop_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: cleanName,
      assetUrl: asset.url,
      normalizedX: 50,
      normalizedY: 50,
      scale: 1,
      rotation: 0,
      opacity: 1,
      zIndex: 15,
      anchor: 'center',
      visible: true,
    };
    onChangeProps([...propsOnMap, nextProp], `Imagen integrada al mapa: ${cleanName}`);
    setIsPickerOpen(false);
    toast.success(`"${cleanName}" integrada al mapa`);
  };

  const handleDropFiles = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length === 0) {
      toast.error('Solo podés soltar archivos de imagen (PNG, JPG, WebP, GIF).');
      return;
    }

    const added: SceneProp[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Imagen en mapa';
      let finalUrl = '';
      try {
        const optimized = await optimizeImage(file, 'prop', { keepOriginal: true });
        const stored = await registerOptimizedAsset({
          name: cleanName,
          type: 'image',
          dataUrl: optimized.dataUrl,
          thumbnailUrl: optimized.thumbnailUrl,
          originalDataUrl: optimized.originalDataUrl,
          isOriginalFile: optimized.isOriginalFile,
          originalSize: optimized.originalSize,
          optimizedSize: optimized.optimizedSize,
          sourceDimensions: optimized.sourceDimensions,
          sha256: optimized.sha256,
          dimensions: { width: optimized.width, height: optimized.height },
        });
        finalUrl = stored.originalDataUrl || optimized.originalDataUrl || stored.dataUrl;
      } catch {
        const originalUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        try {
          const stored = await registerImmutableAsset(cleanName, 'image', originalUrl);
          finalUrl = stored.dataUrl;
        } catch (error) {
          console.warn('No se pudo guardar la imagen arrastrada en Mi Biblioteca:', error);
          finalUrl = originalUrl;
          toast.error('La imagen se agregó al mapa, pero no se pudo guardar en Mi Biblioteca.');
        }
      }
      if (!finalUrl) continue;
      added.push({
        id: `prop_${Date.now()}_${i}`,
        name: cleanName,
        assetUrl: finalUrl,
        normalizedX: Math.min(90, 50 + i * 4),
        normalizedY: Math.max(10, 50 - i * 4),
        scale: 1,
        rotation: 0,
        opacity: 1,
        zIndex: 15,
        anchor: 'center',
        visible: true,
      });
    }

    if (added.length > 0) {
      onChangeProps(
        [...propsOnMap, ...added],
        added.length === 1
          ? `Imagen integrada al mapa: ${added[0].name}`
          : `${added.length} imágenes integradas al mapa`
      );
      toast.success(
        added.length === 1
          ? `"${added[0].name}" integrada al mapa`
          : `${added.length} imágenes integradas al mapa`
      );
    }
  };

  const updateProp = (id: string, updates: Partial<SceneProp>, description: string) => {
    onChangeProps(
      propsOnMap.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      description
    );
  };

  const duplicateProp = (prop: SceneProp) => {
    const copy: SceneProp = {
      ...prop,
      id: `prop_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name: `${prop.name} (copia)`,
      normalizedX: Math.max(5, Math.min(95, Math.round((prop.normalizedX + 4) * 10) / 10)),
      normalizedY: Math.max(5, Math.min(95, Math.round((prop.normalizedY - 4) * 10) / 10)),
    };
    onChangeProps([...propsOnMap, copy], `Duplicar imagen: ${prop.name}`);
  };

  const removeProp = (prop: SceneProp) => {
    onChangeProps(
      propsOnMap.filter((p) => p.id !== prop.id),
      `Imagen quitada del mapa: ${prop.name}`
    );
  };

  const nextHiddenProp = propsOnMap.find((prop) => prop.visible === false);

  return (
    <section
      className="control-section"
      aria-label="Imágenes integradas en el mapa"
      data-testid="classic-map-images-section"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          if (!isDragOver) setIsDragOver(true);
        }
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        void handleDropFiles(e);
      }}
      style={{
        border: isDragOver ? '2px dashed #38bdf8' : undefined,
        background: isDragOver ? 'rgba(14, 165, 233, 0.12)' : undefined,
      }}
    >
      <div className="section-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
        <div className="flex-align-gap">
          <ImageIcon size={16} className="text-sky-400" />
          <span className="section-title">
            Imágenes en el mapa ({propsOnMap.length})
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {onResetSceneVisibility && currentScene && (
            <ConfirmTapButton
              key={currentScene.id}
              className="btn-secondary-sm"
              onConfirm={onResetSceneVisibility}
              title="Volver a la visibilidad preparada de la escena (pide confirmar)"
              confirmTitle="Confirmar: volver a la visibilidad preparada de la escena"
            >
              <EyeOff size={13} /><span>Restablecer</span>
            </ConfirmTapButton>
          )}
          {(nextHiddenProp || hasHiddenCharacters) && (
            <button
              type="button"
              className="btn-secondary-sm"
              onClick={() => onRevealNextSceneCue ? onRevealNextSceneCue() : nextHiddenProp && updateProp(nextHiddenProp.id, { visible: true }, `Revelar imagen: ${nextHiddenProp.name}`)}
              aria-label="Revelar siguiente elemento o grupo"
              title="Revela el siguiente elemento o grupo, incluyendo personajes"
            >
              <Eye size={13} />
              <span>Revelar siguiente</span>
            </button>
          )}
          {currentScene && propsOnMap.length > 0 && onSavePropsToScene && (
            <button
              type="button"
              className="btn-secondary-sm"
              onClick={onSavePropsToScene}
              title={`Guardar estas imágenes en el mapa "${currentScene.name}"`}
              data-testid="classic-save-props-btn"
            >
              <Save size={13} />
              <span>Guardar en mapa</span>
            </button>
          )}
          <button
            type="button"
            className="btn-primary-sm"
            onClick={() => setIsPickerOpen(true)}
            data-testid="classic-add-map-image-btn"
          >
            <ImagePlus size={14} />
            <span>+ Imagen al mapa</span>
          </button>
        </div>
      </div>

      {propsOnMap.length === 0 ? (
        <div
          className="empty-roster-box"
          style={{
            borderStyle: 'dashed',
            borderColor: isDragOver ? '#38bdf8' : 'rgba(56, 189, 248, 0.25)',
          }}
        >
          <p>Arrastrá una imagen aquí o tocá «+ Imagen al mapa» para integrarla sobre la escena.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {propsOnMap.map((prop) => {
            const isVisible = prop.visible !== false;
            const scale = prop.scale ?? 1;
            return (
              <div
                key={prop.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '6px 10px',
                  borderRadius: '10px',
                  border: '1px solid rgba(148, 163, 184, 0.2)',
                  background: 'rgba(15, 23, 42, 0.65)',
                  flexWrap: 'wrap',
                }}
              >
                <img
                  src={prop.assetUrl}
                  alt={prop.name}
                  style={{
                    width: '36px',
                    height: '36px',
                    objectFit: 'contain',
                    borderRadius: '6px',
                    background: '#020617',
                    flexShrink: 0,
                  }}
                />
                <div style={{ flex: 1, minWidth: '110px' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#f8fafc' }}>
                    {prop.name}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    {Math.round(scale * 100)}% · Capa {getLayerLabel(prop.zIndex)}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() =>
                      updateProp(
                        prop.id,
                        { scale: Math.max(0.2, Math.round((scale - 0.2) * 10) / 10) },
                        `Reducir tamaño de ${prop.name}`
                      )
                    }
                    aria-label={`Reducir tamaño de ${prop.name}`}
                    title="Reducir tamaño"
                  >
                    <Minus size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() =>
                      updateProp(
                        prop.id,
                        { scale: Math.min(3, Math.round((scale + 0.2) * 10) / 10) },
                        `Aumentar tamaño de ${prop.name}`
                      )
                    }
                    aria-label={`Aumentar tamaño de ${prop.name}`}
                    title="Aumentar tamaño"
                  >
                    <Plus size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => {
                      const nextZ = getNextLayerZIndex(prop.zIndex);
                      updateProp(
                        prop.id,
                        { zIndex: nextZ },
                        `Capa de ${prop.name}: ${getLayerLabel(nextZ)}`
                      );
                    }}
                    title="Cambiar profundidad (Fondo / Medio / Frente)"
                    aria-label={`Cambiar capa de ${prop.name}`}
                  >
                    <Layers size={13} />
                    <span>{getLayerLabel(prop.zIndex)}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() =>
                      updateProp(
                        prop.id,
                        { visible: !isVisible },
                        `${!isVisible ? 'Mostrar' : 'Ocultar'} ${prop.name}`
                      )
                    }
                    aria-label={isVisible ? `Ocultar ${prop.name}` : `Mostrar ${prop.name}`}
                    title={isVisible ? 'Ocultar en mesa' : 'Mostrar en mesa'}
                  >
                    {isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => duplicateProp(prop)}
                    aria-label={`Duplicar ${prop.name}`}
                    title="Duplicar en el mapa"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => onPromotePropToBackground(prop)}
                    aria-label={`Usar ${prop.name} como fondo`}
                    title="Usar como fondo del mapa"
                  >
                    <ImageIcon size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => removeProp(prop)}
                    aria-label={`Quitar ${prop.name} del mapa`}
                    title="Quitar del mapa"
                    style={{ color: '#fca5a5' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isPickerOpen && (
        <AssetPickerModal
          isOpen={isPickerOpen}
          mode="prop"
          title="Integrar imagen al mapa"
          onSelectAsset={addPropFromAsset}
          onClose={() => setIsPickerOpen(false)}
        />
      )}
    </section>
  );
};
