import { describe, it, expect, vi, afterEach } from 'vitest';
import { triggerHaptic } from './haptics';

describe('triggerHaptic', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls navigator.vibrate with expected patterns when supported', () => {
    const vibrateMock = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrateMock,
      configurable: true,
      writable: true,
    });

    expect(triggerHaptic('light')).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith(10);

    expect(triggerHaptic('warning')).toBe(true);
    expect(vibrateMock).toHaveBeenCalledWith([18, 40, 24]);
  });

  it('respects prefers-reduced-motion and skips vibration', () => {
    const vibrateMock = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrateMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockReturnValue({
        matches: true,
        media: '(prefers-reduced-motion: reduce)',
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
      configurable: true,
      writable: true,
    });

    expect(triggerHaptic('medium')).toBe(false);
    expect(vibrateMock).not.toHaveBeenCalled();
    Object.defineProperty(window, 'matchMedia', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  });
});
