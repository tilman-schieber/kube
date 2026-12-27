import { defineConfig } from 'vite'
// Relative base so the build works from any sub-path (e.g. GitHub Pages /kube/).
export default defineConfig({ base: './', worker: { format: 'es' }, build: { chunkSizeWarningLimit: 900 } })
