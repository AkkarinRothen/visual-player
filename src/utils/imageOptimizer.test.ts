import { describe, it, expect } from 'vitest';
import {
  calculateSha256,
  computeOptimizedImageDimensions,
  formatBytes,
  optimizeUploadedImage,
} from './imageOptimizer';

describe('imageOptimizer', () => {
  it('calcula hash SHA-256 consistente para deduplicación por contenido', async () => {
    const encoder = new TextEncoder();
    const buffer1 = encoder.encode('archivo_imagen_prueba').buffer;
    const buffer2 = encoder.encode('archivo_imagen_prueba').buffer;
    const buffer3 = encoder.encode('otra_imagen').buffer;

    const hash1 = await calculateSha256(buffer1);
    const hash2 = await calculateSha256(buffer2);
    const hash3 = await calculateSha256(buffer3);

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);
    expect(hash1.length).toBe(64);
  });

  it('formatea tamaños de bytes a representaciones legibles', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.5 MB');
    expect(formatBytes(500)).toBe('500 B');
  });

  it('detecta y rechaza archivos con formato HEIC/HEIF de Apple con mensaje instructivo', async () => {
    const fakeHeicFile = new File(['fake-bytes'], 'foto_vacaciones.heic', { type: 'image/heic' });
    await expect(optimizeUploadedImage(fakeHeicFile, 'character')).rejects.toThrow(
      /El formato HEIC\/HEIF de Apple no es compatible directamente/
    );
  });

  it('preserva alta resolución en mapas cuadrados y altos (hasta 2560px) y personajes (hasta 2048px)', () => {
    // Mapa cuadrado 2048x2048 no debe reducirse a 1080x1080
    expect(computeOptimizedImageDimensions(2048, 2048, 'background')).toEqual({
      width: 2048,
      height: 2048,
      wasResized: false,
    });
    // Mapa 4K 4096x2048 se escala proporcionalmente a 2560x1280
    expect(computeOptimizedImageDimensions(4096, 2048, 'background')).toEqual({
      width: 2560,
      height: 1280,
      wasResized: true,
    });
    // Personaje 1800x2000 se conserva intacto
    expect(computeOptimizedImageDimensions(1800, 2000, 'character')).toEqual({
      width: 1800,
      height: 2000,
      wasResized: false,
    });
  });
});
