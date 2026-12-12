// Local PeerJS signaling server for the end-to-end tests.
// The public PeerJS cloud is not reachable (or not reliable) from CI, so the
// Playwright tests point Master and Mesa to this server instead.
import { PeerServer } from 'peer';

const port = Number(process.env.PEER_PORT || 9000);
const host = process.env.PEER_HOST || '127.0.0.1';

PeerServer({ port, host, path: '/peer', allow_discovery: false }, () => {
  console.log(`[signaling] PeerJS server listening on http://${host}:${port}/peer`);
});
