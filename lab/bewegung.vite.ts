import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Server des Chats „bewegung“ mit eigenem Zwischenspeicher, damit sich die zwölf Server nicht stören.
export default defineConfig({
  root:fileURLToPath(new URL('..',import.meta.url)),
  base:'./',
  cacheDir:'node_modules/.vite-bewegung',
  server:{port:5307,strictPort:true,hmr:false},
  optimizeDeps:{include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat']}
})
