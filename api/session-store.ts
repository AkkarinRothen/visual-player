import crypto from 'crypto';

export interface RoomRecord {
  roomId: string;
  secretHash: string;
  sessionVersion: number;
  createdAt: number;
  expiresAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfter: number;
}

export interface ISessionStore {
  saveRoom(record: RoomRecord): Promise<void>;
  getRoom(roomId: string): Promise<RoomRecord | null>;
  verifySecret(roomId: string, secret: string, serverSecret: string): Promise<boolean>;
  incrementVersion(roomId: string): Promise<number>;
  deleteRoom(roomId: string): Promise<void>;
  checkRateLimit(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult>;
  clear(): Promise<void>;
}

export function hashSecret(secret: string, serverSecret: string): string {
  return crypto.createHmac('sha256', serverSecret).update(secret).digest('hex');
}

function constantTimeHashMatch(storedHash: string, providedHash: string): boolean {
  const storedBuf = Buffer.from(storedHash);
  const provBuf = Buffer.from(providedHash);
  if (storedBuf.length !== provBuf.length) return false;
  return crypto.timingSafeEqual(storedBuf, provBuf);
}

/**
 * In-Memory Atomic Session Store with TTL for local development and tests.
 */
export class MemorySessionStore implements ISessionStore {
  private rooms = new Map<string, RoomRecord>();
  private rateLimits = new Map<string, { count: number; resetTime: number }>();

  public async saveRoom(record: RoomRecord): Promise<void> {
    this.rooms.set(record.roomId.toUpperCase().trim(), { ...record });
  }

  public async getRoom(roomId: string): Promise<RoomRecord | null> {
    const cleanId = roomId.toUpperCase().trim();
    const room = this.rooms.get(cleanId);
    if (!room) return null;

    if (Date.now() > room.expiresAt) {
      this.rooms.delete(cleanId);
      return null;
    }
    return { ...room };
  }

  public async verifySecret(roomId: string, secret: string, serverSecret: string): Promise<boolean> {
    const room = await this.getRoom(roomId);
    if (!room || !secret) return false;

    const providedHash = hashSecret(secret, serverSecret);
    return constantTimeHashMatch(room.secretHash, providedHash);
  }

  public async incrementVersion(roomId: string): Promise<number> {
    const cleanId = roomId.toUpperCase().trim();
    const room = await this.getRoom(cleanId);
    if (!room) return 1;

    room.sessionVersion += 1;
    this.rooms.set(cleanId, room);
    return room.sessionVersion;
  }

  public async deleteRoom(roomId: string): Promise<void> {
    this.rooms.delete(roomId.toUpperCase().trim());
  }

  public async checkRateLimit(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = Date.now();
    const record = this.rateLimits.get(key);

    if (!record || now > record.resetTime) {
      this.rateLimits.set(key, { count: 1, resetTime: now + windowSeconds * 1000 });
      return { allowed: true, retryAfter: 0 };
    }

    if (record.count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((record.resetTime - now) / 1000));
      return { allowed: false, retryAfter };
    }

    record.count += 1;
    return { allowed: true, retryAfter: 0 };
  }

  public async clear(): Promise<void> {
    this.rooms.clear();
    this.rateLimits.clear();
  }
}

/**
 * Distributed Session Store backed by Upstash / Vercel KV REST API.
 * Prevents cross-instance cold-start mismatches in serverless deployments.
 */
export class RestKvSessionStore implements ISessionStore {
  private readonly restUrl: string;
  private readonly restToken: string;
  private readonly fetchImpl: typeof fetch;

  constructor(restUrl: string, restToken: string, fetchImpl: typeof fetch = fetch) {
    this.restUrl = restUrl.replace(/\/+$/, '');
    this.restToken = restToken;
    this.fetchImpl = fetchImpl;
  }

  private async runCommand<T = unknown>(command: Array<string | number>): Promise<T> {
    const response = await this.fetchImpl(this.restUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.restToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
    });

    if (!response.ok) {
      throw new Error(`KV REST command failed with status ${response.status}`);
    }

    const data = (await response.json()) as { result: T; error?: string };
    if (data.error) {
      throw new Error(`KV REST error: ${data.error}`);
    }
    return data.result;
  }

  private roomKey(roomId: string): string {
    return `vp:room:${roomId.toUpperCase().trim()}`;
  }

  private rateKey(key: string): string {
    return `vp:rl:${key}`;
  }

  public async saveRoom(record: RoomRecord): Promise<void> {
    const ttlMs = Math.max(1000, record.expiresAt - Date.now());
    await this.runCommand(['SET', this.roomKey(record.roomId), JSON.stringify(record), 'PX', ttlMs]);
  }

  public async getRoom(roomId: string): Promise<RoomRecord | null> {
    const raw = await this.runCommand<string | null>(['GET', this.roomKey(roomId)]);
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw) as RoomRecord;
      if (Date.now() > parsed.expiresAt) {
        await this.deleteRoom(roomId);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  public async verifySecret(roomId: string, secret: string, serverSecret: string): Promise<boolean> {
    const room = await this.getRoom(roomId);
    if (!room || !secret) return false;

    const providedHash = hashSecret(secret, serverSecret);
    return constantTimeHashMatch(room.secretHash, providedHash);
  }

  public async incrementVersion(roomId: string): Promise<number> {
    const room = await this.getRoom(roomId);
    if (!room) return 1;

    room.sessionVersion += 1;
    await this.saveRoom(room);
    return room.sessionVersion;
  }

  public async deleteRoom(roomId: string): Promise<void> {
    await this.runCommand(['DEL', this.roomKey(roomId)]);
  }

  public async checkRateLimit(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult> {
    const redisKey = this.rateKey(key);
    const count = await this.runCommand<number>(['INCR', redisKey]);

    if (count === 1) {
      await this.runCommand(['EXPIRE', redisKey, windowSeconds]);
    }

    if (count > maxRequests) {
      const ttl = await this.runCommand<number>(['TTL', redisKey]);
      return {
        allowed: false,
        retryAfter: ttl > 0 ? ttl : windowSeconds,
      };
    }

    return { allowed: true, retryAfter: 0 };
  }

  public async clear(): Promise<void> {
    // Intentionally a no-op for shared distributed KV stores
  }
}

/**
 * Singleton factory for active session store.
 * Automatically selects distributed KV when KV_REST_API_URL / UPSTASH_REDIS_REST_URL are configured.
 */
let storeInstance: ISessionStore | null = null;

export function getSessionStore(): ISessionStore {
  if (!storeInstance) {
    const kvUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const kvToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (kvUrl && kvToken) {
      storeInstance = new RestKvSessionStore(kvUrl, kvToken);
    } else {
      storeInstance = new MemorySessionStore();
    }
  }
  return storeInstance;
}

export function setSessionStore(customStore: ISessionStore): void {
  storeInstance = customStore;
}
