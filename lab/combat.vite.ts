import { defineConfig } from 'vite'

// Eigener Zwischenspeicher und kein Neuladen, damit fremde Änderungen keine Aufnahme unterbrechen.
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-kampf',
  server:{port:5306,strictPort:true,hmr:false},
  build:{target:'es2022'},
  optimizeDeps:{entries:['index.html','lab/combat.html'],
    include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat','three/addons/loaders/GLTFLoader.js','three/addons/libs/meshopt_decoder.module.js']}
})
