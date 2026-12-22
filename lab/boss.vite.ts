import { defineConfig } from 'vite'

// Bosslabor ohne Neuladen: npx vite --config lab/boss.vite.ts --port <Port>
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-boss',
  server:{hmr:false},
  build:{target:'es2022'},
  optimizeDeps:{entries:['lab/bosse-a.html'],include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat']}
})
