import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Character, Scene } from '../../types';
import { backButtonStack } from '../../services/backButtonStack';
import { ScenePickerDialog, type ScenePickerDialogProps } from './ScenePickerDialog';

const scenes = [
  { id: 'taberna', name: 'Taberna del Dragón', backgroundUrl: 't.png', suggestedNpcIds: ['gromm'] },
  { id: 'bosque', name: 'Bosque', subtitle: 'Niebla eterna', backgroundUrl: 'b.png', props: [{ id: 'p', name: 'Cofre' }] },
  { id: 'ruinas', name: 'Ruinas', backgroundUrl: 'r.png' },
] as Scene[];

const setup = (props: Partial<ScenePickerDialogProps> = {}) => {
  const handlers = { onOpenChange: vi.fn(), onLaunchScene: vi.fn(), onPrepareScene: vi.fn() };
  render(
    <ScenePickerDialog
      open
      scenes={scenes}
      campaignCharacters={[{ id: 'gromm', name: 'Gromm' }] as Character[]}
      activeSceneId="taberna"
      {...handlers}
      {...props}
    />
  );
  const names = () => screen.getAllByRole('listitem').map((item) => item.querySelector('strong')!.textContent);
  const search = (text: string) => fireEvent.change(screen.getByLabelText('Buscar escena'), { target: { value: text } });
  return { ...handlers, names, search };
};

describe('ScenePickerDialog', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('lanza la escena elegida y se cierra; la activa no se puede volver a lanzar', () => {
    const { onLaunchScene, onOpenChange } = setup();
    expect(screen.getByRole('button', { name: 'Lanzar: Taberna del Dragón' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Lanzar: Bosque' }));
    expect(onLaunchScene).toHaveBeenCalledWith(scenes[1]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('busca sin acentos y también por personaje, imagen o varias palabras', () => {
    const { search, names } = setup();
    search('dragon');
    expect(names()).toEqual(['Taberna del Dragón']);
    search('gromm');
    expect(names()).toEqual(['Taberna del Dragón']);
    search('cofre bosque');
    expect(names()).toEqual(['Bosque']);
    search('nada');
    expect(screen.getByText(/No hay escenas que coincidan/)).toBeDefined();
  });

  it('pone las favoritas primero, permite ver solo esas y las recuerda', () => {
    const { names } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar Ruinas como favorita' }));
    expect(names()[0]).toBe('Ruinas');
    expect(JSON.parse(localStorage.getItem('vp_pinned_scene_ids')!)).toEqual(['ruinas']);
    fireEvent.click(screen.getByRole('button', { name: /Favoritas/ }));
    expect(names()).toEqual(['Ruinas']);
  });

  it('en Preparación avisa que la Mesa no cambia', () => {
    setup({ isStaging: true });
    expect(screen.getByText(/la Mesa no cambia hasta que publiques/)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Al borrador: Bosque' })).toBeDefined();
  });

  it('el botón Atrás de Android cierra el selector', () => {
    const { onOpenChange } = setup();
    expect(backButtonStack.dispatchBack()).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
