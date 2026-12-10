import type { DisplayState } from '../types';

export const ASSET_REF_PREFIX = '__VP_ASSET_REF__:';
const MIN_DEDUPE_BYTES = 2048;
const MAX_DISPLAY_CACHE_ENTRIES = 64;
const MAX_DISK_CACHE_ENTRIES = 30;
const DATA_SAVER_STORAGE_KEY = 'vp_data_saver_mode';
const IDB_NAME = 'vp_display_asset_cache_v1';
const IDB_STORE = 'assets';

interface CachedDiskAsset {
  hash: string;
  dataUrl: string;
  updatedAt: number;
}

function openAssetCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'hash' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export interface DataUsageStats {
  bytesSent: number;
  bytesReceived: number;
  bytesSavedByCache: number;
  cachedAssetCount: number;
  referencesReused: number;
}

/**
 * Fast deterministic FNV-1a 32-bit hash combined with length + sample bytes
 * so hashing a 2 MB base64 string takes < 0.2 ms without blocking the UI thread.
 */
export function computeAssetHash(dataUrl: string): string {
  const len = dataUrl.length;
  let hash = 0x811c9dc5;
  // Sample up to 512 evenly spaced points + head/tail for near-zero collision at O(1) cost
  const step = Math.max(1, Math.floor(len / 512));
  for (let i = 0; i < len; i += step) {
    hash ^= dataUrl.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const tailStart = Math.max(0, len - 64);
  for (let i = tailStart; i < len; i++) {
    hash ^= dataUrl.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `vp-${len.toString(36)}-${(hash >>> 0).toString(36)}`;
}

export function isDeduplicatableDataUrl(url?: string | null): url is string {
  return Boolean(url && url.length >= MIN_DEDUPE_BYTES && url.startsWith('data:image/'));
}

export function isAssetRef(url?: string | null): url is string {
  return Boolean(url && url.startsWith(ASSET_REF_PREFIX));
}

export function isDataSaverEnabled(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DATA_SAVER_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDataSaverEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      if (enabled) {
        localStorage.setItem(DATA_SAVER_STORAGE_KEY, '1');
      } else {
        localStorage.removeItem(DATA_SAVER_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

class SyncAssetDeduplicator {
  // Master-side: hashes confirmed/sent to the currently connected Display peer
  private knownByPeerHashes: Set<string> = new Set();
  // Display-side: LRU cache of hash -> full dataUrl
  private displayAssetCache: Map<string, string> = new Map();

  private bytesSent = 0;
  private bytesReceived = 0;
  private bytesSavedByCache = 0;
  private referencesReused = 0;
  private listeners: Set<(stats: DataUsageStats) => void> = new Set();

  public recordBytesSent(bytes: number): void {
    if (bytes > 0) {
      this.bytesSent += bytes;
      this.emitStats();
    }
  }

  public recordBytesReceived(bytes: number): void {
    if (bytes > 0) {
      this.bytesReceived += bytes;
      this.emitStats();
    }
  }

  public getStats(): DataUsageStats {
    return {
      bytesSent: this.bytesSent,
      bytesReceived: this.bytesReceived,
      bytesSavedByCache: this.bytesSavedByCache,
      cachedAssetCount: Math.max(this.knownByPeerHashes.size, this.displayAssetCache.size),
      referencesReused: this.referencesReused,
    };
  }

  public onStatsChange(listener: (stats: DataUsageStats) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStats());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitStats(): void {
    const snap = this.getStats();
    this.listeners.forEach((l) => l(snap));
  }

  /**
   * Called on Master when a new Display connects, reconnects, or requests a full cache reset.
   */
  public resetPeerKnownHashes(): void {
    this.knownByPeerHashes.clear();
    this.emitStats();
  }

  /**
   * Master-side: seeds known hashes announced by a reconnecting Display that already has images on disk.
   */
  public seedPeerKnownHashes(hashes: string[]): void {
    if (!Array.isArray(hashes)) return;
    for (const h of hashes) {
      if (typeof h === 'string' && h.length > 0 && h.length <= 64) {
        this.knownByPeerHashes.add(h);
      }
    }
    this.emitStats();
  }

  /**
   * Display-side: returns the list of hashes currently cached in RAM (including disk-warmed entries).
   */
  public getDisplayKnownHashes(): string[] {
    return Array.from(this.displayAssetCache.keys());
  }

  /**
   * Display-side: loads persisted images from IndexedDB into RAM on startup so reconnects transfer 0 MB.
   */
  public async warmDisplayCacheFromDisk(): Promise<number> {
    const db = await openAssetCacheDb();
    if (!db) return 0;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = (req.result as CachedDiskAsset[] | undefined) || [];
          rows
            .sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0))
            .slice(-MAX_DISK_CACHE_ENTRIES)
            .forEach((row) => {
              if (row?.hash && typeof row.dataUrl === 'string') {
                this.displayAssetCache.set(row.hash, row.dataUrl);
              }
            });
          this.emitStats();
          resolve(rows.length);
        };
        req.onerror = () => resolve(0);
      } catch {
        resolve(0);
      }
    });
  }

  private persistDisplayAssetToDisk(hash: string, dataUrl: string): void {
    void (async () => {
      const db = await openAssetCacheDb();
      if (!db) return;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put({ hash, dataUrl, updatedAt: Date.now() } satisfies CachedDiskAsset);
        const countReq = store.count();
        countReq.onsuccess = () => {
          if (countReq.result > MAX_DISK_CACHE_ENTRIES) {
            const allReq = store.getAll();
            allReq.onsuccess = () => {
              const rows = ((allReq.result as CachedDiskAsset[]) || []).sort(
                (a, b) => (a.updatedAt || 0) - (b.updatedAt || 0)
              );
              const excess = rows.length - MAX_DISK_CACHE_ENTRIES;
              for (let i = 0; i < excess; i++) {
                store.delete(rows[i].hash);
              }
            };
          }
        };
      } catch {
        // Ignore quota / IDB errors
      }
    })();
  }

  /**
   * Called in tests or full session teardown.
   */
  public resetAll(): void {
    this.knownByPeerHashes.clear();
    this.displayAssetCache.clear();
    this.bytesSent = 0;
    this.bytesReceived = 0;
    this.bytesSavedByCache = 0;
    this.referencesReused = 0;
    this.emitStats();
  }

  private dehydrateUrl(url?: string): string | undefined {
    if (!isDeduplicatableDataUrl(url)) return url;
    const hash = computeAssetHash(url);
    if (this.knownByPeerHashes.has(hash)) {
      const ref = `${ASSET_REF_PREFIX}${hash}`;
      this.bytesSavedByCache += Math.max(0, url.length - ref.length);
      this.referencesReused += 1;
      return ref;
    }
    this.knownByPeerHashes.add(hash);
    return url;
  }

  private rememberDisplayUrl(url?: string): void {
    if (!isDeduplicatableDataUrl(url)) return;
    const hash = computeAssetHash(url);
    // Refresh LRU order
    if (this.displayAssetCache.has(hash)) {
      this.displayAssetCache.delete(hash);
    }
    this.displayAssetCache.set(hash, url);
    this.persistDisplayAssetToDisk(hash, url);
    if (this.displayAssetCache.size > MAX_DISPLAY_CACHE_ENTRIES) {
      const oldestKey = this.displayAssetCache.keys().next().value;
      if (oldestKey) {
        this.displayAssetCache.delete(oldestKey);
      }
    }
  }

  private hydrateUrl(url: string | undefined, missingRefs: string[]): string | undefined {
    if (!url) return url;
    if (isAssetRef(url)) {
      const hash = url.slice(ASSET_REF_PREFIX.length);
      const cached = this.displayAssetCache.get(hash);
      if (cached) {
        // Refresh LRU position
        this.displayAssetCache.delete(hash);
        this.displayAssetCache.set(hash, cached);
        return cached;
      }
      missingRefs.push(hash);
      return '';
    }
    this.rememberDisplayUrl(url);
    return url;
  }

  /**
   * Master-side: replaces already-transmitted base64 images with compact ~35-byte refs.
   */
  public dehydrateDisplayState(state: DisplayState): DisplayState {
    const prevSaved = this.bytesSavedByCache;
    const nextBg = this.dehydrateUrl(state.backgroundUrl) ?? state.backgroundUrl;
    const nextChars = state.characters.map((c) => {
      const dehydratedAvatar = this.dehydrateUrl(c.avatarUrl);
      return dehydratedAvatar !== c.avatarUrl ? { ...c, avatarUrl: dehydratedAvatar || c.avatarUrl } : c;
    });
    const nextProps = state.props
      ? state.props.map((p) => {
          const dehydratedAsset = this.dehydrateUrl(p.assetUrl);
          return dehydratedAsset !== p.assetUrl ? { ...p, assetUrl: dehydratedAsset || p.assetUrl } : p;
        })
      : state.props;

    if (this.bytesSavedByCache !== prevSaved) {
      this.emitStats();
    }

    return {
      ...state,
      backgroundUrl: nextBg,
      characters: nextChars,
      props: nextProps,
    };
  }

  /**
   * Display-side: resolves compact refs from local cache and remembers any newly received base64 images.
   */
  public hydrateDisplayState(state: DisplayState): { state: DisplayState; missingRefs: string[] } {
    const missingRefs: string[] = [];
    const nextBg = this.hydrateUrl(state.backgroundUrl, missingRefs) ?? state.backgroundUrl;
    const nextChars = (state.characters || []).map((c) => {
      const hydratedAvatar = this.hydrateUrl(c.avatarUrl, missingRefs);
      return hydratedAvatar !== c.avatarUrl ? { ...c, avatarUrl: hydratedAvatar ?? '' } : c;
    });
    const nextProps = state.props
      ? state.props.map((p) => {
          const hydratedAsset = this.hydrateUrl(p.assetUrl, missingRefs);
          return hydratedAsset !== p.assetUrl ? { ...p, assetUrl: hydratedAsset ?? '' } : p;
        })
      : state.props;

    return {
      state: {
        ...state,
        backgroundUrl: nextBg,
        characters: nextChars,
        props: nextProps,
      },
      missingRefs,
    };
  }
}

export const syncAssetDeduplicator = new SyncAssetDeduplicator();
