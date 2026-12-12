import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { X, Upload, Image as ImageIcon, Link as LinkIcon, FolderHeart, Check } from 'lucide-react';
import { db, registerImmutableAsset, registerOptimizedAsset, type StoredAsset } from '../../db';
import { formatBytes, type OptimizedImageResult } from '../../utils/imageOptimizer';
import { type VideoValidationResult } from '../../utils/videoOptimizer';
import { ResourcePacksModal } from '../master/modals/ResourcePacksModal';
import { ModalErrorBoundary } from './ModalErrorBoundary';
import { AssetPickerDeviceTab } from './assetPicker/AssetPickerDeviceTab';
import { AssetPickerLibraryTab } from './assetPicker/AssetPickerLibraryTab';
import { AssetPickerUrlTab } from './assetPicker/AssetPickerUrlTab';
import type { SelectedAssetResult, AssetPickerMode, AssetPickerLibraryAsset } from './assetPicker/assetPickerTypes';

export type { SelectedAssetResult, AssetPickerMode };

const getLibraryPreviewSummary = (asset: StoredAsset, rendition: 'original' | 'optimized') => {
  if (asset.type === 'video') {
    return `Video${asset.durationSeconds ? ` · ${asset.durationSeconds.toFixed(1)} s` : ''}${asset.originalSize ? ` · ${formatBytes(asset.originalSize)}` : ''}`;
  }
  const isShowingOriginal = (asset.isOriginalFile && !asset.originalDataUrl)
    || Boolean(asset.originalDataUrl && rendition === 'original');
  const dimensions = isShowingOriginal
    ? asset.sourceDimensions || asset.dimensions
    : asset.dimensions || asset.sourceDimensions;
  const fileSize = isShowingOriginal ? asset.originalSize || asset.optimizedSize : asset.optimizedSize || asset.originalSize;
  return `${isShowingOriginal ? 'Original' : 'Versión optimizada'}${dimensions ? ` · ${dimensions.width} × ${dimensions.height} px` : ''}${fileSize ? ` · ${formatBytes(fileSize)}` : ''}`;
};

export interface AssetPickerModalProps {
  isOpen: boolean;
  mode: AssetPickerMode;
  initialTab?: 'device' | 'library' | 'url';
  browseOnly?: boolean;
  libraryImportMode?: boolean;
  currentUrl?: string;
  title?: string;
  onSelectAsset: (asset: SelectedAssetResult) => void;
  onClose: () => void;
}

