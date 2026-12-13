/**
 * Utilidades para la optimización de imágenes en cliente (Android y Web).
 * Adapta resoluciones según el tipo de recurso (fondo, personaje, prop),
 * genera miniaturas para listas/bibliotecas y calcula hash SHA-256 para deduplicación.
 */

export interface OptimizeImageOptions {
  keepOriginal?: boolean;
  maxDimension?: number;
  quality?: number;
}

import { isDataSaverEnabled } from '../services/syncAssetDeduplicator';

export interface OptimizedImageResult {
  dataUrl: string;
  thumbnailUrl: string;
  originalDataUrl?: string;
  /** `dataUrl` is byte-for-byte the uploaded source, without resize or re-encoding. */
  isOriginalFile: boolean;
  originalSize: number;
  optimizedSize: number;
  sourceDimensions: { width: number; height: number };
  width: number;
  height: number;
  format: 'webp' | 'png' | 'jpeg';
  sha256: string;
}

/**
 * Calcula el hash SHA-256 de un ArrayBuffer o string para deduplicación por contenido.
 */
export async function calculateSha256(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback simple si crypto.subtle no estuviera disponible en entornos limitados
  let hash = 0;
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) {
    hash = ((hash << 5) - hash + bytes[i]) | 0;
  }
  return Math.abs(hash).toString(16);
}

/**
 * Convierte un Blob o File a ArrayBuffer.
 */
function fileToArrayBuffer(file: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Carga una imagen de forma segura en un elemento HTMLImageElement.
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error('No se pudo decodificar la imagen: ' + e));
    img.src = src;
  });
}

/**
 * Verifica si un lienzo Canvas contiene píxeles con transparencia (canal alfa < 255).
 */
function hasAlphaChannel(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const sampleWidth = Math.min(width, 32);
    const sampleHeight = Math.min(height, 32);
    const xSamples = Array.from(new Set([0, Math.floor((width - sampleWidth) / 2), width - sampleWidth]));
    const ySamples = Array.from(new Set([0, Math.floor((height - sampleHeight) / 2), height - sampleHeight]));
    for (const y of ySamples) {
      for (const x of xSamples) {
        const imageData = ctx.getImageData(x, y, sampleWidth, sampleHeight).data;
        for (let i = 3; i < imageData.length; i += 4) {
          if (imageData[i] < 250) return true;
        }
      }
    }
  } catch {
    // Si hay error de seguridad o contexto, asumimos falso
  }
  return false;
}

/**
 * Optimiza una imagen subida según su rol esperado preservando alta nitidez:
 * - 'background': máx 2560px lado mayor proporcional (sin recortar mapas cuadrados/altos ni agrandar menores), calidad ~92%
 * - 'character' | 'prop': máx 2048px lado mayor proporcional, preservando alfa en WebP/PNG ~94%
 * - Pass-through sin pérdida: si la imagen ya cumple el límite de tamaño y pesa <= 2.5 MB (fondos) o <= 1.5 MB (PJ/props)
 *   en PNG/JPG/WebP, se conservan los bytes originales intactos (0% degradación por recompresión).
 */
export function computeOptimizedImageDimensions(
  naturalWidth: number,
  naturalHeight: number,
  role: 'background' | 'character' | 'prop' = 'background',
  maxDimensionOverride?: number
): { width: number; height: number; wasResized: boolean } {
  const maxAllowedSide =
    maxDimensionOverride || (role === 'background' ? 2560 : 2048);
  const maxSide = Math.max(naturalWidth, naturalHeight);
  if (maxSide > maxAllowedSide) {
    const scale = maxAllowedSide / maxSide;
    return {
      width: Math.max(1, Math.round(naturalWidth * scale)),
      height: Math.max(1, Math.round(naturalHeight * scale)),
      wasResized: true,
    };
  }
  return { width: naturalWidth, height: naturalHeight, wasResized: false };
}

