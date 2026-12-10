import { APP_VERSION, BUILD_ID, isNewerAppVersion } from '../version';

export interface RemoteVersionManifest {
  version: string;
  buildId: string;
  publishedAt?: string;
  downloadUrl: string;
  driveFolderUrl?: string;
  notes?: string;
}

export interface AppUpdateCheckResult {
  status: 'update_available' | 'up_to_date' | 'offline_or_error';
  localVersion: string;
  localBuildId: string;
  remote?: RemoteVersionManifest;
  dismissed?: boolean;
}

const DEFAULT_MANIFEST_URL =
  'https://raw.githubusercontent.com/AkkarinRothen/visual-player/main/public/version.json';
const CACHE_KEY = 'vp_update_check_cache_v1';
const DISMISSED_KEY = 'vp_dismissed_update_build';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

export function getUpdateManifestUrl(): string {
  const envUrl =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
          ?.VITE_UPDATE_MANIFEST_URL
      : undefined;
  return typeof envUrl === 'string' && envUrl.trim() ? envUrl.trim() : DEFAULT_MANIFEST_URL;
}

export function getDismissedUpdateBuild(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

export function dismissUpdateBuild(buildId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISMISSED_KEY, buildId);
  } catch {
    // Ignore storage errors
  }
}

export async function checkForAppUpdate(options?: {
  force?: boolean;
  manifestUrl?: string;
}): Promise<AppUpdateCheckResult> {
  const force = Boolean(options?.force);

  // Check short-lived cache when not forcing a manual refresh
  if (!force && typeof window !== 'undefined') {
    try {
      const cachedRaw = window.localStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { checkedAt: number; manifest: RemoteVersionManifest };
        if (parsed?.manifest?.version && Date.now() - parsed.checkedAt < CACHE_TTL_MS) {
          const newer = isNewerAppVersion(
            APP_VERSION,
            BUILD_ID,
            parsed.manifest.version,
            parsed.manifest.buildId
          );
          const dismissed = getDismissedUpdateBuild() === parsed.manifest.buildId;
          return {
            status: newer ? 'update_available' : 'up_to_date',
            localVersion: APP_VERSION,
            localBuildId: BUILD_ID,
            remote: parsed.manifest,
            dismissed,
          };
        }
      }
    } catch {
      // Ignore malformed cache
    }
  }

  const url = options?.manifestUrl || getUpdateManifestUrl();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? globalThis.setTimeout(() => controller.abort(), 4500)
    : null;

  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!res.ok) {
      return {
        status: 'offline_or_error',
        localVersion: APP_VERSION,
        localBuildId: BUILD_ID,
      };
    }

    const manifest = (await res.json()) as RemoteVersionManifest;
    if (!manifest || typeof manifest.version !== 'string' || typeof manifest.downloadUrl !== 'string') {
      return {
        status: 'offline_or_error',
        localVersion: APP_VERSION,
        localBuildId: BUILD_ID,
      };
    }

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ checkedAt: Date.now(), manifest })
        );
      } catch {
        // Ignore storage errors
      }
    }

    const newer = isNewerAppVersion(APP_VERSION, BUILD_ID, manifest.version, manifest.buildId);
    const dismissed = !force && getDismissedUpdateBuild() === manifest.buildId;

    return {
      status: newer ? 'update_available' : 'up_to_date',
      localVersion: APP_VERSION,
      localBuildId: BUILD_ID,
      remote: manifest,
      dismissed,
    };
  } catch {
    return {
      status: 'offline_or_error',
      localVersion: APP_VERSION,
      localBuildId: BUILD_ID,
    };
  } finally {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
  }
}
