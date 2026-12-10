import { describe, it, expect, beforeEach } from 'vitest';
import { applyUiTheme, getStoredUiTheme, initUiTheme, UI_THEMES } from './uiThemeService';

describe('uiThemeService', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-vp-theme');
  });

  it('defaults to obsidian-gold and applies data-vp-theme on init', () => {
    expect(getStoredUiTheme()).toBe('obsidian-gold');
    const applied = initUiTheme();
    expect(applied).toBe('obsidian-gold');
    expect(document.documentElement.getAttribute('data-vp-theme')).toBe('obsidian-gold');
  });

  it('persists selected theme and restores it on subsequent reads', () => {
    applyUiTheme('arcane-cyan');
    expect(getStoredUiTheme()).toBe('arcane-cyan');
    expect(document.documentElement.getAttribute('data-vp-theme')).toBe('arcane-cyan');

    applyUiTheme('high-contrast');
    expect(getStoredUiTheme()).toBe('high-contrast');
    expect(document.documentElement.getAttribute('data-vp-theme')).toBe('high-contrast');
  });

  it('falls back safely when localStorage contains an unknown theme id', () => {
    window.localStorage.setItem('vp_ui_theme', 'invalid-theme-xyz');
    expect(getStoredUiTheme()).toBe('obsidian-gold');
    expect(UI_THEMES.length).toBe(4);
  });
});
