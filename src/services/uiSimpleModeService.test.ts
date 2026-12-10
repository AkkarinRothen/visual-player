import { describe, it, expect, beforeEach } from 'vitest';
import { getStoredComplexityMode, setStoredComplexityMode } from './uiSimpleModeService';

describe('uiSimpleModeService', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults to simple mode for clean Maps & Characters focus', () => {
    expect(getStoredComplexityMode()).toBe('simple');
  });

  it('persists switching between simple and full modes', () => {
    setStoredComplexityMode('full');
    expect(getStoredComplexityMode()).toBe('full');

    setStoredComplexityMode('simple');
    expect(getStoredComplexityMode()).toBe('simple');
  });
});