export async function optimizeUploadedImage(
  file: File | Blob,
  role: 'background' | 'character' | 'prop' = 'background',
  options: OptimizeImageOptions = {}
): Promise<OptimizedImageResult> {
  // Comprobar formato HEIC no soportado directamente en navegadores
  const fileName = file instanceof File ? file.name.toLowerCase() : '';
  const fileType = file.type.toLowerCase();
  if (fileName.endsWith('.heic') || fileName.endsWith('.heif') || fileType.includes('heic') || fileType.includes('heif')) {
    throw new Error('El formato HEIC/HEIF de Apple no es compatible directamente. Por favor expórtalo como JPG o PNG desde Fotos.');
  }

  const rawBuffer = await fileToArrayBuffer(file);
  const sha256 = await calculateSha256(rawBuffer);
  const originalSize = file.size;

  // Convertir a DataURL temporal para cargar en Image
  const tempUrl = URL.createObjectURL(file);
  let img: HTMLImageElement;
  try {
    img = await loadImage(tempUrl);
  } finally {
    URL.revokeObjectURL(tempUrl);
  }

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;

  // Calcular dimensiones según rol acordado (máximo lado mayor sin aplastar mapas cuadrados o altos)
  const dataSaver = isDataSaverEnabled();
  const effectiveMaxDimension =
    options.maxDimension || (dataSaver ? (role === 'background' ? 1280 : 1024) : undefined);
  const { width: targetWidth, height: targetHeight, wasResized } = computeOptimizedImageDimensions(
    naturalWidth,
    naturalHeight,
    role,
    effectiveMaxDimension
  );

  // Pass-through sin pérdida para imágenes ya nítidas y livianas (evita recompresión generacional)
  const passThroughByteLimit = dataSaver
    ? 250 * 1024
    : role === 'background'
    ? 2.5 * 1024 * 1024
    : 1.5 * 1024 * 1024;
  const isWebNativeImage =
    fileType === 'image/png' ||
    fileType === 'image/jpeg' ||
    fileType === 'image/jpg' ||
    fileType === 'image/webp';
  const shouldPassThroughOriginal =
    !wasResized && isWebNativeImage && originalSize > 0 && originalSize <= passThroughByteLimit;

  let format: 'webp' | 'png' | 'jpeg' = 'webp';
  let dataUrl = '';
  let optimizedSize = originalSize;
  let isAlpha = fileType === 'image/png' || fileType === 'image/webp';

  if (shouldPassThroughOriginal) {
    const reader = new FileReader();
    dataUrl = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('No se pudo leer la imagen original.'));
      reader.readAsDataURL(file);
    });
    format = fileType === 'image/png' ? 'png' : fileType === 'image/webp' ? 'webp' : 'jpeg';
    optimizedSize = originalSize;
  } else {
    // Renderizar a Canvas principal solo cuando hay que reducir resolución o comprimir archivos muy pesados
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('No se pudo inicializar el contexto 2D para optimizar la imagen.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    isAlpha = hasAlphaChannel(ctx, targetWidth, targetHeight);
    const quality = options.quality || (dataSaver ? 0.78 : role === 'background' ? 0.92 : 0.94);

    dataUrl = canvas.toDataURL('image/webp', quality);
    if (!dataUrl.startsWith('data:image/webp')) {
      if (isAlpha) {
        format = 'png';
        dataUrl = canvas.toDataURL('image/png');
      } else {
        format = 'jpeg';
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
    } else {
      format = 'webp';
    }

    const base64Content = dataUrl.split(',')[1] || '';
    optimizedSize = Math.round((base64Content.length * 3) / 4);
  }

  // Generar miniatura independiente nítida (240×240 máx manteniendo proporción)
  const thumbSize = 240;
  const thumbScale = Math.min(thumbSize / naturalWidth, thumbSize / naturalHeight);
  const thumbWidth = Math.max(1, Math.round(naturalWidth * thumbScale));
  const thumbHeight = Math.max(1, Math.round(naturalHeight * thumbScale));

  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = thumbWidth;
  thumbCanvas.height = thumbHeight;
  const thumbCtx = thumbCanvas.getContext('2d', { alpha: true });
  let thumbnailUrl = dataUrl;

  if (thumbCtx) {
    thumbCtx.imageSmoothingEnabled = true;
    thumbCtx.imageSmoothingQuality = 'high';
    thumbCtx.drawImage(img, 0, 0, thumbWidth, thumbHeight);
    const thumbData = thumbCanvas.toDataURL('image/webp', 0.85);
    if (thumbData.startsWith('data:image/webp')) {
      thumbnailUrl = thumbData;
    } else {
      thumbnailUrl = thumbCanvas.toDataURL(isAlpha ? 'image/png' : 'image/jpeg', 0.85);
    }
  }

  // Leer original DataURL solo si el usuario pidió conservarlo explícitamente
  let originalDataUrl: string | undefined = undefined;
  if (options.keepOriginal && !shouldPassThroughOriginal) {
    const originalReader = new FileReader();
    originalDataUrl = await new Promise((resolve) => {
      originalReader.onload = () => resolve(originalReader.result as string);
      originalReader.onerror = () => resolve(undefined);
      originalReader.readAsDataURL(file);
    });
  }

  return {
    dataUrl,
    thumbnailUrl,
    originalDataUrl,
    isOriginalFile: shouldPassThroughOriginal,
    originalSize,
    optimizedSize,
    sourceDimensions: { width: naturalWidth, height: naturalHeight },
    width: targetWidth,
    height: targetHeight,
    format,
    sha256,
  };
}

/**
 * Formatea tamaños en bytes a una representación legible (ej: "2.4 MB", "340 KB").
 */
export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export const optimizeImage = optimizeUploadedImage;
