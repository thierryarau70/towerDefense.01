import { defineConfig } from 'vite'
export default defineConfig({ root: process.cwd(), server: { port: 5199, hmr: false } , cacheDir: 'node_modules/.vite-gallery' })
