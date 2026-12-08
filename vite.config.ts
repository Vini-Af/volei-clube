import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base relativa: funciona em qualquer subpasta (GitHub Pages, por exemplo)
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // fontes do Google ficam guardadas para funcionar sem internet na quadra
        runtimeCaching: [{
          urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
          handler: 'CacheFirst',
          options: { cacheName: 'fontes', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } }
        }]
      },
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Vôlei Clube',
        short_name: 'Vôlei',
        description: 'Placar, estatísticas e gestão do time de vôlei',
        theme_color: '#0A0F1A',
        background_color: '#0A0F1A',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }]
      }
    })
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/testes-setup.ts']
  }
} as any);
