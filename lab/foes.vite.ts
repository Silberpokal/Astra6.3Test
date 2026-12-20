import { defineConfig } from 'vite'

// Eigener Zwischenspeicher, kein Neuladen: fremde Änderungen unterbrechen keine Aufnahme.
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-kreaturen',
  server:{port:5305,strictPort:true,hmr:false},
  optimizeDeps:{include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat']}
})
