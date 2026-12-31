import { execSync } from 'node:child_process'
import tailwindcss from '@tailwindcss/vite'
import { SPLASH } from './app/utils/splash'

const splashLinks = SPLASH.flatMap(([w, h, d]) => (['portrait', 'landscape'] as const).map((o) => {
  const [a, b] = o === 'portrait' ? [w * d, h * d] : [h * d, w * d]
  return { rel: 'apple-touch-startup-image' as const, href: `/splash/${a}x${b}.jpg`, media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: ${o})` }
}))

/** commit da versão, mostrado nas configurações */
const version = (process.env.VERCEL_GIT_COMMIT_SHA ?? (() => { try { return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString() } catch { return 'local' } })()).slice(0, 7)

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  // o jogo vive inteiramente no navegador: nada de renderização no servidor
  ssr: false,
  future: { compatibilityVersion: 4 },
  modules: ['@pinia/nuxt', '@vite-pwa/nuxt'],
  css: [
    '@fontsource/cinzel/latin-700.css', '@fontsource/cinzel/latin-900.css',
    '@fontsource/alegreya-sans/latin-400.css', '@fontsource/alegreya-sans/latin-500.css', '@fontsource/alegreya-sans/latin-700.css', '@fontsource/alegreya-sans/latin-800.css',
    '~/assets/css/main.css',
  ],
  components: [{ path: '~/components', pathPrefix: false }],
  experimental: { appManifest: false },
  vite: {
    plugins: [tailwindcss() as never],
    build: { chunkSizeWarningLimit: 1200 },
    optimizeDeps: { include: ['three', 'howler', 'idb'] },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'Eternal Bastion',
      viewport: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover',
      meta: [
        { name: 'description', content: 'Defenda seu reino contra ondas infinitas.' },
        { name: 'theme-color', content: '#101512' },
        { name: 'color-scheme', content: 'dark' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'Eternal Bastion' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'format-detection', content: 'telephone=no' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/icons/favicon-48.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/icons/apple-touch-icon.png' },
        ...splashLinks,
      ],
      noscript: [{ innerHTML: 'Eternal Bastion precisa de JavaScript para funcionar.' }],
    },
  },
  runtimeConfig: {
    public: {
      version,
      // contas dos jogadores; vazio esconde o login. A região fixa deixa a função ao lado do banco
      cloud: 'https://mdsgzthzgxwhjldzfrtf.supabase.co/functions/v1/eternal-bastion?forceFunctionRegion=sa-east-1',
    },
  },
  pwa: {
    // "prompt": a nova versão espera a pessoa aceitar, e a interface só oferece isso fora de combate
    registerType: 'prompt',
    injectRegister: false,
    manifest: {
      id: '/',
      name: 'Eternal Bastion',
      short_name: 'Bastion',
      description: 'Defenda seu reino contra ondas infinitas.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'landscape',
      background_color: '#101512',
      theme_color: '#101512',
      lang: 'pt-BR',
      categories: ['games'],
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,woff2,webp,png,mp3}'],
      // 200.html e 404.html são cópias da página inicial; um único endereço ausente faria a instalação falhar
      globIgnores: ['splash/**', '**/*.woff', '200.html', '404.html'],
      navigateFallback: '/',
      cleanupOutdatedCaches: true,
      clientsClaim: false,
      skipWaiting: false,
      runtimeCaching: [{ urlPattern: /\/splash\/.*\.jpg$/, handler: 'CacheFirst', options: { cacheName: 'aberturas', expiration: { maxEntries: 4 } } }],
    },
    client: { installPrompt: true, periodicSyncForUpdates: 3600 },
    devOptions: { enabled: false },
  },
  routeRules: {
    '/sw.js': { headers: { 'cache-control': 'public, max-age=0, must-revalidate' } },
    '/manifest.webmanifest': { headers: { 'content-type': 'application/manifest+json' } },
    '/**': { headers: { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } },
  },
  nitro: { prerender: { routes: ['/'], crawlLinks: false } },
  typescript: { strict: true },
})
