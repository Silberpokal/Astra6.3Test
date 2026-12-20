import { defineConfig } from 'vite'

// Eigener Zwischenspeicher und kein Neuladen, damit zwölf Chats sich nicht gegenseitig stören.
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-geschichte',
  server:{port:5310,strictPort:true,hmr:false},
  optimizeDeps:{include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat','three/addons/utils/BufferGeometryUtils.js',
    'three/addons/loaders/GLTFLoader.js','three/addons/libs/meshopt_decoder.module.js']}
})
