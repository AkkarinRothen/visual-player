import type { PeerOptions } from 'peerjs';

/**
 * Optional override of the PeerJS signaling server.
 *
 * By default the app uses the public PeerJS cloud (0.peerjs.com). Setting
 * VITE_PEER_HOST at build/dev time points both Master and Mesa to another
 * server, e.g. the local one started by the Playwright end-to-end tests.
 */
export function getPeerServerOptions(env: Record<string, string | undefined> = import.meta.env ?? {}): Partial<PeerOptions> {
  const host = env.VITE_PEER_HOST?.trim();
  if (!host) return {};

  const options: Partial<PeerOptions> = { host };
  const port = Number(env.VITE_PEER_PORT);
  if (Number.isInteger(port) && port > 0) options.port = port;
  if (env.VITE_PEER_PATH) options.path = env.VITE_PEER_PATH;
  if (env.VITE_PEER_SECURE !== undefined) options.secure = env.VITE_PEER_SECURE === 'true';
  return options;
}
