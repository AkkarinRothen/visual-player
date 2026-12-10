export type UiThemeId =
  | 'obsidian-gold'
  | 'crimson-grimoire'
  | 'arcane-cyan'
  | 'high-contrast';

export interface UiThemeMeta {
  id: UiThemeId;
  label: string;
  hint: string;
  swatch: string;
}

export const UI_THEMES: UiThemeMeta[] = [
  {
    id: 'obsidian-gold',
    label: 'Obsidiana y Oro',
    hint: 'Estética clásica de fantasía oscura',
    swatch: '#f59e0b',
  },
  {
    id: 'crimson-grimoire',
    label: 'Grimorio Carmesí',
    hint: 'Atmósfera gótica y de terror',
    swatch: '#e11d48',
  },
  {
    id: 'arcane-cyan',
    label: 'Arcano Cian',
    hint: 'Magia arcana y ciencia ficción',
    swatch: '#06b6d4',
  },
  {
    id: 'high-contrast',
    label: 'Alto Contraste',
    hint: 'Bordes nítidos para salas muy iluminadas',
    swatch: '#facc15',
  },
];

const STORAGE_KEY = 'vp_ui_theme';

const isValidTheme = (value: string | null): value is UiThemeId =>
  UI_THEMES.some((t) => t.id === value);

export function getStoredUiTheme(): UiThemeId {
  if (typeof window === 'undefined') return 'obsidian-gold';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isValidTheme(saved) ? saved : 'obsidian-gold';
  } catch {
    return 'obsidian-gold';
  }
}

export function applyUiTheme(theme: UiThemeId): UiThemeId {
  const safeTheme: UiThemeId = isValidTheme(theme) ? theme : 'obsidian-gold';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-vp-theme', safeTheme);
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, safeTheme);
    } catch {
      // Ignore storage quota / privacy restrictions
    }
    window.dispatchEvent(new CustomEvent('vp:theme-change', { detail: safeTheme }));
  }
  return safeTheme;
}

export function initUiTheme(): UiThemeId {
  return applyUiTheme(getStoredUiTheme());
}
