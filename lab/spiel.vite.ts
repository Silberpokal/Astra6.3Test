import { defineConfig } from 'vite'

// Das echte Spiel ohne automatisches Neuladen, für Prüfläufe: npx vite --config lab/spiel.vite.ts
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-spiel',
  server:{port:5401,strictPort:true,hmr:false},
  build:{target:'es2022'},
  optimizeDeps:{entries:['index.html'],include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat','lil-gui']}
})
