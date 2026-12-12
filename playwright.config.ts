import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests with two real screens (Master + Mesa) talking over WebRTC.
 *
 * Two local servers are started:
 *  - a PeerJS signaling server (e2e/signaling-server.mjs) so the tests do not
 *    depend on the public PeerJS cloud;
 *  - the Vite dev server, built to point at that signaling server.
 */
const SIGNALING_PORT = 9000;
const APP_PORT = 4173;

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${APP_PORT}`,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        launchOptions: {
          // Let both pages see each other's real local candidates instead of mDNS names.
          args: ['--disable-features=WebRtcHideLocalIpsWithMdns'],
        },
      },
    },
  ],
  webServer: [
    {
      command: 'node e2e/signaling-server.mjs',
      url: `http://127.0.0.1:${SIGNALING_PORT}/peer/peerjs/id`,
      env: { PEER_PORT: String(SIGNALING_PORT), PEER_HOST: '127.0.0.1' },
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${APP_PORT} --strictPort`,
      url: `http://127.0.0.1:${APP_PORT}`,
      env: {
        VITE_PEER_HOST: '127.0.0.1',
        VITE_PEER_PORT: String(SIGNALING_PORT),
        VITE_PEER_PATH: '/peer',
        VITE_PEER_SECURE: 'false',
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
