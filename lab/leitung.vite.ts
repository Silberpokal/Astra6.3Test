import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Server der Projektleitung mit eigenem Zwischenspeicher.
export default defineConfig({
  root:fileURLToPath(new URL('..',import.meta.url)),
  base:'./',
  cacheDir:'node_modules/.vite-leitung',
  server:{port:5300,strictPort:true}
})
