import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { DisplayState } from '../types';
import { ReliableDeliveryQueue } from '../domain/protocol/reliableQueue';
import { createVersionedMessage } from '../domain/protocol/protocolEngine';
import {
  ASSET_REF_PREFIX,
  formatBytesCompact,
  isDataSaverEnabled,
  setDataSaverEnabled,
  syncAssetDeduplicator,
} from './syncAssetDeduplicator';

const LARGE_BG = `data:image/webp;base64,${'A'.repeat(40000)}`;
const LARGE_AVATAR = `data:image/png;base64,${'B'.repeat(12000)}`;
const LARGE_PROP = `data:image/webp;base64,${'C'.repeat(15000)}`;

const makeState = (x = 40): DisplayState => ({
  currentSceneId: 'sc-1',
  sceneName: 'Mazmorra',
  backgroundUrl: LARGE_BG,
  characters: [
    {
      id: 'c1',
      name: 'Elara',
      avatarUrl: LARGE_AVATAR,
      position: 'center-left',
      normalizedX: x,
      normalizedY: 20,
      scale: 1,
      isSpeaking: false,
    },
  ],
  props: [
    {
      id: 'p1',
      name: 'Cofre',
      assetUrl: LARGE_PROP,
      normalizedX: 60,
      normalizedY: 50,
      scale: 1,
      zIndex: 10,
      visible: true,
    },
  ],
  weather: 'none',
  weatherIntensity: 0,
  lighting: 'normal',
  locationBanner: { text: 'Mazmorra', visible: true },
  isBlackout: false,
  shakeTrigger: 0,
  lightningTrigger: 0,
  ambientAudioUrl: '',
  ambientPlaying: false,
  ambientVolume: 0.5,
  lastSfx: null,
  combatState: { isActive: false, round: 1, currentTurnIndex: 0, combatants: [] },
});

