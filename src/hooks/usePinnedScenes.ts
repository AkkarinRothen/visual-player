import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'vp_pinned_scene_ids';
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedIds: string[] = [];

const readPinnedIds = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== cachedRaw) {
      const parsed = raw ? JSON.parse(raw) : [];
      cachedIds = Array.isArray(parsed) ? parsed : [];
      cachedRaw = raw;
    }
  } catch {
    // Storage blocked or corrupted: keep the last known list
  }
  return cachedIds;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** Favourite scenes, shared by the quick carousel and the scene picker. */
export function usePinnedScenes() {
  const pinnedSceneIds = useSyncExternalStore(subscribe, readPinnedIds);
  const togglePinScene = useCallback((sceneId: string) => {
    const current = readPinnedIds();
    const next = current.includes(sceneId) ? current.filter((id) => id !== sceneId) : [sceneId, ...current];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Not saved, but still works until the app closes
      cachedIds = next;
    }
    listeners.forEach((listener) => listener());
  }, []);
  return { pinnedSceneIds, togglePinScene };
}
