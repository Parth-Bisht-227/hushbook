import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Installable app + works offline. Only the app's own files are cached; your data is in IndexedDB,
    // and AI / App Check requests always go to the network.
    VitePWA({
      // 'prompt': a new version waits until you tap Update (src/lib/updates.ts), so nothing reloads
      // in the middle of an import or a chat
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/', // the app's identity stays the same even if start_url changes later
        name: 'Hushbook',
        short_name: 'Hushbook',
        description: 'A private expense tracker that fills itself in from your bank statement.',
        // the icon's dark green, so the Android startup screen and the installed title bar match it
        theme_color: '#07120b',
        background_color: '#07120b',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,pdf}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // the PDF reader and Excel reader are large
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
})
