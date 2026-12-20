import { defineConfig } from 'vite'

// Eigener Zwischenspeicher und kein Neuladen, damit fremde Änderungen keine Aufnahme unterbrechen.
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-bosse-a',
  server:{port:5308,strictPort:true,hmr:false},
  build:{target:'es2022'},
  optimizeDeps:{entries:['index.html','lab/bosse-a.html'],
    include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat']}
})
