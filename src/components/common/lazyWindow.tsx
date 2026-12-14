import { useEffect, useState, type ComponentType } from 'react';
import { toast } from 'sonner';

interface WindowProps {
  /** Windows that are always mounted say with this when they are shown. */
  isOpen?: boolean;
  onClose?: () => void;
}

const pendingLoads = new Set<() => Promise<unknown>>();

/**
 * Wraps a window so that its code is downloaded the first time it is opened.
 * After that it renders like any other component. When the download fails (no
 * Internet, or a new version was published meanwhile) the window closes with a
 * notice, so the rest of the screen keeps working and it can be opened again.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWindow<C extends ComponentType<any>>(load: () => Promise<C>): C {
  let Loaded: C | null = null;

  const loadOnce = async () => {
    Loaded ??= await load();
    pendingLoads.delete(loadOnce);
  };
  pendingLoads.add(loadOnce);

  const LazyWindow = (props: WindowProps) => {
    const { isOpen = true, onClose } = props;
    const [, setIsLoaded] = useState(Loaded !== null);

    useEffect(() => {
      if (!isOpen || Loaded) return;
      let isCurrent = true;
      loadOnce().then(
        () => {
          if (isCurrent) setIsLoaded(true);
        },
        () => {
          if (!isCurrent) return;
          toast.error('No se pudo abrir esta ventana. Revisá la conexión y volvé a intentar.');
          onClose?.();
        },
      );
      return () => {
        isCurrent = false;
      };
      // onClose changes on every render; only opening the window starts the download
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    if (!Loaded) return null;
    const Window = Loaded as ComponentType<WindowProps>;
    return <Window {...props} />;
  };
  return LazyWindow as unknown as C;
}

/**
 * Downloads the windows one by one once the screen is already in use, so they open
 * at once and also without Internet. Returns a function that cancels what is left.
 */
export function preloadWindows(delayMs = 4000): () => void {
  let isCancelled = false;
  const timer = setTimeout(async () => {
    for (const load of [...pendingLoads]) {
      if (isCancelled) return;
      // A failure here is not a problem: the window downloads when it is opened
      await load().catch(() => undefined);
    }
  }, delayMs);
  return () => {
    isCancelled = true;
    clearTimeout(timer);
  };
}