describe('syncAssetDeduplicator', () => {
  beforeEach(() => {
    syncAssetDeduplicator.resetAll();
    localStorage.removeItem('vp_data_saver_mode');
  });

  it('sends full images on first broadcast and replaces them with ~35-byte refs on subsequent updates', () => {
    const first = syncAssetDeduplicator.dehydrateDisplayState(makeState(40));
    expect(first.backgroundUrl).toBe(LARGE_BG);
    expect(first.characters[0].avatarUrl).toBe(LARGE_AVATAR);
    expect(first.props?.[0].assetUrl).toBe(LARGE_PROP);

    // Display receives & caches first state
    const hydratedFirst = syncAssetDeduplicator.hydrateDisplayState(first);
    expect(hydratedFirst.missingRefs).toHaveLength(0);
    expect(hydratedFirst.state.backgroundUrl).toBe(LARGE_BG);

    // Master moves character and sends second state -> all 3 large images are replaced with refs!
    const second = syncAssetDeduplicator.dehydrateDisplayState(makeState(72));
    expect(second.backgroundUrl.startsWith(ASSET_REF_PREFIX)).toBe(true);
    expect(second.characters[0].avatarUrl.startsWith(ASSET_REF_PREFIX)).toBe(true);
    expect(second.props?.[0].assetUrl.startsWith(ASSET_REF_PREFIX)).toBe(true);

    // Payload savings should be > 95%
    const rawLen = JSON.stringify(makeState(72)).length;
    const dedupedLen = JSON.stringify(second).length;
    expect(dedupedLen).toBeLessThan(rawLen * 0.05);

    const stats = syncAssetDeduplicator.getStats();
    expect(stats.referencesReused).toBe(3);
    expect(stats.bytesSavedByCache).toBeGreaterThan(60000);

    // Display transparently restores all 3 images from cache
    const hydratedSecond = syncAssetDeduplicator.hydrateDisplayState(second);
    expect(hydratedSecond.missingRefs).toHaveLength(0);
    expect(hydratedSecond.state.backgroundUrl).toBe(LARGE_BG);
    expect(hydratedSecond.state.characters[0].avatarUrl).toBe(LARGE_AVATAR);
    expect(hydratedSecond.state.props?.[0].assetUrl).toBe(LARGE_PROP);
    expect(hydratedSecond.state.characters[0].normalizedX).toBe(72);
  });

  it('reports missingRefs when Display cache is cold and resends full images after resetPeerKnownHashes', () => {
    syncAssetDeduplicator.dehydrateDisplayState(makeState(40));
    const dehydrated = syncAssetDeduplicator.dehydrateDisplayState(makeState(50));

    // Simulate Display reload (cold cache)
    const coldResult = syncAssetDeduplicator.hydrateDisplayState(dehydrated);
    expect(coldResult.missingRefs.length).toBe(3);

    // Master resets peer known hashes and resends full images
    syncAssetDeduplicator.resetPeerKnownHashes();
    const resent = syncAssetDeduplicator.dehydrateDisplayState(makeState(50));
    expect(resent.backgroundUrl).toBe(LARGE_BG);
  });

  it('persists Data Saver preference and formats byte counts cleanly', () => {
    expect(isDataSaverEnabled()).toBe(false);
    setDataSaverEnabled(true);
    expect(isDataSaverEnabled()).toBe(true);
    setDataSaverEnabled(false);
    expect(isDataSaverEnabled()).toBe(false);

    expect(formatBytesCompact(512)).toBe('512 B');
    expect(formatBytesCompact(2048)).toBe('2.0 KB');
    expect(formatBytesCompact(2.5 * 1024 * 1024)).toBe('2.50 MB');
  });

  it('seeds peer known hashes on reconnect handshake so 0 image bytes are resent', () => {
    // Display caches state from previous session
    syncAssetDeduplicator.hydrateDisplayState(makeState(40));
    const displayHashes = syncAssetDeduplicator.getDisplayKnownHashes();
    expect(displayHashes.length).toBe(3);

    // Master reconnects, resets peer hashes, then seeds hashes announced by Display
    syncAssetDeduplicator.resetPeerKnownHashes();
    syncAssetDeduplicator.seedPeerKnownHashes(displayHashes);

    const next = syncAssetDeduplicator.dehydrateDisplayState(makeState(55));
    expect(next.backgroundUrl.startsWith(ASSET_REF_PREFIX)).toBe(true);
    expect(next.characters[0].avatarUrl.startsWith(ASSET_REF_PREFIX)).toBe(true);
    expect(next.props?.[0].assetUrl.startsWith(ASSET_REF_PREFIX)).toBe(true);
  });

  it('ReliableDeliveryQueue supersedes older FULL_STATE and uses extended backoff for large payloads', () => {
    vi.useFakeTimers();
    const sent: string[] = [];
    const queue = new ReliableDeliveryQueue((msg) => {
      sent.push(msg.messageId);
    });

    const largeMsg1 = createVersionedMessage('FULL_STATE', { backgroundUrl: LARGE_BG });
    const largeMsg2 = createVersionedMessage('FULL_STATE', { backgroundUrl: LARGE_BG, sceneName: 'New' });

    void queue.sendWithAck(largeMsg1);
    expect(sent).toEqual([largeMsg1.messageId]);

    // At 1000ms (would have already retried twice with old 300ms delay), large payload must NOT retry yet!
    vi.advanceTimersByTime(1000);
    expect(sent).toEqual([largeMsg1.messageId]);

    // Enqueue newer FULL_STATE -> supersedes largeMsg1 so largeMsg1 is NEVER retried
    void queue.sendWithAck(largeMsg2);
    expect(queue.getPendingCount()).toBe(1);
    expect(sent).toEqual([largeMsg1.messageId, largeMsg2.messageId]);

    // Advance 2600ms -> only largeMsg2 retries
    vi.advanceTimersByTime(2600);
    expect(sent).toEqual([largeMsg1.messageId, largeMsg2.messageId, largeMsg2.messageId]);

    queue.clear();
    vi.useRealTimers();
  });
});