export const AssetPickerModal: React.FC<AssetPickerModalProps> = ({
  isOpen,
  mode,
  initialTab,
  browseOnly = false,
  libraryImportMode = false,
  currentUrl = '',
  title,
  onSelectAsset,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'device' | 'library' | 'url'>('device');
  const [selectedLibraryAsset, setSelectedLibraryAsset] = useState<AssetPickerLibraryAsset | null>(null);
  const [libraryPreviewAsset, setLibraryPreviewAsset] = useState<StoredAsset | null>(null);
  const [isLoadingLibraryPreview, setIsLoadingLibraryPreview] = useState(false);
  const [resolvingImageMetadataId, setResolvingImageMetadataId] = useState<string | null>(null);
  const [libraryPreviewScale, setLibraryPreviewScale] = useState<'fit' | 'actual'>('fit');
  const [libraryPreviewRendition, setLibraryPreviewRendition] = useState<'original' | 'optimized'>('original');
  const storedAssets = useLiveQuery(async () => {
    let rawAssets: StoredAsset[];
    if (mode === 'character' || mode === 'prop') {
      rawAssets = await db.assets.where('type').equals('image').reverse().sortBy('createdAt');
    } else {
      rawAssets = await db.assets.reverse().sortBy('createdAt');
      rawAssets = rawAssets.filter((asset) => asset.type === 'image' || asset.type === 'video');
    }

    // Keep only metadata and thumbnails in React; full files are resolved on selection.
    // `dataUrl` must stay empty here: copying the thumbnail into it makes the
    // selection handler think the low-resolution preview is the original file.
    return rawAssets.map((asset) => ({
      id: asset.id,
      name: asset.name || 'Sin nombre',
      type: asset.type || 'image',
      thumbnailUrl: asset.thumbnailUrl || asset.dataUrl,
      dataUrl: '',
      isOriginalFile: asset.isOriginalFile,
      dimensions: asset.dimensions,
      sourceDimensions: asset.sourceDimensions,
      hasOriginal: Boolean(asset.originalDataUrl || asset.isOriginalFile),
      category: asset.category,
      tags: asset.tags || [],
      packId: asset.packId,
      packName: asset.packName,
      createdAt: asset.createdAt,
      durationSeconds: asset.durationSeconds,
      posterDataUrl: asset.posterDataUrl,
    }));
  }, [mode], []);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'image' | 'video'>('all');
  const [selectedPackFilter, setSelectedPackFilter] = useState<string>('all');
  const [qualitySort, setQualitySort] = useState<'recent' | 'resolution' | 'originals'>('recent');
  const [originalsOnly, setOriginalsOnly] = useState(false);
  const [isPacksModalOpen, setIsPacksModalOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>(currentUrl);
  const [assetName, setAssetName] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState<string>('');
  const [optimizedResult, setOptimizedResult] = useState<OptimizedImageResult | null>(null);
  const [keepOriginal, setKeepOriginal] = useState(true);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const selectedImageFileRef = useRef<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(24);
  const imageMetadataBackfills = useRef(new Set<string>());

  useEffect(() => {
    if (!libraryPreviewAsset) return;
    const closePreviewOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLibraryPreviewAsset(null);
    };
    window.addEventListener('keydown', closePreviewOnEscape);
    return () => window.removeEventListener('keydown', closePreviewOnEscape);
  }, [libraryPreviewAsset]);

  // Video-specific state
  const [isVideoSelected, setIsVideoSelected] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoValidation, setVideoValidation] = useState<VideoValidationResult | null>(null);
  const [videoPosterDataUrl, setVideoPosterDataUrl] = useState<string | null>(null);
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null);

  // Resetear el estado de edición cada vez que se abre el selector.
  useEffect(() => {
    if (isOpen) {
      setPreviewUrl(currentUrl);
      setAssetName('');
      setCustomUrlInput('');
      setOptimizedResult(null);
      setKeepOriginal(true);
      setIsProcessing(false);
      selectedImageFileRef.current = null;
      setSelectedImageFile(null);
      setErrorMessage(null);
      setVisibleCount(24);
      // Al elegir retrato de personaje, abrir directamente en la biblioteca
      setActiveTab(initialTab || (mode === 'character' ? 'library' : 'device'));
      setSelectedLibraryAsset(null);
      setLibraryPreviewAsset(null);
      setIsLoadingLibraryPreview(false);
      setLibraryPreviewScale('fit');
      setLibraryPreviewRendition('original');
      setIsVideoSelected(false);
      setVideoFile(null);
      setVideoValidation(null);
      setVideoPosterDataUrl(null);
      setFilterType('all');
      setSelectedPackFilter('all');
      setIsPacksModalOpen(false);
      if (videoObjectUrl) {
        URL.revokeObjectURL(videoObjectUrl);
        setVideoObjectUrl(null);
      }
    } else {
      selectedImageFileRef.current = null;
      setSelectedImageFile(null);
    }
    return () => {
      if (videoObjectUrl) {
        URL.revokeObjectURL(videoObjectUrl);
      }
    };
  }, [isOpen, currentUrl, mode, initialTab]);

  // Priorizar automáticamente un pack de personajes al abrir la biblioteca.
  useEffect(() => {
    if (!isOpen || mode !== 'character' || storedAssets.length === 0) return;
    const charPack = storedAssets.find(
      (asset) =>
        asset.packId &&
        ((asset.category && ['character', 'portrait', 'token'].includes(asset.category)) ||
          (asset.packName && /avatar|retrato|portrait|personaje|heroe|hero|fabula/i.test(asset.packName)) ||
          (asset.name && /avatar|hero|guerrero|mago|clerigo|ladron|personaje/i.test(asset.name)))
    );
    if (charPack?.packId) {
      setSelectedPackFilter((current) => current === 'all' ? charPack.packId! : current);
    }
  }, [isOpen, mode, storedAssets]);

  const modalTitle =
    title ||
    (browseOnly
      ? 'Mi Biblioteca de Medios'
      : libraryImportMode
      ? 'Importar a Mi Biblioteca'
      : mode === 'background'
      ? 'Elegir Fondo de Escena'
      : mode === 'character'
      ? 'Elegir Retrato de Personaje'
      : 'Elegir Imagen o Video');

  // Confirmar y registrar en almacenamiento local
  const handleConfirmDeviceUpload = async () => {
    if (!previewUrl && !videoFile) return;

    setIsProcessing(true);
    try {
      const finalName = assetName.trim() || (isVideoSelected ? 'Video sin título' : 'Imagen sin título');

      if (isVideoSelected && videoFile && videoValidation) {
        const reader = new FileReader();
        const videoDataUrl = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(videoFile);
        });

        const stored = await registerOptimizedAsset({
          name: finalName,
          type: 'video',
          dataUrl: videoDataUrl,
          thumbnailUrl: videoPosterDataUrl || undefined,
          posterDataUrl: videoPosterDataUrl || undefined,
          originalSize: videoFile.size,
          optimizedSize: videoFile.size,
          sha256: videoValidation.sha256,
          dimensions: { width: videoValidation.dimensions.width, height: videoValidation.dimensions.height },
          durationSeconds: videoValidation.durationSeconds,
        });

        onSelectAsset({
          url: stored.dataUrl,
          name: stored.name,
          type: 'video',
          videoAssetId: stored.id,
          posterUrl: videoPosterDataUrl || stored.dataUrl,
          durationSeconds: videoValidation.durationSeconds,
        });
        onClose();
        return;
      }

      if (optimizedResult) {
        const stored = await registerOptimizedAsset({
          name: finalName,
          type: 'image',
          dataUrl: optimizedResult.dataUrl,
          thumbnailUrl: optimizedResult.thumbnailUrl,
          originalDataUrl: keepOriginal ? optimizedResult.originalDataUrl : undefined,
          isOriginalFile: optimizedResult.isOriginalFile,
          originalSize: optimizedResult.originalSize,
          optimizedSize: optimizedResult.optimizedSize,
          sourceDimensions: optimizedResult.sourceDimensions,
          sha256: optimizedResult.sha256,
          dimensions: { width: optimizedResult.width, height: optimizedResult.height },
        });
        onSelectAsset({
          url: stored.originalDataUrl || stored.dataUrl,
          name: stored.name,
          type: 'image',
          hasOriginal: Boolean(stored.originalDataUrl || stored.isOriginalFile),
          dimensions: stored.dimensions,
          sourceDimensions: stored.sourceDimensions,
          originalSize: stored.originalSize,
          optimizedSize: stored.optimizedSize,
        });
      } else {
        const stored = await registerImmutableAsset(finalName, 'image', previewUrl);
        onSelectAsset({ url: stored.dataUrl, name: stored.name, type: 'image' });
      }
      onClose();
    } catch (err) {
      console.error('Error guardando asset:', err);
      if (libraryImportMode) {
        setErrorMessage('No se pudo guardar el recurso en esta instalación. Revisá el espacio disponible e intentá de nuevo.');
        return;
      }
      onSelectAsset({
        url: keepOriginal ? optimizedResult?.originalDataUrl || previewUrl : previewUrl,
        name: assetName.trim() || (isVideoSelected ? 'Video' : 'Imagen'),
        type: isVideoSelected ? 'video' : 'image',
        hasOriginal: Boolean(optimizedResult?.isOriginalFile || (keepOriginal && optimizedResult?.originalDataUrl)),
        dimensions: optimizedResult ? { width: optimizedResult.width, height: optimizedResult.height } : undefined,
        sourceDimensions: optimizedResult?.sourceDimensions,
        originalSize: optimizedResult?.originalSize,
        optimizedSize: optimizedResult?.optimizedSize,
        posterUrl: videoPosterDataUrl || undefined,
        durationSeconds: videoValidation?.durationSeconds,
      });
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  // La tarjeta primero se selecciona para revisar la calidad antes de usarla.
  const readImageDimensions = (dataUrl: string) => new Promise<{ width: number; height: number } | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });

  const backfillImageMetadata = async (assetId: string) => {
    setResolvingImageMetadataId(assetId);
    if (imageMetadataBackfills.current.has(assetId)) return;
    imageMetadataBackfills.current.add(assetId);
    try {
      const fullAsset = await db.assets.get(assetId);
      if (!fullAsset || fullAsset.type !== 'image' || !fullAsset.dataUrl) return;

      const storedDimensionsPromise = fullAsset.dimensions
        ? Promise.resolve(fullAsset.dimensions)
        : readImageDimensions(fullAsset.dataUrl);
      const sourceDimensionsPromise = fullAsset.sourceDimensions
        ? Promise.resolve(fullAsset.sourceDimensions)
        : fullAsset.originalDataUrl
        ? readImageDimensions(fullAsset.originalDataUrl)
        : fullAsset.isOriginalFile
        ? storedDimensionsPromise
        : Promise.resolve(null);
      const [dimensions, sourceDimensions] = await Promise.all([storedDimensionsPromise, sourceDimensionsPromise]);
      if (!dimensions && !sourceDimensions) return;

      await db.assets.put({
        ...fullAsset,
        dimensions: fullAsset.dimensions || dimensions || undefined,
        sourceDimensions: fullAsset.sourceDimensions || sourceDimensions || undefined,
      });
    } catch (err) {
      console.warn('No se pudieron completar las dimensiones de la imagen guardada:', err);
    } finally {
      imageMetadataBackfills.current.delete(assetId);
      setResolvingImageMetadataId((currentId) => currentId === assetId ? null : currentId);
    }
  };

  const handleSelectFromLibrary = (asset: AssetPickerLibraryAsset) => {
    setSelectedLibraryAsset(asset);
    setErrorMessage(null);
    const needsStoredDimensions = !asset.dimensions;
    const needsSourceDimensions = asset.hasOriginal && !asset.isOriginalFile && !asset.sourceDimensions;
    if (asset.type === 'image' && (needsStoredDimensions || needsSourceDimensions)) {
      void backfillImageMetadata(asset.id);
    }
  };

  const handlePreviewFromLibrary = async (asset: AssetPickerLibraryAsset) => {
    setIsLoadingLibraryPreview(true);
    try {
      const fullAsset = await db.assets.get(asset.id);
      if (!fullAsset?.dataUrl) {
        setErrorMessage('No se pudo recuperar el archivo original de este recurso. Probá actualizar la biblioteca e intentá de nuevo.');
        return;
      }
      setLibraryPreviewScale('fit');
      setLibraryPreviewRendition(fullAsset.originalDataUrl ? 'original' : 'optimized');
      setLibraryPreviewAsset(fullAsset);
    } catch (err) {
      console.error('Error al resolver recurso:', err);
      setErrorMessage('No se pudo recuperar el archivo original de este recurso. Probá actualizar la biblioteca e intentá de nuevo.');
    } finally {
      setIsLoadingLibraryPreview(false);
    }
  };

  const handleUseSelectedLibraryAsset = async () => {
    if (!selectedLibraryAsset || browseOnly || isProcessing) return;
    setIsProcessing(true);
    try {
      const fullAsset = await db.assets.get(selectedLibraryAsset.id);
      const finalUrl = selectedLibraryAsset.type === 'image'
        ? fullAsset?.originalDataUrl || fullAsset?.dataUrl
        : fullAsset?.dataUrl;
      if (!finalUrl) {
        setErrorMessage('No se pudo recuperar el archivo original de este recurso. Probá actualizar la biblioteca e intentá de nuevo.');
        return;
      }
      onSelectAsset({
        url: finalUrl,
        name: fullAsset?.name || selectedLibraryAsset.name || 'Recurso',
        type: selectedLibraryAsset.type === 'video' ? 'video' : 'image',
        hasOriginal: Boolean(fullAsset?.originalDataUrl || fullAsset?.isOriginalFile),
        dimensions: fullAsset?.dimensions,
        sourceDimensions: fullAsset?.sourceDimensions,
        originalSize: fullAsset?.originalSize,
        optimizedSize: fullAsset?.optimizedSize,
        videoAssetId: selectedLibraryAsset.type === 'video' ? selectedLibraryAsset.id : undefined,
        posterUrl: selectedLibraryAsset.type === 'video'
          ? fullAsset?.posterDataUrl || fullAsset?.thumbnailUrl || finalUrl
          : undefined,
        durationSeconds: fullAsset?.durationSeconds || selectedLibraryAsset.durationSeconds,
      });
      setLibraryPreviewAsset(null);
      onClose();
    } catch (err) {
      console.error('Error al resolver recurso:', err);
      setErrorMessage('No se pudo recuperar el archivo original de este recurso. Probá actualizar la biblioteca e intentá de nuevo.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Confirmar URL externa
  const handleConfirmUrl = async () => {
    if (!customUrlInput.trim()) return;
    const url = customUrlInput.trim();
    const finalName = assetName.trim() || 'Recurso web';

    setIsProcessing(true);
    try {
      const isVideoUrl = /\.(mp4|webm)($|\?)/i.test(url);
      const stored = await registerImmutableAsset(finalName, isVideoUrl ? 'video' : 'image', url, url);
      onSelectAsset({
        url: stored.dataUrl,
        name: stored.name,
        type: isVideoUrl ? 'video' : 'image',
        videoAssetId: isVideoUrl ? stored.id : undefined,
      });
      onClose();
    } catch {
      if (libraryImportMode) {
        setErrorMessage('No se pudo guardar este enlace en la biblioteca. Revisá la URL e intentá de nuevo.');
        return;
      }
      const isVideoUrl = /\.(mp4|webm)($|\?)/i.test(url);
      onSelectAsset({
        url,
        name: finalName,
        type: isVideoUrl ? 'video' : 'image',
      });
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePreviewUrl = async () => {
    const url = customUrlInput.trim();
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
      if (Capacitor.isNativePlatform()) {
        await Browser.open({ url, toolbarColor: '#090a0f' });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch {
      // La pestaña URL muestra una acción inerte hasta recibir una URL válida.
    }
  };

  if (!isOpen) return null;

  const selectedLibraryAssetDetails = storedAssets?.find((asset) => asset.id === selectedLibraryAsset?.id) || selectedLibraryAsset;
  const selectedLibraryImageDimensions = selectedLibraryAssetDetails?.hasOriginal
    ? selectedLibraryAssetDetails.sourceDimensions || selectedLibraryAssetDetails.dimensions
    : selectedLibraryAssetDetails?.dimensions || selectedLibraryAssetDetails?.sourceDimensions;
  const selectedLibraryImageThreshold = mode === 'background'
    || (mode === 'all' && selectedLibraryAssetDetails?.category === 'background')
    ? 1200
    : 700;
  const selectedLibraryImageIsLowResolution = Boolean(
    selectedLibraryAssetDetails?.type === 'image'
    && selectedLibraryImageDimensions
    && Math.max(selectedLibraryImageDimensions.width, selectedLibraryImageDimensions.height) < selectedLibraryImageThreshold
  );

  const modalContent = (
    <ModalErrorBoundary modalTitle={modalTitle} onClose={onClose}>
      <div className="modal-overlay asset-picker-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
        <div
          className="modal-content asset-picker-modal"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxWidth: '640px',
            width: '95%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            padding: 0,
            overflow: 'hidden',
            borderRadius: '16px',
          }}
        >
          {/* Modal Header */}
          <div
            className="modal-header"
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'rgba(245, 158, 11, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fbbf24',
                }}
              >
                <ImageIcon size={20} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>{modalTitle}</h3>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  {browseOnly
                    ? 'Buscá, filtrá y revisá los recursos guardados en este dispositivo.'
                    : libraryImportMode
                    ? 'Los recursos se guardan en esta instalación para reutilizarlos en tus escenas.'
                    : mode === 'background' ? 'Encuadre 16:9 de Mesa' : 'Proporción y transparencia original'}
                </span>
              </div>
            </div>
            <button className="modal-close" onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div
            style={{
              display: 'flex',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              background: 'rgba(0,0,0,0.2)',
            }}
          >
            {!browseOnly && (
              <button
                type="button"
                onClick={() => setActiveTab('device')}
                style={{
                  flex: 1,
                  padding: '12px',
                  border: 'none',
                  background: activeTab === 'device' ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                  color: activeTab === 'device' ? '#fbbf24' : '#94a3b8',
                  borderBottom: activeTab === 'device' ? '2px solid #fbbf24' : '2px solid transparent',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <Upload size={16} />
                <span>Desde Dispositivo</span>
              </button>
            )}

            {!browseOnly && !libraryImportMode && <button
              type="button"
              onClick={() => setActiveTab('library')}
              style={{
                flex: 1,
                padding: '12px',
                border: 'none',
                background: activeTab === 'library' ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                color: activeTab === 'library' ? '#fbbf24' : '#94a3b8',
                borderBottom: activeTab === 'library' ? '2px solid #fbbf24' : '2px solid transparent',
                fontWeight: 600,
                fontSize: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <FolderHeart size={16} />
              <span>Mi Biblioteca ({storedAssets.length})</span>
            </button>}

            {!browseOnly && (
              <button
                type="button"
                onClick={() => setActiveTab('url')}
                style={{
                  flex: 1,
                  padding: '12px',
                  border: 'none',
                  background: activeTab === 'url' ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                  color: activeTab === 'url' ? '#fbbf24' : '#94a3b8',
                  borderBottom: activeTab === 'url' ? '2px solid #fbbf24' : '2px solid transparent',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <LinkIcon size={16} />
                <span>Por Enlace</span>
              </button>
            )}
          </div>

          {/* Tab Content Area */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
            {(libraryImportMode && activeTab !== 'device' || activeTab === 'library') && errorMessage && (
              <p role="alert" style={{ margin: '0 0 12px', color: '#fca5a5', fontSize: '0.8rem' }}>{errorMessage}</p>
            )}
            {activeTab === 'device' && (
              <AssetPickerDeviceTab
                mode={mode}
                libraryImportMode={libraryImportMode}
                previewUrl={previewUrl}
                setPreviewUrl={setPreviewUrl}
                assetName={assetName}
                setAssetName={setAssetName}
                errorMessage={errorMessage}
                setErrorMessage={setErrorMessage}
                isProcessing={isProcessing}
                setIsProcessing={setIsProcessing}
                optimizedResult={optimizedResult}
                setOptimizedResult={setOptimizedResult}
                keepOriginal={keepOriginal}
                setKeepOriginal={setKeepOriginal}
                selectedImageFile={selectedImageFile}
                setSelectedImageFile={(file) => {
                  selectedImageFileRef.current = file;
                  setSelectedImageFile(file);
                }}
                isSelectedImageFile={(file) => selectedImageFileRef.current === file}
                isVideoSelected={isVideoSelected}
                setIsVideoSelected={setIsVideoSelected}
                videoFile={videoFile}
                setVideoFile={setVideoFile}
                videoValidation={videoValidation}
                setVideoValidation={setVideoValidation}
                videoPosterDataUrl={videoPosterDataUrl}
                setVideoPosterDataUrl={setVideoPosterDataUrl}
                videoObjectUrl={videoObjectUrl}
                setVideoObjectUrl={setVideoObjectUrl}
                onConfirmUpload={handleConfirmDeviceUpload}
              />
            )}

            {activeTab === 'library' && !libraryImportMode && (
              <AssetPickerLibraryTab
                mode={mode}
                storedAssets={storedAssets}
                browseOnly={browseOnly}
                selectedAssetId={selectedLibraryAsset?.id}
                resolvingImageMetadataId={resolvingImageMetadataId}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                filterType={filterType}
                setFilterType={setFilterType}
                selectedPackFilter={selectedPackFilter}
                setSelectedPackFilter={setSelectedPackFilter}
                qualitySort={qualitySort}
                setQualitySort={setQualitySort}
                originalsOnly={originalsOnly}
                setOriginalsOnly={setOriginalsOnly}
                visibleCount={visibleCount}
                setVisibleCount={setVisibleCount}
                onSelectFromLibrary={handleSelectFromLibrary}
                onPreviewFromLibrary={handlePreviewFromLibrary}
                onRequestHigherQuality={(asset) => {
                  setActiveTab('device');
                  setAssetName(asset.name || '');
                  setPreviewUrl('');
                  setOptimizedResult(null);
                  setKeepOriginal(true);
                  setSelectedImageFile(null);
                  selectedImageFileRef.current = null;
                  setErrorMessage(null);
                }}
                onOpenResourcePacksModal={() => setIsPacksModalOpen(true)}
              />
            )}

            {activeTab === 'library' && !browseOnly && selectedLibraryAsset && (
              <button
                type="button"
                onClick={() => void handleUseSelectedLibraryAsset()}
                disabled={isProcessing || (selectedLibraryAsset.type === 'image' && resolvingImageMetadataId === selectedLibraryAsset.id)}
                aria-busy={selectedLibraryAsset.type === 'image' && resolvingImageMetadataId === selectedLibraryAsset.id}
                style={{ width: '100%', marginTop: '12px', padding: '11px 14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', border: 'none', borderRadius: '9px', background: 'linear-gradient(135deg, #d97706, #b45309)', color: '#fff', fontWeight: 700, cursor: isProcessing || resolvingImageMetadataId === selectedLibraryAsset.id ? 'wait' : 'pointer', opacity: isProcessing || (selectedLibraryAsset.type === 'image' && resolvingImageMetadataId === selectedLibraryAsset.id) ? 0.7 : 1 }}
              >
                <Check size={16} />
                {selectedLibraryAsset.type === 'image' && resolvingImageMetadataId === selectedLibraryAsset.id
                  ? 'Midiendo resolución…'
                  : isProcessing
                  ? 'Cargando recurso…'
                  : selectedLibraryAsset.type === 'video'
                  ? 'Usar este video'
                  : selectedLibraryImageIsLowResolution
                  ? `Usar ${selectedLibraryAsset.hasOriginal ? 'original' : 'versión guardada'} · baja resolución`
                  : selectedLibraryAsset.hasOriginal
                  ? 'Usar original guardado'
                  : 'Usar versión guardada'}
              </button>
            )}

            {activeTab === 'url' && (
              <AssetPickerUrlTab
                libraryImportMode={libraryImportMode}
                customUrlInput={customUrlInput}
                setCustomUrlInput={(url) => {
                  setCustomUrlInput(url);
                  setErrorMessage(null);
                }}
                assetName={assetName}
                setAssetName={setAssetName}
                isProcessing={isProcessing}
                onConfirmUrl={handleConfirmUrl}
                onPreviewUrl={handlePreviewUrl}
              />
            )}
          </div>
        </div>

        <ResourcePacksModal
          isOpen={isPacksModalOpen}
          onClose={() => setIsPacksModalOpen(false)}
        />

        {libraryPreviewAsset && (
          <div
            role="presentation"
            onClick={(event) => {
              event.stopPropagation();
              setLibraryPreviewAsset(null);
            }}
            style={{ position: 'fixed', inset: 0, zIndex: 10002, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', background: 'rgba(2,6,23,0.92)' }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label={`Vista previa de ${libraryPreviewAsset.name}`}
              onClick={(event) => event.stopPropagation()}
              style={{ width: 'min(1100px, 96vw)', height: 'min(820px, 92vh)', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid rgba(148,163,184,0.3)', borderRadius: '14px', background: '#080d18', boxShadow: '0 24px 80px rgba(0,0,0,0.55)' }}
            >
              <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '12px 16px', borderBottom: '1px solid rgba(148,163,184,0.18)', flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#f8fafc' }}>{libraryPreviewAsset.name}</strong>
                  <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>{getLibraryPreviewSummary(libraryPreviewAsset, libraryPreviewRendition)}</span>
                </div>
                {libraryPreviewAsset.type === 'image' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flexShrink: 0 }}>
                    {libraryPreviewAsset.originalDataUrl && libraryPreviewAsset.originalDataUrl !== libraryPreviewAsset.dataUrl && (
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {(['original', 'optimized'] as const).map((rendition) => (
                          <button
                            key={rendition}
                            type="button"
                            aria-pressed={libraryPreviewRendition === rendition}
                            onClick={() => setLibraryPreviewRendition(rendition)}
                            style={{ padding: '6px 8px', border: '1px solid rgba(148,163,184,0.28)', borderRadius: '7px', background: libraryPreviewRendition === rendition ? 'rgba(34,197,94,0.18)' : 'transparent', color: libraryPreviewRendition === rendition ? '#bbf7d0' : '#cbd5e1', fontSize: '0.7rem', cursor: 'pointer' }}
                          >
                            {rendition === 'original' ? 'Original' : 'Optimizada'}
                          </button>
                        ))}
                      </div>
                    )}
                    {(['fit', 'actual'] as const).map((scale) => (
                      <button
                        key={scale}
                        type="button"
                        aria-pressed={libraryPreviewScale === scale}
                        onClick={() => setLibraryPreviewScale(scale)}
                        style={{ padding: '6px 8px', border: '1px solid rgba(148,163,184,0.28)', borderRadius: '7px', background: libraryPreviewScale === scale ? 'rgba(245,158,11,0.2)' : 'transparent', color: libraryPreviewScale === scale ? '#fde68a' : '#cbd5e1', fontSize: '0.7rem', cursor: 'pointer' }}
                      >
                        {scale === 'fit' ? 'Ajustar' : '100 %'}
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" aria-label="Cerrar vista previa" onClick={() => setLibraryPreviewAsset(null)} style={{ padding: '7px', border: 'none', borderRadius: '7px', background: 'rgba(255,255,255,0.08)', color: '#e2e8f0', cursor: 'pointer' }}>
                  <X size={18} />
                </button>
              </header>
              <div style={{ minHeight: 0, minWidth: 0, flex: 1, display: 'flex', overflow: 'auto', alignItems: libraryPreviewScale === 'fit' ? 'center' : 'flex-start', justifyContent: libraryPreviewScale === 'fit' ? 'center' : 'flex-start', padding: '12px', background: '#02040a' }}>
                {libraryPreviewAsset.type === 'video' ? (
                  <video src={libraryPreviewAsset.dataUrl} poster={libraryPreviewAsset.posterDataUrl || libraryPreviewAsset.thumbnailUrl} controls playsInline style={{ maxWidth: '100%', maxHeight: '100%' }} />
                ) : (
                  <img
                    src={libraryPreviewAsset.originalDataUrl && libraryPreviewRendition === 'original'
                      ? libraryPreviewAsset.originalDataUrl
                      : libraryPreviewAsset.dataUrl}
                    alt={libraryPreviewAsset.name}
                    style={libraryPreviewScale === 'fit'
                      ? { width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', flex: '0 0 auto' }
                      : { width: 'auto', height: 'auto', maxWidth: 'none', maxHeight: 'none', objectFit: 'none', flex: '0 0 auto' }}
                  />
                )}
              </div>
              <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', padding: '12px 16px', borderTop: '1px solid rgba(148,163,184,0.18)' }}>
                <button type="button" onClick={() => setLibraryPreviewAsset(null)} style={{ padding: '9px 13px', border: '1px solid rgba(148,163,184,0.3)', borderRadius: '8px', background: 'transparent', color: '#cbd5e1', cursor: 'pointer' }}>Volver</button>
                {!browseOnly && selectedLibraryAsset?.id === libraryPreviewAsset.id && (
                  <button type="button" onClick={() => void handleUseSelectedLibraryAsset()} disabled={isProcessing} style={{ padding: '9px 13px', border: 'none', borderRadius: '8px', background: '#d97706', color: '#fff', fontWeight: 700, cursor: isProcessing ? 'wait' : 'pointer' }}>
                    {selectedLibraryAsset.hasOriginal ? 'Usar original guardado' : 'Usar versión guardada'}
                  </button>
                )}
              </footer>
            </section>
          </div>
        )}

        {isLoadingLibraryPreview && (
          <div role="status" onClick={(event) => event.stopPropagation()} style={{ position: 'fixed', inset: 0, zIndex: 10002, display: 'grid', placeItems: 'center', background: 'rgba(2,6,23,0.76)', color: '#e2e8f0', fontSize: '0.9rem' }}>
            Cargando archivo completo…
          </div>
        )}
      </div>
    </ModalErrorBoundary>
  );

  if (typeof document !== 'undefined') {
    return ReactDOM.createPortal(modalContent, document.body);
  }
  return modalContent;
};
