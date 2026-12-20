import { defineConfig } from 'vite'

// Eigener Zwischenspeicher und kein Neuladen, damit fremde Änderungen keine Aufnahme unterbrechen.
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-fauna',
  server:{port:5304,strictPort:true,hmr:false},
  optimizeDeps:{include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat']}
})
