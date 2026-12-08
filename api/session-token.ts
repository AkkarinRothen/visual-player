import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import { getSessionStore, hashSecret } from './session-store.js';
import { isAllowedOrigin } from './origin-guard.js';

const MAX_BODY_BYTES = 8 * 1024; // 8 KB payload cap
const SESSION_RATE_LIMIT_WINDOW_SEC = 60;
const SESSION_RATE_LIMIT_MAX_REQUESTS = 20;

export interface SessionTokenPayload {
  roomId: string;
  role: 'display' | 'master' | 'spectator';
  sessionVersion: number;
  iat: number;
  exp: number;
  jti: string;
  aud: 'visual-player-turn';
}

const ROOM_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours session

function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf-8');
}

export function getServerSessionSecret(): string {
  const secret = process.env.SERVER_SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: SERVER_SESSION_SECRET is required in production mode');
    }
    return 'visual-player-server-dev-secret-key-32b';
  }
  return secret;
}

/**
 * Signs a session payload using HMAC-SHA256 with server session secret.
 */
export function signSessionToken(
  payload: Omit<SessionTokenPayload, 'aud'>,
  secretOverride?: string
): string {
  const secret = secretOverride || getServerSessionSecret();
  const header = { alg: 'HS256', typ: 'JWT' };

  const fullPayload: SessionTokenPayload = {
    ...payload,
    aud: 'visual-player-turn',
  };

  const headerEncoded = base64UrlEncode(JSON.stringify(header));
  const payloadEncoded = base64UrlEncode(JSON.stringify(fullPayload));
  const dataToSign = `${headerEncoded}.${payloadEncoded}`;

  const signature = crypto
    .createHmac('sha256', secret)
    .update(dataToSign)
    .digest('base64url');

  return `${dataToSign}.${signature}`;
}

/**
 * Cryptographically verifies token signature, expiration, audience, and sessionVersion.
 */
export async function verifySessionToken(
  tokenStr?: string,
  secretOverride?: string,
  nowMs: number = Date.now()
): Promise<{ valid: boolean; payload?: SessionTokenPayload; error?: string }> {
  if (!tokenStr) {
    return { valid: false, error: 'Missing session token' };
  }

  const parts = tokenStr.split('.');
  if (parts.length !== 3) {
    return { valid: false, error: 'Invalid token structure' };
  }

  const [headerB64, payloadB64, signature] = parts;
  const dataToVerify = `${headerB64}.${payloadB64}`;

  let secret = secretOverride;
  if (!secret) {
    try {
      secret = getServerSessionSecret();
    } catch (err) {
      return { valid: false, error: 'Server configuration error' };
    }
  }

  // 1. Verify HMAC-SHA256 Signature
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(dataToVerify)
    .digest('base64url');

  const sigBuffer = Buffer.from(signature);
  const expBuffer = Buffer.from(expectedSignature);

  if (sigBuffer.length !== expBuffer.length || !crypto.timingSafeEqual(sigBuffer, expBuffer)) {
    return { valid: false, error: 'Invalid cryptographic signature: Token was forged or altered' };
  }

  // 2. Decode and Validate Payload
  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64)) as SessionTokenPayload;

    if (payload.aud !== 'visual-player-turn') {
      return { valid: false, error: 'Invalid audience' };
    }

    if (!payload.roomId || !/^VP-[A-Z0-9]{3,8}$/i.test(payload.roomId)) {
      return { valid: false, error: 'Invalid roomId in token' };
    }

    // Expiration Check
    if (nowMs > payload.exp * 1000) {
      return { valid: false, error: 'Session token has expired' };
    }

    // 3. Check Session Version in Store
    const store = getSessionStore();
    const room = await store.getRoom(payload.roomId);
    if (room && payload.sessionVersion < room.sessionVersion) {
      return { valid: false, error: 'Session token revoked: Room session was rotated or refreshed' };
    }

    return { valid: true, payload };
  } catch (err) {
    return { valid: false, error: 'Corrupted token payload' };
  }
}

/**
 * Creates a new room with a 128-bit pairing secret and emits a signed display token.
 */
export async function createRoomSession(customCode?: string): Promise<{
  roomId: string;
  roomSecret: string;
  sessionToken: string;
}> {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let roomId = 'VP-';
  for (let i = 0; i < 4; i++) {
    roomId += chars.charAt(crypto.randomInt(chars.length));
  }
  if (customCode && /^VP-[A-Z0-9]{3,8}$/i.test(customCode.trim())) {
    roomId = customCode.toUpperCase().trim();
  }

  // 128-bit cryptographic random hex (16 bytes)
  const roomSecret = crypto.randomBytes(16).toString('hex');
  const serverSecret = getServerSessionSecret();
  const secretHash = hashSecret(roomSecret, serverSecret);
  const now = Date.now();

  const store = getSessionStore();
  await store.saveRoom({
    roomId,
    secretHash,
    sessionVersion: 1,
    createdAt: now,
    expiresAt: now + ROOM_TTL_MS,
  });

  const sessionToken = signSessionToken({
    roomId,
    role: 'display',
    sessionVersion: 1,
    iat: Math.floor(now / 1000),
    exp: Math.floor((now + ROOM_TTL_MS) / 1000),
    jti: crypto.randomUUID(),
  });

  return { roomId, roomSecret, sessionToken };
}

