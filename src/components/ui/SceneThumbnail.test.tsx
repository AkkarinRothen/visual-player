import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { getThumbnailKey } from '../../services/sceneThumbnails';
import { SceneThumbnail } from './SceneThumbnail';

const photo = (seed: string) => `data:image/jpeg;base64,${seed.repeat(80_000)}`;

describe('SceneThumbnail', () => {
  afterEach(() => {
    cleanup();

  });

  it('usa el original si ya es liviano, un dibujo o un enlace', () => {
    for (const src of ['https://ejemplo.test/mapa.png', 'data:image/png;base64,AAAA', `data:image/svg+xml,${'x'.repeat(90_000)}`]) {
      render(<SceneThumbnail src={src} alt="mapa" />);
      expect(screen.getByAltText('mapa').getAttribute('src')).toBe(src);
      cleanup();
    }
  });

  it('una foto pesada no se pone en la lista mientras se reduce, y si no se puede reducir se ve igual', async () => {
    const src = photo('B');
    render(<SceneThumbnail src={src} alt="mapa" />);
    const image = screen.getByAltText('mapa');
    expect(image.getAttribute('src')!.length).toBeLessThan(200);
    await waitFor(() => expect(image.getAttribute('src')).toBe(src));
  });

  it('sin imagen muestra la de reemplazo', () => {
    render(<SceneThumbnail fallbackSrc="vacio.png" alt="mapa" />);
    expect(screen.getByAltText('mapa').getAttribute('src')).toBe('vacio.png');
  });

  it('distingue fotos del mismo tamaño', () => {
    expect(getThumbnailKey(photo('B'))).not.toBe(getThumbnailKey(photo('C')));
    expect(getThumbnailKey(photo('B'))).toBe(getThumbnailKey(photo('B')));
  });
});
