import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // The deploy workflow sets VITE_BASE to "/<repo-name>/"
  base: process.env.VITE_BASE || '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      workbox: { cleanupOutdatedCaches: true },
      manifest: {
        name: 'Fitness Club Wilson Garden',
        short_name: 'FC Wilson',
        description: 'Fitness Club Wilson Garden: membership, check-in and workouts',
        lang: 'en-IN',
        categories: ['health', 'fitness'],
        theme_color: '#0f0f0f',
        background_color: '#0f0f0f',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ],
        shortcuts: [
          { name: 'My dashboard', short_name: 'Dashboard', url: './#/member' },
          { name: 'My profile', short_name: 'Profile', url: './#/profile' }
        ]
      }
    })
  ]
})
