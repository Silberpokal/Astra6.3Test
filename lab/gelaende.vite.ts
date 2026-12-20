import { defineConfig } from 'vite'

// Eigener Zwischenspeicher und kein Neuladen, damit fremde Änderungen keine Aufnahme unterbrechen.
// OHNE_BAEUME=1 ersetzt src/trees.ts durch eine leere Artenliste, falls dort gerade umgebaut wird.
const bare=!!process.env.OHNE_BAEUME
export default defineConfig({
  base:'./',
  cacheDir:'node_modules/.vite-gelaende',
  server:{port:5301,strictPort:true,hmr:false},
  optimizeDeps:{include:['three/webgpu','three/tsl','@dimforge/rapier3d-compat']},
  plugins:bare?[{
    name:'ohne-baeume',enforce:'pre',
    load(id) {
      if(id.split('?')[0].endsWith('/src/trees.ts')) return `import {uniform} from 'three/tsl'
        export const reach=uniform(430)
        export const forest=()=>[]`
    }
  }]:[]
})
