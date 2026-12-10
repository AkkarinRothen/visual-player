export interface RoomHistoryEntry {
  roomCode: string;
  lastRole: 'display' | 'master';
  lastUsedAt: number;
  lastSceneName?: string;
  campaignTitle?: string;
}

const STORAGE_KEY = 'vp_room_history_v1';
const MAX_HISTORY_ITEMS = 8;

/**
 * Normalizes a room PIN input (e.g. "qwdx" -> "VP-QWDX", "VP QWDX" -> "VP-QWDX", "VPQWDX" -> "VP-QWDX").
 */
export function normalizeRoomCode(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return '';
  const vpMatch = /^VP-?([A-Z0-9]{4})$/.exec(cleaned);
  if (vpMatch) {
    return `VP-${vpMatch[1]}`;
  }
  if (/^[A-Z0-9]{4}$/.test(cleaned)) {
    return `VP-${cleaned}`;
  }
  return cleaned;
}

function readRawHistory(): RoomHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RoomHistoryEntry =>
          Boolean(item) &&
          typeof item.roomCode === 'string' &&
          item.roomCode.trim().length > 0 &&
          typeof item.lastUsedAt === 'number'
      )
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function writeRawHistory(entries: RoomHistoryEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore quota/storage errors
  }
}

export function getRoomHistory(): RoomHistoryEntry[] {
  return readRawHistory();
}

export function getLastRoomByRole(role?: 'display' | 'master'): RoomHistoryEntry | null {
  const list = readRawHistory();
  if (!role) return list[0] || null;
  return list.find((item) => item.lastRole === role) || list[0] || null;
}

export function recordRoomVisit(input: {
  roomCode: string;
  lastRole: 'display' | 'master';
  lastSceneName?: string;
  campaignTitle?: string;
  timestamp?: number;
}): RoomHistoryEntry[] {
  const normalized = normalizeRoomCode(input.roomCode);
  if (!normalized || normalized === 'VP-DEMO') return readRawHistory();

  const existing = readRawHistory();
  const prev = existing.find((item) => item.roomCode === normalized);
  const nextEntry: RoomHistoryEntry = {
    roomCode: normalized,
    lastRole: input.lastRole,
    lastUsedAt: input.timestamp ?? Date.now(),
    lastSceneName:
      input.lastSceneName && input.lastSceneName !== 'Cargando Aventura...'
        ? input.lastSceneName
        : prev?.lastSceneName,
    campaignTitle: input.campaignTitle || prev?.campaignTitle,
  };

  const merged = [nextEntry, ...existing.filter((item) => item.roomCode !== normalized)].slice(
    0,
    MAX_HISTORY_ITEMS
  );
  writeRawHistory(merged);
  return merged;
}

export function removeRoomFromHistory(roomCode: string): RoomHistoryEntry[] {
  const normalized = normalizeRoomCode(roomCode);
  const next = readRawHistory().filter((item) => item.roomCode !== normalized);
  writeRawHistory(next);
  return next;
}

export function clearRoomHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
