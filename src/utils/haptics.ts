export type HapticKind = 'light' | 'medium' | 'confirm' | 'warning';

const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  light: 10,
  medium: 18,
  confirm: [12, 28, 16],
  warning: [18, 40, 24],
};

/**
 * Triggers a subtle tactile vibration on supported mobile devices (Android Chrome / WebView).
 * Respects `prefers-reduced-motion` and degrades silently on unsupported browsers.
 */
export function triggerHaptic(kind: HapticKind = 'light'): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }

  try {
    return Boolean(navigator.vibrate(HAPTIC_PATTERNS[kind]));
  } catch {
    return false;
  }
}
