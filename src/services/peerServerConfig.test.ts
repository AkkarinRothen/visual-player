import { describe, expect, it } from 'vitest';
import { getPeerServerOptions } from './peerServerConfig';

describe('getPeerServerOptions', () => {
  it('uses the public PeerJS cloud when no host is configured', () => {
    expect(getPeerServerOptions({})).toEqual({});
    expect(getPeerServerOptions({ VITE_PEER_HOST: '  ' })).toEqual({});
  });

  it('points to a custom signaling server', () => {
    expect(
      getPeerServerOptions({
        VITE_PEER_HOST: '127.0.0.1',
        VITE_PEER_PORT: '9000',
        VITE_PEER_PATH: '/peer',
        VITE_PEER_SECURE: 'false',
      }),
    ).toEqual({ host: '127.0.0.1', port: 9000, path: '/peer', secure: false });
  });

  it('ignores an invalid port', () => {
    expect(getPeerServerOptions({ VITE_PEER_HOST: 'signal.example', VITE_PEER_PORT: 'abc' })).toEqual({
      host: 'signal.example',
    });
  });
});
