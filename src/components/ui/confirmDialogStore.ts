import { create } from 'zustand';

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

export interface PromptDialogOptions {
  title: string;
  message?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

type ActiveDialogRequest =
  | {
      kind: 'confirm';
      title: string;
      message: string;
      confirmLabel: string;
      cancelLabel: string;
      tone: 'danger' | 'primary';
      resolve: (confirmed: boolean) => void;
    }
  | {
      kind: 'prompt';
      title: string;
      message: string;
      defaultValue: string;
      placeholder: string;
      confirmLabel: string;
      cancelLabel: string;
      resolve: (value: string | null) => void;
    };

interface ConfirmDialogStoreState {
  hostMounted: boolean;
  active: ActiveDialogRequest | null;
  setHostMounted: (mounted: boolean) => void;
  openConfirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  openPrompt: (options: PromptDialogOptions) => Promise<string | null>;
  resolveActive: (result: boolean | string | null) => void;
}

export const useConfirmDialogStore = create<ConfirmDialogStoreState>((set, get) => ({
  hostMounted: false,
  active: null,

  setHostMounted: (mounted) => set({ hostMounted: mounted }),

  openConfirm: (options) => {
    const state = get();
    if (!state.hostMounted && typeof window !== 'undefined' && typeof window.confirm === 'function') {
      return Promise.resolve(window.confirm(options.message));
    }

    // Cancel any previously pending request cleanly before opening the next one
    if (state.active) {
      state.resolveActive(state.active.kind === 'confirm' ? false : null);
    }

    return new Promise<boolean>((resolve) => {
      set({
        active: {
          kind: 'confirm',
          title: options.title || 'Confirmar acción',
          message: options.message,
          confirmLabel: options.confirmLabel || 'Confirmar',
          cancelLabel: options.cancelLabel || 'Cancelar',
          tone: options.tone || 'danger',
          resolve,
        },
      });
    });
  },

  openPrompt: (options) => {
    const state = get();
    if (!state.hostMounted && typeof window !== 'undefined' && typeof window.prompt === 'function') {
      return Promise.resolve(window.prompt(options.message || options.title, options.defaultValue ?? ''));
    }

    if (state.active) {
      state.resolveActive(state.active.kind === 'confirm' ? false : null);
    }

    return new Promise<string | null>((resolve) => {
      set({
        active: {
          kind: 'prompt',
          title: options.title,
          message: options.message || '',
          defaultValue: options.defaultValue ?? '',
          placeholder: options.placeholder || '',
          confirmLabel: options.confirmLabel || 'Aceptar',
          cancelLabel: options.cancelLabel || 'Cancelar',
          resolve,
        },
      });
    });
  },

  resolveActive: (result) => {
    const current = get().active;
    if (!current) return;
    set({ active: null });
    if (current.kind === 'confirm') {
      current.resolve(Boolean(result));
    } else {
      current.resolve(typeof result === 'string' ? result : null);
    }
  },
}));

/**
 * Accessible Radix confirmation dialog (async replacement for window.confirm).
 * Falls back to window.confirm only when rendered outside VisualProviders (e.g. isolated unit tests).
 */
export function confirmDialog(options: ConfirmDialogOptions | string): Promise<boolean> {
  const normalized: ConfirmDialogOptions =
    typeof options === 'string' ? { message: options } : options;
  return useConfirmDialogStore.getState().openConfirm(normalized);
}

/**
 * Accessible Radix text prompt dialog (async replacement for window.prompt).
 * Falls back to window.prompt only when rendered outside VisualProviders (e.g. isolated unit tests).
 */
export function promptDialog(options: PromptDialogOptions): Promise<string | null> {
  return useConfirmDialogStore.getState().openPrompt(options);
}
