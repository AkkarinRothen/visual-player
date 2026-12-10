import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearRoomHistory,
  getLastRoomByRole,
  getRoomHistory,
  normalizeRoomCode,
  recordRoomVisit,
  removeRoomFromHistory,
} from './roomHistoryService';

describe('roomHistoryService', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('normalizes 4-char codes by prefixing VP- and uppercasing', () => {
    expect(normalizeRoomCode('qwdx')).toBe('VP-QWDX');
    expect(normalizeRoomCode('  vp-ab12 ')).toBe('VP-AB12');
    expect(normalizeRoomCode('')).toBe('');
  });

  it('records rooms deduplicated in most-recent-first order and preserves metadata', () => {
    recordRoomVisit({
      roomCode: 'VP-AAA1',
      lastRole: 'display',
      lastSceneName: 'Taberna',
      timestamp: 1000,
    });
    recordRoomVisit({
      roomCode: 'VP-BBB2',
      lastRole: 'master',
      campaignTitle: 'Gemas de Fuego',
      timestamp: 2000,
    });
    recordRoomVisit({
      roomCode: 'aaa1',
      lastRole: 'display',
      timestamp: 3000,
    });

    const list = getRoomHistory();
    expect(list.map((r) => r.roomCode)).toEqual(['VP-AAA1', 'VP-BBB2']);
    expect(list[0].lastSceneName).toBe('Taberna');
    expect(getLastRoomByRole('display')?.roomCode).toBe('VP-AAA1');
    expect(getLastRoomByRole('master')?.roomCode).toBe('VP-BBB2');
  });

  it('removes individual rooms and clears history cleanly', () => {
    recordRoomVisit({ roomCode: 'VP-1111', lastRole: 'display', timestamp: 1000 });
    recordRoomVisit({ roomCode: 'VP-2222', lastRole: 'display', timestamp: 2000 });

    const afterRemove = removeRoomFromHistory('VP-1111');
    expect(afterRemove.map((r) => r.roomCode)).toEqual(['VP-2222']);

    clearRoomHistory();
    expect(getRoomHistory()).toEqual([]);
  });
});
