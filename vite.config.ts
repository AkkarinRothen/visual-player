import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { configDefaults, defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: false,
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          const normalizedId = id.replace(/\\/g, '/');
          if (id.includes('@radix-ui')) return 'radix-vendor';
          if (id.includes('@floating-ui')) return 'floating-vendor';
          if (
            normalizedId.includes('/node_modules/react/') ||
            normalizedId.includes('/node_modules/react-dom/') ||
            normalizedId.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          if (id.includes('konva') || id.includes('react-konva')) return 'canvas-vendor';
          if (id.includes('html5-qrcode')) return 'qrcode-scanner-vendor';
          if (
            id.includes('dexie') ||
            id.includes('howler') ||
            id.includes('peerjs')
          ) {
            return 'runtime-vendor';
          }
          return 'vendor';
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // e2e/ holds the Playwright Master + Mesa tests (npm run test:e2e)
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
