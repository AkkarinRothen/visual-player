import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isNewerAppVersion } from '../version';
import {
  checkForAppUpdate,
  dismissUpdateBuild,
  getDismissedUpdateBuild,
} from './appUpdateService';

describe('appUpdateService & isNewerAppVersion', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('compares semver and buildId accurately', () => {
    expect(isNewerAppVersion('1.1.0', '2026.09.04.1', '1.2.0', '2026.12.08.2')).toBe(true);
    expect(isNewerAppVersion('1.2.0', '2026.12.08.1', '1.2.0', '2026.12.08.2')).toBe(true);
    expect(isNewerAppVersion('1.2.0', '2026.12.08.2', '1.2.0', '2026.12.08.2')).toBe(false);
    expect(isNewerAppVersion('1.3.0', '2026.12.09.1', '1.2.0', '2026.12.08.2')).toBe(false);
  });

  it('detects newer remote release and respects dismiss state', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        version: '9.9.9',
        buildId: '2099.01.01.1',
        downloadUrl: 'https://drive.google.com/file/d/NEW_APK/view',
        notes: 'Nueva versión de prueba',
      }),
    } as Response);

    const first = await checkForAppUpdate({ force: true, manifestUrl: 'https://example.test/version.json' });
    expect(first.status).toBe('update_available');
    expect(first.remote?.version).toBe('9.9.9');
    expect(first.dismissed).toBe(false);

    dismissUpdateBuild('2099.01.01.1');
    expect(getDismissedUpdateBuild()).toBe('2099.01.01.1');

    const second = await checkForAppUpdate({ force: false, manifestUrl: 'https://example.test/version.json' });
    expect(second.status).toBe('update_available');
    expect(second.dismissed).toBe(true);
  });

  it('degrades silently when offline or fetch fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));
    const res = await checkForAppUpdate({ force: true, manifestUrl: 'https://example.test/version.json' });
    expect(res.status).toBe('offline_or_error');
  });
});
