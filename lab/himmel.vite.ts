import { defineConfig } from 'vite'

// Eigener Zwischenspeicher und kein Neuladen, damit fremde Änderungen keine Aufnahme unterbrechen.
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-himmel',
  server:{port:5312,strictPort:true,hmr:false},
  optimizeDeps:{include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat']}
})
