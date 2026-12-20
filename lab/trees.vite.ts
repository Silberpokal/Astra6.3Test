import { defineConfig } from 'vite'

// Eigener Zwischenspeicher und kein Neuladen, damit fremde Änderungen keine Aufnahme unterbrechen.
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-pflanzen',
  server:{port:5302,strictPort:true,hmr:false},
  optimizeDeps:{include:['three/webgpu','three/tsl','three/addons/tsl/display/BloomNode.js','@dimforge/rapier3d-compat']}
})
