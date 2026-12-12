import Dexie, { type Table } from 'dexie';

/**
 * Small versions of the scene backgrounds, only for lists and buttons.
 * They live in their own database because they can always be made again: they are
 * not campaign data and never travel in backups. The Mesa always gets the full image.
 */
const THUMB_WIDTH = 360;
const MAX_STORED = 600;
const MAX_PARALLEL = 2;
/** Below this size the original is already light */
const LIGHT_URL_LENGTH = 60_000;

interface StoredThumbnail {
  key: string;
  blob: Blob;
  usedAt: number;
}

class ThumbnailDB extends Dexie {
  thumbnails!: Table<StoredThumbnail, string>;

  constructor() {
    super('VisualPlayerThumbnails');
    this.version(1).stores({ thumbnails: 'key, usedAt' });
  }
}

let database: ThumbnailDB | null = null;
const getDatabase = () => (database ??= new ThumbnailDB());

/** Length plus spread samples: enough to tell images apart without reading megabytes. */
export const getThumbnailKey = (url: string): string => {
  let hash = 0x811c9dc5;
  let secondHash = 5381;
  const samples = 4096;
  const step = Math.max(1, url.length / samples);
  for (let position = 0; position < url.length; position += step) {
    const code = url.charCodeAt(Math.floor(position));
    hash = Math.imul(hash ^ code, 0x01000193);
    secondHash = Math.imul(secondHash, 33) + code;
  }
  return `${url.length}-${(hash >>> 0).toString(36)}-${(secondHash >>> 0).toString(36)}`;
};

/** Only embedded photos are worth reducing; drawings and web links are used as they are. */
export const needsThumbnail = (url: string | undefined): url is string =>
  Boolean(url && url.length > LIGHT_URL_LENGTH && url.startsWith('data:image/') && !url.startsWith('data:image/svg'));

const makeThumbnail = async (url: string): Promise<Blob> => {
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(1, THUMB_WIDTH / image.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Sin lienzo para crear la miniatura');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo crear la miniatura'))), 'image/webp', 0.78);
  });
};

let running = 0;
const waiting: Array<() => void> = [];
const takeTurn = async <T>(work: () => Promise<T>): Promise<T> => {
  if (running >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  running += 1;
  try {
    return await work();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
};

const prune = async () => {
  const { thumbnails } = getDatabase();
  const extra = (await thumbnails.count()) - MAX_STORED;
  if (extra > 0) await thumbnails.bulkDelete(await thumbnails.orderBy('usedAt').limit(extra).primaryKeys());
};

const readyUrls = new Map<string, string>();
const pendingUrls = new Map<string, Promise<string>>();

const loadThumbnail = async (url: string, key: string): Promise<string> => {
  const stored = await getDatabase().thumbnails.get(key).catch(() => undefined);
  const blob = stored?.blob ?? await takeTurn(() => makeThumbnail(url));
  if (!stored) {
    // Without storage it still works, it is just made again next time
    void getDatabase().thumbnails.put({ key, blob, usedAt: Date.now() }).then(prune).catch(() => {});
  }
  return URL.createObjectURL(blob);
};

/** Thumbnail ready to use right now, if there is one. */
export const peekThumbnail = (url: string): string | undefined => readyUrls.get(getThumbnailKey(url));

/** Small version of an image. Falls back to the original when it cannot be reduced. */
export const getThumbnail = (url: string): Promise<string> => {
  if (!needsThumbnail(url)) return Promise.resolve(url);
  const key = getThumbnailKey(url);
  const ready = readyUrls.get(key);
  if (ready) return Promise.resolve(ready);
  let pending = pendingUrls.get(key);
  if (!pending) {
    pending = loadThumbnail(url, key)
      .then((thumbnailUrl) => {
        readyUrls.set(key, thumbnailUrl);
        return thumbnailUrl;
      })
      .catch(() => url)
      .finally(() => pendingUrls.delete(key));
    pendingUrls.set(key, pending);
  }
  return pending;
};
