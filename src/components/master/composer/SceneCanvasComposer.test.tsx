import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Campaign, Scene } from '../../../types';
import { SceneCanvasComposer } from './SceneCanvasComposer';

vi.mock('../../../db', () => ({ db: { campaigns: { put: vi.fn() }, settings: { put: vi.fn(async () => {}), delete: vi.fn(async () => {}) } } }));
vi.mock('../../common/AssetPickerModal', () => ({ AssetPickerModal: () => null }));
vi.mock('../workshop/TransferSceneModal', () => ({
  TransferSceneModal: ({ isOpen, scene, onOpenSession }: { isOpen: boolean; scene: Scene; onOpenSession?: (id: string) => void }) =>
    isOpen ? <button onClick={() => onOpenSession?.('sess-1')}>Trasladar {scene.name} ({scene.props?.length})</button> : null,
}));

const character = (id: string, name: string) => ({ id, name, defaultAvatarUrl: `${id}.png` });
const baseScene: Scene = {
  id: 'bosque',
  name: 'Bosque',
  backgroundUrl: 'bosque.png',
  suggestedNpcIds: ['eldrin', 'morwen'],
  focalPoint: { x: 30, y: 40 },
  zoom: 1.4,
  props: [{ id: 'p1', name: 'Cofre', assetUrl: 'cofre.png', normalizedX: 50, normalizedY: 50, scale: 1, zIndex: 3 }] as Scene['props'],
};

const setup = (scene: Scene | null = baseScene) => {
  const campaign: Campaign = {
    id: 'camp', title: 'Campaña', createdAt: 0,
    scenes: scene ? [scene] : [],
    characters: [character('eldrin', 'Eldrin'), character('morwen', 'Morwen'), character('gromm', 'Gromm')] as Campaign['characters'],
  };
  const onSaveScene = vi.fn<(scene: Scene) => Promise<void>>(async () => {});
  const onOpenSession = vi.fn();
  const onClose = vi.fn();
  const view = render(<SceneCanvasComposer campaign={campaign} initialScene={scene} onSaveScene={onSaveScene} onClose={onClose} onOpenSession={onOpenSession} />);
  const stage = screen.getByTestId('composer-stage');
  stage.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 500, right: 1000, bottom: 500, x: 0, y: 0, toJSON: () => ({}) });
  const figures = () => [...stage.querySelectorAll<HTMLElement>('[data-character-id]')];
  const drag = (target: HTMLElement, dx: number, dy: number) => {
    fireEvent.mouseDown(target, { clientX: 100, clientY: 100 });
    fireEvent.mouseMove(stage, { clientX: 100 + dx, clientY: 100 + dy });
    fireEvent.mouseUp(stage);
  };
  const save = async () => {
    await act(async () => { fireEvent.click(screen.getByTitle(/Guardar escena permanentemente/)); });
    return onSaveScene.mock.lastCall![0];
  };
  return { view, stage, figures, drag, save, onSaveScene, onOpenSession, onClose };
};

describe('SceneCanvasComposer', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('muestra los personajes sugeridos y guardar sin cambios no los borra', async () => {
    const { figures, save } = setup();
    expect(figures()).toHaveLength(2);
    const saved = await save();
    expect(saved.suggestedNpcIds).toEqual(['eldrin', 'morwen']);
    expect(saved.activeCharacters).toBeUndefined();
  });

  it('conserva lo que el lienzo no edita: imágenes y encuadre', async () => {
    const saved = await setup().save();
    expect(saved.props).toHaveLength(1);
    expect(saved.defaultCamera).toBeUndefined();
    expect(saved).toMatchObject({ focalPoint: { x: 30, y: 40 }, zoom: 1.4 });
  });

  it('guarda las figuras en la escala de la Mesa: % desde la izquierda y % desde el suelo', async () => {
    const { figures, drag, save } = setup();
    drag(figures()[0], 100, -100);
    const saved = await save();
    expect(saved.activeCharacters).toHaveLength(2);
    expect(saved.activeCharacters![0]).toMatchObject({ name: 'Eldrin', normalizedX: 50, normalizedY: 20 });
  });

  it('abre en su lugar las figuras colocadas en el Estudio y las del lienzo anterior', () => {
    const figure = { characterId: 'eldrin', name: 'Eldrin', avatarUrl: 'e.png', position: 'left' as const, isSpeaking: false };
    const { figures } = setup({
      ...baseScene,
      activeCharacters: [
        { ...figure, id: 'estudio', normalizedX: 70, normalizedY: 10 },
        { ...figure, id: 'lienzo', normalizedX: 0.55, normalizedY: 0.75 },
      ],
    });
    expect(figures().map((item) => [item.style.left, item.style.bottom])).toEqual([['70%', '10%'], ['55%', '25%']]);
  });

  it('traer una figura adelante cambia la capa que usa la Mesa', async () => {
    const { figures, save } = setup();
    fireEvent.mouseDown(figures()[0]);
    fireEvent.click(screen.getByText('Adelante'));
    const saved = await save();
    const [back, front] = saved.activeCharacters!;
    expect([back.name, front.name]).toEqual(['Morwen', 'Eldrin']);
    expect(front.zIndex!).toBeGreaterThan(back.zIndex!);
  });

  it('guarda el ajuste del fondo', async () => {
    const { stage, drag, save } = setup();
    fireEvent.click(screen.getByText('Ajustar Fondo'));
    drag(stage, 100, 25);
    expect((await save()).backgroundOffset).toEqual({ x: 10, y: 5 });
  });

  it('abrir y cerrar sin cambios no deja un borrador para recuperar', async () => {
    vi.useFakeTimers();
    setup();
    act(() => { vi.advanceTimersByTime(2000); });
    vi.useRealTimers();
    expect(Object.keys(localStorage)).toHaveLength(0);
  });

  it('«Añadir a preparación» queda sobre la barra de modos, guarda y abre el traslado', async () => {
    const { view, onSaveScene, onOpenSession, onClose } = setup();
    expect(Number(view.container.querySelector('header')!.style.zIndex)).toBeGreaterThan(95);
    fireEvent.click(screen.getByTitle('Más acciones de la escena'));
    fireEvent.click(screen.getByText('Añadir a preparación'));
    const transfer = await waitFor(() => screen.getByText(/Trasladar Bosque \(1\)/));
    expect(onSaveScene).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(transfer);
    expect(onOpenSession).toHaveBeenCalledWith('sess-1', 'bosque');
  });

  it('una escena nueva conserva su identificador aunque se guarde dos veces', async () => {
    const { save } = setup({ ...baseScene });
    const first = await save();
    expect((await save()).id).toBe(first.id);
  });
});
