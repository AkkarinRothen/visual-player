import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, registerImmutableAsset, registerOptimizedAsset } from './index';

describe('assetDb indexed deduplication (Dexie v10)', () => {
  beforeEach(async () => {
    await db.assets.clear();
  });

  it('deduplicates optimized assets by indexed sha256 and increments refCount', async () => {
    const first = await registerOptimizedAsset({
      name: 'tavern.webp',
      type: 'image',
      dataUrl: 'data:image/webp;base64,AAA111',
      sha256: 'hash-tavern-001',
    });

    const second = await registerOptimizedAsset({
      name: 'tavern-copy.webp',
      type: 'image',
      dataUrl: 'data:image/webp;base64,BBB222',
      sha256: 'hash-tavern-001',
    });

    expect(second.id).toBe(first.id);
    expect(second.refCount).toBe(2);
    expect(await db.assets.count()).toBe(1);
  });

  it('deduplicates immutable assets by indexed originUrl', async () => {
    const first = await registerImmutableAsset(
      'forest.jpg',
      'image',
      'data:image/jpeg;base64,CCC333',
      'https://cdn.example.com/forest.jpg'
    );

    const second = await registerImmutableAsset(
      'forest-again.jpg',
      'image',
      'data:image/jpeg;base64,DDD444',
      'https://cdn.example.com/forest.jpg'
    );

    expect(second.id).toBe(first.id);
    expect(second.refCount).toBe(2);
    expect(await db.assets.count()).toBe(1);
  });
});
