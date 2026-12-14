import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { lazyWindow, preloadWindows } from './lazyWindow';

const Sample = ({ isOpen = true, text }: { isOpen?: boolean; onClose?: () => void; text: string }) =>
  isOpen ? <div>{text}</div> : null;

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('lazyWindow', () => {
  it('downloads the window when it opens, only once, and keeps its props up to date', async () => {
    const load = vi.fn(async () => Sample);
    const Window = lazyWindow(load);
    const { rerender } = render(<Window isOpen={false} text="uno" />);
    expect(load).not.toHaveBeenCalled();

    rerender(<Window isOpen text="uno" />);
    expect(await screen.findByText('uno')).toBeDefined();
    rerender(<Window isOpen text="dos" />);
    expect(screen.getByText('dos')).toBeDefined();
    rerender(<Window isOpen={false} text="dos" />);
    expect(screen.queryByText('dos')).toBeNull();
    rerender(<Window isOpen text="tres" />);
    expect(screen.getByText('tres')).toBeDefined();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('closes with a notice when the download fails and works on the next try', async () => {
    const error = vi.spyOn(toast, 'error').mockReturnValue('id');
    const load = vi.fn<() => Promise<typeof Sample>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(Sample);
    const Window = lazyWindow(load);
    const onClose = vi.fn();
    const { rerender } = render(<Window isOpen onClose={onClose} text="hola" />);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(error).toHaveBeenCalledTimes(1);

    rerender(<Window isOpen={false} onClose={onClose} text="hola" />);
    rerender(<Window isOpen onClose={onClose} text="hola" />);
    expect(await screen.findByText('hola')).toBeDefined();
  });

  it('preloads the windows that were not opened yet, unless it is cancelled', async () => {
    vi.useFakeTimers();
    const load = vi.fn(async () => Sample);
    const Window = lazyWindow(load);
    preloadWindows(1000)();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(load).not.toHaveBeenCalled();

    preloadWindows(1000);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(load).toHaveBeenCalledTimes(1);
    render(<Window text="lista" />);
    expect(screen.getByText('lista')).toBeDefined();
  });
});
