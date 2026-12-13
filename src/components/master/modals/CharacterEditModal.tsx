import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { X, Image as ImageIcon, Sparkles, Camera } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { Character } from '../../../types';
import { registerImmutableAsset, registerOptimizedAsset } from '../../../db';
import { AssetPickerModal } from '../../common/AssetPickerModal';
import { TokenCreatorModal } from '../../common/TokenCreatorModal';
import { ModalErrorBoundary } from '../../common/ModalErrorBoundary';
import { optimizeUploadedImage } from '../../../utils/imageOptimizer';
import { triggerHaptic } from '../../../utils/haptics';

interface CharacterEditModalProps {
  isOpen: boolean;
  charToEdit: Character | null;
  linkedSceneNames?: string[];
  onSave: (charData: Partial<Character>) => void;
  onClose: () => void;
}

const characterSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.'),
  roleOrTitle: z.string().trim().max(80, 'El rol no puede superar los 80 caracteres.'),
  defaultAvatarUrl: z.string().trim().min(1, 'Elegí un retrato para el personaje.'),
  bio: z.string().trim().max(1000, 'La biografía no puede superar los 1000 caracteres.'),
  maxHp: z.coerce.number().int('Los HP deben ser un número entero.').min(1, 'Los HP deben ser mayores que 0.'),
});

type CharacterFormValues = z.infer<typeof characterSchema>;

const emptyCharacterForm: CharacterFormValues = {
  name: '',
  roleOrTitle: '',
  defaultAvatarUrl: '',
  bio: '',
  maxHp: 30,
};