/**
 * Authorizes a master connection with the 128-bit pairing secret and emits a signed master token.
 */
export async function joinRoomSession(
  roomId: string,
  providedSecret?: string
): Promise<{ success: boolean; sessionToken?: string; error?: string }> {
  if (!roomId || !providedSecret) {
    return { success: false, error: 'Missing room ID or pairing secret' };
  }

  const cleanId = roomId.toUpperCase().trim();
  const serverSecret = getServerSessionSecret();
  const store = getSessionStore();

  const isValidSecret = await store.verifySecret(cleanId, providedSecret, serverSecret);
  if (!isValidSecret) {
    return { success: false, error: 'Unauthorized: Invalid room or pairing secret' };
  }

  const room = await store.getRoom(cleanId);
  const sessionVersion = room ? room.sessionVersion : 1;
  const now = Date.now();

  const sessionToken = signSessionToken({
    roomId: cleanId,
    role: 'master',
    sessionVersion,
    iat: Math.floor(now / 1000),
    exp: Math.floor((now + ROOM_TTL_MS) / 1000),
    jti: crypto.randomUUID(),
  });

  return { success: true, sessionToken };
}

/**
 * Serverless API handler to create rooms and issue signed cryptographic session tokens.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Origin / Referer Allowlist Check
  const originHeader = req.headers['origin'] as string | undefined;
  const refererHeader = req.headers['referer'] as string | undefined;
  if (!isAllowedOrigin(originHeader, refererHeader)) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: 'Forbidden: Unauthorized Origin' }));
    return;
  }

  // Fail-Closed Check in Production
  if (process.env.NODE_ENV === 'production' && !process.env.SERVER_SESSION_SECRET) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: 'Server Configuration Error: SERVER_SESSION_SECRET is missing.' }));
    return;
  }

  // Rate Limit by client IP + User-Agent fingerprint
  const forwardedFor = (req.headers['x-forwarded-for'] as string) || '';
  const clientIp = forwardedFor.split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  const userAgent = (req.headers['user-agent'] as string) || '';
  const fingerprint = crypto
    .createHash('sha256')
    .update(`session-token-${clientIp}-${userAgent}`)
    .digest('hex');

  const store = getSessionStore();
  const rateCheck = await store.checkRateLimit(
    fingerprint,
    SESSION_RATE_LIMIT_MAX_REQUESTS,
    SESSION_RATE_LIMIT_WINDOW_SEC
  );
  if (!rateCheck.allowed) {
    res.statusCode = 429;
    res.setHeader('Retry-After', String(rateCheck.retryAfter));
    res.end(
      JSON.stringify({
        error: 'Too Many Requests: Session token rate limit exceeded.',
        retryAfter: rateCheck.retryAfter,
      })
    );
    return;
  }

  let bodyStr = '';
  let bodyBytes = 0;
  let bodyTooLarge = false;

  req.on('data', (chunk) => {
    if (bodyTooLarge) return;
    const chunkStr = typeof chunk === 'string' ? chunk : chunk.toString('utf-8');
    bodyBytes += Buffer.byteLength(chunkStr, 'utf-8');
    if (bodyBytes > MAX_BODY_BYTES) {
      bodyTooLarge = true;
      res.statusCode = 413;
      res.end(JSON.stringify({ error: 'Payload Too Large' }));
      return;
    }
    bodyStr += chunkStr;
  });

  req.on('end', async () => {
    if (bodyTooLarge) return;
    try {
      const parsed = bodyStr ? JSON.parse(bodyStr) : {};
      const action = parsed.action || 'create';

      if (action === 'create') {
        const result = await createRoomSession(parsed.customCode);
        res.statusCode = 200;
        res.end(JSON.stringify(result));
        return;
      }

      if (action === 'join') {
        const { roomId, roomSecret } = parsed;
        if (!roomId || !roomSecret) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'roomId and roomSecret are required' }));
          return;
        }

        const auth = await joinRoomSession(roomId, roomSecret);
        if (!auth.success) {
          res.statusCode = 401;
          res.end(JSON.stringify({ error: auth.error }));
          return;
        }

        res.statusCode = 200;
        res.end(JSON.stringify({ sessionToken: auth.sessionToken }));
        return;
      }

      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Invalid action. Supported: create, join' }));
    } catch (err) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Malformed JSON payload' }));
    }
  });
}
