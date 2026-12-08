import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { GlobalConfirmDialog } from './GlobalConfirmDialog';
import { confirmDialog, promptDialog, useConfirmDialogStore } from './confirmDialogStore';
import { backButtonStack } from '../../services/backButtonStack';

afterEach(() => {
  cleanup();
  backButtonStack.clear();
  useConfirmDialogStore.setState({ active: null, hostMounted: false });
});

describe('GlobalConfirmDialog & imperative helpers', () => {
  it('resolves true when user clicks Confirm and false when user clicks Cancel', async () => {
    render(<GlobalConfirmDialog />);

    let resultPromise!: Promise<boolean>;
    act(() => {
      resultPromise = confirmDialog({
        title: 'Eliminar escena',
        message: '¿Seguro que querés eliminar la taberna?',
        confirmLabel: 'Eliminar',
        cancelLabel: 'Cancelar',
      });
    });

    expect(screen.getByText('Eliminar escena')).toBeTruthy();
    expect(screen.getByText('¿Seguro que querés eliminar la taberna?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    await expect(resultPromise).resolves.toBe(true);

    let cancelPromise!: Promise<boolean>;
    act(() => {
      cancelPromise = confirmDialog({
        title: 'Salir',
        message: '¿Volver al inicio?',
        confirmLabel: 'Salir',
        cancelLabel: 'Quedarme',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Quedarme' }));
    await expect(cancelPromise).resolves.toBe(false);
  });

  it('cancels active dialog safely via Android backButtonStack', async () => {
    render(<GlobalConfirmDialog />);

    let resultPromise!: Promise<boolean>;
    act(() => {
      resultPromise = confirmDialog({
        title: 'Salir de la Mesa',
        message: '¿Deseas salir?',
      });
    });

    expect(screen.getByText('Salir de la Mesa')).toBeTruthy();

    act(() => {
      const consumed = backButtonStack.dispatchBack();
      expect(consumed).toBe(true);
    });

    await expect(resultPromise).resolves.toBe(false);
  });

  it('promptDialog returns edited value on submit and null on cancel', async () => {
    render(<GlobalConfirmDialog />);

    let promptPromise!: Promise<string | null>;
    act(() => {
      promptPromise = promptDialog({
        title: 'Corregir revelación',
        message: 'Motivo:',
        defaultValue: 'Inicial',
        confirmLabel: 'Guardar',
      });
    });

    const input = screen.getByDisplayValue('Inicial') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Dato corregido' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await expect(promptPromise).resolves.toBe('Dato corregido');

    let cancelPrompt!: Promise<string | null>;
    act(() => {
      cancelPrompt = promptDialog({
        title: 'Motivo',
        cancelLabel: 'Cancelar',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await expect(cancelPrompt).resolves.toBeNull();
  });
});