export const CharacterEditModal: React.FC<CharacterEditModalProps> = ({
  isOpen,
  charToEdit,
  linkedSceneNames = [],
  onSave,
  onClose,
}) => {
  const [showAssetPicker, setShowAssetPicker] = useState(false);
  const [showTokenCreator, setShowTokenCreator] = useState(false);
  const [isOptimizingGallery, setIsOptimizingGallery] = useState(false);
  const [keepGalleryOriginal, setKeepGalleryOriginal] = useState(true);
  const [galleryImportInfo, setGalleryImportInfo] = useState<{ message: string; warning: boolean } | null>(null);
  const quickGalleryRef = useRef<HTMLInputElement>(null);
  const {
    register,
    reset,
    setValue,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<CharacterFormValues>({
    resolver: zodResolver(characterSchema),
    defaultValues: emptyCharacterForm,
  });

  const avatarUrl = watch('defaultAvatarUrl');

  useEffect(() => {
    setKeepGalleryOriginal(true);
    setGalleryImportInfo(null);
    if (charToEdit) {
      reset({
        name: charToEdit.name,
        roleOrTitle: charToEdit.roleOrTitle,
        defaultAvatarUrl: charToEdit.defaultAvatarUrl,
        bio: charToEdit.bio || '',
        maxHp: charToEdit.maxHp || 30,
      });
    } else {
      reset(emptyCharacterForm);
    }
  }, [charToEdit, isOpen, reset]);

  if (!isOpen) return null;

  const handleQuickGalleryPick = async (file: File) => {
    setIsOptimizingGallery(true);
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    try {
      const optimized = await optimizeUploadedImage(file, 'character', { keepOriginal: keepGalleryOriginal });
      if (optimized?.dataUrl) {
        const wasDownscaled = Math.max(optimized.sourceDimensions.width, optimized.sourceDimensions.height)
          > Math.max(optimized.width, optimized.height);
        let stored: Awaited<ReturnType<typeof registerOptimizedAsset>> | null = null;
        try {
          stored = await registerOptimizedAsset({
            name: cleanName || watch('name') || 'Retrato de personaje',
            type: 'image',
            dataUrl: optimized.dataUrl,
            thumbnailUrl: optimized.thumbnailUrl,
            originalDataUrl: keepGalleryOriginal ? optimized.originalDataUrl : undefined,
            isOriginalFile: optimized.isOriginalFile,
            originalSize: optimized.originalSize,
            optimizedSize: optimized.optimizedSize,
            sourceDimensions: optimized.sourceDimensions,
            sha256: optimized.sha256,
            dimensions: { width: optimized.width, height: optimized.height },
          });
        } catch (error) {
          console.warn('No se pudo guardar el retrato en Mi Biblioteca:', error);
        }
        const selectedUrl = stored?.originalDataUrl
          || (stored?.isOriginalFile ? stored.dataUrl : undefined)
          || (keepGalleryOriginal ? optimized.originalDataUrl : undefined)
          || optimized.dataUrl;
        const originalWillBeUsed = Boolean(stored?.originalDataUrl || stored?.isOriginalFile || (keepGalleryOriginal && optimized.originalDataUrl) || optimized.isOriginalFile);
        const requestedOriginalWasNotKept = keepGalleryOriginal && !originalWillBeUsed;
        setValue(
          'defaultAvatarUrl',
          selectedUrl,
          { shouldValidate: true }
        );
        const qualityMessage = requestedOriginalWasNotKept
          ? `No se pudo conservar la fuente completa. El retrato usará la versión guardada a ${optimized.width}×${optimized.height} px.`
          : wasDownscaled && !originalWillBeUsed
          ? `El retrato se usará a ${optimized.width}×${optimized.height} px. Para usar la fuente completa, activá «Usar y conservar original completo» antes de cargarlo.`
          : originalWillBeUsed
          ? `El personaje usará la fuente completa (${optimized.sourceDimensions.width}×${optimized.sourceDimensions.height} px).`
          : `Retrato cargado a ${optimized.width}×${optimized.height} px.`;
        setGalleryImportInfo({
          warning: !stored || requestedOriginalWasNotKept || (wasDownscaled && !originalWillBeUsed),
          message: `${qualityMessage} ${stored ? 'Disponible en Mi Biblioteca.' : 'No se pudo guardar en Mi Biblioteca; el retrato sigue aplicado en la ficha.'}`,
        });
        if (!watch('name') && cleanName) {
          setValue('name', cleanName, { shouldValidate: true });
        }
        triggerHaptic('confirm');
        setIsOptimizingGallery(false);
        return;
      }
    } catch {
      // Fallback to FileReader
    }

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string' && reader.result) {
        const rawDataUrl = String(reader.result);
        let stored: Awaited<ReturnType<typeof registerImmutableAsset>> | null = null;
        try {
          stored = await registerImmutableAsset(cleanName || watch('name') || 'Retrato de personaje', 'image', rawDataUrl);
        } catch (error) {
          console.warn('No se pudo guardar el retrato en Mi Biblioteca:', error);
        }
        setValue('defaultAvatarUrl', stored?.dataUrl || rawDataUrl, { shouldValidate: true });
        setGalleryImportInfo({
          message: stored ? 'Se usó el archivo original completo y quedó disponible en Mi Biblioteca.' : 'Se usó el archivo original completo; no se pudo guardar en Mi Biblioteca.',
          warning: !stored,
        });
        if (!watch('name') && cleanName) {
          setValue('name', cleanName, { shouldValidate: true });
        }
        triggerHaptic('confirm');
      }
      setIsOptimizingGallery(false);
    };
    reader.onerror = () => setIsOptimizingGallery(false);
    reader.readAsDataURL(file);
  };

  const onSubmit = (data: CharacterFormValues) => {
    onSave(data);
    onClose();
  };

  const modalContent = (
    <ModalErrorBoundary modalTitle={charToEdit ? 'Editar Personaje / NPC' : 'Nuevo Personaje / NPC'} onClose={onClose}>
      <div className="modal-overlay character-edit-overlay" onClick={onClose} style={{ zIndex: 9999 }}>
        <div className="modal-content character-edit-modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>{charToEdit ? 'Editar Personaje / NPC' : 'Nuevo Personaje / NPC'}</h2>
            <button className="modal-close" onClick={onClose}>
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="master-form" noValidate>
            {charToEdit && linkedSceneNames.length > 0 && (
              <div role="note" style={{ marginBottom: '12px', padding: '9px 11px', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '8px', background: 'rgba(245,158,11,0.08)', color: '#fde68a', fontSize: '0.76rem', lineHeight: 1.45 }}>
                Esta ficha aparece en {linkedSceneNames.length} escenas. Cada escena conserva su propia composición; los cambios de nombre o retrato no se aplican automáticamente a esas escenas.
              </div>
            )}
            <label>Nombre del Personaje</label>
            <input
              type="text"
              {...register('name')}
              placeholder="ej: Lyra Sombraverde, Lord Valerius"
              className="master-input"
            />
            {errors.name && <span className="form-field-error">{errors.name.message}</span>}

            <div className="form-grid-2">
              <div>
                <label>Rol o Título</label>
                <input
                  type="text"
                  {...register('roleOrTitle')}
                  placeholder="ej: Pícara Élfica, Comerciante"
                  className="master-input"
                />
                {errors.roleOrTitle && <span className="form-field-error">{errors.roleOrTitle.message}</span>}
              </div>
              <div>
                <label>Puntos de Golpe Máximos (HP)</label>
                <input
                  type="number"
                  min={1}
                  {...register('maxHp', { valueAsNumber: true })}
                  className="master-input"
                />
                {errors.maxHp && <span className="form-field-error">{errors.maxHp.message}</span>}
              </div>
            </div>

            <label>Avatar / Retrato del Personaje</label>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: '#090d16',
                  border: '2px solid rgba(245, 158, 11, 0.4)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <ImageIcon size={22} className="text-amber-400" />
                )}
              </div>

              <input
                ref={quickGalleryRef}
                type="file"
                accept="image/*"
                data-testid="char-edit-quick-gallery-input"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleQuickGalleryPick(file);
                  }
                  e.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                data-testid="char-edit-quick-gallery-btn"
                disabled={isOptimizingGallery}
                onClick={() => {
                  triggerHaptic('light');
                  quickGalleryRef.current?.click();
                }}
                style={{
                  background: 'rgba(56, 189, 248, 0.16)',
                  border: '1px solid rgba(56, 189, 248, 0.45)',
                  color: '#bae6fd',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: isOptimizingGallery ? 'wait' : 'pointer',
                }}
                title="Elegir retrato directo desde tu galería o dispositivo"
              >
                <Camera size={15} />
                <span>{isOptimizingGallery ? 'Procesando…' : 'Galería'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAssetPicker(true)}
                style={{
                  background: 'linear-gradient(135deg, #d97706, #b45309)',
                  border: 'none',
                  color: '#fff',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                }}
              >
                <ImageIcon size={16} />
                <span>{avatarUrl ? 'Cambiar' : 'Biblioteca / URL'}</span>
              </button>

              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setShowTokenCreator(true)}
                  style={{
                    background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                    border: '1px solid #38bdf8',
                    color: '#fff',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                  title="Ajustar y recortar como ficha o token circular"
                >
                  <Sparkles size={16} />
                  <span>Crear Token</span>
                </button>
              )}
            </div>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', margin: '-6px 0 10px', color: '#cbd5e1', fontSize: '0.72rem', lineHeight: 1.4, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={keepGalleryOriginal}
                disabled={isOptimizingGallery}
                onChange={(event) => setKeepGalleryOriginal(event.target.checked)}
                style={{ marginTop: '2px', accentColor: '#38bdf8' }}
              />
              <span>Usar y conservar original completo al cargar desde Galería (puede ocupar más espacio).</span>
            </label>
            {galleryImportInfo && (
              <div
                role="status"
                style={{
                  margin: '0 0 14px',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: galleryImportInfo.warning ? '1px solid rgba(251,191,36,0.38)' : '1px solid rgba(52,211,153,0.32)',
                  background: galleryImportInfo.warning ? 'rgba(245,158,11,0.08)' : 'rgba(16,185,129,0.08)',
                  color: galleryImportInfo.warning ? '#fde68a' : '#a7f3d0',
                  fontSize: '0.72rem',
                  lineHeight: 1.45,
                }}
              >
                {galleryImportInfo.message}
              </div>
            )}

            <label>Biografía o Notas</label>
            <textarea
              rows={3}
              {...register('bio')}
              placeholder="Historia, secretos, motivaciones..."
              className="master-input textarea"
            />
            {errors.bio && <span className="form-field-error">{errors.bio.message}</span>}

            <input type="hidden" {...register('defaultAvatarUrl')} />
            {errors.defaultAvatarUrl && <span className="form-field-error">{errors.defaultAvatarUrl.message}</span>}

            <button type="submit" className="btn-primary full">
              {charToEdit ? 'Guardar Cambios' : 'Crear Ficha de NPC'}
            </button>
          </form>
        </div>

        {/* Submodales desacoplados de modal-content */}
        <AssetPickerModal
          isOpen={showAssetPicker}
          mode="character"
          currentUrl={avatarUrl}
          onSelectAsset={(asset) => {
            setValue('defaultAvatarUrl', asset.url, { shouldValidate: true });
            if (!watch('name')) setValue('name', asset.name, { shouldValidate: true });
            setShowAssetPicker(false);
          }}
          onClose={() => setShowAssetPicker(false)}
        />

        <TokenCreatorModal
          isOpen={showTokenCreator}
          initialImageUrl={avatarUrl}
          onSaveToken={(tokenUrl) => {
            setValue('defaultAvatarUrl', tokenUrl, { shouldValidate: true });
            setShowTokenCreator(false);
          }}
          onClose={() => setShowTokenCreator(false)}
        />
      </div>
    </ModalErrorBoundary>
  );

  if (typeof document !== 'undefined') {
    return ReactDOM.createPortal(modalContent, document.body);
  }
  return modalContent;
};
