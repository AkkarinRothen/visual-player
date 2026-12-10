export type UiComplexityMode = 'simple' | 'full';

const STORAGE_KEY = 'vp_ui_complexity_mode';

export function getStoredComplexityMode(): UiComplexityMode {
  if (typeof window === 'undefined') return 'simple';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'simple' || saved === 'full') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'simple';
}

export function setStoredComplexityMode(mode: UiComplexityMode): UiComplexityMode {
  const safe: UiComplexityMode = mode === 'full' ? 'full' : 'simple';
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, safe);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('vp:complexity-mode-change', { detail: safe }));
  }
  return safe;
}
