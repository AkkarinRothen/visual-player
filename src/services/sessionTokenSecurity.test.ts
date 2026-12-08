import { describe, it, expect, beforeEach } from 'vitest';
import { EventEmitter } from 'events';
import type { IncomingMessage, ServerResponse } from 'http';
import sessionTokenHandler from '../../api/session-token';
import {
  MemorySessionStore,
  RestKvSessionStore,
  hashSecret,
  setSessionStore,
} from '../../api/session-store';

function createMockReqRes(options: {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}) {
  const req = new EventEmitter() as unknown as IncomingMessage;
  req.method = options.method ?? 'POST';
  req.headers = options.headers ?? {};
  (req as unknown as { socket: { remoteAddress: string } }).socket = { remoteAddress: '127.0.0.1' };

  const headers: Record<string, string> = {};
  let body = '';
  let resolved = false;
  let resolveDone!: () => void;
  const done = new Promise<void>((r) => {
    resolveDone = r;
  });

  const res = {
    statusCode: 200,
    setHeader: (k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    },
    end: (chunk?: string) => {
      if (chunk) body += chunk;
      if (!resolved) {
        resolved = true;
        resolveDone();
      }
    },
  } as unknown as ServerResponse;

  const emitBody = () => {
    if (options.body !== undefined) {
      (req as unknown as EventEmitter).emit('data', options.body);
    }
    (req as unknown as EventEmitter).emit('end');
  };

  return { req, res, headers, getBody: () => body, emitBody, done };
}

describe('Serverless /api/session-token hardening & RestKvSessionStore', () => {
  beforeEach(() => {
    setSessionStore(new MemorySessionStore());
  });

  it('rejects requests from unauthorized origins with 403', async () => {
    const { req, res, getBody, done } = createMockReqRes({
      headers: { origin: 'https://evil-attacker.example.com' },
    });

    await sessionTokenHandler(req, res);
    await done;

    expect(res.statusCode).toBe(403);
    expect(JSON.parse(getBody()).error).toContain('Unauthorized Origin');
  });

  it('rejects oversized JSON payloads (> 8 KB) with 413', async () => {
    const hugeBody = JSON.stringify({ action: 'create', customCode: 'A'.repeat(9000) });
    const { req, res, getBody, emitBody, done } = createMockReqRes({
      headers: { origin: 'https://visualplayer.app' },
      body: hugeBody,
    });

    const handlerPromise = sessionTokenHandler(req, res);
    // Allow async rate-limit check to register data listeners
    await new Promise((r) => setTimeout(r, 10));
    emitBody();
    await handlerPromise;
    await done;

    expect(res.statusCode).toBe(413);
    expect(JSON.parse(getBody()).error).toBe('Payload Too Large');
  });

  it('RestKvSessionStore persists rooms, verifies secrets and enforces rate limits over REST', async () => {
    const kvMemory = new Map<string, string>();
    const kvCounters = new Map<string, number>();

    const mockFetch = (async (_url: string, init?: RequestInit) => {
      const cmd = JSON.parse(String(init?.body)) as Array<string | number>;
      const op = String(cmd[0]).toUpperCase();
      let result: unknown = null;

      if (op === 'SET') {
        kvMemory.set(String(cmd[1]), String(cmd[2]));
        result = 'OK';
      } else if (op === 'GET') {
        result = kvMemory.get(String(cmd[1])) ?? null;
      } else if (op === 'DEL') {
        kvMemory.delete(String(cmd[1]));
        result = 1;
      } else if (op === 'INCR') {
        const key = String(cmd[1]);
        const next = (kvCounters.get(key) ?? 0) + 1;
        kvCounters.set(key, next);
        result = next;
      } else if (op === 'EXPIRE') {
        result = 1;
      } else if (op === 'TTL') {
        result = 42;
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({ result }),
      } as Response;
    }) as unknown as typeof fetch;

    const kvStore = new RestKvSessionStore('https://kv.example.upstash.io', 'token-123', mockFetch);
    const serverSecret = 'test-server-secret';
    const roomSecret = 'pair-secret-abc';

    await kvStore.saveRoom({
      roomId: 'VP-KV99',
      secretHash: hashSecret(roomSecret, serverSecret),
      sessionVersion: 1,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    });

    const loaded = await kvStore.getRoom('VP-KV99');
    expect(loaded?.roomId).toBe('VP-KV99');
    expect(await kvStore.verifySecret('VP-KV99', roomSecret, serverSecret)).toBe(true);
    expect(await kvStore.verifySecret('VP-KV99', 'wrong-secret', serverSecret)).toBe(false);

    const rl1 = await kvStore.checkRateLimit('client-a', 2, 60);
    const rl2 = await kvStore.checkRateLimit('client-a', 2, 60);
    const rl3 = await kvStore.checkRateLimit('client-a', 2, 60);

    expect(rl1.allowed).toBe(true);
    expect(rl2.allowed).toBe(true);
    expect(rl3.allowed).toBe(false);
    expect(rl3.retryAfter).toBe(42);
  });
});
