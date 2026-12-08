import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import { backButtonStack } from '../../services/backButtonStack';
import { useConfirmDialogStore } from './confirmDialogStore';

export const GlobalConfirmDialog: React.FC = () => {
  const active = useConfirmDialogStore((s) => s.active);
  const setHostMounted = useConfirmDialogStore((s) => s.setHostMounted);
  const resolveActive = useConfirmDialogStore((s) => s.resolveActive);

  useEffect(() => {
    setHostMounted(true);
    return () => {
      setHostMounted(false);
    };
  }, [setHostMounted]);

  useEffect(() => {
    if (!active) return;
    return backButtonStack.register({
      id: 'global-confirm-dialog',
      priority: 'modal',
      handleBack: () => {
        resolveActive(active.kind === 'confirm' ? false : null);
        return true;
      },
    });
  }, [active, resolveActive]);

  if (!active) {
    return null;
  }

  return <GlobalConfirmDialogContent />;
};

const GlobalConfirmDialogContent: React.FC = () => {
  const active = useConfirmDialogStore((s) => s.active);
  const resolveActive = useConfirmDialogStore((s) => s.resolveActive);
  const [inputValue, setInputValue] = useState<string>(() =>
    active?.kind === 'prompt' ? active.defaultValue : ''
  );

  if (!active) return null;

  const handleCancel = () => {
    resolveActive(active.kind === 'confirm' ? false : null);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (active.kind === 'confirm') {
      resolveActive(true);
    } else {
      resolveActive(inputValue);
    }
  };

  const isDanger = active.kind === 'confirm' && active.tone === 'danger';

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) handleCancel();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="visual-dialog-overlay visual-confirm-overlay" />
        <Dialog.Content
          className="visual-dialog-content visual-confirm-content"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <header className="visual-dialog-header">
            <div className="visual-confirm-title-row">
              {isDanger ? (
                <AlertTriangle size={18} className="visual-confirm-icon-danger" aria-hidden="true" />
              ) : (
                <HelpCircle size={18} className="visual-confirm-icon-primary" aria-hidden="true" />
              )}
              <Dialog.Title className="visual-dialog-title">{active.title}</Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="visual-dialog-close"
                aria-label={`Cerrar ${active.title}`}
                onClick={handleCancel}
              >
                <X size={20} />
              </button>
            </Dialog.Close>
          </header>

          <form className="visual-confirm-body" onSubmit={handleSubmit}>
            {active.message && (
              <Dialog.Description className="visual-confirm-message">
                {active.message}
              </Dialog.Description>
            )}

            {active.kind === 'prompt' && (
              <input
                type="text"
                className="visual-confirm-input"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={active.placeholder}
                autoFocus
              />
            )}

            <div className="visual-confirm-actions">
              <button
                type="button"
                className="visual-confirm-btn visual-confirm-btn-cancel"
                onClick={handleCancel}
              >
                {active.cancelLabel}
              </button>
              <button
                type="submit"
                className={`visual-confirm-btn ${
                  isDanger ? 'visual-confirm-btn-danger' : 'visual-confirm-btn-primary'
                }`}
                autoFocus={active.kind === 'confirm'}
              >
                {active.confirmLabel}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
